# Security

## Reporting a problem

If you find a security problem in slop guard, report it privately instead
of opening a public issue. Write to the maintainer through the contact
listed on the repository profile, with a short description, the files
involved, and steps to reproduce it. A fix ships first; the details can be
shared after the release that carries it.

## What is in scope

- The CLI and its install paths: `cli/`, `scripts/`, and the theme scripts
  under `skills/slopguard-themes/scripts/`.
- The skills and references that ship to an agent: `skills/` and `rules/`.
- The Python helpers in `skills/slopguard-pixel/scripts/` and
  `skills/slopguard-human/`.

## What is out of scope

- Pages built with slop guard. A page that fails a gate is a design
  problem, not a security problem.
- The example pages under `examples/`. They exist to fail the linter on
  purpose.

## Handling secrets

Slop guard needs no account, no token, and no network access. Never paste a
token or a password into a skill file, a theme file, a log, or an issue. The
installer copies folders only; it never reads credentials, and the settings
file at `~/.config/slopguard/settings.json` holds a usage mode only.
