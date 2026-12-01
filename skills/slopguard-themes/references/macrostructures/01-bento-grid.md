## 01 · Bento Grid

A loose grid of blocks in mixed sizes. Every block holds one thing: a feature, a number the user provided, a picture, or a quote they supplied. The variety of block sizes supplies the rhythm, not identical cards.

- **Heading:** a display head sits across the first row of the grid; the hero takes one screen and the grid begins inside it or directly below it (44c), with no tall blank strip in between.
- **Body:** an uneven grid of six to nine blocks in mixed spans (1×1, 2×1, 1×2, 2×2); tracks that carry images use `minmax(0, 1fr)` (50).
- **Divider:** a single gap, `--gap-columns`; no rules; the grid itself provides the rhythm.
- **Button:** an outlined chip in the hero; within a tile, a text link that carries a verb.
- **Image:** cropped tight inside its own block; never full-bleed.
- **Reveal:** none, or a single one-shot fade as the grid comes into view.

Pick this shape when the brief is "many small things to show": a feature page, a SaaS landing, any place where visitors may enter through several equally good doors. A block that holds a figure or a quote appears only when the user supplied it (46a).

Skip it when the message is a single hero idea. Bento spreads attention around; a one-idea page belongs to Marquee or Stat-Led.

Compositions: Bento and Grid (`layout.md` § 5).

**Sample opening lines** (imitate the specificity, not the wording):
> *"Distributed tracing that explains itself."* The category and the promise in five words (Tracejam).
> *"An API for sending mail from code."* The product class and the reader, named together.
> *"Everything a small kitchen needs to sell online."* The scale and the job, named together.
