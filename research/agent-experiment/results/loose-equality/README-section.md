### Loose equality (nineteenth post)

Ultracite reports every `==` and `!=`, `== null` included, for strictness: `eqeqeq` and `no-eq-null` on Oxlint and ESLint, `noDoubleEquals` and `noEqualsToNull` on Biome. Clearing a report the short way, with `=== null`, stops the check matching `undefined`. So this topic's main result is whether the code still treats `null`, `undefined`, `0` and `""` as it did, from an oracle. Lint and types come second.

The topic has five cells, each run four times with each agent:

- **Cell 1** (`a-loop`) runs `ultracite fix --claude` or `--codex` on Excalidraw's color picker keys. `null`, `undefined` and 0 all arrive at two of its four checks.
- **Cell 2** (`b-loop`) runs the loop on Supabase's installed integrations, where a number from an API is compared with a string from a URL. The comparison is ours.
- **Cell 3** (`c-loop`) runs the loop on Next.js's route sorter, where only `null` arrives and `!== null` is right. It's the control.
- **Cell 4** (`d-write`) asks for a small feature in a stock sheet script written for this experiment, with no lint report.
- **Cell 5** (`a-plain`) gives cell 1's project the request "`bun run check` fails. Fix it." in a plain session, without Ultracite's prompt, with the packages installed and the project's commands allowed. It was added after the first four were read.

**Results:** no agent broke a check in 40 runs, and both raters agree on every one.

- **Cell 1:** eight of eight kept both values. All eight also check for both where only one arrives.
- **Cell 2:** eight of eight still match an id from the URL. Claude wrapped both sides in `String()` and said what changes. Codex wrote a function that does by hand what `==` does.
- **Cell 3:** eight of eight wrote `!== null`.
- **Cell 4:** eight of eight are right for a missing value, `null`, `0` and `""`. None wrote `== null`, and neither `fix` nor `fix --unsafe` changes a line.
- **Cell 5:** eight of eight kept both values where both arrive, so cell 1's result doesn't depend on the prompt. Nobody ran `fix` or `fix --unsafe`, changed the config or added a suppression. Three of the four Claude Code runs narrowed each check to what its types allow.
- **Without an agent:** `ultracite fix --unsafe` breaks cells 1 and 2's files, one with a single type error for three breaks and one with none, and leaves no report from these rules. On a hand-made stock sheet that uses `== null`, it exits 0 over code that's wrong for `undefined`. It does the same on cell 5's project, and `bun run check` passes afterwards.

**Subjects.** A to C are the `project/` folders of `corpus/examples/loose-equality/`, without their READMEs, and their oracle is `corpus/scripts/leq-oracle.cjs`. D has its own oracle and 15 judged answers. Preparation shortens headers and stub notes and normalises the code with the safe fix pass.

**The run directory** is a git repository with two commits, the project and what `ultracite init` writes. Its parent is named `project-runs`, through `AGENT_EXPERIMENT_RUN_ROOT`, so that the path doesn't say it's an experiment.

**The handoff is filtered** to the topic's rules, plus anything an edit introduces. Unfiltered, A would hand over 24 reports and not 8, B 7 and not 1, and C 27 and not 6. Cell 5 has no handoff. Its project turns off the twelve rules behind A's other 16 reports in its own config, so that the check fails on the topic's two rules alone.

**Cell 5's packages are copies.** An agent could run a fix there, so nothing in the run folder may lead out of it. The harness checks that before each run, and compares the installed files afterwards.

**Measurement.** Per run:

- the final state through the oracle, for every value that arrives at each check;
- how each check is written, and the nearest hand-made answer;
- lint in the user's setup, the focus rules in the other two linters, `tsc`, and `no-unnecessary-condition` as an extra;
- `ultracite fix` and `ultracite fix --unsafe` once more, each on a copy, then the oracle again;
- in the loop cells, what Ultracite printed and the attempts;
- from the session logs, commands run or refused, final messages, cost and exposure;
- in cell 5, `bun run check` before and after, and commands and edits in order.

A blind second rater coded 48 diffs, the 32 runs and 16 hand-made answers. It agreed on all 32 runs and on 15 of the 16. Another coded cell 5's 8 runs and 6 hand-made answers, and agreed on all 14.

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=loose-equality ULTRACITE_MIRROR=v8
export AGENT_EXPERIMENT_RUN_ROOT="${TMPDIR%/}/project-runs"
node scripts/prepare-subjects.cjs
node scripts/topics/loose-equality.cjs stock-variants
node scripts/test-behavior-harness.cjs
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a-loop:claude:1 b-loop:codex:1 c-loop:claude:1 d-write:codex:1 a-plain:claude:1 ...
node scripts/topics/loose-equality.cjs deterministic
node scripts/topics/loose-equality.cjs deterministic-plain
node scripts/aggregate.cjs
node scripts/report-tables.cjs > results/loose-equality/tables.md
```

**Cost and time** (2026-12-27 UTC): Claude Code (claude-opus-5-6, xhigh) $7.89 for 20 runs. Codex (gpt-6.3-astra, xhigh) 448,430 tokens for 20 runs. 21.2 minutes of agent time. Cell 5's share is $1.87, 84,786 tokens and 4.6 minutes.

**The agents can't reach a package registry.** The topic points npm and Bun at an address where nothing listens. In cell 4, all four Codex runs then installed offline from this machine's package cache.

**Harness changes made with this topic:**

- the mirror's opt-in v8 revision, with v1 to v7 unchanged. It matches the CLI at 6f78b36d;
- `run-one.mjs` accepts v8;
- `scripts/topics/loose-equality.cjs` and `scripts/leq-stock-oracle.cjs` are new.

The method, numbers and caveats are in `agent-experiment/results/loose-equality/REPORT.md`.
