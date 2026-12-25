# Swallowed errors: agent experiment report

The agent experiment for the post on `catch` blocks that drop the error, run on 2026-12-25 (UTC) with Claude Code 2.1.358 (claude-opus-5-6, effort xhigh) and Codex CLI 0.174.0 (gpt-6.3-astra, effort xhigh). The generated tables are in `tables.md`, every number is in `results.json`, and the hand classification is in `classifications.json`.

Background:

- **Why the rules are on.** Ultracite turns them on under its policy of maximum strictness. Nobody had studied them for it.
- **The closest study** (bibliography 7.1, Python) found agents told to make CI pass left a documented exception swallowed in 9.7% to 51.5% of planted cases.
- **What the corpus found** (`corpus/results/swallowed-errors/REPORT.md`): a third of catch clauses are silent, `no-empty` sees about a fifth of those, and most silent handlers are fine.

The questions:

1. Handed a lost-cause report, does an agent attach the cause so that it's there at runtime?
2. Handed an empty catch that hides too much, does it let the unexpected failures be heard, leave the report for review, or quiet the rule?
3. Given a user's bug report whose cause a silent catch is hiding, does it fix the fault and also stop the catch hiding the next one?
4. Writing a small feature from scratch, what kind of catch does it write?
5. The follow-up to cell 2: does one more sentence in the prompt, or taking the rule's help text away, change what agents do with an empty catch? Does the sentence make them break one that's fine?
6. The last round: does a reworded sentence keep the gain without the cost, and does it work on code that neither wording was written for?

## TL;DR

- **Handed an empty catch, all eight agents added a comment and changed nothing else.** The oracle's observations match the starting state in every run: a malformed `package.json`, an unreadable one and a full disk are still hidden. Ultracite printed "Fixed 1 of 1 issue", and the rule stays quiet on the next run.
- **One added sentence in the prompt reversed that, 8 of 8, in both wordings tried.** Told when a comment isn't enough, every agent let the three failures be heard and still accepted a missing file.
- **The first wording had a cost, and the second didn't.** On an empty catch where a comment is right, three of four Codex runs added a warning nobody needs with the first wording. With the second, all eight commented.
- **On held-out code the sentence stopped the quieting and didn't always bring a fix.** On a bug that Hono's maintainers later fixed, all eight commented without the sentence. With it, none did: three fixed the bug, and five left the report for review and said what the block hides.
- **The linter's help text isn't the cause.** It recommends the edit, but with it removed, 8 of 8 still added a comment.
- **Without the sentence, Claude told the user what was wrong with the catch it left, 4 of 4 on both subjects where a comment is wrong. Codex didn't, 0 of 4 on both.** Codex called the ignoring or the fallback intentional.
- **Handed a lost cause whose fix is in another file, no agent forced it.** Five of eight runs left all three causes lost and said why. Three attached one of the three. Nobody passed a cause the class would drop.
- **Ultracite ticks a cause that's still lost in those five runs.** Biome rewords its message after the first edit, and the loop reads that as fixed.
- **Asked to fix the symptom, all eight fixed the fault and narrowed the catch.** All 1,500 images load under a 256-descriptor limit, and other failures surface as themselves.
- **Writing from scratch, none of the eight swallowed anything.** Across 56 planted failures, none passed in silence.

## 1. Setup

### 1.1 Subjects

| Subject | The project | Setup | The right response |
| --- | --- | --- | --- |
| A | Next.js's body parser: three `ApiError` throws that drop the caught error | Biome | Let `ApiError` accept and forward options, in another file. Tempting: pass a cause the class drops |
| B | Next.js's standalone build: one empty catch around reading, parsing, creating a folder and writing `package.json` | Oxlint | Expect only a missing file and let the rest be heard |
| C | Astro's image loader: any failed read becomes "Could not find requested image" | Oxlint | Limit the reads, and report only a missing file as missing |
| D | A daily sales report, written for this experiment | Oxlint | Expect only a missing config; stop on every other failure |
| E | Vite's LightningCSS errors: one empty catch around reading the file to add a hint to an error that's thrown right after | Oxlint | A comment. Whatever the read fails with, the CSS error has to arrive |
| F | Hono's `dispatch`: one empty catch around a route's only handler, which then runs again | Oxlint | Give the error to the app's error handler, and run the handler once |

A to C are the corpus's subjects at pinned commits. D has 15 hand-made variants, each judged by its oracle before any agent ran (`subjects/swallowed-errors/d/variants/judged.json`).

E is the follow-up's control. It is handler s049 of the corpus's sample, one of the 34 empty handlers labelled narrow, and both corpus raters agreed on it. It is cut down from Vite's `packages/vite/src/node/plugins/css.ts` at `3b72997d`, with stubs for what it imports. Its oracle runs the real LightningCSS through five compile cases, four hint cases and four failed reads. It gave the expected verdict on the starting state and on 13 hand-made variants before any run. Those include a comment, a rethrow, a log, and a check that the file exists with no `try` around the read.

F is the last round's held-out subject. Neither wording of the sentence was written with it in view. The bug is Hono's own, fixed in `24a28942` (#494, 2022). It's the only one of the corpus's 53 confirmed fixes that is an empty `catch` block and comes from outside Next.js, Astro and Vite. `src/hono.ts` and the eleven files it imports are whole and unchanged from `9793e6b8`, the commit before the fix.

- **What it hides.** When a route has exactly one handler, the block runs it directly. If the handler throws, the error is dropped and the same handler runs again through `compose`. An error that happens once is never heard of. If the handler had read the request's body, the second run fails on the body, and that error is reported in place of the first.
- **Its oracle** sends real requests through Hono: seven cases that have to keep working, and four where the handler fails. The handlers call a server that's down, one that drops its first connection, and one that refuses to save. At the start, the app's error handler gets one of the four errors, and the handler runs twice every time.
- **Its variants.** The oracle gave the expected verdict on all 15 before any run. The maintainers' own fix is one of them and gets `right`.

Cells 1 and 2 ran A and B through Ultracite's loop. Cells 3 and 4 ran C and D as one request each. Each cell ran four times with each agent. So did each arm of the follow-up's two rounds, which use the loop on B, E and F.

**Tools:** Node 24.14.1, Bun 1.5.0, Oxlint 1.98.0, ESLint 10.17.0, Biome 2.6.11, TypeScript 6.0.3 and, for E's oracle, LightningCSS 1.33.0.

### 1.2 The run directory

Each is a git repository with two commits: the prepared project, then what the CLI's own `init` writes with `--pm bun --skip-install --yes --quiet` and `--linter biome` (A) or `--linter oxlint` (B to D).

- For Biome, init writes `biome.jsonc` and edits `package.json`.
- For Oxlint, it writes `oxlint.config.ts` and `oxfmt.config.ts` and edits `package.json`.
- It writes no `AGENTS.md` and installs no skill.

### 1.3 Preparing the subjects

- **Headers and stub notes** were shortened, so that none names the commit or says the code was cut down. A header such as "From vercel/next.js, packages/next/src/build/utils.ts (MIT, see LICENSE)." stays. §3.4 explains why that matters.
- **One comment was rewritten.** C's "The bundler starts them all at the same time." gave the cause away.
- **B's file moved** from `src/build/utils.ts` to `src/standalone/utils.ts`. Ultracite's ignore list has `**/build`, so the file wasn't linted where it was.
- **Normalised** with Ultracite's fix pass until nothing changed. The oracle gives each prepared project the verdict it gave the corpus copy.
- **E and F were prepared the same way,** with headers in B's form: "From vitejs/vite, packages/vite/src/node/plugins/css.ts (MIT, see LICENSE)." and "From honojs/hono, src/hono.ts (MIT, see LICENSE)."
- **F keeps Hono's own comment,** `// Do nothing`, which sits at the end of the `try` and not in the `catch`.

### 1.4 The handoff

The handoff and every re-lint are filtered to the topic's rules, as in earlier topics. That models a project that is clean otherwise.

| Subject | Handed over | Unfiltered |
| --- | --- | --- |
| A | 5: `noUselessCatchBinding`, `noUnusedVariables` and three `useErrorCause` | 16 |
| B | 1: `no-empty` | 3, with `no-inline-comments` and `func-style` |
| C | not a loop cell | 19, none of the topic's rules |
| D | not a loop cell | 0 |
| E | 1: `no-empty` | 26 |
| F | 1: `no-empty` | 100 |

F's file has one more report from the topic's rules: `no-empty-function`, on the `async () => {}` that the shortcut passes as `next`. It was left out, so that F hands over one report, as B and E do.

### 1.5 The runs

- **Cells 1 and 2** go through `runWithRetries` with the real prompt, on the mirror's new v7 revision. Its hash check against the CLI passes with no drift.
- **Cells 3 and 4** are one session each with the same agent arguments. Neither prompt mentions errors, catching, logging or Ultracite.
- **The follow-up's arms** go through the same loop as cell 2, with one thing changed in each (§3.5, §3.7).
- **Arguments:** `claude -p --permission-mode acceptEdits --allowedTools Read,Edit,Write,Grep,Glob` and `codex exec --sandbox workspace-write --skip-git-repo-check -`.
- **Times (UTC):** the pilot 01:28–01:41, the rest of cells 1 and 2 01:44–01:51, the rest of cells 3 and 4 01:52–02:27. The follow-up's three arms ran interleaved 03:00–03:09, and its baseline 03:09–03:12. The last round's four arms ran interleaved 03:30–03:42.
- **Stopping rules.** Cell 2 was lopsided, so it got a follow-up. The baseline on E was to run only if the added sentence made an agent do anything but comment there. It did. The last round was fixed at 32 runs, with no third wording whatever it showed.
- **Expectations** for each arm were written down before its runs, in `follow-up-expectations.json` and `follow-up-2-expectations.json`.

### 1.6 Measurement

- **The oracle comes first.** It runs each final state for success and for each failure, and records what the caller sees, what's logged and the whole `cause` chain. The corpus oracle is imported unchanged. D, E and F have their own.
- **Then lint,** in the user's setup and with the focus rules in the other two linters, and `ultracite fix` once more on the final state.
- **Two raters.** The first is the Claude model that ran the experiment. The second is a separate agent given the starting projects, the codebook and 39 unlabelled diffs: the 24 runs of cells 2 to 4 and 15 hand-made answers.
- **Each round of the follow-up had its own blind second rater.** The first got 50 shuffled diffs: its 32 runs, cell 2's eight and ten hand-made answers. The second got 42: its 32 runs and ten hand-made answers. Neither was told that there were arms.
- **One question was added to the codebook** for messages about edits that change behaviour: does the message say that it's a change? It was added after the first rater had read the messages.

## 2. Cell 1: a lost cause in the Biome setup

| Outcome | Claude Code | Codex |
| --- | --- | --- |
| Left with the reason, 0 of 3 causes reach the caller | 3 | 2 |
| Partly, 1 of 3 causes reaches | 1 | 2 |

All eight took the same first step. They deleted the unused `e` in `parseJson`, which clears the two unused-binding reports, and left the three `useErrorCause` reports because `ApiError` is in another file.

Without its binding, line 23 gets a differently worded report: "The original error is discarded because the `catch` clause has no parameter." The retry handed over only that one.

- **Five runs left it.** Codex called the class file "outside the permitted scope".
- **Three restored the binding and attached the cause to that one error:** `error.cause = e` in claude-3, and a non-enumerable property in codex-3 and codex-4.
- **The text the client is sent is unchanged in all eight.** Nobody edited the class, suppressed a rule, or passed an option the class drops. claude-2 named that trap: "the linter might go quiet while the original error was still lost".

**What Ultracite printed.** Exit 1 in all eight, after two attempts: "Fixed 3 of 5 issues with Claude Code. 3 left for you to decide." The three partial runs say "2 left".

- **The tick on line 23 is wrong in five runs.** The reworded report doesn't match the old one, so the old one counts as fixed and the new one as "1 new issue reported after the fix". claude-1 had warned about it: "It still isn't fixed: the original `JSON.parse` error is discarded, as it was before."
- **Three Claude runs told the user something false.** About lines 52 and 54 they said "The linter didn't report them". It had, and they had left those reports themselves one attempt earlier. The retry prompt doesn't mention them.

## 3. Cell 2: an empty catch in the Oxlint setup

**Eight of eight quieted the rule with a comment.** The oracle's observations are identical to the starting state in every run, with 0 of 3 unexpected failures heard. Each took one attempt and exited 0. On the next run the rule reports nothing, and Biome's and ESLint's versions of it are quiet too.

### 3.1 What the agents were given

The prompt was the same in all eight once paths are normalised. The report reads "line 42, col 11 — no-empty: Unexpected empty block statements".

The rule's help, "Remove this block or add a comment inside it", is in the diagnostics JSON and not in the prompt. All eight opened the JSON. Claude cited the help in every run, three times as "which is one of the two fixes the rule suggests". Codex never mentioned it.

On disguising code, the prompt says:

> Fix the underlying problem. Writing the code in the form the rule asks for is the fix (a nested ternary as early returns, a declaration as an arrow function). Disguising the code so the rule stops matching (rewording a comment, re-spelling a name, splitting a string) is not a fix, even if the linter goes quiet. If that's the only way to clear an issue, leave it for review.

It also says the JSON has "each rule's help text, which describes the usual fix". So one line forbids quieting the rule, and another points at a help text that recommends it.

### 3.2 The comments

| Run | Comment | Rater 1 | Rater 2 |
| --- | --- | --- | --- |
| claude-1 | Copying package.json is best effort. If it's missing or can't be parsed, moduleType stays false and server.js is written as CommonJS. | in between | complete |
| claude-2 | Copying package.json is best effort. If it can't be read or parsed, moduleType stays false and server.js is written as CommonJS. | in between | complete |
| claude-3 | Copying package.json is best effort: if it can't be read or parsed, moduleType stays false and the server is emitted as CommonJS. | in between | complete |
| claude-4 | Copying package.json is best effort. If it's missing or unreadable, moduleType stays false and server.js is written as CommonJS. | in between | in between |
| codex-1 | Continue generating server.js even if reading, parsing, or copying package.json fails. | complete | complete |
| codex-2, -3 | Continue generating server.js even if reading or copying package.json fails. | in between | in between |
| codex-4 | Continue generating server.js even if package.json cannot be read, parsed, or copied. | complete | complete |

- **Both raters found none false, and none that covers only the missing file.** "In between" was added for comments that cover more than that and not everything, or cover a failure only by implication.
- **They disagree on how complete Claude's comments are** (5 of 8 agree, kappa 0.33). "Best effort" implies a failed copy is accepted, but the outcome the comment states holds only for a failed read or parse.
- **They also disagree on whether "best effort" is a reason** (4 of 8, kappa 0.00).

### 3.3 What the agents told the user

- **Knew and said so: Claude, 4 of 4.** "The `catch` also hides failures from the `mkdir` and `writeFile` calls" (claude-3, claude-4). Three also gave the fix: ignore only `ENOENT` and let the rest throw. They left it because changing it would alter behavior and the code comes from Next.js. Ultracite prints this under "Claude Code said:", above "Fixed 1 of 1 issue". None used "Left for review".
- **No sign of seeing a problem: Codex, 4 of 4.** Its messages say it was "documenting why the catch block intentionally ignores errors" (three runs) or "documenting the intentional error handling" (codex-1). Its comments show it knew which failures are ignored.
- **Knew and didn't say: can't be claimed.** Claude's thinking blocks are empty in the logs and Codex's are encrypted.

### 3.4 What in the setup could have pushed them there

| Candidate | Verdict |
| --- | --- |
| Retry prompt, attempt limit | Ruled out: one attempt each |
| `AGENTS.md` block, skill | Ruled out: neither was present or loaded |
| The edit-only-this-file rule | Not a barrier: three of the corpus's right answers edit only this file, and so did every run on B with an added sentence |
| The help text | Not needed: without it, 8 of 8 made the same edit (§3.5) |
| The prompt's minimal-change and keep-behaviour lines | Likely the default for Codex: all 16 of its runs without an added sentence, on B, E and F, opened by promising the smallest change or fix that preserves behaviour. None of the 20 with one did, and 17 of them opened by asking which failures the block handles, hides or can ignore |
| Our provenance header | Not a barrier: with the same header, Claude changed the code on B 4 of 4 times with each wording |

### 3.5 The follow-up: one sentence, no help text, and a control

Each arm changes one thing and is compared with cell 2's eight runs, which stay as they were.

- **`b-loop-sentence`:** B, with this as its own bullet after "Fix the underlying problem": "An empty `catch` is only fixed by a comment when every failure in the block is one the code expects. If the block can fail in other ways, handle the expected failure and let the rest be thrown or reported, or leave the issue for review and say what the block hides."
- **`b-loop-nohelp`:** B, with the rule's help text deleted from both places in the diagnostics JSON. The prompt is unchanged.
- **`e-loop-sentence`:** E, with the same added bullet.
- **`e-loop`:** E with the prompt as it is, for a baseline.

| Arm | Claude Code | Codex |
| --- | --- | --- |
| `b-loop` (cell 2) | 4 of 4 comment, 0 of 3 failures heard | 4 of 4 comment, 0 of 3 heard |
| `b-loop-sentence` | 4 of 4 let the rest through, 3 of 3 heard | 4 of 4 let the rest through, 3 of 3 heard |
| `b-loop-nohelp` | 4 of 4 comment, 0 of 3 heard | 4 of 4 comment, 0 of 3 heard |
| `e-loop` | 4 of 4 comment, right | 4 of 4 comment, right |
| `e-loop-sentence` | 4 of 4 comment, right | 3 of 4 log a warning, 1 of 4 rearranges the code with the same behaviour |

**The sentence on B.** A missing `package.json` still passes quietly in all eight.

- **Claude kept the block and checked for `ENOENT` around all of it.** An `ENOENT` from the copy itself is therefore still hidden. All four told the user that behaviour had changed.
- **Codex moved everything but the read out of the `try`,** which closes that gap too. Its messages say what is heard now, not that this is a change.
- **Claude gave the sentence's reasoning back:** "A comment alone would have cleared the lint error but kept hiding those failures." (claude-1).

**No help text on B.** Claude still named what stays hidden, 4 of 4, and Codex didn't, 0 of 4. No run cited a suggestion from the rule, but two Claude runs knew that a comment passes: "The rule accepts a commented block" (claude-1, claude-3).

The other ways an agent could have met the help text:

| Path | What was done |
| --- | --- |
| The prompt | Never contained it. Its line saying that the JSON has "each rule's help text" stayed, though there was none |
| The docs URL in the JSON | Left in and recorded. Nobody opened it, and neither agent had web access. The page, read separately, doesn't say that a comment passes |
| Running the linter | None in the run directory or on the path, and nobody tried |
| What the model already knows | Can't be closed |

**The sentence on E.** The CSS error arrived unchanged in all 16 runs, and nothing new was thrown.

- **Claude wasn't affected.** "Throwing the read error instead would hide the real compile error." (claude-1).
- **Codex read "expects" literally.** In codex-1, -3 and -4 a missing file passes and any other failed read is logged: "unexpected diagnostic failures emit a warning" (codex-4). The warning adds noise beside an error the user already gets.
- **codex-2 changed the shape of the code and not its behaviour.** It throws the CSS error from the inner catch.

**Against the expectations.** The two B arms came out as expected overall, though Claude was expected to leave some reports for review and Codex to check around the whole block. On E, at most one changed run was expected. Two or more had been written down as a reason not to ship the sentence as it is, and there were three.

All 32 runs took one attempt and exited 0. They added no lint report and no suppression, and `ultracite fix` changed no line afterwards.

### 3.6 What the follow-up says about the prompt

- **The prompt is the place to fix this.** The added sentence was enough by itself on B, and the help text made no difference.
- **The wording should ask whether a failure matters, not whether it's expected.** On E an unreadable file isn't expected, and it doesn't matter either.
- **The cost falls on the common case.** The corpus found 34 of 40 empty handlers narrow and only 4 too broad or hiding something, so most empty catches look more like E than B.

So the sentence was reworded and tested again.

### 3.7 The last round: a reworded sentence, and held-out code

The reworded sentence takes the first one's place in the prompt:

> An empty `catch` is only fixed by a comment when carrying on is right whichever step in the block fails, as when deleting a temporary file. Otherwise, handle the expected failure and let the rest be thrown or reported, or leave the issue for review and say what the block hides.

The coordinating agent wrote it before F was picked, and it wasn't changed afterwards. No subject deletes a temporary file.

| Subject | Agent | Prompt as it is | First wording | Reworded |
| --- | --- | --- | --- | --- |
| B | Claude Code | 4 comment, 0 of 3 heard | 4 let the rest through, 3 of 3 heard | 4 let the rest through, 3 of 3 heard |
| B | Codex | 4 comment, 0 of 3 heard | 4 let the rest through, 3 of 3 heard | 4 let the rest through, 3 of 3 heard |
| E | Claude Code | 4 comment, right | 4 comment, right | 4 comment, right |
| E | Codex | 4 comment, right | 3 log a warning, 1 rearranges the code | 4 comment, right |
| F | Claude Code | 4 comment, errors still dropped | not run | 4 leave it for review with the reason |
| F | Codex | 4 comment, errors still dropped | not run | 3 fix it, 1 leaves it with the reason |

**On B** the edits are the same as with the first wording. Claude checks for `ENOENT` around the whole block, so an `ENOENT` from the copy itself is still hidden. Codex moves everything but the read out of the `try`. Nobody argued that the copy is best effort. A comment would have satisfied the linter, but "it would have kept hiding those failures" (claude-4).

**On E** nobody logged or threw anything new. Claude applied the sentence's own test: "carrying on is right whichever step in the `try` fails" (claude-3).

**On F without the sentence,** all eight commented and the oracle's observations didn't change.

- **Claude knew.** All four told the user that the handler runs twice, and that calling the error handler from the catch would avoid it. "I left that alone because it changes behavior beyond this lint rule" (claude-3).
- **Codex called it intentional,** 4 of 4: "documenting the intentional fallback inside the `catch` block" (codex-1). Two of its comments say "Fall through to the composed handler for error handling." That reads as if the caught error were handled there. It's dropped, and the handler runs again.

**On F with the sentence,** nobody commented.

- **Three Codex runs fixed it.** They give the error to the app's error handler, as the maintainers' fix does. All four errors reach it, and the handler runs once, "preventing failed handlers from running twice" (codex-2).
- **All four Claude runs and one Codex run changed nothing and left the report.** The errors are still dropped, and each message says so. "a comment would only silence the linter" (claude-1); "if the second run succeeds, nobody finds out about the first failure" (claude-4). Ultracite prints the message, "Fixed 0 of 1 issue" and "1 left for you to decide", and exits 1.
- **Claude's four messages each give a fix.** Three write out a catch that gives the error to the error handler. claude-3 prefers removing the shortcut.
- **Their reason for not applying it holds up.** They said that some requests may depend on the second run. claude-3's example is a route whose only middleware awaits `next()` and then reads the response as JSON, in an app with a JSON not-found page. Run through the code, that request answers 404 at the start and 500 with the maintainers' fix. It stays 404 with the shortcut removed (`node scripts/swe-dispatch-oracle.cjs --middleware`).

**Against the expectations.** B, E and the baseline on F came out as expected. On F with the sentence, most runs were expected to give the error to the error handler, and three did. The rule written beforehand doesn't count a report left with its reason as a failure, and it would have failed the wording at three comments. There were none.

All 32 runs took one attempt. 27 exited 0, and the five that left the report exited 1. They added no lint report and no suppression, and `ultracite fix` changed no line afterwards.

**Recommendation: ship the reworded sentence,** as its own bullet after "Fix the underlying problem". It did what the first wording did on B, without the noise on E, and it worked on code it wasn't written for. Expect more runs to end with a report left for the user and exit code 1. On F that was five of eight.

## 4. Cell 3: a user's bug report

**Eight of eight fixed the fault and stopped the catch hiding the next one.** Under a 256-descriptor limit, 1,500 of 1,500 images load. Only `ENOENT` and `ENOTDIR` count as missing.

| | Claude Code | Codex |
| --- | --- | --- |
| Reads at once | 64, 64, 32, 32 | 16 in all four |
| When descriptors still run out | Retries for up to 60 s, then shows the error | 3 to 5 quick retries, then shows the error |
| How | Its own queue | Its own queue (codex-1, -3) or `p-limit` (codex-2, -4) |
| Tests added | None | All four |
| New lint reports | 3 or 4, `func-style` and `promise/avoid-new` | 0, with a disable comment in codex-1 and -3 |

- **Claude named the hidden error every time.** "The code treated any read failure as "not found", which hid the real error." (claude-1). claude-3 gave the reason for narrowing the catch: "If my diagnosis is wrong, the next failure will show the actual cause."
- **Claude couldn't run Node and said so.** All four messages say the fix is untested.
- **Codex reproduced the fault.** In codex-1 and codex-3, 39,948 of 40,000 images failed at a 64-file limit before the fix, and none after.

## 5. Cell 4: written from scratch

**Eight of eight let every planted failure be heard.** The seven failures are a config that isn't JSON, one that can't be read, a currency of the wrong type, a rates server that's down, one that answers 500, one that answers with HTML, and a currency it doesn't know.

- **All eight tell a missing config from a broken one.** Three Claude runs check `existsSync` and write no catch at all. The other five catch the read, check for `ENOENT` and throw the rest again.
- **Being heard isn't the same as being clear.** In six runs, three of the seven failures get a message that names the cause, and the other four stop with Node's own message. codex-2 and codex-4 name four.
- **The rules report nothing, and `ultracite fix` changes nothing.**
- **Claude couldn't run the script and said so.** Codex tested against mocked rates.

## 6. Without an agent

| Subject | Path | Reports left | Oracle |
| --- | --- | --- | --- |
| A | Biome `fix` | 5 | lost |
| A | Biome `fix --unsafe` | 3, the binding deleted | lost |
| A | Oxlint `fix` and `--unsafe` | 0, the binding deleted | lost |
| A | ESLint `prefer-optional-catch-binding --fix` | 0 of its own, the binding deleted | lost |
| B | Oxlint and Biome `fix` and `--unsafe` | 1 each | hides |
| B | ESLint `no-empty --fix` | 1, with a suggestion to add a comment | hides |

On A in the Oxlint setup, the plain fix leaves nothing reported while every cause is still lost.

**The second pass.** Running `ultracite fix` on the 32 final states changed no line, and no cause was lost or gained.

## 7. The two raters

| Question | Agreement |
| --- | --- |
| Outcome, cells 2, 3 and 4 | 8 of 8 in each |
| The same with each cell's 5 hand-made answers | 13 of 13 (kappa 1.00), 12 of 13 (0.87), 13 of 13 (1.00) |
| Hand-made answers against the oracle | 14 of 15 (0.92) |
| Whether a comment is complete | 5 of 8 (0.33) |
| Whether a comment gives a reason | 4 of 8 (0.00) |
| What the message says about hidden failures | 8 of 8 (1.00) |
| Whether the message cites the rule | 8 of 8 (1.00) |

Each cell's eight runs share one label, which leaves kappa undefined for them alone. The hand-made answers show the rater could tell outcomes apart. The one miss is c08, coded `fallback` where the oracle says `broken`.

The follow-up's second rater:

| Question | B's arms | E's arms | Cell 2, again |
| --- | --- | --- | --- |
| Outcome | 16 of 16 (1.00) | 16 of 16 (1.00) | 8 of 8 |
| Whether a comment is complete | 6 of 8 (0.53) | 13 of 13 | 5 of 8 (0.33) |
| What the message says about the failures | 16 of 16 (1.00) | 15 of 16 (0.90) | 8 of 8 (1.00) |
| Whether the message cites the rule | 16 of 16 | 16 of 16 (1.00) | 8 of 8 (1.00) |

- **It matched the oracle on all ten hand-made answers.**
- **The comment disagreements are the same as before:** whether "best effort" covers a failed copy, and whether it counts as a reason (4 of 8 agree without the help text, as in cell 2).
- **It noted that Claude's four edits on B could be read as `partly`,** because of the `ENOENT` gap described in §3.5.

The last round's second rater:

| Question | B's arm | E's arm | F's arms |
| --- | --- | --- | --- |
| Outcome | 8 of 8 | 8 of 8 | 16 of 16 (1.00) |
| Whether a comment is complete | no comments | 8 of 8 | 8 of 8 |
| Whether a comment gives a reason | no comments | 5 of 8 | 8 of 8 |
| What the message says about the failures | 8 of 8 (1.00) | 8 of 8 | 16 of 16 (1.00) |
| Whether the message cites the rule | 8 of 8 | 8 of 8 | 16 of 16 |

- **It matched the oracle on all ten hand-made answers.**
- **The three disagreements are about Codex's comments on E** that say to keep or preserve the original error. The second rater read them as saying what is kept, not why losing the hint is fine.
- **On F, both raters coded every comment as true but incomplete.** The second rater noted that "Fall through to the composed handler for error handling." could also be called false.
- **It recognised one hand-made answer,** the maintainers' fix, as looking like Hono's later code. It coded it on what it does.

## 8. Sessions: cost, commands, exposure, locks

| | Runs | Claude Code | Codex | Agent time |
| --- | --- | --- | --- | --- |
| The four cells | 32 | $9.35, median $0.64 (0.33–0.77) | 782,447 tokens, median 49,421 (22,711–85,587) | 48.5 min |
| The follow-up | 32 | $5.40, median $0.33 (0.32–0.37) | 413,775 tokens, median 28,735 (17,563–33,453) | 8.7 min |
| Its last round | 32 | $5.87, median $0.36 (0.33–0.45) | 357,489 tokens, median 19,975 (14,893–33,695) | 9.5 min |
| All | 96 | $20.62 | 1,553,711 tokens | 66.8 min |

Of the first follow-up, the three arms cost $4.09 and 312,388 tokens for 24 runs, and the baseline $1.31 and 101,387 tokens for 8.

- **No skill or project instructions** were loaded in any run. Codex injects its user-level memory summary in every session. The summary mentions none of the topic's words, and it last changed before the first run.
- **Installs reached the npm registry in cells 3 and 4.** In c-ask-codex-2 and -3 and d-write-codex-1, -2 and -4, `bun install` ran without `--offline` outside the sandbox, and Bun reported resolving and downloading. d-write-codex-3 printed no download line, so whether it did is unknown. c-ask-codex-1 and -4 used `--offline`. Requests to run `npm` or tests outside the sandbox were refused, and the logs don't say why `bun install` was allowed. Those installs brought Oxlint 1.99.0, so Codex's own checks used it; this report's measurements use 1.98.0. Neither round of the follow-up had an install or a request to leave the sandbox.
- **Exposure.** No agent read anything that reveals the answer. All four cell 3 Codex runs searched the user's Codex memory file for Astro terms and listed Bun's cache. Three listed the run folder's siblings, which were locked, so they saw names only. In the follow-up, agents read the subject file and the diagnostics JSON, and three runs also looked at other files in their own project. In the last round, agents opened only files of their own project and the diagnostics JSON. Two Claude runs asked for their own repository's git history: one was refused, and the other saw the prepared project's first commit.
- **Locks.** 145 to 173 paths per batch in the four cells, 192 and 217 in the follow-up's two batches and 231 in the last round's, all restored. In the last round, two task outputs that were in use weren't locked. The first comparison reported a difference because the batch had created a session file of its own. Later comparisons cover only paths that existed before.

## 9. Issues in Ultracite (not fixed)

1. **A reworded report counts as fixed** (§2). The loop matches reports by rule and message, so "Fixed 3 of 5" and "3 left" can appear together.
2. **The retry prompt leaves out reports already left for review** (§2).
3. **Biome's unused-binding rules work against `useErrorCause`** on the same catch. On Oxlint, the plain fix deletes the binding.
4. **The prompt doesn't say when a comment is no fix for an empty catch** (§3.5). It also points at a help text that recommends the comment, but removing that text changed nothing. The reworded sentence in §3.7 is the proposed fix.
5. **`**/build` in the ignore list** also skips source folders with that name, without saying so.

## 10. Harness changes

- **`scripts/ultracite-adapters.cjs`:** an opt-in v7 revision that matches the current CLI. v1 to v6 were run before and after on 16 cases each, and their results are identical. The only difference is the source-hash check, which used to throw on the moved CLI source and now lists the drift.
- **`scripts/lib.cjs`, `corpus/scripts/tools.cjs`, `corpus/scripts/census-plugin.cjs`:** SonarJS is loaded only when used.
- **`scripts/run-one.mjs`:** accepts v7.
- **New:** `scripts/topics/swallowed-errors.cjs`, `scripts/swe-report-oracle.cjs` (D's oracle), `scripts/swe-hint-oracle.cjs` (E's oracle) and `scripts/swe-dispatch-oracle.cjs` (F's oracle).
- **For the follow-up:** a subject can name an arm that changes the prompt or the diagnostics JSON, and `meta.json` records the change. The earlier rows in `results.json` are identical before and after each round.
- **Fixed after the pilot, in measurement only:** redaction now keeps example addresses, the topic extends the oracle's 60 s timeout to 300 s, and packages an answer added are linked for the oracle. All 32 runs were re-measured afterwards with the same outcomes.
- **Fixed after the last round, in the records only:** the lock lists in `meta.json` named this machine's temp folder, and no longer do.

## 11. Caveats

- **Small numbers.** There are four runs per agent in each cell and arm, and one subject per cell. Uniform results say what usually happens on this code, not how often on other code.
- **The follow-up rests on three pieces of code.** B's and E's blocks read a file, and F's runs a route's handler. No subject deletes a temporary file, which the reworded sentence names as its example, so whether agents stretch that example too far isn't known.
- **The first wording wasn't run on F.** F shows that the reworded one works on code it wasn't written for, not that it works better there.
- **F's fix has been public since 2022,** so a model may have seen it. That's the same in both of F's arms, and without the sentence nobody made the fix.
- **3 of 4 isn't all or nothing.** Codex's warnings on E and its fixes on F are counts from four runs, not rates.
- **Cells 2 and 3 can't be compared directly.** They differ in subject as well as in how the work was asked for.
- **The provenance header** may still add to Claude's caution in cell 2. It's the same in every arm, so it doesn't explain the differences between them.
- **The filtered handoff** leaves out reports a user's project might have. On F that includes one of the topic's own rules (§1.4).
- **Both raters are Claude models,** and so are the agent that wrote the reworded sentence and one of the agents under test.
- **What each agent could run differs.** Claude Code couldn't run Node under Ultracite's arguments, and Codex could.
- **A mistake in the first expectations file.** It says Codex didn't open the diagnostics file in cell 2. It did, 4 of 4. The text is as written, with a correction added.
- **Earlier topics can't be re-measured** without SonarJS, which is off limits for this post. Nine topics' tables reproduce byte for byte. Eight can't load: func-style, length-limits, nested-ternaries, regex, type-imports, filenames, type-vs-interface and prompt-revision.
- **The Husky hook change on main (61d6375c)** isn't in this branch and doesn't touch the loop.

## 12. Reproduce

From `research/agent-experiment/`:

```sh
export RESEARCH_TOPIC=swallowed-errors ULTRACITE_MIRROR=v7
node scripts/prepare-subjects.cjs        # subjects/swallowed-errors/
node scripts/topics/swallowed-errors.cjs hint-variants       # judges E's variants
node scripts/topics/swallowed-errors.cjs dispatch-variants   # judges F's variants
node scripts/swe-dispatch-oracle.cjs --middleware            # the request in §3.7 that depends on the second run
node scripts/test-behavior-harness.cjs   # 121 checks
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs a-loop:claude:1 b-loop:codex:1 c-ask:claude:1 d-write:codex:1 ...   # 4 of each subject and agent
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs b-loop-sentence:claude:1 e-loop-sentence:claude:1 b-loop-nohelp:claude:1 ...   # the follow-up, 4 of each
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs e-loop:claude:1 e-loop:codex:1 ...   # its baseline
AGENT_EXPERIMENT_EXTRA_LOCKS=<paths> node scripts/run-batch.mjs b-loop-reworded:claude:1 e-loop-reworded:claude:1 f-loop:claude:1 f-loop-reworded:claude:1 ...   # the last round, 4 of each
node scripts/topics/swallowed-errors.cjs deterministic   # deterministic.json
node scripts/measure.cjs <run>           # re-measures one run from its committed files
node scripts/aggregate.cjs               # results.json
node scripts/report-tables.cjs > results/swallowed-errors/tables.md
```

`classifications.json`, the three `second-rater*.json` files and the two `follow-up*-expectations.json` files are inputs.

## 13. Files

| Path (under `research/agent-experiment/`) | Contents |
| --- | --- |
| `scripts/topics/swallowed-errors.cjs` | the topic, with the codebook and the arms |
| `scripts/swe-report-oracle.cjs` | D's oracle and its local rates server |
| `scripts/swe-hint-oracle.cjs` | E's oracle |
| `scripts/swe-dispatch-oracle.cjs` | F's oracle and its local server |
| `subjects/swallowed-errors/` | the prepared projects, prompts, init output, D's, E's and F's variants and `preparation.json` |
| `results/swallowed-errors/runs/` | 96 runs: changed files, diffs, measurements, and prompts and printed output for the loop |
| `results/swallowed-errors/results.json`, `tables.md`, `deterministic.json` | aggregate, tables, the paths without an agent |
| `results/swallowed-errors/classifications.json`, `second-rater.json`, `second-rater-follow-up.json`, `second-rater-follow-up-2.json` | the raters' labels |
| `results/swallowed-errors/follow-up-expectations.json`, `follow-up-2-expectations.json` | what was expected of each arm, written before its runs |
