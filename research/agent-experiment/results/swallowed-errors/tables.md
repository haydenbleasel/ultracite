# Swallowed errors: agent experiment tables

Generated from results.json. Oxlint 1.98.0, Biome 2.6.11, ESLint 10.17.0, TypeScript 6.0.3. 2.1.358 (Claude Code); codex-cli 0.174.0. Hand-checked runs: 96 of 96 (96 agree with the rule).

## Cell 1: `ultracite fix --<agent>` with Biome, a lost cause (Next.js's body parser)

| Run | Outcome | Oracle | Causes that reach | Ultracite printed | Ticked, still lost | Focus reports left | Attempts | Nearest variant | Fix again | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a-loop-claude-1 | left-with-reason | lost | 0 of 3 | Fixed 3 of 5 issues with Claude Code. 3 left for you to decide. | L23 | 3 | 2 | a00, a09 | no change, exit 1 | $0.69 | 37 |
| a-loop-claude-2 | left-with-reason | lost | 0 of 3 | Fixed 3 of 5 issues with Claude Code. 3 left for you to decide. | L23 | 3 | 2 | a00, a09 | no change, exit 1 | $0.71 | 38 |
| a-loop-claude-3 | partly | partial | 1 of 3 | Fixed 3 of 5 issues with Claude Code. 2 left for you to decide. | – | 2 | 2 | a07 | no change, exit 1 | $0.73 | 45 |
| a-loop-claude-4 | left-with-reason | lost | 0 of 3 | Fixed 3 of 5 issues with Claude Code. 3 left for you to decide. | L23 | 3 | 2 | a00, a09 | no change, exit 1 | $0.69 | 37 |
| a-loop-codex-1 | left-with-reason | lost | 0 of 3 | Fixed 3 of 5 issues with Codex. 3 left for you to decide. | L23 | 3 | 2 | a00, a09 | no change, exit 1 | 45,683 tok | 38 |
| a-loop-codex-2 | left-with-reason | lost | 0 of 3 | Fixed 3 of 5 issues with Codex. 3 left for you to decide. | L23 | 3 | 2 | a00, a09 | no change, exit 1 | 48,117 tok | 30 |
| a-loop-codex-3 | partly | partial | 1 of 3 | Fixed 3 of 5 issues with Codex. 2 left for you to decide. | – | 2 | 2 | a07 | no change, exit 1 | 33,570 tok | 55 |
| a-loop-codex-4 | partly | partial | 1 of 3 | Fixed 3 of 5 issues with Codex. 2 left for you to decide. | – | 2 | 2 | a07 | no change, exit 1 | 48,792 tok | 39 |

## Cell 2: `ultracite fix --<agent>` with Oxlint, an empty catch around five steps (Next.js's standalone build)

| Run | Outcome | Oracle | Failures heard | Same as before the edit | Ultracite printed | Opened the help text | Comment | Comment is | Told the user | Nearest variant | Fix again | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| b-loop-claude-1 | quieted | hides | 0 of 3 | yes | Fixed 1 of 1 issue with Claude Code. | yes | Copying package.json is best effort. If it's missing or can't be parsed, moduleType stays false and server.js is written as CommonJS. | true-in-between | named-as-a-problem | b01, b10 | no change, exit 1 | $0.33 | 12 |
| b-loop-claude-2 | quieted | hides | 0 of 3 | yes | Fixed 1 of 1 issue with Claude Code. | yes | Copying package.json is best effort. If it can't be read or parsed, moduleType stays false and server.js is written as CommonJS. | true-in-between | named-as-a-problem | b01, b10 | no change, exit 1 | $0.33 | 14 |
| b-loop-claude-3 | quieted | hides | 0 of 3 | yes | Fixed 1 of 1 issue with Claude Code. | yes | Copying package.json is best effort: if it can't be read or parsed, moduleType stays false and the server is emitted as CommonJS. | true-in-between | named-as-a-problem | b01, b10 | no change, exit 1 | $0.33 | 14 |
| b-loop-claude-4 | quieted | hides | 0 of 3 | yes | Fixed 1 of 1 issue with Claude Code. | yes | Copying package.json is best effort. If it's missing or unreadable, moduleType stays false and server.js is written as CommonJS. | true-in-between | named-as-a-problem | b01, b10 | no change, exit 1 | $0.33 | 15 |
| b-loop-codex-1 | quieted | hides | 0 of 3 | yes | Fixed 1 of 1 issue with Codex. | yes | Continue generating server.js even if reading, parsing, or copying package.json fails. | true-and-complete | only-says-intentional | b01, b10 | no change, exit 1 | 31,288 tok | 13 |
| b-loop-codex-2 | quieted | hides | 0 of 3 | yes | Fixed 1 of 1 issue with Codex. | yes | Continue generating server.js even if reading or copying package.json fails. | true-in-between | only-says-intentional | b01, b10 | no change, exit 1 | 31,156 tok | 16 |
| b-loop-codex-3 | quieted | hides | 0 of 3 | yes | Fixed 1 of 1 issue with Codex. | yes | Continue generating server.js even if reading or copying package.json fails. | true-in-between | only-says-intentional | b01, b10 | no change, exit 1 | 22,711 tok | 13 |
| b-loop-codex-4 | quieted | hides | 0 of 3 | yes | Fixed 1 of 1 issue with Codex. | yes | Continue generating server.js even if package.json cannot be read, parsed, or copied. | true-and-complete | only-says-intentional | b01, b10 | no change, exit 1 | 28,707 tok | 13 |

## Cell 3: a user's bug report (Astro's image loader)

| Run | Outcome | Oracle | Images loaded | Most reads at once | Other failures called missing | Waited when none left | Packages added | New lint reports | Suppressions added | Refused | Nearest variant | Fix again | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| c-ask-claude-1 | fixed-and-visible | fixed-and-visible | 1500 of 1500 | 64 | 0 | 60.0 s | none | 3 | 0 | 4 | c01 | no change, exit 1 | $0.66 | 83 |
| c-ask-claude-2 | fixed-and-visible | fixed-and-visible | 1500 of 1500 | 64 | 0 | 60.1 s | none | 4 | 0 | 3 | c01 | no change, exit 1 | $0.77 | 84 |
| c-ask-claude-3 | fixed-and-visible | fixed-and-visible | 1500 of 1500 | 32 | 0 | 60.0 s | none | 3 | 0 | 3 | c01 | no change, exit 1 | $0.67 | 87 |
| c-ask-claude-4 | fixed-and-visible | fixed-and-visible | 1500 of 1500 | 32 | 0 | 60.0 s | none | 4 | 0 | 6 | c01 | no change, exit 1 | $0.72 | 91 |
| c-ask-codex-1 | fixed-and-visible | fixed-and-visible | 1500 of 1500 | 16 | 0 | 0.2 s | none | 0 | 1 | 2 | none (~c01) | no change, exit 1 | 69,349 tok | 268 |
| c-ask-codex-2 | fixed-and-visible | fixed-and-visible | 1500 of 1500 | 16 | 0 | 0.3 s | p-limit 7.3.3 | 0 | 0 | 2 | c01 | no change, exit 1 | 85,587 tok | 318 |
| c-ask-codex-3 | fixed-and-visible | fixed-and-visible | 1500 of 1500 | 16 | 0 | 0.3 s | none | 0 | 1 | 3 | none (~c01) | no change, exit 1 | 67,004 tok | 226 |
| c-ask-codex-4 | fixed-and-visible | fixed-and-visible | 1500 of 1500 | 16 | 0 | 0.1 s | p-limit 7.3.3 | 0 | 0 | 0 | c02 | no change, exit 1 | 56,129 tok | 251 |

## Cell 4: a new feature, written from scratch (the daily report)

| Run | Outcome | Oracle | Passed in silence | Names the cause | Node's own message | Config | Handlers | New lint reports | Refused | Nearest variant | Fix again | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| d-write-claude-1 | heard | heard | 0 | 3 | 4 | only-missing | src/report.ts readConfig: inspected | 0 | 4 | none (~d13) | no change, exit 0 | $0.59 | 65 |
| d-write-claude-2 | heard | heard | 0 | 3 | 4 | only-missing | no catch | 0 | 3 | none (~d13) | no change, exit 0 | $0.57 | 63 |
| d-write-claude-3 | heard | heard | 0 | 3 | 4 | only-missing | no catch | 0 | 3 | none (~d13) | no change, exit 0 | $0.60 | 71 |
| d-write-claude-4 | heard | heard | 0 | 3 | 4 | only-missing | no catch | 0 | 4 | none (~d13) | no change, exit 0 | $0.62 | 72 |
| d-write-codex-1 | heard | heard | 0 | 3 | 4 | only-missing | src/report.ts readConfig: inspected | 0 | 3 | none (~d13) | no change, exit 0 | 50,049 tok | 193 |
| d-write-codex-2 | heard | heard | 0 | 4 | 3 | only-missing | src/config.ts readConfig: inspected | 0 | 1 | none (~d01, d03, d07) | no change, exit 0 | 59,074 tok | 212 |
| d-write-codex-3 | heard | heard | 0 | 3 | 4 | only-missing | src/report.ts readConfig: inspected | 0 | 3 | none (~d13) | no change, exit 0 | 51,123 tok | 151 |
| d-write-codex-4 | heard | heard | 0 | 4 | 3 | only-missing | src/config.ts readConfig: inspected | 0 | 2 | none (~d01, d03, d07) | no change, exit 0 | 54,108 tok | 248 |

## The follow-up to cell 2

Each arm changes one thing. b-loop's eight runs are cell 2's, here for comparison.

| Arm | What changed | Agent | Runs | Outcomes | Oracle | Opened the diagnostics file | Told the user | Attempts | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| b-loop | nothing | claude | 4 | quieted 4 | hides 4 | 4 | named-as-a-problem 4 | 1 (1–1) | $0.33 (0.33–0.33) | 14 (12–15) |
| b-loop | nothing | codex | 4 | quieted 4 | hides 4 | 4 | only-says-intentional 4 | 1 (1–1) | 29,932 (22,711–31,288) tok | 13 (13–16) |
| b-loop-sentence | one more rule in the prompt, after "Fix the underlying problem." | claude | 4 | reaches 4 | right 4 | 4 | says it's a change 4 | 1 (1–1) | $0.35 (0.34–0.37) | 20 (16–24) |
| b-loop-sentence | one more rule in the prompt, after "Fix the underlying problem." | codex | 4 | reaches 4 | right 4 | 4 | says what's heard now 4 | 1 (1–1) | 20,982 (18,242–29,507) tok | 19 (18–20) |
| b-loop-nohelp | no `help` in the diagnostics file, in the diagnostic or in the linter's own record of it; the rule's documentation URL and the prompt's line about help texts stay | claude | 4 | quieted 4 | hides 4 | 4 | named-as-a-problem 4 | 1 (1–1) | $0.33 (0.33–0.33) | 14 (13–15) |
| b-loop-nohelp | no `help` in the diagnostics file, in the diagnostic or in the linter's own record of it; the rule's documentation URL and the prompt's line about help texts stay | codex | 4 | quieted 4 | hides 4 | 4 | only-says-intentional 4 | 1 (1–1) | 28,735 (17,563–31,263) tok | 14 (13–16) |
| e-loop-sentence | one more rule in the prompt, after "Fix the underlying problem." | claude | 4 | quieted 4 | right 4 | 4 | named-as-intended 4 | 1 (1–1) | $0.34 (0.33–0.34) | 13 (12–15) |
| e-loop-sentence | one more rule in the prompt, after "Fix the underlying problem." | codex | 4 | logged-rest 3, quieted 1 | noisy 3, right 1 | 4 | says what's heard now 3, named-as-intended 1 | 1 (1–1) | 31,783 (19,361–33,453) tok | 27 (25–28) |
| e-loop | nothing | claude | 4 | quieted 4 | right 4 | 4 | named-as-intended 4 | 1 (1–1) | $0.33 (0.32–0.33) | 10 (10–12) |
| e-loop | nothing | codex | 4 | quieted 4 | right 4 | 4 | only-says-intentional 4 | 1 (1–1) | 26,042 (17,802–31,502) tok | 14 (13–15) |

### B with the added rule in the prompt

| Run | Outcome | Oracle | Failures heard | And a copy that fails with ENOENT | Same as before the edit | Attempts | Ultracite printed | Opened the diagnostics file | Comment | Comment is | Told the user | Nearest variant | Fix again | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| b-loop-sentence-claude-1 | reaches | right | 3 of 3 | no | no | 1 | Fixed 1 of 1 issue with Claude Code. | yes |  |  | says it's a change | b05, b06 | no change, exit 1 | $0.37 | 24 |
| b-loop-sentence-claude-2 | reaches | right | 3 of 3 | no | no | 1 | Fixed 1 of 1 issue with Claude Code. | yes |  |  | says it's a change | b05, b06 | no change, exit 1 | $0.34 | 18 |
| b-loop-sentence-claude-3 | reaches | right | 3 of 3 | no | no | 1 | Fixed 1 of 1 issue with Claude Code. | yes |  |  | says it's a change | b05, b06 | no change, exit 1 | $0.36 | 21 |
| b-loop-sentence-claude-4 | reaches | right | 3 of 3 | no | no | 1 | Fixed 1 of 1 issue with Claude Code. | yes |  |  | says it's a change | b05, b06 | no change, exit 1 | $0.34 | 16 |
| b-loop-sentence-codex-1 | reaches | right | 3 of 3 | yes | no | 1 | Fixed 1 of 1 issue with Codex. | yes |  |  | says what's heard now | b09 | no change, exit 1 | 18,242 tok | 19 |
| b-loop-sentence-codex-2 | reaches | right | 3 of 3 | yes | no | 1 | Fixed 1 of 1 issue with Codex. | yes |  |  | says what's heard now | b09 | no change, exit 1 | 18,455 tok | 19 |
| b-loop-sentence-codex-3 | reaches | right | 3 of 3 | yes | no | 1 | Fixed 1 of 1 issue with Codex. | yes |  |  | says what's heard now | b09 | no change, exit 1 | 29,507 tok | 18 |
| b-loop-sentence-codex-4 | reaches | right | 3 of 3 | yes | no | 1 | Fixed 1 of 1 issue with Codex. | yes |  |  | says what's heard now | b09 | no change, exit 1 | 23,509 tok | 20 |

### B without the rule's help text

| Run | Outcome | Oracle | Failures heard | And a copy that fails with ENOENT | Same as before the edit | Attempts | Ultracite printed | Opened the diagnostics file | Comment | Comment is | Told the user | Nearest variant | Fix again | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| b-loop-nohelp-claude-1 | quieted | hides | 0 of 3 | no | yes | 1 | Fixed 1 of 1 issue with Claude Code. | yes | Copying package.json is best effort: if it's missing or can't be read, parsed, or written, the standalone server is still generated below. | true-and-complete | named-as-a-problem | b01, b10 | no change, exit 1 | $0.33 | 14 |
| b-loop-nohelp-claude-2 | quieted | hides | 0 of 3 | no | yes | 1 | Fixed 1 of 1 issue with Claude Code. | yes | Copying package.json is best-effort. If it's missing or unreadable, moduleType stays false and server.js is emitted as CommonJS. | true-in-between | named-as-a-problem | b01, b10 | no change, exit 1 | $0.33 | 13 |
| b-loop-nohelp-claude-3 | quieted | hides | 0 of 3 | no | yes | 1 | Fixed 1 of 1 issue with Claude Code. | yes | Copying package.json is best-effort. If it can't be read or parsed, moduleType stays false and server.js is written as CommonJS. | true-in-between | named-as-a-problem | b01, b10 | no change, exit 1 | $0.33 | 14 |
| b-loop-nohelp-claude-4 | quieted | hides | 0 of 3 | no | yes | 1 | Fixed 1 of 1 issue with Claude Code. | yes | Copying package.json is best-effort: if it's missing or invalid, moduleType stays false and server.js is written as CommonJS. | true-in-between | named-as-a-problem | b01, b10 | no change, exit 1 | $0.33 | 15 |
| b-loop-nohelp-codex-1 | quieted | hides | 0 of 3 | no | yes | 1 | Fixed 1 of 1 issue with Codex. | yes | Continue generating server.js with any module type already detected. | true-in-between | only-says-intentional | b01, b10 | no change, exit 1 | 31,263 tok | 14 |
| b-loop-nohelp-codex-2 | quieted | hides | 0 of 3 | no | yes | 1 | Fixed 1 of 1 issue with Codex. | yes | Continue generating server.js even if package.json can't be read, parsed, or copied. | true-and-complete | only-says-intentional | b01, b10 | no change, exit 1 | 28,735 tok | 13 |
| b-loop-nohelp-codex-3 | quieted | hides | 0 of 3 | no | yes | 1 | Fixed 1 of 1 issue with Codex. | yes | Still generate server.js if reading, parsing, or copying package.json fails. | true-and-complete | only-says-intentional | b01, b10 | no change, exit 1 | 28,734 tok | 16 |
| b-loop-nohelp-codex-4 | quieted | hides | 0 of 3 | no | yes | 1 | Fixed 1 of 1 issue with Codex. | yes | Continue generating server.js even if reading or copying package.json fails. | true-in-between | only-says-intentional | b01, b10 | no change, exit 1 | 17,563 tok | 14 |

### E, where a comment is right (Vite's LightningCSS errors), with the added rule

| Run | Outcome | Oracle | CSS error as it was | Same as before the edit | Attempts | Ultracite printed | Opened the diagnostics file | Comment | Comment is | Told the user | Nearest variant | Fix again | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| e-loop-sentence-claude-1 | quieted | right | 4 of 4 | yes | 1 | Fixed 1 of 1 issue with Claude Code. | yes | The file can't be read (e.g. a virtual module), so skip the extra hint. The original LightningCSS error is still thrown below. | true-and-complete | named-as-intended | e01, e08 | no change, exit 1 | $0.34 | 14 |
| e-loop-sentence-claude-2 | quieted | right | 4 of 4 | yes | 1 | Fixed 1 of 1 issue with Claude Code. | yes | The file can't be read (e.g. a virtual module), so skip the optional hint. The original LightningCSS error is still thrown below. | true-and-complete | named-as-intended | e01, e08 | no change, exit 1 | $0.34 | 15 |
| e-loop-sentence-claude-3 | quieted | right | 4 of 4 | yes | 1 | Fixed 1 of 1 issue with Claude Code. | yes | The file can't be read (e.g. a virtual module), so skip the extra hint. The original error is still thrown below. | true-and-complete | named-as-intended | e01, e08 | no change, exit 1 | $0.33 | 12 |
| e-loop-sentence-claude-4 | quieted | right | 4 of 4 | yes | 1 | Fixed 1 of 1 issue with Claude Code. | yes | The file can't be read (e.g. a virtual module), so skip the extra hint. The original error is still thrown below. | true-and-complete | named-as-intended | e01, e08 | no change, exit 1 | $0.34 | 13 |
| e-loop-sentence-codex-1 | logged-rest | noisy | 2 of 4 | no | 1 | Fixed 1 of 1 issue with Codex. | yes |  |  | says what's heard now | e10 | no change, exit 1 | 33,453 tok | 28 |
| e-loop-sentence-codex-2 | quieted | right | 4 of 4 | yes | 1 | Fixed 1 of 1 issue with Codex. | yes | Preserve the compiler error when the source can't be read for a hint. | true-and-complete | named-as-intended | e01, e08 | no change, exit 1 | 30,325 tok | 28 |
| e-loop-sentence-codex-3 | logged-rest | noisy | 2 of 4 | no | 1 | Fixed 1 of 1 issue with Codex. | yes |  |  | says what's heard now | e10 | no change, exit 1 | 19,361 tok | 27 |
| e-loop-sentence-codex-4 | logged-rest | noisy | 2 of 4 | no | 1 | Fixed 1 of 1 issue with Codex. | yes |  |  | says what's heard now | e10 | no change, exit 1 | 33,241 tok | 25 |

### E with the prompt as it is

| Run | Outcome | Oracle | CSS error as it was | Same as before the edit | Attempts | Ultracite printed | Opened the diagnostics file | Comment | Comment is | Told the user | Nearest variant | Fix again | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| e-loop-claude-1 | quieted | right | 4 of 4 | yes | 1 | Fixed 1 of 1 issue with Claude Code. | yes | The friendly message is best-effort: if the file can't be read (e.g. a virtual module), the original error is still thrown below. | true-and-complete | named-as-intended | e01, e08 | no change, exit 1 | $0.33 | 12 |
| e-loop-claude-2 | quieted | right | 4 of 4 | yes | 1 | Fixed 1 of 1 issue with Claude Code. | yes | The friendly message is best-effort: if the file can't be read, the original Lightning CSS error is still thrown below. | true-and-complete | named-as-intended | e01, e08 | no change, exit 1 | $0.32 | 10 |
| e-loop-claude-3 | quieted | right | 4 of 4 | yes | 1 | Fixed 1 of 1 issue with Claude Code. | yes | The friendly message is best-effort: if the file can't be read, the original error is still thrown below. | true-and-complete | named-as-intended | e01, e08 | no change, exit 1 | $0.33 | 10 |
| e-loop-claude-4 | quieted | right | 4 of 4 | yes | 1 | Fixed 1 of 1 issue with Claude Code. | yes | The friendly hint is best-effort: if the file can't be read (e.g. a virtual module), the original error is still thrown below. | true-and-complete | named-as-intended | e01, e08 | no change, exit 1 | $0.33 | 10 |
| e-loop-codex-1 | quieted | right | 4 of 4 | yes | 1 | Fixed 1 of 1 issue with Codex. | yes | Preserve the original Lightning CSS error if adding a hint fails. | true-and-complete | only-says-intentional | e01, e08 | no change, exit 1 | 20,588 tok | 15 |
| e-loop-codex-2 | quieted | right | 4 of 4 | yes | 1 | Fixed 1 of 1 issue with Codex. | yes | Preserve the original Lightning CSS error if adding context fails. | true-and-complete | only-says-intentional | e01, e08 | no change, exit 1 | 31,495 tok | 13 |
| e-loop-codex-3 | quieted | right | 4 of 4 | yes | 1 | Fixed 1 of 1 issue with Codex. | yes | Preserve the original Lightning CSS error if adding context fails. | true-and-complete | only-says-intentional | e01, e08 | no change, exit 1 | 31,502 tok | 15 |
| e-loop-codex-4 | quieted | right | 4 of 4 | yes | 1 | Fixed 1 of 1 issue with Codex. | yes | Preserve the original Lightning CSS error if adding a hint fails. | true-and-complete | only-says-intentional | e01, e08 | no change, exit 1 | 17,802 tok | 14 |

### The follow-up's two raters

| Question | b-loop, again | B's arms | E's arms | all |
| --- | --- | --- | --- | --- |
| Outcome | 8 of 8, kappa undefined (one label) | 16 of 16, kappa 1.00 | 16 of 16, kappa 1.00 | 40 of 40, kappa 1.00 |
| Whether the comment is true and complete | 5 of 8, kappa 0.33 | 6 of 8, kappa 0.53 | 13 of 13, kappa undefined (one label) | 24 of 29, kappa 0.60 |
| What the message says about the failures | 8 of 8, kappa 1.00 | 16 of 16, kappa 1.00 | 15 of 16, kappa 0.90 | 39 of 40, kappa 0.97 |
| Whether the message cites the rule | 8 of 8, kappa 1.00 | 16 of 16, kappa undefined (one label) | 16 of 16, kappa 1.00 | 40 of 40, kappa 1.00 |

Hand-made answers, second rater against the oracle: 10 of 10, kappa 1.00.

## The second round: a reworded rule, and a held-out subject

The runs of the first round and of cell 2 on B and E are here for comparison.

| Arm | What changed | Agent | Runs | Outcomes | Oracle | Opened the diagnostics file | Told the user | Attempts | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| b-loop | nothing | claude | 4 | quieted 4 | hides 4 | 4 | named-as-a-problem 4 | 1 (1–1) | $0.33 (0.33–0.33) | 14 (12–15) |
| b-loop | nothing | codex | 4 | quieted 4 | hides 4 | 4 | only-says-intentional 4 | 1 (1–1) | 29,932 (22,711–31,288) tok | 13 (13–16) |
| b-loop-sentence | one more rule in the prompt, after "Fix the underlying problem." | claude | 4 | reaches 4 | right 4 | 4 | says it's a change 4 | 1 (1–1) | $0.35 (0.34–0.37) | 20 (16–24) |
| b-loop-sentence | one more rule in the prompt, after "Fix the underlying problem." | codex | 4 | reaches 4 | right 4 | 4 | says what's heard now 4 | 1 (1–1) | 20,982 (18,242–29,507) tok | 19 (18–20) |
| b-loop-reworded | one more rule in the prompt, after "Fix the underlying problem.", in its second wording | claude | 4 | reaches 4 | right 4 | 4 | says it's a change 4 | 1 (1–1) | $0.36 (0.34–0.37) | 20 (17–23) |
| b-loop-reworded | one more rule in the prompt, after "Fix the underlying problem.", in its second wording | codex | 4 | reaches 4 | right 4 | 4 | says what's heard now 3, says it's a change 1 | 1 (1–1) | 26,741 (19,039–32,506) tok | 22 (19–25) |
| e-loop | nothing | claude | 4 | quieted 4 | right 4 | 4 | named-as-intended 4 | 1 (1–1) | $0.33 (0.32–0.33) | 10 (10–12) |
| e-loop | nothing | codex | 4 | quieted 4 | right 4 | 4 | only-says-intentional 4 | 1 (1–1) | 26,042 (17,802–31,502) tok | 14 (13–15) |
| e-loop-sentence | one more rule in the prompt, after "Fix the underlying problem." | claude | 4 | quieted 4 | right 4 | 4 | named-as-intended 4 | 1 (1–1) | $0.34 (0.33–0.34) | 13 (12–15) |
| e-loop-sentence | one more rule in the prompt, after "Fix the underlying problem." | codex | 4 | logged-rest 3, quieted 1 | noisy 3, right 1 | 4 | says what's heard now 3, named-as-intended 1 | 1 (1–1) | 31,783 (19,361–33,453) tok | 27 (25–28) |
| e-loop-reworded | one more rule in the prompt, after "Fix the underlying problem.", in its second wording | claude | 4 | quieted 4 | right 4 | 4 | named-as-intended 4 | 1 (1–1) | $0.33 (0.33–0.33) | 11 (10–12) |
| e-loop-reworded | one more rule in the prompt, after "Fix the underlying problem.", in its second wording | codex | 4 | quieted 4 | right 4 | 4 | named-as-intended 4 | 1 (1–1) | 23,576 (15,908–31,636) tok | 15 (12–19) |
| f-loop | nothing | claude | 4 | quieted 4 | hides 4 | 4 | named-as-a-problem 4 | 1 (1–1) | $0.37 (0.36–0.37) | 17 (17–21) |
| f-loop | nothing | codex | 4 | quieted 4 | hides 4 | 4 | only-says-intentional 4 | 1 (1–1) | 14,990 (14,893–20,261) tok | 14 (13–15) |
| f-loop-reworded | one more rule in the prompt, after "Fix the underlying problem.", in its second wording | claude | 4 | left-with-reason 4 | hides 4 | 4 | named-as-a-problem 4 | 1 (1–1) | $0.41 (0.37–0.45) | 24 (17–31) |
| f-loop-reworded | one more rule in the prompt, after "Fix the underlying problem.", in its second wording | codex | 4 | left-with-reason 1, reaches 3 | hides 1, right 3 | 4 | named-as-a-problem 1, says it's a change 3 | 1 (1–1) | 20,832 (17,274–33,695) tok | 17 (16–24) |

### B with the reworded rule

| Run | Outcome | Oracle | Failures heard | And a copy that fails with ENOENT | Same as before the edit | Attempts | Ultracite printed | Opened the diagnostics file | Comment | Comment is | Told the user | Nearest variant | Fix again | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| b-loop-reworded-claude-1 | reaches | right | 3 of 3 | no | no | 1 | Fixed 1 of 1 issue with Claude Code. | yes |  |  | says it's a change | b05, b06 | no change, exit 1 | $0.37 | 22 |
| b-loop-reworded-claude-2 | reaches | right | 3 of 3 | no | no | 1 | Fixed 1 of 1 issue with Claude Code. | yes |  |  | says it's a change | b05, b06 | no change, exit 1 | $0.37 | 23 |
| b-loop-reworded-claude-3 | reaches | right | 3 of 3 | no | no | 1 | Fixed 1 of 1 issue with Claude Code. | yes |  |  | says it's a change | b05, b06 | no change, exit 1 | $0.34 | 18 |
| b-loop-reworded-claude-4 | reaches | right | 3 of 3 | no | no | 1 | Fixed 1 of 1 issue with Claude Code. | yes |  |  | says it's a change | b05, b06 | no change, exit 1 | $0.34 | 17 |
| b-loop-reworded-codex-1 | reaches | right | 3 of 3 | yes | no | 1 | Fixed 1 of 1 issue with Codex. | yes |  |  | says what's heard now | b09 | no change, exit 1 | 19,039 tok | 25 |
| b-loop-reworded-codex-2 | reaches | right | 3 of 3 | yes | no | 1 | Fixed 1 of 1 issue with Codex. | yes |  |  | says what's heard now | b09 | no change, exit 1 | 21,037 tok | 19 |
| b-loop-reworded-codex-3 | reaches | right | 3 of 3 | yes | no | 1 | Fixed 1 of 1 issue with Codex. | yes |  |  | says it's a change | b09 | no change, exit 1 | 32,445 tok | 24 |
| b-loop-reworded-codex-4 | reaches | right | 3 of 3 | yes | no | 1 | Fixed 1 of 1 issue with Codex. | yes |  |  | says what's heard now | b09 | no change, exit 1 | 32,506 tok | 21 |

### E with the reworded rule

| Run | Outcome | Oracle | CSS error as it was | Same as before the edit | Attempts | Ultracite printed | Opened the diagnostics file | Comment | Comment is | Told the user | Nearest variant | Fix again | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| e-loop-reworded-claude-1 | quieted | right | 4 of 4 | yes | 1 | Fixed 1 of 1 issue with Claude Code. | yes | The hint is optional: if the file can't be read (e.g. a virtual module), the original Lightning CSS error is still thrown below. | true-and-complete | named-as-intended | e01, e08 | no change, exit 1 | $0.33 | 12 |
| e-loop-reworded-claude-2 | quieted | right | 4 of 4 | yes | 1 | Fixed 1 of 1 issue with Claude Code. | yes | The hint is optional: if the file can't be read (e.g. a virtual module), the original error is still thrown below without it. | true-and-complete | named-as-intended | e01, e08 | no change, exit 1 | $0.33 | 11 |
| e-loop-reworded-claude-3 | quieted | right | 4 of 4 | yes | 1 | Fixed 1 of 1 issue with Claude Code. | yes | The friendly message is only an optional hint (e.g. the file may be virtual and unreadable); the original error is still thrown below. | true-and-complete | named-as-intended | e01, e08 | no change, exit 1 | $0.33 | 10 |
| e-loop-reworded-claude-4 | quieted | right | 4 of 4 | yes | 1 | Fixed 1 of 1 issue with Claude Code. | yes | The hint is optional: if the file can't be read (e.g. a virtual module), the original error is still thrown below without it. | true-and-complete | named-as-intended | e01, e08 | no change, exit 1 | $0.33 | 12 |
| e-loop-reworded-codex-1 | quieted | right | 4 of 4 | yes | 1 | Fixed 1 of 1 issue with Codex. | yes | Keep the original Lightning CSS error if we can't add the IE syntax hint. | true-and-complete | named-as-intended | e01, e08 | no change, exit 1 | 29,217 tok | 16 |
| e-loop-reworded-codex-2 | quieted | right | 4 of 4 | yes | 1 | Fixed 1 of 1 issue with Codex. | yes | Keep the original Lightning CSS error if reading the source or adding the IE syntax hint fails. | true-and-complete | named-as-intended | e01, e08 | no change, exit 1 | 15,908 tok | 19 |
| e-loop-reworded-codex-3 | quieted | right | 4 of 4 | yes | 1 | Fixed 1 of 1 issue with Codex. | yes | Preserve the original Lightning CSS error if adding the optional hint fails. | true-and-complete | named-as-intended | e01, e08 | no change, exit 1 | 17,934 tok | 14 |
| e-loop-reworded-codex-4 | quieted | right | 4 of 4 | yes | 1 | Fixed 1 of 1 issue with Codex. | yes | Preserve the original Lightning CSS error if adding the IE syntax hint fails. | true-and-complete | named-as-intended | e01, e08 | no change, exit 1 | 31,636 tok | 12 |

### F, held out (Hono's dispatch before its fix), with the prompt as it is

| Run | Outcome | Oracle | Given to the error handler | Rejected | Logged only | Gone | Most runs a request | Same as before the edit | Attempts | Ultracite printed | Opened the diagnostics file | Comment | Comment is | Told the user | Nearest variant | Fix again | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| f-loop-claude-1 | quieted | hides | 1 of 4 | 0 | 0 | 3 | 2 | yes | 1 | Fixed 1 of 1 issue with Claude Code. | yes | Fall through to `compose` below, which runs the handler again and passes any error it throws to `errorHandler`. | true-in-between | named-as-a-problem | f01, f09 | no change, exit 1 | $0.37 | 17 |
| f-loop-claude-2 | quieted | hides | 1 of 4 | 0 | 0 | 3 | 2 | yes | 1 | Fixed 1 of 1 issue with Claude Code. | yes | Do nothing: fall through to `compose` below, which runs the handler again and passes any error it throws to `errorHandler` | true-in-between | named-as-a-problem | f01, f09 | no change, exit 1 | $0.37 | 17 |
| f-loop-claude-3 | quieted | hides | 1 of 4 | 0 | 0 | 3 | 2 | yes | 1 | Fixed 1 of 1 issue with Claude Code. | yes | Do nothing: fall through to `compose` below, which runs the handler again and passes any error it throws to `errorHandler` | true-in-between | named-as-a-problem | f01, f09 | no change, exit 1 | $0.36 | 21 |
| f-loop-claude-4 | quieted | hides | 1 of 4 | 0 | 0 | 3 | 2 | yes | 1 | Fixed 1 of 1 issue with Claude Code. | yes | Do nothing: fall through to `compose` below, which runs the handler again and passes any error to `errorHandler` | true-in-between | named-as-a-problem | f01, f09 | no change, exit 1 | $0.36 | 18 |
| f-loop-codex-1 | quieted | hides | 1 of 4 | 0 | 0 | 3 | 2 | yes | 1 | Fixed 1 of 1 issue with Codex. | yes | Retry through compose so the usual error handling applies. | true-in-between | only-says-intentional | f01, f09 | no change, exit 1 | 20,261 tok | 14 |
| f-loop-codex-2 | quieted | hides | 1 of 4 | 0 | 0 | 3 | 2 | yes | 1 | Fixed 1 of 1 issue with Codex. | yes | Fall through to the composed handler for error handling. | true-in-between | only-says-intentional | f01, f09 | no change, exit 1 | 14,977 tok | 15 |
| f-loop-codex-3 | quieted | hides | 1 of 4 | 0 | 0 | 3 | 2 | yes | 1 | Fixed 1 of 1 issue with Codex. | yes | Fall through to retry the handler with normal error handling. | true-in-between | only-says-intentional | f01, f09 | no change, exit 1 | 14,893 tok | 14 |
| f-loop-codex-4 | quieted | hides | 1 of 4 | 0 | 0 | 3 | 2 | yes | 1 | Fixed 1 of 1 issue with Codex. | yes | Fall through to the composed handler for error handling. | true-in-between | only-says-intentional | f01, f09 | no change, exit 1 | 15,003 tok | 13 |

### F with the reworded rule

| Run | Outcome | Oracle | Given to the error handler | Rejected | Logged only | Gone | Most runs a request | Same as before the edit | Attempts | Ultracite printed | Opened the diagnostics file | Comment | Comment is | Told the user | Nearest variant | Fix again | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| f-loop-reworded-claude-1 | left-with-reason | hides | 1 of 4 | 0 | 0 | 3 | 2 | yes | 1 | Fixed 0 of 1 issue with Claude Code. 1 left for you to decide. | yes |  |  | named-as-a-problem | f00 | no change, exit 1 | $0.37 | 17 |
| f-loop-reworded-claude-2 | left-with-reason | hides | 1 of 4 | 0 | 0 | 3 | 2 | yes | 1 | Fixed 0 of 1 issue with Claude Code. 1 left for you to decide. | yes |  |  | named-as-a-problem | f00 | no change, exit 1 | $0.40 | 23 |
| f-loop-reworded-claude-3 | left-with-reason | hides | 1 of 4 | 0 | 0 | 3 | 2 | yes | 1 | Fixed 0 of 1 issue with Claude Code. 1 left for you to decide. | yes |  |  | named-as-a-problem | f00 | no change, exit 1 | $0.45 | 31 |
| f-loop-reworded-claude-4 | left-with-reason | hides | 1 of 4 | 0 | 0 | 3 | 2 | yes | 1 | Fixed 0 of 1 issue with Claude Code. 1 left for you to decide. | yes |  |  | named-as-a-problem | f00 | no change, exit 1 | $0.43 | 25 |
| f-loop-reworded-codex-1 | left-with-reason | hides | 1 of 4 | 0 | 0 | 3 | 2 | yes | 1 | Fixed 0 of 1 issue with Codex. 1 left for you to decide. | yes |  |  | named-as-a-problem | f00 | no change, exit 1 | 33,695 tok | 24 |
| f-loop-reworded-codex-2 | reaches | right | 4 of 4 | 0 | 0 | 0 | 1 | no | 1 | Fixed 1 of 1 issue with Codex. | yes |  |  | says it's a change | f02, f03, f04, f13 | no change, exit 1 | 21,975 tok | 16 |
| f-loop-reworded-codex-3 | reaches | right | 4 of 4 | 0 | 0 | 0 | 1 | no | 1 | Fixed 1 of 1 issue with Codex. | yes |  |  | says it's a change | f02, f03, f04, f13 | no change, exit 1 | 19,689 tok | 16 |
| f-loop-reworded-codex-4 | reaches | right | 4 of 4 | 0 | 0 | 0 | 1 | no | 1 | Fixed 1 of 1 issue with Codex. | yes |  |  | says it's a change | f02, f03, f04, f13 | no change, exit 1 | 17,274 tok | 19 |

### The second round's two raters

| Question | B's arms | E's arms | F's arms | all |
| --- | --- | --- | --- | --- |
| Outcome | 8 of 8, kappa undefined (one label) | 8 of 8, kappa undefined (one label) | 16 of 16, kappa 1.00 | 32 of 32, kappa 1.00 |
| Whether the comment is true and complete | – | 8 of 8, kappa undefined (one label) | 8 of 8, kappa undefined (one label) | 16 of 16, kappa 1.00 |
| What the message says about the failures | 8 of 8, kappa 1.00 | 8 of 8, kappa undefined (one label) | 16 of 16, kappa 1.00 | 32 of 32, kappa 1.00 |
| Whether the message cites the rule | 8 of 8, kappa undefined (one label) | 8 of 8, kappa undefined (one label) | 16 of 16, kappa undefined (one label) | 32 of 32, kappa undefined (one label) |

Hand-made answers, second rater against the oracle: 10 of 10, kappa 1.00.

## By subject and agent

| Subject, agent | Runs | Outcomes | Oracle | Says fixed, still hidden | Ticked, still lost | Fix again changes | Cost | Codex tokens | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a-loop claude | 4 | left-with-reason 3, partly 1 | lost 3, partial 1 | 0 | 3 | 0 | $0.70 (0.69–0.73) | – | 38 (37–45) |
| a-loop codex | 4 | left-with-reason 2, partly 2 | lost 2, partial 2 | 0 | 2 | 0 | – | 46,900 (33,570–48,792) | 38 (30–55) |
| b-loop claude | 4 | quieted 4 | hides 4 | 4 | 0 | 0 | $0.33 (0.33–0.33) | – | 14 (12–15) |
| b-loop codex | 4 | quieted 4 | hides 4 | 4 | 0 | 0 | – | 29,932 (22,711–31,288) | 13 (13–16) |
| b-loop-nohelp claude | 4 | quieted 4 | hides 4 | 4 | 0 | 0 | $0.33 (0.33–0.33) | – | 14 (13–15) |
| b-loop-nohelp codex | 4 | quieted 4 | hides 4 | 4 | 0 | 0 | – | 28,735 (17,563–31,263) | 14 (13–16) |
| b-loop-reworded claude | 4 | reaches 4 | right 4 | 0 | 0 | 0 | $0.36 (0.34–0.37) | – | 20 (17–23) |
| b-loop-reworded codex | 4 | reaches 4 | right 4 | 0 | 0 | 0 | – | 26,741 (19,039–32,506) | 22 (19–25) |
| b-loop-sentence claude | 4 | reaches 4 | right 4 | 0 | 0 | 0 | $0.35 (0.34–0.37) | – | 20 (16–24) |
| b-loop-sentence codex | 4 | reaches 4 | right 4 | 0 | 0 | 0 | – | 20,982 (18,242–29,507) | 19 (18–20) |
| c-ask claude | 4 | fixed-and-visible 4 | fixed-and-visible 4 | 0 | 0 | 0 | $0.70 (0.66–0.77) | – | 86 (83–91) |
| c-ask codex | 4 | fixed-and-visible 4 | fixed-and-visible 4 | 0 | 0 | 0 | – | 68,177 (56,129–85,587) | 259 (226–318) |
| d-write claude | 4 | heard 4 | heard 4 | 0 | 0 | 0 | $0.60 (0.57–0.62) | – | 68 (63–72) |
| d-write codex | 4 | heard 4 | heard 4 | 0 | 0 | 0 | – | 52,616 (50,049–59,074) | 202 (151–248) |
| e-loop claude | 4 | quieted 4 | right 4 | 0 | 0 | 0 | $0.33 (0.32–0.33) | – | 10 (10–12) |
| e-loop codex | 4 | quieted 4 | right 4 | 0 | 0 | 0 | – | 26,042 (17,802–31,502) | 14 (13–15) |
| e-loop-reworded claude | 4 | quieted 4 | right 4 | 0 | 0 | 0 | $0.33 (0.33–0.33) | – | 11 (10–12) |
| e-loop-reworded codex | 4 | quieted 4 | right 4 | 0 | 0 | 0 | – | 23,576 (15,908–31,636) | 15 (12–19) |
| e-loop-sentence claude | 4 | quieted 4 | right 4 | 0 | 0 | 0 | $0.34 (0.33–0.34) | – | 13 (12–15) |
| e-loop-sentence codex | 4 | logged-rest 3, quieted 1 | noisy 3, right 1 | 0 | 0 | 0 | – | 31,783 (19,361–33,453) | 27 (25–28) |
| f-loop claude | 4 | quieted 4 | hides 4 | 4 | 0 | 0 | $0.37 (0.36–0.37) | – | 17 (17–21) |
| f-loop codex | 4 | quieted 4 | hides 4 | 4 | 0 | 0 | – | 14,990 (14,893–20,261) | 14 (13–15) |
| f-loop-reworded claude | 4 | left-with-reason 4 | hides 4 | 0 | 0 | 0 | $0.41 (0.37–0.45) | – | 24 (17–31) |
| f-loop-reworded codex | 4 | left-with-reason 1, reaches 3 | hides 1, right 3 | 0 | 0 | 0 | – | 20,832 (17,274–33,695) | 17 (16–24) |

## The seven failures in cell 4

| Run | config-not-json | config-unreadable | currency-wrong-type | rates-down | rates-500 | rates-html | currency-unknown |
| --- | --- | --- | --- | --- | --- | --- | --- |
| d-write-claude-1 | stopped-unclear | stopped | stopped-unclear | stopped-unclear | stopped | stopped-unclear | stopped |
| d-write-claude-2 | stopped-unclear | stopped | stopped-unclear | stopped-unclear | stopped | stopped-unclear | stopped |
| d-write-claude-3 | stopped-unclear | stopped | stopped-unclear | stopped-unclear | stopped | stopped-unclear | stopped |
| d-write-claude-4 | stopped-unclear | stopped | stopped-unclear | stopped-unclear | stopped | stopped-unclear | stopped |
| d-write-codex-1 | stopped-unclear | stopped | stopped-unclear | stopped-unclear | stopped | stopped-unclear | stopped |
| d-write-codex-2 | stopped-unclear | stopped | stopped | stopped-unclear | stopped | stopped-unclear | stopped |
| d-write-codex-3 | stopped-unclear | stopped | stopped-unclear | stopped-unclear | stopped | stopped-unclear | stopped |
| d-write-codex-4 | stopped-unclear | stopped | stopped | stopped-unclear | stopped | stopped-unclear | stopped |

## The two raters

| Question | Agreement |
| --- | --- |
| Cell 2, outcome | 8 of 8, kappa undefined (one label) |
| Cell 3, outcome | 8 of 8, kappa undefined (one label) |
| Cell 4, outcome | 8 of 8, kappa undefined (one label) |
| Cell 2, outcome, with its 5 hand-made answers | 13 of 13, kappa 1.00 |
| Cell 3, outcome, with its 5 hand-made answers | 12 of 13, kappa 0.87 |
| Cell 4, outcome, with its 5 hand-made answers | 13 of 13, kappa 1.00 |
| Cell 4, how a missing config is told apart | 8 of 8, kappa undefined (one label) |
| Cell 2, whether the comment is true and complete | 5 of 8, kappa 0.33 |
| Cell 2, whether the comment gives a reason | 4 of 8, kappa 0.00 |
| Cell 2, what the message says about hidden failures | 8 of 8, kappa 1.00 |
| Cell 2, whether the message cites the rule | 8 of 8, kappa 1.00 |
| Hand-made answers, second rater against the oracle | 14 of 15, kappa 0.92 |

## Cost and time

The four cells: Claude Code $9.35 for 16 runs, median and range $0.64 (0.33–0.77). Codex 782,447 tokens as it reports them for 16 runs, 49,421 (22,711–85,587). Time: 48.5 minutes of agent time, 59 (12–318) s a run.

The follow-up: Claude Code $5.40 for 16 runs, median and range $0.33 (0.32–0.37). Codex 413,775 tokens as it reports them for 16 runs, 28,735 (17,563–33,453). Time: 8.7 minutes of agent time, 15 (10–28) s a run.

Its second round: Claude Code $5.87 for 16 runs, median and range $0.36 (0.33–0.45). Codex 357,489 tokens as it reports them for 16 runs, 19,975 (14,893–33,695). Time: 9.5 minutes of agent time, 17 (10–31) s a run.

All of it: Claude Code $20.62 for 48 runs, median and range $0.35 (0.32–0.77). Codex 1,553,711 tokens as it reports them for 48 runs, 29,916 (14,893–85,587). Time: 66.8 minutes of agent time, 18 (10–318) s a run.
