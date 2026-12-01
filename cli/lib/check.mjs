// Runs sloplint and builds a Delivery Gate report from its findings.
// The mechanical half of the gate comes from sloplint. The human half
// (direction, assets, claims, click-through) is listed as open items
// that need attestation. Nothing here invents a rule or a gate.

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const SLOP_LINT = join(ROOT, "skills", "slopguard-themes", "scripts", "sloplint.mjs");
const CROSS_MAP_PATH = join(ROOT, "data", "cross-map.json");

export function loadCrossMap() {
  return JSON.parse(readFileSync(CROSS_MAP_PATH, "utf8"));
}

export function runSloplint(targets, { render = false } = {}) {
  const args = [SLOP_LINT, ...targets, "--json"];
  if (render) args.push("--render");
  const result = spawnSync(process.execPath, args, { encoding: "utf8" });
  const text = (result.stdout || "").trim();
  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = null;
  }
  return { status: result.status, stdout: result.stdout, stderr: result.stderr, parsed };
}

function findDialLine() {
  for (const name of ["DESIGN.md", "design.md"]) {
    const path = resolve(process.cwd(), name);
    if (existsSync(path)) {
      const text = readFileSync(path, "utf8");
      const match = text.match(/^.*Dial:.*$/m);
      return { file: name, line: match ? match[0].trim() : null };
    }
  }
  return { file: null, line: null };
}

// Rules no mechanical check can settle. They stay open until a human
// attests them. Listed from the slop guard Delivery Gate.
const MANUAL_ITEMS = [
  { rule: "R-23", item: "No visual asset was made without explicit instruction or confirmation, or an honest placeholder was used." },
  { rule: "R-37", item: "Design direction was loaded from DESIGN.md or a brief, or the output is labelled draft without direction with honest dials 1, 1, 1." },
  { rule: "R-38", item: "Every claim, feature, testimonial, stat, nav item and visual comes from real information or an explicit placeholder." },
  { rule: "R-17", item: "Every number on the page has a real source. (46a catches invented metrics in markup, the rest needs a human.)" },
  { rule: "R-18", item: "Every testimonial is real. (46a catches invented ones in markup, the rest needs a human.)" },
  { rule: "R-24", item: "Every nav link points at a real page or section." },
  { rule: "R-28", item: "Every FAQ question answers a real user concern for this product." },
  { rule: "R-33", item: "No feature was added by a script patching source or CSS." },
  { rule: "R-34", item: "If there is a theme toggle, both modes work fully." },
  { rule: "R-35", item: "The app was run and every interactive element was clicked, with the result recorded." },
];

export function buildReport(targets, sloplintResult, crossMap) {
  const summary = sloplintResult.parsed?.summary || { fails: 0, reflex: 0, warns: 0, waived: 0, answered: 0, dismissed: 0, notes: 0, files: 0, render: "off" };
  const findings = sloplintResult.parsed?.findings || [];
  const byGate = new Map(crossMap.mappings.map((m) => [String(m.gate), m]));

  const fails = findings.filter((f) => f.grade === "FAIL");
  const reflex = findings.filter((f) => f.grade === "REFLEX");
  const warns = findings.filter((f) => f.grade === "WARN");
  const finish = findings.filter((f) => String(f.gate).startsWith("F"));

  const mapFinding = (f) => {
    const entry = byGate.get(String(f.gate));
    return {
      gate: String(f.gate),
      grade: f.grade,
      tier: f.tier || (entry ? entry.tier : "unknown"),
      file: f.file,
      line: f.line,
      evidence: f.evidence,
      fix: f.fix,
      rules: entry ? entry.rules : [],
      strength: entry ? entry.strength : null,
      note: entry ? entry.note : "Theme gate with no R equivalent.",
    };
  };

  const dial = findDialLine();
  const mechanicalPass = summary.fails === 0 && summary.reflex === 0;

  return {
    tool: "slopguard check",
    version: crossMap.version,
    targets,
    sloplint: summary,
    blocks: {
      hardGate: {
        title: "Block 1: Hard Gate",
        requirement: "Every answer no.",
        items: fails.map(mapFinding),
      },
      purposeGate: {
        title: "Block 2: Purpose-Gate",
        requirement: "Every technique has a stated purpose, or it goes.",
        items: reflex.map(mapFinding),
      },
      liveliness: {
        title: "Block 3: Liveliness",
        requirement: "Every answer yes. Checked by a human, not by this command.",
        dialFile: dial.file,
        dialLine: dial.line,
        items: [
          "Dials set and explicit (DESIGN.md Dial line found: " + (dial.line ? "yes" : "no") + ").",
          "Output consistent with the declared dials.",
          "One clear focal point per screen.",
          "Whitespace is structural, not leftover.",
          "One deliberate accent, not zero, not everywhere.",
          "One identity motif, repeated.",
          "Design Read declared before generating.",
        ],
      },
      craftsmanship: {
        title: "Block 4: Craftsmanship and Quality Locks",
        requirement: "Every answer no. Finish findings are read and answered, never blocking.",
        items: [...warns.map(mapFinding), ...finish.filter((f) => f.grade !== "WARN").map(mapFinding)],
        answered: summary.answered,
        dismissed: summary.dismissed,
      },
    },
    manualAttestation: MANUAL_ITEMS,
    verdict: mechanicalPass
      ? "MECHANICAL PASS. sloplint is clean: 0 FAIL, 0 REFLEX. Human attestation above is still open."
      : "FAIL. Fix every FAIL, then fix or waive every REFLEX. Do not ship.",
    pass: mechanicalPass,
  };
}

export function printReport(report) {
  const lines = [];
  lines.push("slop guard check");
  lines.push(`targets: ${report.targets.join(", ")}`);
  const s = report.sloplint;
  lines.push(`sloplint: ${s.fails} FAIL, ${s.reflex} REFLEX, ${s.warns} WARN, ${s.waived} waived, ${s.answered} answered, ${s.dismissed} dismissed, ${s.notes} notes, ${s.files} files, render ${s.render}`);
  lines.push("");

  const printItems = (items) => {
    if (items.length === 0) {
      lines.push("  (none)");
      return;
    }
    for (const item of items) {
      const rules = item.rules && item.rules.length > 0 ? ` [${item.rules.join(", ")}]` : " [no R equivalent]";
      lines.push(`  gate ${item.gate} (${item.grade})${rules}: ${item.evidence} (${item.file}:${item.line})`);
      lines.push(`    fix: ${item.fix}`);
    }
  };

  lines.push("Block 1: Hard Gate. Every answer no.");
  printItems(report.blocks.hardGate.items);
  lines.push("");
  lines.push("Block 2: Purpose-Gate. Every technique has a stated purpose, or it goes.");
  printItems(report.blocks.purposeGate.items);
  lines.push("");
  lines.push("Block 3: Liveliness. Every answer yes. Human check, not mechanical.");
  lines.push(`  Dial line in ${report.blocks.liveliness.dialFile || "no DESIGN.md"}: ${report.blocks.liveliness.dialLine || "none"}`);
  for (const item of report.blocks.liveliness.items) lines.push(`  - ${item}`);
  lines.push("");
  lines.push("Block 4: Craftsmanship and Quality Locks. Finish findings are read and answered.");
  printItems(report.blocks.craftsmanship.items);
  lines.push(`  answered: ${report.blocks.craftsmanship.answered}, dismissed: ${report.blocks.craftsmanship.dismissed}`);
  lines.push("");
  lines.push("Manual attestation. A human still has to confirm each one:");
  for (const item of report.manualAttestation) {
    lines.push(`  [ ] ${item.rule}: ${item.item}`);
  }
  lines.push("");
  lines.push(`Verdict: ${report.verdict}`);
  return lines.join("\n");
}
