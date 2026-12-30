// What `ultracite fix --claude/--codex` does around each agent run, mirrored for the harness from
// packages/cli/src/agent-fix/ (added with the accessibility topic, for run-one.mjs's retry loop):
//
//   - the linter adapters' passes (linters.ts): Oxlint's `oxlint --fix`, `oxfmt --write`, then a
//     report-only `oxlint -f json`; Biome's `biome check --write --reporter=json`, with each rule's
//     help from `biome explain`; ESLint's `eslint --fix`, `stylelint --fix` on the style files,
//     `prettier --write`, then a report-only `eslint -f json-with-metadata`, with each rule's help
//     from its docs (added with the sort-keys topic, with the linter-args.ts helpers it uses).
//     `fixAndCollect` runs on the whole project, `verify` on one file.
//   - the parsers that turn each report into Ultracite's Diagnostic shape (linters.ts).
//   - groupByFile, verifySafely, attemptFileFix's retry decision (toRetryIssues, and the issues
//     the agent left for review) and fixFileGroup's tally and notes (index.ts),
//     partitionByRemaining (diff.ts), and the agent timeout, kill grace and final message
//     (run-agent.ts).
//
// The CLI's modules import its own dependencies (execa, clack) and can't run from the harness, so
// the code is copied. Every copied slice of the CLI source is hashed, and `checkSources()` fails a
// new run when one has changed. buildPrompt, buildRetryPrompt, retryIssueOrder and
// parseLeftForReview aren't copied: run-one.mjs imports them from prompt.ts.
//
// The harness runs the linters from this repo with the configs a topic writes (the root config
// `ultracite init` writes, passed with -c / --config-path), because the run directory has no
// node_modules. Each command is otherwise the one linters.ts runs, with the same arguments in the
// same order, from the run directory as the project root. The Oxlint and Biome passes take the
// passthrough linters.ts gives them (added with the react-effects topic, for `ultracite fix
// --unsafe`); with none, as every earlier topic runs them, the commands are unchanged.
"use strict";

const { spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const { existsSync, readFileSync, statSync } = require("node:fs");
const { dirname, extname, join, resolve } = require("node:path");

const lib = require("./lib.cjs");

const REPO = lib.REPO_ROOT;
const CLI = join(REPO, "packages/cli");
const AGENT_FIX = join(CLI, "src/agent-fix");
const sha256 = (s) => createHash("sha256").update(s).digest("hex");

// ---------------------------------------------------------------- the CLI source this mirrors

// `file` is relative to packages/cli/src/agent-fix (`../linter-args.ts` for the helpers in src/).
const sourceSlice = (file, start, end, { inclusive = true } = {}) => {
  const src = readFileSync(join(AGENT_FIX, file), "utf8");
  const a = src.indexOf(start);
  const b = src.indexOf(end, a);
  if (a === -1 || b === -1) {
    throw new Error(`${start.slice(0, 40)} not found in ${file}`);
  }
  return src.slice(a, inclusive ? b + end.length : b);
};
const wholeFile = (file) => readFileSync(join(AGENT_FIX, file), "utf8");

const SLICES = {
  // runPiped and parseJsonOutput: how each linter is spawned and its JSON read.
  // From v5 on the slice starts at PipedRun, so it covers runPipedCommand too (af73526d).
  "linters.ts runPiped": () =>
    sourceSlice(
      "linters.ts",
      atLeastV5() ? "interface PipedRun {" : "const runPiped = ",
      "const toTargets = (files: string[], fallback: string): string[] =>\n  files.length > 0 ? files : [fallback];"
    ),
  // toOxlintRuleName through the Oxlint adapter (parser, pass, verify).
  "linters.ts oxlint": () =>
    sourceSlice(
      "linters.ts",
      "const OXLINT_CODE_RE = ",
      "verify: (file, passthrough) => runOxlintPass([file], passthrough),\n};"
    ),
  // biomeDiagnosticFile through the Biome adapter (URL, explain, parser, pass, verify).
  "linters.ts biome": () =>
    sourceSlice(
      "linters.ts",
      "const biomeDiagnosticFile = ",
      "verify: (file, passthrough) => runBiomePass([file], passthrough),\n};"
    ),
  // The ESLint report's shape through the ESLint adapter (parser, pass, verify). Added with the
  // sort-keys topic.
  "linters.ts eslint": () =>
    sourceSlice(
      "linters.ts",
      "interface EslintMessage {",
      "verify: (file, passthrough) => runEslintPass([file], passthrough),\n};"
    ),
  // The ESLint pass's helpers in src/linter-args.ts: which targets Stylelint gets, and the
  // --no-warn-ignored flag for explicit files.
  "linter-args.ts toStylelintTargets": () =>
    sourceSlice(
      "../linter-args.ts",
      "const STYLE_FILE_GLOB = ",
      "  return targets;\n};"
    ),
  "linter-args.ts eslintIgnoredFileArgs": () =>
    sourceSlice(
      "../linter-args.ts",
      "export const eslintIgnoredFileArgs = (",
      "    : [];"
    ),
  // groupByFile through fixFileGroup: handoff order, failure notes, verifySafely, the retry loop,
  // and the per-file tally.
  "index.ts fixFileGroup": () =>
    sourceSlice(
      "index.ts",
      "const groupByFile = ",
      "/**\n * An earlier file's fix can change what a later file reports",
      { inclusive: false }
    ),
  "index.ts MAX_AGENT_ATTEMPTS": () =>
    sourceSlice("index.ts", "const MAX_AGENT_ATTEMPTS = ", ";"),
  "run-agent.ts": () => wholeFile("run-agent.ts"),
  "diff.ts": () => wholeFile("diff.ts"),
};
// Hashed from v6 on (added with the filenames topic, whose arm 1 hands every reported file of a
// project over, one after another): refreshAndFixFileGroup and runAgentFix, the multi-file loop
// around fixFileGroup (the re-lint of every file after the first, the files an earlier fix cleared,
// the outro and the exit code). Earlier revisions never hashed it, so their checks are unchanged.
const SLICES_V6 = {
  "index.ts runAgentFix": () =>
    sourceSlice(
      "index.ts",
      "/**\n * An earlier file's fix can change what a later file reports",
      "    throw new LinterExitError(linterAdapter.name, 1);\n  }\n};"
    ),
};
// Hashed from v7 on (added with the swallowed-errors topic): the Oxlint slice with the end it has now
// that its adapter takes the tools it runs, the two linter-args.ts helpers its pass uses, and the
// check that keeps SonarJS's reports from an agent, which runs before and after every pass.
const SLICES_V7 = {
  ...SLICES_V6,
  "linters.ts oxlint": () =>
    sourceSlice(
      "linters.ts",
      "const OXLINT_CODE_RE = ",
      "verify: (file, passthrough) =>\n    runOxlintPass(oxlintTools, [file], passthrough),\n};"
    ),
  "linter-args.ts oxlintIgnoredFileArgs": () =>
    sourceSlice(
      "../linter-args.ts",
      "export const oxlintIgnoredFileArgs = (",
      "    : [];"
    ),
  "linter-args.ts isOxlintReporterArg": () =>
    sourceSlice(
      "../linter-args.ts",
      "export const isOxlintReporterArg = (",
      '!flag.startsWith("-"));'
    ),
  "sonarjs.ts": () => wholeFile("sonarjs.ts"),
};
const slicesOf = () => {
  if (atLeastV7()) return { ...SLICES, ...SLICES_V7 };
  return revision() === "v6" ? { ...SLICES, ...SLICES_V6 } : SLICES;
};

// The hashes of the slices above in the CLI source this mirror was written from (9f80955d
// "Judge agent-fix retries by what the previous edit did"; the accessibility runs used 367d9085).
// The ESLint and linter-args.ts slices were added with the sort-keys topic, from f8960ace, where
// every other slice still had the hash below.
const EXPECTED = {
  "linters.ts runPiped":
    "71d55a9308a32d1ca5387fadbc54704c72ff9214a02e346a53b3efae2f8f704a",
  "linters.ts oxlint":
    "63367b0ccedd24c57879ad1205742a240b208fd9752eb65c3a49a254441651ec",
  "linters.ts biome":
    "78ca3a052954ce6bfe9e124fdeea0639b28ddba63bba2fe2016ee136379feb53",
  "linters.ts eslint":
    "a23c0f082fa4af9a97404a85adcb6e1b37e36bf8bc8ae24fba4109df59269c15",
  "linter-args.ts toStylelintTargets":
    "e8f3d1f4ce2e05f2355e1b0508fd07abead391bd44e589ec81529749ff4c4c86",
  "linter-args.ts eslintIgnoredFileArgs":
    "d88aff616f3629e83096f53f82663083cde34e33766d3e309a9d1de125c37932",
  "index.ts fixFileGroup":
    "5ef37d0abc8632451d8d82651fcf14b622330b9019749aea450d53169694468b",
  "index.ts MAX_AGENT_ATTEMPTS":
    "781710c5106a2adea80aa43611aa7dc9d682b663fd70a82856fdf7822f0dfcb6",
  "run-agent.ts":
    "da583d8571a407f166c2a45d25e11dba88cf599da4bd47f661ae8041cea12738",
  "diff.ts": "c164c9834c95764158f9511790b1cfbd2f0944023f06c8af609c54391e40f8c9",
};

// The mirror has revisions, picked with ULTRACITE_MIRROR (added with the prompt-revision
// topic). "v1", the default, is the agent-fix code as every topic up to func-style ran it, kept
// unchanged so their committed runs re-measure to the committed numbers. "v2" is the agent-fix
// code the prompt-revision runs used: the working tree on 2026-11-11, on top of 8eb46ade, not yet
// committed when they ran. It differs in four slices:
//   - diff.ts: a diagnostic is matched by rule and message with standalone numbers left out, and
//     within one rule and message by the text of the line it's on before file order;
//   - index.ts: the last attempt's final message is shown unless it left issues for review, and
//     the outro counts the issues left for a person;
//   - run-agent.ts: AGENT_TIMEOUT_MS is 10 minutes (read from the source by `contract`);
//   - linters.ts (Oxlint): a JS-plugin rule's help and URL are read from the plugin.
// "v3" (added with the nested-ternaries topic, which selects it) is the agent-fix code at 9743dfcb,
// after d51d2433 (#866, "keep agent-fix pairing local") and 872f9376 (#871, "agent-fix matching
// edge cases"). It is v2 with three slices changed:
//   - diff.ts: a diagnostic's message keeps its numbers, except a limit rule's (every number) and
//     numbers that point at a line or count repeats in any rule's; recordSourceLines keeps the
//     whole file as the linter read it (trimmed lines), not one line, and returns the diagnostics;
//     within one rule and message, a fresh report is paired with an original on an unchanged line
//     first, then with the original whose place (between the nearest lines that occur once in both
//     files) it sits in, then in file order, and an original fixed where it stood leaves a report
//     elsewhere new; leftovers that differ only in numbers are paired when they're on the
//     original's line, unchanged, where the edit left it (pairOnSameLine). fingerprintSources and
//     releaseSourceLines are for the second and later files of a multi-file run;
//   - index.ts: verifySafely matches and returns what recordSourceLines returns; runAgentFix
//     records each file's issues at its turn (fingerprinting the later files' first), not every
//     file's at the handoff, and lets go of a file's lines once it's done (outside the hashed
//     slice);
//   - linters.ts (Oxlint): a JS-plugin rule's help is read from the plugin as Oxlint resolves it
//     from the config it lints with (`-c`, the nearest config, or the working directory). The
//     harness's Oxlint resolves plugins from this repo through its configs, so the mirror keeps
//     v2's lookup; this topic's config loads no JS plugin.
// v1 and v2 are unchanged: no code path of theirs reads anything v3 adds.
// "v4" (added with the type-imports topic, which selects it) is the agent-fix code at 60a16471. It
// is v3 with three slices changed, by commits after 9743dfcb:
//   - linters.ts (Oxlint), f23eb8e8: the JS plugins whose rule help the adapter looks up include
//     eslint-plugin-jsdoc (`jsdoc-js/...`) and eslint-plugin-tsdoc (`tsdoc/...`);
//   - linters.ts (Biome), d0219d34: a rule `biome explain` can't describe is remembered (as null),
//     so explain runs once per rule; what the adapter returns is the same;
//   - linter-args.ts toStylelintTargets, 800bc5d6, 6c29ae8c and 4a32ea73: a glob that doesn't
//     name a style extension (and doesn't exist as a path) is expanded and its style files kept,
//     and a target with no extension is a directory unless it's a file on disk. For the targets
//     the harness passes (none, `.`, or one .ts file) the result is the same as before.
// The rest of v4 is v3's (diff.ts, index.ts and run-agent.ts haven't changed since 9743dfcb).
// v1, v2 and v3 are unchanged: no code path of theirs reads anything v4 adds.
// "v5" (added with round three of the prompt-revision topic, which selects it) is the agent-fix
// code at 10153e7d. It is v4 with one change, by af73526d ("Settle Oxlint fixes in one run"):
//   - linters.ts (runPiped and Oxlint): runPipedCommand returns the exit code with the output, and
//     runOxlintPass runs its fix pass (`oxlint --fix`, or `--fix-dangerously`) a second time when
//     the first exits non-zero, that is, when it still reports something. Both go before oxfmt.
//     The "linters.ts runPiped" slice starts at the PipedRun interface for v5, so it covers
//     runPipedCommand; for earlier revisions it starts where it always did.
// The rest of v5 is v4's (diff.ts, index.ts, run-agent.ts and linter-args.ts haven't changed since
// 60a16471). prompt.ts and agents.ts changed too (6a8d57fa, af73526d's comment); neither is
// mirrored: run-one.mjs imports the prompt and checks the agent arguments against agents.ts.
// v1 to v4 are unchanged: no code path of theirs reads anything v5 adds.
// "v6" (added with the filenames topic, which selects it) is the agent-fix code at 87537c80. Its
// code is v5's: eaaacd31 ("Add Vite+ support through init --linter vite-plus") changed the Oxlint
// slice of linters.ts, but only on the path a Vite+ setup takes. Without one, runOxlintPass runs
// `oxlint --fix` (a second time when the first exits non-zero), `oxfmt --write` and `oxlint -f json`
// with the arguments v5 runs, and checkVitePlusFormatter returns at once; runAgentFix's new call to
// the adapter's optional retryFormatting is a no-op for the Oxlint adapter, which has none. v6
// differs from v5 only in what it hashes: the Oxlint slice at 87537c80, and the multi-file loop
// (refreshAndFixFileGroup and runAgentFix), which the filenames topic's arm 1 runs and which no
// earlier revision hashed. v1 to v5 are unchanged: their checks hash the slices they always did.
// "v7" (added with the swallowed-errors topic, which selects it) is the agent-fix code at 7e557534.
// What changed since 87537c80, for the passes this mirrors:
//   - 66ac1eba, the Bun provider: runOxlintPass takes the tools it runs. With Oxlint's own it runs
//     the commands v6 runs;
//   - a3344cf4 (sonarjs.ts, new): a run whose config loads eslint-plugin-sonarjs, or whose report
//     holds one of its rules, stops before an agent sees it (assertAgentConfig before the fix pass,
//     assertAgentDiagnostics on every report; only the second is mirrored). The adapter no longer
//     looks up that plugin's rule help;
//   - 3b2349bd (linter-args.ts): Oxlint gets --no-error-on-unmatched-pattern when every target it
//     was given is a path that exists (oxlintIgnoredFileArgs), and ESLint gets it for any explicit
//     target, beside --no-warn-ignored;
//   - 078e4f75: `oxfmt --write` gets --no-error-on-unmatched-pattern and `prettier --write` gets
//     --ignore-unknown, and either one failing stops the pass unless a file didn't parse
//     (checkFormatter). When a file handed over didn't parse, the formatter runs once more before
//     the outro (retryFormatting, here retryOxfmt for a topic's own loop to call). A --reporter in
//     the passthrough is left out of Biome's command, which is otherwise v6's;
//   - a02b7413: a linter that printed no JSON and something on stderr fails with "<command>
//     couldn't run:" and that text.
// diff.ts and run-agent.ts haven't changed since v6. v1 to v6 are unchanged: no code path of theirs
// reads anything v7 adds. One thing checkSources does differently for every revision: with `strict`
// false, a slice whose markers are gone from the CLI source counts as drift, with a null hash. It
// used to throw, which would have stopped earlier topics from being measured again.
// "v8" (added with the loose-equality topic, which selects it) is the agent-fix code at 6f78b36d. The
// passes run v7's commands with v7's arguments in v7's order, and the loop around them (index.ts,
// diff.ts, run-agent.ts) hasn't changed, so v8 differs from v7 only in what it hashes. What changed in
// the slices since 7e557534:
//   - linters.ts: the Oxlint pass is split into a part that fixes and a part that reports
//     (prepareOxlint), ESLint's report has a function of its own (reportEslint), and both adapters
//     can report without fixing, for the `fix` command. --unsafe is a constant from linter-args.ts. An
//     error about a report that isn't JSON carries the parse error as its cause; its message is the
//     same;
//   - sonarjs.ts: knows the presets SonarJS moved to, and can leave its reports out of what `fix
//     --hook` hands an agent. assertAgentDiagnostics, the part mirrored here, still stops the run on
//     the first of its rules.
// prompt.ts gained a rule about an empty `catch`. It isn't mirrored: a topic's runs import it. v1 to
// v7 are unchanged: no code path of theirs reads anything v8 adds.
// "v9" (added with the param-reassign topic, which selects it) is the agent-fix code at 3fdf0b07. The
// passes run v8's commands with v8's arguments in v8's order. What changed since 6f78b36d:
//   - index.ts, ae74959f: describeFinalMessage cuts a long final message in the middle. It used to
//     print the end only (the last 8 lines, up to 800 characters); now the first line goes ahead of it
//     (up to 500 characters), with "… " where something is missing between the two;
//   - diff.ts, 2f5bf4ef: when several lines read alike, a report is paired first with the original
//     from the same place (pairOnSameLine, which only the leftovers used before), then as before;
//   - linters.ts, 53ef8793, c24d5dd4 and 55fc9750, all about a linter that couldn't do its job: one
//     that explains itself on stdout, where the report would be, is quoted like one that uses stderr;
//     Oxlint's report has to start a line, so the braces of a config it quotes aren't taken for it;
//     Oxlint failing with nothing to report stops the pass ("oxlint couldn't run:"), and so does Biome
//     failing on nothing but files it couldn't read or write; those files' errors (check, fs/*,
//     internalError/*) are never handed to an agent. A linter that isn't installed is reported by
//     run-command.ts readExitCode, which the harness, running the linters by path, has no use for;
//   - linter-args.ts: a target that isn't on disk reaches Oxlint, which then says so. The topic's
//     targets exist, so nothing changes for them. toStylelintTargets differs in an `export`;
//   - sonarjs.ts: reads the configs a config imports (inherited-configs.ts) when it looks for the
//     plugin. assertAgentDiagnostics is the same.
// prompt.ts gained a rule about changing what a test asserts (607ed469); a topic's runs import it. v1
// to v8 are unchanged: no code path of theirs reads anything v9 adds.
function revision() {
  return process.env.ULTRACITE_MIRROR ?? "v1";
}
// v2 to v9 share every change v2 made, except where v3 differs (above).
const atLeastV2 = () =>
  ["v2", "v3", "v4", "v5", "v6", "v7", "v8", "v9"].includes(revision());
// v3 to v9 share every change v3 made.
const atLeastV3 = () =>
  ["v3", "v4", "v5", "v6", "v7", "v8", "v9"].includes(revision());
// v4 to v9 share every change v4 made.
const atLeastV4 = () =>
  ["v4", "v5", "v6", "v7", "v8", "v9"].includes(revision());
// v5 to v9 share every change v5 made (v6 is v5's code with two more slices hashed).
const atLeastV5 = () => ["v5", "v6", "v7", "v8", "v9"].includes(revision());
// v7 to v9 share every change v7 made.
const atLeastV7 = () => ["v7", "v8", "v9"].includes(revision());
const atLeastV9 = () => revision() === "v9";

const EXPECTED_V2 = {
  ...EXPECTED,
  "linters.ts oxlint":
    "c985a3a7f2014bd58e2435455f8dcbcbea80c7f38643ca61ae0422e589f44978",
  "index.ts fixFileGroup":
    "b102d9276938f12e1c5dac850987481b3973f126878bcf804bad5280859a1c9a",
  "run-agent.ts":
    "a0e2264c563d3dc778a6fcd519c3030f02df24ac2b4a539bd82fd27647fd6581",
  "diff.ts": "c9bc0f7973043c740fa68cf161b25f3d582130a03322be0d117f2c568446f847",
};

// The slices at 9743dfcb (unchanged at cfa365be); run-agent.ts is v2's.
const EXPECTED_V3 = {
  ...EXPECTED_V2,
  "linters.ts oxlint":
    "0ef3470758be684d866bc8ae22a7d84c38027cdf16c2281e83fe5a3d558596d2",
  "index.ts fixFileGroup":
    "826f76ae5436e14076375b0f2c6c04711adbd804e75a454634094a8ca0c42428",
  "diff.ts": "d8a0c826f8142f686440655c7f460a44aad87546b7107217383244fb0484a51a",
};
// The slices at 60a16471 (f23eb8e8, d0219d34, 4a32ea73 and the glob commits since 9743dfcb).
const EXPECTED_V4 = {
  ...EXPECTED_V3,
  "linters.ts oxlint":
    "ae7aa730a031094f76f2c69c573444c06d8d1766be45626deaa5b977ae52f489",
  "linters.ts biome":
    "68a40955e032e151e28b9b32ccdc2540f216e5fc992023bcb45ddb7cba5dfea8",
  "linter-args.ts toStylelintTargets":
    "d13e2b6c6d07eb5bf556ca2b8e81175184d7e8201fda428cf0d62122fcb7fd9e",
};
// The slices at 10153e7d (af73526d since 60a16471).
const EXPECTED_V5 = {
  ...EXPECTED_V4,
  "linters.ts runPiped":
    "fe0e4b845516e65a9aa76d8be226786ae104d5bde9226879b225523026b60b8f",
  "linters.ts oxlint":
    "62f78fa028964869cc917c9f7947ef5d22e3793c011c9c33d4e6ef6f0905046d",
};
// The slices at 87537c80 (eaaacd31, "Add Vite+ support", since 10153e7d): runOxlintPass takes an
// optional Vite+ setup and checkVitePlusFormatter and formatVitePlusTargets sit before it, inside the
// Oxlint slice. Without a Vite+ setup the pass runs the commands v5 runs, in the same order, with
// the same arguments, and parses the report the same way; runAgentFix (outside every v5 slice)
// passes the setup to getLinterAdapter and calls the adapter's optional retryFormatting, which the
// Oxlint adapter doesn't have, before its outro. The v6-only slice pins that loop.
const EXPECTED_V6 = {
  ...EXPECTED_V5,
  "linters.ts oxlint":
    "1cd3bbc57c3eb7278f69e506f5ef1e7aadc193ad85faeea0fc67879edb2a696a",
  "index.ts runAgentFix":
    "74d4dea2aa2904add72a391fa2bb3c189d5ff9f27dc53eac1eacc080688aa553",
};
// The slices at 7e557534 (see "v7" above). toStylelintTargets differs only in an `export` on one of its
// helpers; diff.ts, run-agent.ts and MAX_AGENT_ATTEMPTS are v6's.
const EXPECTED_V7 = {
  ...EXPECTED_V6,
  "linters.ts runPiped":
    "49cef02249a5867073d6adc59f6fe5256e9d6aa3ffe2be286d1a6c32e09223ce",
  "linters.ts oxlint":
    "59567810662d2c626d38698df54fc2dc39c334c63224eaf93afd1467fe170a99",
  "linters.ts biome":
    "d3798a498a50a394aae007a50a7d957f0278e9ba1b8468f6bbb396c523318358",
  "linters.ts eslint":
    "25fa2f0b6c8b1e999656314ad708ea7003fb86498768caa964c85aeb5c723a57",
  "linter-args.ts toStylelintTargets":
    "9374f3445ed1ae549686a81db3cd499475cb359aeb668e41cda29fe390407eee",
  "linter-args.ts eslintIgnoredFileArgs":
    "835cb4659701091dbb32a0764a73696f1b5c4e54402f29134242659d679eac83",
  "linter-args.ts oxlintIgnoredFileArgs":
    "f2a4af5a442fe647ade1986fbcc3573926c8ebcd93bae9997f7b9ba2cc1ad488",
  "linter-args.ts isOxlintReporterArg":
    "ca798e7ec20ad97b90cabe2cba59aae16e740757c34fcf5beafd418ea3556640",
  "index.ts fixFileGroup":
    "d2acdf1732de15f9eb28a4338da0564187994037502607997b0e5939e8944fa0",
  "index.ts runAgentFix":
    "bf673772006b9da81c9c83cf0c22533f7d003a89fb0a8803831921d7c8719114",
  "sonarjs.ts":
    "0aa75368f949419928e1e332a0ae568fec6e43d167dfbd3a95731ee81dae7890",
};
// The slices at 6f78b36d (see "v8" above); the rest are v7's.
const EXPECTED_V8 = {
  ...EXPECTED_V7,
  "linters.ts runPiped":
    "80e5938198d7faa96ee2d904428ebee481a94c5547fce078cbcdeb5a8b3f0723",
  "linters.ts oxlint":
    "117e9e56fe1c001dc78c99ae3ffe24441b6181298ef81327d51db6a55275430d",
  "linters.ts biome":
    "ccb33f459db281d69adc432d30e2166f95bceab191a32506a3687c815019d7eb",
  "linters.ts eslint":
    "c46a851bcf0669e0408a703dd038882e7a02437dd99c4cdf696b3ef2f2405279",
  "sonarjs.ts":
    "5afb333a66ea60b251c375101560f546b57fedd3afb1b3da3c14f7c0d86f4e6a",
};
// The slices at 3fdf0b07 (see "v9" above); the rest are v8's.
const EXPECTED_V9 = {
  ...EXPECTED_V8,
  "linters.ts runPiped":
    "6d4875e7bc980c7ae26576c881733acdf1d69a8aea7fd14c19e09e77942cfdd4",
  "linters.ts oxlint":
    "7e364e27e815084fa6126f9477dd69e2f01e12e216bd9b7825805cb4c1d9d91e",
  "linters.ts biome":
    "73620a98f99af5fa923c97564799997be658b5f4df979f3f7211df9ab56ae4c1",
  "linters.ts eslint":
    "d69a57ab3bb028a8ce802964027e1ece052b930e4c7267915945c74022182a6d",
  "linter-args.ts toStylelintTargets":
    "d5ebe2ca2f85a73c55964fd76317761b0e1cab44d7fc8d614889d90a431d9009",
  "index.ts fixFileGroup":
    "f03909864e13f00bfe48978302c99825a3f6d0b7d8e8c8b886e3c9d8d2b588a1",
  "diff.ts": "824963e137df874794a1a2e686ea5fe2ec76889a84716ca6136c8e43847823d7",
  "sonarjs.ts":
    "8a12ef0593b68919abfeeecfe4431dded5666c4135f4ee964809550eb7f78c61",
};
const EXPECTED_BY_REVISION = {
  v2: EXPECTED_V2,
  v3: EXPECTED_V3,
  v4: EXPECTED_V4,
  v5: EXPECTED_V5,
  v6: EXPECTED_V6,
  v7: EXPECTED_V7,
  v8: EXPECTED_V8,
  v9: EXPECTED_V9,
};
const expectedHashes = () => EXPECTED_BY_REVISION[revision()] ?? EXPECTED;

/**
 * Hashes every mirrored slice. `strict` (a new run) throws when one differs from EXPECTED;
 * otherwise the differences are returned, so a re-measurement can record them.
 */
function checkSources({ strict = true } = {}) {
  const hashes = {};
  const drift = [];
  for (const [name, slice] of Object.entries(slicesOf())) {
    try {
      hashes[name] = sha256(slice());
    } catch (error) {
      if (strict) throw error;
      hashes[name] = null;
    }
    const expected = expectedHashes();
    if (hashes[name] !== expected[name]) {
      drift.push(name);
    }
  }
  if (strict && drift.length > 0) {
    throw new Error(
      `packages/cli/src/agent-fix changed since scripts/ultracite-adapters.cjs was written (${drift.join(", ")}); update the mirror: ${JSON.stringify(hashes)}`
    );
  }
  return {
    drift,
    hashes,
    promptTsSha256: sha256(wholeFile("prompt.ts")),
    agentsTsSha256: sha256(wholeFile("agents.ts")),
    indexTsSha256: sha256(wholeFile("index.ts")),
    lintersTsSha256: sha256(wholeFile("linters.ts")),
    runAgentTsSha256: sha256(wholeFile("run-agent.ts")),
    diffTsSha256: sha256(wholeFile("diff.ts")),
  };
}

const constantMs = (file, name) => {
  const m = new RegExp(`const ${name} = ([\\d_ *]+);`).exec(wholeFile(file));
  if (!m) {
    throw new Error(`${name} not found in ${file}`);
  }
  return m[1]
    .split("*")
    .map((x) => Number(x.trim().replaceAll("_", "")))
    .reduce((a, b) => a * b, 1);
};

/** The retry loop's constants, read from the CLI source. */
function contract() {
  return {
    maxAttempts: constantMs("index.ts", "MAX_AGENT_ATTEMPTS"),
    timeoutMs: constantMs("run-agent.ts", "AGENT_TIMEOUT_MS"),
    killGraceMs: constantMs("run-agent.ts", "KILL_GRACE_MS"),
    outputCap: constantMs("run-agent.ts", "OUTPUT_CAP"),
  };
}

// ---------------------------------------------------------------- tools

const oxlintBin = join(
  dirname(require.resolve("oxlint/package.json", { paths: [REPO] })),
  "bin/oxlint"
);
const oxfmtBin = join(
  dirname(require.resolve("oxfmt/package.json", { paths: [REPO] })),
  "bin/oxfmt"
);
const biomeBin = lib.tools.biomeBin;

// linters.ts PIPED_MAX_BUFFER and runPiped: linters exit non-zero while diagnostics remain, so only a
// spawn failure or a signal is an error.
const PIPED_MAX_BUFFER = 512 * 1024 * 1024;
function runPipedCommand(label, bin, args, cwd) {
  const result = spawnSync(process.execPath, [bin, ...args], {
    cwd,
    encoding: "utf8",
    maxBuffer: PIPED_MAX_BUFFER,
  });
  if (result.error) {
    throw new Error(`Failed to run ${label}: ${result.error.message}`);
  }
  if (result.status === null) {
    throw new Error(
      `${label} was killed by signal ${result.signal ?? "unknown"}`
    );
  }
  return {
    status: result.status,
    stderr: String(result.stderr ?? ""),
    stdout: String(result.stdout ?? ""),
  };
}
// linters.ts runPiped: the output alone. (Until v5 this was the whole function; v5's
// runPipedCommand, above, also returns the exit code.)
const runPiped = (label, bin, args, cwd) =>
  runPipedCommand(label, bin, args, cwd).stdout;

const STDERR_TAIL_LENGTH = 500;
const REPORT_START_RE = /^\s*[{[]/u;
// `stderr` is read from v7 on: a linter that rejects its config or a flag explains it there. From v9
// on, so is a stdout that isn't a report.
function parseJsonOutput(label, stdout, stderr = "") {
  try {
    return JSON.parse(stdout);
  } catch {
    const reason =
      stderr.trim() ||
      (atLeastV9() && !REPORT_START_RE.test(stdout) ? stdout.trim() : "");
    if (atLeastV7() && reason) {
      throw new Error(`${label} couldn't run:\n\n${reason}`);
    }
    throw new Error(
      `Failed to parse JSON output from ${label}: ${stdout.slice(0, STDERR_TAIL_LENGTH) || "(empty output)"}`
    );
  }
}

const toTargets = (files, fallback) => (files.length > 0 ? files : [fallback]);

// ---------------------------------------------------------------- Oxlint (linters.ts)

const OXLINT_CODE_RE = /^(?<plugin>[\w-]+)\((?<rule>[^)]+)\)$/u;
function toOxlintRuleName(code) {
  const match = OXLINT_CODE_RE.exec(code);
  if (!match?.groups) {
    return code;
  }
  const { plugin, rule } = match.groups;
  return plugin === "eslint" ? rule : `${plugin}/${rule}`;
}
const UNUSED_DIRECTIVE_RE = /^Unused (?:oxlint|eslint)-(?:disable|enable)/u;
const isOxlintFatal = (diagnostic) =>
  !diagnostic.code && !UNUSED_DIRECTIVE_RE.test(diagnostic.message ?? "");

// linters.ts stripOxlintNotice: with nothing to lint, Oxlint prints "No files found to lint…" on
// stdout ahead of its JSON report.
function stripOxlintNotice(stdout) {
  const start = atLeastV9() ? stdout.search(/^\{/mu) : stdout.indexOf("{");
  return start > 0 ? stdout.slice(start) : stdout;
}

// linters.ts (v2): the plugins the js-plugins preset bridges, by the name their rules carry.
// The CLI looked up SonarJS's rules too until v7. No run is given that plugin's reports, so it
// is left out here whatever the revision.
// Ultracite loads them from the project being linted; the run directory has no node_modules, so
// here they come from this repo's, which is where the harness's Oxlint loads them from too.
const JS_PLUGIN_PACKAGES = new Map([
  ["github", "eslint-plugin-github"],
  ["react-doctor", "oxlint-plugin-react-doctor"],
]);
// linters.ts (v4, f23eb8e8): the jsdoc and tsdoc JS plugins too, in the CLI's order.
const JS_PLUGIN_PACKAGES_V4 = new Map([
  ["github", "eslint-plugin-github"],
  ["jsdoc-js", "eslint-plugin-jsdoc"],
  ["react-doctor", "oxlint-plugin-react-doctor"],
  ["tsdoc", "eslint-plugin-tsdoc"],
]);
const jsPluginPackageMap = () =>
  atLeastV4() ? JS_PLUGIN_PACKAGES_V4 : JS_PLUGIN_PACKAGES;
/** The JS plugins this revision looks rule help up for, as [rule prefix, package] pairs. */
const jsPluginPackages = () => [...jsPluginPackageMap()];
const jsPlugins = new Map();
function loadJsPlugin(packageName) {
  const cached = jsPlugins.get(packageName);
  if (cached !== undefined) {
    return cached;
  }
  let plugin = null;
  try {
    const loaded = require(require.resolve(packageName, { paths: [REPO] }));
    plugin = loaded.rules ? loaded : (loaded.default ?? null);
  } catch {
    plugin = null;
  }
  jsPlugins.set(packageName, plugin);
  return plugin;
}
function jsPluginRuleDocs(ruleName) {
  const separator = ruleName.indexOf("/");
  const packageName = jsPluginPackageMap().get(ruleName.slice(0, separator));
  if (separator === -1 || !packageName) {
    return {};
  }
  const rule =
    loadJsPlugin(packageName)?.rules?.[ruleName.slice(separator + 1)];
  return {
    help: rule?.meta?.docs?.description ?? rule?.recommendation,
    url: rule?.meta?.docs?.url,
  };
}

// `status` is read from v9 on: Oxlint failing with nothing to report couldn't run.
function parseOxlintDiagnostics(stdout, stderr = "", status = 0) {
  const report = stripOxlintNotice(stdout);
  const parsed = parseJsonOutput("oxlint", report, stderr);
  const diagnostics = [];
  for (const diagnostic of parsed.diagnostics ?? []) {
    if (!diagnostic.filename) {
      continue;
    }
    const span = diagnostic.labels?.[0]?.span;
    const rule = diagnostic.code ? toOxlintRuleName(diagnostic.code) : "oxlint";
    const docs =
      !atLeastV2() || diagnostic.help || diagnostic.url
        ? {}
        : jsPluginRuleDocs(rule);
    diagnostics.push({
      column: span?.column ?? 1,
      fatal: isOxlintFatal(diagnostic),
      file: diagnostic.filename,
      help: diagnostic.help ?? docs.help,
      line: span?.line ?? 1,
      message: diagnostic.message ?? "",
      raw: diagnostic,
      rule,
      severity: diagnostic.severity ?? "error",
      url: diagnostic.url ?? docs.url,
    });
  }
  if (atLeastV9() && diagnostics.length === 0 && status !== 0) {
    const notice = stdout.slice(0, stdout.length - report.length);
    const output = `${stderr}\n${notice}`.trim();
    throw new Error(
      `oxlint couldn't run:\n\n${output || `It exited with code ${status}.`}`
    );
  }
  return diagnostics;
}

// linters.ts checkFormatter (v7): a formatter that failed stops the pass, with what it printed,
// unless a file didn't parse, which the linter reports as a fatal diagnostic for the agent.
function checkFormatter(label, formatted, diagnostics) {
  if (formatted.status === 0 || diagnostics.some(({ fatal }) => fatal)) return;
  const output = [formatted.stderr, formatted.stdout]
    .filter(Boolean)
    .join("\n");
  throw new Error(`${label} exited with code ${formatted.status}:\n${output}`);
}
const UNMATCHED_FLAG = "--no-error-on-unmatched-pattern";
// linter-args.ts oxlintIgnoredFileArgs (v7), from `cwd`.
const oxlintIgnoredFileArgs = (files, cwd) =>
  files.length > 0 && files.every((file) => existsSync(resolve(cwd, file)))
    ? [UNMATCHED_FLAG]
    : [];
// linter-args.ts isOxlintReporterArg (mirrored from v7 on; no topic before passed a reporter).
const isOxlintReporterArg = (flag, previous) =>
  flag.startsWith("-f") ||
  flag === "--format" ||
  flag.startsWith("--format=") ||
  ((previous === "-f" || previous === "--format") && !flag.startsWith("-"));
const withoutOxlintReporter = (flags) =>
  flags.filter((flag, i) => !isOxlintReporterArg(flag, flags[i - 1]));

/**
 * linters.ts runOxlintPass at v7, with Oxlint's own tools and no Vite+ setup (see oxlintPass, which
 * calls it for that revision). `files` is what fixAndCollect was given, or verify's one file.
 */
function oxlintPassV7({ cwd, files, config, fmtConfig, passthrough }) {
  const lintFlags = passthrough.filter((arg) => arg !== "--unsafe");
  const targets = toTargets(files, ".");
  const lint = (flags) =>
    runPipedCommand(
      "oxlint",
      oxlintBin,
      [
        "-c",
        config,
        "--disable-nested-config",
        ...flags,
        ...oxlintIgnoredFileArgs(files, cwd),
        ...targets,
      ],
      cwd
    );
  const fixFlags = [
    passthrough.includes("--unsafe") ? "--fix-dangerously" : "--fix",
    ...lintFlags,
  ];
  if (lint(fixFlags).status !== 0) lint(fixFlags);
  const formatted = formatWithOxfmt({ cwd, files, fmtConfig });
  const run = lint([...withoutOxlintReporter(lintFlags), "-f", "json"]);
  const diagnostics = parseOxlintDiagnostics(
    run.stdout,
    run.stderr,
    run.status
  );
  checkFormatter("oxfmt", formatted, diagnostics);
  return { diagnostics, stdout: run.stdout };
}
const formatWithOxfmt = ({ cwd, files, fmtConfig }) =>
  runPipedCommand(
    "oxfmt",
    oxfmtBin,
    ["-c", fmtConfig, "--write", UNMATCHED_FLAG, ...toTargets(files, ".")],
    cwd
  );
/** The Oxlint adapter's retryFormatting (v7), for a run that handed over a file that didn't parse. */
const retryOxfmt = ({ cwd, files = [], fmtConfig }) =>
  checkFormatter("oxfmt", formatWithOxfmt({ cwd, files, fmtConfig }), []);

/**
 * linters.ts runOxlintPass: `oxlint --fix` (from v5, a second time when the first exits non-zero),
 * `oxfmt --write`, then `oxlint -f json` on the same targets, from `cwd`. `config` and `fmtConfig`
 * are passed with -c (Ultracite finds the project's own). As in linters.ts, an `--unsafe` in
 * `passthrough` turns `--fix` into `--fix-dangerously`, and the rest of the passthrough goes to
 * both Oxlint runs (added with the react-effects topic; the default, none, gives the commands
 * every earlier topic ran). Returns the diagnostics and the raw report.
 */
function oxlintPass({ cwd, files = [], config, fmtConfig, passthrough = [] }) {
  if (atLeastV7())
    return oxlintPassV7({ cwd, files, config, fmtConfig, passthrough });
  const hasUnsafe = passthrough.includes("--unsafe");
  const filtered = passthrough.filter((arg) => arg !== "--unsafe");
  const targets = toTargets(files, ".");
  const ox = ["-c", config, "--disable-nested-config"];
  const fixArgs = [
    ...ox,
    hasUnsafe ? "--fix-dangerously" : "--fix",
    ...filtered,
    ...targets,
  ];
  // v5 (af73526d): a fix pass that reports anything is followed by a second, before oxfmt.
  if (
    runPipedCommand("oxlint", oxlintBin, fixArgs, cwd).status !== 0 &&
    atLeastV5()
  ) {
    runPiped("oxlint", oxlintBin, fixArgs, cwd);
  }
  runPiped("oxfmt", oxfmtBin, ["-c", fmtConfig, "--write", ...targets], cwd);
  const stdout = runPiped(
    "oxlint",
    oxlintBin,
    [...ox, ...filtered, "-f", "json", ...targets],
    cwd
  );
  return { diagnostics: parseOxlintDiagnostics(stdout), stdout };
}

// ---------------------------------------------------------------- Biome (linters.ts)

function biomeDiagnosticFile(diagnostic) {
  const diagnosticPath = diagnostic.location?.path;
  if (typeof diagnosticPath === "string") {
    return diagnosticPath;
  }
  return diagnosticPath?.file ?? null;
}
// The group can contain digits: `lint/a11y/useAltText`.
const BIOME_RULE_CATEGORY_RE =
  /^(?<kind>lint|assist)\/[a-zA-Z0-9]+\/(?<rule>[a-zA-Z]+)$/u;
const UPPERCASE_RE = /[A-Z]/gu;
function parseBiomeRuleCategory(category) {
  const groups = BIOME_RULE_CATEGORY_RE.exec(category)?.groups;
  return groups?.kind && groups.rule
    ? { kind: groups.kind, rule: groups.rule }
    : null;
}
function biomeRuleUrl(category) {
  const parsed = parseBiomeRuleCategory(category);
  if (!parsed) {
    return undefined;
  }
  const slug = parsed.rule.replaceAll(
    UPPERCASE_RE,
    (letter) => `-${letter.toLowerCase()}`
  );
  const section = parsed.kind === "lint" ? "linter/rules" : "assist/actions";
  return `https://biomejs.dev/${section}/${slug}`;
}
const BIOME_HEADING_RE = /^\S/u;
function parseBiomeExplainDescription(output) {
  const lines = output.split("\n");
  const start = lines.findIndex((line) => line.trim() === "Description");
  if (start === -1) {
    return undefined;
  }
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => BIOME_HEADING_RE.test(line));
  const description = (end === -1 ? rest : rest.slice(0, end))
    .map((line) => line.trim())
    .join("\n")
    .trim();
  return description || undefined;
}
const biomeRuleHelp = new Map();
function explainBiomeRule(category) {
  const cached = biomeRuleHelp.get(category);
  const parsed = parseBiomeRuleCategory(category);
  if (cached !== undefined || !parsed) {
    // v4 (d0219d34): null marks a rule biome explain couldn't describe. Earlier revisions never
    // store null, so for them this is `cached` as before.
    return cached ?? undefined;
  }
  const result = spawnSync(
    process.execPath,
    [biomeBin, "explain", parsed.rule],
    {
      encoding: "utf8",
    }
  );
  const help =
    result.status === 0
      ? parseBiomeExplainDescription(String(result.stdout ?? ""))
      : undefined;
  if (atLeastV4()) {
    biomeRuleHelp.set(category, help ?? null);
  } else if (help !== undefined) {
    biomeRuleHelp.set(category, help);
  }
  return help;
}

// linters.ts isBiomeFileError (v9): what Biome couldn't process, not code to fix.
const isBiomeFileError = (category) =>
  category === "check" ||
  category.startsWith("fs/") ||
  category.startsWith("internalError/");
// `status` is read from v9 on: Biome failing on nothing but such files couldn't run.
function parseBiomeDiagnostics(stdout, stderr = "", status = 0) {
  const parsed = parseJsonOutput("biome", stdout, stderr);
  const diagnostics = [];
  const fileErrors = [];
  for (const diagnostic of parsed.diagnostics ?? []) {
    const file = biomeDiagnosticFile(diagnostic);
    const category = diagnostic.category ?? "biome";
    if (atLeastV9() && isBiomeFileError(category)) {
      fileErrors.push(
        [file, diagnostic.message].filter(Boolean).join(": ") || category
      );
      continue;
    }
    // An internal error (internalError/io for a file Biome can't write) isn't a lint issue.
    if (!file || category.startsWith("internalError/")) {
      continue;
    }
    diagnostics.push({
      column: diagnostic.location?.start?.column ?? 1,
      fatal: category === "parse",
      file,
      help: explainBiomeRule(category),
      line: diagnostic.location?.start?.line ?? 1,
      message: diagnostic.message ?? "",
      raw: diagnostic,
      rule: category,
      severity: diagnostic.severity ?? "error",
      url: biomeRuleUrl(category),
    });
  }
  if (diagnostics.length === 0 && status !== 0 && fileErrors.length > 0) {
    throw new Error(`biome couldn't run:\n\n${fileErrors.join("\n")}`);
  }
  return diagnostics;
}

/**
 * linters.ts runBiomePass: `biome check --write --no-errors-on-unmatched [passthrough]
 * --reporter=json` on the targets, from `cwd` (`passthrough`, such as `--unsafe`, added with the
 * react-effects topic; none by default). Biome finds its config at the root of `cwd`, as in a
 * project, unless `configDir` is passed with --config-path (then project files such as
 * package.json are looked up next to the config, not in `cwd`). Ultracite's
 * findUnresolvableBiomeConfig check has nothing to check here.
 */
function biomePass({ cwd, files = [], configDir = null, passthrough = [] }) {
  const { status, stdout, stderr } = runPipedCommand(
    "biome",
    biomeBin,
    [
      "check",
      "--write",
      "--no-errors-on-unmatched",
      ...(configDir ? [`--config-path=${configDir}`] : []),
      // v7 (078e4f75): Biome takes one reporter, and the parser needs the JSON one.
      ...(atLeastV7()
        ? passthrough.filter(
            (flag, i) =>
              flag !== "--reporter" &&
              !flag.startsWith("--reporter=") &&
              (passthrough[i - 1] !== "--reporter" || flag.startsWith("-"))
          )
        : passthrough),
      "--reporter=json",
      ...toTargets(files, "./"),
    ],
    cwd
  );
  return {
    diagnostics: parseBiomeDiagnostics(stdout, stderr, status),
    stdout,
  };
}

// ---------------------------------------------------------------- ESLint (linters.ts, linter-args.ts)

const binOf = (pkg, rel) =>
  join(dirname(require.resolve(`${pkg}/package.json`, { paths: [CLI] })), rel);
// ESLint, Prettier and Stylelint as `ultracite init --linter eslint` installs them: packages/cli's.
const eslintBin = binOf("eslint", "bin/eslint.js");
const prettierBin = binOf("prettier", "bin/prettier.cjs");
const stylelintBin = binOf("stylelint", "bin/stylelint.mjs");

// linter-args.ts STYLE_FILE_GLOB and toStylelintTargets: Stylelint gets the style files, and a
// style-scoped glob for each directory (the project root when no files are given). `cwd` stands in
// for the CLI's process.cwd(), the project root, when a target is checked for being a directory.
const STYLE_FILE_GLOB = "**/*.{css,scss,less}";
const styleExtensions = [".css", ".scss", ".less"];
const GLOB_SPECIAL_CHARS_RE = /[!()*+?@[\]{|}]/gu;
const escapeGlobPath = (dir) =>
  dir.replaceAll(GLOB_SPECIAL_CHARS_RE, String.raw`\$&`);
const hasExtension = (file, extensions) => {
  const lowered = file.toLowerCase();
  return extensions.some((extension) => lowered.endsWith(extension));
};
const isDirectory = (file, cwd) => {
  try {
    return statSync(resolve(cwd, file)).isDirectory();
  } catch {
    return false;
  }
};
// linter-args.ts (v4): a glob is expanded when it doesn't exist as a path (800bc5d6, 3c0aef12),
// with fast-glob from packages/cli as the CLI does, from `cwd`.
const GLOB_CHARS_RE = /[*?[\]{}]/u;
const GLOB_EXPANSION_IGNORES = ["**/node_modules/**", "**/.git/**"];
const isGlobPattern = (arg) => GLOB_CHARS_RE.test(arg);
const isUnexpandedGlob = (file, cwd) =>
  isGlobPattern(file) && !existsSync(resolve(cwd, file));
let fastGlob = null;
const matchGlob = (file, cwd) => {
  fastGlob ??= require(require.resolve("fast-glob", { paths: [CLI] }));
  return fastGlob
    .sync(file, { cwd, dot: true, ignore: GLOB_EXPANSION_IGNORES })
    .toSorted();
};
const isFile = (file, cwd) => {
  try {
    return statSync(resolve(cwd, file)).isFile();
  } catch {
    return false;
  }
};
function toStylelintTargets(files, cwd) {
  if (files.length === 0) {
    return [STYLE_FILE_GLOB];
  }
  const targets = [];
  for (const file of files) {
    if (hasExtension(file, styleExtensions)) {
      targets.push(file);
      continue;
    }
    // v4 (4a32ea73, 6c29ae8c): a glob that names no style extension is expanded and its style
    // files kept; a target with no extension is a directory unless it's a file on disk.
    if (atLeastV4()) {
      if (isUnexpandedGlob(file, cwd)) {
        targets.push(
          ...matchGlob(file, cwd).filter((f) =>
            hasExtension(f, styleExtensions)
          )
        );
        continue;
      }
      if (
        isDirectory(file, cwd) ||
        (extname(file) === "" && !isFile(file, cwd))
      ) {
        const base = file.replace(/\/+$/u, "");
        targets.push(
          base === "." || base === ""
            ? STYLE_FILE_GLOB
            : `${escapeGlobPath(base)}/${STYLE_FILE_GLOB}`
        );
      }
      continue;
    }
    // (The CLI also turns Windows separators into `/` here.)
    if (extname(file) === "" || isDirectory(file, cwd)) {
      const base = file.replace(/\/+$/u, "");
      targets.push(
        base === "." || base === ""
          ? STYLE_FILE_GLOB
          : `${escapeGlobPath(base)}/${STYLE_FILE_GLOB}`
      );
    }
  }
  return targets;
}

/** linter-args.ts eslintIgnoredFileArgs, with no passthrough. */
const eslintIgnoredFileArgs = (files) =>
  files.length > 0
    ? ["--no-warn-ignored", ...(atLeastV7() ? [UNMATCHED_FLAG] : [])]
    : [];

/**
 * linters.ts parseEslintDiagnostics: the json-with-metadata report, each rule's help and URL from
 * the docs in its meta. ESLint names files by absolute path.
 */
function parseEslintDiagnostics(stdout, stderr = "") {
  const parsed = parseJsonOutput("eslint", stdout, stderr);
  const rulesMeta = parsed.metadata?.rulesMeta ?? {};
  const diagnostics = [];
  for (const result of Array.isArray(parsed.results) ? parsed.results : []) {
    if (!result.filePath) {
      continue;
    }
    for (const message of result.messages ?? []) {
      const docs = message.ruleId ? rulesMeta[message.ruleId]?.docs : undefined;
      diagnostics.push({
        column: message.column ?? 1,
        fatal: message.fatal === true,
        file: result.filePath,
        help: docs?.description,
        line: message.line ?? 1,
        message: message.message ?? "",
        raw: message,
        rule: message.ruleId ?? "eslint",
        severity: message.severity === 2 ? "error" : "warning",
        url: docs?.url,
      });
    }
  }
  return diagnostics;
}

/**
 * linters.ts runEslintPass with no passthrough: `eslint --fix`, `stylelint --fix
 * --allow-empty-input` on the style targets (skipped when there are none, as for one .ts file),
 * `prettier --write`, then `eslint -f json-with-metadata`, on the same targets, from `cwd`. The
 * configs are passed with --config (Ultracite's tools find the project's own: the files `ultracite
 * init` writes, which import `ultracite/...`). Returns the diagnostics, the raw report and each
 * step's exit status.
 */
function eslintPass({
  cwd,
  files = [],
  config,
  prettierConfig,
  stylelintConfig,
}) {
  const targets = toTargets(files, ".");
  const ignoredFileArgs = eslintIgnoredFileArgs(files);
  const es = ["--config", config];
  const steps = {};
  const outputs = {};
  const run = (step, label, bin, args) => {
    const result = spawnSync(process.execPath, [bin, ...args], {
      cwd,
      encoding: "utf8",
      maxBuffer: PIPED_MAX_BUFFER,
    });
    if (result.error) {
      throw new Error(`Failed to run ${label}: ${result.error.message}`);
    }
    if (result.status === null) {
      throw new Error(
        `${label} was killed by signal ${result.signal ?? "unknown"}`
      );
    }
    steps[step] = result.status;
    outputs[step] = {
      status: result.status,
      stderr: String(result.stderr ?? ""),
      stdout: String(result.stdout ?? ""),
    };
    return outputs[step].stdout;
  };
  run("eslint --fix", "eslint", eslintBin, [
    ...es,
    "--fix",
    ...ignoredFileArgs,
    ...targets,
  ]);
  const stylelintTargets = toStylelintTargets(files, cwd);
  if (stylelintTargets.length > 0) {
    run("stylelint --fix", "stylelint", stylelintBin, [
      "--config",
      stylelintConfig,
      "--fix",
      "--allow-empty-input",
      ...stylelintTargets,
    ]);
  }
  run("prettier --write", "prettier", prettierBin, [
    "--config",
    prettierConfig,
    "--write",
    // v7 (078e4f75): as in the plain fix flow.
    ...(atLeastV7() ? ["--ignore-unknown"] : []),
    ...targets,
  ]);
  const stdout = run("eslint -f json-with-metadata", "eslint", eslintBin, [
    ...es,
    ...ignoredFileArgs,
    "-f",
    "json-with-metadata",
    ...targets,
  ]);
  const diagnostics = parseEslintDiagnostics(
    stdout,
    outputs["eslint -f json-with-metadata"].stderr
  );
  if (atLeastV7())
    checkFormatter("prettier", outputs["prettier --write"], diagnostics);
  return { diagnostics, stdout, steps };
}

// ---------------------------------------------------------------- sonarjs.ts

/**
 * sonarjs.ts assertAgentDiagnostics (v7): a report that holds one of SonarJS's rules stops the run
 * before an agent sees it. No topic at this revision loads the plugin, so it never does.
 */
function assertAgentDiagnostics(diagnostics) {
  if (
    diagnostics.some(
      ({ rule, url }) =>
        rule.startsWith("sonarjs/") ||
        rule.startsWith("eslint-plugin-sonarjs/") ||
        url?.startsWith("https://sonarsource.github.io/rspec/")
    )
  )
    throw new Error("the lint configuration uses SonarJS; the run stops here");
}

// ---------------------------------------------------------------- index.ts and diff.ts

/** index.ts groupByFile: one group per file, in path order. */
function groupByFile(diagnostics) {
  const groups = new Map();
  for (const diagnostic of diagnostics) {
    const issues = groups.get(diagnostic.file);
    if (issues) {
      issues.push(diagnostic);
      continue;
    }
    groups.set(diagnostic.file, [diagnostic]);
  }
  return [...groups.entries()]
    .map(([file, issues]) => ({ file, issues }))
    .toSorted((a, b) => a.file.localeCompare(b.file));
}

/**
 * index.ts verifySafely: a missing file is a failed verification; otherwise the adapter's verify
 * pass, keeping only this file's diagnostics. `verify(file)` is the topic's adapter pass; `cwd` is
 * the project root a relative path resolves from (ESLint's paths are absolute, and resolve to
 * themselves; added with the sort-keys topic, the same as join for a relative path).
 */
function verifySafely(verify, file, cwd) {
  if (!existsSync(resolve(cwd, file))) {
    return { error: "the file no longer exists.", remaining: null };
  }
  if (atLeastV7()) return verifySafelyV7(verify, file, cwd);
  try {
    const allRemaining = verify(file);
    const ownFile = allRemaining.filter(
      (diagnostic) => diagnostic.file === file
    );
    // v3 (and v4): what recordSourceLines returns is what's matched and handed over.
    const remaining = atLeastV3() ? recordSourceLinesV3(ownFile, cwd) : ownFile;
    if (revision() === "v2") {
      recordSourceLines(remaining, cwd);
    }
    return { error: null, remaining };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : String(error),
      remaining: null,
    };
  }
}

/** index.ts verifySafely (v7) once the file is there: a report an agent mustn't see ends the run. */
function verifySafelyV7(verify, file, cwd) {
  let allRemaining;
  try {
    allRemaining = verify(file);
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : String(error),
      remaining: null,
    };
  }
  assertAgentDiagnostics(allRemaining);
  const remaining = recordSourceLinesV3(
    allRemaining.filter((diagnostic) => diagnostic.file === file),
    cwd
  );
  return { error: null, remaining };
}

/** diff.ts: diagnostics are matched by rule and message only (spans shift with any edit). */
const diagnosticKey = (diagnostic) =>
  `${diagnostic.rule}\u0000${diagnostic.message}`;

/**
 * diff.ts partitionByRemaining: `cleared` and `still` are originals, `introduced` and
 * `stillReported` are the fresh reports (with current line numbers).
 */
function partitionByRemainingV1(original, remaining) {
  const unmatched = new Map();
  for (const diagnostic of original) {
    const key = diagnosticKey(diagnostic);
    const group = unmatched.get(key);
    if (group) {
      group.push(diagnostic);
      continue;
    }
    unmatched.set(key, [diagnostic]);
  }
  const matched = new Set();
  const introduced = [];
  const stillReported = [];
  for (const diagnostic of remaining) {
    const match = unmatched.get(diagnosticKey(diagnostic))?.shift();
    if (match) {
      matched.add(match);
      stillReported.push(diagnostic);
      continue;
    }
    introduced.push(diagnostic);
  }
  return {
    cleared: original.filter((diagnostic) => !matched.has(diagnostic)),
    introduced,
    still: original.filter((diagnostic) => matched.has(diagnostic)),
    stillReported,
  };
}

// diff.ts (v2). The text of the line each diagnostic was reported on, as the file stood when the
// linter ran, kept beside the diagnostics. `cwd` is the project root a relative path resolves from.
const sourceLines = new WeakMap();
function recordSourceLines(diagnostics, cwd) {
  const files = new Map();
  for (const diagnostic of diagnostics) {
    let lines = files.get(diagnostic.file);
    if (!lines) {
      try {
        lines = readFileSync(resolve(cwd, diagnostic.file), "utf8").split(
          /\r?\n/u
        );
      } catch {
        lines = [];
      }
      files.set(diagnostic.file, lines);
    }
    const text = lines[diagnostic.line - 1]?.trim();
    if (text) {
      sourceLines.set(diagnostic, text);
    }
  }
}
const NUMBER_RE = /\b\d+(?:\.\d+)?\b/gu;
const diagnosticKeyV2 = (diagnostic) =>
  `${diagnostic.rule}\u0000${diagnostic.message.replaceAll(NUMBER_RE, "#")}`;
function groupByKey(diagnostics) {
  const groups = new Map();
  for (const diagnostic of diagnostics) {
    const key = diagnosticKeyV2(diagnostic);
    const group = groups.get(key);
    if (group) {
      group.push(diagnostic);
      continue;
    }
    groups.set(key, [diagnostic]);
  }
  return groups;
}
function pairGroup(originals, fresh) {
  const pairs = new Map();
  const unpaired = new Set(originals);
  for (const report of fresh) {
    const text = sourceLines.get(report);
    const match =
      text === undefined
        ? undefined
        : [...unpaired].find((original) => sourceLines.get(original) === text);
    if (match) {
      unpaired.delete(match);
      pairs.set(report, match);
    }
  }
  for (const report of fresh) {
    const [match] = unpaired;
    if (!match) {
      break;
    }
    if (!pairs.has(report)) {
      unpaired.delete(match);
      pairs.set(report, match);
    }
  }
  return pairs;
}
/**
 * diff.ts partitionByRemaining (v2). A diagnostic read back from a committed JSON file has no
 * recorded source line, so a re-measurement pairs reports of one rule and message in file order;
 * the number-free key applies either way.
 */
function partitionByRemainingV2(original, remaining) {
  const originalGroups = groupByKey(original);
  const pairs = new Map();
  for (const [key, fresh] of groupByKey(remaining)) {
    for (const [report, match] of pairGroup(
      originalGroups.get(key) ?? [],
      fresh
    )) {
      pairs.set(report, match);
    }
  }
  const matched = new Set(pairs.values());
  return {
    cleared: original.filter((diagnostic) => !matched.has(diagnostic)),
    introduced: remaining.filter((diagnostic) => !pairs.has(diagnostic)),
    still: original.filter((diagnostic) => matched.has(diagnostic)),
    stillReported: remaining.filter((diagnostic) => pairs.has(diagnostic)),
  };
}
// diff.ts (v3), at 9743dfcb. Copied function by function; `cwd` is the project root a relative
// path resolves from (the CLI reads it relative to process.cwd(), the project root). Line and
// column spans shift as soon as the agent edits the file, so a diagnostic is matched by its rule and
// message, and reports of one rule and message are told apart by the file each linter run read.
const LINE_BREAK_RE_V3 = /\r?\n/u;
const POSITION_RE = /(?<=\b(?:line|column|col)\s+)\d+\b|\b\d+(?=\s+times\b)/giu;
const LIMIT_RULE_RE =
  /(?:^|\/)(?:(?:jsx-)?max-[\w-]+|(?:[\w-]+-)?complexity|nested-control-flow|noExcessive\w+|useMax\w+)$/u;
const KEY_SEPARATOR = "\u0000";
// The file each diagnostic was reported in ({ lines, unique }), beside the diagnostics.
const snapshotsV3 = new WeakMap();
// Every snapshot taken of a file, so they can be let go once it's fixed.
const snapshotsByFileV3 = new Map();
// Where each report whose file is read later was ({ around, line }), until recordSourceLines.
const fingerprintsV3 = new WeakMap();
const readLinesV3 = (file, cwd) => {
  try {
    return readFileSync(resolve(cwd, file), "utf8")
      .split(LINE_BREAK_RE_V3)
      .map((line) => line.trim());
  } catch {
    return [];
  }
};
function uniqueLines(snapshot) {
  if (snapshot.unique) return snapshot.unique;
  const unique = new Map();
  const seen = new Set();
  for (const [index, line] of snapshot.lines.entries()) {
    if (seen.has(line)) {
      unique.delete(line);
    } else if (line) {
      seen.add(line);
      unique.set(line, index);
    }
  }
  snapshot.unique = unique;
  return unique;
}
const linesAround = (lines, index) =>
  [lines[index - 1] ?? "", lines[index] ?? "", lines[index + 1] ?? ""].join(
    KEY_SEPARATOR
  );
function fingerprintAt(lines, index) {
  const around = linesAround(lines, index);
  const start = (lines[index - 1] ?? "").length + KEY_SEPARATOR.length;
  return {
    around,
    line: around.slice(start, start + (lines[index] ?? "").length),
  };
}
function placeLines(lines) {
  const places = new Map();
  for (const index of lines.keys()) {
    const around = linesAround(lines, index);
    places.set(around, places.has(around) ? undefined : index);
  }
  return places;
}
function findLine(snapshot, index, { around, line }, places) {
  if (linesAround(snapshot.lines, index) === around) return index;
  const moved = places().get(around);
  if (moved !== undefined) return moved;
  if ((snapshot.lines[index] ?? "") === line) return index;
  return uniqueLines(snapshot).get(line);
}
/** diff.ts fingerprintSources: for reports whose file is read later than the linter ran. */
function fingerprintSources(diagnostics, cwd) {
  const files = new Map();
  for (const diagnostic of diagnostics) {
    const lines =
      files.get(diagnostic.file) ?? readLinesV3(diagnostic.file, cwd);
    files.set(diagnostic.file, lines);
    fingerprintsV3.set(diagnostic, fingerprintAt(lines, diagnostic.line - 1));
  }
}
/**
 * diff.ts recordSourceLines: remembers the file behind each diagnostic and returns the diagnostics
 * to match and hand over (a fingerprinted report an edit moved comes back as a copy on the line
 * it's on now). `textOf(file)`, when given, supplies a file's text instead of reading it (the
 * harness's re-measurement, from the committed copy of the file as that linter run read it).
 */
function recordSourceLinesV3(diagnostics, cwd, textOf = null) {
  const files = new Map();
  const places = new Map();
  const snapshotOf = (file) => {
    const read = files.get(file);
    if (read) return read;
    const snapshot = {
      lines: textOf
        ? String(textOf(file) ?? "")
            .split(LINE_BREAK_RE_V3)
            .map((line) => line.trim())
        : readLinesV3(file, cwd),
    };
    const taken = snapshotsByFileV3.get(file) ?? [];
    files.set(file, snapshot);
    taken.push(snapshot);
    snapshotsByFileV3.set(file, taken);
    return snapshot;
  };
  const placesOf = (snapshot) => {
    const placed = places.get(snapshot) ?? placeLines(snapshot.lines);
    places.set(snapshot, placed);
    return placed;
  };
  return diagnostics.map((diagnostic) => {
    const snapshot = snapshotOf(diagnostic.file);
    const fingerprint = fingerprintsV3.get(diagnostic);
    const index = diagnostic.line - 1;
    fingerprintsV3.delete(diagnostic);
    const line = fingerprint
      ? findLine(snapshot, index, fingerprint, () => placesOf(snapshot))
      : index;
    if (line === undefined) return diagnostic;
    const current =
      line === index ? diagnostic : { ...diagnostic, line: line + 1 };
    snapshotsV3.set(current, snapshot);
    return current;
  });
}
/** diff.ts releaseSourceLines: lets go of every snapshot of a file. */
function releaseSourceLines(file) {
  for (const snapshot of snapshotsByFileV3.get(file) ?? []) {
    snapshot.lines = [];
    snapshot.unique = undefined;
  }
  snapshotsByFileV3.delete(file);
}
const sourceLineV3 = (diagnostic) =>
  snapshotsV3.get(diagnostic)?.lines[diagnostic.line - 1] || undefined;
function diagnosticKeyV3(diagnostic) {
  const message = diagnostic.message.replaceAll(
    LIMIT_RULE_RE.test(diagnostic.rule) ? NUMBER_RE : POSITION_RE,
    "#"
  );
  return `${diagnostic.rule}${KEY_SEPARATOR}${message}`;
}
const looseKeyV3 = (diagnostic) =>
  `${diagnostic.rule}${KEY_SEPARATOR}${diagnostic.message.replaceAll(NUMBER_RE, "#")}`;
function groupByKeyV3(diagnostics, keyOf) {
  const groups = new Map();
  for (const diagnostic of diagnostics) {
    const key = keyOf(diagnostic);
    const group = groups.get(key);
    if (group) {
      group.push(diagnostic);
      continue;
    }
    groups.set(key, [diagnostic]);
  }
  return groups;
}
function anchorPositions(before, after) {
  const beforeLines = uniqueLines(before);
  const afterLines = uniqueLines(after);
  return before.lines.map((line) =>
    beforeLines.has(line) ? afterLines.get(line) : undefined
  );
}
function lineWindow(original, after, anchors) {
  const before = snapshotsV3.get(original);
  const index = original.line - 1;
  if (
    !before ||
    index < 0 ||
    index >= before.lines.length ||
    LIMIT_RULE_RE.test(original.rule)
  )
    return null;
  const positions = anchors.get(before) ?? anchorPositions(before, after);
  anchors.set(before, positions);
  const lower =
    positions.findLast(
      (position, line) => line < index && position !== undefined
    ) ?? -1;
  const upper =
    positions.find(
      (position, line) => line > index && position !== undefined
    ) ?? after.lines.length;
  const hasCode = after.lines.some(
    (line, position) => position > lower && position < upper && line !== ""
  );
  return hasCode ? { lower, upper } : null;
}
function placeOriginals(originals, reports) {
  const [firstReport] = reports;
  const after = firstReport ? snapshotsV3.get(firstReport) : undefined;
  const anchors = new Map();
  return originals.map((original) => {
    const window = after ? lineWindow(original, after, anchors) : null;
    const place =
      window &&
      ((report) =>
        snapshotsV3.get(report) === after &&
        window.lower < report.line - 1 &&
        report.line - 1 < window.upper);
    return [original, place];
  });
}
function pairGroupV3(originals, fresh) {
  // v9 (2f5bf4ef): lines that read alike are told apart by their place first.
  const pairs = atLeastV9() ? pairOnSameLine(originals, fresh) : new Map();
  const matched = new Set(pairs.values());
  const pair = (report, original) => {
    pairs.set(report, original);
    matched.add(original);
  };
  for (const report of fresh) {
    const text = pairs.has(report) ? undefined : sourceLineV3(report);
    const match =
      text === undefined
        ? undefined
        : originals.find(
            (original) =>
              !matched.has(original) && sourceLineV3(original) === text
          );
    if (match) pair(report, match);
  }
  const reports = fresh.filter((report) => !pairs.has(report));
  const open = placeOriginals(
    originals.filter((original) => !matched.has(original)),
    reports
  ).filter(([, place]) => place === null || reports.some(place));
  for (const [original, place] of open) {
    const report =
      place &&
      reports.find((candidate) => !pairs.has(candidate) && place(candidate));
    if (report) pair(report, original);
  }
  const rest = open.filter(([original]) => !matched.has(original));
  const unplaced = reports.filter((report) => !pairs.has(report));
  for (const [index, [original]] of rest.entries()) {
    const report = unplaced[index];
    if (!report) break;
    pair(report, original);
  }
  return pairs;
}
function pairOnSameLine(originals, fresh) {
  const pairs = new Map();
  for (const [original, place] of placeOriginals(originals, fresh)) {
    const text = sourceLineV3(original);
    const report =
      place &&
      text !== undefined &&
      fresh.find(
        (candidate) =>
          !pairs.has(candidate) &&
          place(candidate) &&
          sourceLineV3(candidate) === text
      );
    if (report) pairs.set(report, original);
  }
  return pairs;
}
function pairByKey(original, remaining, keyOf, pairing) {
  const originalGroups = groupByKeyV3(original, keyOf);
  const pairs = new Map();
  for (const [key, fresh] of groupByKeyV3(remaining, keyOf))
    for (const [report, match] of pairing(originalGroups.get(key) ?? [], fresh))
      pairs.set(report, match);
  return pairs;
}
/** diff.ts partitionByRemaining (v3). */
function partitionByRemainingV3(original, remaining) {
  const pairs = pairByKey(original, remaining, diagnosticKeyV3, pairGroupV3);
  const paired = new Set(pairs.values());
  const loosePairs = pairByKey(
    original.filter((diagnostic) => !paired.has(diagnostic)),
    remaining.filter((diagnostic) => !pairs.has(diagnostic)),
    looseKeyV3,
    pairOnSameLine
  );
  for (const [report, match] of loosePairs) pairs.set(report, match);
  const matched = new Set(pairs.values());
  return {
    cleared: original.filter((diagnostic) => !matched.has(diagnostic)),
    introduced: remaining.filter((diagnostic) => !pairs.has(diagnostic)),
    still: original.filter((diagnostic) => matched.has(diagnostic)),
    stillReported: remaining.filter((diagnostic) => pairs.has(diagnostic)),
  };
}

const partitionByRemaining = (original, remaining) => {
  if (atLeastV3()) return partitionByRemainingV3(original, remaining);
  return revision() === "v2"
    ? partitionByRemainingV2(original, remaining)
    : partitionByRemainingV1(original, remaining);
};

/**
 * index.ts toRetryIssues: what's still reported against what the previous attempt was given. A
 * file that no longer parses counts every diagnostic as still reported.
 */
function toRetryIssues(previous, remaining) {
  if (remaining.some((diagnostic) => diagnostic.fatal)) {
    return { introduced: [], still: remaining };
  }
  const { introduced, stillReported } = partitionByRemaining(
    previous,
    remaining
  );
  return { introduced, still: stillReported };
}

/**
 * index.ts attemptFileFix: whether Ultracite hands the file back for another attempt, and with
 * what. `issues` are the ones this attempt was given, `leftForReview` every attempt's
 * parseLeftForReview result so far. Returns the next attempt's RetryIssues (number them with
 * prompt.ts retryIssueOrder), or null for no retry: verification failed, the agent timed out, the
 * attempt limit was reached, or nothing is reported but what the agent left for review.
 */
function nextRetry({
  issues,
  remaining,
  leftForReview,
  timedOut,
  attempt,
  maxAttempts,
}) {
  if (remaining === null || timedOut || attempt >= maxAttempts) {
    return null;
  }
  const { introduced: unresolved } = partitionByRemaining(
    leftForReview.flatMap((entry) => entry.issues),
    remaining
  );
  if (unresolved.length === 0) {
    return null;
  }
  return toRetryIssues(issues, unresolved);
}

/** run-agent.ts: the agent's final message is its stdout, trimmed, keeping the tail. */
function agentOutput(stdout, outputCap) {
  return stdout.trim().slice(-outputCap);
}

const MS_PER_MINUTE = 60_000;
const STDERR_NOTE_LENGTH = 200;
function buildFailureNote(agentLabel, { stderr, timedOut }, timeoutMs) {
  if (timedOut) {
    return `${agentLabel} timed out after ${timeoutMs / MS_PER_MINUTE} minutes.`;
  }
  const stderrTail = stderr.trim().slice(-STDERR_NOTE_LENGTH);
  return `${agentLabel} exited with an error${stderrTail ? `: ${stderrTail}` : "."}`;
}

/** index.ts describeLeftForReview: the line for one attempt's issues left for a person. */
function describeLeftForReview(agentLabel, { explanation, issues }) {
  const summary = `${agentLabel} left ${issues.length} issue${issues.length === 1 ? "" : "s"} for you to decide`;
  return explanation ? `${summary}:\n${explanation}` : `${summary}.`;
}

/**
 * index.ts fixFileGroup for the first file of a run (nothing cleared earlier) and runAgentFix's
 * outro: what Ultracite prints for the file once the retry loop ends. `issues` are the diagnostics
 * handed over on the first attempt, `agentResult` the last attempt's ({ ok, stderr, timedOut }),
 * `verified` the last verifySafely result, `leftForReview` every attempt's parseLeftForReview
 * result ({ explanation, issues }; only the count of issues is read). `notes` ends with one entry
 * per attempt that left issues for review; Ultracite prints the others on one line and each of
 * those on lines of its own.
 */

// index.ts (v2) describeFinalMessage: the end of the last attempt's final message.
const AGENT_MESSAGE_MAX_LINES = 8;
const AGENT_MESSAGE_MAX_LENGTH = 800;
const AGENT_MESSAGE_MAX_OPENING_LENGTH = 500;
/** index.ts (v9, ae74959f): the first line and the end, cut in between when that leaves anything out. */
function describeFinalMessageV9(agentLabel, message) {
  const lines = message.split("\n").filter((line) => line.trim().length > 0);
  const text = lines.join("\n");
  const end = lines
    .slice(-AGENT_MESSAGE_MAX_LINES)
    .join("\n")
    .slice(-AGENT_MESSAGE_MAX_LENGTH);
  const [firstLine = ""] = text.slice(0, -end.length).split("\n");
  const opening = firstLine.slice(0, AGENT_MESSAGE_MAX_OPENING_LENGTH);
  if (`${opening}${end}` === text || `${opening}\n${end}` === text)
    return `${agentLabel} said:\n${text}`;
  return `${agentLabel} said:\n${opening}\n… ${end.trimStart()}`;
}
function describeFinalMessage(agentLabel, message) {
  if (atLeastV9()) return describeFinalMessageV9(agentLabel, message);
  const lines = message.split("\n").filter((line) => line.trim().length > 0);
  const kept = lines.slice(-AGENT_MESSAGE_MAX_LINES).join("\n");
  const capped = kept.slice(-AGENT_MESSAGE_MAX_LENGTH).trimStart();
  const cut =
    lines.length > AGENT_MESSAGE_MAX_LINES ||
    kept.length > AGENT_MESSAGE_MAX_LENGTH;
  return `${agentLabel} said:\n${cut ? "… " : ""}${capped}`;
}

/**
 * How many of the issues the agent left for review are still reported (index.ts fixFileGroup, v2).
 * A run's meta.json keeps each left issue as "<rule> L<line>", not the diagnostic, so a
 * re-measurement counts by rule: for each rule, the smaller of the issues left and the reports
 * remaining. Diagnostics are partitioned as index.ts does.
 */
function leftStillReported(leftIssues, remaining) {
  if (leftIssues.every((issue) => typeof issue !== "string")) {
    return partitionByRemaining(leftIssues, remaining).stillReported.length;
  }
  const count = (names) => {
    const counts = new Map();
    for (const name of names) {
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return counts;
  };
  const leftByRule = count(
    leftIssues.map((issue) =>
      typeof issue === "string" ? issue.replace(/ L\d+$/u, "") : issue.rule
    )
  );
  const remainingByRule = count(remaining.map((d) => d.rule));
  let total = 0;
  for (const [rule, n] of leftByRule) {
    total += Math.min(n, remainingByRule.get(rule) ?? 0);
  }
  return total;
}

// `finalMessage` (v2 and v3): the last attempt's final message, or "" when that attempt left issues
// for review, as index.ts attemptFileFix passes it on.
function fileOutcome({
  agentLabel,
  issues,
  attempts,
  agentResult,
  verified,
  timeoutMs,
  leftForReview = [],
  finalMessage = "",
}) {
  const notes = [];
  if (!agentResult.ok) {
    notes.push(buildFailureNote(agentLabel, agentResult, timeoutMs));
  }
  if (attempts > 1) {
    notes.push(`Took ${attempts} attempts.`);
  }
  let fixed;
  let remaining;
  let cleared = [];
  if (verified.remaining === null) {
    notes.push(`Verification failed: ${verified.error}`);
    fixed = 0;
    remaining = issues.length;
  } else {
    const parseError = verified.remaining.find((d) => d.fatal);
    if (parseError) {
      notes.push(
        `The file no longer parses (line ${parseError.line}: ${parseError.message}).`
      );
      fixed = 0;
      remaining = Math.max(issues.length, verified.remaining.length);
    } else {
      const partition = partitionByRemaining(issues, verified.remaining);
      const introduced = partition.introduced.length;
      if (introduced > 0) {
        notes.push(
          `${introduced} new issue${introduced === 1 ? "" : "s"} reported after the fix.`
        );
      }
      ({ cleared } = partition);
      fixed = cleared.length;
      remaining = partition.still.length + introduced;
    }
  }
  for (const entry of leftForReview) {
    notes.push(describeLeftForReview(agentLabel, entry));
  }
  const outro = `Fixed ${fixed} of ${issues.length} issue${issues.length === 1 ? "" : "s"} with ${agentLabel}.`;
  if (!atLeastV2()) {
    return {
      fixed,
      remaining,
      notes,
      issueFixed: issues.map((issue) => cleared.includes(issue)),
      outro,
      exitCode: remaining > 0 ? 1 : 0,
    };
  }
  // v2: the final message goes after the left-for-review lines, and the outro counts the issues
  // the agent left that are still reported (none when verification failed or the file doesn't parse).
  if (finalMessage) {
    notes.push(describeFinalMessage(agentLabel, finalMessage));
  }
  const left =
    verified.remaining === null || verified.remaining.some((d) => d.fatal)
      ? 0
      : leftStillReported(
          leftForReview.flatMap((entry) => entry.issues),
          verified.remaining
        );
  return {
    fixed,
    left,
    remaining,
    notes,
    issueFixed: issues.map((issue) => cleared.includes(issue)),
    outro: `${outro}${left > 0 ? ` ${left} left for you to decide.` : ""}`,
    exitCode: remaining > 0 ? 1 : 0,
  };
}

const AGENT_LABELS = { claude: "Claude Code", codex: "Codex" };

module.exports = {
  AGENT_LABELS,
  agentOutput,
  biomeBin,
  biomePass,
  checkSources,
  contract,
  eslintBin,
  eslintPass,
  fileOutcome,
  groupByFile,
  oxfmtBin,
  oxlintBin,
  oxlintPass,
  parseBiomeDiagnostics,
  parseEslintDiagnostics,
  parseOxlintDiagnostics,
  prettierBin,
  stylelintBin,
  toStylelintTargets,
  nextRetry,
  partitionByRemaining,
  recordSourceLines,
  // v3 (diff.ts at 9743dfcb): recordSourceLines returns the diagnostics to match and hand over.
  recordSourceLinesV3,
  fingerprintSources,
  releaseSourceLines,
  revision,
  // v7: the check on every report, and the formatter's second chance after a parse error.
  assertAgentDiagnostics,
  retryOxfmt,
  // v4: the JS plugins the Oxlint adapter looks rule help up for.
  jsPluginPackages,
  toOxlintRuleName,
  verifySafely,
  // Exported with the filenames topic, whose own loop prints fixFileGroup's notes for every file of a
  // project (fileOutcome covers only the first). The functions are unchanged.
  buildFailureNote,
  describeFinalMessage,
  describeLeftForReview,
};
