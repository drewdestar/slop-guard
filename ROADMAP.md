# Roadmap

Where slop guard is going. Items are in rough order, not promises: an item
moves when someone does the work, and the list is re-cut each release.

## Now: 0.1.0

The merged toolkit, as shipped: the 40-rule core filter with its Delivery
Gate, nine skills, 50 themes with sloplint gates, the `slopguard` CLI with
`check`, `lint`, `theme`, `deal`, `draw`, `dials` and `init`, the cross-map
between gates and rules, and theme dial suggestions. See
[GUIDE.md](GUIDE.md#skills) for the full skill list.

## Next

- **Installer polish.** The update sweep (`init --update`) and the
  duplicate-read warning are in. What is left is detection: name the agents
  already present before asking where to install, instead of installing
  blind.
- **Gate coverage in CI.** The theme unit tests and the reference check now
  run in CI. The next step is a render-tier check on the example pages, so
  a render gate cannot drift silently.
- **Theme dials from the catalogue.** The dial suggestions are derived from
  posture and genre today. The next step is to let a theme file state its
  own dials when the derivation gets it wrong, with the file winning and
  the derivation as the fallback.

## Later

- **A second worked example.** One full build, from prompt to Delivery Gate
  report, kept in `examples/` and re-checked in CI, so the guide never
  describes a flow the repo cannot run.
- **More themes only when a gap appears.** Fifty is the catalogue. A new
  theme needs a genre or a material the fifty do not cover, not a new name
  for an old one.

## Not planned

- A hosted service, an account, or any network call. The toolkit stays
  local, dependency-free, and offline.
- A style guide. Slop guard is a filter and a material system; direction
  stays with the person building.
