# Examples

Two pages for the same fictional product, a garden bed planner called
Allotment. Both are demo pages. Nothing on them is a real claim about a real
product.

## slopped.html

The page before slop guard. It fails sloplint with 64 FAILs and 2 REFLEX
findings, including: a purple to blue gradient (2a), an eyebrow and tracked
caps labels (54, 67), an invented 10,000 percent ROI and a fake testimonial
(46a, 19), Inter as the display face (1), emoji icons (30a), a card inside a
card (4), `transition: all` (10a), colour literals with no tokens (48), a
missing stamp (20), and no focus state or reduced-motion fallback (26a, 27).

```bash
node ../skills/slopguard-themes/scripts/sloplint.mjs slopped.html
```

Exit 1.

## guarded.html

The same product after slop guard. Built in the Coral theme, with the theme
tokens adapted from `skills/slopguard-themes/references/themes/coral.md` (texture
tokens left out, the page uses no generated textures), dials ENERGY 1,
RHYTHM 1, MOTION 1, and a Slop guard stamp plus a slop guard line. It passes
sloplint clean: 0 FAIL, 0 REFLEX, 0 WARN.

```bash
node ../skills/slopguard-themes/scripts/sloplint.mjs guarded.html
slopguard check guarded.html
```

Both exit 0. `slopguard check` prints the Delivery Gate report with the
mechanical half filled in and the human half listed as open attestation.

## What changed between them

- A real product voice replaced the buzzwords. No invented numbers, no fake
  testimonial, no logo wall.
- One theme, Coral, replaced the default gradient and the stock swatch. All
  colours and fonts are tokens.
- The eyebrow and the tracked caps labels are gone. Sections open with a
  plain heading.
- The three identical icon cards became a numbered list with different
  lengths.
- The fake send became real anchors. Every link and button goes somewhere
  on the page.
- Focus is visible and instant. Motion stops under reduced motion.
- The stamp records the decisions: shape, theme, job, axes, dials.
