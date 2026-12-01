---
name: slopguard-themes
description: "Design skill for websites and new pages that look designed, not generated. Use when the user asks to build or design something new, or names slopguard-themes. Never use it on an existing design unless the user names slopguard-themes, as in `/slopguard-themes redesign <path>`."
argument-hint: "<prompt> | redesign <path> | audit <path>"
version: 0.1.0
metadata:
  opencode/slash: "true"
---

# Slop guard

It makes interfaces a coding assistant produces look crafted rather than generated: a firm floor that blocks the defaults every model absorbed in training, a dealt direction that keeps one build from copying the last, and a single idea on each screen. Past that floor the page belongs to you, as a designer who can judge.

## The Floor

This binds all output in all harnesses, with no part waivable, even when nothing else in this file gets read.

1. Route every colour and every font through a token declared at `:root` (or inside a declared theme block). Past the token block, no literal colour and no `font-family` may appear. (48)
2. Never write `transition: all`. Never animate `width`, `height`, `top` or `left`. (10a)
3. Never set a single italic word inside a roman heading. (38i)
4. Put `overflow-x: clip` on both `html` and `body`. Never `hidden`, never `100vw`. (34)
5. Grid tracks that hold images use `minmax(0, 1fr)`; display heads carry `overflow-wrap: break-word; min-width: 0`. (50)
6. Every interactive element carries `:focus-visible`, and it appears instantly. (26a, 15)
7. Every animation carries a `prefers-reduced-motion: reduce` fallback, and content stays visible with scripting off. (27, 62)
8. Never invent a metric, a testimonial, a logo wall or a case-study count. (46a)
9. Never use an eyebrow, and never set a label in tracked capitals or small caps: labels, captions, table heads, tags and nav links take the body face (or the theme's label face), one step smaller, in sentence or lower case, untracked. (54, 67)
10. Never join meta strings with middle dots, never glue arrows to link text, never use decorative status dots. (63)
11. Never use a purple-to-blue gradient, a card inside a card, an emoji as an icon, or a hand-drawn browser or OS window. (2a, 4, 30a, 47a)
12. The hero headline, its one sentence and its primary action all fit at 1280 x 800 with no scrolling. (44b)
13. Keep about 80 words on any one screen; the hero text is the headline, one sentence and its actions. (58)
14. Cap the container and centre it: at 1920 the gutters widen while the measure and the grids stay put. (44d)
15. The first non-empty line of the CSS source is the Slop guard stamp, followed by the critique line, then any waivers. (20)
16. When Node is available, run `node <skill-dir>/scripts/sloplint.mjs <output> --render` before handing anything back. Fix every `FAIL`; fix or waive every `REFLEX`.

Above the Floor, a **Reflex** gate names a default a model slides into, waivable on the record when a real reason backs it, and a **Finish** check names craft detail, to be answered, never blocking ([`references/gates.md`](references/gates.md) § 1 and § 2).

## Flow

0. Pre-flight: study the project before asking anything.
1. Ask once: material, audience, use, tone.
2. Shape: design the page, then name it.
3. Direction: deal a theme, or design freely when custom is asked for.
4. Load the layout, imagery, craft, genre and theme files and `gates.md` § 1 to § 4.
5. The Picks block, once.
6. Build: the hero first, then the page; stamp, `tokens.css`, log.
7. Sweep: `sloplint --render` until clean, the judged gates, the finish review, the material ask.

**Verbs,** only when the user names Slop guard: `redesign <target>` (a full redesign that keeps content and wiring) and `audit <target>` (a report); read [`references/redesign.md`](references/redesign.md) first. Any other change to an existing design is not a Slop guard run: do it as asked, inside the project's own system.

Codex CLI and OpenCode read `references/flow.md` § Harnesses first; other harnesses run this file as written.

### 0. Pre-flight

Check signals in this order: `design.md` or `DESIGN.md` at the root (a locked system that overrides everything below, shared across pages); `.slopguard/brand-spec.md` or a prompt naming a real brand (run [`references/brand-truth.md`](references/brand-truth.md); never theme a real brand from memory); the project's fonts, palette, spacing, motion libraries and framework (`package.json`, Tailwind config, `:root`, tokens, font links); **the product itself**: a URL, a running dev server, a project that starts with one command or an app on the machine, which the build captures with `scripts/capture.mjs` (`imagery.md` § 4); an Inspo MCP server (`mcp__inspo__*` tools: signal 8, `flow.md` § Signal 8; a `/slopguard-themes` prompt, slopguard-themes named or a custom ask beats it); an image provider configured for generated comps (signal 9, `flow.md` § Comp before build; `references/comp.md`).

Give back one block (file:line citations, what stays, what is new), cached in `.slopguard/preflight.json` (`flow.md` § Pre-flight).

### 1. Ask once

Send one message, even for a five-word prompt:

> *Before I build, I need four things. 1. **Material**, the one that matters most: what can this page actually show? Screenshots or a screen recording (or point me at the app, its URL or its folder and I will run it and take them), your own photos, real numbers (customers, uptime, prices), a quote with the name of the person who said it, logos you are allowed to use. Paste them or give me paths. Without photos I will use stand-ins from Slop guard's photo library for your own files to replace later, and I will never invent a number, a quote or a logo. 2. **Audience**: who uses this, and what do they care about? 3. **Use**: the single action the page should drive. 4. **Tone**: pick an extreme (editorial, brutalist, soft, utilitarian, luxury, playful, technical, austere). "Clean and modern" is not a tone. Add the vibe in 4 to 8 words, plus an anchor colour if you have one. Or say **go ahead** and I will infer the answers and tell you what I picked.*

A skipped field is an opt-out: infer it, state the inference in one line at the top of the reply, and stamp it. Ask no follow-up questions. Facts are never inferred: a number, quote or logo that was not given is absent, and a picture that was not given is a stand-in in a slot. When the prompt already answers all four, or when nobody can answer (a headless run, a batch), skip the question.

**Genre,** decided silently: *AI tool, generative, music, video, voice, dark, atmospheric* → **atmospheric**; *SaaS, enterprise, API, platform, developer tool, infra, B2B* → **modern-minimal**; *playful, fun, friendly, soft, kids, games, community* → **playful**; anything else → **editorial**, which covers most consumer and family prompts. Once a theme is dealt, its genre wins (genre file, stamp, `--genre`). When two non-default genres fire, add one either-or question to the message, or, on go ahead, pick one and say so.

**Scope.** A prompt naming one element (button, input, card, modal, nav, footer, tab strip, chip) or saying "just the X" is a component (`flow.md` § Component scope). A screen someone works in (a dashboard, an admin, settings, a tool) is an app screen (`flow.md` § App screens).

### 2. Shape

**Material first.** Take the inventory in one line: *real* (each concrete thing the prompt and the project supply: name, claim, numbers, places, dates, images), *pictures* (what the page shows and where each image comes from: the user's own, screenshots of the real product, the product built, the library), *absent* (each proof it will not have: logos, quotes, metrics nobody gave). The shape follows the inventory: a page with pictures leads with them (`imagery.md` § 1); a page about words carries type and facts (Long Document, Letter, Index-First, Manifesto).

**The job.** Name what a visitor comes to do (subscribe, book, visit, attend, buy, try, sign up, hire, join, listen) and look that job up in [`references/anatomy.md`](references/anatomy.md): where real sites in the category place the action, which sections they are built around (the menu, the lineup, the issues, the record), and how they end. Build the page from that anatomy, never from a default run of figures, steps and an email band (85).

Then design the page: its shape, how it opens, the content and composition of each section, the nav, the footer, what carries the hero. Start from 21 shapes in [`references/macrostructures.md`](references/macrostructures.md) (load only the file you pick); compositions, navs and footers live in `layout.md`.

**The draw.** On a theme build, once Step 3 has picked the theme, run `node <skill-dir>/scripts/theme.mjs draw --material photo|product|words --job <job> --theme <slug> [--log .slopguard/log.json]`. Clear of the log and the theme's picture, it deals a shape, the hero posture, the nav, the footer, the first section, where the action sits, two compositions to leave out and what the hero leads with. Take the deal unless the material refuses a pick, and name any swap in the Picks block: one prompt in one theme, built twice, makes two pages. **Mirror test:** would a neighbouring prompt in the same category receive this exact combination? When yes, change one decision and say which.

**Signature.** The one thing a visitor would remember: the prompt's strongest real thing shown at its best (the photograph that is the place, the product doing its one job, a price set huge because it is the offer, a control to try). Render it in the theme's material (on a custom run, in its own look), show it on the first screen, name it in the Picks block and the stamp. A number drawn as marks is a device, not a signature (82).

Hold all of it; it is spoken once, at Step 5.

### 3. Direction

The first match wins.

1. **The user named a theme** → build it (stamp `theme: <name> (by request)`).
2. **The user asked for custom** ("custom", "derive it", "bespoke", "no theme", "a world of its own") → [`references/direction.md`](references/direction.md): the design is yours. It replaces the draw, the shapes, `layout.md`, the genre file and Step 6's composition and fold rules; the Floor, the gates and the sweep hold. Silence never takes this route.
3. **Everything else deals a theme:**

```
node <skill-dir>/scripts/theme.mjs deal --genre <genre> --prompt "<the prompt>" [--log .slopguard/log.json]
```

It deals three themes that fit the prompt and clear the log. Study the three pictures, pick the one whose material can carry the prompt (motion, photographs, code), say which one and why, and load only `references/themes/<slug>.md`. Re-deal only when asked (`--reroll 1`). No Node: pick from `references/themes/index.json` by hand and stamp `deal: manual`.

A theme is a material, not a plan: it never decides what the page contains or in what order. Where it clashes with a shape, genre or craft file over material, controls or motion, the theme wins; the Floor and the user's own words beat both.

### 4. Load

Exactly these, for a page build: [`references/layout.md`](references/layout.md) · [`references/anatomy.md`](references/anatomy.md), the job's part · [`references/imagery.md`](references/imagery.md) · [`references/craft.md`](references/craft.md) · `references/genres/<genre>.md` · `references/themes/<slug>.md` and its picture, already seen at the deal (a named theme: look at `<slug>.jpg` now). From the theme take its palette balance, type voice, surfaces and its Range (the sections it makes without a photograph), never its layout · [`references/gates.md`](references/gates.md) § 1 to § 4. A custom run loads `direction.md` instead of the layout, genre and theme files.

Only when needed, in `references/`: one macrostructure file · `microinteractions.md` for stateful UI · `interaction-and-states.md` for forms · `responsive.md` for an unusual layout · `texture.md` when the theme names texture · `scroll-choreography.md` for a scroll story · `dark-mode.md` for both modes · `data-viz.md` for charts · `fonts.md` on custom runs · `design-md.md` to lock the system.

`gates.md` § 5 waits for Step 7, § 6 for the reviews; loading more is the largest avoidable cost.

### 5. The Picks block

The run's only recital of its decisions, and the user's redirect window:

```markdown
**Slop guard · v0.1.0**

- **Shape** · Workbench, from draw 7f3a2c · genre modern-minimal · job: sign up, the action in the hero and beside the price
- **Theme** · Coral, dealt 2/3 (warm grey, one coral signal, General Sans, soft pills) · clears Cobalt on paper band
- **Chrome** · nav: edge-aligned, a wordmark and one action · footer: a mast, the wordmark over the links
- **Hero** · Stage: head on columns 1 to 5, the slot on 6 to 12 at 560px, centred
- **Signature** · the invoice list chasing a late payment, built live in the hero
- **Sections** · Hero (the invoice list) · Pinned (one late payment, chased in three panels) · Switcher (the client's view and yours) · Table (pricing) · Footer
- **Material** · real: the 2-minute setup, the CSV import, Lisbon · pictures: the invoice list built in the hero, library photos of a Lisbon studio (muted) · absent: logos, quotes, metrics
- **Sweep** · run after build
```

A custom run's rows live in `direction.md`. Then one quiet line, skipped in component scope or when `design.md` exists: *System portable? Say `lock the system` for a `design.md`.*

### 6. Build

- **Start from the scaffold.** `node <skill-dir>/scripts/theme.mjs scaffold <slug>` (with the deal's `--dealt`; `--custom` on a custom run) writes `tokens.css` (the theme's tokens and the shared scale) and `base.css` (what the Floor already decided) beside the project's stylesheet, and prints the stamp skeleton, the two imports and the slot script. Write only the page.
- **Read [`references/patterns.md`](references/patterns.md) once:** controls in all eight states, a slot, a missing fact, a form that posts nowhere yet, one reveal, figures that compare. Take their shape, never their copy.
- **Hero first.** Write the nav and the hero, nothing below them yet, run `node <skill-dir>/scripts/sloplint.mjs <file> --render --stage hero`, then the hero review in fresh context (`gates.md` § 6). Build the sections once the hero ships; photo credits and page-wide checks wait for the page.
- **One idea per screen, set big.** Hero: a headline of seven words or fewer (50 characters), one sentence of twelve words or fewer, one or two actions. Six to nine sections, hero and footer included (five on a thin prompt), 450 visible words at most, each a piece of the category's own content in a composition with mass (`layout.md` § 4 and § 5). The hero is the first screen and only the first screen, its posture taken from the job (`layout.md` § 6). Fullness comes from scale and pictures, never from more words (77 to 79).
- **Show, do not describe** (`imagery.md`). The page shows the real thing: the user's pictures, screenshots of the real product taken with `scripts/capture.mjs` whenever it can be reached, the product built at full fidelity only when it cannot, or library photographs (`node <skill-dir>/scripts/theme.mjs photos "<subject>" --theme <slug>`), big, in the theme's treatment, in slots the user's files replace, each library photo credited in the footer. Pictures take at most a third of the page below the hero, never two photograph-led sections in a row, and the theme's Range carries the rest (83). Never a stock-site URL, a drawn illustration (80), an empty wash (81), a row of counting marks (82) or an invented figure.
- **Page invariants** (F15): one primary button style, one container width, one column gap below the hero, one radius per nesting level, never more centred heading groups than left-aligned ones.
- **Type and motion** (`craft.md` § 1 and § 5). The theme's faces, two families at most (three with one outlier role); body 16px or more; heads one weight and one colour (38iii); labels never mono unless mono is the material (64). Eight states on every control; `transform` and `opacity` only; one reveal at most, none where the theme keeps still, visible by default.
- **Stamp.** Line 1 of CSS is the scaffold's stamp skeleton with every field filled, then the critique line (`gates.md` § 3), then any `waive` and `answered` lines, all within the first 40 lines.
- **Existing stylesheets are append-only:** the imports go right after the last `@import`, never below a rule or a `@tailwind` directive; reuse the project's token names ([`references/export-formats.md`](references/export-formats.md)).
- **Log.** `node <skill-dir>/scripts/theme.mjs log --entry '<json>'` puts the build atop `.slopguard/log.json` with the fields rotation reads (`shape`, `theme`, `axes`, `hero`, `nav`, `footer`, `imagery`, `photos`, `entry`, `fingerprint`, `sections`, `signature`, `waived`, `prompt`) and names any you left out.

### 7. Sweep

1. `node <skill-dir>/scripts/sloplint.mjs <files> --genre <genre> --render` (`--scope component` or `--scope app` where it applies; in a framework project, `--url http://localhost:<port>/<route>` with the dev server running). Fix every FAIL and re-run until clean. The render tier writes the screenshots; never drive a browser by hand.
2. Load [`references/gates.md`](references/gates.md) § 5 and walk the J and R/J gates. Confirm or dismiss every WARN. Fix every open Floor finding; fix or waive every Reflex one; answer every Finish one.
3. The finish review in fresh context (`gates.md` § 6; the reviewer reads its prompt, you never open `review-*.md`): act on its first word (`recapture`, `rebuild`, `fix`, `ship`) and score the fixes yourself.
4. Close with the material ask: every slot, its size and what belongs there, then the one piece of material that would most improve the page.
5. Update the Picks block: any row the build changed, and the last row with the outcome (`Floor 0 FAIL · Reflex 2 (1 waived: 47b) · finish-review: subagent, 3 resolved`). A fabricated pass is itself slop.

Verification is budgeted: one batched inspection, one fix batch, at most one confirming round; each review adds one fix batch and its recapture.

## Branches

[`references/flow.md`](references/flow.md), one section at a time: component scope, app screens, signal 8, comp before build, the harness levers, the pre-flight edge cases, **fast mode** (`--fast`, or a prompt that says quick, rough or prototype) and the edit-time hook. In an existing project, name the files you will touch first; never delete a route or a component tree without a file-level plan the user approved.
