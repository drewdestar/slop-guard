// screenshot.mjs: capture hero/full/mobile shots for every eval run artifact.
//
// For each eval/runs/<briefId>/<armId>-<pack>/index.html with no existing
// shots (or with --force), writes:
//   eval/_shots/<briefId>-<armId>-<pack>-hero.png    1280x800 viewport
//   eval/_shots/<briefId>-<armId>-<pack>-full.png    full page at 1280 wide
//   eval/_shots/<briefId>-<armId>-<pack>-mobile.png  375x812 full page
//
// Engine: the installed Chrome binary, driven headless with --screenshot
// per shot (full page approximated by a tall window). No npm install, no
// extra packages. CHROME_PATH overrides the binary; the default is the
// system Chrome, with the headless shell as a fallback when it is absent.
//
// Usage:
//   node eval/screenshot.mjs [--brief b1] [--arm sg-baseline] [--force] [--dry-run]

import { existsSync, readdirSync, statSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import os from "node:os";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const RUNS = path.join(ROOT, "runs");
const SHOTS = path.join(ROOT, "_shots");

const DEFAULT_CHROME = "/opt/meta-chromium/chrome";
const FALLBACK_CHROME = path.join(
  os.homedir(),
  "workspace",
  "tools",
  "browsers",
  "chrome-headless-shell-linux64",
  "chrome-headless-shell",
);

// Probe a binary with one real screenshot: an existing binary is not
// proof it can run here (the system Chrome can refuse to start under a
// domain policy, while the headless shell works). An explicit CHROME_PATH
// is trusted as-is and never probed.
function chromeWorks(bin) {
  const probeHtml = path.join(os.tmpdir(), "sg-eval-chrome-probe.html");
  const probePng = path.join(os.tmpdir(), "sg-eval-chrome-probe.png");
  try {
    writeFileSync(probeHtml, "<!doctype html><title>p</title><p>p</p>");
  } catch {
    return false;
  }
  try {
    rmSync(probePng, { force: true });
  } catch {}
  const flag = bin.includes("headless-shell") ? "--headless" : "--headless=new";
  const res = spawnSync(
    bin,
    [
      flag,
      "--no-sandbox",
      "--disable-gpu",
      "--window-size=800,600",
      `--screenshot=${probePng}`,
      pathToFileURL(probeHtml).href,
    ],
    { stdio: "ignore", timeout: 30000 },
  );
  return res.status === 0 && existsSync(probePng);
}

function resolveChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  for (const candidate of [DEFAULT_CHROME, FALLBACK_CHROME]) {
    if (existsSync(candidate) && chromeWorks(candidate)) return candidate;
  }
  return DEFAULT_CHROME; // nothing worked; shoot() fails loudly with the path
}

const CHROME = resolveChrome();
// The headless shell only speaks the old --headless flag; full Chrome
// takes --headless=new.
const HEADLESS_FLAG = CHROME.includes("headless-shell") ? "--headless" : "--headless=new";

const SHOT_SPECS = [
  { suffix: "hero", width: 1280, height: 800, fullPage: false },
  { suffix: "full", width: 1280, height: 800, fullPage: true, fallbackHeight: 4000 },
  { suffix: "mobile", width: 375, height: 812, fullPage: true, fallbackHeight: 3000 },
];

function parseArgs(argv) {
  const args = { brief: null, arm: null, force: false, dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--brief") args.brief = argv[++i];
    else if (a === "--arm") args.arm = argv[++i];
    else if (a === "--force") args.force = true;
    else if (a === "--dry-run") args.dryRun = true;
    else if (a === "--help" || a === "-h") {
      console.log("usage: node screenshot.mjs [--brief id] [--arm id] [--force] [--dry-run]");
      process.exit(0);
    }
  }
  return args;
}

function listRuns(filter) {
  const out = [];
  if (!existsSync(RUNS)) return out;
  for (const briefId of readdirSync(RUNS).sort()) {
    const briefDir = path.join(RUNS, briefId);
    if (!statSync(briefDir).isDirectory()) continue;
    if (filter.brief && briefId !== filter.brief) continue;
    for (const cell of readdirSync(briefDir).sort()) {
      const runDir = path.join(briefDir, cell);
      if (!statSync(runDir).isDirectory()) continue;
      if (filter.arm && !cell.startsWith(filter.arm)) continue;
      const html = path.join(runDir, "index.html");
      if (!existsSync(html)) continue;
      out.push({ briefId, cell, runDir, html, base: `${briefId}-${cell}` });
    }
  }
  return out;
}

function pendingSpecs(base, force) {
  if (force) return SHOT_SPECS;
  return SHOT_SPECS.filter((s) => !existsSync(path.join(SHOTS, `${base}-${s.suffix}.png`)));
}

function shoot(jobs) {
  if (!existsSync(CHROME)) {
    console.error(`Chrome binary not found at ${CHROME}; set CHROME_PATH.`);
    process.exit(1);
  }
  let made = 0;
  let failed = 0;
  for (const job of jobs) {
    for (const spec of job.specs) {
      const out = path.join(SHOTS, `${job.base}-${spec.suffix}.png`);
      const height = spec.fullPage ? spec.fallbackHeight || spec.height : spec.height;
      const res = spawnSync(
        CHROME,
        [
          HEADLESS_FLAG,
          "--no-sandbox",
          "--disable-gpu",
          "--hide-scrollbars",
          "--force-device-scale-factor=1",
          `--window-size=${spec.width},${height}`,
          `--screenshot=${out}`,
          "--virtual-time-budget=4000",
          pathToFileURL(job.html).href,
        ],
        { stdio: "ignore", timeout: 60000 },
      );
      if (res.status === 0 && existsSync(out)) {
        console.log(`shot  ${path.relative(ROOT, out)}`);
        made++;
      } else {
        console.error(`FAIL  ${job.base}-${spec.suffix} (chrome exit ${res.status})`);
        failed++;
      }
    }
  }
  console.log(`done: ${made} shot(s), ${failed} failed`);
  if (failed > 0 && made === 0) process.exit(1);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  mkdirSync(SHOTS, { recursive: true });

  const runs = listRuns(args);
  const jobs = runs
    .map((r) => ({ ...r, specs: pendingSpecs(r.base, args.force) }))
    .filter((j) => j.specs.length > 0);

  if (jobs.length === 0) {
    console.log("nothing to shoot (all shots exist; use --force to redo)");
    return;
  }
  if (args.dryRun) {
    for (const j of jobs) {
      console.log(`would shoot ${j.base}: ${j.specs.map((s) => s.suffix).join(", ")}`);
    }
    return;
  }

  console.log(`engine: chrome --screenshot (${CHROME})`);
  shoot(jobs);
}

main();
