# Responsive

Reach for this file when the layout is unusual. Nothing on the page may depend on a desktop: from 320 to 1920 CSS pixels it has to render without fault.

## What the script checks and what it cannot

The mechanical half belongs to sloplint, at 320, 375, 414, 768, 1024, 1280, 1440 and 1920: horizontal scroll together with `overflow-x: clip` (34), controls that wrap (49), image tracks and display heads (50), radio tabs (53), and sticky elements stacked on each other (56). The rest is yours to check by eye at each width: every desktop sidebar or filter column has to collapse into a menu or a disclosure, section heads have to stack to one column, and a per-theme override has to carry its own mobile rule.

## Breakpoints

The whole page shares two of them, written in `rem` so they follow the user's font size. At both, the scaffold steps its tokens down. Under 60rem, about 960px, the layout breakpoint, gutters drop to 24px and the three section gaps become 80, 96 and 120px. Under 40rem, about 640px, the type breakpoint, gutters drop to 16px, the section gaps become 56, 72 and 96px, and column gaps become 16px. Keep component rules on the same two widths, and keep one direction for the whole page. A third breakpoint appears only where the content itself breaks.

- **Under 60rem:** multi-column grids go to one column, tilts and clip effects drop, sticky panes unstick, and every hero posture collapses to content height (Poster may stay full-bleed).
- **Under 40rem:** display sizes step down, margin captions move inline, and annotations consolidate.

## Fluid and discrete

Sizes that change continuously take `clamp()`; the scale's display tokens already do this. Layouts that change discretely take media queries. Capability is detected with `@media (hover: hover)` and `(pointer: coarse)`, never with width:

```css
@media (hover: hover) { .link:hover { text-decoration-thickness: 2px; } }
@media (pointer: coarse) { .btn { min-height: 48px; } }
```

Body-adjacent UI, meta, nav links, controls, runs larger on a phone and tightens at 60rem (`craft.md` § 9).

## Clickable text never wraps

From 320 to 1920, buttons, primary nav links and CTAs stay single-line (49a), and so do footer links, tabs and breadcrumbs, unless a real phrase cannot shorten (49b). When one wraps, fix it in this order:

1. **Shorten the label.** *Get started free* becomes *Start free*; *Read the documentation* becomes *Read the docs*.
2. **Put `white-space: nowrap`** on the control, and let the row around it reflow.
3. **Collapse the row**, not the labels: under 60rem the links that no longer fit go behind a menu, while two or three short ones that fit stay in the bar.

## Units and safe areas

- Heights that meet mobile browser chrome take `dvh` or `svh`; a hero never takes `vh` (6a). Widths take `width: 100%`, never `100vw` (34).
- With `viewport-fit=cover`, the safe area folds into the gutter token: `--gutter: max(16px, env(safe-area-inset-left))`.

## Tables, images, languages

- **Tables** on a phone keep two columns in view, the one that names the row and the one that acts on it: restack each row as a labelled block, or pin the first column (`craft.md` § 9, F25). Ten columns on a phone is a redesign, not a squeeze.
- **Images** get `srcset` with width descriptors, `<picture>` for a different crop, `width` and `height` attributes on every image, and `loading="lazy"` below the fold, never on the LCP element.
- **Languages** get logical properties (`margin-inline-start`, `padding-block`), room for strings 30 to 40% longer, and no hard-coded date or number formats.

Never: device sniffing instead of feature queries, hover-only interactions, breakpoints in `px`.
