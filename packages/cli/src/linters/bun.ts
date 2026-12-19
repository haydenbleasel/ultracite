import { lt, valid } from "semver";

import { UltraciteSetupError } from "../config-resolution";
import { MIN_BUN_VERSION } from "../dependencies";
import { spawnSync } from "../spawn-sync";
import type { SpawnSyncOptions, SpawnSyncResult } from "../spawn-sync";

/**
 * Where the Bun provider's oxlint.config.ts and oxfmt.config.ts import
 * `defineConfig` from (see config/bun/index.mjs). They're otherwise the
 * Oxlint provider's files, so this import is also how a Bun project is told
 * apart from an Oxlint one.
 */
export const BUN_CONFIG_MODULE = "ultracite/bun";

type BunTool = "fmt" | "lint";

// Without it, `bun lint` and `bun fmt` run the package.json script of the
// same name when the project has one ("lint": "next lint").
const NO_SCRIPT = "--no-script";

/**
 * Run Bun's own `bun lint` or `bun fmt`, whatever scripts the project has.
 */
export const spawnBun = (
  tool: BunTool,
  args: string[],
  options: SpawnSyncOptions = {}
): SpawnSyncResult => spawnSync("bun", [tool, NO_SCRIPT, ...args], options);

/**
 * The flags in `passthrough` that pick files from Git: `--staged`, and
 * `--changed` with or without a ref. `ultracite check` and `fix` pass the
 * other flags to `bun lint` alone, but these go to `bun fmt` as well, so
 * both tools work on the same files. With `--staged`, each also stages the
 * files it fixes again, which is what a pre-commit hook needs.
 */
export const bunFileSelectionArgs = (passthrough: string[]): string[] =>
  passthrough.filter(
    (arg) =>
      arg === "--staged" || arg === "--changed" || arg.startsWith("--changed=")
  );

// `  lint   Lint JavaScript and TypeScript, like ESLint` in `bun --help`'s
// command column. Further in, under `run`, the help shows a random example
// script name, which can be `lint`.
const BUN_LINT_COMMAND_RE = /^ {2}lint\s/mu;

const BUN_LINT_USAGE = "Usage: bun lint";

// `      --no-script        Run the linter even if the project has a lint
// script`, in the help's list of options.
const NO_SCRIPT_OPTION_RE = /^\s+--no-script\s/mu;

/**
 * Whether the Bun on PATH has `bun lint` and `bun fmt`, with the
 * `--no-script` flag spawnBun relies on. A Bun without the linter, which is
 * every release before 1.5.0 (oven-sh/bun#46438), runs the project's `lint`
 * script for `bun lint`, even with `--help`. So the command
 * list in `bun --help` is checked first, and only a Bun that lists `lint` is
 * asked for the linter's help. Bun 1.5.0 prints that whatever scripts the
 * project has, but the question goes through spawnBun like every other run,
 * so it doesn't depend on that: were the help ever to run a `lint` script
 * that is `ultracite check`, each check would start another.
 *
 * The help is searched, not matched from its first character, and on both
 * streams, so a Bun that prints a banner ahead of it or sends it to stderr
 * still passes. The flag has to be in its list of options, since a Bun from
 * before the flag can name it in an error about being passed it.
 */
export const hasBunLint = (): boolean => {
  const commands = spawnSync("bun", ["--help"], { stdio: "pipe" }).stdout ?? "";

  if (!BUN_LINT_COMMAND_RE.test(commands)) {
    return false;
  }

  const { stderr, stdout } = spawnBun("lint", ["--help", "--all"], {
    stdio: "pipe",
  });

  const help = `${stdout ?? ""}${stderr ?? ""}`;

  return help.includes(BUN_LINT_USAGE) && NO_SCRIPT_OPTION_RE.test(help);
};

/** What `bun --version` prints, or null when Bun doesn't run. */
export const readBunVersion = (): string | null => {
  const result = spawnSync("bun", ["--version"], { stdio: "pipe" });
  const version = String(result.stdout ?? "").trim();

  return result.status === 0 && version !== "" ? version : null;
};

/**
 * Whether a Bun without `bun lint` (see hasBunLint) is one to call too old.
 * Only a version below MIN_BUN_VERSION is. A release can be cut from the one
 * before with a few fixes picked onto it, as Bun 1.4.5 was, so a newer
 * version can still lack the linter, and naming the minimum to a Bun that
 * already meets it would contradict itself. A version semver can't read
 * isn't called too old either.
 */
export const isBunTooOld = (version: string): boolean =>
  valid(version) !== null && lt(version, MIN_BUN_VERSION);

// The setup error for a Bun without `bun lint`. Both forms start the same
// way, which the benchmark harness matches on.
const missingBunLintMessage = (version: string | null): string =>
  version === null || isBunTooOld(version)
    ? `The Bun provider runs \`bun lint\` and \`bun fmt\`, which need Bun ${MIN_BUN_VERSION} or later. Install or upgrade Bun (\`bun upgrade\`) and try again; \`ultracite doctor\` checks the setup.`
    : `The Bun provider runs \`bun lint\` and \`bun fmt\`, and Bun ${version} has no \`bun lint\` with the \`${NO_SCRIPT}\` flag Ultracite runs it with. Switch to a Bun build that has both and try again; \`ultracite doctor\` checks the setup.`;

// Null when the Bun on PATH has `bun lint`, otherwise the setup error.
let bunLintProblem: string | null | undefined;

/**
 * Throw a setup error unless the Bun on PATH has `bun lint` and `bun fmt`.
 * A Bun without them exits 1, which would otherwise read as lint problems.
 * The answer is cached for the process.
 */
export const assertBunCanLint = (): void => {
  if (bunLintProblem === undefined) {
    bunLintProblem = hasBunLint()
      ? null
      : missingBunLintMessage(readBunVersion());
  }

  if (bunLintProblem !== null) {
    throw new UltraciteSetupError(bunLintProblem);
  }
};

/** Forget the cached capability check (for tests). */
export const resetBunCapabilityCache = (): void => {
  bunLintProblem = undefined;
};
