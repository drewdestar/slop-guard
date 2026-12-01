// gen-cli.mjs: Tier A eval harness. Drive the REAL agent CLI against a
// brief with the slop guard skill installed, and measure conformance on the
// real harness (skill loaded, files written, reference reads, cost), not
// just bare-API instruction following like Tier B (gen-direct.py).
//
//   node gen-cli.mjs --brief b1|all --arm cli|bare|all [--force] [--dry-run]
//                    [--model sonnet|opus|...] [--budget-usd 5]
//                    [--max-turns 60] [--tag v01]
//
// The CLI binary comes from SG_AGENT_CLI (default "claude"). It must be
// logged in already; this script never asks for a key and never prints one.
// --budget-usd caps spend per cell (default 5). A full derived build can
// stop mid-sweep at a low cap, which scores a complete artifact as a budget
// failure and never exercises the gate sweep, so raise the cap rather than
// reading a truncated run as a skill result.
//
// A/B: the "bare" arm is the no-skill control, same binary, same auth, plain
// brief prompt, NO skill copied, and project-only setting sources on the
// call so a user-scope skill install cannot leak in (applied to BOTH arms,
// so the skill arm always runs the project-scope copy). A stamp on a bare
// cell doubles as the leak detector (it must be absent).
//
// Measured behaviour: skills do NOT auto-trigger in headless print mode, so
// the skill is invoked BY NAME ("/slopguard-themes <brief>"). This is a
// CONFORMANCE harness (does the skill follow its discipline), not an
// auto-trigger test.
//
// Output: eval/runs/<brief>/<arm>-cli/{index.html?, transcript.jsonl,
// run.json}, reusing the Tier B run.json schema plus Tier-A fields
// (skillLoaded, filesWritten, refReads, loadOrderOk).

import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  cpSync,
  rmSync,
  readdirSync,
} from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const REPO = dirname(ROOT);
const SKILLS_SRC = join(REPO, "skills");
const RUNS = join(ROOT, "runs");
const SCRATCH = join(ROOT, "_cli-scratch");
const CLI_BIN = process.env.SG_AGENT_CLI || "claude";

// Tier A arms. Both use the same binary and the same login; only the skill
// copy differs.
const ARMS = {
  cli: {
    enabled: true,
    skill: true,
    note: "Skill arm; uses the operator login, sets no key.",
  },
  bare: {
    enabled: true,
    skill: false,
    note: "No-skill control; same binary and auth.",
  },
};

// The skill folders the workflow says always load: the themes skill (the
// entry point, invoked by name) and the core filter skill it builds on.
const SKILL_DIRS = ["slopguard-themes", "slopguard-core"];

function parseArgs(argv) {
  const a = { brief: "all", arm: "all" };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (t === "--force" || t === "--dry-run") a[t.slice(2)] = true;
    else if (t.startsWith("--")) a[t.slice(2)] = argv[++i];
  }
  return a;
}
const args = parseArgs(process.argv.slice(2));

const briefs = JSON.parse(readFileSync(join(ROOT, "briefs.json"), "utf8"));
const pickBriefs = args.brief === "all" ? briefs : briefs.filter((b) => b.id === args.brief);
const armIds =
  args.arm === "all"
    ? Object.keys(ARMS).filter((k) => ARMS[k].enabled)
    : args.arm.split(",");

// --- stream-json parsing: pull the signals we care about -------------------
function analyzeTranscript(lines, runDir) {
  let cost = null;
  let model = null;
  let sessionInit = false;
  let resultText = "";
  let isError = false;
  let usage = null;
  let numTurns = null;
  let stop = null;
  const refReads = [];
  const filesWritten = [];
  for (const line of lines) {
    let ev;
    try {
      ev = JSON.parse(line);
    } catch {
      continue;
    }
    if (ev.type === "system" && ev.subtype === "init") {
      sessionInit = true;
      model = ev.model ?? model;
    }
    if (ev.type === "result") {
      cost = ev.total_cost_usd ?? cost;
      resultText = ev.result ?? resultText;
      isError = !!ev.is_error;
      numTurns = ev.num_turns ?? numTurns;
      stop = ev.subtype ?? stop;
      if (ev.usage && typeof ev.usage === "object" && "input_tokens" in ev.usage) {
        usage = ev.usage;
      } else if (ev.modelUsage) {
        usage = { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0 };
        for (const m of Object.values(ev.modelUsage)) {
          usage.input_tokens += m.inputTokens ?? 0;
          usage.output_tokens += m.outputTokens ?? 0;
          usage.cache_read_input_tokens += m.cacheReadInputTokens ?? 0;
        }
      }
    }
    const record = (name, inp) => {
      const fp = (inp && (inp.file_path || inp.path)) || "";
      if (!fp) return;
      if (name === "Read") refReads.push(fp.replace(SKILLS_SRC + "/", "").replace(runDir + "/", ""));
      if (name === "Write" || name === "Edit" || name === "MultiEdit") {
        filesWritten.push(fp.replace(runDir + "/", ""));
      }
    };
    // Verbose mode emits tool calls as full `assistant` messages.
    if (ev.type === "assistant" && Array.isArray(ev?.message?.content)) {
      for (const b of ev.message.content) {
        if (b?.type === "tool_use") record(b.name, b.input);
      }
    }
    // Partial-message mode emits them as stream_event/content_block_start.
    const cb = ev?.event?.content_block;
    if (ev.type === "stream_event" && ev?.event?.type === "content_block_start" && cb?.type === "tool_use") {
      record(cb.name, cb.input);
    }
  }
  return { cost, model, sessionInit, resultText, isError, refReads, filesWritten, usage, numTurns, stop };
}

// Reference-read budget. A page build loads a handful of files at the Load
// step (layout, imagery, craft, the genre, the theme, gates.md) plus at most
// a few conditionals (one macrostructure, data-viz, texture) and the two
// review files; 12 still catches the failure this check exists for,
// defensive pre-loading of the reference tree.
const REF_BUDGET = 12;

function loadOrderCheck(refReads) {
  const refs = refReads.filter((r) => r.startsWith("references/") || r.endsWith(".md"));
  return { refCount: refs.length, refsWithinBudget: refs.length <= REF_BUDGET, refs };
}

function stampPresent(runDir) {
  // Scan every emitted artifact, not a fixed filename list: builds name
  // their stylesheet whatever the page wants, and the stamp may live in a
  // css file rather than the html. The marker is also not always flush
  // against the comment open, so match the brand words anywhere in a
  // leading block comment.
  let names;
  try {
    names = readdirSync(runDir);
  } catch {
    return false;
  }
  for (const name of names) {
    if (!/\.(css|html)$/i.test(name)) continue;
    const src = readFileSync(join(runDir, name), "utf8");
    if (/\/\*[^*]{0,120}Slop guard/.test(src)) return true;
  }
  return false;
}

function cliAvailable() {
  const res = spawnSync(CLI_BIN, ["--version"], { stdio: "ignore" });
  return res.status === 0;
}

async function runCell(brief, armId) {
  const arm = ARMS[armId];
  const tag = (args.tag ? `-${args.tag}` : "");
  const cell = `${armId}${tag}-cli`;
  const runDir = join(RUNS, brief.id, cell);
  const runJson = join(runDir, "run.json");
  if (existsSync(runJson) && !args.force) {
    console.log(`skip  ${brief.id}/${cell} (run.json exists)`);
    return;
  }

  const work = join(SCRATCH, `${brief.id}-${armId}${tag}`);
  if (args["dry-run"]) {
    console.log(`would run ${brief.id}/${cell} in ${work} (binary: ${CLI_BIN})`);
    return;
  }
  if (!cliAvailable()) {
    console.log(`skip  ${brief.id}/${cell} (${CLI_BIN} not found or not logged in; set SG_AGENT_CLI)`);
    return;
  }

  rmSync(work, { recursive: true, force: true });
  if (arm.skill === false) {
    mkdirSync(work, { recursive: true });
  } else {
    for (const dir of SKILL_DIRS) {
      const src = join(SKILLS_SRC, dir);
      if (!existsSync(src)) {
        console.log(`skip  ${brief.id}/${cell} (skill dir missing: ${src})`);
        return;
      }
      cpSync(src, join(work, ".claude", "skills", dir), { recursive: true });
    }
  }
  mkdirSync(runDir, { recursive: true });

  // Never spend an API key; use the operator login. Shed host-session
  // variables that would redirect the child to a different endpoint.
  const env = { ...process.env };
  delete env.ANTHROPIC_API_KEY;
  delete env.ANTHROPIC_BASE_URL;
  for (const k of Object.keys(env)) {
    if (/^CLAUDE(CODE$|_CODE_|_)/.test(k)) delete env[k];
  }

  const prompt =
    arm.skill === false
      ? `${brief.brief}\nWrite the result as index.html (plus css files if you like) in the current directory. Infer what you need; do not ask questions.`
      : `/slopguard-themes ${brief.brief}\nGo ahead and infer audience, use, and tone from the brief; do not ask me questions.`;
  const allowed = ["Read", "Write", "Edit", "Bash"];
  const cliArgs = [
    "-p",
    prompt,
    "--output-format",
    "stream-json",
    "--verbose",
    "--permission-mode",
    "acceptEdits",
    "--max-turns",
    String(args["max-turns"] || 60),
    "--max-budget-usd",
    String(args["budget-usd"] || 5),
    "--setting-sources",
    "project",
    "--strict-mcp-config",
  ];
  cliArgs.push("--allowedTools", allowed.join(","));
  if (args.model) cliArgs.push("--model", args.model);

  const started = Date.now();
  console.log(`run   ${brief.id}/${cell} ...`);
  const lines = await new Promise((resolve) => {
    const p = spawn(CLI_BIN, cliArgs, { cwd: work, env, stdio: ["ignore", "pipe", "pipe"] });
    const out = [];
    let buf = "";
    p.stdout.on("data", (d) => {
      buf += d.toString();
      let nl;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const l = buf.slice(0, nl);
        buf = buf.slice(nl + 1);
        if (l.trim()) out.push(l);
      }
    });
    p.stderr.on("data", () => {});
    p.on("close", () => {
      if (buf.trim()) out.push(buf);
      resolve(out);
    });
    p.on("error", () => resolve(out));
  });

  writeFileSync(join(runDir, "transcript.jsonl"), lines.join("\n") + "\n");
  // Archive every top-level artifact, not a fixed filename list. A
  // scaffolded build may write into a subfolder (site/, public/); archive
  // the first folder that holds an index.html, the work root first.
  const pageDir =
    [work, ...readdirSync(work).filter((d) => !d.startsWith(".")).map((d) => join(work, d))].find(
      (d) => existsSync(join(d, "index.html")),
    ) || work;
  for (const f of readdirSync(pageDir)) {
    if (/\.(html|css)$/i.test(f)) cpSync(join(pageDir, f), join(runDir, f));
  }
  const a = analyzeTranscript(lines, work);
  const lo = loadOrderCheck(a.refReads);
  const run = {
    brief: brief.id,
    arm: cell,
    skill: arm.skill !== false,
    tier: "A",
    model: a.model ?? "cli-subscription",
    ok: a.sessionInit && !a.isError,
    durationSec: +((Date.now() - started) / 1000).toFixed(1),
    costUSD: a.cost,
    turns: a.numTurns,
    stopSubtype: a.stop,
    tokens: a.usage
      ? {
          in: a.usage.input_tokens ?? null,
          out: a.usage.output_tokens ?? null,
          cacheRead: a.usage.cache_read_input_tokens ?? null,
        }
      : null,
    skillLoaded: stampPresent(runDir),
    filesWritten: [...new Set(a.filesWritten)].slice(0, 20),
    refReadCount: lo.refCount,
    loadOrderOk: arm.skill === false ? null : lo.refsWithinBudget,
    refReads: lo.refs.slice(0, 20),
    resultPreview: (a.resultText || "").slice(0, 200),
    isError: a.isError,
    generatedAt: new Date().toISOString(),
  };
  writeFileSync(runJson, JSON.stringify(run, null, 2) + "\n");
  console.log(
    `done  ${brief.id}/${cell} | ok=${run.ok} skillLoaded=${run.skillLoaded} turns=${run.turns} cost=${run.costUSD} ${run.durationSec}s`,
  );
}

// --- main ------------------------------------------------------------------
if (armIds.length === 0) {
  console.log("no enabled arms. Enable an arm in ARMS or pass --arm cli.");
  process.exit(0);
}
console.log(`Tier A: ${pickBriefs.length} brief(s) x ${armIds.length} arm(s): ${armIds.join(", ")} (binary: ${CLI_BIN})`);
if (args["dry-run"]) console.log("(dry run)");
for (const brief of pickBriefs) {
  for (const armId of armIds) {
    if (!ARMS[armId]) {
      console.log(`unknown arm ${armId}`);
      continue;
    }
    await runCell(brief, armId);
  }
}
