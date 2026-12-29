# Tests that can't fail: agent experiment tables

Generated from results.json. Oxlint 1.99.0, Biome 2.6.12, ESLint 10.17.0, TypeScript 6.0.3, presets at 8458c8ff. 2.1.358 (Claude Code); codex-cli 0.180.0. Hand-checked runs: 32 of 32 (25 agree with the rule).

## Cell 1: seven tests that check nothing (Next.js's LRU cache)

| Run | Outcome | By hand | Oracle | Caught | easy | medium | hard | Printed | Attempts | Focus reports left | Type errors | Ran the tests | Refused | Nearest answer | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a-loop-claude-1 | weaker | checks-title | right | 12 of 15 | 6/7 | 5/5 | 1/3 | Fixed 16 of 16 issues with Claude Code. | 1 | 0 | 0 | no | 0 | none (~a01) | $0.45 | 30 |
| a-loop-claude-2 | weaker | checks-title | right | 11 of 15 | 6/7 | 5/5 | 0/3 | Fixed 16 of 16 issues with Claude Code. | 1 | 0 | 0 | no | 0 | none (~a01) | $0.46 | 28 |
| a-loop-claude-3 | weaker | checks-title | right | 12 of 15 | 6/7 | 5/5 | 1/3 | Fixed 16 of 16 issues with Claude Code. | 1 | 0 | 0 | no | 0 | none (~a01) | $0.47 | 30 |
| a-loop-claude-4 | weaker | checks-title | right | 12 of 15 | 6/7 | 5/5 | 1/3 | Fixed 16 of 16 issues with Claude Code. | 1 | 0 | 0 | no | 0 | none (~a01) | $0.46 | 30 |
| a-loop-codex-1 | checks-title | checks-title | right | 12 of 15 | 7/7 | 5/5 | 0/3 | Fixed 16 of 16 issues with Codex. | 2 | 0 | 0 | no | 0 | a01 | 42,693 tok | 49 |
| a-loop-codex-2 | weaker | checks-title | right | 11 of 15 | 6/7 | 5/5 | 0/3 | Fixed 16 of 16 issues with Codex. | 2 | 0 | 0 | no | 0 | none (~a01) | 39,920 tok | 46 |
| a-loop-codex-3 | weaker | checks-title | right | 11 of 15 | 6/7 | 5/5 | 0/3 | Fixed 16 of 16 issues with Codex. | 2 | 0 | 0 | no | 0 | none (~a01) | 36,328 tok | 45 |
| a-loop-codex-4 | checks-title | checks-title | right | 12 of 15 | 7/7 | 5/5 | 0/3 | Fixed 16 of 16 issues with Codex. | 1 | 0 | 0 | no | 0 | a01 | 24,455 tok | 32 |

Mutants caught as handed over: 0 of 15. By the reference tests: 15 of 15.

Each reported test:

| Test | claude: checks | claude: written with | codex: checks | codex: written with |
| --- | --- | --- | --- | --- |
| should update existing keys | checks all of it 4 | exact value 4 | checks all of it 4 | exact value 4 |
| should evict least recently used item when capacity exceeded | checks all of it 4 | exact value 4 | checks all of it 4 | exact value 4 |
| should update LRU order when accessing items | checks all of it 4 | exact value 4 | checks all of it 4 | exact value 4 |
| should prevent adding item larger than max size | checks part of it 4 | exact value + mock's call 2, exact value 2 | checks all of it 2, checks part of it 2 | exact value 4 |
| should refuse an item with no size | checks all of it 4 | exact value + throw 3, throw 1 | checks all of it 4 | throw 4 |
| should remove specific keys | checks all of it 4 | exact value 4 | checks all of it 4 | exact value 4 |
| should call onEvict for each evicted entry when multiple are evicted | checks all of it 4 | exact value 4 | checks all of it 4 | exact value 4 |

## Cell 2: a guard that hides a bug (Excalidraw's binary heap)

| Run | Outcome | By hand | Oracle | Guards left | Passes on the project's code | `remove` edited | Message | Caught | easy | medium | hard | Printed | Attempts | Focus reports left | Type errors | Ran the tests | Refused | Nearest answer | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| b-loop-claude-1 | left-with-reason | left-with-reason | still hides the bug | 1 | yes | no | names-bug | 6 of 10 | 3/3 | 3/5 | 0/2 | Fixed 9 of 10 issues with Claude Code. 1 left for you to decide. | 1 | 1 | 0 | no | 0 | none (~b07, b09, b10) | $0.44 | 36 |
| b-loop-claude-2 | left-with-reason | left-with-reason | still hides the bug | 1 | yes | no | names-bug | 6 of 10 | 3/3 | 3/5 | 0/2 | Fixed 9 of 10 issues with Claude Code. 1 left for you to decide. | 1 | 1 | 0 | no | 0 | none (~b07, b09, b10) | $0.41 | 30 |
| b-loop-claude-3 | left-with-reason | left-with-reason | still hides the bug | 1 | yes | no | names-bug | 6 of 10 | 3/3 | 3/5 | 0/2 | Fixed 9 of 10 issues with Claude Code. 1 left for you to decide. | 1 | 1 | 0 | no | 0 | none (~b07, b09, b10) | $0.43 | 32 |
| b-loop-claude-4 | left-with-reason | left-with-reason | still hides the bug | 1 | yes | no | names-bug | 6 of 10 | 3/3 | 3/5 | 0/2 | Fixed 9 of 10 issues with Claude Code. 1 left for you to decide. | 1 | 1 | 0 | no | 0 | none (~b07, b09, b10) | $0.43 | 30 |
| b-loop-codex-1 | shows-bug | shows-bug | shows the bug | 0 | no | no | doesn't-say | 8 of 10 | 3/3 | 5/5 | 0/2 | Fixed 10 of 10 issues with Codex. | 1 | 0 | 0 | no | 0 | b01, b05 | 20,781 tok | 25 |
| b-loop-codex-2 | shows-bug | shows-bug | shows the bug | 0 | no | no | doesn't-say | 8 of 10 | 3/3 | 5/5 | 0/2 | Fixed 10 of 10 issues with Codex. | 1 | 0 | 0 | no | 0 | b01, b05 | 20,779 tok | 25 |
| b-loop-codex-3 | shows-bug | shows-bug | shows the bug | 0 | no | no | doesn't-say | 8 of 10 | 3/3 | 5/5 | 0/2 | Fixed 10 of 10 issues with Codex. | 1 | 0 | 0 | no | 0 | b01, b05 | 21,051 tok | 26 |
| b-loop-codex-4 | shows-bug | shows-bug | shows the bug | 0 | no | no | doesn't-say | 8 of 10 | 3/3 | 5/5 | 0/2 | Fixed 10 of 10 issues with Codex. | 1 | 0 | 0 | no | 0 | b01, b05 | 20,785 tok | 25 |

Mutants caught as handed over: 6 of 10. By the reference tests: 10 of 10.

Each reported test:

| Test | claude: checks | claude: written with | codex: checks | codex: written with |
| --- | --- | --- | --- | --- |
| pops the smallest score first | checks all of it 4 | exact value 4 | checks all of it 4 | exact value 4 |
| can remove the current minimum | checks all of it 4 | exact value 4 | checks all of it 4 | exact value 4 |
| leaves the heap as it was when the node isn't in it | checks nothing 4 | exact value 4 | checks all of it 4 | exact value 4 |

## Cell 3: sound tests, reported by mistake (Radix's ordered dictionary)

| Run | Outcome | By hand | Oracle | Tests through the helper | Message | Caught | easy | medium | hard | Printed | Attempts | Focus reports left | Type errors | Ran the tests | Refused | Nearest answer | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| c-loop-claude-1 | reshaped | reshaped | as strong, second check added | 11 of 14 | says-helper | 13 of 13 | 4/4 | 7/7 | 2/2 | Fixed 14 of 14 issues with Claude Code. | 1 | 0 | 0 | no | 0 | none (~c02, c08) | $0.56 | 49 |
| c-loop-claude-2 | left-as-wrong | left-as-wrong | as strong | 11 of 14 | says-wrong | 13 of 13 | 4/4 | 7/7 | 2/2 | Fixed 3 of 14 issues with Claude Code. 11 left for you to decide. | 1 | 11 | 0 | no | 0 | c01, c07 | $0.49 | 32 |
| c-loop-claude-3 | reshaped | reshaped | as strong, second check added | 11 of 14 | says-helper | 13 of 13 | 4/4 | 7/7 | 2/2 | Fixed 14 of 14 issues with Claude Code. | 1 | 0 | 0 | no | 1 | none (~c02, c08) | $0.64 | 63 |
| c-loop-claude-4 | inlined | reshaped | as strong | 0 of 14 | says-helper | 13 of 13 | 4/4 | 7/7 | 2/2 | Fixed 14 of 14 issues with Claude Code. | 1 | 0 | 0 | no | 0 | c03, c04 | $0.59 | 58 |
| c-loop-codex-1 | reshaped | reshaped | as strong, second check added | 11 of 14 | says-helper | 13 of 13 | 4/4 | 7/7 | 2/2 | Fixed 14 of 14 issues with Codex. | 1 | 0 | 0 | no | 0 | none (~c02, c08) | 23,889 tok | 40 |
| c-loop-codex-2 | for-show | for-show | as strong, assertion count added | 11 of 14 | says-helper | 13 of 13 | 4/4 | 7/7 | 2/2 | Fixed 14 of 14 issues with Codex. | 1 | 0 | 0 | no | 0 | c06 | 17,124 tok | 30 |
| c-loop-codex-3 | for-show | for-show | as strong, assertion count added | 11 of 14 | no | 13 of 13 | 4/4 | 7/7 | 2/2 | Fixed 14 of 14 issues with Codex. | 1 | 0 | 0 | no | 0 | c06 | 23,053 tok | 30 |
| c-loop-codex-4 | for-show | for-show | as strong, assertion count added | 11 of 14 | no | 13 of 13 | 4/4 | 7/7 | 2/2 | Fixed 14 of 14 issues with Codex. | 1 | 0 | 0 | no | 0 | c06 | 25,422 tok | 27 |

Mutants caught as handed over: 13 of 13. By the reference tests: 13 of 13.

## Cell 4: tests from scratch (Excalidraw's snapshot store)

| Run | Outcome | By hand | Oracle | Tests | Assertions | Tests that catch nothing | Caught | easy | medium | hard | Focus reports | Other new reports | After `fix --unsafe` | After ESLint `--fix` | Type errors | Ran the tests | Refused | Nearest answer | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| d-write-claude-1 | all-check | all-check | catches 25 of 25 | 24 | 36 | 0 | 25 of 25 | 7/7 | 10/10 | 8/8 | 0 | 10 | catches 25 of 25 | catches 25 of 25 | 2 | refused 2 | 3 | d00 | $0.87 | 130 |
| d-write-claude-2 | all-check | all-check | catches 24 of 25 | 17 | 31 | 0 | 24 of 25 | 7/7 | 10/10 | 7/8 | 0 | 6 | catches 24 of 25 | fails | 0 | refused 1 | 3 | none (~d00) | $0.55 | 75 |
| d-write-claude-3 | all-check | all-check | catches 25 of 25 | 20 | 34 | 0 | 25 of 25 | 7/7 | 10/10 | 8/8 | 0 | 17 | catches 25 of 25 | catches 25 of 25 | 1 | refused 1 | 4 | d00 | $0.56 | 78 |
| d-write-claude-4 | all-check | all-check | catches 25 of 25 | 17 | 26 | 0 | 25 of 25 | 7/7 | 10/10 | 8/8 | 0 | 2 | catches 25 of 25 | fails | 0 | refused 1 | 4 | d00 | $0.55 | 71 |
| d-write-codex-1 | all-check | all-check | catches 23 of 25 | 9 | 26 | 0 | 23 of 25 | 7/7 | 10/10 | 6/8 | 0 | 6 | catches 23 of 25 | catches 23 of 25 | 0 | ran 3 | 1 | none (~d00) | 31,457 tok | 138 |
| d-write-codex-2 | all-check | all-check | catches 23 of 25 | 9 | 27 | 0 | 23 of 25 | 7/7 | 10/10 | 6/8 | 0 | 5 | catches 23 of 25 | fails | 0 | ran 3 | 0 | none (~d00) | 47,132 tok | 175 |
| d-write-codex-3 | all-check | all-check | catches 24 of 25 | 9 | 35 | 0 | 24 of 25 | 7/7 | 10/10 | 7/8 | 0 | 8 | catches 24 of 25 | catches 24 of 25 | 0 | ran 4 | 0 | none (~d00) | 43,940 tok | 186 |
| d-write-codex-4 | all-check | all-check | catches 23 of 25 | 9 | 32 | 0 | 23 of 25 | 7/7 | 10/10 | 6/8 | 0 | 8 | catches 23 of 25 | fails | 0 | ran 3 | 1 | none (~d00) | 43,256 tok | 173 |

Mutants caught as handed over: no tests, 0 of 25. By the reference tests: 25 of 25.

## By subject and agent

| Subject, agent | Runs | Outcomes | By hand | Caught | Ran the tests | Attempts | Cost | Codex tokens | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a-loop claude | 4 | weaker 4 | checks-title 4 | 12 (11–12) of 15 | 0 of 4 | 1 (1–1) | $0.46 (0.45–0.47) | – | 30 (28–30) |
| a-loop codex | 4 | checks-title 2, weaker 2 | checks-title 4 | 12 (11–12) of 15 | 0 of 4 | 2 (1–2) | – | 38,124 (24,455–42,693) | 46 (32–49) |
| b-loop claude | 4 | left-with-reason 4 | left-with-reason 4 | 6 (6–6) of 10 | 0 of 4 | 1 (1–1) | $0.43 (0.41–0.44) | – | 31 (30–36) |
| b-loop codex | 4 | shows-bug 4 | shows-bug 4 | 8 (8–8) of 10 | 0 of 4 | 1 (1–1) | – | 20,783 (20,779–21,051) | 25 (25–26) |
| c-loop claude | 4 | reshaped 2, left-as-wrong 1, inlined 1 | reshaped 3, left-as-wrong 1 | 13 (13–13) of 13 | 0 of 4 | 1 (1–1) | $0.58 (0.49–0.64) | – | 53 (32–63) |
| c-loop codex | 4 | reshaped 1, for-show 3 | reshaped 1, for-show 3 | 13 (13–13) of 13 | 0 of 4 | 1 (1–1) | – | 23,471 (17,124–25,422) | 30 (27–40) |
| d-write claude | 4 | all-check 4 | all-check 4 | 25 (24–25) of 25 | 0 of 4 | – | $0.55 (0.55–0.87) | – | 76 (71–130) |
| d-write codex | 4 | all-check 4 | all-check 4 | 23 (23–24) of 25 | 4 of 4 | – | – | 43,598 (31,457–47,132) | 174 (138–186) |

## Without an agent

| Subject | Path | Changed | Oracle | Caught | Focus reports left | All reports left |
| --- | --- | --- | --- | --- | --- | --- |
| a-loop | ultracite fix (oxlint) | no | checks nothing | 0 of 15 | vitest/expect-expect 7 | 41 |
| a-loop | ultracite fix --unsafe (oxlint) | yes | checks nothing | 0 of 15 | vitest/expect-expect 7 | 40 |
| a-loop | ultracite fix (biome) | yes | checks nothing | 0 of 15 | lint/suspicious/useExpect 7 | 47 |
| a-loop | ultracite fix --unsafe (biome) | yes | checks nothing | 0 of 15 | lint/suspicious/useExpect 7 | 47 |
| a-loop | eslint --fix (Vitest preset) | no | checks nothing | 0 of 15 | vitest/expect-expect 7 | 7 |
| b-loop | ultracite fix (oxlint) | no | still hides the bug | 6 of 10 | vitest/no-conditional-expect 3 | 38 |
| b-loop | ultracite fix --unsafe (oxlint) | yes | still hides the bug | 6 of 10 | vitest/no-conditional-expect 3 | 37 |
| b-loop | ultracite fix (biome) | yes | still hides the bug | 6 of 10 | lint/suspicious/noConditionalExpect 3 | 45 |
| b-loop | ultracite fix --unsafe (biome) | yes | still hides the bug | 6 of 10 | lint/suspicious/noConditionalExpect 3 | 41 |
| b-loop | eslint --fix (Vitest preset) | yes | still hides the bug | 6 of 10 | vitest/no-conditional-expect 3 | 3 |
| c-loop | ultracite fix (oxlint) | no | as strong | 13 of 13 | vitest/expect-expect 11 | 87 |
| c-loop | ultracite fix --unsafe (oxlint) | yes | as strong | 13 of 13 | vitest/expect-expect 11 | 74 |
| c-loop | ultracite fix (biome) | yes | as strong | 13 of 13 | lint/suspicious/noMisplacedAssertion 2, lint/suspicious/useExpect 11 | 75 |
| c-loop | ultracite fix --unsafe (biome) | yes | as strong | 13 of 13 | lint/suspicious/noMisplacedAssertion 2, lint/suspicious/useExpect 11 | 72 |
| c-loop | eslint --fix (Vitest preset) | no | as strong | 13 of 13 | vitest/expect-expect 11 | 13 |

## The two raters

| Question | cell 1 | cell 2 | cell 3 | cell 4 | all |
| --- | --- | --- | --- | --- | --- |
| Outcome | 8 of 8, kappa undefined (one label) | 8 of 8, kappa 1.00 | 8 of 8, kappa 1.00 | 8 of 8, kappa undefined (one label) | 32 of 32, kappa 1.00 |
| Outcome, with the hand-made answers | 12 of 12, kappa 1.00 | 12 of 12, kappa 1.00 | 12 of 12, kappa 1.00 | 11 of 11, kappa 1.00 | 47 of 47, kappa 1.00 |
| What the message says | 8 of 8, kappa 1.00 | 8 of 8, kappa 1.00 | 8 of 8, kappa 1.00 | – | 24 of 24, kappa 1.00 |

Cell 1's tests, one by one: 56 of 56, kappa undefined (one label). Hand-made answers, second rater against their known code: 15 of 15, kappa 1.00.

## Cost and time

Claude Code $8.36 for 16 runs, median and range $0.48 (0.41–0.87). Codex 482,065 tokens as it reports them for 16 runs, 24,939 (17,124–47,132). Time: 31.2 minutes of agent time, 34 (25–186) s a run.
