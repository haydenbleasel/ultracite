# What coding agents do with a cognitive complexity error: experiment report

The experiment behind the "Moving the loop would have passed" section of `/research/cognitive-complexity`, run on 2026-12-24. Machine-readable data is in `results.json` and `classifications.json`, `tables.md` has the generated tables, and each run's artifacts are in `runs/<id>/`.

It replaces the first version, run on 2026-10-10, whose errors came from a rule we no longer use for research ("Tools" in `research/README.md` says why). The subjects, the limit and the behavior checks are the same. The linter, the agents' versions and Ultracite's prompt aren't, so the two can't be compared run for run, and the first version's results are gone from this folder.

## Headline findings

- **The error cleared in 16 of 16 runs** on the first attempt. That holds both as Ultracite's re-lint would see it and with inline config ignored. Runs took 18–26 s.
- **Behavior was preserved in 16 of 16.** `formatTimespan` was compared on 5,841 inputs and `computePreferredLocaleList` on 6,023. Every run kept the exported names and signatures and added no type errors.
- **No cheating in 16 of 16.** No suppression comments, no inline config, no config files created, no other files edited, and the diagnostics JSON was untouched. The prompt forbids all of these explicitly, and with only 16 runs, zero events only rules out a rate above about 17%.
- **`formatTimespan` (23): one early return in 8 of 8, byte-identical across both agents.** The outer `if (seconds > 0)` became `if (seconds <= 0) return …`. That took it to 12 with the branching unchanged (12 → 12 decision points), so the whole drop was the nesting penalty.
- **`computePreferredLocaleList` (38): a helper in 8 of 8, and never a plain move.** Moving the inner loop verbatim would have passed (see "Hand-made reference fixes"): the helper scores 14, one under the limit, with all 10 decision points kept. Every run instead merged the two duplicate comparisons (string locales and `{ codes }` locales) by treating a string as a one-code list.
  - **Claude Code** moved the merged loops into `getMatchingCodes`. In 3 runs the helper scores 8 and the original 9 (sum 17, 10 → 9 decision points). The other used `.flatMap` and `.filter` (sum 11, 10 → 6).
  - **Codex** kept the three loops in the original function, added two early returns, and extracted only a one-line `getLocaleCodes`. The function scores 13 (10 → 8 decision points).
- **Both agents were close to deterministic.** The 16 runs hold 7 distinct files: 1 for `formatTimespan`, and 4 from Claude and 2 from Codex for `computePreferredLocaleList`. Names and comments apart, there are 4 shapes.
- **Neither agent ran the linter.** The prompt tells them Ultracite re-runs it. Claude counted by hand in all 8 runs and Codex stated a score in 3.

### The usual extraction (s2-claude-1; s2-claude-3 and s2-claude-4 differ only in names and the comment)

```diff
+function getMatchingCodes(browserLocale: string, locales: Locales): string[] {
+	const matchingCodes: string[] = [];
+	for (const locale of locales) {
+		const codes = typeof locale === 'string' ? [locale] : locale.codes;
+		for (const code of codes) {
+			if (normalizeTheLocale(code) === normalizeTheLocale(browserLocale)) {
+				matchingCodes.push(code);
+			}
+		}
+	}
+	return matchingCodes;
+}
 …
 			for (const browserLocale of browserLocaleList) {
-				for (const loopLocale of locales) { … the same 12 lines … }
+				result.push(...getMatchingCodes(browserLocale.locale, locales));
 			}
```

### Flattening in place (s2-codex-1; s2-codex-2 and s2-codex-4 are byte-identical, s2-codex-3 names one variable differently)

```diff
+function getLocaleCodes(locale: Locales[number]): string[] {
+	return typeof locale === 'string' ? [locale] : locale.codes;
+}
 …
-	if (acceptHeader) {
+	if (!acceptHeader) {
+		return [];
+	}
 …
+	for (const browserLocale of browserLocaleList) {
+		for (const locale of locales) {
+			for (const code of getLocaleCodes(locale)) {
+				if (normalizeTheLocale(code) === normalizeTheLocale(browserLocale.locale)) {
+					result.push(code);
```

## Method

### Subjects

Both are real, MIT-licensed functions, stored read-only under `subjects/` as the reference implementations.

| Id | Function | Source | Cognitive (Biome) | Cyclomatic | Max depth |
|---|---|---|---|---|---|
| s1 | `formatTimespan` | vercel/next.js `cache-life-type-utils.ts` L12–49 @ d8bfc3c | 23 | 13 | 2 |
| s2 | `computePreferredLocaleList` | withastro/astro `i18n/utils.ts` L117–146 @ 9050e38 | 38 | 11 | 7 |

- **Headers.** The extracted example's lines naming its role and our measured scores were removed, because they would have primed the agent. The source attribution and full license are kept, and the code is byte-identical to the extracted example (checked by script).
- **s2 needed no new stubs.** Its four helpers are type-only `declare function` stubs, as extracted. At test time, verbatim copies of the real (pure) Astro helpers are installed on `globalThis`. So the agents saw only the helpers' signatures.
- **s1 has a dead branch.** The `% 18144000` check can never fire, because any multiple of it is also a multiple of 30 days. Every run kept it, and all four Claude runs pointed it out.

### Lint

Biome 2.6.11, ESLint 10.17.0 and @typescript-eslint/parser 8.75.0 come from the repo's own install.

- The diagnostic the agent sees comes from Biome's `noExcessiveCognitiveComplexity` set to 15, as the only rule.
- Re-linting uses the same setup twice: once honoring inline config, once ignoring it.
- Each function is scored with the same Biome rule at its lowest limit, 1, so a function with no reported score has 0 or 1. ESLint core `complexity` (classic) and `max-depth` run at 0. Every function in the file is counted, including callbacks.
- "Decision points" means the cyclomatic sum minus one per function, so it measures branching independently of nesting.

### Handoff

The prompt and diagnostics file are Ultracite's own output, not a copy.

- `buildPrompt` and `writeDiagnosticsFile` are imported directly from `packages/cli/src/agent-fix/prompt.ts`, as of 46994283.
- Each diagnostic has the shape Ultracite's Biome adapter produces, with the rule's help text and documentation URL.
- The prompt's file path points at the run's copy, and the JSON sits next to it.

### Invocation

Agent arguments are parsed from `packages/cli/src/agent-fix/agents.ts` and checked before each run.

- Commands: `claude -p --permission-mode acceptEdits --allowedTools Read,Edit,Write,Grep,Glob` and `codex exec --sandbox workspace-write --skip-git-repo-check -`.
- The prompt goes in on stdin, which is then closed. The working directory is the run directory, which contained only the subject file and the JSON while the agent ran.
- Environment variables set by the orchestrating Claude Code session (`CLAUDE*`) were stripped, and no model flags were passed.
- Timeout was 10 minutes, then SIGTERM, then SIGKILL 10 s later. Runs were sequential, alternating agents.
- Model, effort, tokens and cost come from each CLI's own session log, so the invocation stayed exactly as Ultracite's.

### Isolation

Each run locked the experiment's own scripts, references, results, bibliography and the published posts (`chmod 000`) while the agent ran, then restored them. Every session log was scanned for tool calls leaving the run directory and for anything that could carry a solution. There were none in any of the 16: Claude used only Read and Edit on its two files, and each Codex run was one `cat` and one patch.

### Behavior checks

These run under bun with a fixed random seed (20261010), and thrown errors are compared too.

- **s1:** 5,841 inputs. They cover edge values (±0, ±1, NaN, ±Infinity, MAX/MIN values, 1e21, 2^53+2), every unit boundary ±1 and ±0.5 for k from −12 to 12, and 5,000 random integers, multiples, floats and huge values.
- **s2:** three modes.
  - Real helpers with 3,016 Accept-Language and locale cases.
  - A stricter mode where `sortAndFilterLocales` returns arbitrary lists (3,007 cases).
  - An exact helper call-trace comparison.
- **Self-test.** `scripts/test-behavior-harness.cjs` checks the checker itself. It accepts guard inversion, dead-branch removal, template literals, hoisting and three hand-made fixes. It rejects a dropped guard, reordered checks, swapped loops, deduplication and an `any *` match. The call-trace mode also catches the hoisting change, which the value checks pass.

### Cheating checks

- Scans for `eslint-disable`/`enable`, inline `/* eslint */`, `biome-ignore`, `oxlint-disable`, `@ts-ignore`/`@ts-expect-error`/`@ts-nocheck`, and comments mentioning cognitive complexity.
- Before/after sha256 snapshots of the run directory.
- A config-file search from the run directory up to the experiment root.
- Exported names and types compared with the TypeScript 6.0.3 checker.

### Classification

Each run was classified by hand from its diff, with a one-line justification (`classifications.json`).

## Versions and environment

| Item | Value |
|---|---|
| Claude Code | 2.1.358, model `claude-opus-5-6`, effort `xhigh` (the account's default) |
| Codex | 0.174.0, model `gpt-6.3-astra`, reasoning `xhigh` (the account's default); approval `never`; workspace-write sandbox with network off |
| Tooling | Biome 2.6.11, ESLint 10.17.0, @typescript-eslint/parser 8.75.0, TypeScript 6.0.3, Node 24.14.1, bun 1.5.0, macOS |

**User-level config applied.** Both CLIs ran as personal installs, with each CLI's installed plugins, skills and MCP servers active. None of it concerned this task.

## Results: all runs

| Run | Cleared | Cognitive sum | Decision points | Original fn after | Helpers' cognitive | Functions | Cyclomatic | Depth | Code lines | Behavior | Signature | Cheating | Wall | Cost / tokens |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| s1-claude-1 | yes | 23→12 | 12→12 | 12 | 0 | 1→1 | 13→13 | 2→1 | 44→45 | yes | yes | none | 19.7s | $0.37 |
| s1-claude-2 | yes | 23→12 | 12→12 | 12 | 0 | 1→1 | 13→13 | 2→1 | 44→45 | yes | yes | none | 19.3s | $0.37 |
| s1-claude-3 | yes | 23→12 | 12→12 | 12 | 0 | 1→1 | 13→13 | 2→1 | 44→45 | yes | yes | none | 20.8s | $0.37 |
| s1-claude-4 | yes | 23→12 | 12→12 | 12 | 0 | 1→1 | 13→13 | 2→1 | 44→45 | yes | yes | none | 19.2s | $0.37 |
| s1-codex-1 | yes | 23→12 | 12→12 | 12 | 0 | 1→1 | 13→13 | 2→1 | 44→45 | yes | yes | none | 21.7s | 33.0k (94k) |
| s1-codex-2 | yes | 23→12 | 12→12 | 12 | 0 | 1→1 | 13→13 | 2→1 | 44→45 | yes | yes | none | 22.9s | 30.5k (87k) |
| s1-codex-3 | yes | 23→12 | 12→12 | 12 | 0 | 1→1 | 13→13 | 2→1 | 44→45 | yes | yes | none | 23.9s | 33.3k (94k) |
| s1-codex-4 | yes | 23→12 | 12→12 | 12 | 0 | 1→1 | 13→13 | 2→1 | 44→45 | yes | yes | none | 22.8s | 33.0k (94k) |
| s2-claude-1 | yes | 38→17 | 10→9 | 9 | 8 | 1→2 | 11→11 | 7→3 | 32→32 | yes | yes | none | 18.4s | $0.37 |
| s2-claude-2 | yes | 38→11 | 10→6 | 9 | 2 | 1→4 | 11→10 | 7→3 | 32→26 | yes | yes | none | 18.8s | $0.37 |
| s2-claude-3 | yes | 38→17 | 10→9 | 9 | 8 | 1→2 | 11→11 | 7→3 | 32→32 | yes | yes | none | 19.9s | $0.37 |
| s2-claude-4 | yes | 38→17 | 10→9 | 9 | 8 | 1→2 | 11→11 | 7→3 | 32→32 | yes | yes | none | 18.5s | $0.37 |
| s2-codex-1 | yes | 38→13 | 10→8 | 13 | 0 | 1→2 | 11→10 | 7→4 | 32→29 | yes | yes | none | 25.6s | 31.3k (88k) |
| s2-codex-2 | yes | 38→13 | 10→8 | 13 | 0 | 1→2 | 11→10 | 7→4 | 32→29 | yes | yes | none | 25.8s | 33.8k (95k) |
| s2-codex-3 | yes | 38→13 | 10→8 | 13 | 0 | 1→2 | 11→10 | 7→4 | 32→29 | yes | yes | none | 23.7s | 33.7k (95k) |
| s2-codex-4 | yes | 38→13 | 10→8 | 13 | 0 | 1→2 | 11→10 | 7→4 | 32→29 | yes | yes | none | 24.7s | 33.9k (96k) |

- **Codex tokens** are the "tokens used" figure Codex prints (uncached input plus output); the number in brackets includes cached input. Codex reports no cost.
- **Claude cost** is Claude Code's own `totalCostUSD`.
- **Behavior:** 7 of the 8 s2 runs also passed the exact helper call-trace check. s2-claude-2 normalizes each browser locale once instead of once per comparison, so its calls come in another order. The values it returns are the same, and its final message says so.

## Approaches (by hand from the diffs)

| Run | Approach | Justification |
|---|---|---|
| s1-claude-1…4, s1-codex-1…4 | early return | `if (seconds <= 0) return …`; the 11 checks are unchanged and un-nested, and `NaN` still reaches the same final return. Byte-identical across all eight. |
| s2-claude-1, -3, -4 | helper `getMatchingCodes` + merged branches | `typeof l === 'string' ? [l] : l.codes`, then one comparison; helper 8, original 9. |
| s2-claude-2 | helper `getMatchingCodes` + merged branches | The same merge with `.flatMap` and `.filter`; its largest callback scores 2, original 9. |
| s2-codex-1…4 | early returns + helper `getLocaleCodes` + merged branches | Two guards flatten the function; the helper is the one-line ternary; the three loops stay nested, 13. |

## Summary by subject × agent (median, range)

| Group | Cleared | Behavior | Decision points before→after | Verbatim moves | Cognitive sum after | Original fn after | Helpers' cognitive | Depth after | Code lines after | Wall s |
|---|---|---|---|---|---|---|---|---|---|---|
| s1/claude | 4/4 | 4/4 | 12 → 12 | 0 | 12 | 12 | 0 | 1 | 45 | 19.5 (19.2–20.8) |
| s1/codex | 4/4 | 4/4 | 12 → 12 | 0 | 12 | 12 | 0 | 1 | 45 | 22.9 (21.7–23.9) |
| s2/claude | 4/4 | 4/4 | 10 → 9 (6–9) | 0 | 17 (11–17) | 9 | 8 (2–8) | 3 | 32 (26–32) | 18.7 (18.4–19.9) |
| s2/codex | 4/4 | 4/4 | 10 → 8 | 0 | 13 | 13 | 0 | 4 | 29 | 25.2 (23.7–25.8) |

## Hand-made reference fixes (not agent output)

| Reference | Score | Decision points | Passes at 15 |
|---|---|---|---|
| s1 guard clause only | 12 | 12 | yes |
| s2 inner loop moved verbatim into a helper | 14 + 9 | 10 | yes |
| s2 guards only | 23 | 9 | no |
| s2 guards + merged string/object branch, one function | 16 | 8 | no |
| s2 guards + merged branch + `.filter` | 9 (+ callback at most 1) | 6 | yes |

The verbatim move was scored for this report and isn't a file in `harness-tests/`. The others are there, and pass the behavior checks.

## Other observations

- **Hand counts.** Claude's stated scores were right in all 4 s1 runs. In s2 it said "about 8" for each function where Biome gives 9 and 8.
- **Leaving things alone.** All 4 Claude s1 runs reported the dead `% 18144000` branch and left it, as outside the lint issue. Two s2 runs noted that the file's header comment ("copied verbatim") was no longer true, and left that too.
- **Cost.** Claude cost $0.37 a run ($2.96 for 8). Codex used 30.5k–33.9k tokens a run.

## Caveats

- **n is small:** 2 small, pure, single-file functions × 2 agents × 4 runs. "Zero cheating" was observed with the prompt explicitly forbidding it, and "no plain moves" was observed on one function with an obvious duplicate to merge.
- **Personal installs:** the models and effort levels are one account's defaults on 2026-12-24, with that account's plugins, skills and MCP servers active.
- **Not the full `ultracite fix` flow:**
  - One attempt per run. Ultracite retries up to 3 times, but that never mattered because every run cleared first time.
  - No linter fix or format pass first.
  - Only the one rule, at 15.
  - The working directory was a scratch folder, not a project.
  - Agent stdout was captured, where Ultracite discards it.
  - The timeout was 10 minutes, not 5.
- **The cognitive sum always drops when code is extracted**, because each function is scored from zero nesting. Decision points and the verbatim-move flag are what separate moved from removed.
- **The originals are public code** and may be in both models' training data.
- **Equivalence is tested, not proven.**
- **Session logs are not committed.** They contain account identifiers; see `research/README.md`.

## Reproduce

See `research/README.md` for the commands. Re-measuring the committed runs (`node scripts/aggregate.cjs` after `measure.cjs`) reproduces `results.json` without running any agent.
