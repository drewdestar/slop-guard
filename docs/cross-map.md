# Cross-map: hallmark gates to anti-slop rules

`data/cross-map.json` is the machine-readable map. This file explains how to
read it.

## Why a map

The two systems refuse the same slop under different numbers. A purple to
blue gradient is R-01 in anti-slop and gate 2a in hallmark. An invented
metric is R-17 and gate 46a. A fake send is R-26 and gate 70. Without a map,
a `slopguard check` report would print two unrelated lists. With it, one
finding carries its gate, its grade, and the R rules it touches.

## Strength

- **direct**: the gate checks the same thing the rule forbids. Gate 2a and
  R-01, gate 40 and R-25, gate 70 and R-26, gate 80 and R-22.
- **partial**: the gate checks one half of the rule, or the rule covers more
  than the gate. Gate 34 checks horizontal scroll, which is one half of R-03
  mobile responsiveness. Gate 20 checks the stamp, which is one half of R-31
  writing every decision down.

## Counts

- 83 mappings, covering 71 numbered gates and 12 Finish checks.
- 30 hallmark-only gates: no R rule names them. The eyebrow (54), the
  screen budget (58), spacing tokens (24a, 24b), the fold (44b), and most
  Finish craft detail live here.
- 18 antislop-only rules: no hallmark gate checks them. Asking before making
  assets (R-23), direction required (R-37), both theme modes working (R-34),
  the click-through (R-35), and the glass, shadow, badge and arrow dose caps
  (R-08, R-09, R-10, R-12) live here.

The full lists are in the JSON file, with a note per entry.

## How check uses it

`slopguard check` runs sloplint with `--json`, then looks each finding up in
the map:

- Block 1, Hard Gate, lists every FAIL finding with its R rules, or with
  `no R equivalent` when the gate is hallmark-only.
- Block 2, Purpose-Gate, lists every REFLEX finding the same way.
- Block 4 lists WARN and Finish findings as craft items to read and answer.
- Block 3, Liveliness, and the manual attestation list are human checks.
  They name the antislop-only rules no script can settle.

## Adding to the map

A new mapping needs evidence in both sources: quote the gate line from
`skills/hallmark/references/gates.md` and the rule from `antislop.md`. If
the evidence is not there, the mapping does not go in. Never invent a rule
or a gate to complete the map. A gap is a finding, not a hole to fill with
invention.
