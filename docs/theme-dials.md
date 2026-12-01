# Theme dials

`data/theme-dials.json` gives an ENERGY, RHYTHM and MOTION starting value
for each of the 50 slop guard themes. These numbers are a slop guard addition.
They are a slop guard addition. The themes have no global dials, and only 16 of
the 50 themes carry per-theme dials, mostly colourways.

## Derivation

The values are generated from the theme index by
`scripts/gen-theme-dials.mjs`. The rule is fixed and documented, so any
value can be re-derived:

- **ENERGY from posture.** restrained 1, committed 2, full-palette 2,
  drenched 3. A restrained theme greets quietly. A drenched theme greets
  hard.
- **RHYTHM from genre.** modern-minimal 1, editorial 2, atmospheric 2,
  playful 3. A minimal theme holds a uniform grid. A playful theme varies
  its sections.
- **MOTION from posture.** restrained 1, committed 2, full-palette 2,
  drenched 3.

## How to use them

Treat the numbers as a starting suggestion for the Design Read, never as a
verdict. The flow is:

1. Deal a theme.
2. Read its suggestion with `slopguard dials <slug>`.
3. Read the theme Motion section. It governs. If the suggestion and the
   Motion section disagree, the Motion section wins.
4. Declare the dials in the Design Read line, from the direction and the
   theme together.

A suggestion is wrong the moment the direction says otherwise. A drenched
theme on a calm brief still takes ENERGY 1 if the brief says so.

## Table

| Theme | Genre | Posture | ENERGY | RHYTHM | MOTION |
| --- | --- | --- | --- | --- | --- |
| Almanac | editorial | restrained | 1 | 2 | 1 |
| Arcade | playful | full-palette | 2 | 3 | 2 |
| Atelier | editorial | restrained | 1 | 2 | 1 |
| Bloom | atmospheric | committed | 2 | 2 | 2 |
| Blueprint | modern-minimal | drenched | 3 | 1 | 3 |
| Broadside | editorial | committed | 2 | 2 | 2 |
| Brutal | editorial | committed | 2 | 2 | 2 |
| Carnival | editorial | full-palette | 2 | 2 | 2 |
| Cobalt | modern-minimal | restrained | 1 | 1 | 1 |
| Console | modern-minimal | restrained | 1 | 1 | 1 |
| Coral | modern-minimal | restrained | 1 | 1 | 1 |
| Darkroom | atmospheric | restrained | 1 | 2 | 1 |
| Dose | modern-minimal | committed | 2 | 1 | 2 |
| Dusk | modern-minimal | committed | 2 | 1 | 2 |
| Editorial | editorial | restrained | 1 | 2 | 1 |
| Formwork | editorial | restrained | 1 | 2 | 1 |
| Furrow | modern-minimal | committed | 2 | 1 | 2 |
| Garden | editorial | committed | 2 | 2 | 2 |
| Grid | editorial | full-palette | 2 | 2 | 2 |
| Halftone | playful | committed | 2 | 3 | 2 |
| Hedgerow | editorial | drenched | 3 | 2 | 3 |
| Hum | playful | full-palette | 2 | 3 | 2 |
| Ink | editorial | restrained | 1 | 2 | 1 |
| Kiln | atmospheric | full-palette | 2 | 2 | 2 |
| Loom | editorial | committed | 2 | 2 | 2 |
| Lumen | atmospheric | restrained | 1 | 2 | 1 |
| Manifesto | editorial | committed | 2 | 2 | 2 |
| Midnight | atmospheric | committed | 2 | 2 | 2 |
| Newsprint | editorial | restrained | 1 | 2 | 1 |
| Overprint | playful | full-palette | 2 | 3 | 2 |
| Paste-up | playful | committed | 2 | 3 | 2 |
| Piste | playful | committed | 2 | 3 | 2 |
| Refract | atmospheric | restrained | 1 | 2 | 1 |
| Ribbon | atmospheric | committed | 2 | 2 | 2 |
| Rim | modern-minimal | committed | 2 | 1 | 2 |
| Riso | editorial | committed | 2 | 2 | 2 |
| Solstice | editorial | restrained | 1 | 2 | 1 |
| Specimen | editorial | restrained | 1 | 2 | 1 |
| Spore | atmospheric | committed | 2 | 2 | 2 |
| Sport | editorial | restrained | 1 | 2 | 1 |
| Squeeze | playful | drenched | 3 | 3 | 3 |
| Sticker | playful | full-palette | 2 | 3 | 2 |
| Studio | editorial | restrained | 1 | 2 | 1 |
| Terminal | atmospheric | committed | 2 | 2 | 2 |
| Terrazzo | modern-minimal | restrained | 1 | 1 | 1 |
| Ultraviolet | modern-minimal | committed | 2 | 1 | 2 |
| Vantage | modern-minimal | restrained | 1 | 1 | 1 |
| Vellum | editorial | committed | 2 | 2 | 2 |
| Wayfind | modern-minimal | committed | 2 | 1 | 2 |
| Werkstatt | playful | full-palette | 2 | 3 | 2 |
