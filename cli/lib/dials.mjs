// Dial suggestions per slop guard theme, from data/theme-dials.json.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");

export function loadDials() {
  return JSON.parse(readFileSync(join(ROOT, "data", "theme-dials.json"), "utf8"));
}

export function printDials(slug) {
  const data = loadDials();
  const lines = [];
  if (slug) {
    const theme = data.themes[slug];
    if (!theme) {
      return { ok: false, text: `unknown theme: ${slug}` };
    }
    lines.push(`${theme.name} (${slug})`);
    lines.push(`genre: ${theme.genre}, posture: ${theme.posture}`);
    lines.push(`suggested dials: ENERGY ${theme.energy} / RHYTHM ${theme.rhythm} / MOTION ${theme.motion}`);
    lines.push("");
    lines.push("Derivation: " + data.derivation.energy + ". " + data.derivation.rhythm + ". " + data.derivation.motion + ".");
    lines.push("These are a starting suggestion for the Design Read. The theme Motion section governs.");
    return { ok: true, text: lines.join("\n") };
  }
  lines.push("Theme dial suggestions (slop guard addition, see docs/theme-dials.md):");
  lines.push("");
  const rows = Object.entries(data.themes).sort((a, b) => a[0].localeCompare(b[0]));
  for (const [key, theme] of rows) {
    lines.push(`${key.padEnd(12)} ENERGY ${theme.energy} / RHYTHM ${theme.rhythm} / MOTION ${theme.motion}  (${theme.genre}, ${theme.posture})`);
  }
  return { ok: true, text: lines.join("\n") };
}
