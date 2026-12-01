---
name: Almanac
slug: almanac
genre: editorial
paper: mid 84 245
display: grotesk-sans Hanken Grotesk
accent: chromatic-magenta 350
posture: restrained
keywords: almanac, yearbook, field guide, reference, handbook, manual, index, catalogue, encyclopedia, data, figures, tables, statistics, research, dataset, records, directory, glossary, specifications
material: cool slate stock with a pale printed sheet, blue-black ink, Hanken Grotesk heads over Newsreader prose with mono figures, two rule weights and square corners, one chart magenta
photo: muted
pictured: Workbench, Stage hero
---

# Almanac

A handbook set out like a tide table: cool slate paper, blue black ink, Hanken Grotesk headings above Newsreader text, mono numerals lined up by the decimal, rules in two weights, and a single deep magenta, the shade a sea chart uses for its lights, used sparingly. Precision comes from the rules and the numerals, not from colour or decoration. This is neither a grey dashboard nor a warm editorial page.

## Tokens

```css
:root {
  --color-paper: oklch(84% 0.012 245); --color-paper-2: oklch(81% 0.012 245); --color-paper-3: oklch(77% 0.012 245);
  --color-ink: oklch(16% 0.020 245); --color-ink-2: oklch(24% 0.018 245); --color-muted: oklch(38% 0.016 245);
  --color-rule: oklch(73% 0.013 240); --color-rule-2: oklch(32% 0.018 240);
  --color-accent: oklch(45% 0.180 350); --color-accent-2: oklch(37% 0.160 350); --color-accent-ink: oklch(97% 0.006 245); --color-focus: oklch(46% 0.190 350);
  --color-sheet: oklch(93.5% 0.008 245);
  --font-display: "Hanken Grotesk", ui-sans-serif, system-ui, sans-serif;
  --font-body: "Newsreader", ui-serif, Georgia, serif;
  --font-outlier: "IBM Plex Mono", ui-monospace, monospace;
  --radius-card: 0; --radius-pill: 2px; --rule-hair: 1px; --rule-bar: 2px; --shadow-card: none;
  --tracking-display: -0.02em; --display-weight: 600;
}
```

## Type

- **Display:** Hanken Grotesk 600 carries every heading at `--tracking-display` and line-height 1.05, in sentence case and roman; a hero heading tightens to -0.035em with line-height 0.95. The grotesk gives the structure, while the serif never heads a section.
- **Body:** Newsreader 400 and 500, with optical sizing and line-height 1.55, carries the prose; italics appear only as emphasis inside a paragraph.
- **Labels, captions, table heads, meta:** Newsreader 500, one step smaller and in `--color-muted`, sets labels, captions, table heads and meta, always in sentence case. Mono never does this job.
- **Figures:** IBM Plex Mono 400 and 500, with `tabular-nums`, sets figures, right aligned in columns so decimals line up. Mono is for numerals only, though a single figure such as a price or a count may run large in Plex Mono 500 at -0.04em with `--text-display`.

## Surfaces

- Two rule weights do the dividing: `--rule-hair` in `--color-rule` separates rows and divisions, while `--rule-bar` in `--color-rule-2` puts one firm line below a heading or a table head. Nothing heavier appears.
- Every surface stays square, with at most a 2px radius on a control. There are no boxed cards and no shadows: depth comes from a rule and a step of paper, using `--color-paper-2` for a well or an alternate row.
- The sheet in `--color-sheet` is the printed page, a pale stock laid on the slate with a 2px ink rule at its head and hairlines inside; the product pages and tables sit on it, never a paragraph.
- Bands use `--color-paper-2`, or one `--color-ink` band with paper text and mono in the sheet colour. At most two bands fit a page, and magenta never fills one.
- Photographs show the subject at working distance, such as a harbour at low water, a slipway, or the sea under weather, from mid to far range, in flat overcast or first light, with no face toward the lens. They are square, framed by an inset 1px `--color-rule-2` outline, full bleed or across ten columns; a caption below carries a fact, and type never sits on a photograph.
- No texture appears: the paper is ruled, never a card surface.

## Range

- **The page itself:** The page itself: a table laid out as the printed book lays it out, on the sheet, with a dated head over a 2px rule, row names in Newsreader, times and heights in right aligned Plex Mono, and one row in magenta where the page points. It can carry a hero or a split on its own.
- **One chart, set large:** One chart, set large: a single magenta series at 2px across twelve columns, with the night or the off hours shaded in paper steps and every turning point labelled in mono; with a control it becomes the page's one working thing.
- **The file on the ink band:** The file on the ink band: a header row and a handful of sample lines in Plex Mono in the sheet colour, column names in magenta, and a caption saying what the full file holds.
- **A comparison of editions or plans:** A comparison of editions or plans: a table of two or three columns, with the firm rule under the head, prices as mono figures, and the actions in the last row.

## Controls

- A magenta filled control, with `--color-accent-ink` on `--color-accent`, sits beside a hairline outlined control in ink, both in Hanken Grotesk 500 at the 2px radius.
- Links appear in ink with a 1px magenta underline at a 0.15em offset that thickens on hover; inputs are square with a 1px `--color-muted` edge.
- Magenta stays under 5% of a screen: the filled control, link underlines, and the one series a chart argues from.

## Motion

Only state changes move: a linked row tints on hover, and a link underline thickens. No reveal, no count up, no marquee.

## Voice

Plain, dated and exact: name the figure, the edition, the source and the unit. Never a hype adjective.

## Do-nots

- Never a hot pink or a violet; the magenta holds at L 44, hue 350, deep enough to read as a chart print.
- Never warm or white paper; the slate at hue 245 stays tinted.
- Never a boxed card or a drop shadow; two rule weights carry every surface.
- Never a giant count as the hero, a page of small charts, or one mark for each day or port: one chart, set large, carries the data.
- Never a decorative wave or line drifting behind the type; a curve appears only as a chart with its axes.
- Never proportional figures in a column; numerals that compare are Plex Mono, tabular and right aligned.

## Build hint

```html
<link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet">
```

```css
body { color: var(--color-ink-2); }
h1, h2, h3 { font-weight: 600; color: var(--color-ink); }
.num, td.num { font-family: var(--font-outlier); font-variant-numeric: tabular-nums; text-align: right; }
thead th, .rule-firm { border-bottom: var(--rule-bar) solid var(--color-rule-2); }
th { font: 500 var(--text-sm)/1.3 var(--font-body); color: var(--color-muted); text-align: left; }
td { border-top: var(--rule-hair) solid var(--color-rule); }
.btn { border: var(--rule-hair) solid var(--color-ink); border-radius: var(--radius-pill); padding: var(--space-sm) var(--space-lg); font: 500 var(--text-sm)/1 var(--font-display); color: var(--color-ink); background: transparent; }
.btn--primary { background: var(--color-accent); border-color: var(--color-accent); color: var(--color-accent-ink); } .btn--primary:hover { background: var(--color-accent-2); }
.well { background: var(--color-paper-2); border-top: var(--rule-bar) solid var(--color-rule-2); }
.sheet { background: var(--color-sheet); border-top: var(--rule-bar) solid var(--color-ink); }
.band--ink { background: var(--color-ink); color: var(--color-paper); }
.chart .series { fill: none; stroke: var(--color-accent); stroke-width: 2; }
.photo > img { outline: var(--rule-hair) solid var(--color-rule-2); outline-offset: -1px; }
a { color: var(--color-ink); text-decoration-color: var(--color-accent); text-underline-offset: 0.15em; } a:hover { text-decoration-thickness: 2px; }
```
