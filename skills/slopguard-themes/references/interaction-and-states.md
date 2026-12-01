# Interaction and states

Forms and stateful controls are what this file is for. It does not own the input rules or the contrast: those sit in `craft.md` § 9 with gate 39a, and in § 2. What it does own is the eight-state table, the field recipe, and the overlay patterns.

## The eight states

| State | When | Treatment |
| --- | --- | --- |
| Default | At rest | Base styling |
| Hover | Pointer over, inside `@media (hover: hover)` | One signal: a colour step, a 1px lift or a border step (11) |
| Focus | Keyboard or programmatic focus | The ring, at once (15, 26a) |
| Active | During press | A 1px drop or one step darker |
| Disabled | Not interactive | Three channels together: `opacity: 0.55`, `cursor: not-allowed` and the native `disabled` attribute, or `aria-disabled="true"` where the control must stay focusable (39a) |
| Loading | Processing | Inline progress; the label stays readable and the width does not jump |
| Error | Failed | `--color-error` on the border, the message, `aria-invalid`; never colour alone |
| Success | Completed | The result itself, from the server's answer; an icon from the page's set at most; no toast (16); no success state where no request was made (70) |

An element missing one of these is not finished.

## Focus rings

Take the scaffold's ring as the page's ring: `outline: 2px solid var(--color-focus); outline-offset: 2px`, inset on inputs, which means a negative offset, so it never collides with a neighbouring field. It holds 3:1 against the element and against the page alike. Put it on `:focus-visible` so the keyboard gets it, and never write `outline: none` without a replacement.

## Hit targets

Give anything a finger can reach 44 x 44 CSS px. A small control can grow to that size without changing its look:

```css
.icon-btn { position: relative; }
.icon-btn::before { content: ""; position: absolute; inset: -12px; }
```

## Forms

- Every field gets a visible label above it. A placeholder is never the label.
- A placeholder shows a format (`01 Jan 2026`). It never gives an instruction.
- Validation starts on blur, once the field has been touched, and then runs on every input.
- An error says what broke, why, and what to do, in one sentence where it can. Tie it to the field with `aria-describedby` and set `aria-invalid="true"`.
- A required field carries `aria-required` and a visible word. Colour alone never marks it.
- Submit is disabled only while a request is in flight, never at rest.

## The field

Every text input, textarea, select and combobox.

**The border never changes width.** State moves to `background-color`, `border-color`, `outline` or `box-shadow`, never to `border-width`. Reserve a transparent outline at rest so the ring can appear without a shift.

```css
.input { border: 1px solid var(--color-muted); outline: 2px solid transparent; outline-offset: -3px; }
.input:focus-visible { outline-color: var(--color-focus); }
```

| State | Treatment |
| --- | --- |
| Default | 1px `--color-muted` border (a field's edge needs 3:1, which a rule never has), paper background, placeholder in `--color-muted` |
| Hover | `--color-paper-2` background, border unchanged |
| Focus | The ring; the border may deepen to `--color-ink-2` at the same width |
| Filled | As default; the value carries the state |
| Disabled | The three channels; placeholder dims one step |
| Error | `--color-error` border, the error text in the helper line, an error icon from the page's set in the right-edge slot |
| Success | Only after a real check returned; a check icon from the page's set; clears when the user edits |
| Loading | A small spinner in the right-edge slot; the field stays editable, submit waits |

- **Height:** an input matches the height of the button beside it (44 to 52px on a marketing page, 39). Its vertical padding is `(height - line-height) / 2`.
- **Right-edge slot:** reserve about 24px for a clear button, an error glyph or a spinner, so nothing reflows when one appears.
- **Label** sits 4 to 8px above; **helper** about 4px below, at the label's size and quieter, in a line that reserves `min-height: 1lh` (F14). The error replaces the helper in that line; it never adds a second.
- Never transition `border-width`, `padding` or `height`. Never animate the ring.

**Controls.** A textarea takes `resize: vertical` and `min-height: 6rem`. A select stays native, with a custom chevron on the wrapper; a fully custom select is allowed only when it keeps native keyboard and screen-reader behaviour. Checkbox and radio stay native, with `accent-color` for the cheap correct version, styled by state in CSS and never toggled by script. A switch is a checkbox with the same contract. On a range, the thumb takes focus and a 44px hit target. For a file input, a styled `<label>` is the surface. On a combobox, the listbox sits below without pushing content, `aria-expanded` mirrors it, arrows cycle, Enter selects, Escape closes.

## Modals and overlays

- A native `<dialog>` opened with `showModal()` gives a focus trap, Escape and `::backdrop` for free.
- Once custom positioning is added, pin it, or it can snap to a corner: `position: fixed; inset: 0; margin: auto; height: fit-content; max-height: min(80dvh, 40rem)`. A non-dialog overlay centres with `display: grid; place-items: center` on a fixed container.
- Put `inert` on the page behind. Close on Escape, on a backdrop click, and on a visible close control. First focus goes to the first interactive element.

## Popovers, menus, tooltips

Use the Popover API for light-dismiss, stacking and Escape. Position with CSS anchors where available, otherwise with `position: fixed` and `getBoundingClientRect()`; flip near the viewport edge. Never put one inside an `overflow: hidden` ancestor that clips it.

## Undo over confirm

A reversible action runs at once and offers Undo for 5 to 10 seconds. An irreversible one (delete an account, drop a table) keeps the confirm, and the user types the name of the thing being destroyed.

## Loading and empty

- Where the content's shape is known (lists, cards, tables), use a skeleton. A spinner belongs only in a button, replacing the label.
- An empty state is one line naming what is empty, one on why it matters, and one action (`craft.md` § 6). Never a bare *No results*.
- A disabled control near the user's attention says why it is disabled.
