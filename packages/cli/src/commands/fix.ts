import path from "node:path";
import process from "node:process";
import { stripVTControlCharacters } from "node:util";

import { log } from "@clack/prompts";
import { z } from "zod";

import { runAgentFix } from "../agent-fix";
import { getLinterAdapter } from "../agent-fix/linters";
import {
  findSonarNames,
  mentionsSonar,
  withoutSonar,
} from "../agent-fix/sonarjs";
import type { Diagnostic } from "../agent-fix/types";
import {
  assertBiomeConfigResolvable,
  UltraciteSetupError,
  detectToolchain,
} from "../config-resolution";
import type { HookReport } from "../hook-input";
import {
  eslintIgnoredFileArgs,
  oxlintIgnoredFileArgs,
  expandGlobTargets,
  normalizeFileArgs,
  toOxlintTargets,
  toStylelintTargets,
  UNSAFE_FLAG,
  withoutFixFlags,
} from "../linter-args";
import type { FixAgent } from "../linter-args";
import {
  assertBunCanLint,
  bunFileSelectionArgs,
  spawnBun,
} from "../linters/bun";
import { runVitePlusCheck } from "../linters/vite-plus-runner";
import {
  exitOnCommandFailure,
  LinterExitError,
  NO_LINTER_CONFIG_MESSAGE,
  runSteps,
  STYLELINT_MISSING_MESSAGE,
} from "../run-command";
import { spawnSync } from "../spawn-sync";
import type { SpawnSyncOptions, SpawnSyncResult } from "../spawn-sync";

// Claude Code, CodeBuddy, VS Code and Windsurf hand a post-edit hook's stderr
// to the agent when the hook exits with 2; any other non-zero code only shows
// the output to the user. A hook run that leaves problems behind exits with 2
// on those hosts so the agent sees them and fixes them next.
export const HOOK_FEEDBACK_EXIT_CODE = 2;

// What one tool printed in a hook run.
interface ToolOutput {
  failed: boolean;
  /** Whether the tool can run SonarJS: ESLint, Oxlint, `bun lint` or `vp`. */
  linter: boolean;
  text: string;
}

// Where a fix step's tools print: straight to the terminal, or, in a hook
// that reports to the agent, into a list, so that nothing reaches the agent
// before SonarJS's reports are out of it.
interface FixIo {
  collected?: ToolOutput[];
  stdio: "inherit" | "pipe";
}

// A project with a few thousand diagnostics prints more than the default
// output buffer holds, which would kill the captured pass.
const CAPTURE_MAX_BUFFER = 512 * 1024 * 1024;

const printed = (text: string | undefined): text is string =>
  text !== undefined && text.trim() !== "";

const collectOutput = (
  result: SpawnSyncResult,
  io: FixIo,
  { linter = false } = {}
) => {
  io.collected?.push({
    failed: result.status !== 0,
    linter,
    text: [result.stdout, result.stderr].filter(printed).join("\n"),
  });

  return result;
};

const toolOptions = ({ stdio }: FixIo): SpawnSyncOptions =>
  stdio === "pipe" ? { maxBuffer: CAPTURE_MAX_BUFFER, stdio } : { stdio };

const runTool = (command: string, args: string[], io: FixIo) =>
  collectOutput(spawnSync(command, args, toolOptions(io)), io, {
    linter: command === "eslint",
  });

// What a hook prints is its reply to the agent, in some as JSON, so a note for
// the user stays out of it.
const warnUser = (message: string, inReply: boolean): void => {
  if (!inReply) {
    log.warn(message);
  }
};

// ESLint has no unsafe tier of fixes and rejects an unknown --unsafe flag, so
// it's dropped rather than failing the whole run.
const dropUnsupportedUnsafe = (
  passthrough: string[],
  inReply: boolean
): string[] => {
  if (!passthrough.includes(UNSAFE_FLAG)) {
    return passthrough;
  }

  warnUser(
    "ESLint has no unsafe fixes, so --unsafe was ignored. It applies Biome's unsafe fixes and Oxlint's dangerous fixes.",
    inReply
  );

  return passthrough.filter((arg) => arg !== UNSAFE_FLAG);
};

const runBiomeFix = (
  files: string[],
  passthrough: string[],
  io: FixIo
): void => {
  assertBiomeConfigResolvable();

  const args = ["check", "--write", "--no-errors-on-unmatched", ...passthrough];

  if (files.length > 0) {
    args.push(...files);
  } else {
    args.push("./");
  }

  const result = runTool("biome", args, io);
  exitOnCommandFailure("Biome", result);
};

const runEslintFix = (
  files: string[],
  passthrough: string[],
  io: FixIo
): void => {
  const args = [
    "--fix",
    ...eslintIgnoredFileArgs(files, passthrough),
    ...passthrough,
    ...(files.length > 0 ? files : ["."]),
  ];

  const result = runTool("eslint", args, io);
  exitOnCommandFailure("ESLint", result);
};

const runPrettierFix = (
  files: string[],
  passthrough: string[],
  io: FixIo
): void => {
  // An explicit file Prettier has no parser for (a Dockerfile, .env) is an
  // error without this; with it, Prettier skips the file as it does when
  // expanding a directory.
  const args = [
    "--write",
    "--ignore-unknown",
    ...passthrough,
    ...(files.length > 0 ? files : ["."]),
  ];

  const result = runTool("prettier", args, io);
  exitOnCommandFailure("Prettier", result);
};

const runStylelintFix = (
  files: string[],
  passthrough: string[],
  io: FixIo
): void => {
  const targets = toStylelintTargets(files);

  if (targets.length === 0) {
    return;
  }

  const args = ["--fix", ...passthrough, "--allow-empty-input", ...targets];

  const result = runTool("stylelint", args, io);

  if (result.errorCode === "ENOENT") {
    warnUser(STYLELINT_MISSING_MESSAGE, io.stdio === "pipe");

    return;
  }

  exitOnCommandFailure("Stylelint", result);
};

// Everything Oxlint prints when it has nothing to report: its summary, and
// under an agent only the timing line.
const OXLINT_CLEAN_LINE_RE =
  /^(?:Found 0 warnings and 0 errors\.|Finished in \S+ on \d+ files?\b.*)$/u;

// What `bun lint` prints when it has nothing to report: its summary, which
// counts the fixes a fixing pass made, the count of fixes it also prints to
// stderr, and the line for a `--staged` or `--changed` run that selects no
// files. Under an agent it prints only the last two.
const BUN_LINT_CLEAN_LINE_RE =
  /^(?:✓ No problems in \d+ files?(?:, fixed \d+)? \[[^\]]+\]|Fixed \d+ problems? in \d+ files?|No (?:staged|changed) files to lint)$/u;

// Bun's code for a run that found lint problems. Above it, the run itself
// failed.
const BUN_LINT_PROBLEMS_EXIT_CODE = 1;

const LINE_BREAK_RE = /\r?\n/u;

/**
 * The linter behind an Oxlint config: Oxlint, or Bun's own `bun lint`, which
 * reads the same config, takes the same flags and applies fixes the same
 * way, one pass at a time.
 */
interface OxlintRunner {
  /**
   * Whether a fixing pass failed in a way that only a fixing pass reports,
   * so that it is the result and no other pass follows it.
   */
  gaveUp?: (result: SpawnSyncResult) => boolean;
  /** Whether a line is one the linter prints with nothing to report. */
  isCleanLine: (line: string) => boolean;
  /** What a failure is reported as. */
  name: string;
  run: (args: string[], options: SpawnSyncOptions) => SpawnSyncResult;
}

const oxlintRunner: OxlintRunner = {
  isCleanLine: (line) => OXLINT_CLEAN_LINE_RE.test(line),
  name: "Oxlint",
  run: (args, options) => spawnSync("oxlint", args, options),
};

const bunLintRunner: OxlintRunner = {
  // `bun lint --fix --staged` leaves a staged file that has unstaged changes
  // too as it is, says so and exits 2. A pass that only checks lints the
  // file and never mentions it, so the check pass can't stand in for this
  // one. Bun exits 2 for a config it can't run as well, which no pass gets
  // past.
  gaveUp: ({ status }) =>
    status !== null && status > BUN_LINT_PROBLEMS_EXIT_CODE,
  // With colours forced on, the summary is printed with them even to a pipe.
  isCleanLine: (line) =>
    BUN_LINT_CLEAN_LINE_RE.test(stripVTControlCharacters(line).trim()),
  name: "bun lint",
  run: (args, options) => spawnBun("lint", args, options),
};

const isBlankOrClean = (line: string, linter: OxlintRunner): boolean =>
  line.trim() === "" || linter.isCleanLine(line.trim());

// The JSON reporter (`-f json`) prints one object. With nothing to report,
// its `diagnostics` array is empty.
const cleanJsonReportSchema = z.looseObject({
  diagnostics: z.array(z.unknown()).length(0),
});

const isCleanJsonReport = (stdout: string): boolean => {
  const text = stdout.trim();

  if (!text.startsWith("{")) {
    return false;
  }

  try {
    return cleanJsonReportSchema.safeParse(JSON.parse(text)).success;
  } catch {
    return false;
  }
};

// Exit code 0 alone isn't enough: warnings leave it at 0, and so does a
// reporter chosen with `-f` whose output isn't recognised here. Either gets
// the second pass, which prints as it always has.
const reportedNothing = (
  result: SpawnSyncResult,
  linter: OxlintRunner
): boolean => {
  if (result.status !== 0) {
    return false;
  }

  const stdout = result.stdout ?? "";
  const stderr = result.stderr ?? "";
  const isClean = (line: string): boolean => isBlankOrClean(line, linter);

  if (!stderr.split(LINE_BREAK_RE).every(isClean)) {
    return false;
  }

  return (
    stdout.split(LINE_BREAK_RE).every(isClean) || isCleanJsonReport(stdout)
  );
};

// Print a captured run where `io` would have sent it.
const replay = (result: SpawnSyncResult, io: FixIo): void => {
  if (io.stdio === "pipe") {
    collectOutput(result, io, { linter: true });

    return;
  }

  if (printed(result.stdout)) {
    process.stdout.write(`${result.stdout}\n`);
  }

  if (printed(result.stderr)) {
    process.stderr.write(`${result.stderr}\n`);
  }
};

/**
 * Whether a captured fixing pass is the result of the fix. One with nothing
 * to report is: its output is printed as it was. One that failed in a way no
 * later pass changes ends the fix here by throwing.
 */
const settlesFix = (
  result: SpawnSyncResult,
  linter: OxlintRunner,
  io: FixIo
): boolean => {
  if (reportedNothing(result, linter)) {
    replay(result, io);

    return true;
  }

  // A pass that never started (the linter isn't installed) fails the same
  // way every time. One that was killed is followed by the next: that is
  // also how output too large to capture ends, and the check pass streams.
  if (result.error) {
    exitOnCommandFailure(linter.name, result);
  }

  if (linter.gaveUp?.(result)) {
    replay(result, io);
    exitOnCommandFailure(linter.name, result);
  }

  return false;
};

/**
 * Oxlint applies fixes in a single pass, and one pass isn't always enough.
 * Some fixes only become possible once another has run (two imports of a
 * module are merged, then the merged import is split into values and types),
 * and when the fix that ran also settles what another rule reported, Oxlint
 * still prints that rule's diagnostic and exits non-zero for a file that is
 * now clean. So a first pass that reports anything is followed by a second.
 * `bun lint` does both of these as well, and gets the same passes.
 *
 * Both are captured, not streamed, so a stale diagnostic never reaches the
 * user. A pass with nothing to report is the result: its output is printed
 * as it was and nothing follows it, so a clean project costs one run. The
 * second pass can print a diagnostic it has just fixed, exactly as the first
 * can, so when it reports anything it isn't the result either. This returns
 * true, and runOxlintCheck reports once the formatter has run.
 */
const runOxlintFixPasses = (
  linter: OxlintRunner,
  files: string[],
  passthrough: string[],
  io: FixIo
): boolean => {
  const targets = toOxlintTargets(files);

  if (targets.length === 0) {
    return false;
  }

  // Check if --unsafe is in passthrough, use --fix-dangerously instead
  const hasUnsafe = passthrough.includes(UNSAFE_FLAG);
  const filteredPassthrough = passthrough.filter((arg) => arg !== UNSAFE_FLAG);

  const args = [
    hasUnsafe ? "--fix-dangerously" : "--fix",
    ...oxlintIgnoredFileArgs(files),
    ...filteredPassthrough,
    ...targets,
  ];

  const fixingPass = (): SpawnSyncResult =>
    linter.run(args, { maxBuffer: CAPTURE_MAX_BUFFER, stdio: "pipe" });

  if (settlesFix(fixingPass(), linter, io)) {
    return false;
  }

  return !settlesFix(fixingPass(), linter, io);
};

/**
 * The pass that reports when two fixing passes still had something to say.
 * It only checks, so everything it prints is true of the files as they are,
 * and it runs after the formatter, so the positions it prints are the ones
 * in the formatted file. Its output and exit code are the result of the fix.
 */
const runOxlintCheck = (
  linter: OxlintRunner,
  files: string[],
  passthrough: string[],
  io: FixIo
): void => {
  const args = [
    ...oxlintIgnoredFileArgs(files),
    ...withoutFixFlags(passthrough),
    ...toOxlintTargets(files),
  ];

  const result = collectOutput(linter.run(args, toolOptions(io)), io, {
    linter: true,
  });

  exitOnCommandFailure(linter.name, result);
};

const runOxfmtFix = (
  files: string[],
  passthrough: string[],
  io: FixIo,
  // Bun reads the oxfmt config and takes its flags, so `bun fmt` swaps in.
  bun = false
): void => {
  // An explicit file oxfmt does not format (a Dockerfile, .env) is an error
  // without this; with it, oxfmt reports zero files and exits 0.
  const args = [
    "--write",
    "--no-error-on-unmatched-pattern",
    ...passthrough,
    ...(files.length > 0 ? files : ["."]),
  ];

  const options = toolOptions(io);

  const result = bun
    ? spawnBun("fmt", args, options)
    : spawnSync("oxfmt", args, options);

  exitOnCommandFailure(bun ? "bun fmt" : "oxfmt", collectOutput(result, io));
};

/**
 * The steps of a fix on an Oxlint config: up to two fixing passes of the
 * linter, then the formatter, then at most one pass of the linter that only
 * checks. The formatter follows the last pass that can change a file, so it
 * is the last thing to touch one. The check pass runs only when the second
 * fixing pass still reported something, and comes after the formatter so
 * that what it reports, positions included, describes the files as they
 * were left. It runs in a `finally`, so a failing formatter doesn't stop it
 * and its own failure is the one thrown: the linter's comes before the
 * formatter's, as it did when the linter ran first.
 */
const runOxlintConfigFix = (
  linter: OxlintRunner,
  format: () => void,
  files: string[],
  passthrough: string[],
  io: FixIo
): void => {
  let unsettled = false;

  runSteps([
    () => {
      unsettled = runOxlintFixPasses(linter, files, passthrough, io);
    },
    () => {
      try {
        format();
      } finally {
        if (unsettled) {
          runOxlintCheck(linter, files, passthrough, io);
        }
      }
    },
  ]);
};

interface FixOptions {
  agent?: FixAgent | null;
  /** Running from an agent's post-edit hook (`--hook`). */
  hook?: boolean;
  /**
   * Running from a post-edit hook, how the problems left after fixing reach
   * the agent (see HookReport): `"stderr"` sends everything the tools print
   * to stderr and exits with HOOK_FEEDBACK_EXIT_CODE; `"context"` and
   * `"cursor-context"` print it to stdout as context for the agent, each in
   * its host's format, and exit with 0.
   */
  report?: HookReport;
}

const HOOK_CONTEXT_INTRO =
  "`ultracite fix` left these problems in the files you edited:\n\n";

// Grok Build Desktop joins the context of every hook that ran for an edit and
// drops all of it above 10,000 characters. It runs Claude Code's hooks too, so
// Ultracite's may be in there twice: this leaves room for both and for a hook
// of the project's own.
const CURSOR_CONTEXT_MAX_LENGTH = 4000;

const CURSOR_CONTEXT_CUT_NOTICE =
  "\n\nThere are more. Fix these first: your next edit to the file lists what's left.";

// `problems` cut to fit, at the end of a line unless that loses most of it.
const cutToCursorLimit = (problems: string): string => {
  const room = CURSOR_CONTEXT_MAX_LENGTH - HOOK_CONTEXT_INTRO.length;

  if (problems.length <= room) {
    return problems;
  }

  const end = room - CURSOR_CONTEXT_CUT_NOTICE.length;
  const lineEnd = problems.lastIndexOf("\n", end);

  return `${problems.slice(0, lineEnd > end / 2 ? lineEnd : end)}${CURSOR_CONTEXT_CUT_NOTICE}`;
};

// A post-edit hook's output that adds the problems to the agent's context.
const hookContextOutput = (
  problems: string,
  report: "context" | "cursor-context"
): string => {
  const output =
    report === "cursor-context"
      ? { additional_context: HOOK_CONTEXT_INTRO + cutToCursorLimit(problems) }
      : {
          hookSpecificOutput: {
            additionalContext: HOOK_CONTEXT_INTRO + problems,
            hookEventName: "PostToolUse",
          },
        };

  return `${JSON.stringify(output)}\n`;
};

const printToStderr = (text: string): void => {
  if (text) {
    process.stderr.write(`${text}\n`);
  }
};

const joinOutput = (texts: string[]): string =>
  texts.filter(printed).join("\n").trim();

// What the tools printed, less any linter output that names a SonarJS rule.
const plainOutput = (collected: ToolOutput[]): string =>
  joinOutput(
    collected.flatMap(({ linter, text }) =>
      linter && mentionsSonar(text) ? [] : [text]
    )
  );

const formatDiagnostic = (diagnostic: Diagnostic): string => {
  const { column, help, line, message, rule, severity } = diagnostic;
  const file = path.relative(process.cwd(), path.resolve(diagnostic.file));
  const report = `${file}:${line}:${column} ${severity} ${rule}: ${message}`;

  return help ? `${report}\n  help: ${help}` : report;
};

interface HookFeedbackOptions {
  collected: ToolOutput[];
  files: string[];
  linter: NonNullable<ReturnType<typeof detectToolchain>["linter"]>;
  passthrough: string[];
  vitePlus: ReturnType<typeof detectToolchain>["vitePlus"];
}

/**
 * What a hook hands the agent after a run that left problems: what the tools
 * printed. SonarJS's license restricts using AI on its reports, so an agent
 * never gets one. When the config loads SonarJS, or the output names one of
 * its rules because a config we didn't read does, the files are linted again
 * for a report that can be filtered. Null when SonarJS's reports were all that
 * was left.
 */
const hookFeedback = ({
  collected,
  files,
  linter,
  passthrough,
  vitePlus,
}: HookFeedbackOptions): string | null => {
  const names = findSonarNames(linter, files, passthrough, vitePlus);

  const reported = collected.some(
    (output) => output.linter && mentionsSonar(output.text)
  );

  if (names.length === 0 && !reported) {
    return joinOutput(collected.map(({ text }) => text));
  }

  const adapter = getLinterAdapter(linter, vitePlus);
  const lintFailed = collected.some((output) => output.linter && output.failed);

  const diagnostics = lintFailed
    ? withoutSonar(
        adapter.report?.(files, withoutFixFlags(passthrough)) ?? [],
        names
      )
    : [];

  // Warnings alone don't fail a run, so they aren't handed over alone.
  const hasError = diagnostics.some(({ severity }) => severity === "error");

  const others = collected.filter((output) => output.failed && !output.linter);

  if (!hasError && others.length === 0) {
    return null;
  }

  return joinOutput([
    ...(hasError ? diagnostics.map(formatDiagnostic) : []),
    ...others.map(({ text }) => text),
  ]);
};

const runLinterFixes = (
  linter: NonNullable<ReturnType<typeof detectToolchain>["linter"]>,
  files: string[],
  passthrough: string[],
  io: FixIo
): void => {
  switch (linter) {
    // Lint fixes first, then the formatter: a fixer can insert unformatted
    // code (curly braces, split imports, requoted font names), and only a
    // later format pass leaves the file in the formatter's shape. The agent
    // adapters in agent-fix/linters.ts follow the same order.
    case "eslint": {
      runSteps([
        () => runEslintFix(files, passthrough, io),
        () => runStylelintFix(files, [], io),
        () => runPrettierFix(files, [], io),
      ]);
      break;
    }

    case "oxlint": {
      runOxlintConfigFix(
        oxlintRunner,
        () => runOxfmtFix(files, [], io),
        files,
        passthrough,
        io
      );
      break;
    }

    case "bun": {
      assertBunCanLint();
      runOxlintConfigFix(
        bunLintRunner,
        () => runOxfmtFix(files, bunFileSelectionArgs(passthrough), io, true),
        files,
        passthrough,
        io
      );
      break;
    }

    case "biome": {
      runBiomeFix(files, passthrough, io);
      break;
    }

    default: {
      throw new Error(`Unknown linter: ${String(linter satisfies never)}`);
    }
  }
};

// A post-edit hook runs between an agent's edits, so an import the agent has
// just added is still unused and the autofix would delete it before the code
// that uses it lands (#483). The Biome hook command skips noUnusedImports for
// the same reason. Turned off this way, the rule doesn't report either, but
// no-unused-vars still does.
const eslintPassthrough = (passthrough: string[], hook: boolean): string[] =>
  hook
    ? [...passthrough, "--rule", "unused-imports/no-unused-imports:off"]
    : passthrough;

// `--staged` and `--changed` pick the files to work on from Git. `bun lint`,
// `bun fmt` and Biome do that themselves. Oxlint and ESLint exit on the flag,
// and the formatter that runs beside them never sees it, so it would rewrite
// every file in the project before the run failed. A hook written for Bun
// gets here when another linter's config sits beside Bun's and wins. The run
// stops before anything is written.
const assertGitSelectionSupported = (
  tools: string,
  passthrough: string[]
): void => {
  const [selection] = bunFileSelectionArgs(passthrough);

  if (!selection) {
    return;
  }

  const [flag] = selection.split("=");

  throw new UltraciteSetupError(
    `${tools} can't pick files with ${flag}, so nothing was changed. Pass the files to fix instead, as lint-staged does. If a Git hook runs this command, run \`ultracite init\` again to write one for this linter.`
  );
};

const TOOLS_WITHOUT_GIT_SELECTION = {
  eslint: "ESLint and Prettier",
  oxlint: "Oxlint and Oxfmt",
} as const;

// The plain path stays synchronous (and throws synchronously); only agent
// mode returns a promise. The command action awaits either shape.
export const fix = (
  files: string[],
  linterArgs: string[] = [],
  { agent, hook = false, report = "none" }: FixOptions = {}
): Promise<void> | void => {
  const { linter, vitePlus } = detectToolchain();

  // ESLint and Prettier expand globs themselves, and toStylelintTargets
  // expands the ones Stylelint cannot take as they are.
  const normalizedFiles = normalizeFileArgs(
    linter === "eslint" ? files : expandGlobTargets(files)
  );

  if (!linter) {
    throw new UltraciteSetupError(NO_LINTER_CONFIG_MESSAGE);
  }

  const passthrough =
    linter === "eslint"
      ? eslintPassthrough(
          dropUnsupportedUnsafe(linterArgs, report !== "none"),
          hook
        )
      : linterArgs;

  if (linter === "eslint" || linter === "oxlint") {
    assertGitSelectionSupported(
      vitePlus ? "Vite+" : TOOLS_WITHOUT_GIT_SELECTION[linter],
      passthrough
    );
  }

  if (agent) {
    return runAgentFix({
      agent,
      files: normalizedFiles,
      linter,
      passthrough,
      vitePlus,
    });
  }

  const runFixes = (io: FixIo): void => {
    if (vitePlus) {
      runVitePlusCheck(vitePlus, normalizedFiles, passthrough, {
        fix: true,
        stdio: io.stdio,
        onResult: (result) => {
          collectOutput(result, io, { linter: true });
        },
      });
    } else {
      runLinterFixes(linter, normalizedFiles, passthrough, io);
    }
  };

  if (report === "none") {
    runFixes({ stdio: "inherit" });

    return;
  }

  const collected: ToolOutput[] = [];

  try {
    runFixes({ collected, stdio: "pipe" });
  } catch (error) {
    // A setup problem isn't the agent's to fix. The hook exits with a code
    // that only shows it to the user, with what the other tools printed.
    if (!(error instanceof LinterExitError)) {
      if (report === "stderr") {
        printToStderr(plainOutput(collected));
      }

      throw error;
    }

    const problems = hookFeedback({
      collected,
      files: normalizedFiles,
      linter,
      passthrough,
      vitePlus,
    });

    if (problems === null) {
      return;
    }

    if (report === "context" || report === "cursor-context") {
      process.stdout.write(hookContextOutput(problems, report));

      return;
    }

    printToStderr(problems);

    throw new LinterExitError(error.commandName, HOOK_FEEDBACK_EXIT_CODE);
  }

  if (report === "stderr") {
    printToStderr(plainOutput(collected));
  }
};
