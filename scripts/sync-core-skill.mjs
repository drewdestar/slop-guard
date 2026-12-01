// Regenerates skills/slopguard-core/SKILL.md from rules.md.
// Run with: node scripts/sync-core-skill.mjs
//
// The shipped skill is the single file plus its frontmatter, nothing else.
// A drift between the two means the skill on disk disagrees with the
// published filter, so scripts/check-repo.mjs fails on any difference and
// this script is the fix: run it, then review the diff it made.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

export const FRONTMATTER = `---
name: slopguard-core
description: "Slop guard: Rules for AI Coding Agents. The core filter. Load it always to keep generic machine made interface out."
allowed-tools: Read, Write, Edit, Glob, Grep
---
`;

export function buildCoreSkill() {
  const rules = readFileSync(join(ROOT, "rules.md"), "utf8");
  return FRONTMATTER + rules;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const target = join(ROOT, "skills", "slopguard-core", "SKILL.md");
  const generated = buildCoreSkill();
  const current = readFileSync(target, "utf8");
  if (current !== generated) {
    writeFileSync(target, generated, "utf8");
    console.log("skills/slopguard-core/SKILL.md updated from rules.md");
  } else {
    console.log("skills/slopguard-core/SKILL.md already matches rules.md");
  }
}
