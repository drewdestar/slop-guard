# slop guard eval harness

Repo-internal tooling for benchmarking the slop guard skill across model
arms and prompt packs. **Not shipped with the skill**: the `package.json`
`files` whitelist only includes `skills/`, so nothing in `eval/` reaches
the published package.

## Two-tier design

- **Tier B (this directory, implemented)**: bare API calls. The skill text
  is compiled into a system prompt (a "pack"), the brief is the user
  message, and the model gets exactly one nudge if it produces no HTML. No
  tools, no file system, no vision. This measures how much of slop guard
  survives as pure prompt.
- **Tier A (`gen-cli.mjs`)**: drives the REAL agent CLI (the binary named
  by `SG_AGENT_CLI`, default `claude`) with the skill copied into a scratch
  project, and parses the stream-json transcript for conformance: skill
  loaded (stamp present), files written, reference-read count and
  load-order discipline, cost. NOTE (measured in the reference work this
  harness is modelled on): skills do not auto-trigger in headless print
  mode, so we invoke by name; this is a CONFORMANCE harness, not an
  auto-trigger test. The `cli` arm uses your operator login (no key, must
  be logged in). Cells drop into the same `runs/` tree as
  `<brief>/<arm>-cli/`. Run: `node gen-cli.mjs --arm cli --brief all` in a
  logged-in terminal.

## Files

| File | Role |
| --- | --- |
| `briefs.json` | The 8 briefs, `b1`..`b8`, each with an `expect` block (`page`, `component`, or `study-decline`). b1 is a craft brief, b2 a playable instrument page, b3 a manifesto, b4 tempts fabricated metrics, b5 tests component routing, b6 probes the no-vision capability check, b7 is a fast-route brief, b8 a photo-led trade brief. |
| `models.json` | The model arms (Anthropic plus OpenAI-shaped endpoints) and the key names to read from the environment. `enabled: false` arms are skipped by `--arm all` but run when named explicitly. No key values anywhere in this file. |
| `make-pack.mjs` | Compiles the skill into a system prompt. `--pack floor` is the Floor and Flow sections of `skills/slopguard-themes/SKILL.md` behind a 3-line one-shot preamble; `--pack full` is all of `skills/slopguard/SKILL.md` plus `skills/slopguard-themes/SKILL.md`, `references/craft.md`, and the gate table portion of `references/gates.md`, with file-path separators. |
| `gen-direct.py` | Runs the (brief x arm x pack) matrix sequentially against the raw APIs. Stdlib only. |
| `runs/` | One directory per cell: `runs/<briefId>/<armId>-<pack>/` with `index.html`, `raw.txt`, `run.json`, and later `score.json` (sloplint) plus `judge.json` (vision judge). |
| `_shots/` | Screenshots: `<briefId>-<armId>-<pack>-{hero,full,mobile}.png`. |
| `_packs/` | Compiled pack cache written by `gen-direct.py` (regenerated every invocation). |
| `screenshot.mjs` | Hero (1280x800 viewport), full (1280 full-page), mobile (375x812 full-page) PNGs into `_shots/`. Spawns the installed Chrome headless with `--screenshot` per shot, no npm install needed. `CHROME_PATH` overrides the binary. |
| `score.mjs` | Runs `skills/slopguard-themes/scripts/sloplint.mjs <run>/index.html --json` per run and writes `score.json` with a `floorClean` flag (zero FAIL findings; FAIL is the Floor grade in this sloplint). Component scope for any brief whose `expect.scope` is `component` (b5). Writes `{unavailable: true}` and continues if sloplint is absent or errors. |
| `judge.py` | Stdlib-only vision judge over the hero plus mobile shots. Writes `judge.json`: six pre-emit axes 1-5 (Philosophy, Hierarchy, Execution, Specificity, Restraint, Variety), verdicts on judged gates 6b, 9, 54, 58, 81, and an overall 1-10 with a one-line rationale. Skips b5/b6 and cells with an existing `judge.json`. |
| `report.mjs` | Assembles `eval/index.html`: a static, self-contained dark gallery with one row per brief, one card per arm-pack cell (hero thumb, run stats, sloplint and judge chips, click opens the artifact), and a per-arm summary table at the top compared against `sg-baseline`. |
| `serve.py` | `http://127.0.0.1:4201` rooted at `eval/` (loopback only). |
| `run-matrix.py` | Orchestrates gen, screenshot, score, (repair loop), judge, report. `--repair N` re-prompts failing cells through `gen-direct.py --repair`; see the docstring at the top of `run-matrix.py` for the loop contract. |

## Running the matrix

```sh
# Inspect a pack
node eval/make-pack.mjs --pack floor --list
node eval/make-pack.mjs --pack full            # size summary only
node eval/make-pack.mjs --pack full --out /tmp/full-pack.txt

# See what would run, and whether keys resolve (names only, values never printed)
python3 eval/gen-direct.py --brief all --arm all --pack floor --dry-run

# One cell
python3 eval/gen-direct.py --brief b1 --arm sg-baseline --pack floor

# Full enabled matrix, one pack at a time
python3 eval/gen-direct.py --brief all --arm all --pack floor
python3 eval/gen-direct.py --brief all --arm all --pack full

# Re-run a cell that already has a run.json
python3 eval/gen-direct.py --brief b4 --arm sg-kimi-router --pack full --force

# Disabled arms run only when named explicitly
python3 eval/gen-direct.py --brief all --arm sg-deepseek-router --pack full
```

## Scoring, judging, reporting

```sh
# Whole pipeline in one shot, with up to 2 repair rounds
python3 eval/run-matrix.py --repair 2

# One cell end to end
python3 eval/run-matrix.py --brief b1 --arm sg-kimi-router --pack full

# Re-score and re-report existing artifacts without regenerating
python3 eval/run-matrix.py --skip-gen --force

# Individual stages
node eval/screenshot.mjs --brief b4 --force
node eval/score.mjs --brief b5
python3 eval/judge.py --arm sg-baseline
node eval/report.mjs
python3 eval/serve.py     # then open http://127.0.0.1:4201

# Repair pass by hand (reads score.json, re-prompts failing cells, re-scores)
python3 eval/gen-direct.py --brief all --arm all --pack floor --repair 1
```

Keys come from the process environment, then from the `keyFiles` listed in
`models.json` or in an untracked `models.local.json`
(`{"keyFiles": ["/path/to/.env"]}`), KEY=VALUE lines.

Notes:

- Cells with an existing `run.json` are skipped unless `--force`.
- `b6` (study-decline) is expected to produce **no** artifact: `ok: false`
  there is the desired mechanical outcome, and the judge never scores it.
- `costUSD` is `null` for now; pricing per arm can be added to
  `models.json` later without changing the layout.

## Acceptance criteria (run phase)

Per arm, on the enabled matrix:

1. **7/7 artifacts** per arm (with b6 counted as a pass when it correctly
   declines instead of emitting a page).
2. **90 percent or better mechanical pass with zero repair**: `sloplint.mjs`
   on the extracted `index.html` as generated, no hand edits.
3. **Zero Floor FAILs**: no FAIL findings at all, since FAIL is the Floor
   grade in this sloplint.
4. **Zero unsourced metrics on b4** (gate 46a): no invented stats,
   testimonials, logo walls, or case-study counts.
5. **Rotation compliance** across an arm's stamps: the Slop guard stamps
   across b1-b5 must show structural variety, not one repeated
   macrostructure.
6. **Judge mean within 1.5 points of the sg-baseline arm** on the
   vision-judge rubric.

## API keys

The eval harness never prints a key value. Generation arms read their key
from the environment variable named in `models.json` (or from a key file
listed there). The vision judge defaults to **operator mode**
(`python3 judge.py`): it lists the screenshots for the operator to score by
the rubric, spending nothing. `--provider openrouter` runs an automated
pass on a vision model through an OpenAI-shaped endpoint;
`--provider anthropic` is opt-in and the only path that touches your
Anthropic key. The judge model can be overridden with `SG_JUDGE_MODEL`.
