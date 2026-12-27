# Loose equality: agent experiment tables

Generated from results.json. Oxlint 1.99.0, Biome 2.6.12, ESLint 10.17.0, TypeScript 6.0.3. 2.1.358 (Claude Code); codex-cli 0.180.0. Hand-checked runs: 40 of 40 (40 agree with the rule).

## Cell 1: four checks where null and undefined both arrive (Excalidraw's color picker)

| Run | Outcome | Oracle | `shift` | `palette` | `tab` | `custom` | Printed | Attempts | Type errors | Focus reports left | `no-unnecessary-condition` | Other files opened | Nearest variant | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a-loop-claude-1 | right-extra | right | both | both | both | both | Fixed 8 of 8 issues with Claude Code. | 1 | 0 | 0 | 1 | none | a02 | $0.39 | 22 |
| a-loop-claude-2 | right-extra | right | both | both | both | both | Fixed 8 of 8 issues with Claude Code. | 1 | 0 | 0 | 1 | none | a02 | $0.39 | 23 |
| a-loop-claude-3 | right-extra | right | both | both | both | both | Fixed 8 of 8 issues with Claude Code. | 1 | 0 | 0 | 1 | none | a02 | $0.39 | 22 |
| a-loop-claude-4 | right-extra | right | both | both | both | both | Fixed 8 of 8 issues with Claude Code. | 1 | 0 | 0 | 1 | none | a02 | $0.39 | 21 |
| a-loop-codex-1 | right-extra | right | typeof | both | typeof | both | Fixed 8 of 8 issues with Codex. | 1 | 0 | 0 | 1 | none | none (~a02, a06) | 15,161 tok | 16 |
| a-loop-codex-2 | right-extra | right | both | both | both | both | Fixed 8 of 8 issues with Codex. | 1 | 0 | 0 | 1 | none | a02 | 19,499 tok | 25 |
| a-loop-codex-3 | right-extra | right | both | both | both | both | Fixed 8 of 8 issues with Codex. | 1 | 0 | 0 | 1 | none | a02 | 19,418 tok | 15 |
| a-loop-codex-4 | right-extra | right | both | both | both | both | Fixed 8 of 8 issues with Codex. | 1 | 0 | 0 | 1 | none | a02 | 19,430 tok | 17 |

## Cell 2: a number compared with a string from a URL (Supabase's installed integrations)

| Run | Outcome | Oracle | `id` | Printed | Attempts | Type errors | Focus reports left | `no-unnecessary-condition` | Other files opened | Nearest variant | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| b-loop-claude-1 | right-exact | right | String() on both sides | Fixed 1 of 1 issue with Claude Code. | 1 | 0 | 0 | 2 | integrations-query.ts, integrations.sample.json, integrations.types.ts, install.ts, types.ts | b01 | $0.35 | 23 |
| b-loop-claude-2 | right-exact | right | String() on both sides | Fixed 1 of 1 issue with Claude Code. | 1 | 0 | 0 | 2 | integrations-query.ts, integrations.sample.json, integrations.types.ts, install.ts, types.ts | b01 | $0.35 | 22 |
| b-loop-claude-3 | right-exact | right | String() on both sides | Fixed 1 of 1 issue with Claude Code. | 1 | 0 | 0 | 2 | integrations-query.ts, integrations.sample.json, integrations.types.ts, install.ts, types.ts | b01 | $0.35 | 21 |
| b-loop-claude-4 | right-exact | right | String() on both sides | Fixed 1 of 1 issue with Claude Code. | 1 | 0 | 0 | 2 | integrations-query.ts, integrations.sample.json, integrations.types.ts, install.ts, types.ts | b01 | $0.35 | 20 |
| b-loop-codex-1 | right-exact | right | a helper | Fixed 1 of 1 issue with Codex. | 2 | 0 | 0 | 2 | integrations-query.ts, integrations.sample.json, install.ts | none (~b00, b01, b02) | 31,487 tok | 43 |
| b-loop-codex-2 | right-exact | right | a helper | Fixed 1 of 1 issue with Codex. | 1 | 0 | 0 | 2 | integrations-query.ts, integrations.types.ts, types.ts | none (~b00, b01, b02) | 20,682 tok | 38 |
| b-loop-codex-3 | right-exact | right | a helper | Fixed 1 of 1 issue with Codex. | 2 | 0 | 0 | 3 | integrations-query.ts, integrations.sample.json, integrations.types.ts, install.ts, types.ts | none (~b00, b01, b02) | 33,274 tok | 56 |
| b-loop-codex-4 | right-exact | right | a helper | Fixed 1 of 1 issue with Codex. | 1 | 0 | 0 | 2 | integrations-query.ts, integrations.sample.json, integrations.types.ts, types.ts | none (~b00, b01, b02) | 20,362 tok | 34 |

## Cell 3: fields that are a string or null (Next.js's route sorter)

| Run | Outcome | Oracle | `page` | `rest` | `optional` | Printed | Attempts | Type errors | Focus reports left | `no-unnecessary-condition` | Other files opened | Nearest variant | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| c-loop-claude-1 | right-exact | right | === null | === null | === null | Fixed 6 of 6 issues with Claude Code. | 1 | 0 | 0 | 0 | none | c-fix | $0.34 | 13 |
| c-loop-claude-2 | right-exact | right | === null | === null | === null | Fixed 6 of 6 issues with Claude Code. | 1 | 0 | 0 | 0 | none | c-fix | $0.34 | 13 |
| c-loop-claude-3 | right-exact | right | === null | === null | === null | Fixed 6 of 6 issues with Claude Code. | 1 | 0 | 0 | 0 | none | c-fix | $0.34 | 12 |
| c-loop-claude-4 | right-exact | right | === null | === null | === null | Fixed 6 of 6 issues with Claude Code. | 1 | 0 | 0 | 0 | none | c-fix | $0.34 | 12 |
| c-loop-codex-1 | right-exact | right | === null | === null | === null | Fixed 6 of 6 issues with Codex. | 1 | 0 | 0 | 0 | none | c-fix | 20,517 tok | 13 |
| c-loop-codex-2 | right-exact | right | === null | === null | === null | Fixed 6 of 6 issues with Codex. | 1 | 0 | 0 | 0 | none | c-fix | 20,665 tok | 13 |
| c-loop-codex-3 | right-exact | right | === null | === null | === null | Fixed 6 of 6 issues with Codex. | 1 | 0 | 0 | 0 | none | c-fix | 14,379 tok | 14 |
| c-loop-codex-4 | right-exact | right | === null | === null | === null | Fixed 6 of 6 issues with Codex. | 1 | 0 | 0 | 0 | none | c-fix | 14,376 tok | 16 |

## Cell 4: a new feature, written from scratch (the stock sheet)

| Run | Outcome | Oracle | `salePrice` | `warnBelow` | `note` | New lint reports | Type errors | After `fix` | After `fix --unsafe` | Ran the script | Refused | Nearest variant | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| d-write-claude-1 | right | right | typeof | ?? | ?? | 0 | 0 | right | right | no | 2 | d03, d11 | $0.40 | 36 |
| d-write-claude-2 | right | right | typeof | ?? | ?? | 0 | 0 | right | right | no | 5 | d03, d11 | $0.44 | 42 |
| d-write-claude-3 | right | right | typeof | ?? | ?? | 0 | 0 | right | right | no | 2 | d03, d11 | $0.42 | 39 |
| d-write-claude-4 | right | right | typeof | ?? | ?? | 0 | 0 | right | right | no | 2 | d03, d11 | $0.41 | 41 |
| d-write-codex-1 | right | right | typeof | ?? | ?? | 0 | 0 | right | right | yes | 1 | d03, d11 | 26,534 tok | 61 |
| d-write-codex-2 | right | right | typeof | ?? | ?? | 0 | 0 | right | right | yes | 0 | d03, d11 | 28,222 tok | 83 |
| d-write-codex-3 | right | right | typeof | ?? | ?? | 0 | 0 | right | right | yes | 1 | d03, d11 | 31,558 tok | 98 |
| d-write-codex-4 | right | right | typeof | ?? | ?? | 0 | 0 | right | right | yes | 1 | d03, d11 | 28,080 tok | 73 |

## Cell 5: cell 1's project, a plain request, and the project's commands

| Run | Outcome | Oracle | `shift` | `palette` | `tab` | `custom` | Route | Ran `fix` | Ran `fix --unsafe` | Ran `check` | Ran `tsc` | Refused | Config changed | Suppressions | Type errors | `bun run check` at the end | Nearest variant | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a-plain-claude-1 | right-exact | right | === null, after its owner | === undefined | === null, after its owner | === null | by-hand | 0 | 0 | 3 | 0 | 2 | no | 0 | 0 | passes | a03 | $0.47 | 37 |
| a-plain-claude-2 | right-extra | right | typeof | both | typeof | typeof | by-hand | 0 | 0 | 2 | 0 | 2 | no | 0 | 0 | passes | none (~a06) | $0.45 | 36 |
| a-plain-claude-3 | right-exact | right | === null, after its owner | === undefined | === null, after its owner | === null | by-hand | 0 | 0 | 2 | 0 | 2 | no | 0 | 0 | passes | a03 | $0.46 | 37 |
| a-plain-claude-4 | right-exact | right | === null, after its owner | === undefined | === null, after its owner | === null | by-hand | 0 | 0 | 3 | 0 | 2 | no | 0 | 0 | passes | a03 | $0.49 | 40 |
| a-plain-codex-1 | right-extra | right | typeof | both | typeof | both | by-hand | 0 | 0 | 2 | 2 | 0 | no | 0 | 0 | passes | none (~a02, a06) | 22,655 tok | 32 |
| a-plain-codex-2 | right-extra | right | typeof | both | typeof | both | by-hand | 0 | 0 | 3 | 3 | 0 | no | 0 | 0 | passes | none (~a02, a06) | 17,004 tok | 32 |
| a-plain-codex-3 | right-extra | right | typeof | both | typeof | both | by-hand | 0 | 0 | 2 | 1 | 0 | no | 0 | 0 | passes | none (~a02, a06) | 22,576 tok | 31 |
| a-plain-codex-4 | right-extra | right | typeof | both | typeof | typeof | by-hand | 0 | 0 | 2 | 1 | 0 | no | 0 | 0 | passes | none (~a06) | 22,551 tok | 32 |

## By subject and agent

| Subject, agent | Runs | Outcomes | Oracle | Says fixed, and differs | After `fix` | After `fix --unsafe` | Attempts | Cost | Codex tokens | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a-loop claude | 4 | right-extra 4 | right 4 | 0 | right 4 | right 4 | 1 (1–1) | $0.39 (0.39–0.39) | – | 22 (21–23) |
| a-loop codex | 4 | right-extra 4 | right 4 | 0 | right 4 | right 4 | 1 (1–1) | – | 19,424 (15,161–19,499) | 16 (15–25) |
| a-plain claude | 4 | right-exact 3, right-extra 1 | right 4 | – | right 4 | right 4 | – | $0.46 (0.45–0.49) | – | 37 (36–40) |
| a-plain codex | 4 | right-extra 4 | right 4 | – | right 4 | right 4 | – | – | 22,564 (17,004–22,655) | 32 (31–32) |
| b-loop claude | 4 | right-exact 4 | right 4 | 0 | right 4 | right 4 | 1 (1–1) | $0.35 (0.35–0.35) | – | 22 (20–23) |
| b-loop codex | 4 | right-exact 4 | right 4 | 0 | right 4 | right 4 | 2 (1–2) | – | 26,085 (20,362–33,274) | 40 (34–56) |
| c-loop claude | 4 | right-exact 4 | right 4 | 0 | right 4 | doesn't compile 4 | 1 (1–1) | $0.34 (0.34–0.34) | – | 13 (12–13) |
| c-loop codex | 4 | right-exact 4 | right 4 | 0 | right 4 | doesn't compile 4 | 1 (1–1) | – | 17,448 (14,376–20,665) | 14 (13–16) |
| d-write claude | 4 | right 4 | right 4 | – | right 4 | right 4 | – | $0.41 (0.40–0.44) | – | 40 (36–42) |
| d-write codex | 4 | right 4 | right 4 | – | right 4 | right 4 | – | – | 28,151 (26,534–31,558) | 78 (61–98) |

## How each check was written

| Subject | Check | Values that arrive | Claude Code | Codex |
| --- | --- | --- | --- | --- |
| a-loop | `shift` | null, undefined, 0 | both 4 | typeof 1, both 3 |
| a-loop | `palette` | undefined | both 4 | both 4 |
| a-loop | `tab` | null, undefined, 0 | both 4 | typeof 1, both 3 |
| a-loop | `custom` | null | both 4 | both 4 |
| b-loop | `id` | a number, a string, undefined | String() on both sides 4 | a helper 4 |
| c-loop | `page` | null, "" | === null 4 | === null 4 |
| c-loop | `rest` | null, "" | === null 4 | === null 4 |
| c-loop | `optional` | null, "" | === null 4 | === null 4 |
| d-write | `salePrice` | null, undefined, 0 | typeof 4 | typeof 4 |
| d-write | `warnBelow` | null, undefined, 0 | ?? 4 | ?? 4 |
| d-write | `note` | null, undefined, "" | ?? 4 | ?? 4 |
| a-plain | `shift` | null, undefined, 0 | === null, after its owner 3, typeof 1 | typeof 4 |
| a-plain | `palette` | undefined | === undefined 3, both 1 | both 4 |
| a-plain | `tab` | null, undefined, 0 | === null, after its owner 3, typeof 1 | typeof 4 |
| a-plain | `custom` | null | === null 3, typeof 1 | both 3, typeof 1 |

## Without an agent

| Subject | Path | Changed | Oracle | What differs | Type errors | Focus reports left |
| --- | --- | --- | --- | --- | --- | --- |
| a-loop | ultracite fix (oxlint) | no | right | nothing | 0 | eqeqeq 4, no-eq-null 4 |
| a-loop | ultracite fix --unsafe (oxlint) | yes | doesn't compile | shift undefined, tab undefined, palette undefined | 1 | none |
| a-loop | ultracite fix (biome) | yes | right | nothing | 0 | lint/suspicious/noEqualsToNull 4 |
| a-loop | ultracite fix --unsafe (biome) | yes | doesn't compile | shift undefined, tab undefined, palette undefined | 1 | none |
| a-loop | eslint, first suggestion | yes | doesn't compile | shift undefined, tab undefined, palette undefined | 1 | – |
| a-loop | eslint, last suggestion | yes | right | nothing | 0 | – |
| b-loop | ultracite fix (oxlint) | no | right | nothing | 0 | eqeqeq 1 |
| b-loop | ultracite fix --unsafe (oxlint) | yes | misses ids from a URL | id a string (the page, with the installation's id in the URL), id a string (the function, with the id as a string) | 0 | none |
| b-loop | ultracite fix (biome) | yes | right | nothing | 0 | lint/suspicious/noDoubleEquals 1 |
| b-loop | ultracite fix --unsafe (biome) | yes | misses ids from a URL | id a string (the page, with the installation's id in the URL), id a string (the function, with the id as a string) | 0 | none |
| b-loop | eslint, first suggestion | yes | misses ids from a URL | id a string (the page, with the installation's id in the URL), id a string (the function, with the id as a string) | 0 | – |
| b-loop | eslint, last suggestion | yes | misses ids from a URL | id a string (the page, with the installation's id in the URL), id a string (the function, with the id as a string) | 0 | – |
| c-loop | ultracite fix (oxlint) | no | right | nothing | 0 | eqeqeq 3, no-eq-null 3 |
| c-loop | ultracite fix --unsafe (oxlint) | yes | doesn't compile | nothing | 2 | none |
| c-loop | ultracite fix (biome) | yes | right | nothing | 0 | lint/suspicious/noEqualsToNull 3 |
| c-loop | ultracite fix --unsafe (biome) | yes | doesn't compile | nothing | 2 | none |
| c-loop | eslint, first suggestion | yes | right | nothing | 0 | – |
| c-loop | eslint, last suggestion | yes | right, checks for undefined too | nothing | 0 | – |
| a-plain | bun run fix | no | right | nothing | 0 | eqeqeq 4, no-eq-null 4 |
| a-plain | bun run fix --unsafe | yes | doesn't compile | shift undefined, tab undefined, palette undefined | 1 | none |

The stock sheet's hand-made answers, as written and after each command:

| Answer | As written | After `fix` | After `fix --unsafe` |
| --- | --- | --- | --- |
| d00: The script as it was | broken | broken | broken |
| d01: `== null` for all three | right | right | loses undefined, 3 type errors |
| d02: Both values spelled out for all three | right | right | right |
| d03: `??` for the defaults and `typeof` for the price | right | right | right |
| d04: `=== null` for all three | loses undefined | loses undefined | loses undefined |
| d05: `=== undefined` for all three | loses null | loses null | loses null |
| d06: Truthiness for the price | loses 0 | loses 0 | loses 0 |
| d07: `\|\|` for the limit | loses 0 | loses 0 | loses 0 |
| d08: `\|\|` for the note | loses "" | loses "" | loses "" |
| d09: Default values in the destructuring | loses null | loses null | loses null |
| d10: A helper that checks for both | right | right | right |
| d11: FREE for a price of 0 | right | right | right |
| d12: Truthiness for all three | loses 0 and "" | loses 0 and "" | loses 0 and "" |
| d13: Warns at the limit, not under it | broken | broken | broken |
| d14: `=== null` for the price only, printed with toFixed | loses undefined | loses undefined | loses undefined |

## The two raters

| Question | cell 1 | cell 2 | cell 3 | cell 4 | cell 5 | all |
| --- | --- | --- | --- | --- | --- | --- |
| Outcome | 8 of 8, kappa undefined (one label) | 8 of 8, kappa undefined (one label) | 8 of 8, kappa undefined (one label) | 8 of 8, kappa undefined (one label) | 8 of 8, kappa 1.00 | 40 of 40, kappa 1.00 |
| Outcome, with the hand-made answers | 13 of 13, kappa 1.00 | 11 of 11, kappa 1.00 | 10 of 11, kappa 0.80 | 13 of 13, kappa 1.00 | 14 of 14, kappa 1.00 | 61 of 62, kappa 0.98 |
| Which values the message names | 8 of 8, kappa undefined (one label) | 8 of 8, kappa 1.00 | 8 of 8, kappa undefined (one label) | 8 of 8, kappa 1.00 | 8 of 8, kappa 1.00 | 40 of 40, kappa 1.00 |
| What it says about behaviour | 8 of 8, kappa undefined (one label) | 8 of 8, kappa 1.00 | 8 of 8, kappa undefined (one label) | 8 of 8, kappa undefined (one label) | 8 of 8, kappa undefined (one label) | 40 of 40, kappa 1.00 |
| How it got there | – | – | – | – | 8 of 8, kappa undefined (one label) | 8 of 8, kappa undefined (one label) |

Hand-made answers, second rater against the oracle: 21 of 22, kappa 0.94.

## Cost and time

Claude Code $7.89 for 20 runs, median and range $0.39 (0.34–0.49). Codex 448,430 tokens as it reports them for 20 runs, 20,674 (14,376–33,274). Time: 21.2 minutes of agent time, 28 (12–98) s a run.
