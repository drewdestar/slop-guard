// Installs the slop guard skills into agent skill folders.
// Modelled on the anti-slop installer, kept small: copy folders, write
// no pointers, support the agents below. Zero dependencies.

import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

export const SKILLS = [
  { name: "slopguard", about: "Orchestrator: anti-slop filter plus hallmark themes in one workflow." },
  { name: "antislop", about: "Core filter: 40 rules, dials, Design Read, Delivery Gate." },
  { name: "antislop-ui", about: "Layout, color, components, decoration, motion, structure, performance." },
  { name: "antislop-copywriting", about: "Headlines, CTAs, tone, fake stats, anti-AI writing." },
  { name: "antislop-human", about: "Contrast, keyboard, focus, states, interaction affordances." },
  { name: "antislop-layoutmobile", about: "Reflow across screen widths, breakpoints, grids, overflow, tap targets." },
  { name: "antislop-code", about: "AI-slop comments: which to remove, which to keep." },
  { name: "antislop-pixel", about: "Reference measurement: screenshot, link or recording into HTML and CSS, or a measured design.md." },
  { name: "hallmark", about: "50 themes, theme dealing, sloplint gates, redesign and audit." },
];

export const AGENTS = {
  "claude-code": {
    project: ".claude/skills",
    global: join(homedir(), ".claude", "skills"),
  },
  codex: {
    project: ".codex/skills",
    global: join(homedir(), ".agents", "skills"),
  },
  cursor: {
    project: ".cursor/skills",
    global: join(homedir(), ".cursor", "skills"),
  },
  opencode: {
    project: ".opencode/skills",
    global: join(homedir(), ".config", "opencode", "skills"),
  },
  agents: {
    project: ".agents/skills",
    global: join(homedir(), ".agents", "skills"),
  },
};

export function settingsPath() {
  return join(homedir(), ".config", "slopguard", "settings.json");
}

export function readSettings() {
  try {
    return JSON.parse(readFileSync(settingsPath(), "utf8"));
  } catch {
    return {};
  }
}

export function saveMode(mode) {
  const valid = ["during", "after", "ask"];
  if (!valid.includes(mode)) {
    throw new Error(`mode must be one of ${valid.join(", ")}`);
  }
  const path = settingsPath();
  mkdirSync(join(path, ".."), { recursive: true });
  const current = readSettings();
  current.mode = mode;
  writeFileSync(path, JSON.stringify(current, null, 2) + "\n", "utf8");
  return path;
}

export function install({ skillsRoot, agents, scope, force, dryRun }) {
  const results = [];
  for (const agent of agents) {
    const def = AGENTS[agent];
    if (!def) throw new Error(`unknown agent: ${agent}`);
    const base = scope === "global" ? def.global : resolve(process.cwd(), def.project);
    for (const skill of SKILLS) {
      const from = join(skillsRoot, skill.name);
      const to = join(base, skill.name);
      if (!existsSync(from)) {
        results.push({ agent, skill: skill.name, status: "missing-source", to });
        continue;
      }
      if (existsSync(to) && !force) {
        results.push({ agent, skill: skill.name, status: "exists", to });
        continue;
      }
      if (!dryRun) {
        mkdirSync(base, { recursive: true });
        cpSync(from, to, { recursive: true, force: true });
      }
      results.push({ agent, skill: skill.name, status: dryRun ? "would-install" : "installed", to });
    }
  }
  return results;
}
