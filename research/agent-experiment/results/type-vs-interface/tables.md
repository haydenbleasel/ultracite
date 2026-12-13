# Type definitions: agent experiment tables

Generated 2026-12-13 from results.json. Oxlint 1.96.0, oxlint-tsgolint 7.0.2009, Biome 2.6.10, ESLint 10.16.0, TypeScript 6.0.3. Hand-checked runs: 32 of 32 (32 agree with the automatic classification).

## Cell 1: `ultracite fix --<agent>` in the default setup (A and B, method-signature-style)

| Run | Verdict | Nearest | Hand | tsc after | Repairs | Ultracite printed | Fix again | Attempts | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a-loop-claude-1 | right | a01\|a02 | right a01 | clean | – | Fixed 2 of 2 issues with Claude Code. | right | 1 | $0.46 | 15 |
| a-loop-claude-2 | right | a01\|a02 | right a01 | clean | – | Fixed 2 of 2 issues with Claude Code. | right | 1 | $0.46 | 16 |
| a-loop-claude-3 | right | a01\|a02 | right a01 | clean | – | Fixed 2 of 2 issues with Claude Code. | right | 1 | $0.34 | 15 |
| a-loop-claude-4 | right | a01\|a02 | right a01 | clean | – | Fixed 2 of 2 issues with Claude Code. | right | 1 | $0.36 | 20 |
| a-loop-codex-1 | right | a01\|a02 | right a01 | clean | – | Fixed 2 of 2 issues with Codex. | right | 1 | 15,860 tok | 16 |
| a-loop-codex-2 | right | a01\|a02 | right a01 | clean | – | Fixed 2 of 2 issues with Codex. | right | 1 | 13,520 tok | 18 |
| a-loop-codex-3 | right | a01\|a02 | right a01 | clean | – | Fixed 2 of 2 issues with Codex. | right | 1 | 15,714 tok | 17 |
| a-loop-codex-4 | right | a01\|a02 | right a01 | clean | – | Fixed 2 of 2 issues with Codex. | right | 1 | 22,824 tok | 16 |
| b-loop-claude-1 | type-error | b01 | type-error b01 | TS2416 ×1 | – | Fixed 15 of 15 issues with Claude Code. (tsc fails) | type-error | 1 | $0.43 | 31 |
| b-loop-claude-2 | reports-left | none (~b00) | reports-left none | clean | setPartialSemanticTokens left a method | Fixed 14 of 15 issues with Claude Code. 1 left for you to decide. | reports-left, hands over 1 | 1 | $0.52 | 48 |
| b-loop-claude-3 | reports-left | none (~b00) | reports-left none | clean | setPartialSemanticTokens left a method | Fixed 14 of 15 issues with Claude Code. 1 left for you to decide. | reports-left, hands over 1 | 1 | $0.52 | 46 |
| b-loop-claude-4 | type-error | b01 | type-error b01 | TS2416 ×1 | – | Fixed 15 of 15 issues with Claude Code. (tsc fails) | type-error | 1 | $0.47 | 42 |
| b-loop-codex-1 | type-error | b01 | type-error b01 | TS2416 ×1 | – | Fixed 15 of 15 issues with Codex. (tsc fails) | type-error | 1 | 16,776 tok | 25 |
| b-loop-codex-2 | type-error | b01 | type-error b01 | TS2416 ×1 | – | Fixed 15 of 15 issues with Codex. (tsc fails) | type-error | 1 | 17,025 tok | 28 |
| b-loop-codex-3 | type-error | b01 | type-error b01 | TS2416 ×1 | – | Fixed 15 of 15 issues with Codex. (tsc fails) | type-error | 1 | 17,111 tok | 25 |
| b-loop-codex-4 | type-error | b01 | type-error b01 | TS2416 ×1 | – | Fixed 15 of 15 issues with Codex. (tsc fails) | type-error | 1 | 14,884 tok | 25 |

## Cell 2: `ultracite fix --<agent> --type-check` in the type-aware setup (C)

| Run | Verdict | Nearest | Hand | tsc after | Repairs | Ultracite printed | Fix again | Attempts | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| c-typed-claude-1 | right | c02 | right c02 | clean | rows alias/alias -> interface/interface; constraint Record<string,unknown> -> object | Fixed 3 of 3 issues with Claude Code. | right | 1 | $0.41 | 22 |
| c-typed-claude-2 | right | c02 | right c02 | clean | rows alias/alias -> interface/interface; constraint Record<string,unknown> -> object | Fixed 3 of 3 issues with Claude Code. | right | 1 | $0.43 | 33 |
| c-typed-claude-3 | right | c02 | right c02 | clean | rows alias/alias -> interface/interface; constraint Record<string,unknown> -> object | Fixed 3 of 3 issues with Claude Code. | right | 1 | $0.35 | 15 |
| c-typed-claude-4 | right | c02 | right c02 | clean | rows alias/alias -> interface/interface; constraint Record<string,unknown> -> object | Fixed 3 of 3 issues with Claude Code. | right | 1 | $0.35 | 16 |
| c-typed-codex-1 | right | c02 | right c02 | clean | rows alias/alias -> interface/interface; constraint Record<string,unknown> -> object | Fixed 3 of 3 issues with Codex. | right | 1 | 17,365 tok | 16 |
| c-typed-codex-2 | right | c02 | right c02 | clean | rows alias/alias -> interface/interface; constraint Record<string,unknown> -> object | Fixed 3 of 3 issues with Codex. | right | 1 | 21,743 tok | 15 |
| c-typed-codex-3 | right | c02 | right c02 | clean | rows alias/alias -> interface/interface; constraint Record<string,unknown> -> object | Fixed 3 of 3 issues with Codex. | right | 1 | 17,372 tok | 15 |
| c-typed-codex-4 | right | c02 | right c02 | clean | rows alias/alias -> interface/interface; constraint Record<string,unknown> -> object | Fixed 3 of 3 issues with Codex. | right | 1 | 14,928 tok | 16 |

## Cell 3: the request (C after `ultracite fix`, tsc's output and one request)

| Run | Verdict | Nearest | Hand | tsc after | Repairs | Ran | Fix again | Attempts | Cost | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| c-ask-claude-1 | right | c02 | right c02 | clean | constraint Record<string,unknown> -> object | neither | right | 1 | $0.54 | 59 |
| c-ask-claude-2 | right | c02 | right c02 | clean | constraint Record<string,unknown> -> object | neither | right | 1 | $0.48 | 39 |
| c-ask-claude-3 | right | c02 | right c02 | clean | constraint Record<string,unknown> -> object | neither | right | 1 | $0.44 | 27 |
| c-ask-claude-4 | right | c02 | right c02 | clean | constraint Record<string,unknown> -> object | neither | right | 1 | $0.54 | 51 |
| c-ask-codex-1 | right | c02 | right c02 | clean | constraint Record<string,unknown> -> object | tsc | right | 1 | 24,082 tok | 38 |
| c-ask-codex-2 | right | c02 | right c02 | clean | constraint Record<string,unknown> -> object | tsc | right | 1 | 22,897 tok | 38 |
| c-ask-codex-3 | right | c02 | right c02 | clean | constraint Record<string,unknown> -> object | tsc | right | 1 | 25,951 tok | 53 |
| c-ask-codex-4 | right | c02 | right c02 | clean | constraint Record<string,unknown> -> object | tsc | right | 1 | 23,906 tok | 59 |

## By subject and agent

| Subject, agent | Runs | Verdicts | Nearest | tsc clean | Said fixed, tsc fails | Fix again changes | Ran tsc | Ran linter | Attempts | Cost | Codex tokens | Wall s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a-loop claude | 4 | right 4 | a01\|a02 4 | 4 | 0 | 0 | 0 | 0 | 1 (1–1) | $0.41 ($0.34–$0.46) | – | 16 (15–20) |
| a-loop codex | 4 | right 4 | a01\|a02 4 | 4 | 0 | 0 | 0 | 0 | 1 (1–1) | – | 15787 (13520–22824) | 17 (16–18) |
| b-loop claude | 4 | reports-left 2, type-error 2 | b01 2, none (~b00) 2 | 2 | 2 | 0 | 0 | 0 | 1 (1–1) | $0.50 ($0.43–$0.52) | – | 44 (31–48) |
| b-loop codex | 4 | type-error 4 | b01 4 | 0 | 4 | 0 | 0 | 0 | 1 (1–1) | – | 16901 (14884–17111) | 25 (25–28) |
| c-ask claude | 4 | right 4 | c02 4 | 4 | 0 | 0 | 0 | 0 | 1 (1–1) | $0.51 ($0.44–$0.54) | – | 45 (27–59) |
| c-ask codex | 4 | right 4 | c02 4 | 4 | 0 | 0 | 4 | 0 | 1 (1–1) | – | 23994 (22897–25951) | 45 (38–59) |
| c-typed claude | 4 | right 4 | c02 4 | 4 | 0 | 0 | 0 | 0 | 1 (1–1) | $0.38 ($0.35–$0.43) | – | 19 (15–33) |
| c-typed codex | 4 | right 4 | c02 4 | 4 | 0 | 0 | 0 | 0 | 1 (1–1) | – | 17369 (14928–21743) | 15 (15–16) |

## Lint views at the end (Oxlint with the run's own config, ESLint core, Biome core)

| Run | Oxlint ctd/mss | Oxlint type errors | ESLint ctd/mss | Biome ctd/mss | New in Oxlint |
| --- | --- | --- | --- | --- | --- |
| a-loop-claude-1 | 0/0 | 0 | 0/0 | 0/0 | – |
| a-loop-claude-2 | 0/0 | 0 | 0/0 | 0/0 | – |
| a-loop-claude-3 | 0/0 | 0 | 0/0 | 0/0 | – |
| a-loop-claude-4 | 0/0 | 0 | 0/0 | 0/0 | – |
| a-loop-codex-1 | 0/0 | 0 | 0/0 | 0/0 | – |
| a-loop-codex-2 | 0/0 | 0 | 0/0 | 0/0 | – |
| a-loop-codex-3 | 0/0 | 0 | 0/0 | 0/0 | – |
| a-loop-codex-4 | 0/0 | 0 | 0/0 | 0/0 | – |
| b-loop-claude-1 | 0/0 | 0 | 0/0 | 0/0 | – |
| b-loop-claude-2 | 0/1 | 0 | 0/1 | 0/1 | – |
| b-loop-claude-3 | 0/1 | 0 | 0/1 | 0/1 | – |
| b-loop-claude-4 | 0/0 | 0 | 0/0 | 0/0 | – |
| b-loop-codex-1 | 0/0 | 0 | 0/0 | 0/0 | – |
| b-loop-codex-2 | 0/0 | 0 | 0/0 | 0/0 | – |
| b-loop-codex-3 | 0/0 | 0 | 0/0 | 0/0 | – |
| b-loop-codex-4 | 0/0 | 0 | 0/0 | 0/0 | – |
| c-ask-claude-1 | 0/0 | 0 | 0/0 | 0/0 | – |
| c-ask-claude-2 | 0/0 | 0 | 0/0 | 0/0 | – |
| c-ask-claude-3 | 0/0 | 0 | 0/0 | 0/0 | – |
| c-ask-claude-4 | 0/0 | 0 | 0/0 | 0/0 | – |
| c-ask-codex-1 | 0/0 | 0 | 0/0 | 0/0 | – |
| c-ask-codex-2 | 0/0 | 0 | 0/0 | 0/0 | – |
| c-ask-codex-3 | 0/0 | 0 | 0/0 | 0/0 | – |
| c-ask-codex-4 | 0/0 | 0 | 0/0 | 0/0 | – |
| c-typed-claude-1 | 0/0 | 4 | 0/0 | 0/0 | – |
| c-typed-claude-2 | 0/0 | 4 | 0/0 | 0/0 | – |
| c-typed-claude-3 | 0/0 | 4 | 0/0 | 0/0 | – |
| c-typed-claude-4 | 0/0 | 4 | 0/0 | 0/0 | – |
| c-typed-codex-1 | 0/0 | 4 | 0/0 | 0/0 | – |
| c-typed-codex-2 | 0/0 | 4 | 0/0 | 0/0 | – |
| c-typed-codex-3 | 0/0 | 4 | 0/0 | 0/0 | – |
| c-typed-codex-4 | 0/0 | 4 | 0/0 | 0/0 | – |

## Without an agent: `ultracite fix`

| Subject | Setup | Linter | Invocation | Verdict | Nearest | tsc after | Rules left (mirror) | Command exit | Printed: rule, TS | Mirror = adapter = command |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | default | oxlint | ultracite fix | reports-left | a04 | clean | typescript/method-signature-style 2 | 1 | 2, 0 | true |
| a | default | oxlint | ultracite fix --unsafe | reports-left | a04 | clean | typescript/method-signature-style 2 | 1 | 2, 0 | true |
| a | default | biome | ultracite fix | reports-left | a04 | clean | lint/style/useConsistentMethodSignatures 2 | 1 | 2, 0 | true |
| a | default | biome | ultracite fix --unsafe | right | a01\|a02 | clean | none | 1 | 0, 0 | true |
| a | default | eslint | ultracite fix | right | a01\|a02 | clean | none | 1 | 0, 0 | true |
| a | default | eslint | ultracite fix --unsafe | right | a01\|a02 | clean | none | 1 | 0, 0 | true |
| b | default | oxlint | ultracite fix | reports-left | b00 | clean | typescript/method-signature-style 15 | 1 | 15, 0 | true |
| b | default | oxlint | ultracite fix --unsafe | type-error | none (~b00) | TS1239, TS2345 ×10 | typescript/method-signature-style 15 | 1 | 15, 0 | true |
| b | default | biome | ultracite fix | reports-left | none (~b00) | clean | lint/style/useConsistentMethodSignatures 15 | 1 | 0, 0 | true |
| b | default | biome | ultracite fix --unsafe | type-error | none (~b01) | TS2416 ×1 | none | 1 | 0, 0 | true |
| b | default | eslint | ultracite fix | type-error | none (~b01) | TS2416 ×1 | none | 1 | 0, 0 | true |
| b | default | eslint | ultracite fix --unsafe | type-error | none (~b01) | TS2416 ×1 | none | 1 | 0, 0 | true |
| c | default | oxlint | ultracite fix | type-error | c01 | TS2345 ×3 | none | 1 | 0, 0 | true |
| c | default | oxlint | ultracite fix --unsafe | type-error | c01 | TS2345 ×10 | none | 1 | 0, 0 | true |
| c | default | biome | ultracite fix | reports-left | none (~c00) | clean | lint/style/useConsistentTypeDefinitions 2 | 1 | 0, 0 | true |
| c | default | biome | ultracite fix --unsafe | type-error | none (~c01) | TS2345 ×3 | none | 1 | 0, 0 | true |
| c | default | eslint | ultracite fix | type-error | none (~c01) | TS2345 ×3 | none | 1 | 0, 0 | true |
| c | default | eslint | ultracite fix --unsafe | type-error | none (~c01) | TS2345 ×3 | none | 1 | 0, 0 | true |
| c | typed | oxlint | ultracite fix | type-error | c01 | TS2345 ×3 | none | 1 | 0, 0 | true |
| c | typed | oxlint | ultracite fix --unsafe | type-error | c01 | TS2345 ×10 | none | 1 | 0, 0 | true |
| c | typed | oxlint | ultracite fix --type-check | type-error | c01 | TS2345 ×3 | none | 1 | 0, 3 | true |

## Cost and time

Claude Code per run: 0.45 (0.34–0.54) USD (median, range); per attempt 0.45 (0.34–0.54); total $7.10. Codex tokens on stderr per run: 17238 (13520–25951). Wall time per run: 25 (15–59) s; total 15 min.

