# Fonts

This file belongs to a custom run. When a catalog theme is in play, its faces are already chosen, and this file is not a reason to reopen that choice.

**Needs before reading:** the page's idea and what it shows. **Gives:** a display face, a body face, an optional outlier, and the load rules.

## The rule

Take one display face and one body face, or let a single family do both jobs; an optional outlier is allowed exactly one role (a wordmark, a headline figure, code). On a custom run the display face must be one no catalog theme sets, so check it first: `node <skill-dir>/scripts/theme.mjs check --face "<face>"` refuses the faces already in use, and that check runs before the token is written. Every list below already leaves those faces out. Start from the class the idea calls for, narrow it to two or three faces, and settle the choice by setting the real headline in each one and looking at its shape and colour on the page. A face's name, its reputation, or a subject association is not a reason. Only free faces go in unless the user has confirmed a licence, and variable fonts are preferred.

## Banned as a default

These are the first faces every model reaches for, which is exactly why they read as unchosen: Inter, Roboto, Open Sans, Lato, Poppins, Source Sans, Nunito, Montserrat, Raleway, Work Sans, DM Sans, Plus Jakarta Sans, system-ui, Arial and Helvetica as a display or body face; Merriweather, Lora and Georgia as the body serif; Courier New or the system mono. One of them may still appear on a page when the user asks for it, or when the pre-flight found it in the project; then the stamp says so.

**Saturated** (fine faces, but the first answer, so they want an argument in the Picks block): Playfair Display, Cormorant Garamond, DM Serif Display, Fraunces, Instrument Serif, Recoleta, Space Grotesk, Hubot Sans, Bebas Neue and Unbounded as display; Geist, Instrument Sans and Mona Sans as the body or the whole page.

## Sources

- **Google Fonts.** Free, served from a CDN, works everywhere. The default source.
- **Fontshare** (Indian Type Foundry). Free for commercial use, foundry grade. One line: `<link href="https://api.fontshare.com/v2/css?f[]=<family>@<weights>&display=swap" rel="stylesheet">`.
- **A foundry** (Klim, Pangram Pangram, Production Type, Lineto, Colophon) only when the user has confirmed the licence; then ask which and pick from it directly.

## Display faces the catalog does not use

| Class | Faces (source) |
| --- | --- |
| Roman serif | EB Garamond, Cardo, Castoro, Piazzolla, Alegreya, Marcellus (Google); Gambetta, Recia (Fontshare) |
| High-contrast serif | Gloock, Libre Bodoni, Abril Fatface, Rozha One, Besley (Google); Erode, Melodrama (Fontshare) |
| Slab serif | Arvo, Hepta Slab, Domine, Alfa Slab One, Solway (Google); Bespoke Slab (Fontshare; old-style figures that ignore `lining-nums`, so figures go in the body face) |
| Grotesk sans | Rethink Sans, Reddit Sans, Albert Sans (Google); Clash Grotesk, Supreme (Fontshare) |
| Geometric sans | Lexend, League Spartan, Afacad (Google); Satoshi, Technor, Excon (Fontshare) |
| Rounded sans | Inclusive Sans, Nunito Sans at 700 only with an argument, Varela Round (Google); Chubbo, Comico (Fontshare) |
| Condensed and heavy | Teko, Tektur, Michroma, Antonio (Google); Clash Display, Panchang, Khand, Telma, Stardom, Array (Fontshare) |
| Mono as display | Space Mono, Fragment Mono, Red Hat Mono, Spline Sans Mono, Sometype Mono (Google) |
| Pixel | Press Start 2P, VT323, Pixelify Sans, Tiny5, DotGothic16, Workbench (Google) |
| Handwritten | Shantell Sans, Caveat, Gochi Hand, Reenie Beanie (Google); Sharpie (Fontshare) |

## Body faces

A body face may be one the catalog uses, since bodies are not a theme's signature. Sans: Hanken Grotesk, IBM Plex Sans, Figtree, Onest, Sofia Sans, Golos Text, Karla, Chivo, Albert Sans, Public Sans, Archivo, Manrope (Google); Switzer, General Sans, Satoshi (Fontshare). Serif: Newsreader, Source Serif 4, Literata, Spectral, Crimson Pro, EB Garamond, Piazzolla (Google); Sentient (Fontshare). Mono for code, figures and measurements: Geist Mono, JetBrains Mono, IBM Plex Mono, DM Mono, Fira Code, Azeret Mono, Chivo Mono, Overpass Mono (Google).

## The wordmark

Let the wordmark in the nav and footer take a different face from the body, and on tone-rich pages it should: when it collapses into the body family the hierarchy flattens and the page reads as un-branded. When the page has no other outlier, the wordmark is its one role:

```css
:root { --font-body: "Switzer", ui-sans-serif, system-ui, sans-serif; --font-outlier: "Gambetta", ui-serif, serif; }
.wordmark { font-family: var(--font-outlier); font-weight: 600; letter-spacing: -0.015em; }
```

One family only when the body voice is the brand (a letter, a manifesto, a long document); then the wordmark takes the family's display cut or its heaviest weight. A product page whose wordmark is the body face at 600 is the un-designed default.

## Loading

- Load only the weights the page uses, as one `<link>` per source, with `display=swap`; `<link rel="preconnect">` to the host first.
- A self-hosted face's `@font-face` carries `font-display: swap` and a metric-matched fallback (`size-adjust`, `ascent-override`, `descent-override`, `line-gap-override`) so the swap does not reflow the fold.
- Never synthesise bold or italic: `font-synthesis: none`, and load the italic if a head uses it.
- A variable font loads once and gives every weight; prefer it where the family ships one.
