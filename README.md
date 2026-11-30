# slop guard

**The anti-slop filter and the hallmark themes in one tool. One workflow, one report.**

anti-slop stops generic UI, text and AI-shaped code. hallmark deals a theme
from a catalog of fifty materials and lints the result. slop guard runs both:
the filter sets the rules and the dials, the theme gives the direction, the
linter checks the mechanics, and one Delivery Gate report closes the run.

- anti-slop v4.0.1 by Miqdad Badjuber, MIT
- hallmark v2.0.0 by Together AI, MIT
- Full credits in [NOTICE.md](NOTICE.md) and [LICENSE](LICENSE)

## Install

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

## Use it in one run

```bash
slopguard deal --prompt "a booking page for a small hotel"
slopguard check ./index.html
```

`deal` offers three themes that fit the prompt. `check` runs sloplint, maps
every finding to the R rules it touches, and prints the Delivery Gate report.
Exit 1 on any FAIL or REFLEX. Nothing ships until the gate is clean.

## How a build runs

1. **Pre-flight.** Read the project and the real product. Ask once for the
   material the build needs. Nothing is invented.
2. **Design Read.** Declare one line: the page kind, the audience, the visual
   language, and the dials ENERGY, RHYTHM, MOTION, each 1, 2 or 3. No
   direction means `draft without direction` and honest dials 1, 1, 1.
3. **Deal a theme.** `slopguard deal` offers three. A theme suggests starting
   dials (`slopguard dials coral`), but the Design Read wins.
4. **Build.** One focal point per screen, one deliberate accent, one identity
   motif. Every decision gets a one-line reason, written down.
5. **Sweep and gate.** `slopguard check` runs sloplint and prints the four
   Delivery Gate blocks: Hard Gate, Purpose-Gate, Liveliness, Craftsmanship.
   Fix every FAIL. Fix or waive every REFLEX. The human half, direction,
   assets, claims and the click-through, is listed as open attestation.

The full skill is `skills/slopguard/SKILL.md`. The full guide is
[GUIDE.md](GUIDE.md).

## Commands

| Command | What it does |
| --- | --- |
| `slopguard check <path> [--render] [--json]` | sloplint plus the Delivery Gate report |
| `slopguard lint <path> [flags]` | sloplint directly |
| `slopguard theme <args>` | theme.mjs directly: deal, draw, photos, scaffold, validate, log, index, list, check |
| `slopguard deal [--prompt]` | Deal three themes |
| `slopguard draw --material --job` | Draw the page anatomy for a job |
| `slopguard dials [slug]` | Dial suggestions for one theme, or all fifty |
| `slopguard init [--agent] [--global] [--mode]` | Install the skills |
| `slopguard version` | Print the version |

## Skills

| Skill | Covers |
| --- | --- |
| slopguard | The merged workflow: filter plus themes in one run |
| antislop | The core filter: 40 rules, dials, Design Read, Delivery Gate |
| antislop-ui | Layout, color, components, decoration, motion, structure, performance |
| antislop-copywriting | Headlines, CTAs, tone, fake stats, anti-AI writing |
| antislop-human | Contrast, keyboard, focus, states, interaction affordances |
| antislop-layoutmobile | Reflow across screen widths, breakpoints, grids, overflow, tap targets |
| antislop-code | AI-slop comments: which to remove, which to keep |
| antislop-pixel | Reference measurement into HTML and CSS, or a measured design.md |
| hallmark | 50 themes, theme dealing, sloplint gates, redesign and audit |

## Themes

Ten of the fifty. A theme is a material, not a plan: it never says what a
page contains or in what order, so two prompts in one theme make two
different pages. Each is one file of at most 8 KB in
`skills/hallmark/references/themes/` with a picture beside it.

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

## What the mix adds

Neither upstream does the whole job. [COMPARISON.md](COMPARISON.md) lists what
each one lacks and what slop guard adds. The additions, all marked as such:

- One CLI that runs sloplint and prints the Delivery Gate report.
- A cross-map from hallmark gates to anti-slop rules: 83 mappings, in
  `data/cross-map.json`, explained in `docs/cross-map.md`.
- Dial suggestions for all 50 themes, in `data/theme-dials.json`, explained
  in `docs/theme-dials.md`.
- One install for nine skills, with a saved mode preference.
- A before and after example, both checked by the smoke test, in `examples/`.

## Rules that bind this repo

- No em dash or en dash in any file, comment, commit message or pull request
  text. Use a comma or a period.
- No invented rule or theme. Every R rule comes from anti-slop, every gate
  and theme from hallmark. Additions are marked as slop guard work.
- No dependencies. The CLI uses the Node standard library only.

## License

MIT. See [LICENSE](LICENSE). Use it, fork it, ship it.
