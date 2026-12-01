---
name: slopguard
description: Build pages that pass both the slop guard filter and the theme gates. Use when building or auditing a page, when the user asks for a design that does not look AI-generated, or when a build needs a theme and a delivery gate in one run.
version: 0.1.0
---

# slop guard

slop guard joins two systems that handle separate halves of one job.

- **The filter.** 40 rules, R-01 to R-40, in three tiers, plus the ENERGY, RHYTHM and MOTION dials, the Design Read, and the Delivery Gate. It blocks generic UI, text and machine-shaped code. It sets no colours, fonts or layouts. Direction stays yours.
- **The themes.** 50 themes, each a paper, type, colour, surface and texture system, plus sloplint, a mechanical gate checker with gates 1 to 85 and F1 to F26 in Floor, Reflex, Finish and Ledger tiers. It deals a theme, draws the page anatomy from the visitor's job, and lints the result.

Neither stands in for the other. The filter on its own strips the slop and stops there, with no direction. A theme on its own can still ship invented numbers, dead controls and copy tells. slop guard runs both, in one workflow, and closes with one report.

## The merged workflow

### 0. Pre-flight

Study the project before anything else: its fonts, palette, framework, a locked `design.md` when one exists, and the real product. Ask a single time for the material the build depends on: photos, screenshots, real numbers. Invent nothing. When the product runs, capture it. A number with no source stays out of the page.

### 1. Design Read and dials

State one line before any generation starts:

`Reading this as: <page kind> for <audience>, in <visual language>, dial ENERGY <1-3> / RHYTHM <1-3> / MOTION <1-3>.`

The core filter gives three branches:

1. Direction exists (`DESIGN.md` or a brief carrying energy and mood): draw the dials out of it. A `Dial:` line in `DESIGN.md` wins.
2. Direction is unclear: pose exactly one deciding question, then fix the dials from the reply.
3. No direction, and nobody can be asked: mark the output `draft without direction`, set ENERGY 1, RHYTHM 1, MOTION 1, and never show it as a finished deliverable.

Treat the dials as binding requirements, not as styling notes. RHYTHM 3 beside uniform sections fails. A page billed as cinematic has to move. A page billed as still has to stay still.

### 2. Deal a theme, or go custom

Run `slopguard deal --prompt "<prompt>"` (or `node skills/slopguard-themes/scripts/theme.mjs deal`). It presents three themes that suit the prompt and clear the log. Choose one, or answer `custom` and design from the prompt alone under the same rules and checks.

A theme proposes starting dials. Look them up with `slopguard dials <slug>`. The proposal follows the theme posture and genre, as documented in `docs/theme-dials.md`. It never overrules the Design Read. Motion follows the theme Motion section.

### 3. Build

Build the page inside the dealt theme, under the slop guard rules:

- Load only the skill files the task calls for. The core `slopguard-core` skill always loads. Add `slopguard-ui` for visual work, `slopguard-copy` for text, `slopguard-human` for access, `slopguard-mobile` for responsive work, `slopguard-code` for comment cleanup, `slopguard-pixel` for pixel clones. Load `slopguard-themes` for the theme, the Picks block and the sweep.
- Give every decision a one-line reason, in writing (R-31). A decision whose reason will not fit on one line is not a valid decision.
- The Picks block holds the run's single decision record: Shape, Theme, Chrome, Hero, Signature, Sections, Material, Sweep. Its format lives in `skills/slopguard-themes/SKILL.md`.
- The first CSS comment carries the Slop guard stamp, naming the theme, the shape, the job and the axes. Put a slop guard line below it with the declared dials.
- While cloning pixels, leave slop guard off. Offer the audit a single time after the pixel gate passes.

### 4. Sweep

Run the mechanical checks first, then the human ones:

```bash
slopguard check <file-or-dir> [--render]
```

This runs sloplint, links each finding to the R rules it touches (see `data/cross-map.json` and `docs/cross-map.md`), and prints the Delivery Gate report. Fix every FAIL. Fix or waive every REFLEX, with the guard evidence in the stamp. Read and answer every Finish finding.

Then judge the gated items yourself: hero shape, template repetition, section rhythm, the accented word, the fold, the fake product, the eyebrow test, the screen budget. No script can settle those. `docs/cross-map.md` lists which gates lack a mechanical check.

For a redesign, record the starting point with `slopguard lint <path> --before`, then confirm with `--kept`. Nothing the page used to have may disappear.

### 5. Delivery Gate

Nothing ships while the gate is unclean. The report has four blocks:

1. **Hard Gate.** Every answer no. 19 rules, R-02, R-03, R-17, R-18, R-23 to R-28, R-32 to R-40. One yes is a FAIL.
2. **Purpose-Gate.** Every technique carries a stated purpose, or it goes. 12 rules.
3. **Liveliness.** Every answer yes. Dials set and explicit, output consistent with them, one focal point per screen, structural whitespace, one deliberate accent, one identity motif, Design Read declared before generating.
4. **Craftsmanship and Quality Locks.** Every answer no. C-1 to C-5 plus R-05, R-11, R-15, R-16, R-20, R-21, R-29, R-30, R-31.

`slopguard check` fills the mechanical half of this report from sloplint output. The other half is human attestation: direction, assets, claims, and the click-through (R-35). Run the app, click every control, record what happened. A PASS claimed without that record is not a PASS.

## Modes

- **during** (default): the rules steer the build, and the run ends with the Delivery Gate.
- **after**: audit work that already exists. Findings go in `slop-guard/audit-001-YYYY-MM-DD.md`, numbered, each naming the rule or gate it breaks. Change nothing until the user approves specific numbers.

Choose the mode once with `slopguard init --mode during` (or `after`, or `ask`).

## Rules that bind every file in this repo

- No em dash or en dash in any file, comment, commit message or pull request text. Use a comma or a period. R-02 forbids them in agent-written text, and slop guard applies the same ban in themes.
- No invented rule or theme. Every R rule, gate and theme ships with the repo. Additions slop guard writes itself are marked as such in `docs/` and in `data/`.
- No dependencies. The CLI uses the Node standard library only.

## Files

- `skills/slopguard-core/`, `skills/slopguard-ui/`, `skills/slopguard-copy/`, `skills/slopguard-human/`, `skills/slopguard-mobile/`, `skills/slopguard-code/`, `skills/slopguard-pixel/`: the core filter skills.
- `skills/slopguard-themes/`: the theme system, with its 50 themes, references and scripts.
- `rules.md`: the single-file slop guard filter.
- `data/cross-map.json`: theme gate to R rule mapping. `docs/cross-map.md` explains it.
- `data/theme-dials.json`: dial suggestions per theme. `docs/theme-dials.md` explains the derivation.
- `cli/slopguard.mjs`: the unified CLI. `slopguard --help` lists every command.
- `examples/`: one slopped page and the same page guarded, both checked by the smoke test.

## Attribution

Full credits in `NOTICE.md` and `LICENSE`.
