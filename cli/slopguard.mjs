#!/usr/bin/env node
// slop guard: one CLI for the filter and the themes.
// Zero dependencies, Node 18 or later.

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildReport, loadCrossMap, printReport, runSloplint } from "./lib/check.mjs";
import { AGENTS, SKILLS, findDuplicateReads, install, readSettings, saveMode, updateInstalled } from "./lib/install.mjs";
import { printDials } from "./lib/dials.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const SLOP_LINT = join(ROOT, "skills", "slopguard-themes", "scripts", "sloplint.mjs");
const THEME = join(ROOT, "skills", "slopguard-themes", "scripts", "theme.mjs");

function version() {
  return JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version;
}

const HELP = `slop guard ${version()}. Design quality toolkit. One CLI, one gate.

Usage:
  slopguard check <file-or-dir...> [--render] [--json]
      Run sloplint, map every finding to the R rules it touches, and print
      the Delivery Gate report. Exit 1 on any FAIL or REFLEX.
  slopguard lint <file-or-dir...> [sloplint flags...]
      Run sloplint directly, with its own output.
  slopguard theme <args...>
      Run theme.mjs directly: deal, draw, photos, scaffold, validate, log,
      index, list, check.
  slopguard deal [--prompt "<prompt>"] [--genre <g>]
      Deal three themes that fit the prompt.
  slopguard draw --material <photo|product|words> --job <job>
      Draw the page anatomy for a job.
  slopguard dials [slug]
      Print the dial suggestion for one theme, or for all 50 themes.
  slopguard init [--agent <name>] [--global|--project] [--list] [--dry-run] [--force] [--update] [--mode <during|after|ask>]
      Install the skills. Agents: ${Object.keys(AGENTS).join(", ")}, or all.
      --update refreshes every copy already on disk, in every agent folder.
  slopguard version
  slopguard --help

Examples:
  slopguard check ./index.html
  slopguard check ./src --render
  slopguard deal --prompt "a booking page for a small hotel"
  slopguard init --agent claude-code --global
`;

function passthrough(script, args) {
  const result = spawnSync(process.execPath, [script, ...args], { stdio: "inherit" });
  process.exit(result.status ?? 1);
}

function fail(message) {
  console.error(`slopguard: ${message}`);
  process.exit(2);
}

const [command, ...rest] = process.argv.slice(2);

if (!command || command === "--help" || command === "-h" || command === "help") {
  console.log(HELP);
  process.exit(0);
}

if (command === "version" || command === "--version" || command === "-v") {
  console.log(`slopguard ${version()}`);
  process.exit(0);
}

if (command === "check") {
  const targets = [];
  let render = false;
  let json = false;
  for (const arg of rest) {
    if (arg === "--render") render = true;
    else if (arg === "--json") json = true;
    else if (arg.startsWith("--")) fail(`unknown flag for check: ${arg}`);
    else targets.push(arg);
  }
  if (targets.length === 0) fail("check needs at least one file or directory");
  const result = runSloplint(targets, { render });
  if (!result.parsed) {
    console.error(result.stdout || "");
    console.error(result.stderr || "");
    fail("sloplint did not return JSON. See its output above.");
  }
  const report = buildReport(targets, result, loadCrossMap());
  if (json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(printReport(report));
  }
  // Do not call process.exit() here: stdout to a pipe is async, and
  // exiting at once cuts the report off before it drains (seen on macOS,
  // where the pipe buffer is smaller than on Linux). Setting exitCode
  // lets Node flush stdout, then exit with the right code.
  process.exitCode = report.pass ? 0 : 1;
}

if (command === "lint") {
  if (rest.length === 0) fail("lint needs at least one file or directory");
  passthrough(SLOP_LINT, rest);
}

if (command === "theme") {
  if (rest.length === 0) fail("theme needs a subcommand: deal, draw, photos, scaffold, validate, log, index, list, check");
  passthrough(THEME, rest);
}

if (command === "deal" || command === "draw") {
  passthrough(THEME, [command, ...rest]);
}

if (command === "dials") {
  const result = printDials(rest[0] || null);
  console.log(result.text);
  // Same as check: let stdout drain before exiting.
  process.exitCode = result.ok ? 0 : 2;
}

if (command === "init") {
  let agent = "all";
  let scope = "project";
  let dryRun = false;
  let force = false;
  let mode = null;
  let update = false;
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (arg === "--list") {
      for (const skill of SKILLS) console.log(`${skill.name}: ${skill.about}`);
      process.exit(0);
    } else if (arg === "--agent") {
      agent = rest[i + 1];
      i += 1;
    } else if (arg === "--global") scope = "global";
    else if (arg === "--project") scope = "project";
    else if (arg === "--dry-run") dryRun = true;
    else if (arg === "--force") force = true;
    else if (arg === "--update") update = true;
    else if (arg === "--mode") {
      mode = rest[i + 1];
      i += 1;
    } else {
      fail(`unknown flag for init: ${arg}`);
    }
  }
  if (mode) {
    const path = saveMode(mode);
    console.log(`mode saved: ${mode} (${path})`);
  }
  if (update) {
    const refreshed = updateInstalled({
      skillsRoot: join(ROOT, "skills"),
      dryRun,
    });
    if (refreshed.length === 0) {
      console.log("no installed copies found. Nothing to update.");
    } else {
      for (const r of refreshed) {
        const from = r.from ? `slopguard ${r.from}` : "a release that records no version";
        const to = r.to ? `slopguard ${r.to}` : "this release";
        console.log(`${r.agent} (${r.scope}) ${r.path}: ${from} -> ${to} (${r.skills} skills)`);
      }
      console.log(`updated ${refreshed.length} folder(s). Start a new agent session for the new rules to load.`);
    }
    process.exit(0);
  }
  const agents = agent === "all" ? Object.keys(AGENTS) : [agent];
  for (const name of agents) {
    if (!AGENTS[name]) fail(`unknown agent: ${name}. Choose one of ${Object.keys(AGENTS).join(", ")}, or all.`);
  }
  const results = install({
    skillsRoot: join(ROOT, "skills"),
    agents,
    scope,
    force,
    dryRun,
  });
  for (const r of results) {
    console.log(`${r.agent} ${r.skill}: ${r.status} -> ${r.to}`);
  }
  const installed = results.filter((r) => r.status === "installed" || r.status === "shared").length;
  const existing = results.filter((r) => r.status === "exists").length;
  console.log(`done: ${installed} installed, ${existing} already present (use --force to overwrite). Current mode: ${readSettings().mode || "ask"}.`);
  for (const dup of findDuplicateReads(agents, scope)) {
    console.log(`note: ${dup.agent} reads skills from both ${dup.paths.join(" and ")}. It may load either copy. Remove one of them to be safe.`);
  }
  process.exit(0);
}

// Only reached when no command matched: every command block above
// either exits or sets process.exitCode and falls through.
if (process.exitCode === undefined) fail(`unknown command: ${command}. Run slopguard --help.`);
