// Repo self-check for slop guard. Run with: npm run check
// Checks, in order:
//   1. no em dash or en dash in slop guard authored files, including
//      site/, eval/ and .claude-plugin/
//   2. LICENSE carries the single slop guard copyright notice
//   3. data/*.json parse as JSON
//   4. version agrees in package.json, skills/slopguard/SKILL.md,
//      skills/slopguard-themes/SKILL.md, data/cross-map.json,
//      data/theme-dials.json and the VERSION const in theme.mjs
//   5. NOTICE.md states the work is original and names no upstream project
//   6. the shipped core skill matches rules.md (see sync-core-skill.mjs)
//   7. every rule the core defines has a Delivery Gate item citing it,
//      and every cited rule is defined
//   8. skills cite only rules the core defines
//   9. every skill has usable frontmatter
//  10. every skill is registered in the pointer files and the installer,
//      and every installable skill is offered by the core wizard
//  11. each rule sits in the gate block its tier implies
//  12. every doc link resolves, including same-file anchors
//  13. the skills catalogue in GUIDE.md is current (see skill-index.mjs)
//  14. both contrast implementations use the same formula
//  15. every local asset a site page references exists on disk
//
// Shipped copies under skills/slopguard-*/, skills/slopguard-themes/, rules.md
// and rules/ are NOT exempt here: they carry their own checks too, and this
// file holds them to the same bar. The one exception is data: photos.json
// holds photo titles from a library, not authored prose, so the dash scan
// skips it.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildCoreSkill } from "./sync-core-skill.mjs";
import { buildIndex, START, END } from "./skill-index.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
// Split on /\r?\n/, not "\n": on a Windows checkout a trailing \r survives and
// every ^...$ regex below silently stops matching.
const lines = (p) => read(p).split(/\r?\n/);

const AUTHORED = [
  "README.md",
  "GUIDE.md",
  "COMPARISON.md",
  "NOTICE.md",
  "CONTRIBUTING.md",
  "SECURITY.md",
  "CODE_OF_CONDUCT.md",
  "ROADMAP.md",
  "package.json",
  "docs",
  "skills",
  "rules.md",
  "rules",
  "cli",
  "scripts",
  "examples",
  "site",
  "eval",
  ".github",
  ".claude-plugin",
];

const SKILL_DIRS = readdirSync(join(ROOT, "skills"), { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => `skills/${e.name}/SKILL.md`);

let failures = 0;

function check(name, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " " + detail : ""}`);
  if (!ok) failures += 1;
}

function collectFiles(paths, out = []) {
  for (const p of paths) {
    const full = join(ROOT, p);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      for (const entry of readdirSync(full)) {
        collectFiles([`${p}/${entry}`], out);
      }
    } else {
      out.push(p);
    }
  }
  return out;
}

// 1. no em dash or en dash in authored files. The R-02 carve-out: writing
// about the rule is exempt, so dashes inside the R-02 rule block, in a
// Delivery Gate line citing R-02, and in the Em Dashes section of the
// copywriting skill do not fail. The character is named by its codepoint,
// U+2014, never shown as a glyph.
function dashExempt(file, index, fileLines) {
  if (file === "skills/slopguard-core/SKILL.md") {
    let section = "";
    for (let i = 0; i <= index; i += 1) {
      const heading = fileLines[i].match(/^#{2,4}\s+(.*)$/);
      if (heading) section = heading[1];
    }
    if (/^R-02:/.test(section)) return true;
    if (/^\s*- \[ \]/.test(fileLines[index]) && /\(R-02\)/.test(fileLines[index])) return true;
  }
  if (file === "skills/slopguard-copy/SKILL.md") {
    let section = "";
    for (let i = 0; i <= index; i += 1) {
      const heading = fileLines[i].match(/^#{2,4}\s+(.*)$/);
      if (heading) section = heading[1];
    }
    if (/^Em Dashes\b/.test(section)) return true;
  }
  return false;
}

const files = collectFiles(AUTHORED)
  .filter((f) => !/\.(jpg|jpeg|png|webp|svg|ico)$/.test(f))
  .filter((f) => !f.endsWith("skills/slopguard-themes/scripts/photos.json"));
let dashHits = [];
for (const file of files) {
  const fileLines = lines(file);
  fileLines.forEach((line, i) => {
    if (!line.includes("\u2014") && !line.includes("\u2013")) return;
    if (dashExempt(file, i, fileLines)) return;
    dashHits.push(`${file}:${i + 1}`);
  });
}
check(`no em or en dash in ${files.length} authored files`, dashHits.length === 0, dashHits.join("; "));

// 2. LICENSE notice
const license = readFileSync(join(ROOT, "LICENSE"), "utf8");
check("LICENSE carries the slop guard copyright notice", license.includes("drewdestar (slop guard)"));
check("LICENSE names no upstream project", !/anti-slop|antislop|hallmark|miqdad|together ai/i.test(license));

// 3. data JSON parses
let crossMap = null;
let themeDials = null;
try {
  crossMap = JSON.parse(readFileSync(join(ROOT, "data", "cross-map.json"), "utf8"));
  themeDials = JSON.parse(readFileSync(join(ROOT, "data", "theme-dials.json"), "utf8"));
  check("data/*.json parse", true);
} catch (error) {
  check("data/*.json parse", false, String(error));
}

// 4. version agreement
const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const skillMd = readFileSync(join(ROOT, "skills", "slopguard", "SKILL.md"), "utf8");
const skillVersion = (skillMd.match(/^version:\s*(\S+)/m) || [])[1];
const themesMd = readFileSync(join(ROOT, "skills", "slopguard-themes", "SKILL.md"), "utf8");
const themesVersion = (themesMd.match(/^version:\s*(\S+)/m) || [])[1];
const themeMjs = readFileSync(join(ROOT, "skills", "slopguard-themes", "scripts", "theme.mjs"), "utf8");
const themeVersion = (themeMjs.match(/const VERSION = '([\d.]+)'/) || [])[1];
const versions = {
  "package.json": pkg.version,
  "skills/slopguard/SKILL.md": skillVersion,
  "skills/slopguard-themes/SKILL.md": themesVersion,
  "data/cross-map.json": crossMap?.version,
  "data/theme-dials.json": themeDials?.version,
  "skills/slopguard-themes/scripts/theme.mjs": themeVersion,
};
const unique = new Set(Object.values(versions));
check("version agrees in six places", unique.size === 1 && !unique.has(undefined),
  Object.entries(versions).map(([k, v]) => `${k}=${v}`).join(", "));

// 5. NOTICE states the work is original and names no upstream project
const notice = readFileSync(join(ROOT, "NOTICE.md"), "utf8");
check("NOTICE.md states the work is original", notice.includes("original work"));
check("NOTICE.md names no upstream project", !/anti-slop|antislop|hallmark|miqdad|together ai|addy osmani/i.test(notice));

// 6. the shipped core skill matches rules.md
const shippedCore = readFileSync(join(ROOT, "skills", "slopguard-core", "SKILL.md"), "utf8");
check("core skill matches rules.md", shippedCore === buildCoreSkill(),
  "run node scripts/sync-core-skill.mjs");

// 7. every rule has a Delivery Gate item, and vice versa
const rulesText = readFileSync(join(ROOT, "rules.md"), "utf8");
const defined = new Set([...rulesText.matchAll(/^#### (R-\d{2}):/gm)].map((m) => m[1]));
const gateSection = rulesText.split("## Delivery Gate (Mandatory)")[1] ?? "";
const cited = new Set([...gateSection.matchAll(/\((R-\d{2})\)/g)].map((m) => m[1]));
const gateProblems = [];
for (const r of [...defined].sort()) {
  if (!cited.has(r)) gateProblems.push(`${r} is defined in Part 2 but no Delivery Gate item cites it`);
}
for (const r of [...cited].sort()) {
  if (!defined.has(r)) gateProblems.push(`${r} is cited in the Delivery Gate but Part 2 does not define it`);
}
check("every rule has a Delivery Gate item", gateProblems.length === 0, gateProblems.join("; "));

// 8. skills cite only rules that exist
const refProblems = [];
for (const file of SKILL_DIRS) {
  const text = readFileSync(join(ROOT, file), "utf8");
  for (const r of new Set([...text.matchAll(/\bR-\d{2}\b/g)].map((m) => m[0]))) {
    if (!defined.has(r)) refProblems.push(`${file} cites ${r}, which rules.md does not define`);
  }
}
check("skills cite only rules that exist", refProblems.length === 0, refProblems.join("; "));

// 9. every skill has usable frontmatter
const frontProblems = [];
for (const file of SKILL_DIRS) {
  const text = readFileSync(join(ROOT, file), "utf8");
  const head = text.split("---")[1] ?? "";
  if (!/^name:[ \t]*\S/m.test(head)) frontProblems.push(`${file} has no name in its frontmatter`);
  if (!/^description:[ \t]*\S/m.test(head)) frontProblems.push(`${file} has no description in its frontmatter`);
}
check("every skill has usable frontmatter", frontProblems.length === 0, frontProblems.join("; "));

// 10. every skill is registered everywhere
const skillNames = SKILL_DIRS.map((f) => f.split("/")[1]);
const installable = ["slopguard-ui", "slopguard-copy", "slopguard-human", "slopguard-mobile", "slopguard-code", "slopguard-pixel", "slopguard-themes"];
const regPlaces = [
  ["rules/slopguard.md", readFileSync(join(ROOT, "rules", "slopguard.md"), "utf8")],
  ["rules/slopguard.mdc", readFileSync(join(ROOT, "rules", "slopguard.mdc"), "utf8")],
  ["cli/lib/install.mjs", readFileSync(join(ROOT, "cli", "lib", "install.mjs"), "utf8")],
];
const regProblems = [];
for (const name of skillNames) {
  for (const [label, text] of regPlaces) {
    if (!text.includes(name)) regProblems.push(`${name} is not registered in ${label}`);
  }
}
for (const name of installable) {
  if (!rulesText.includes(name)) regProblems.push(`${name} is not offered by the core wizard in rules.md`);
}
check("every skill is registered everywhere", regProblems.length === 0, regProblems.join("; "));

// 11. a rule's tier decides its gate block: Hard Gate 1, Purpose-Gate 2, Quality Locks 4
const part2 = rulesText.split("## Part 2:")[1]?.split("## Part 3:")[0] ?? "";
const groupOf = {};
let currentGroup = null;
for (const line of part2.split("\n")) {
  const g = line.match(/^### Group \d: ([^(]+)/);
  if (g) currentGroup = g[1].trim();
  const r = line.match(/^#### (R-\d{2}):/);
  if (r && currentGroup) groupOf[r[1]] = currentGroup;
}
const blockOf = {};
let currentBlock = null;
for (const line of gateSection.split("\n")) {
  const b = line.match(/^### (Block \d):/);
  if (b) currentBlock = b[1];
  for (const m of line.matchAll(/\((R-\d{2})\)/g)) {
    if (!blockOf[m[1]]) blockOf[m[1]] = currentBlock;
  }
}
const wantsBlock = { "Hard Gate": "Block 1", "Purpose-Gate": "Block 2", "Quality Locks": "Block 4" };
const tierProblems = [];
for (const [rule, grp] of Object.entries(groupOf).sort()) {
  const want = wantsBlock[grp];
  const got = blockOf[rule];
  if (want && got && want !== got) tierProblems.push(`${rule} is a ${grp} rule but the gate cites it from ${got}`);
}
check("each rule sits in the gate block its tier implies", tierProblems.length === 0, tierProblems.join("; "));

// 12. every doc link resolves, including same-file anchors
function anchorsIn(text) {
  const taken = new Map();
  const out = new Set();
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^#{1,6}\s+(.+?)\s*#*\s*$/);
    if (!m) continue;
    const base = m[1].toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s+/g, "-");
    const seen = taken.get(base) ?? 0;
    taken.set(base, seen + 1);
    out.add(seen === 0 ? base : `${base}-${seen}`);
  }
  return out;
}

function existsExactly(target) {
  const full = join(ROOT, target);
  const dir = dirname(full);
  if (!existsSync(dir)) return false;
  return readdirSync(dir).includes(basename(full));
}

const DOCS = ["README.md", "GUIDE.md", "COMPARISON.md", "CONTRIBUTING.md", "SECURITY.md", "CODE_OF_CONDUCT.md", "ROADMAP.md"];
const linkProblems = [];
for (const file of DOCS) {
  const text = readFileSync(join(ROOT, file), "utf8");
  for (const m of text.matchAll(/\]\(([^)\s]+)\)|(?:src|href)="([^"]+)"/g)) {
    const [target, anchor] = (m[1] ?? m[2]).split("#");
    if (/^(https?:|mailto:)/.test(target)) continue;
    if (!target) {
      if (anchor && !anchorsIn(text).has(anchor)) {
        linkProblems.push(`${file} links to #${anchor}, which is not a heading in it`);
      }
      continue;
    }
    if (!existsExactly(target)) {
      linkProblems.push(`${file} links to ${target}, which does not exist`);
      continue;
    }
    if (anchor && target.endsWith(".md") && !anchorsIn(readFileSync(join(ROOT, target), "utf8")).has(anchor)) {
      linkProblems.push(`${file} links to ${target}#${anchor}, which is not a heading in it`);
    }
  }
}
check("every doc link resolves", linkProblems.length === 0, linkProblems.join("; "));

// 13. the skills catalogue in the guide is current
const guide = readFileSync(join(ROOT, "GUIDE.md"), "utf8").replace(/\r\n/g, "\n");
const from = guide.indexOf(START);
const to = guide.indexOf(END);
let indexProblems = [];
if (from === -1 || to === -1) {
  indexProblems = [`GUIDE.md has no ${START} ... ${END} pair`];
} else {
  let generated;
  try {
    generated = buildIndex();
  } catch (error) {
    indexProblems = [error.message];
  }
  if (generated !== undefined) {
    const shipped = guide.slice(from + START.length, to).replace(/^\n+|\n+$/g, "");
    if (shipped !== generated.replace(/\n+$/, "")) {
      indexProblems = ["the skills catalogue in GUIDE.md is stale: run node scripts/skill-index.mjs"];
    }
  }
}
check("the skills catalogue in the guide is current", indexProblems.length === 0, indexProblems.join("; "));

// 14. the WCAG formula is duplicated, and only contrast-check.py has a selftest
const contrastCheck = readFileSync(join(ROOT, "skills", "slopguard-human", "contrast-check.py"), "utf8");
const contrastMcp = readFileSync(join(ROOT, "skills", "slopguard-human", "contrast-mcp.py"), "utf8");
const constants = ["0.03928", "12.92", "1.055", "0.2126", "0.7152", "0.0722", "0.05"];
const twinProblems = [];
for (const c of constants) {
  if (contrastCheck.includes(c) !== contrastMcp.includes(c)) {
    twinProblems.push(`the WCAG constant ${c} appears in only one of contrast-check.py and contrast-mcp.py`);
  }
}
if (contrastCheck.includes("[0-9A-Fa-f]{6}") !== contrastMcp.includes("[0-9A-Fa-f]{6}")) {
  twinProblems.push("the hex check appears in only one of contrast-check.py and contrast-mcp.py");
}
check("both contrast implementations use the same formula", twinProblems.length === 0, twinProblems.join("; "));

// 15. every local asset a site page references exists on disk. External
// references (http, protocol relative, mailto, data, pure anchors) are
// skipped; everything else must resolve to a file under the site tree.
// This is the check that would have caught the two missing WebP files.
const assetProblems = [];
const siteFiles = collectFiles(["site"]).filter((f) => /\.(html|css)$/.test(f));
for (const file of siteFiles) {
  const text = read(file);
  const refs = new Set();
  for (const m of text.matchAll(/\b(?:src|href)\s*=\s*"([^"]+)"/g)) refs.add(m[1]);
  for (const m of text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) refs.add(m[1]);
  for (const ref of refs) {
    if (!ref || /^(https?:|mailto:|data:|#|%23|\/\/)/.test(ref)) continue;
    const [target] = ref.split("#");
    if (!target) continue;
    const full = join(ROOT, dirname(file), target);
    if (!existsSync(full)) assetProblems.push(`${file} references ${target}, which does not exist`);
  }
}
check("every local asset a site page references exists", assetProblems.length === 0, assetProblems.join("; "));

console.log("");
if (failures > 0) {
  console.log(`check-repo: ${failures} FAILURES`);
  process.exit(1);
}
console.log("check-repo: all PASS");
