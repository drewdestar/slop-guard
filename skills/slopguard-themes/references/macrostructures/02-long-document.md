## 02 · Long Document

It reads as a memo, a letter, or a journal entry. There is no marketing structure here. Prose runs continuously, with section heads set inline. The page is literature about the product.

- **Heading:** set inline with the body; section heads surface out of the paragraph flow as short bold phrases.
- **Body:** one column, line-height 1.65 or more, measure 60 to 65ch.
- **Divider:** empty space; the gap does the dividing; at most one centred ornament, used for emphasis.
- **Button:** a text link inside a paragraph, carrying a verb, never a separate block. It is the fold's single visible action (44b).
- **Image:** inline, sized to the measure; never full-bleed.
- **Reveal:** none. The page is simply there.

Use it for case studies, founder posts, mission pages, and products whose sale is philosophical. The brief says "tell a story", not "list features".

Do not use it where one decisive action must be taken. Long Document tucks its actions inside sentences, which is wrong for a transactional page.

Heading: the inline lead-in of [`../craft.md`](../craft.md) § 7, item 3.

```html
<article class="prose">
  <p class="lede">…</p>
  <h2 class="inline">A small heading.</h2>
  <p>… <a href="#prices">See the prices</a> …</p>
</article>
```

```css
.prose { max-width: 65ch; }
.prose h2.inline { display: inline; font: inherit; font-weight: 700; letter-spacing: normal; }
.prose h2.inline + p { display: inline; }
```

**Sample opening lines** (imitate the specificity, not the wording):
> *"Saturday, 6:14 a.m. The dough went in at midnight."* It opens on a time stamp, and the brand presents itself as a moment in the day (Maple Street Bread).
> *"A monthly publication for people who still read to the end."* The cadence and the reader, named together.
> *"We build one thing, and we have built it for nine years."* A verb, a count, and no claim.
