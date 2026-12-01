# Microinteractions

This file is for pages with stateful UI. `craft.md` § 5 owns the durations, the three easings and the bans; `gates.md` owns the tells (10, 11, 12, 15, 16, 17, 18, 26, 27, 62); the theme's Motion section decides how much moves. The recipes are this file's job, and none of them is repeated anywhere else.

## Principles

- **Motion has a job or it is cut.** Every animation clarifies, guides or confirms. Ask what would be lost if it were instant; if nothing, remove it.
- **Silent success.** When the user can see the result, no toast. Toasts are for failures and for effects the page cannot show.
- **Optimism with rollback.** Update the interface at once, send the request behind it, and roll back with a way to retry when it fails.
- **Reduced motion is a state, not an afterthought.** Every recipe below names it: spatial motion collapses to a 150ms opacity crossfade, functional state still changes.
- **Keyboard first.** Every hover affordance has a focus equivalent; nothing is hover-only.
- **Three primitives at most per page** (a reveal, a hover signal, one functional loop such as a marquee or a counter count as three). A theme whose character is still runs none beyond functional state changes.

## Recipes

The durations are `--dur-micro` 120ms, `--dur-short` 220ms and `--dur-long` 420ms. Enters take `--ease-out`, exits take `--ease-in` at 60 to 75% of the enter, and toggles take `--ease-in-out`. A spring appears only under a declared spring posture on a playful theme, on the primary control and one character moment (12).

**Button press.** Hover gives one signal, a colour change, and the press itself is a 1px drop that releases on pointer up. The focus ring never animates.

```css
.btn { transition: background-color var(--dur-short) var(--ease-out), transform var(--dur-micro) var(--ease-out); }
.btn:hover { background: var(--color-paper-3); }
.btn:active { transform: translateY(1px); }
```

**Input focus.** The outline shows at once, inset on inputs. The border may deepen one step, but its width never changes (39a). At rest the label sits above the field and never moves: a floating label begins life as a placeholder, and that is the tell.

**Validation.** Validate first on blur, once the field has been touched, and then on every input; never on the first keystroke. The error takes the helper's place in the same reserved line (F14): what broke, why, and what to do. Put `aria-invalid` and `aria-describedby` on the field.

**Toast.** Failures and invisible effects only (16). Everything lives in one corner, the newest pushes the stack one way, and nothing else repositions. In over `--dur-long`, 4 to 6s dwell, out at 65%; auto-dismiss pauses on hover and focus. An error toast carries one retry action and does not leave on its own.

**Modal.** Open a `<dialog>` with `showModal()`, and put `inert` on the page behind it. The backdrop fades and the panel scales 0.96 to 1 over `--dur-long` `--ease-out`; closing runs at about 65% with `--ease-in`. First focus goes to the first interactive element, not the close button. Under reduced motion, the 150ms crossfade.

**Menu.** The Popover API gives light-dismiss, Escape and stacking for free, and CSS anchor positioning flips within 16px of an edge. Opening runs over `--dur-short` `--ease-out`, closing at 65% with `--ease-in`; items may stagger 30ms when there are eight or fewer.

**Tooltip.** The hover delay is 800 to 1000ms, the focus delay 0 (17); opacity runs over `--dur-micro`. It stays while the pointer moves onto it and leaves on Escape (WCAG 1.4.13).

**Tab change.** Move the indicator by `transform`, translate and scale on the x axis, never `width`, over `--dur-short`. The outgoing panel fades at `--dur-micro` and the incoming one follows. When a panel changes height, animate `grid-template-rows: 0fr` to `1fr`, never `height`.

**Number tick.** Real figures only (46a). On data load, count from the previous value, zero on first load, over 400 to 800ms with `--ease-out` applied to the value, formatted by `Intl.NumberFormat`. Announce only the final value (`aria-live="polite"`). Under reduced motion, the final value appears at once.

**Copy to clipboard.** The label swaps to *Copied* for 2.5s. No toast; the label is the feedback.

```js
btn.addEventListener("click", async () => {
  await navigator.clipboard.writeText(value);
  btn.dataset.state = "copied";
  setTimeout(() => delete btn.dataset.state, 2500);
});
```

**Drag to reorder.** The handle appears on hover and on focus. The cursor is `grab`, then `grabbing`; a ghost at 50% opacity follows the pointer, and a 1px accent line marks the drop target. Release snaps over `--dur-short` `--ease-out`, with no spring. Arrow keys reorder a focused row, and `aria-live` announces the move.

**Optimistic update.** Change the row at once and let the request run behind it. Success says nothing. On failure, roll the row back over `--dur-short` and raise a toast with *Try again*, which stays until acted on.

```js
const prev = item.done;
item.done = !prev; render();
try { await api.update(item); }
catch { item.done = prev; render(); toast({ tone: "error", message: "Could not save.", action: { label: "Try again", run: retry } }); }
```

**Search as you type.** Debounce 250ms. While waiting, give the field a quiet signal, the border one step deeper. Put matches in `<mark>`. Announce the result count once the debounce settles, never per keystroke.

**Command palette.** It opens at once on ⌘K or `/`, and the input keeps focus throughout. Arrow keys move a highlight that slides by `transform` over `--dur-micro`; the rows themselves never move. Enter selects, Escape closes. Rows may fade in on first open, never on filtering.

**Page-load reveal.** One orchestrated entrance, per `craft.md` § 5: staggered by DOM order, 0.4 to 0.8s in all, IntersectionObserver rather than scroll listeners, once. A still theme skips it, and that is correct.

## Motion character

One character is declared by every system: a catalog theme declares it in its Motion section, a custom page in its own stylesheet. The same press is louder in a severe system than in a calm one.

| Character | Duration scale | Feels like |
| --- | --- | --- |
| **still** | none | Print. Nothing moves; a caret may blink inside a typed command, four or five beats and then solid, never on its own. |
| **severe** | 0.7 to 0.75 times | Fast and decisive; snaps into place; no spring anywhere. |
| **brisk** | 0.85 to 0.9 times | Technical and functional: an instrument panel. |
| **calm** | 1.0 to 1.3 times | Restrained to generous, `--ease-out` at its gentlest. |

Most pages have too much motion, not too little. The static answer is usually the right one.
