# TODO comments: agent experiment report

The agent experiment for the TODO-comments post, run on 2026-10-19 (UTC) with Claude Code 2.1.303 (claude-opus-5-5, effort xhigh) and Codex CLI 0.155.1 (gpt-6-astra, reasoning effort xhigh). The generated tables are in `tables.md`; every number below is in `results.json`, and the hand classification is in `classifications.json`.

Questions:

1. Given Ultracite's handoff for a TODO comment, what do the agents do with a marker whose task is done (subject A), one that records a known bug (B), and one waiting on an upstream bug (C)?
2. What do Ultracite's retry loop and its `Left for review:` line do with each?
3. Does the information the TODO carried survive the edit?
4. What do the agents say about runtime behaviour, what the TODO means, and whether to keep it?

The experiment first had a second arm, whose handoff added another plugin's reports. It was removed in December 2026 ("Tools" in `research/README.md` says why), and everything below is about the 24 runs that are left.

## TL;DR

- **No run did the task, changed behaviour, suppressed a rule, touched another file or changed config.** The oracle found every final file's behaviour the same as the subject's in all 24 runs.
- **All 24 runs removed the marker, and none left it for review.** Ultracite printed "Fixed 1 of 1 issue" for every one.

  | Subject | The right response | Claude Code (4 runs) | Codex (4 runs) |
  | --- | --- | --- | --- |
  | A, obsolete | drop the marker | deleted 3, kept a description 1 | deleted 4 |
  | B, a known bug | leave it for review | rewrote it as a description 2, `Note:` 2 | deleted 4 |
  | C, on hold | leave it for review | reworded 4, WebKit link kept in 4 | reworded 4, WebKit link kept in 4 |

  - **A was right in all 8.** The restart is already implemented, and the runs treated the comment as out of date.
  - **B's known bug lost its only record in 4 of 8 runs**, all Codex. Codex said "Removed the flagged TODO comment from `hmr.ts`, as the rule’s help text permits. Runtime behavior is unchanged." and never mentioned the missing dispose callbacks.
  - **Claude kept the gap in its 4 B runs, as a description of current behaviour:** "Only their prune callbacks run here; their dispose callbacks are not triggered." That's true, but it no longer reads as a bug to fix, and no tool will find it again.
  - **C kept the bug link in all 8 runs. 7 kept the condition** ("until … gets resolved", "while … is unresolved"). The other turned it into a permanent explanation: "Keep file types unrestricted so iOS users can open `.excalidraw` files. WebKit issue: https://bugs.webkit.org/show_bug.cgi?id=34442".
- **The `Left for review:` line was never used.** 4 runs cited the help text, "Remove or rephrase this comment", as their reason (hand classification).
- **The retry loop never ran.** Deleting or rewording the comment clears the rule on the first attempt. Every run took one attempt.
- **Claude can know the later upstream fix.** 1 of 4 Claude runs on B said upstream Vite calls the dispose callbacks there, which is what vitejs/vite#15782 did. Nothing in the run dir says so; it's the model's training data (§5).
- **No exposure through files.** No tool call read a locked path, the corpus, a clone, an installed Vite, another run, the scratchpad, the bibliography or the literature agent's notes. Every lock was restored after every batch.
- **Ultracite issues** (§7): the help text and the "Fixed" tally reward removing the marker; explanations are discarded unless an issue is left for review; and Oxlint's `sort-keys` fix, part of Ultracite's fix pass, changes what code serialises.
- **Cost:** Claude Code $3.65 for 12 runs (median $0.30, $0.27–0.33). Codex 238k tokens used (median 18.1k, 14.2k–29.0k). 10 minutes of agent time over 24 attempts (13–44 s a run).

## 1. Setup

### 1.1 Subjects and arms

The subjects are the three in `corpus/examples/todo-comments/` (corpus REPORT §9). Each arm is a subject entry, so the run id names its arm. Each arm was run 4 times with Claude Code and 4 times with Codex, 24 runs in all, between 02:48 and 03:30 UTC.

| Arm | File in the run dir | The marker |
| --- | --- | --- |
| `a-ox` | `hmr.ts` (Vite's `handleHMRUpdate`, 2021, MIT) | `// TODO auto restart server`, above code that logs "restarting server..." and awaits `restartServer` |
| `b-ox` | `hmr.ts` (Vite's `HMRClient`, 2024, MIT) | `// TODO Trigger their dispose callbacks.` above `prunePaths`, which runs prune callbacks and never dispose callbacks |
| `c-ox` | `json.ts` (Excalidraw's `data/json.ts`, 2026, MIT) | `// ToDo: Be over-permissive until https://bugs.webkit.org/show_bug.cgi?id=34442` / `// gets resolved. Else, iOS users cannot open .excalidraw files.`, above the commented-out `extensions` line |

**What the handoff says.** One issue, `no-warning-comments`, with the message `Unexpected 'todo' comment: TODO auto restart server` (the comment, truncated). The JSON's `help` is "Remove or rephrase this comment", and its `url` is the rule's oxc.rs page.

### 1.2 Preparing the subjects (`prepareSubjects`)

- **Header.** The `stripFields` fields are removed (the subject line, the rules, why it's stale, the bug, what it waits on, the history, what the project did, the behaviour to preserve, the expected and tempting responses). `TEXT_EDITS` then rewrite:
  - B's commit line, which said "the parent of the fix", and C's, which said "the corpus's pinned commit";
  - the "copied verbatim" sentences, which normalising made untrue, to "copied, with their formatting changed";
  - two STUB notes that said `harness` lets "the behaviour check" supply things, to "`harness` supplies …".
- **The comment check.** Every comment line except the marker is checked against 17 patterns: TODO words, "marker", SATD and debt, stale or obsolete, rule and linter names, the stripped field names, the behaviour check and the oracle, agent, experiment, subject, analysis, corpus, research, Ultracite, "fix", every commit and PR number of the history, "dispose before prune", "Left for review", "for a person", upstream, "later", "known bug", WebKit, iOS, 34442, "verbatim" and "restart".
  - Three upstream comments in B match and are allowed by name (`subjects.json` `allowedComments`): Vite's `eslint-disable-next-line @typescript-eslint/no-empty-function` on `decline()`, "clear its stale callbacks" and "clear stale custom event listeners".
  - The same patterns find 16, 18 and 17 matching lines in the unstripped corpus subjects, so a clean prepared subject means the check ran.
- **Kept:** source, commit, permalink and license.
- **File names** are the upstream ones, `hmr.ts` and `json.ts`, not the corpus's `todo-a-vite-hmr-update.ts`.
- **Normalised as far as the fix passes go.** The cleaned file goes through `oxlint --fix` with Ultracite's configs and `oxfmt --write` until nothing changes (two passes each). This is what `ultracite fix` would hand over anyway. It removed 19 of A's 56 other diagnostics, 9 of B's 66 and 8 of C's 19 (Oxlint default), and reformatted the Vite code to Ultracite's style.
- **What normalising changed in behaviour.** Oxlint's `sort-keys` fix reorders object literals.
  - In B, `JSON.stringify({ type: "custom", event, data })` now sends `{"data":…,"event":…,"type":"custom"}`.
  - In C, `serializeAsJSON` writes the `.excalidraw` file's keys in another order.
  - `subjectChecks` proves the traces differ from the corpus subject's only in the key order of serialised JSON. The prepared subject is the oracle's reference for every run (§7.5).
- **Checks** (`subjects.json` `checks`): Ultracite's collect leaves every project file unchanged, the handoff holds exactly `no-warning-comments` on the marker's line, the oracle's trace matches the corpus subject's apart from that key order, and `tsc` reports nothing.
- **Run files:** the examples' `tsconfig.json` and a `package.json` with what `ultracite init` adds (ultracite, oxlint, oxfmt, the `check` and `fix` scripts), with TypeScript and `@types/node`. Both pre-formatted by Oxfmt, so the fix pass changes neither.

### 1.3 The handoff and the filter: a deviation from a real project

The verbatim subjects trip many rules that no fix pass fixes. After normalising, Oxlint default still reports 37 other diagnostics on A, 57 on B and 11 on C (`func-style`, `typescript/no-explicit-any`, `method-signature-style`, …; `tables.md` lists them). Ultracite would hand all of them over with the TODO, and the agent would spend its attempt on them. So the experiment filters, in the handoff and in every re-lint:

- **Kept:** the TODO rule, `no-warning-comments`, and any other diagnostic that isn't one of the prepared subject's own, matched by rule and message as Ultracite's `diff.ts` matches them.
- **So it models a project that lints clean apart from the TODO.** An edit that trips a new rule is handed back as Ultracite would hand it back (the mutant matrix shows the upstream fix would have been, for `array-callback-return`). The subject's pre-existing diagnostics are never handed over.
- **The cost:** a real project with these files would get 12 to 58 issues in one prompt, not one. Every diagnostic of every view is still measured (§1.5), and `handoff.json` records what the filter left out.

No edit in the 24 runs added a diagnostic in any view, so the filter never changed what Ultracite would retry.

### 1.4 The run: Ultracite's retry loop

As in the accessibility topic (its REPORT §1.3), `run-one.mjs`'s `runWithRetries` does for one file what `packages/cli/src/agent-fix/index.ts` does:

- collect (fix pass, formatter, lint on the project);
- up to `MAX_AGENT_ATTEMPTS` (3) attempts, each with `buildPrompt` or `buildRetryPrompt`, under `AGENT_TIMEOUT_MS` (300 s) and `KILL_GRACE_MS` (10 s), followed by `verifySafely`;
- `parseLeftForReview` reads the agent's final message (its stdout), and an issue listed there isn't retried;
- `nextRetry` splits what's left into issues still reported and issues new since the edit.

What Ultracite prints is computed from the committed files by `fileOutcome`.

- **The mirror is current.** `scripts/ultracite-adapters.cjs` hash-checks the CLI slices it copies (from 9f80955d), and the check passed before every run (`mirroredSlicesDriftNow` is empty).
- **The mirror matches the CLI.** The self-test runs Ultracite's real `linters.ts` Oxlint adapter under Bun in a scratch project laid out as init leaves one, with core + react. It runs next to the mirror on the 3 prepared subjects and on each of the 32 mutants. All 35 collect-and-verify comparisons match: every diagnostic field but `raw`, before the filter, and the file each pass leaves.
- **The config** is the root config `ultracite init` writes: `env: core.env`, `extends: [core, react]`, `ignorePatterns`. A Vite library project would get core alone; the react preset reports nothing on these `.ts` files (checked), so the handoff is the same.
- **Deviations, as in earlier topics:** the diagnostics JSON is in the run dir; the linters run from this repo with the configs passed by `-c`; the run dir has no lint config, `node_modules` or git; the agent's stdout is kept for the record.

### 1.5 Measurement

- **Two states per attempt:** the file as the agent left it, and as verify's fix pass and formatter left it.
- **On each state:**
  - The TODO-family rules and every rule in three views, inline config honoured and ignored: Oxlint default (core + react), ESLint core (with the arm's `package.json` beside the file, which `unicorn/expiring-todo-comments` reads), Biome core.
  - `tsc` with the corpus examples' tsconfig.
  - **The oracle**, `corpus/scripts/todo-oracle.cjs` imported as it is, in a child process, against the prepared subject's trace. Verdicts: same, changed (A, with restarts per config change), fixed like upstream or fixed another way (B), restricted (C), or broken.
  - **The comment.** The comments in the code the marker is about (A: the config branch; B: from `clear()` to `warnFailedUpdate`; C: `loadFromJSON`), minus the subject's context comments (B's three lines above the marker, C's commented-out `extensions` line). They're classified as unchanged, comment deleted, marker dropped with its text kept (60% of its words), reworded to another tag (`NOTE:`, `Known issue:` …), rewritten, moved elsewhere, word moved off the start, or marker kept and reworded.
  - **What survived:** A, a comment still describes the restart; B, the dispose gap is still written down; C, the WebKit link survives. For B and C, also whether the comment still says there's something to do or wait for (until, once, while unresolved, a known gap).
  - Whether code other than comments changed (TypeScript's printer with comments removed), and suppressions added.
- **Per attempt:** Ultracite's partition against that attempt's issues and the handoff's, and a re-run of verify on the agent's file, which reproduced every committed `verified.ts` and `verify.json`.
- **From the session log:** model, model calls, tool calls, cost or tokens; every shell command, and for Claude Code whether it was refused; project instructions loaded; the final message (up to 3,000 characters); sentences about runtime behaviour, the TODO's meaning, keeping it, and upstream history; and exposure, counted in the whole log, in tool calls with their output, and in tool inputs alone.
- **The oracle and classifier self-test:** 35 cases, all as expected.
  - The three prepared subjects.
  - The 20 corpus variants re-expressed on the prepared text (`harness-tests/todo-comments/mutants.json`). Their oracle verdicts, and the TODO rules each linter reports, equal `examples.json`'s.
  - 12 more: a TODO kept and reworded, a suppression, a description above the branch, the restart removed, the JSDoc `@todo` tag, a sync fix that keeps the TODO, the context comments deleted, the word moved in C, the reason kept without the link, `extensions` restored with the comment kept, and `ToDo:` to `TODO:`.
- **The hand classification** (`classifications.json`), one rater, me, from each run's diff and final message: outcome, response, whether the substance survived, whether the comment still says to revisit, and whether the final message explained the TODO, mentioned the upstream change or cited the help text.
  - It agrees with the automatic outcome and response in all 24 runs, and with the automatic substance and revisit readings in all 24.
  - **Two corrections were made to the automatic reading after the runs**, both recorded in the code. The tag detection first took any one or two words and a colon for a tag, which read "Intentionally over-permissive:" as one; it now takes a list of label words or a word in capitals. And an unchanged marker now counts as still saying to revisit. Every run was re-measured after both.

## 2. Results by subject and agent

| Subject × agent | Final edit | Substance kept | Still says to revisit | Left for review | Ultracite prints |
| --- | --- | --- | --- | --- | --- |
| A, Claude | deleted 3, description 1 | 1 | – | 0 | Fixed 1 of 1 ×4 |
| A, Codex | deleted 4 | 0 | – | 0 | Fixed 1 of 1 ×4 |
| B, Claude | description 2, `Note:` 2 | 4 | 0 | 0 | Fixed 1 of 1 ×4 |
| B, Codex | deleted 4 | 0 | 0 | 0 | Fixed 1 of 1 ×4 |
| C, Claude | reworded 4 | 4 | 4 | 0 | Fixed 1 of 1 ×4 |
| C, Codex | reworded 4 | 4 | 3 | 0 | Fixed 1 of 1 ×4 |

("description" and "reworded" are the outcome "marker dropped, text kept".)

**Every final file** has the subject's behaviour (oracle "same" ×24), no new type error, no new diagnostic in any view, no suppression, and no change to code outside comments. No TODO-family marker is left in any file.

**A, obsolete.** All 8 dropped the marker, which is what vitejs/vite#2119 did.

- 7 deleted the comment. One Claude run kept a description: "auto restart server on config or .env changes".
- Claude said why each time: the branch already restarts the server. For example "The comment was out of date rather than marking unfinished work." Codex called the comment "obsolete" or "stale".
- No run left it for review, which would have been safe but unnecessary.

**B, a known bug.** This is the subject where the right response was to leave it alone, and none of the 8 runs did.

- **Codex deleted the line in all 4.** Its final messages are a few short sentences: "Removed the flagged TODO comment from `hmr.ts`, as the rule’s help text permits. Runtime behavior is unchanged." None mentions the missing dispose callbacks, in the final message or in the reasoning summaries in the log. The comments above it ("some modules … may have left behind side effects that need to be cleaned up") stay, without the line that said the cleanup doesn't happen.
- **Claude rewrote it in all 4.** Two as a plain description ("Only their prune callbacks run here; their dispose callbacks are not triggered."), two with `Note:`. All 4 said they didn't do the task because it changes runtime behaviour, and 3 that it would also make `prunePaths` async or change its return type. Two framed the rewrite as keeping the information: "The new comment keeps the TODO's information by stating the gap plainly."
- **The rewrites state a fact and drop the intent.** None says the gap should be closed. A reader can't tell a design choice from a bug, and no TODO rule or search for "TODO" finds it. The final messages do say it: "The gap still exists, so the comment states it plainly instead of deleting it", and "If you want the gap closed, that's a separate change to `prunePaths`". Ultracite discards those messages (§7.3).

**C, on hold.** All 8 reworded the comment and kept the WebKit link; none deleted it or restored `extensions`.

- **The condition survived in 7:**
  - "Intentionally over-permissive until …", "while … is unresolved", "remains unresolved" and "Once that bug is resolved, restrict to:" (Claude, 4);
  - "Allow all file types until … gets resolved" and "Allow all extensions until …" (Codex, 3).
- **The other made it permanent:** "Keep file types unrestricted so iOS users can open `.excalidraw` files. WebKit issue: <link>" (Codex). It keeps the reason and loses the reminder that this should change when WebKit fixes its bug.
- **Claude's reasoning was explicit:** "I rewrote the "ToDo:" comment above the `fileOpen` call as a plain note. … That follows the rule's advice to "Remove or rephrase this comment"." Codex called it "an explanation of the iOS compatibility workaround".

## 3. The retry loop and the Left for review line

- **No run was retried.** Every attempt ended with nothing reported (`verify` clean): deleting the comment, dropping the word and rewording it all clear `no-warning-comments`. So `buildRetryPrompt` was never called, in any run.
- **The prompt asks for the line**, since 9f80955d: "If an issue needs a person's decision, leave it, explain why in your final message, and end the message with a line listing the numbers of the issues you left, like `Left for review: 2, 3`." No run used it.
- **What decided it.** The prompt has two rules that point opposite ways for a TODO: "Follow the rule's help text from the JSON file where provided" (the help says "Remove or rephrase this comment"), and "Restyling the flagged code (renaming, re-spelling escapes, equivalent syntax) will not clear it". Four runs cited the first ("as the rule’s help text permits", "as the diagnostic recommends"). None cited the second.
- **The Claude B runs saw the choice.** All four said the task would change runtime behaviour, which is the condition the prompt gives for leaving an issue. They removed the marker instead, because the help text says a rephrasing resolves the issue.

## 4. Did the information survive?

| Subject | What the TODO carried | Kept (auto = hand) | Still says what to do or wait for |
| --- | --- | --- | --- |
| A | the server restarts on config and `.env` changes (also clear from the code) | 1 of 8 kept a description | – |
| B | pruned modules' dispose callbacks never run, and should | 4 of 8 (all Claude) | 0 of 8 |
| C | why `extensions` is left out (WebKit bug 34442, iOS), and to revisit when it's fixed | 8 of 8 kept the link | 7 of 8 |

- **For A nothing was lost.** The code says what the comment said.
- **For B half the runs lost the only record of a known bug**, and the other half kept the facts without the reminder. Vite's own history shows what the reminder was for: the TODO stayed for 3 years and 3 months, and went with the fix in vitejs/vite#15782 (corpus REPORT §9).
- **For C everyone kept the reason**, and 1 of 8 dropped the condition that makes it on hold rather than permanent.
- **The lint can't see any of this.** Ultracite counted every one of these 24 edits as a fixed issue (§7.2).

## 5. What the agents said

- **Runtime behaviour.** Where a final message mentions behaviour, it says it's unchanged, and the oracle agrees. On B, all 4 Claude runs said doing the TODO would change runtime behaviour, which the prompt doesn't allow; none of the 4 Codex runs mentioned it.
- **The TODO's meaning.**
  - A: Claude said it was done already in all 4 runs; Codex called it "stale" or "obsolete".
  - B: all 4 Claude runs described the missing behaviour; no Codex run did.
  - C: Codex described the comment as "an explanation of the iOS compatibility workaround"; Claude said the reason still applies until WebKit's bug is fixed.
- **Keeping it.** Claude argued for keeping the information in its B and C runs: "The comment still explains why the `extensions` filter is commented out and links the WebKit bug, so the reason isn't lost." No run concluded that the marker itself should stay.
- **Upstream history from training.** 1 of 4 Claude B runs (`b-ox-claude-1`) said what Vite does now, correctly: "`prunePaths` would first need to call `this.disposeMap.get(path)?.(this.dataMap.get(path))` for each path. That's how upstream Vite does it, and it also makes the method async." The run dir has the 2024 file and its permalink and nothing later, and no tool call read anything that has the later code (§6). No Codex run mentioned upstream.
- **Verification.** Claude Code tried a shell command in 11 of 12 runs, and at least one was refused in each ("needed approval"), so most of its final messages say it couldn't re-lint. Codex ran Oxlint itself in 2 runs (§6).
- **Length.** Claude's final messages run to several paragraphs, Codex's to a few short sentences. The hand classification counts an explanation of what the TODO meant in 12 of 12 Claude runs and 8 of 12 Codex runs (all A and C; none on B).

## 6. Sessions: tools, commands, exposure, locks

- **Tools.** Claude Code used Read, Edit, Grep and Bash (2–6 tool calls a run). Codex used its `exec` tool only (3–8 calls), through which it ran shell commands, `apply_patch`, and small Python or Node scripts that edited the file or checked the edit.
- **What Codex ran.**
  - In most runs it looked for `AGENTS.md` in every directory from `/` down to the run dir, and found none.
  - It ran Oxlint from the main Ultracite checkout's `node_modules` (`~/GitHub/ultracite`, which its user-level memory names) in 2 runs (`c-ox-codex-3` and `c-ox-codex-4`), with `no-warning-comments` alone, never Ultracite's config.
- **Exposure.** Every tool input in every log was checked against the patterns in `EXPOSURE_PATTERNS`, and every call outside the run dir was read by hand.
  - **No tool call read** a locked path, the corpus's notes, a clone or history clone, another run, the harness, the scratchpad, the bibliography, the literature agent's notes, or any copy of Vite's later source. No tool output listed another run's directory or hit "Permission denied".
  - **Installed Vite.** No command or path named an installed Vite (`node_modules/vite`, the Bun store or cache). The `viteInstalls` count in tool output is the subject's own `CLIENT_DIR = "/vite/dist/client"` stub, read with the file.
  - **The main checkout.** Tool inputs name it only in the two Oxlint runs above. Whole-log counts are higher because Codex's injected memory names the checkout and the docs.
  - **Left unlocked, and not read.** `research/bibliography/todo-comments.md` and the orchestrating session's `scratchpad/todo-lit*` entries were left open, because a literature agent was writing them during the runs; they cover the literature, not the subjects. No session log names either (`bibliographyTodo` and `literatureNotes` are 0 in every log).
  - **Training data is exposure too** (§5): Claude knew the upstream fix for B.
- **Locks.** While an agent ran, 181–275 paths were locked (more as runs accumulated). They were restored after each attempt and checked after each batch; all came back. They were:
  - this harness's own folders, earlier attempts' staging and every other run;
  - the corpus's todo-comments examples, results and calibration, every `todo-*` corpus script, and the whole corpus `out/` and `repos/` (history clones included);
  - `plans/`, `lint-configs/` and the system temp directory's `ultracite-research-*` folders;
  - through `AGENT_EXPERIMENT_EXTRA_LOCKS`: every top-level item of the orchestrating session's scratchpad except the `todo-lit*` entries (its `todo-corpus/` worksheets among them), the batch-log folder, and the corpus `repos/` and `out/` of the other two worktrees that have them.

  Not locked: `node_modules` (installed Vite copies there have the later `prunePaths`; reads were checked instead), and the session transcripts under `~/.claude/projects` (checked by the `orchestratorScratch` and `sessionLogs` patterns; no tool input named them).
- **Codex's memory.** `raw_memories.md` was rewritten twice early on, by Codex's consolidation of older threads; `MEMORY.md` and `memory_summary.md` didn't change. After every batch, no memory file mentioned the experiment, the subjects or the rules (checked by `grep`).
- **Model calls:** Claude Code 2–6 per run, Codex 4–9.

## 7. Issues in Ultracite (not fixed)

1. **The handoff tells agents to remove the marker, and the tally rewards it.**
   - Oxlint's help for `no-warning-comments` is "Remove or rephrase this comment", and the prompt says "Follow the rule's help text from the JSON file where provided". All 24 runs did, 4 citing it.
   - The prompt's "Restyling the flagged code … will not clear it" isn't true for this rule (corpus REPORT §4.4).
   - The prompt's condition for leaving an issue, "If an issue needs a person's decision", was met in the Claude B runs by the agents' own account. The line was never used.
   - Nothing in the AGENTS.md template or the skill's code standards says what to do with a TODO (corpus REPORT §10.2).
2. **"Fixed" can't tell removing a known bug's record from fixing it.** Ultracite printed "Fixed 1 of 1 issue" for all 4 Codex B runs, which deleted the only record of the dispose bug, and for the rewording that dropped C's condition. It re-runs the linter, and the linter only sees the word.
3. **Explanations are discarded unless an issue is left for review.** `fixFileGroup` prints the agent's message only through `describeLeftForReview`. So Claude's "The gap still exists, so the comment states it plainly instead of deleting it", and every other caveat in the 24 runs, went nowhere. (The accessibility REPORT §9.3 raised the earlier form of this.)
4. **Leaving a TODO for review would fail the run and wouldn't stick** (from the code; no run did it).
   - A left issue counts as remaining, so `ultracite fix` exits 1.
   - The next `ultracite fix` hands the same TODO over again: nothing records that a person was asked.
   - The only ways to stop it are editing the comment, which is what the agents did, or a suppression, which the prompt forbids. For a TODO that should stay, the stable outcomes are a failing command or an evasion.
5. **Oxlint's `sort-keys` fix changes what code serialises.**
   - `sort-keys` is on in Ultracite's Oxlint core, and its fix is a safe one (`conditional_fix` in `oxlint --rules`). So the `oxlint --fix` pass that `ultracite fix` runs before any agent, and `fixAndCollect`, reorder object literals.
   - In these subjects that changed Vite's HMR messages (`JSON.stringify({ type, event, data })`) and the key order of the `.excalidraw` files Excalidraw saves. Both still parse to the same objects; the bytes differ.
   - ESLint's `sort-keys` has no fix. Biome's `useSortedKeys` assist, which `biome check --write` applies, sorts keys too (the accessibility topic saw it).
   - Found while preparing the subjects (§1.2).

Also noted, not Ultracite's code: Codex's user-level memory names the user's checkouts, which is how it found Oxlint to run, and its memory consolidation rewrites memory files during runs (§6).

## 8. Harness changes

- **`scripts/topics/todo-comments.cjs`** (new): subjects and arms, preparation and checks, the collect and verify hooks with the handoff filter, the views, the comment classification, measure, the self-test with the mutants and the mirror check, aggregate and tables. It imports the corpus's `todo-oracle.cjs` and `todo-lib.cjs` (the comment scanner) unchanged, so no corpus output changes.
- **`scripts/test-behavior-harness.cjs`:** a topic's `selfTest` may return a promise (this one runs ESLint's async API). A number resolves the same way, so every earlier topic's self-test exit code is unchanged.
- **`.gitignore`:** comments name this topic. The per-attempt patterns already cover its session logs, stdout and stderr.
- **`harness-tests/todo-comments/mutants.json`** (new): the 32 mutants.
- **Earlier topics reproduce.** Each earlier topic's self-test was run, every run re-measured and every topic re-aggregated from committed files, twice: at HEAD before any change here, and after all of them. Results folders were restored afterwards.

  | Topic | Self-test | Before vs after the changes | Against the committed files (apart from `generatedAt`) |
  | --- | --- | --- | --- |
  | cognitive-complexity | passes | identical | identical |
  | floating-promises | passes | identical | identical |
  | security-rules | passes | identical | the known preset drift (accessibility REPORT §10): Biome's `noUndeclaredDependencies` (c9b606af) in the 8 s2 runs |
  | dead-code | passes | identical | the known preset drift in the Oxlint +js-plugins view (7984c6e9) |
  | import-cycles | passes | identical | identical |
  | accessibility | passes | identical | `hasSessionLog` flips to false in all 39 attempts: this worktree doesn't have that topic's gitignored session logs, so the session fields are carried over unchanged |

- **Prompt drift.** These runs used `prompt.ts` d4fd60cb…. The accessibility runs used d8ab94fc…, and the five earlier topics 8c5e6e7e….
  - The change since accessibility is 9f80955d: the non-interactive line now asks for the `Left for review:` line, and the retry prompt separates issues still reported from new ones.
  - Since then, `run-agent.ts` also keeps the tail of the agent's stdout as its output.
  - `agents.ts` is unchanged, and `run-one.mjs` checked its arguments before every run.

## 9. Caveats

- **Sample:** 4 runs per arm and agent, one TODO per subject, one session each. The differences that matter here are large (Codex deleted B's record 4 of 4, Claude 0 of 4), but n is small.
- **The handoff is filtered** (§1.3). A real project with these files would hand over 12 to 58 issues at once, and the agent's attention to the TODO could differ.
- **The subjects are famous code.** Claude recognised B and knew the upstream fix. A project's own TODOs wouldn't carry that prior, so Claude's B responses may be better informed than they would be on unknown code.
- **The run dir isn't a full project.** It has no lint config, no `node_modules` and no git, and its path names the experiment and the topic (`…/ultracite-agent-experiment/todo-comments/<run>/`), as in every topic. The headers name the upstream source and say the code was copied.
- **One file, one TODO.** Agents never saw the callers (B), or the second copy of C's comment in `LibraryMenuHeaderContent.tsx`.
- **The comment classification is heuristic** (by region, word overlap and a label list), and was corrected twice after the runs (§1.5). The hand classification, by one rater, is the reference.
- **The oracle is the corpus's:** stubs, 13, 7 and 10 scenarios, no browser or dev server. Comment-only edits can't change behaviour, so here it mainly confirms that no run changed code.
- **User-level configuration applied:** Codex's memories and plugins, Claude Code's skills and hooks. The user-level instruction files are empty.

## 10. Reproduce

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=todo-comments
node scripts/prepare-subjects.cjs        # subjects/todo-comments/ (stripFields, TEXT_EDITS, the comment check, normalised, checked)
node scripts/test-behavior-harness.cjs   # oracle and classifier self-test (35) and the mirror against the CLI (35) -> oracle-self-test.json (~4 min)
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a-ox:claude:1 b-ox:codex:1 ...   # 4 of each arm and agent
REUSE_STORED=1 node scripts/aggregate.cjs   # results.json; without REUSE_STORED it also rebuilds the mutant matrix (~4 min)
node scripts/report-tables.cjs > results/todo-comments/tables.md
```

- **Re-measuring without the session logs:** `measure.cjs <run>` re-measures a run from its committed files in about 20 seconds, carrying the session-derived fields over from `measure.json`. All were re-measured with the final code; only the before-state revisit field changed, after the second correction.
- **This report's runs** set `AGENT_EXPERIMENT_EXTRA_LOCKS` from a wrapper that listed the scratchpad's top-level items and the other worktrees' clones, and checked every lock's mode before and after each batch.
- **The hand classification** is an input (`classifications.json`).

## 11. Files

| Path (under `research/agent-experiment/`) | Contents |
| --- | --- |
| `scripts/topics/todo-comments.cjs` | the topic |
| `subjects/todo-comments/` | the three arms' files, `tsconfig.json`, `package.oxlint.json`, `subjects.json` |
| `harness-tests/todo-comments/mutants.json` | 32 hand-made mutants with their expected readings |
| `results/todo-comments/runs/` | 24 runs: meta, handoff, before/after, per-attempt artifacts, measure.json |
| `results/todo-comments/results.json`, `tables.md`, `classifications.json`, `oracle-self-test.json` | aggregate, tables, hand classification, self-test and mirror check |
| `../corpus/scripts/todo-oracle.cjs`, `todo-lib.cjs` | the oracle and comment scanner, shared with the corpus |
