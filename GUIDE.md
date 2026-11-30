# Guide

## Install

slop guard needs Node 18 or later, and nothing else. The CLI uses the Node
standard library only. The browser checks (`slopguard check --render`,
screenshots) also need `puppeteer-core` installed globally and Chrome;
without them the static checks still run.

```bash
git clone https://github.com/drewdestar/slop-guard.git
cd slop-guard
```

### Install the skills

```bash
node cli/slopguard.mjs init --agent claude-code --global
```

`--agent` takes `claude-code`, `codex`, `cursor`, `opencode`, `agents`, or
`all`. Leave off `--global` to install into the current project. `--force`
overwrites skills that are already there. `--dry-run` prints what would be
copied. `--list` prints the nine skills.

Where they land:

| Agent | Project | Global |
| --- | --- | --- |
| Claude Code | `.claude/skills/` | `~/.claude/skills/` |
| Codex | `.codex/skills/` | `~/.agents/skills/` |
| Cursor | `.cursor/skills/` | `~/.cursor/skills/` |
| OpenCode | `.opencode/skills/` | `~/.config/opencode/skills/` |
| agents (shared) | `.agents/skills/` | `~/.agents/skills/` |

After installing, start a new agent session. Skills load when a session
starts.

### Use without installing

Every command works from the clone without installing the skills:

```bash
node cli/slopguard.mjs check ./index.html
node cli/slopguard.mjs deal --prompt "a booking page for a small hotel"
```

The single-file anti-slop filter, `antislop.md`, works on its own too: paste
it into any chat window.

## Modes

slop guard runs in one of two modes. Save the preference once:

```bash
node cli/slopguard.mjs init --mode during
```

Use `after` for the other mode, `ask` to be asked every session. The setting
lives in `~/.config/slopguard/settings.json`.

- **during** (default): the rules guide the build, and the run closes with
  the Delivery Gate report.
- **after**: audit work that already exists. Findings go in
  `slop-guard/audit-001-YYYY-MM-DD.md`, numbered, each citing the rule or
  gate it breaks. Change nothing until the user approves specific numbers.

## The workflow, step by step

### 0. Pre-flight

Read the project first: fonts, palette, framework, a locked `design.md` if
one exists, and the real product. Ask once for the material the build needs:
photos, screenshots, real numbers. Nothing is invented. If the product runs,
capture it. If a number has no source, it does not appear.

### 1. Design Read and dials

Before generating anything, declare one line:

`Reading this as: <page kind> for <audience>, in <visual language>, dial ENERGY <1-3> / RHYTHM <1-3> / MOTION <1-3>.`

| Dial | 1 (Calm) | 2 (Balanced) | 3 (Bold) |
| --- | --- | --- | --- |
| ENERGY | Linear, GOV.UK | Stripe, Vercel | Awwwards, agency portfolio |
| RHYTHM | Uniform grid | Consistent with breaks | Asymmetric, mixed composition |
| MOTION | Hover states only | Scroll reveal, transitions | Parallax, pinned, choreographed |

The anchors are taste references for judging a value, not things to copy.
Three levels, not ten, because a reviewer can reliably judge whether one
section is uniform or varied, and cannot reliably judge whether something
is a 6 or a 7.

Three branches:

1. Direction exists: infer the dials from it. A `Dial:` line in `DESIGN.md`
   wins.
2. Direction is ambiguous: ask exactly one deciding question, then set the
   dials from the answer.
3. No direction and the user cannot be asked: label the output
   `draft without direction`, set ENERGY 1, RHYTHM 1, MOTION 1, and do not
   present it as a deliverable.

### 2. Deal a theme

```bash
slopguard deal --prompt "a booking page for a small hotel"
```

The deal is weighted, not pure chance: keyword fit, genre fit, the last
three builds are blocked, and the three picks must differ on paper, display
and accent. `--reroll 1` shifts the hand. See the theme file for its
material, tokens, type, surfaces, range, controls, motion, voice and
do-nots. A build reads exactly one theme file.

A theme suggests starting dials:

```bash
slopguard dials coral
slopguard dials
```

The suggestion comes from the theme posture and genre. It never overrides
the Design Read, and the theme Motion section governs motion. Derivation is
in `docs/theme-dials.md`.

Say `custom` to drop the themes and design from the prompt alone, under the
same rules and checks.

### 3. Build

- Load only the skill files the task needs. The core `antislop` skill always
  loads. Add `antislop-ui`, `antislop-copywriting`, `antislop-human`,
  `antislop-layoutmobile`, `antislop-code` or `antislop-pixel` when the task
  calls for them. Load `hallmark` for the theme, the Picks block and the
  sweep.
- Every decision gets a one-line reason, written down (R-31). If the reason
  cannot be written in one line, the decision is not valid.
- The Picks block is the single decision record for the run: Shape, Theme,
  Chrome, Hero, Signature, Sections, Material, Sweep. Its format is in
  `skills/hallmark/SKILL.md`.
- The first CSS comment is the Hallmark stamp, with the theme, the shape,
  the job and the axes. Add a slop guard line under it with the declared
  dials.
- The hero is built alone, rendered and reviewed cold before the rest of the
  page exists.
- During a pixel clone, do not apply anti-slop. Offer the audit once after
  the pixel gate passes.

### 4. Sweep

```bash
slopguard check ./index.html
slopguard check ./src --render
```

`check` runs sloplint and prints the Delivery Gate report. `--render` adds
the render tier at eight widths, 320 to 1920, and needs Chrome. `--json`
prints the report as JSON for CI.

Fix every FAIL. Fix or waive every REFLEX, with the guard evidence in the
stamp. Read and answer every Finish finding. Then walk the judged gates
yourself: hero shape, template repetition, section rhythm, the accented
word, the fold, the fake product, the eyebrow test, the screen budget. A
script cannot settle those.

For a redesign, record first, then verify nothing went missing:

```bash
slopguard lint ./src/app --before
slopguard lint ./src/app --kept
```

`lint` runs sloplint directly, with its own output and flags.

### 5. Delivery Gate

Nothing ships until the gate is clean. The report has four blocks:

1. **Hard Gate.** Every answer no. 19 rules: R-02, R-03, R-17, R-18, R-23
   to R-28, R-32 to R-40. One yes is a FAIL.
2. **Purpose-Gate.** Every technique has a stated purpose, or it goes.
   12 rules.
3. **Liveliness.** Every answer yes. Dials set and explicit, output
   consistent with them, one focal point per screen, structural whitespace,
   one deliberate accent, one identity motif, Design Read declared before
   generating.
4. **Craftsmanship and Quality Locks.** Every answer no. C-1 to C-5 plus
   R-05, R-11, R-15, R-16, R-20, R-21, R-29, R-30, R-31.

`slopguard check` fills the mechanical half of this report from sloplint
output. The other half is human attestation, printed as open items: the
direction, the assets, the claims, and the click-through (R-35). Run the
app, click every control, record what happened. A PASS claimed without that
record is not a PASS.

## The cross-map

`data/cross-map.json` maps hallmark gates to the anti-slop rules they touch.
`docs/cross-map.md` explains it: 83 mappings, 30 hallmark-only gates, 18
antislop-only rules. A mapping is `direct` when the gate checks the same
thing the rule forbids, and `partial` when the gate checks one half of the
rule. Use it to read a `slopguard check` report: each finding carries its
gate, its grade, and its R rules.

## Redesign and audit

Rebuild a page and keep its content and wiring, or report only. These are
skill invocations, not CLI commands. Ask the agent:

```text
use hallmark to redesign ./src/app
use hallmark to audit ./index.html
```

Three depths: `polish` (only the tells), `restyle` (keep the layout), `full`
(change the system and the layout). The full flow is in
`skills/hallmark/references/redesign.md`.

## Pixel clones

`antislop-pixel` reproduces a reference website 1:1, or extracts a measured
`design.md`, from a screenshot, a live link, or a screen recording. Read
`skills/antislop-pixel/SKILL.md` first. It needs Python 3 and Playwright for
live capture, and ffmpeg for recordings. Run `doctor.py` once per machine to
check the local tools.

## FAQ

**Is slop guard a style guide?**
No. anti-slop is a filter, hallmark is a material system. Together they
refuse technique without purpose and give the page a direction. The
direction itself is still yours.

**Which agents does it work with?**
Claude Code, Codex, Cursor, OpenCode, and anything that reads a shared
`.agents/skills/` folder. The skills are plain Markdown, so other agents can
read them from the `skills/` folder directly.

**Does check replace the human review?**
No. It automates the mechanical half of the Delivery Gate. The judged gates
and the click-through still need a person.

**Can I use only one half?**
Yes. The anti-slop skills and the hallmark skill are intact in `skills/`.
Use either alone. The mix is in the `slopguard` skill and the CLI.

**Why is there no em dash anywhere?**
R-02 forbids em dashes in agent-written text, and hallmark validates the
same ban in themes. This repo enforces it with `npm run check`.
