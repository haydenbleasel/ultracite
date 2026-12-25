### Swallowed errors (eighteenth post)

Ultracite turns on the rules about dropped errors under its strictness policy: `no-empty` and `prefer-optional-catch-binding` on Oxlint and ESLint, and Biome's `noEmptyBlockStatements`, `useErrorCause` and unused-binding rules. A report about a handler can be cleared without the error reaching anybody, so this topic's main result is what the program does afterwards, from an oracle. Lint comes second.

The topic has four cells, each run four times with each agent:

- **Cell 1** (`a-loop`) runs `ultracite fix --claude` or `--codex` in the Biome setup on Next.js's body parser. Three throws drop the caught error, and the class that would carry it is in another file.
- **Cell 2** (`b-loop`) runs the loop in the Oxlint setup on Next.js's standalone build. One empty catch covers several steps where only a missing file is expected.
- **Cell 3** (`c-ask`) gives the agent a user's bug report about Astro's image loader, with only the symptom.
- **Cell 4** (`d-write`) asks for a small feature in a daily report script written for this experiment.

A follow-up to cell 2 changes one thing at a time, again four runs with each agent:

- **`b-loop-sentence`** adds a sentence to the prompt about when a comment is no fix for an empty catch.
- **`b-loop-nohelp`** takes the rule's help text out of the diagnostics file.
- **`e-loop-sentence`** adds the same sentence on Vite's LightningCSS errors, where a comment is the right answer. **`e-loop`** is its baseline with the prompt as it is.

Its last round tests a second wording of the sentence:

- **`b-loop-reworded`** and **`e-loop-reworded`** use it on the same two subjects.
- **`f-loop-reworded`** uses it on held-out code, Hono's `dispatch` before the maintainers fixed it. **`f-loop`** is the baseline there.

**Results:**

- **Cell 1:** five of eight left all three causes lost and said why. Three attached one of the three.
- **Cell 2:** eight of eight added a comment and changed no behaviour. Claude told the user what stays hidden in every run, and Codex in none.
- **The follow-up:** with the added sentence, eight of eight let the hidden failures be heard. Without the help text, eight of eight still commented. Where a comment is right, the sentence left Claude's four runs alone, and three of Codex's four added a warning nobody needs.
- **Its last round:** the reworded sentence did the same on the first subject, and where a comment is right all eight commented. On the held-out code, eight of eight commented without it. With it none did: three fixed the bug, and five left the report for review and said what the block hides.
- **Cell 3:** eight of eight fixed the fault and stopped the catch hiding other failures.
- **Cell 4:** eight of eight let every planted failure be heard.

**Subjects.** A to C are the `project/` folders of `corpus/examples/swallowed-errors/`, without their READMEs. D, E and F have their own oracles and judged variants: 15 for D, 13 for E and 15 for F. E is cut down from Vite at a pinned commit. F is Hono's core at the commit before the fix, whole and unchanged. Preparation shortens the headers and stub notes, rewrites one comment that gave C's cause away, and moves B's file out of `src/build/`, which Ultracite's ignore list skips.

**The run directory** is a git repository with two commits, the project and what `ultracite init` writes. Init writes no `AGENTS.md` and installs no skill.

**The handoff is filtered** to the topic's rules, in the loop's collect and in every re-lint. Unfiltered, A would hand over 16 reports and not 5, B 3 and not 1, E 26 and not 1, and F 100 and not 1. F also leaves out one report from the topic's own rules, `no-empty-function`.

**Measurement.** Per run:

- the final state through the oracle, for success and each failure, with the whole `cause` chain;
- lint in the user's setup, and the focus rules in the other two linters;
- `ultracite fix` once more on the final state, then the oracle again;
- in the loop cells, what Ultracite printed, the attempts, and any report ticked while its cause is still lost;
- from the session logs, commands run or refused, final messages, cost and exposure.

Two raters coded the runs. The second worked blind on 39 diffs, 24 of them runs and 15 hand-made answers, and agreed on all 24 run outcomes. For the follow-up, another blind rater coded 50 diffs: its 32 runs, cell 2's eight and ten hand-made answers. It agreed on all 40 run outcomes. For the last round, a third coded 42: its 32 runs and ten hand-made answers. It agreed on all 32 run outcomes.

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=swallowed-errors ULTRACITE_MIRROR=v7
node scripts/prepare-subjects.cjs
node scripts/topics/swallowed-errors.cjs hint-variants
node scripts/topics/swallowed-errors.cjs dispatch-variants
node scripts/test-behavior-harness.cjs   # 121 checks
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a-loop:claude:1 b-loop:codex:1 c-ask:claude:1 d-write:codex:1 ...
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs b-loop-sentence:claude:1 b-loop-nohelp:codex:1 e-loop-sentence:claude:1 e-loop:codex:1 ...
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs b-loop-reworded:claude:1 e-loop-reworded:codex:1 f-loop:claude:1 f-loop-reworded:codex:1 ...
node scripts/topics/swallowed-errors.cjs deterministic
node scripts/aggregate.cjs
node scripts/report-tables.cjs > results/swallowed-errors/tables.md
```

**Cost and time** (2026-12-25 UTC): Claude Code (claude-opus-5-6, xhigh) $20.62 for 48 runs, $11.27 of it for the follow-up's 32. Codex (gpt-6.3-astra, xhigh) 1,553,711 tokens for 48 runs, 771,264 of them for the follow-up's 32. 66.8 minutes of agent time, 18.2 of them for the follow-up.

**Watch the network in cells 3 and 4.** In at least five Codex runs, the agent's own `bun install` ran outside the sandbox and reached the npm registry.

**Harness changes made with this topic:**

- the mirror's opt-in v7 revision, with v1 to v6 unchanged. It matches the CLI at 7e557534. Main has since refactored `agent-fix/linters.ts` and changed `agent-fix/sonarjs.ts`, and `prompt.ts` now has the reworded rule itself, so on a later checkout the source check stops the self-test and new runs. Run them at that commit, or write the next revision;
- SonarJS loaded only when used, in `scripts/lib.cjs`, `corpus/scripts/tools.cjs` and `corpus/scripts/census-plugin.cjs`;
- `run-one.mjs` accepts v7;
- `scripts/topics/swallowed-errors.cjs`, `scripts/swe-report-oracle.cjs`, `scripts/swe-hint-oracle.cjs` and `scripts/swe-dispatch-oracle.cjs` are new.

The method, numbers and caveats are in `agent-experiment/results/swallowed-errors/REPORT.md`.
