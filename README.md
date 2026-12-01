# slop guard

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/Node-18%2B-green.svg)](package.json)

Design quality toolkit. One CLI, one gate, keeps interfaces real and free of AI slop.

slop guard checks a design against 40 rules, deals a theme from a catalog of fifty materials, lints the result, and closes the run with one Delivery Gate report. It is built for people who ship interfaces and are tired of output that looks generated.

## What it does

- Checks HTML and CSS against 40 design rules, from layout and color to copy and motion.
- Deals a theme for the job: fifty materials, each with starting dials for energy, rhythm, and motion.
- Lints the result and maps every finding to the rules it touches.
- Prints one Delivery Gate report. Nothing ships until the gate is clean.
- Installs nine skills into your agent, with a saved mode preference.

## Quickstart

Needs Node 18 or later. No dependencies.

```bash
git clone https://github.com/drewdestar/slop-guard.git
cd slop-guard
node cli/slopguard.mjs init --agent claude-code --global
```

Other agents: `--agent codex`, `cursor`, `opencode`, or `agents`. Leave off
`--global` to install into the current project only. `slopguard init --list`
shows the nine skills. See [GUIDE.md](GUIDE.md) for every agent and every
option.

Then run a check:

```bash
slopguard deal --prompt "a booking page for a small hotel"
slopguard check ./index.html
```

`deal` offers three themes that fit the prompt. `check` runs the linter and prints the Delivery Gate report. It exits 1 on any FAIL or REFLEX.

## How a build runs

1. **Pre-flight.** Read the project and the real product. Ask once for the material the build needs. Nothing is invented.
2. **Design Read.** Declare one line: the page kind, the audience, the visual language, and the dials ENERGY, RHYTHM, MOTION, each 1, 2 or 3. No direction means `draft without direction` and honest dials 1, 1, 1.
3. **Deal a theme.** `slopguard deal` offers three. A theme suggests starting dials (`slopguard dials coral`), but the Design Read wins.
4. **Build.** One focal point per screen, one deliberate accent, one identity motif. Every decision gets a one-line reason, written down.
5. **Sweep and gate.** `slopguard check` prints the four Delivery Gate blocks: Hard Gate, Purpose-Gate, Liveliness, Craftsmanship. Fix every FAIL. Fix or waive every REFLEX. The human half, direction, assets, claims and the click-through, is listed as open attestation.

The full skill is `skills/slopguard/SKILL.md`. The full guide is
[GUIDE.md](GUIDE.md).

## Commands

| Command | What it does |
| --- | --- |
| `slopguard check <path> [--render] [--json]` | The linter plus the Delivery Gate report |
| `slopguard lint <path> [flags]` | The linter directly |
| `slopguard theme <args>` | Theme tools directly: deal, draw, photos, scaffold, validate, log, index, list, check |
| `slopguard deal [--prompt]` | Deal three themes |
| `slopguard draw --material --job` | Draw the page anatomy for a job |
| `slopguard dials [slug]` | Dial suggestions for one theme, or all fifty |
| `slopguard init [--agent] [--global\|--project] [--list] [--dry-run] [--force] [--update] [--mode]` | Install the skills, or refresh every installed copy with `--update` |
| `slopguard version` | Print the version |

## Skills

| Skill | Covers |
| --- | --- |
| slopguard | The merged workflow: filter plus themes in one run |
| slopguard-core | The core filter: 40 rules, dials, Design Read, Delivery Gate |
| slopguard-ui | Layout, color, components, decoration, motion, structure, performance |
| slopguard-copy | Headlines, CTAs, tone, fake stats, anti-AI writing |
| slopguard-human | Contrast, keyboard, focus, states, interaction affordances |
| slopguard-mobile | Reflow across screen widths, breakpoints, grids, overflow, tap targets |
| slopguard-code | AI-slop comments: which to remove, which to keep |
| slopguard-pixel | Reference measurement into HTML and CSS, or a measured design.md |
| slopguard-themes | 50 themes, theme dealing, lint gates, redesign and audit |

## Themes

Ten of the fifty. A theme is a material, not a plan: it never says what a page contains or in what order, so two prompts in one theme make two different pages. Each is one file of at most 8 KB in `skills/slopguard-themes/references/themes/` with a picture beside it.

<table>
  <tr>
    <td width="20%"><img src="docs/screenshots/dusk.jpg" alt="Dusk theme" /></td>
    <td width="20%"><img src="docs/screenshots/cobalt.jpg" alt="Cobalt theme" /></td>
    <td width="20%"><img src="docs/screenshots/studio.jpg" alt="Studio theme" /></td>
    <td width="20%"><img src="docs/screenshots/atelier.jpg" alt="Atelier theme" /></td>
    <td width="20%"><img src="docs/screenshots/ribbon.jpg" alt="Ribbon theme" /></td>
  </tr>
  <tr>
    <td><b>Dusk</b></td>
    <td><b>Cobalt</b></td>
    <td><b>Studio</b></td>
    <td><b>Atelier</b></td>
    <td><b>Ribbon</b></td>
  </tr>
  <tr>
    <td width="20%"><img src="docs/screenshots/furrow.jpg" alt="Furrow theme" /></td>
    <td width="20%"><img src="docs/screenshots/dose.jpg" alt="Dose theme" /></td>
    <td width="20%"><img src="docs/screenshots/refract.jpg" alt="Refract theme" /></td>
    <td width="20%"><img src="docs/screenshots/vantage.jpg" alt="Vantage theme" /></td>
    <td width="20%"><img src="docs/screenshots/hedgerow.jpg" alt="Hedgerow theme" /></td>
  </tr>
  <tr>
    <td><b>Furrow</b></td>
    <td><b>Dose</b></td>
    <td><b>Refract</b></td>
    <td><b>Vantage</b></td>
    <td><b>Hedgerow</b></td>
  </tr>
</table>

## What slop guard adds

- One CLI that runs the linter and prints the Delivery Gate report.
- A cross-map from gates to rules: 83 mappings, in `data/cross-map.json`, explained in `docs/cross-map.md`.
- Dial suggestions for all 50 themes, in `data/theme-dials.json`, explained in `docs/theme-dials.md`.
- One install for nine skills, with a saved mode preference.
- A before and after example, both checked by the smoke test, in `examples/`.

## Rules that bind this repo

- No em dash or en dash in any file, comment, commit message or pull request text. Use a comma or a period.
- No invented rule or theme. Additions are marked as slop guard work.
- No dependencies. The CLI uses the Node standard library only.

## License

MIT. See [LICENSE](LICENSE). Use it, fork it, ship it.
