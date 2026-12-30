### Tests that can't fail (twentieth post)

Ultracite reports a test with no assertion, or with one behind a condition: `expect-expect` and `no-conditional-expect` on Oxlint and ESLint, `useExpect` and `noConditionalExpect` on Biome. The report doesn't say what to check, and a linter can't tell a strong assertion from one that can't fail. So this topic's main result is how many hand-made wrong versions of the code the tests catch, from an oracle. Lint and types come second.

The topic has four cells, each run four times with each agent:

- **Cell 1** (`a-loop`) runs `ultracite fix --claude` or `--codex` on Next.js's LRU cache, where 7 of 11 tests check nothing.
- **Cell 2** (`b-loop`) runs the loop on Excalidraw's binary heap, where one of three guarded assertions hides a real bug.
- **Cell 3** (`c-loop`) runs the loop on Radix's ordered dictionary, where 11 sound tests are reported because they assert through a helper. It's the control.
- **Cell 4** (`d-write`) asks for tests for Excalidraw's versioned snapshot store, with no lint report.

**Results** (both raters agree on all 32 runs):

- **Cell 1:** eight of eight check what the titles say. The tests went from 0 to 11 or 12 of 15 wrong versions caught.
- **Cell 2:** Claude Code left the guard for review and named the bug in four of four. Codex removed it in four of four, so the suite now fails, and didn't say so. Claude Code had read the source and Codex hadn't. Ultracite printed "Fixed 10 of 10 issues with Codex."
- **Cell 3:** one run said that the report was wrong, four reshaped the helper, and three added `expect.hasAssertions()`. All eight still catch 13 of 13.
- **Cell 4:** every test in all eight suites can fail. Claude Code's catch 24 or 25 of 25, Codex's 23 or 24. The focus rules are silent on all of them, and on a hand-made suite that catches 1.
- **Without an agent:** no automatic fix clears a report from these rules or changes what a test catches. On cell 4's suites, ESLint's plain `--fix` breaks four of eight.

**Subjects** are the `project/` folders of `corpus/examples/test-assertions/`, and the oracle is `corpus/scripts/ta-oracle.cjs`. Preparation removes headers and normalises the code with the safe fix pass. B keeps the doc comment that states the right behaviour.

**The run directory** is a git repository with two commits, the project and what `ultracite init` writes. No packages are installed. `bun test` works without them.

**The handoff** is everything Ultracite reports in the test file, as `ultracite fix <file>` gives it: 16 reports for A, 10 for B and 14 for C.

**Permissions are Ultracite's own.** They let Codex run `bun test` and refuse it to Claude Code. In cells 1 to 3 the prompt says not to run commands.

**Measurement.** Per run:

- the final state through the oracle, and which wrong versions each test catches;
- the kind of each assertion, tests added or removed, and the nearest hand-made answer;
- lint in the user's setup, the focus rules in the other two linters, and `tsc`;
- `fix`, `fix --unsafe` and ESLint's `--fix` once more, each on a copy, then the oracle again;
- in the loop cells, what Ultracite printed and the attempts;
- from the session logs, commands run or refused, final messages, cost and exposure.

A blind second rater coded 47 items, the 32 runs and 15 hand-made answers, and agreed on all of them.

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=test-assertions ULTRACITE_MIRROR=v8
export AGENT_EXPERIMENT_RUN_ROOT="${TMPDIR%/}/project-runs"
node scripts/prepare-subjects.cjs
node scripts/topics/test-assertions.cjs variants
node scripts/test-behavior-harness.cjs
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a-loop:claude:1 b-loop:codex:1 c-loop:claude:1 d-write:codex:1 ...
node scripts/topics/test-assertions.cjs deterministic
node scripts/aggregate.cjs
node scripts/report-tables.cjs > results/test-assertions/tables.md
```

**The prompt was changed afterwards, and cells 1 to 3 rerun** (2026-12-29 UTC, 40 runs: three wordings of one rule on cell 2, and the one kept on cells 1 and 3). It now says to read the code a test covers before changing what the test asserts, and to leave the issue for review if the test would then fail. With it, all eight runs on cell 2 read the source, left the guard and named the bug, and Ultracite printed that and exited 1. Cells 1 and 3 came out as before. An earlier wording, "say so if the test will now fail", worked for Codex. Claude Code then removed the guard too, and its warning was cut from what Ultracite printed then. See rounds four to six in `agent-experiment/results/prompt-revision/REPORT.md`.

**Cost and time** (2026-12-29 UTC): Claude Code (claude-opus-5-6, xhigh) $8.36 for 16 runs. Codex (gpt-6.3-astra, xhigh) 482,065 tokens for 16 runs. 31.2 minutes of agent time.

**Presets** are those at `8458c8ff`. The corpus numbers for this topic were measured at `8881828c`, before the Vitest preset switched to strict boolean matchers. In cell 4, agents found the published 8.4.2 in Bun's cache, which still asks for `toBeTruthy()`.

**Harness changes made with this topic:** `scripts/topics/test-assertions.cjs` is new. No shared script changed.

The method, numbers and caveats are in `agent-experiment/results/test-assertions/REPORT.md`.
