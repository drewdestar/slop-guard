# WCAG 2.2 Quick Reference

> Reference for slop guard. The criterion numbers and names below are the W3C standard's own identifiers; the summaries are slop guard's own wording.

Use this to check a conformance claim against the standard. A Lighthouse score alone never proves conformance (R-36).

## Success criteria by level

### Level A (minimum)

| Criterion | What it asks for |
|-----------|------------------|
| **1.1.1** Non-text Content | Every image, icon, and control has a text alternative |
| **1.2.1** Audio-only and Video-only (Prerecorded) | Recorded audio-only or video-only content has a text equivalent |
| **1.2.2** Captions (Prerecorded) | Recorded video with sound has captions |
| **1.2.3** Audio Description or Media Alternative (Prerecorded) | Recorded video has an audio description or a full text alternative |
| **1.3.1** Info and Relationships | Structure carried by layout is also present in the code |
| **1.3.2** Meaningful Sequence | The programmatic reading order matches the intended order |
| **1.3.3** Sensory Characteristics | Instructions never rely on shape, colour, size, position, or sound alone |
| **1.4.1** Use of Color | Colour is never the only way information is conveyed |
| **1.4.2** Audio Control | Audio that starts by itself can be paused or stopped |
| **2.1.1** Keyboard | Everything works from a keyboard |
| **2.1.2** No Keyboard Trap | Focus can always move away from any component |
| **2.1.4** Character Key Shortcuts | Single-key shortcuts can be switched off or remapped |
| **2.2.1** Timing Adjustable | Time limits can be turned off, extended, or warned about |
| **2.2.2** Pause, Stop, Hide | Moving, blinking, or auto-updating content can be paused |
| **2.3.1** Three Flashes or Below Threshold | Nothing flashes more than three times a second |
| **2.4.1** Bypass Blocks | A skip link or landmark lets keyboard users jump past repeated blocks |
| **2.4.2** Page Titled | Each page has a title that says what it is |
| **2.4.3** Focus Order | Focus moves in an order that keeps the page meaningful |
| **2.4.4** Link Purpose (In Context) | The purpose of a link is clear from its text or its context |
| **2.5.1** Pointer Gestures | Gestures needing several fingers have a single-pointer way in |
| **2.5.2** Pointer Cancellation | Pressing down does not fire the action; releasing does, or it can be undone |
| **2.5.3** Label in Name | The accessible name holds the visible label text |
| **2.5.4** Motion Actuation | Anything triggered by shaking or tilting the device has another way in |
| **3.1.1** Language of Page | The page declares its default language in HTML |
| **3.2.1** On Focus | Moving focus never causes a surprise change |
| **3.2.2** On Input | Changing an input never causes a surprise change |
| **3.2.6** Consistent Help | Help appears in the same place on every page that has it |
| **3.3.1** Error Identification | An input error is described in words |
| **3.3.2** Labels or Instructions | Every input has a label or instructions |
| **3.3.7** Redundant Entry | Information already given is filled in or offered for selection |
| **4.1.2** Name, Role, Value | Every component exposes its name, role, and current value |

### Level AA (standard)

| Criterion | What it asks for |
|-----------|------------------|
| **1.2.4** Captions (Live) | Live audio has captions |
| **1.2.5** Audio Description (Prerecorded) | Recorded video has an audio description |
| **1.3.4** Orientation | Content never locks the page to one orientation |
| **1.3.5** Identify Input Purpose | The purpose of an input can be read programmatically |
| **1.4.3** Contrast (Minimum) | 4.5:1 for body text, 3:1 for large text |
| **1.4.4** Resize Text | Text scales to 200% with nothing lost or broken |
| **1.4.5** Images of Text | Real text is used instead of pictures of text |
| **1.4.10** Reflow | At 320px wide, content reflows with no sideways scrolling |
| **1.4.11** Non-text Contrast | Controls and meaningful graphics reach 3:1 |
| **1.4.12** Text Spacing | Content survives wider line, word, and letter spacing |
| **1.4.13** Content on Hover or Focus | Extra content on hover or focus can be dismissed, hovered, and stays put |
| **2.4.5** Multiple Ways | More than one way to reach each page |
| **2.4.6** Headings and Labels | Headings and labels describe their topic |
| **2.4.7** Focus Visible | The focus indicator is always visible |
| **2.4.11** Focus Not Obscured (Minimum) | The focused element is never fully covered by content the author placed |
| **2.5.7** Dragging Movements | Anything done by dragging has a single-pointer alternative |
| **2.5.8** Target Size (Minimum) | Touch targets are at least 24 by 24 CSS pixels, with the standard exceptions |
| **3.1.2** Language of Parts | A change of language inside the page is marked |
| **3.2.3** Consistent Navigation | Navigation repeats in the same order on every page |
| **3.2.4** Consistent Identification | The same function is always labelled the same way |
| **3.3.3** Error Suggestion | Where the fix is known, the error message suggests it |
| **3.3.4** Error Prevention (Legal, Financial, Data) | Serious submissions can be undone, checked, or confirmed |
| **3.3.8** Accessible Authentication (Minimum) | Signing in needs no memory test, unless an alternative or help is offered |
| **4.1.3** Status Messages | Status changes are announced to screen readers |

### Level AAA (enhanced)

| Criterion | What it asks for |
|-----------|------------------|
| **1.2.6** Sign Language (Prerecorded) | Recorded video has a sign language version |
| **1.2.7** Extended Audio Description (Prerecorded) | Video pauses so the description has room to say what is on screen |
| **1.2.8** Media Alternative (Prerecorded) | A text version covers everything the recorded media shows |
| **1.2.9** Audio-only (Live) | Live audio-only content has a text alternative |
| **1.3.6** Identify Purpose | Icons and regions carry a purpose a machine can read |
| **1.4.6** Contrast (Enhanced) | 7:1 for body text, 4.5:1 for large text |
| **1.4.7** Low or No Background Audio | Speech stays clear over background sound |
| **1.4.8** Visual Presentation | The reader can pick foreground and background colours |
| **1.4.9** Images of Text (No Exception) | No images of text at all |
| **2.1.3** Keyboard (No Exception) | Every function works from a keyboard, no exceptions |
| **2.2.3** No Timing | No time limits anywhere |
| **2.2.4** Interruptions | Interruptions can be put off |
| **2.2.5** Re-authenticating | Work survives signing in again |
| **2.2.6** Timeouts | The user is warned before inactivity loses their data |
| **2.3.2** Three Flashes | Nothing flashes more than three times, full stop |
| **2.3.3** Animation from Interactions | Motion from an interaction can be switched off |
| **2.4.8** Location | The user can tell where they are in the site |
| **2.4.9** Link Purpose (Link Only) | The purpose of a link is clear from its text alone |
| **2.4.10** Section Headings | Sections have headings |
| **2.4.12** Focus Not Obscured (Enhanced) | No part of the focused element is covered by content the author placed |
| **2.4.13** Focus Appearance | The focus indicator is large enough, has enough contrast, and stays visible |
| **2.5.5** Target Size (Enhanced) | Touch targets are at least 44 by 44 CSS pixels |
| **2.5.6** Concurrent Input Mechanisms | The page never restricts which input a person uses |
| **3.1.3** Unusual Words | Unusual words come with definitions |
| **3.1.4** Abbreviations | Abbreviations are expanded |
| **3.1.5** Reading Level | Complex text has a simpler alternative |
| **3.1.6** Pronunciation | Pronunciation is given where it matters |
| **3.2.5** Change on Request | Changes happen only when the user asks for them |
| **3.3.5** Help | Help in context is available |
| **3.3.6** Error Prevention (All) | Every submission can be reviewed before it goes |
| **3.3.9** Accessible Authentication (Enhanced) | Signing in needs no memory test, with no exceptions |

## What changed from 2.1 to 2.2

| Change | Criterion | Level |
|--------|-----------|-------|
| **Removed** | 4.1.1 Parsing | A |
| **Added** | 2.4.11 Focus Not Obscured (Minimum) | AA |
| **Added** | 2.4.12 Focus Not Obscured (Enhanced) | AAA |
| **Added** | 2.4.13 Focus Appearance | AAA |
| **Added** | 2.5.7 Dragging Movements | AA |
| **Added** | 2.5.8 Target Size (Minimum) | AA |
| **Added** | 3.2.6 Consistent Help | A |
| **Added** | 3.3.7 Redundant Entry | A |
| **Added** | 3.3.8 Accessible Authentication (Minimum) | AA |
| **Added** | 3.3.9 Accessible Authentication (Enhanced) | AAA |

## Sources

- [WCAG 2.2 W3C Recommendation](https://www.w3.org/TR/WCAG22/)
- [WCAG 2.2 Quick Reference](https://www.w3.org/WAI/WCAG22/quickref/)
- [What's New in WCAG 2.2](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/)
