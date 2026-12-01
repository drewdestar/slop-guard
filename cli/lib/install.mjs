// Installs the slop guard skills into agent skill folders.
// Kept small: copy folders, write no pointers, support the agents below.
// Zero dependencies.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

export const SKILLS = [
  { name: "slopguard", about: "Orchestrator: filter plus themes in one workflow." },
  { name: "slopguard-core", about: "Core filter: 40 rules, dials, Design Read, Delivery Gate." },
  { name: "slopguard-ui", about: "Layout, color, components, decoration, motion, structure, performance." },
  { name: "slopguard-copy", about: "Headlines, CTAs, tone, fake stats, anti-AI writing." },
  { name: "slopguard-human", about: "Contrast, keyboard, focus, states, interaction affordances." },
  { name: "slopguard-mobile", about: "Reflow across screen widths, breakpoints, grids, overflow, tap targets." },
  { name: "slopguard-code", about: "AI-slop comments: which to remove, which to keep." },
  { name: "slopguard-pixel", about: "Reference measurement: screenshot, link or recording into HTML and CSS, or a measured design.md." },
  { name: "slopguard-themes", about: "50 themes, theme dealing, sloplint gates, redesign and audit." },
];

// One row per agent the installer knows. `project` is the folder inside a
// project, `global` the folder under the home directory. `readsAlso` lists
// the other project folders the agent loads skills from besides its own, so
// installing into two of them can be named instead of found later as a
// skill that sometimes loads and sometimes does not.
export const AGENTS = {
  "claude-code": {
    label: "Claude Code",
    project: ".claude/skills",
    global: join(homedir(), ".claude", "skills"),
  },
  antigravity: {
    label: "Antigravity",
    project: ".agents/skills",
    global: join(homedir(), ".gemini", "config", "skills"),
  },
  codex: {
    label: "Codex",
    project: ".codex/skills",
    global: join(homedir(), ".agents", "skills"),
    readsAlso: [".agents/skills"],
  },
  opencode: {
    label: "OpenCode",
    project: ".opencode/skills",
    global: join(homedir(), ".config", "opencode", "skills"),
    readsAlso: [".claude/skills", ".agents/skills"],
  },
  cursor: {
    label: "Cursor",
    project: ".cursor/skills",
    global: join(homedir(), ".cursor", "skills"),
  },
  cline: {
    label: "Cline",
    project: ".cline/skills",
    global: join(homedir(), ".cline", "skills"),
    readsAlso: [".claude/skills"],
  },
  amp: {
    label: "Amp",
    project: ".agents/skills",
    global: join(homedir(), ".config", "agents", "skills"),
    readsAlso: [".claude/skills"],
  },
  gemini: {
    label: "Gemini CLI",
    project: ".gemini/skills",
    global: join(homedir(), ".gemini", "skills"),
  },
  hermes: {
    label: "Hermes",
    project: ".hermes/skills",
    global: join(homedir(), ".hermes", "skills"),
    readsAlso: [".agents/skills"],
  },
  copilot: {
    label: "GitHub Copilot",
    project: ".agents/skills",
    global: join(homedir(), ".agents", "skills"),
    readsAlso: [".claude/skills"],
  },
  kimi: {
    label: "Kimi Code",
    project: ".agents/skills",
    global: join(homedir(), ".agents", "skills"),
  },
  deepseek: {
    label: "DeepSeek Harness",
    project: ".agents/skills",
    global: join(homedir(), ".agents", "skills"),
  },
  muse: {
    label: "Muse Code",
    project: ".agents/skills",
    global: join(homedir(), ".agents", "skills"),
    readsAlso: [".claude/skills", ".codex/skills"],
  },
  kilo: {
    label: "Kilo Code",
    project: ".agents/skills",
    global: join(homedir(), ".agents", "skills"),
  },
  qoder: {
    label: "Qoder",
    project: ".qoder/skills",
    global: join(homedir(), ".qoder", "skills"),
  },
  pi: {
    label: "Pi",
    project: ".pi/skills",
    global: join(homedir(), ".pi", "agent", "skills"),
    readsAlso: [".agents/skills"],
  },
  qwen: {
    label: "Qwen Code",
    project: ".qwen/skills",
    global: join(homedir(), ".agents", "skills"),
    readsAlso: [".agents/skills"],
  },
  agents: {
    label: "Shared folder",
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

function baseFor(agent, scope) {
  return scope === "global" ? agent.global : resolve(process.cwd(), agent.project);
}

// The release an installed copy came from, or null when it predates the
// VERSION file. Only the core skill carries one.
export function installedVersion(folder) {
  try {
    return readFileSync(join(folder, "slopguard-core", "VERSION"), "utf8").trim();
  } catch {
    return null;
  }
}

export function install({ skillsRoot, agents, scope, force, dryRun }) {
  const results = [];
  const copied = new Set();
  for (const agent of agents) {
    const def = AGENTS[agent];
    if (!def) throw new Error(`unknown agent: ${agent}`);
    const base = baseFor(def, scope);
    for (const skill of SKILLS) {
      const from = join(skillsRoot, skill.name);
      const to = join(base, skill.name);
      if (!existsSync(from)) {
        results.push({ agent, skill: skill.name, status: "missing-source", to });
        continue;
      }
      if (copied.has(to)) {
        results.push({ agent, skill: skill.name, status: "shared", to });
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
      copied.add(to);
      results.push({ agent, skill: skill.name, status: dryRun ? "would-install" : "installed", to });
    }
  }
  return results;
}

// Every folder on disk that already holds at least one slop guard skill,
// one entry per folder. Several agents can share one folder, so folders
// are deduped by path and list every agent that points at them.
export function findInstalled({ skillsRoot }) {
  const found = [];
  const seen = new Map();
  for (const [name, def] of Object.entries(AGENTS)) {
    for (const scope of ["project", "global"]) {
      const base = baseFor(def, scope);
      let present = [];
      try {
        present = readdirSync(base).filter((entry) => SKILLS.some((s) => s.name === entry));
      } catch {
        present = [];
      }
      if (present.length === 0) continue;
      const key = `${scope}:${base}`;
      const existing = seen.get(key);
      if (existing) {
        existing.agents.push(name);
        continue;
      }
      const entry = {
        agents: [name],
        agent: name,
        scope,
        path: base,
        skills: present,
        version: installedVersion(base),
      };
      seen.set(key, entry);
      found.push(entry);
    }
  }
  return found;
}

// Refresh every installed copy with the release in skillsRoot. Returns one
// entry per folder found, with the version it came from and the version it
// now holds. Folders that hold only some skills get the missing ones added.
export function updateInstalled({ skillsRoot, dryRun = false }) {
  const folders = findInstalled({ skillsRoot });
  const results = [];
  for (const folder of folders) {
    const before = folder.version;
    const installed = install({
      skillsRoot,
      agents: [folder.agent],
      scope: folder.scope,
      force: true,
      dryRun,
    });
    const count = installed.filter((r) => r.status === "installed" || r.status === "shared").length;
    results.push({
      agent: folder.agent,
      scope: folder.scope,
      path: folder.path,
      from: before,
      to: dryRun ? before : installedVersion(folder.path),
      skills: count,
      dryRun,
    });
  }
  return results;
}

// Agents that would read the same skill names from two project folders
// after installing into the selected agents. Project scope only: global
// folders do not collide this way.
export function findDuplicateReads(agents, scope) {
  if (scope !== "project") return [];
  const targets = new Map();
  for (const name of agents) {
    const def = AGENTS[name];
    if (!def) continue;
    targets.set(resolve(process.cwd(), def.project), name);
  }
  const found = [];
  for (const name of agents) {
    const def = AGENTS[name];
    if (!def || !def.readsAlso) continue;
    const others = def.readsAlso
      .map((dir) => resolve(process.cwd(), dir))
      .filter((dir) => targets.has(dir) && dir !== resolve(process.cwd(), def.project));
    if (others.length > 0) {
      found.push({ agent: name, paths: [resolve(process.cwd(), def.project), ...others] });
    }
  }
  return found;
}
