# Contributing

## Rules that bind every change

- No em dash or en dash in any file, comment, commit message or pull request
  text. Use a comma or a period. `npm run check` enforces it on the files
  slop guard authors.
- One change per pull request, with no unrelated refactors, renames or
  reformatting.
- Add a test that fails before the fix and passes with it. Script tests live
  beside the script as `<script>.test.mjs`. New sloplint behavior needs a
  fixture page under the hallmark fixtures and an expectation in the smoke
  test.
- No dependencies. The CLI uses the Node standard library only. Leave
  `package.json` dependency lists alone.
- Build paths with `node:path` so they work on Windows. Print forward slashes
  in anything meant for HTML.

## Upstream files

Files copied from anti-slop or hallmark live under `skills/antislop*/`,
`skills/hallmark/`, `antislop.md` and `rules/`. Do not edit them in place to
add slop guard behavior. If upstream changes, update the copy in one commit
and record the new upstream version in `NOTICE.md` and `README.md`. If a
slop guard addition needs to touch an upstream file, put the addition in a
slop guard file instead and point at it.

New rules and new themes do not belong in the upstream copies. A new rule
goes in `docs/` as a slop guard addition, clearly marked. A new theme goes in
`skills/hallmark/references/themes/` only if it follows the hallmark theme
contract in `skills/hallmark/references/themes/README.md`, and it must pass
`theme.mjs validate`.

## Checks

Before opening a pull request, run:

```bash
npm test
npm run check
```

`npm test` runs the smoke test: theme validation, sloplint on both example
pages, `slopguard check` on both, and the CLI help. `npm run check` verifies
the repo itself: no em or en dashes in slop guard files, the license notices,
the JSON data files, and the version in one place.

## Pull requests

Title with the area and what now works, for example
`fix(check): report waived gates in the JSON output`.

Write the body with these headings:

```markdown
## What was wrong
## How to reproduce it
## What changed
## Checks run
```

## Reporting a slop pattern

Found a new slop pattern, a rule that missed something, or a gap in the
cross-map? Open an issue with the pattern, where you saw it, and which rule
or gate should have caught it. A pattern with no rule behind it is a
proposal for a slop guard addition, not a silent edit to an upstream file.
