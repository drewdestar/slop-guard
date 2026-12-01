// Builds the skills catalogue that GUIDE.md carries, from the skills themselves.
// Run with: node scripts/skill-index.mjs
//
// The catalogue is generated so a skill that gains a pattern cannot leave the
// guide behind: scripts/check-repo.mjs fails when the shipped block differs
// from what this file builds, and this script is the fix.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

export const START = "<!-- slopguard:skills:start -->";
export const END = "<!-- slopguard:skills:end -->";

// One plain line per skill, in the order the guide lists them. The frontmatter
// description is written for an agent to match on, not for a person to read,
// so each note says when to load the skill instead.
const NOTES = {
  slopguard:
    "The orchestrator. Load it when a build needs the filter and the themes in one run: it deals a theme, runs the dials, and closes with one Delivery Gate report.",
  "slopguard-core":
    "The core, and it is always loaded. All 40 rules and the Delivery Gate live here, so every task gets them whether or not anything else is picked.",
  "slopguard-ui":
    "Load it when the work shows on screen: layout, color, components, decoration, motion, structure, performance.",
  "slopguard-copy":
    "Load it when the work writes words: headlines, calls to action, tone, landing page text, product prose. It takes out the excited, empty voice and the made-up numbers.",
  "slopguard-human":
    "Load it when real people have to use the result: readable colors, keyboard use, visible focus, button states, interaction affordances, and the contrast checker.",
  "slopguard-mobile":
    "Load it when one page has to work on a phone and a desktop: reflow, breakpoints, overflow, tap targets, mobile navigation.",
  "slopguard-code":
    "Load it when the work writes or reviews code comments: take out the filler a machine adds out of habit and keep the ones that carry information.",
  "slopguard-pixel":
    "Load it when a page has to match a reference, or a measured design spec has to come from one: a screenshot, a live link, or a recording into HTML and CSS, or a design.md.",
  "slopguard-themes":
    "Load it when a new page needs a direction: 50 themes, the deal, the Picks block, sloplint gates, redesign and audit.",
};

const ORDER = [
  "slopguard",
  "slopguard-core",
  "slopguard-ui",
  "slopguard-copy",
  "slopguard-human",
  "slopguard-mobile",
  "slopguard-code",
  "slopguard-pixel",
  "slopguard-themes",
];

export function buildIndex() {
  const parts = [];
  for (const name of ORDER) {
    const text = readFileSync(join(ROOT, "skills", name, "SKILL.md"), "utf8");
    const head = text.split("---")[1] ?? "";
    if (!/^name:[ \t]*\S/m.test(head) || !/^description:[ \t]*\S/m.test(head)) {
      throw new Error(`skills/${name}/SKILL.md has no usable frontmatter`);
    }
    parts.push(`### ${name}\n\n${NOTES[name]}`);
  }
  return parts.join("\n\n") + "\n";
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const guidePath = join(ROOT, "GUIDE.md");
  const guide = readFileSync(guidePath, "utf8").replace(/\r\n/g, "\n");
  const from = guide.indexOf(START);
  const to = guide.indexOf(END);
  if (from === -1 || to === -1) {
    console.error(`GUIDE.md has no ${START} ... ${END} pair`);
    process.exit(1);
  }
  const next = guide.slice(0, from + START.length) + "\n" + buildIndex() + guide.slice(to);
  if (next !== guide) {
    writeFileSync(guidePath, next, "utf8");
    console.log("GUIDE.md skills catalogue updated");
  } else {
    console.log("GUIDE.md skills catalogue already current");
  }
}
