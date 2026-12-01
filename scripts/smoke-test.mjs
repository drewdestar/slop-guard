// Smoke test for slop guard. Run with: npm test
// Checks, in order:
//   1. every .mjs file in cli/ and scripts/ parses
//   2. theme.mjs validate passes on all 50 themes
//   3. sloplint FAILs on examples/slopped.html (exit 1, FAILs > 0)
//   4. sloplint is clean on examples/guarded.html (exit 0)
//   5. slopguard check FAILs on slopped.html and PASSes on guarded.html
//   6. slopguard --help and slopguard dials coral work
//   7. data files parse as JSON and agree (50 themes, 83 mappings)
//   8. slopguard init installs into a throwaway home, --update refreshes it,
//      --list names nine skills, and an unknown agent fails

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "cli", "slopguard.mjs");
const SLOP_LINT = join(ROOT, "skills", "slopguard-themes", "scripts", "sloplint.mjs");
const THEME = join(ROOT, "skills", "slopguard-themes", "scripts", "theme.mjs");
const THEMES_DIR = join(ROOT, "skills", "slopguard-themes", "references", "themes");

let failures = 0;

function check(name, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " " + detail : ""}`);
  if (!ok) failures += 1;
}

function run(cmd, args, opts = {}) {
  return spawnSync(cmd, args, { encoding: "utf8", ...opts });
}

function collectMjs(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      if (entry === "node_modules") continue;
      collectMjs(path, out);
    } else if (entry.endsWith(".mjs")) {
      out.push(path);
    }
  }
  return out;
}

// 1. every .mjs parses
const mjsFiles = [...collectMjs(join(ROOT, "cli")), ...collectMjs(join(ROOT, "scripts"))];
let parseFailures = 0;
for (const file of mjsFiles) {
  const result = run(process.execPath, ["--check", file]);
  if (result.status !== 0) {
    parseFailures += 1;
    console.log(`  parse FAIL: ${file}`);
    console.log(`  ${result.stderr}`);
  }
}
check(`node --check on ${mjsFiles.length} cli and scripts files`, parseFailures === 0);

// 2. theme validation
const themeFiles = readdirSync(THEMES_DIR).filter((f) => f.endsWith(".md") && f !== "README.md");
const validate = run(process.execPath, [THEME, "validate", ...themeFiles.map((f) => join(THEMES_DIR, f))]);
check(`theme.mjs validate on ${themeFiles.length} themes`, validate.status === 0, validate.stdout.trim().split("\n").pop() || "");

// 3. sloplint fails on slopped.html
const slopped = run(process.execPath, [SLOP_LINT, join(ROOT, "examples", "slopped.html"), "--json"]);
let sloppedJson = null;
try { sloppedJson = JSON.parse(slopped.stdout); } catch { sloppedJson = null; }
check("sloplint fails on slopped.html", slopped.status === 1 && sloppedJson && sloppedJson.summary.fails > 0,
  sloppedJson ? `${sloppedJson.summary.fails} FAIL, ${sloppedJson.summary.reflex} REFLEX` : "no JSON output");

// 4. sloplint clean on guarded.html
const guarded = run(process.execPath, [SLOP_LINT, join(ROOT, "examples", "guarded.html"), "--json"]);
let guardedJson = null;
try { guardedJson = JSON.parse(guarded.stdout); } catch { guardedJson = null; }
check("sloplint clean on guarded.html", guarded.status === 0 && guardedJson && guardedJson.summary.fails === 0 && guardedJson.summary.reflex === 0,
  guardedJson ? `${guardedJson.summary.fails} FAIL, ${guardedJson.summary.reflex} REFLEX, ${guardedJson.summary.warns} WARN` : "no JSON output");

// 5. slopguard check on both examples
const checkSlopped = run(process.execPath, [CLI, "check", join(ROOT, "examples", "slopped.html")]);
check("slopguard check fails on slopped.html", checkSlopped.status === 1 && /Verdict: FAIL/.test(checkSlopped.stdout));
if (checkSlopped.status !== 1 || !/Verdict: FAIL/.test(checkSlopped.stdout)) {
  console.log(`  slopguard check on slopped.html: status ${checkSlopped.status}, error ${checkSlopped.error ? checkSlopped.error.message : "none"}`);
  console.log(`  stdout tail: ${(checkSlopped.stdout || "").slice(-800)}`);
  console.log(`  stderr tail: ${(checkSlopped.stderr || "").slice(-800)}`);
}
const checkGuarded = run(process.execPath, [CLI, "check", join(ROOT, "examples", "guarded.html")]);
check("slopguard check passes on guarded.html", checkGuarded.status === 0 && /MECHANICAL PASS/.test(checkGuarded.stdout));
const checkJson = run(process.execPath, [CLI, "check", join(ROOT, "examples", "guarded.html"), "--json"]);
let checkJsonParsed = null;
try { checkJsonParsed = JSON.parse(checkJson.stdout); } catch { checkJsonParsed = null; }
check("slopguard check --json parses and passes", checkJson.status === 0 && checkJsonParsed && checkJsonParsed.pass === true);

// 6. help and dials
const help = run(process.execPath, [CLI, "--help"]);
check("slopguard --help works", help.status === 0 && /slopguard check/.test(help.stdout));
const dials = run(process.execPath, [CLI, "dials", "coral"]);
check("slopguard dials coral works", dials.status === 0 && /ENERGY 1 \/ RHYTHM 1 \/ MOTION 1/.test(dials.stdout), dials.stdout.trim().split("\n")[2] || "");
const dialsAll = run(process.execPath, [CLI, "dials"]);
check("slopguard dials lists 50 themes", dialsAll.status === 0 && (dialsAll.stdout.match(/ENERGY/g) || []).length === 50);

// 7. data files agree
const crossMap = JSON.parse(readFileSync(join(ROOT, "data", "cross-map.json"), "utf8"));
const themeDials = JSON.parse(readFileSync(join(ROOT, "data", "theme-dials.json"), "utf8"));
check("cross-map has 83 mappings", crossMap.mappings.length === 83, `${crossMap.mappings.length} mappings`);
check("theme-dials has 50 themes", Object.keys(themeDials.themes).length === 50);
const dialSlugs = Object.keys(themeDials.themes).sort();
const themeSlugs = themeFiles.map((f) => f.replace(/\.md$/, "")).sort();
check("theme-dials slugs match theme files", JSON.stringify(dialSlugs) === JSON.stringify(themeSlugs));

// 8. init installs, updates, lists, and refuses an unknown agent.
// Every run gets a throwaway home and project, so nothing here touches
// the real home directory.
const tmpHome = mkdtempSync(join(tmpdir(), "slopguard-home-"));
const tmpProject = mkdtempSync(join(tmpdir(), "slopguard-project-"));
const initEnv = { ...process.env, HOME: tmpHome, USERPROFILE: tmpHome };
const initGlobal = run(process.execPath, [CLI, "init", "--agent", "claude-code", "--global"], { env: initEnv });
const installedCore = join(tmpHome, ".claude", "skills", "slopguard-core", "SKILL.md");
check("init installs the core skill globally", initGlobal.status === 0 && existsSync(installedCore),
  initGlobal.stdout.trim().split("\n").pop() || initGlobal.stderr.trim());
const installedCount = existsSync(join(tmpHome, ".claude", "skills"))
  ? readdirSync(join(tmpHome, ".claude", "skills")).length
  : 0;
check("init installs nine skills", installedCount === 9, `${installedCount} skills`);
const initUpdate = run(process.execPath, [CLI, "init", "--update"], { env: initEnv, cwd: tmpProject });
check("init --update refreshes the installed copy", initUpdate.status === 0 && /updated 1 folder/.test(initUpdate.stdout),
  initUpdate.stdout.trim().split("\n").pop() || initUpdate.stderr.trim());
const initProject = run(process.execPath, [CLI, "init", "--agent", "cursor"], { env: initEnv, cwd: tmpProject });
check("init installs into a project", initProject.status === 0 && existsSync(join(tmpProject, ".cursor", "skills", "slopguard-core", "SKILL.md")));
const initList = run(process.execPath, [CLI, "init", "--list"], { env: initEnv });
check("init --list names nine skills", initList.status === 0 && initList.stdout.trim().split("\n").length === 9);
const initBad = run(process.execPath, [CLI, "init", "--agent", "nope"], { env: initEnv });
check("init refuses an unknown agent", initBad.status === 2 && /unknown agent/.test(initBad.stderr));
const initDry = run(process.execPath, [CLI, "init", "--agent", "gemini", "--global", "--dry-run"], { env: initEnv });
check("init --dry-run writes nothing", initDry.status === 0 && !existsSync(join(tmpHome, ".gemini", "skills")));
rmSync(tmpHome, { recursive: true, force: true });
rmSync(tmpProject, { recursive: true, force: true });

console.log("");
if (failures > 0) {
  console.log(`smoke test: ${failures} FAILURES`);
  process.exit(1);
}
console.log("smoke test: all PASS");
