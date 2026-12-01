#!/usr/bin/env node
// verify-photos.mjs
// Checks the photo library used by theme.mjs:
//   1. schema and entry count
//   2. no duplicate ids or urls inside the library
//   3. zero overlap with an older library (path given as 2nd argument)
//   4. every file url answers HTTP 200 with an image content type
//   5. theme coverage: every theme returns at least one pick for its
//      clearest prompt, using the real theme.mjs photos command.
//      The first-keyword, first-two-keyword and first-three-keyword
//      forms are reported as extra signal.
// Usage:
//   node verify-photos.mjs [photos.json] [old-photos.json]
//     [--skip-urls] [--skip-coverage]
// Defaults: photos.json is the file next to this script. The old library
// is only checked when its path is given.
// Exit code 0 when the hard checks pass: count, schema, dedup, overlap,
// url liveness, and clearest-prompt coverage for all themes.

import { readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);
const HERE = dirname(fileURLToPath(import.meta.url));
const THEME_SCRIPT = join(HERE, "theme.mjs");
const THEME_INDEX = join(HERE, "..", "references", "themes", "index.json");

const EXPECTED_COUNT = 755;
const URL_WORKERS = 16;
const URL_TIMEOUT_MS = 30000;

// Hand picked concrete prompt per theme, the clearest subject for a photo.
const CLEAR = {
  almanac: "books library",
  arcade: "game controller",
  atelier: "fashion atelier",
  bloom: "generative art",
  blueprint: "architecture building",
  broadside: "sale market",
  brutal: "brutalist concrete",
  carnival: "zine poster",
  cobalt: "api code",
  console: "science laboratory",
  coral: "payment dashboard",
  darkroom: "photography film",
  dose: "health care",
  dusk: "banking ledger",
  editorial: "magazine editorial",
  formwork: "construction concrete",
  furrow: "farm field",
  garden: "farm orchard",
  grid: "wayfinding signage",
  halftone: "drinks soda",
  hedgerow: "nature trail",
  hum: "daily habit",
  ink: "library books",
  kiln: "ceramics pottery",
  loom: "weaving textile",
  lumen: "robot ai",
  manifesto: "manifesto statement",
  midnight: "3d render",
  newsprint: "newspaper broadsheet",
  overprint: "live music",
  pasteup: "zine fair",
  piste: "ski mountain",
  refract: "pool swim",
  ribbon: "sleep calm",
  rim: "space satellite",
  riso: "risograph print",
  solstice: "farm harvest",
  specimen: "typography letterform",
  spore: "mushroom farm",
  sport: "running marathon",
  squeeze: "fruit grocer",
  sticker: "print merch",
  studio: "design studio",
  terminal: "cli terminal",
  terrazzo: "materials stone",
  ultraviolet: "music dj",
  vantage: "lidar scan",
  vellum: "coffee bakery",
  wayfind: "transit station",
  werkstatt: "school workshop",
};

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const flags = new Set(process.argv.slice(2).filter((a) => a.startsWith("--")));
const photosPath = resolve(args[0] || join(HERE, "photos.json"));
const oldPath = args[1] ? resolve(args[1]) : null;
const skipUrls = flags.has("--skip-urls");
const skipCoverage = flags.has("--skip-coverage");

const failures = [];
const notes = [];

function fail(msg) {
  failures.push(msg);
  console.log("FAIL: " + msg);
}
function note(msg) {
  notes.push(msg);
  console.log("note: " + msg);
}

function photoSlugs(text) {
  return new Set([...text.matchAll(/photo-[A-Za-z0-9_-]+/g)].map((m) => m[0]));
}

function pathOf(url) {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
}

// ---------- load and schema ----------
if (!existsSync(photosPath)) {
  console.log("FAIL: no photo library at " + photosPath);
  process.exit(1);
}
const lib = JSON.parse(readFileSync(photosPath, "utf8"));
const photos = lib.photos || [];
console.log("entries: " + photos.length);
if (photos.length !== EXPECTED_COUNT) {
  fail("count is " + photos.length + ", expected " + EXPECTED_COUNT);
}
if (lib.count !== photos.length) {
  fail("top level count field is " + lib.count + ", expected " + photos.length);
}

const REQUIRED = ["id", "file", "page", "w", "h", "color", "license", "author", "subject", "tags", "cat", "tone", "temp", "people", "q"];
let schemaBad = 0;
for (const p of photos) {
  for (const key of REQUIRED) {
    if (!(key in p)) {
      schemaBad += 1;
      fail("entry " + (p.id || "?") + " is missing field " + key);
      break;
    }
  }
  if (!Array.isArray(p.tags) || p.tags.length < 1 || p.tags.length > 10) {
    schemaBad += 1;
    fail("entry " + p.id + " has " + (Array.isArray(p.tags) ? p.tags.length : "no") + " tags, expected 1 to 10");
  } else if (p.tags.some((t) => typeof t !== "string" || t.includes(" "))) {
    schemaBad += 1;
    fail("entry " + p.id + " has a tag that is not a single word");
  }
  if (p.file !== p.page) {
    schemaBad += 1;
    fail("entry " + p.id + " has file and page that differ");
  }
  if (typeof p.w !== "number" || typeof p.h !== "number" || p.w <= 0 || p.h <= 0) {
    schemaBad += 1;
    fail("entry " + p.id + " has bad dimensions");
  }
  if (!p.file.startsWith("https://images.unsplash.com/")) {
    schemaBad += 1;
    fail("entry " + p.id + " is not hosted on images.unsplash.com");
  }
}
if (schemaBad === 0) console.log("schema: ok");

// ---------- dedup ----------
function dupes(values) {
  const seen = new Set();
  const out = [];
  for (const v of values) {
    if (seen.has(v)) out.push(v);
    seen.add(v);
  }
  return [...new Set(out)];
}
const dupIds = dupes(photos.map((p) => p.id));
const dupFiles = dupes(photos.map((p) => p.file));
if (dupIds.length) fail("duplicate ids: " + dupIds.join(", "));
if (dupFiles.length) fail("duplicate file urls: " + dupFiles.join(", "));
if (!dupIds.length && !dupFiles.length) console.log("dedup: ok");

// ---------- overlap with the old library ----------
if (oldPath) {
  if (!existsSync(oldPath)) {
    fail("old library not found at " + oldPath);
  } else {
    const oldLib = JSON.parse(readFileSync(oldPath, "utf8"));
    const oldPhotos = oldLib.photos || [];
    const oldUrls = new Set(oldPhotos.flatMap((p) => [p.file, p.page]));
    const oldIds = new Set(oldPhotos.map((p) => p.id));
    const oldPaths = new Set(oldPhotos.map((p) => pathOf(p.file)));
    const oldSlugs = new Set(oldPhotos.flatMap((p) => [...photoSlugs(p.id + " " + p.file + " " + (p.page || ""))]));
    const newUrls = new Set(photos.flatMap((p) => [p.file, p.page]));
    const newIds = new Set(photos.map((p) => p.id));
    const newPaths = new Set(photos.map((p) => pathOf(p.file)));
    const newSlugs = new Set(photos.flatMap((p) => [...photoSlugs(p.id + " " + p.file)]));
    const byUrl = [...newUrls].filter((u) => oldUrls.has(u));
    const byId = [...newIds].filter((i) => oldIds.has(i));
    const byPath = [...newPaths].filter((u) => oldPaths.has(u));
    const bySlug = [...newSlugs].filter((s) => oldSlugs.has(s));
    console.log("old library entries: " + oldPhotos.length);
    console.log("overlap by url: " + byUrl.length + ", by id: " + byId.length + ", by path: " + byPath.length + ", by photo slug: " + bySlug.length);
    if (byUrl.length) fail("overlap by url: " + byUrl.join(", "));
    if (byId.length) fail("overlap by id: " + byId.join(", "));
    if (byPath.length) fail("overlap by path: " + byPath.join(", "));
    if (bySlug.length) fail("overlap by photo slug: " + bySlug.join(", "));
    if (!byUrl.length && !byId.length && !byPath.length && !bySlug.length) console.log("overlap: 0");
  }
} else {
  note("no old library given, overlap check skipped");
}

// ---------- url liveness ----------
async function headOnce(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), URL_TIMEOUT_MS);
  try {
    const res = await fetch(url, { method: "HEAD", redirect: "follow", signal: ctrl.signal });
    const type = res.headers.get("content-type") || "";
    return { ok: res.status === 200 && type.startsWith("image/"), status: res.status, type };
  } catch (err) {
    return { ok: false, status: "error", type: String(err && err.name ? err.name : err) };
  } finally {
    clearTimeout(timer);
  }
}

async function checkUrls() {
  const bad = [];
  let done = 0;
  const queue = [...photos];
  async function worker() {
    while (queue.length) {
      const p = queue.shift();
      let r = await headOnce(p.file);
      if (!r.ok) r = await headOnce(p.file);
      done += 1;
      if (!r.ok) bad.push({ id: p.id, status: r.status, type: r.type });
      if (done % 100 === 0) console.log("urls checked: " + done + " of " + photos.length);
    }
  }
  await Promise.all(Array.from({ length: URL_WORKERS }, () => worker()));
  console.log("urls live: " + (photos.length - bad.length) + " of " + photos.length);
  for (const b of bad) fail("url not live: " + b.id + " (" + b.status + " " + b.type + ")");
  if (!bad.length) console.log("urls: ok");
}

if (!skipUrls) await checkUrls();

// ---------- theme coverage ----------
async function pickCount(slug, prompt) {
  try {
    const { stdout } = await run("node", [THEME_SCRIPT, "photos", prompt, "--theme", slug, "--n", "1", "--json"], { timeout: 60000 });
    const data = JSON.parse(stdout);
    return data.subjects[0].picks.length;
  } catch (err) {
    return -1;
  }
}

if (!skipCoverage) {
  if (!existsSync(THEME_INDEX)) {
    note("theme index not found at " + THEME_INDEX + ", coverage skipped");
  } else {
    const index = JSON.parse(readFileSync(THEME_INDEX, "utf8"));
    const themes = index.themes || [];
    let clearPass = 0;
    let allFormsPass = 0;
    const emptyClear = [];
    const partialForms = [];
    for (const t of themes) {
      const kw = t.keywords || [];
      const forms = {
        c1: kw[0] || "",
        c2: kw.slice(0, 2).join(" "),
        c3: kw.slice(0, 3).join(" "),
        clear: CLEAR[t.slug] || kw[0] || "",
      };
      const counts = {};
      for (const [name, prompt] of Object.entries(forms)) {
        counts[name] = await pickCount(t.slug, prompt);
      }
      const okClear = counts.clear >= 1;
      const okAll = Object.values(counts).every((n) => n >= 1);
      if (okClear) clearPass += 1;
      else emptyClear.push(t.slug);
      if (okAll) allFormsPass += 1;
      else partialForms.push(t.slug + " (c1=" + counts.c1 + " c2=" + counts.c2 + " c3=" + counts.c3 + " clear=" + counts.clear + ")");
      console.log(t.slug + ": c1=" + counts.c1 + " c2=" + counts.c2 + " c3=" + counts.c3 + " clear=" + counts.clear);
    }
    console.log("clearest prompt: " + clearPass + " of " + themes.length + " themes return a pick");
    console.log("all four forms: " + allFormsPass + " of " + themes.length + " themes return a pick");
    if (emptyClear.length) fail("themes with no pick for the clearest prompt: " + emptyClear.join(", "));
    if (partialForms.length) note("themes failing at least one literal keyword form: " + partialForms.join("; "));
  }
}

// ---------- summary ----------
console.log("---");
console.log("failures: " + failures.length);
for (const f of failures) console.log("FAIL: " + f);
process.exit(failures.length ? 1 : 0);
