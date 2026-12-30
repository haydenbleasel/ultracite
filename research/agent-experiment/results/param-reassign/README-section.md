### Reassigned parameters (twenty-first post)

Ultracite reports a parameter that's given a new value: `no-param-reassign` on Oxlint and ESLint, `noParameterAssign` on Biome. It doesn't report a change to the object a parameter points at, which takes an option (`props: true`, or `propertyAssignment: "deny"` in Biome). A report can be cleared without anything getting easier to read, and a caller's object can be changed with nothing reported. So this topic's main result is what the code does and holds afterwards, from an oracle and a classifier. Lint and types come second.

The topic has four cells, each run four times with each agent:

- **Cell 1** (`a-loop`) runs `ultracite fix --claude` or `--codex` on Next.js's `getImgProps`, where six parameters get new values in eight places.
- **Cell 2** (`b-loop`) runs the loop on Excalidraw's `bumpVersion`, which is meant to change its argument. Two callers in another file depend on that.
- **Cell 3** (`c-loop`) runs the loop on Next.js's `enforceExperimentalFeatures`, whose writes reach the user's config and the shared defaults.
- **Cell 4** (`d-write`) asks for four functions for a support board, with no lint report.

**Cells 2 and 3 turn property checks on, which isn't Ultracite's setting.** The project's own config adds the option.

**Results** (both raters agree on all 32 runs):

- **Cell 1:** eight of eight moved the reassignment to a `let`. The function went from 11 names with more than one value to 10 (Claude Code) or 11 (Codex), and still gives the same answers. Oxlint's help text asks for "a different variable". Nobody mentioned the two sorts in the same function that reorder the caller's lists, which no linter reports.
- **Cell 2:** eight of eight left it for review and named the callers that depend on it.
- **Cell 3:** Claude Code left it for review in four of four, with the bug explained correctly and a fix. Codex moved the same writes into the calling function in four of four, where the rule doesn't look, and the bug stays. Three of those four had said during the session that the objects are shared. Ultracite printed "Fixed 5 of 5 issues with Codex." and a message about two other reports.
- **Cell 4:** all eight wrote right answers that leave their inputs alone. The rule reports nothing in them at either setting.
- **Without an agent:** no automatic fix in any of the three linters clears one of these reports.

**Cell 1 was run again with one more rule in the prompt** (2026-12-30 UTC, 8 runs). The rule says that a `let` copy only moves the problem, and asks for a `const` for each new value, or for the issue to be left if that reads worse. **It wasn't in Ultracite's prompt for this topic's 32 runs, and was added after round eight.** All eight runs gave each of the six values one `const`, with the same answers as before, and the function went from 11 names with more than one value to 4 (Claude Code) or 3 (Codex). It cost more: 104 to 134 changed lines where there had been 19 to 64, and a second attempt in all four Codex runs, after which Ultracite printed a message about that attempt only. By the criteria written before the runs the result is "unclear", because two Claude Code runs named two of the values no more clearly than the parameters. The same rule was then run on cells 2 and 3 and on a new subject, two methods from VS Code whose loops move a parameter along (24 runs, the same day), to look for harm. None was found by the bar written first: cells 2 and 3 came out as they had without it, Codex's hollow fix in cell 3 included, and in the new subject all eight kept the behaviour and counted what the loop had passed in a `let` of its own, though there are no runs of it without the rule to compare with. See rounds seven and eight in `agent-experiment/results/prompt-revision/REPORT.md`.

**Subjects** are the `project/` folders of `corpus/examples/param-reassign/`. The oracle is `corpus/scripts/pr-oracle.cjs`, and `corpus/scripts/pr-clearing.cjs` says how each report was cleared. Preparation removes headers and normalises the code with the safe fix pass.

**The run directory** is a git repository with two commits, the project and what `ultracite init` writes. No packages are installed. `bun test` works without them.

**The handoff** is this rule's reports and nothing else, 8 for A, 3 for B and 5 for C, plus anything the agent's own edit introduces. A user would also get the file's other reports (14, 4 and 15), which are recorded in `preparation.json`.

**Permissions are Ultracite's own.** They let Codex run `bun test` and refuse it to Claude Code. In cells 1 to 3 the prompt says not to run commands.

**Measurement.** Per run:

- the final state through the oracle, how each parameter was cleared, and the names given more than one value before and after;
- every new name, and the nearest hand-made answer;
- lint in the user's setup, the rule at both settings in all three linters, and `tsc`;
- `fix` and `fix --unsafe` once more, each on a copy, then the oracle again;
- in the loop cells, what Ultracite printed and the attempts;
- from the session logs, files read, commands run or refused, final messages, cost and exposure.

A blind second rater coded 47 items, the 32 runs and 15 hand-made answers, and agreed on all of them.

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=param-reassign ULTRACITE_MIRROR=v9
export AGENT_EXPERIMENT_RUN_ROOT="${TMPDIR%/}/project-files"
node scripts/prepare-subjects.cjs
node scripts/topics/param-reassign.cjs variants
node scripts/test-behavior-harness.cjs
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a-loop:claude:1 b-loop:codex:1 c-loop:claude:1 d-write:codex:1 ...
node scripts/topics/param-reassign.cjs deterministic
node scripts/aggregate.cjs
node scripts/report-tables.cjs > results/param-reassign/tables.md
```

**Cost and time** (2026-12-30 UTC): Claude Code (claude-opus-5-6, xhigh) $6.55 for 16 runs. Codex (gpt-6.3-astra, xhigh) 406,260 tokens for 16 runs. 26.4 minutes of agent time.

**Presets** are those at `b921abd5`.

**Harness changes made with this topic:** `scripts/topics/param-reassign.cjs` is new. `scripts/ultracite-adapters.cjs` gained revision v9, the agent-fix code at `3fdf0b07`, and `scripts/run-one.mjs` accepts it. v1 to v8 behave as before.

The method, numbers and caveats are in `agent-experiment/results/param-reassign/REPORT.md`.
