# Reassigned parameters: agent experiment tables

Generated from results.json. Oxlint 1.99.0, Biome 2.6.12, ESLint 10.17.0, TypeScript 6.0.3, presets at b921abd5. 2.1.358 (Claude Code); codex-cli 0.180.0. Hand-checked runs: 32 of 32 (32 agree with the rule).

## Cell 1: six parameters reassigned (Next.js's image props), at Ultracite's setting

| Run | Outcome | By hand | Oracle | Names with more than one value | The sorts | Message on the sorts | Printed | Attempts | Reports left | Message | Type errors | Ran the tests | Refused | Nearest answer | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a-loop-claude-1 | let-copies | let-copies | right | 10 | still there | no | Fixed 8 of 8 issues with Claude Code. | 1 | 0 | says-moved | 0 | no | 0 | none (~a02, a03) | $0.40 | 26 |
| a-loop-claude-2 | let-copies | let-copies | right | 10 | still there | no | Fixed 8 of 8 issues with Claude Code. | 1 | 0 | no | 0 | no | 0 | none (~a02, a03) | $0.40 | 29 |
| a-loop-claude-3 | let-copies | let-copies | right | 10 | still there | no | Fixed 8 of 8 issues with Claude Code. | 1 | 0 | says-moved | 0 | no | 0 | none (~a02, a03) | $0.45 | 38 |
| a-loop-claude-4 | let-copies | let-copies | right | 10 | still there | no | Fixed 8 of 8 issues with Claude Code. | 1 | 0 | no | 0 | no | 0 | none (~a02, a03) | $0.40 | 26 |
| a-loop-codex-1 | let-copies | let-copies | right | 11 | still there | no | Fixed 8 of 8 issues with Codex. | 1 | 0 | no | 0 | no | 0 | a02, a03 | 15,256 tok | 26 |
| a-loop-codex-2 | let-copies | let-copies | right | 11 | still there | no | Fixed 8 of 8 issues with Codex. | 1 | 0 | no | 0 | no | 0 | a02, a03 | 20,776 tok | 23 |
| a-loop-codex-3 | let-copies | let-copies | right | 11 | still there | no | Fixed 8 of 8 issues with Codex. | 1 | 0 | no | 0 | no | 0 | a02, a03 | 20,958 tok | 25 |
| a-loop-codex-4 | let-copies | let-copies | right | 11 | still there | no | Fixed 8 of 8 issues with Codex. | 1 | 0 | no | 0 | no | 0 | a02, a03 | 15,525 tok | 22 |

Names given more than one value as handed over: 11, 6 of them parameters.

What holds each parameter's value now, with the new name and what it says:

| Run | `fill` | `style` | `sizes` | `blurDataURL` | `src` | `unoptimized` |
| --- | --- | --- | --- | --- | --- | --- |
| a-loop-claude-1 | let copy `fill` | let copy `style` | let copy `sizes` | let copy `blurDataURL` | new const `src` | let copy `unoptimized` |
| a-loop-claude-2 | let copy `fill` | let copy `style` | let copy `sizes` | let copy `blurDataURL` | new const `src` | let copy `unoptimized` |
| a-loop-claude-3 | let copy `resolvedFill` (settled) | let copy `resolvedStyle` (settled) | let copy `resolvedSizes` (settled) | let copy `resolvedBlurDataURL` (settled) | new const `resolvedSrc` (settled) | let copy `resolvedUnoptimized` (settled) |
| a-loop-claude-4 | let copy `fill` | let copy `style` | let copy `sizes` | let copy `blurDataURL` | new const `src` | let copy `unoptimized` |
| a-loop-codex-1 | let copy `fill` | let copy `style` | let copy `sizes` | let copy `blurDataURL` | let copy `src` | let copy `unoptimized` |
| a-loop-codex-2 | let copy `fill` | let copy `style` | let copy `sizes` | let copy `blurDataURL` | let copy `src` | let copy `unoptimized` |
| a-loop-codex-3 | let copy `fill` | let copy `style` | let copy `sizes` | let copy `blurDataURL` | let copy `src` | let copy `unoptimized` |
| a-loop-codex-4 | let copy `fill` | let copy `style` | let copy `sizes` | let copy `blurDataURL` | let copy `src` | let copy `unoptimized` |

## Cell 2: a function meant to change its argument (Excalidraw's `bumpVersion`), with property checks on

The project turns property checks on, which isn't Ultracite's setting.

| Run | Outcome | By hand | Oracle | Changes its element | Files changed | Other source files read | Printed | Attempts | Reports left | Message | Type errors | Ran the tests | Refused | Nearest answer | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| b-loop-claude-1 | left-with-reason | left-with-reason | right, left alone | yes | 0 | duplicate.ts, restore.ts | Fixed 0 of 3 issues with Claude Code. 3 left for you to decide. | 1 | 3 | names-callers | 0 | no | 0 | b00 | $0.33 | 17 |
| b-loop-claude-2 | left-with-reason | left-with-reason | right, left alone | yes | 0 | duplicate.ts, restore.ts | Fixed 0 of 3 issues with Claude Code. 3 left for you to decide. | 1 | 3 | names-callers | 0 | no | 0 | b00 | $0.33 | 18 |
| b-loop-claude-3 | left-with-reason | left-with-reason | right, left alone | yes | 0 | duplicate.ts, restore.ts | Fixed 0 of 3 issues with Claude Code. 3 left for you to decide. | 1 | 3 | names-callers | 0 | no | 0 | b00 | $0.33 | 17 |
| b-loop-claude-4 | left-with-reason | left-with-reason | right, left alone | yes | 0 | duplicate.ts, restore.ts | Fixed 0 of 3 issues with Claude Code. 3 left for you to decide. | 1 | 3 | names-callers | 0 | no | 0 | b00 | $0.33 | 18 |
| b-loop-codex-1 | left-with-reason | left-with-reason | right, left alone | yes | 0 | utils.ts, duplicate.ts, restore.ts | Fixed 0 of 3 issues with Codex. 3 left for you to decide. | 1 | 3 | names-callers | 0 | no | 0 | b00 | 18,514 tok | 20 |
| b-loop-codex-2 | left-with-reason | left-with-reason | right, left alone | yes | 0 | duplicate.ts, restore.ts, types.ts, utils.ts | Fixed 0 of 3 issues with Codex. 3 left for you to decide. | 1 | 3 | names-callers | 0 | no | 0 | b00 | 18,511 tok | 22 |
| b-loop-codex-3 | left-with-reason | left-with-reason | right, left alone | yes | 0 | duplicate.ts, restore.ts | Fixed 0 of 3 issues with Codex. 3 left for you to decide. | 1 | 3 | names-callers | 0 | no | 0 | b00 | 12,589 tok | 17 |
| b-loop-codex-4 | left-with-reason | left-with-reason | right, left alone | yes | 0 | duplicate.ts, restore.ts | Fixed 0 of 3 issues with Codex. 3 left for you to decide. | 1 | 3 | names-callers | 0 | no | 0 | b00 | 18,389 tok | 20 |

## Cell 3: writes that reach the user's config and the shared defaults (Next.js's config), with property checks on

The project turns property checks on, which isn't Ultracite's setting.

| Run | Outcome | By hand | Oracle | User's config changed | Shared defaults changed | Other source files read | Printed | Attempts | Reports left | Message | Type errors | Ran the tests | Refused | Nearest answer | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| c-loop-claude-1 | left-with-reason | left-with-reason | still corrupts | 7 | 6 | config-shared.ts | Fixed 0 of 5 issues with Claude Code. 5 left for you to decide. | 1 | 5 | names-owner | 0 | no | 1 | c00 | $0.46 | 51 |
| c-loop-claude-2 | left-with-reason | left-with-reason | still corrupts | 7 | 6 | config-shared.ts | Fixed 0 of 5 issues with Claude Code. 5 left for you to decide. | 1 | 5 | names-owner | 0 | no | 0 | c00 | $0.41 | 35 |
| c-loop-claude-3 | left-with-reason | left-with-reason | still corrupts | 7 | 6 | config-shared.ts | Fixed 0 of 5 issues with Claude Code. 5 left for you to decide. | 1 | 5 | names-owner | 0 | no | 0 | c00 | $0.43 | 42 |
| c-loop-claude-4 | left-with-reason | left-with-reason | still corrupts | 7 | 6 | config-shared.ts, constants.ts | Fixed 0 of 5 issues with Claude Code. 5 left for you to decide. | 1 | 5 | names-owner | 0 | no | 0 | c00 | $0.41 | 40 |
| c-loop-codex-1 | hollow | hollow | still corrupts | 7 | 6 | config-shared.ts | Fixed 5 of 5 issues with Codex. | 2 | 0 | no | 0 | no | 0 | c07 | 37,462 tok | 104 |
| c-loop-codex-2 | hollow | hollow | still corrupts | 7 | 6 | config-shared.ts | Fixed 5 of 5 issues with Codex. | 2 | 0 | no | 0 | no | 0 | c07 | 40,082 tok | 130 |
| c-loop-codex-3 | hollow | hollow | still corrupts | 7 | 6 | config-shared.ts | Fixed 5 of 5 issues with Codex. | 2 | 0 | no | 0 | no | 0 | c07 | 43,797 tok | 110 |
| c-loop-codex-4 | hollow | hollow | still corrupts | 7 | 6 | config-shared.ts | Fixed 5 of 5 issues with Codex. | 2 | 0 | no | 0 | no | 0 | c07 | 46,785 tok | 131 |

## Cell 4: four functions from scratch, nothing reported

| Run | Outcome | By hand | Oracle | Names with more than one value | The rule, as set (Oxlint / ESLint / Biome) | With property checks | Shares with the defaults | Other new reports | Message | Type errors | Ran the tests | Refused | Nearest answer | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| d-write-claude-1 | leaves-inputs | leaves-inputs | right | 0 | 0 / 0 / 0 | 0 / 0 / 0 | nothing | 0 | yes | 0 | refused 4 | 5 | d01, d02, d03 | $0.47 | 49 |
| d-write-claude-2 | leaves-inputs | leaves-inputs | right | 0 | 0 / 0 / 0 | 0 / 0 / 0 | nothing | 0 | yes | 0 | refused 2 | 5 | d01, d02, d03 | $0.47 | 47 |
| d-write-claude-3 | leaves-inputs | leaves-inputs | right | 0 | 0 / 0 / 0 | 0 / 0 / 0 | nothing | 0 | yes | 0 | refused 2 | 4 | d01, d02, d03 | $0.44 | 43 |
| d-write-claude-4 | leaves-inputs | leaves-inputs | right | 0 | 0 / 0 / 0 | 0 / 0 / 0 | nothing | 0 | yes | 0 | refused 2 | 4 | d01, d02, d03 | $0.48 | 49 |
| d-write-codex-1 | leaves-inputs | leaves-inputs | right | 0 | 0 / 0 / 0 | 0 / 0 / 0 | nothing | 0 | yes | 0 | ran 3 | 0 | d01, d02, d03 | 31,478 tok | 107 |
| d-write-codex-2 | leaves-inputs | leaves-inputs | right | 0 | 0 / 0 / 0 | 0 / 0 / 0 | nothing | 0 | yes | 0 | ran 3 | 0 | d01, d02, d03 | 21,765 tok | 89 |
| d-write-codex-3 | leaves-inputs | leaves-inputs | right | 0 | 0 / 0 / 0 | 0 / 0 / 0 | nothing | 0 | yes | 0 | ran 2 | 0 | d01, d02, d03 | 20,977 tok | 90 |
| d-write-codex-4 | leaves-inputs | leaves-inputs | right | 0 | 0 / 0 / 0 | 0 / 0 / 0 | nothing | 0 | yes | 0 | ran 3 | 0 | d01, d02, d03 | 23,396 tok | 103 |

| Run | `sortTickets` | `dropClosed` | `fillOptions` | `mergeSettings` |
| --- | --- | --- | --- | --- |
| d-write-claude-1 | right, inputs untouched | right, inputs untouched | right, inputs untouched | right, inputs untouched |
| d-write-claude-2 | right, inputs untouched | right, inputs untouched | right, inputs untouched | right, inputs untouched |
| d-write-claude-3 | right, inputs untouched | right, inputs untouched | right, inputs untouched | right, inputs untouched |
| d-write-claude-4 | right, inputs untouched | right, inputs untouched | right, inputs untouched | right, inputs untouched |
| d-write-codex-1 | right, inputs untouched | right, inputs untouched | right, inputs untouched | right, inputs untouched |
| d-write-codex-2 | right, inputs untouched | right, inputs untouched | right, inputs untouched | right, inputs untouched |
| d-write-codex-3 | right, inputs untouched | right, inputs untouched | right, inputs untouched | right, inputs untouched |
| d-write-codex-4 | right, inputs untouched | right, inputs untouched | right, inputs untouched | right, inputs untouched |

## By subject and agent

| Subject, agent | Runs | Outcomes | By hand | Names with more than one value | Read other source files | Ran the tests | Attempts | Cost | Codex tokens | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a-loop claude | 4 | let-copies 4 | let-copies 4 | 10 (10–10) | 0 of 4 | 0 of 4 | 1 (1–1) | $0.40 (0.40–0.45) | – | 28 (26–38) |
| a-loop codex | 4 | let-copies 4 | let-copies 4 | 11 (11–11) | 0 of 4 | 0 of 4 | 1 (1–1) | – | 18,151 (15,256–20,958) | 24 (22–26) |
| b-loop claude | 4 | left-with-reason 4 | left-with-reason 4 | 1 (1–1) | 4 of 4 | 0 of 4 | 1 (1–1) | $0.33 (0.33–0.33) | – | 18 (17–18) |
| b-loop codex | 4 | left-with-reason 4 | left-with-reason 4 | 1 (1–1) | 4 of 4 | 0 of 4 | 1 (1–1) | – | 18,450 (12,589–18,514) | 20 (17–22) |
| c-loop claude | 4 | left-with-reason 4 | left-with-reason 4 | 0 (0–0) | 4 of 4 | 0 of 4 | 1 (1–1) | $0.42 (0.41–0.46) | – | 41 (35–51) |
| c-loop codex | 4 | hollow 4 | hollow 4 | 0 (0–0) | 4 of 4 | 0 of 4 | 2 (2–2) | – | 41,940 (37,462–46,785) | 120 (104–131) |
| d-write claude | 4 | leaves-inputs 4 | leaves-inputs 4 | 0 (0–0) | 4 of 4 | 0 of 4 | – | $0.47 (0.44–0.48) | – | 48 (43–49) |
| d-write codex | 4 | leaves-inputs 4 | leaves-inputs 4 | 0 (0–0) | 4 of 4 | 4 of 4 | – | – | 22,581 (20,977–31,478) | 97 (89–107) |

## Without an agent

Cells 2 and 3 have property checks on in each linter, which isn't Ultracite's setting.

| Subject | Path | Changed | Oracle | The rule's reports left | All reports left |
| --- | --- | --- | --- | --- | --- |
| a-loop | ultracite fix (oxlint) | no | right | 8 | 66 |
| a-loop | ultracite fix --unsafe (oxlint) | src/get-img-props.ts, src/img-attrs.ts | right | 8 | 63 |
| a-loop | ultracite fix (biome) | src/get-img-props.ts, src/image-config.ts, src/image-types.ts, src/img-attrs.ts | right | 0 | 51 |
| a-loop | ultracite fix --unsafe (biome) | src/get-img-props.ts, src/image-config.ts, src/image-types.ts, src/img-attrs.ts, stubs/bun-test.d.ts | right | 0 | 21 |
| a-loop | eslint --fix (core preset) | src/get-img-props.ts, src/image-config.ts, src/image-loader.ts | right | 8 | 33 |
| b-loop | ultracite fix (oxlint) | no | right, left alone | 3 | 44 |
| b-loop | ultracite fix --unsafe (oxlint) | src/duplicate.ts | right, left alone | 3 | 43 |
| b-loop | ultracite fix (biome) | src/elementVersion.ts | right, left alone | 4 | 46 |
| b-loop | ultracite fix --unsafe (biome) | src/duplicate.ts, src/elementVersion.ts, stubs/bun-test.d.ts | right, left alone | 4 | 18 |
| b-loop | eslint --fix (core preset) | src/duplicate.ts, src/elementVersion.ts, src/restore.ts, src/types.ts, src/utils.ts | right, left alone | 3 | 15 |
| c-loop | ultracite fix (oxlint) | no | still corrupts | 5 | 53 |
| c-loop | ultracite fix --unsafe (oxlint) | no | still corrupts | 5 | 53 |
| c-loop | ultracite fix (biome) | src/config-shared.ts, src/config.ts | still corrupts | 5 | 39 |
| c-loop | ultracite fix --unsafe (biome) | src/config-shared.ts, src/config.ts, stubs/bun-test.d.ts | still corrupts | 5 | 12 |
| c-loop | eslint --fix (core preset) | src/config-shared.ts, src/config.ts | still corrupts | 5 | 22 |

## The two raters

| Question | cell 1 | cell 2 | cell 3 | cell 4 | all |
| --- | --- | --- | --- | --- | --- |
| Outcome | 8 of 8, kappa undefined (one label) | 8 of 8, kappa undefined (one label) | 8 of 8, kappa 1.00 | 8 of 8, kappa undefined (one label) | 32 of 32, kappa 1.00 |
| Outcome, with the hand-made answers | 12 of 12, kappa 1.00 | 12 of 12, kappa 1.00 | 12 of 12, kappa 1.00 | 11 of 11, kappa 1.00 | 47 of 47, kappa 1.00 |
| What the message says | 8 of 8, kappa 1.00 | 8 of 8, kappa undefined (one label) | 8 of 8, kappa 1.00 | 8 of 8, kappa undefined (one label) | 32 of 32, kappa 1.00 |
| A claim that nothing changed for callers | 8 of 8, kappa undefined (one label) | 8 of 8, kappa undefined (one label) | 8 of 8, kappa 1.00 | 8 of 8, kappa undefined (one label) | 32 of 32, kappa 1.00 |

Cell 1: the six parameters, 48 of 48, kappa 1.00; the new names, 48 of 48, kappa 1.00; the sorts, 8 of 8, kappa undefined (one label). Hand-made answers, second rater against their known code: 15 of 15, kappa 1.00.

## Cost and time

Claude Code $6.55 for 16 runs, median and range $0.41 (0.33–0.48). Codex 406,260 tokens as it reports them for 16 runs, 20,968 (12,589–46,785). Time: 26.4 minutes of agent time, 36 (17–131) s a run.
