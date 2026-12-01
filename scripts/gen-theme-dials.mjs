// Generates data/theme-dials.json from the slop guard theme index.
//
// The dial suggestions are a slop guard addition, not upstream content.
// Derivation, documented in docs/theme-dials.md:
//   ENERGY from posture: restrained 1, committed 2, full-palette 2, drenched 3.
//   RHYTHM from genre: modern-minimal 1, editorial 2, atmospheric 2, playful 3.
//   MOTION from posture: restrained 1, committed 2, full-palette 2, drenched 3.
// The theme Motion section always governs. These numbers are a starting
// suggestion for the Design Read, never a verdict.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = join(root, "skills", "slopguard-themes", "references", "themes", "index.json");
const outPath = join(root, "data", "theme-dials.json");

const ENERGY_BY_POSTURE = { restrained: 1, committed: 2, "full-palette": 2, drenched: 3 };
const RHYTHM_BY_GENRE = { "modern-minimal": 1, editorial: 2, atmospheric: 2, playful: 3 };
const MOTION_BY_POSTURE = { restrained: 1, committed: 2, "full-palette": 2, drenched: 3 };

const raw = JSON.parse(readFileSync(indexPath, "utf8"));
const themes = Array.isArray(raw) ? raw : raw.themes;

const dials = {};
for (const theme of themes) {
  const energy = ENERGY_BY_POSTURE[theme.posture];
  const rhythm = RHYTHM_BY_GENRE[theme.genre];
  const motion = MOTION_BY_POSTURE[theme.posture];
  if (energy === undefined || rhythm === undefined || motion === undefined) {
    throw new Error(`unknown posture or genre for theme ${theme.slug}`);
  }
  dials[theme.slug] = {
    name: theme.name,
    genre: theme.genre,
    posture: theme.posture,
    energy,
    rhythm,
    motion,
  };
}

const out = {
  version: "0.1.0",
  derivation: {
    energy: "from posture: restrained 1, committed 2, full-palette 2, drenched 3",
    rhythm: "from genre: modern-minimal 1, editorial 2, atmospheric 2, playful 3",
    motion: "from posture: restrained 1, committed 2, full-palette 2, drenched 3",
  },
  note: "Suggestions for the Design Read, written by slop guard. The theme Motion section governs. See docs/theme-dials.md.",
  themes: dials,
};

writeFileSync(outPath, JSON.stringify(out, null, 2) + "\n", "utf8");
console.log(`wrote ${outPath} with ${Object.keys(dials).length} themes`);
