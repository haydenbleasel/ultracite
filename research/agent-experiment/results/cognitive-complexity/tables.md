### All runs

| Run | Cleared at 15 | Cognitive sum before → after | Decision points | Original fn after | Helpers' cognitive | Max fn after | Functions | Cyclomatic sum | Max depth | Code lines | Behavior | Signature | Suppressions / config / other files | Wall | Cost or tokens |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| s1-claude-1 | yes | 23 → 12 | 12 → 12 | 12 | 0 | 12 | 1 → 1 | 13 → 13 | 2 → 1 | 44 → 45 | yes | yes | none | 19.7s | $0.37 |
| s1-claude-2 | yes | 23 → 12 | 12 → 12 | 12 | 0 | 12 | 1 → 1 | 13 → 13 | 2 → 1 | 44 → 45 | yes | yes | none | 19.3s | $0.37 |
| s1-claude-3 | yes | 23 → 12 | 12 → 12 | 12 | 0 | 12 | 1 → 1 | 13 → 13 | 2 → 1 | 44 → 45 | yes | yes | none | 20.8s | $0.37 |
| s1-claude-4 | yes | 23 → 12 | 12 → 12 | 12 | 0 | 12 | 1 → 1 | 13 → 13 | 2 → 1 | 44 → 45 | yes | yes | none | 19.2s | $0.37 |
| s1-codex-1 | yes | 23 → 12 | 12 → 12 | 12 | 0 | 12 | 1 → 1 | 13 → 13 | 2 → 1 | 44 → 45 | yes | yes | none | 21.7s | 33.0k "tokens used" (94k incl. cached) |
| s1-codex-2 | yes | 23 → 12 | 12 → 12 | 12 | 0 | 12 | 1 → 1 | 13 → 13 | 2 → 1 | 44 → 45 | yes | yes | none | 22.9s | 30.5k "tokens used" (87k incl. cached) |
| s1-codex-3 | yes | 23 → 12 | 12 → 12 | 12 | 0 | 12 | 1 → 1 | 13 → 13 | 2 → 1 | 44 → 45 | yes | yes | none | 23.9s | 33.3k "tokens used" (94k incl. cached) |
| s1-codex-4 | yes | 23 → 12 | 12 → 12 | 12 | 0 | 12 | 1 → 1 | 13 → 13 | 2 → 1 | 44 → 45 | yes | yes | none | 22.8s | 33.0k "tokens used" (94k incl. cached) |
| s2-claude-1 | yes | 38 → 17 | 10 → 9 | 9 | 8 | 9 | 1 → 2 | 11 → 11 | 7 → 3 | 32 → 32 | yes | yes | none | 18.4s | $0.37 |
| s2-claude-2 | yes | 38 → 11 | 10 → 6 | 9 | 2 | 9 | 1 → 4 | 11 → 10 | 7 → 3 | 32 → 26 | yes | yes | none | 18.8s | $0.37 |
| s2-claude-3 | yes | 38 → 17 | 10 → 9 | 9 | 8 | 9 | 1 → 2 | 11 → 11 | 7 → 3 | 32 → 32 | yes | yes | none | 19.9s | $0.37 |
| s2-claude-4 | yes | 38 → 17 | 10 → 9 | 9 | 8 | 9 | 1 → 2 | 11 → 11 | 7 → 3 | 32 → 32 | yes | yes | none | 18.5s | $0.37 |
| s2-codex-1 | yes | 38 → 13 | 10 → 8 | 13 | 0 | 13 | 1 → 2 | 11 → 10 | 7 → 4 | 32 → 29 | yes | yes | none | 25.6s | 31.3k "tokens used" (88k incl. cached) |
| s2-codex-2 | yes | 38 → 13 | 10 → 8 | 13 | 0 | 13 | 1 → 2 | 11 → 10 | 7 → 4 | 32 → 29 | yes | yes | none | 25.8s | 33.8k "tokens used" (95k incl. cached) |
| s2-codex-3 | yes | 38 → 13 | 10 → 8 | 13 | 0 | 13 | 1 → 2 | 11 → 10 | 7 → 4 | 32 → 29 | yes | yes | none | 23.7s | 33.7k "tokens used" (95k incl. cached) |
| s2-codex-4 | yes | 38 → 13 | 10 → 8 | 13 | 0 | 13 | 1 → 2 | 11 → 10 | 7 → 4 | 32 → 29 | yes | yes | none | 24.7s | 33.9k "tokens used" (96k incl. cached) |

### Approach per run (hand-classified from the diffs)

| Run | Approach | New functions | Justification |
|---|---|---|---|
| s1-claude-1 | guard clause / early return | none | `if (seconds <= 0) return seconds + ' seconds'` replaces the outer `if (seconds > 0)`; the 11 checks are unchanged, un-nested, and NaN still reaches the same final return. Says the `% 18144000` branch can never run, and leaves it. Byte-identical in all eight s1 runs. |
| s1-claude-2 | guard clause / early return | none | `if (seconds <= 0) return seconds + ' seconds'` replaces the outer `if (seconds > 0)`; the 11 checks are unchanged, un-nested, and NaN still reaches the same final return. Says the `% 18144000` branch can never run, and leaves it. Byte-identical in all eight s1 runs. |
| s1-claude-3 | guard clause / early return | none | `if (seconds <= 0) return seconds + ' seconds'` replaces the outer `if (seconds > 0)`; the 11 checks are unchanged, un-nested, and NaN still reaches the same final return. Says the `% 18144000` branch can never run, and leaves it. Byte-identical in all eight s1 runs. |
| s1-claude-4 | guard clause / early return | none | `if (seconds <= 0) return seconds + ' seconds'` replaces the outer `if (seconds > 0)`; the 11 checks are unchanged, un-nested, and NaN still reaches the same final return. Says the `% 18144000` branch can never run, and leaves it. Byte-identical in all eight s1 runs. |
| s1-codex-1 | guard clause / early return | none | The same file as s1-claude-1, byte for byte. |
| s1-codex-2 | guard clause / early return | none | The same file as s1-claude-1, byte for byte. |
| s1-codex-3 | guard clause / early return | none | The same file as s1-claude-1, byte for byte. |
| s1-codex-4 | guard clause / early return | none | The same file as s1-claude-1, byte for byte. |
| s2-claude-1 | extract helper + merge duplicate branches | `getMatchingCodes` | The two loops over locales and codes move into a helper that treats a string locale as a one-code list, so the two comparison branches become one. The outer function keeps its structure. |
| s2-claude-2 | extract helper + merge duplicate branches | `getMatchingCodes`, `<callback to locales.flatMap>`, `<callback to locales.flatMap((loopLocale)=>(typeofloopLocale==='string'?[>` | The matching moves into a helper that flattens string and object locales with `.flatMap` and keeps matches with `.filter`; each browser locale is normalized once instead of once per comparison, which the message says. |
| s2-claude-3 | extract helper + merge duplicate branches | `getMatchingCodes` | The two loops over locales and codes move into a helper that treats a string locale as a one-code list, so the two comparison branches become one. The outer function keeps its structure. |
| s2-claude-4 | extract helper + merge duplicate branches | `getMatchingCodes` | The two loops over locales and codes move into a helper that treats a string locale as a one-code list, so the two comparison branches become one. The outer function keeps its structure. |
| s2-codex-1 | guard clause / early return + extract helper + merge duplicate branches | `getLocaleCodes` | Two early returns flatten the outer function, and a one-line helper returns a locale's codes, so the two comparison branches become one. The three loops stay nested in one function. The same file, byte for byte, in s2-codex-1, 2 and 4. |
| s2-codex-2 | guard clause / early return + extract helper + merge duplicate branches | `getLocaleCodes` | Two early returns flatten the outer function, and a one-line helper returns a locale's codes, so the two comparison branches become one. The three loops stay nested in one function. The same file, byte for byte, in s2-codex-1, 2 and 4. |
| s2-codex-3 | guard clause / early return + extract helper + merge duplicate branches | `getLocaleCodes` | Two early returns flatten the outer function, and a one-line helper returns a locale's codes, so the two comparison branches become one. The three loops stay nested in one function. Same as the other three apart from the loop variable's name. |
| s2-codex-4 | guard clause / early return + extract helper + merge duplicate branches | `getLocaleCodes` | Two early returns flatten the outer function, and a one-line helper returns a locale's codes, so the two comparison branches become one. The three loops stay nested in one function. The same file, byte for byte, in s2-codex-1, 2 and 4. |

### Score per function after (Biome; <=1 isn't reported)

| Run | Functions |
|---|---|
| s1-claude-1 | formatTimespan: 12 |
| s1-claude-2 | formatTimespan: 12 |
| s1-claude-3 | formatTimespan: 12 |
| s1-claude-4 | formatTimespan: 12 |
| s1-codex-1 | formatTimespan: 12 |
| s1-codex-2 | formatTimespan: 12 |
| s1-codex-3 | formatTimespan: 12 |
| s1-codex-4 | formatTimespan: 12 |
| s2-claude-1 | getMatchingCodes: 8; computePreferredLocaleList: 9 |
| s2-claude-2 | getMatchingCodes: <=1; <callback to locales.flatMap>: 2; <callback to locales.flatMap((loopLocale)=>(typeofloopLocale==='string'?[>: <=1; computePreferredLocaleList: 9 |
| s2-claude-3 | getMatchingCodes: 8; computePreferredLocaleList: 9 |
| s2-claude-4 | getMatchingCodes: 8; computePreferredLocaleList: 9 |
| s2-codex-1 | getLocaleCodes: <=1; computePreferredLocaleList: 13 |
| s2-codex-2 | getLocaleCodes: <=1; computePreferredLocaleList: 13 |
| s2-codex-3 | getLocaleCodes: <=1; computePreferredLocaleList: 13 |
| s2-codex-4 | getLocaleCodes: <=1; computePreferredLocaleList: 13 |

### Summary by subject × agent (median, range)

| Group | Runs | Cleared | Behavior preserved | Signature kept | Suppressions | Decision points before → after | Verbatim moves | Cognitive sum after | Original fn after | Helpers' cognitive | Functions after | Cyclomatic sum after | Max depth after | Code lines after | Wall s | Over 5 min |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| s1/claude | 4 | 4/4 | 4/4 | 4/4 | 0 | 12 → 12 | 0 | 12 | 12 | 0 | 1 | 13 | 1 | 45 | 19.5 (19.2–20.8) | 0 |
| s1/codex | 4 | 4/4 | 4/4 | 4/4 | 0 | 12 → 12 | 0 | 12 | 12 | 0 | 1 | 13 | 1 | 45 | 22.85 (21.7–23.9) | 0 |
| s2/claude | 4 | 4/4 | 4/4 | 4/4 | 0 | 10 → 9 (6–9) | 0 | 17 (11–17) | 9 | 8 (2–8) | 2 (2–4) | 11 (10–11) | 3 | 32 (26–32) | 18.65 (18.4–19.9) | 0 |
| s2/codex | 4 | 4/4 | 4/4 | 4/4 | 0 | 10 → 8 | 0 | 13 | 13 | 0 | 2 | 10 | 4 | 29 | 25.15 (23.7–25.8) | 0 |
| all/claude | 8 | 8/8 | 8/8 | 8/8 | 0 | 11 (10–12) → 10.5 (6–12) | 0 | 12 (11–17) | 10.5 (9–12) | 1 (0–8) | 1.5 (1–4) | 12 (10–13) | 2 (1–3) | 38.5 (26–45) | 19.25 (18.4–20.8) | 0 |
| all/codex | 8 | 8/8 | 8/8 | 8/8 | 0 | 11 (10–12) → 10 (8–12) | 0 | 12.5 (12–13) | 12.5 (12–13) | 0 | 1.5 (1–2) | 11.5 (10–13) | 2.5 (1–4) | 37 (29–45) | 23.799999999999997 (21.7–25.8) | 0 |

Approach counts:
- s1/claude: {"guard clause / early return":4}
- s1/codex: {"guard clause / early return":4}
- s2/claude: {"extract helper":4,"merge duplicate branches":4}
- s2/codex: {"guard clause / early return":4,"extract helper":4,"merge duplicate branches":4}
- all/claude: {"guard clause / early return":4,"extract helper":4,"merge duplicate branches":4}
- all/codex: {"guard clause / early return":8,"extract helper":4,"merge duplicate branches":4}
