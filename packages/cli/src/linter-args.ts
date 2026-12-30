import { existsSync, statSync } from "node:fs";
import path from "node:path";

import fastGlob from "fast-glob";

import { UltraciteSetupError } from "./config-resolution";

type PathExists = (path: string) => boolean;

interface SplitLinterArgsOptions {
  commandName: "check" | "fix";
  parsedArgs: string[];
  pathExists?: PathExists;
  rawArgs?: string[];
}

const getCommandArgs = (
  commandName: SplitLinterArgsOptions["commandName"],
  parsedArgs: string[],
  rawArgs?: string[]
): string[] => {
  const commandIndex = rawArgs?.indexOf(commandName) ?? -1;

  if (!rawArgs || commandIndex === -1) {
    return parsedArgs;
  }

  return rawArgs.slice(commandIndex + 1);
};

export const normalizeFileArgs = (files: string[]): string[] =>
  files.map((file) => (file.startsWith("-") ? `./${file}` : file));

const GLOB_CHARS_RE = /[*?[\]{}]/u;

export const isGlobPattern = (arg: string): boolean => GLOB_CHARS_RE.test(arg);

/** Asks for the fixes a linter doesn't consider safe. */
export const UNSAFE_FLAG = "--unsafe";

// The flags that make a linter write to files.
const FIX_FLAGS = new Set([
  UNSAFE_FLAG,
  "--fix",
  "--fix-dangerously",
  "--fix-suggestions",
]);

/** `flags` for a pass that must change nothing. */
export const withoutFixFlags = (flags: string[]): string[] =>
  flags.filter((flag) => !FIX_FLAGS.has(flag));

// Never worth matching: no linter lints them, and a `**` glob would walk
// every installed package.
const GLOB_EXPANSION_IGNORES = ["**/node_modules/**", "**/.git/**"];

// The longest command line Windows runs through a `.cmd` shim is 8191
// characters; elsewhere the limit is the kernel's, far higher.
const MAX_EXPANDED_LENGTH = process.platform === "win32" ? 7000 : 200_000;

const matchGlob = (file: string): string[] => {
  // fast-glob reads a backslash as an escape, so Windows separators are
  // normalized for the pattern to match.
  const pattern = path.sep === "\\" ? file.replaceAll("\\", "/") : file;

  return fastGlob
    .sync(pattern, { dot: true, ignore: GLOB_EXPANSION_IGNORES })
    .toSorted();
};

// A target that exists on disk is a path, however glob-like its name.
const isUnexpandedGlob = (file: string): boolean =>
  isGlobPattern(file) && !existsSync(file);

/**
 * Biome and Oxlint take a glob as a literal path: Biome then checks nothing
 * and, with --no-errors-on-unmatched, exits 0, and Oxlint exits 1 with "No
 * files found to lint". Without a shell to expand it (a quoted pattern in a
 * package.json script, any pattern on Windows) the glob has to be expanded
 * here. A target that exists on disk is a path, however glob-like its name
 * (`app/[slug]/page.tsx`), and a pattern that matches nothing is passed on
 * for the linter to report.
 */
export const expandGlobTargets = (files: string[]): string[] => {
  let expandedLength = 0;

  return files.flatMap((file) => {
    if (!isUnexpandedGlob(file)) {
      return [file];
    }

    const matches = matchGlob(file);

    if (matches.length === 0) {
      return [file];
    }

    for (const match of matches) {
      expandedLength += match.length + 1;
    }

    if (expandedLength > MAX_EXPANDED_LENGTH) {
      throw new UltraciteSetupError(
        `${file} matches too many files to pass on one command line. Pass the directory to lint instead.`
      );
    }

    return matches;
  });
};

// The Stylelint preset parses SCSS and Less through custom syntaxes. The
// indented `.sass` syntax has no maintained PostCSS parser, so it is left out
// rather than failing every file with CssSyntaxError.
const STYLE_FILE_GLOB = "**/*.{css,scss,less}";

const styleExtensions = [".css", ".scss", ".less"];

// Stylelint expands targets as globs, so a directory named like a Next.js
// route group (`app/(marketing)`) or dynamic segment matches nothing unless
// its glob metacharacters are escaped.
const GLOB_SPECIAL_CHARS_RE = /[!()*+?@[\]{|}]/gu;

const escapeGlobPath = (dir: string): string =>
  dir.replaceAll(GLOB_SPECIAL_CHARS_RE, String.raw`\$&`);

const hasExtension = (file: string, extensions: string[]): boolean => {
  const lowered = file.toLowerCase();

  return extensions.some((extension) => lowered.endsWith(extension));
};

const hasStyleExtension = (file: string): boolean =>
  hasExtension(file, styleExtensions);

export const isDirectory = (file: string): boolean => {
  try {
    return statSync(file).isDirectory();
  } catch {
    return false;
  }
};

export const isFile = (file: string): boolean => {
  try {
    return statSync(file).isFile();
  } catch {
    return false;
  }
};

/**
 * Stylelint has no extension filtering of its own, so handing it the same
 * targets as ESLint/Prettier makes it parse .ts/.json files as CSS and fail.
 * Style files pass through, directories become style-scoped globs, and
 * other files are dropped. A glob that does not name a style extension
 * (`src/**`, `**\/*.{css,ts}`) is expanded here and its style files kept,
 * since Stylelint would otherwise match every file type with it. An empty
 * result means Stylelint has nothing to lint and should be skipped.
 */
export const toStylelintTargets = (files: string[]): string[] => {
  if (files.length === 0) {
    return [STYLE_FILE_GLOB];
  }

  const targets: string[] = [];

  for (const file of files) {
    if (hasStyleExtension(file)) {
      targets.push(file);
      continue;
    }

    if (isUnexpandedGlob(file)) {
      targets.push(...matchGlob(file).filter(hasStyleExtension));
      continue;
    }

    // A target with no extension is taken for a directory unless it is a
    // file on disk (a Dockerfile, LICENSE or .gitignore), which Stylelint
    // would fail to scan. extname alone also misses directories with a dot
    // in their name (app.web), so real paths are stat'ed either way.
    if (isDirectory(file) || (path.extname(file) === "" && !isFile(file))) {
      // Stylelint's glob engine treats backslashes as escapes, so Windows
      // path separators must be normalized for the pattern to match.
      const normalized = path.sep === "\\" ? file.replaceAll("\\", "/") : file;
      const base = normalized.replace(/\/+$/u, "");
      targets.push(
        base === "." || base === ""
          ? STYLE_FILE_GLOB
          : `${escapeGlobPath(base)}/${STYLE_FILE_GLOB}`
      );
    }
  }

  return targets;
};

// The file types Oxlint lints. It has no option to extend them, and an explicit
// file outside this list makes it exit 1 with "No files found to lint".
const oxlintExtensions = [
  ".js",
  ".mjs",
  ".cjs",
  ".jsx",
  ".ts",
  ".mts",
  ".cts",
  ".tsx",
  ".vue",
  ".astro",
  ".svelte",
];

/**
 * Oxlint fails on an explicit file it does not lint (a README, package.json,
 * a Dockerfile), so those are dropped. Directories pass through, since
 * Oxlint filters their contents itself, and so does a target that isn't there
 * (a mistyped path, or a glob that matched nothing; see expandGlobTargets),
 * for Oxlint to report. A file that exists
 * is a path however glob-like its name (`app/[slug]/styles.css`), so it is
 * dropped like any other file Oxlint does not lint. An empty result means
 * Oxlint has nothing to lint and should be skipped.
 */
export const toOxlintTargets = (files: string[]): string[] => {
  if (files.length === 0) {
    return ["."];
  }

  return files.filter(
    (file) => hasExtension(file, oxlintExtensions) || !isFile(file)
  );
};

/**
 * Oxlint and `bun lint` exit 1 when the config ignores every target, which
 * an agent's hook or a pre-commit run then reports as a problem. Targets that
 * exist get the flag that makes that a pass. A mistyped path still fails.
 */
export const oxlintIgnoredFileArgs = (files: string[]): string[] =>
  files.length > 0 && files.every((file) => existsSync(file))
    ? ["--no-error-on-unmatched-pattern"]
    : [];

export const isOxlintReporterArg = (flag: string, previous?: string): boolean =>
  flag.startsWith("-f") ||
  flag === "--format" ||
  flag.startsWith("--format=") ||
  ((previous === "-f" || previous === "--format") && !flag.startsWith("-"));

/**
 * ESLint warns about every explicit file no config covers (a README, a
 * package.json), which a pre-commit hook passing all staged files hits on
 * every commit. Those warnings are dropped for explicit targets, unless the
 * user chose either way. A folder or glob with no files ESLint lints (only
 * CSS) is an error of its own; Prettier runs on the same targets and reports
 * the ones that don't exist.
 */
export const eslintIgnoredFileArgs = (
  files: string[],
  passthrough: string[]
): string[] =>
  files.length > 0
    ? [
        ...(passthrough.some(
          (arg) => arg === "--warn-ignored" || arg === "--no-warn-ignored"
        )
          ? []
          : ["--no-warn-ignored"]),
        "--no-error-on-unmatched-pattern",
      ]
    : [];

export type FixAgent = "claude" | "codex";

const CONFIG_FLAG_RE = /^(?:-c|--config)(?:=(?<path>.+))?$/u;

/** The config the linter will use in place of its usual file lookup. */
export const namedLinterConfig = (
  passthrough: string[]
): string | undefined => {
  const flag = passthrough.findIndex((arg) => CONFIG_FLAG_RE.test(arg));

  const named =
    flag === -1
      ? undefined
      : (CONFIG_FLAG_RE.exec(passthrough[flag] ?? "")?.groups?.path ??
        passthrough[flag + 1]);

  return named ? path.resolve(named) : undefined;
};

// A Map, not a plain object: passthrough can contain arbitrary user tokens
// (everything before a `--` separator), and an object lookup would resolve
// inherited keys like "constructor" as if they were agent flags.
const agentFlags = new Map<string, FixAgent>([
  ["--claude", "claude"],
  ["--codex", "codex"],
]);

/**
 * `--claude` and `--codex` are Ultracite's own flags, but `splitLinterArgs`
 * classifies every `-`-prefixed token as linter passthrough, so they must be
 * stripped here before the passthrough reaches oxlint/biome/eslint.
 */
export const extractAgentFlags = (passthrough: string[]) => {
  const agents = new Set<FixAgent>();
  const remaining: string[] = [];

  for (const arg of passthrough) {
    const agent = agentFlags.get(arg);

    if (agent) {
      agents.add(agent);
      continue;
    }

    remaining.push(arg);
  }

  if (agents.size > 1) {
    throw new UltraciteSetupError("Pass either --claude or --codex, not both.");
  }

  const [agent = null] = agents;

  return { agent, passthrough: remaining };
};

/**
 * `--hook` is Ultracite's own flag for agent post-edit hooks: lint only the file
 * the agent's payload names. Stripped for the same reason as the agent flags.
 */
export const extractHookFlag = (passthrough: string[]) => ({
  hook: passthrough.includes("--hook"),
  passthrough: passthrough.filter((arg) => arg !== "--hook"),
});

const PATH_SEPARATOR_RE = /[\\/]/u;
const FILE_EXTENSION_RE = /\.[a-z]{1,10}$/iu;

// Linter flags that take a value, whose value often looks like a lint target
// (a path, a glob, a `plugin/rule` name): `--tsconfig tsconfig.json`,
// `--only lint/suspicious`, `-c .oxlintrc.json`. The token after one is
// always its value.
const valueFlags = new Set([
  // Biome
  "--config-path",
  "--diagnostic-level",
  "--files-max-size",
  "--log-file",
  "--log-kind",
  "--log-level",
  "--log-path",
  "--max-diagnostics",
  "--only",
  "--reporter",
  "--reporter-file",
  "--since",
  "--skip",
  "--stdin-file-path",
  "--vcs-root",
  // ESLint
  "-c",
  "-f",
  "-o",
  "--cache-file",
  "--cache-location",
  "--cache-strategy",
  "--concurrency",
  "--config",
  "--ext",
  "--fix-type",
  "--flag",
  "--format",
  "--global",
  "--ignore-pattern",
  "--max-warnings",
  "--output-file",
  "--parser",
  "--parser-options",
  "--plugin",
  "--report-unused-disable-directives-severity",
  "--report-unused-inline-configs",
  "--rule",
  "--stdin-filename",
  "--suppress-rule",
  "--suppressions-location",
  // Oxlint
  "-A",
  "-D",
  "-W",
  "--allow",
  "--deny",
  "--ignore-path",
  "--threads",
  "--tsconfig",
  "--warn",
  // Bun (on top of the Oxlint and ESLint flags it accepts)
  "-p",
  "--explain",
  "--flavor",
  "--native-plugin-rules",
  "--print-config",
  "--project",
]);

// Flags known to take no value, including Ultracite's own. The token after
// one is never its value, so `fix --hook app` lints `app` even when `app`
// doesn't exist yet.
const booleanFlags = new Set([
  "--allow-unsupported",
  "--cache",
  "--changed",
  "--claude",
  "--codex",
  "--deny-warnings",
  "--disable-nested-config",
  "--error-on-warnings",
  "--fix",
  "--fix-dangerously",
  "--fix-dry-run",
  "--fix-suggestions",
  "--hook",
  "--no-warn-ignored",
  "--quiet",
  "--report-unused-disable-directives",
  "--silent",
  "--staged",
  "--timing",
  "--type-aware",
  "--type-check",
  "--unsafe",
  "--verbose",
  "--write",
]);

type FlagValue = "maybe" | "no" | "yes";

const takesValue = (flag: string): FlagValue => {
  // A flag with an inline `=value` already carries its value.
  if (flag.includes("=")) {
    return "no";
  }

  if (valueFlags.has(flag)) {
    return "yes";
  }

  return booleanFlags.has(flag) || flag.startsWith("--no-") ? "no" : "maybe";
};

// A token that names a path, a glob, or an extensioned file is a lint
// target even when it doesn't exist yet; anything else following a flag is
// treated as that flag's value.
const looksLikeTarget = (arg: string, pathExists: PathExists): boolean =>
  pathExists(arg) ||
  isGlobPattern(arg) ||
  PATH_SEPARATOR_RE.test(arg) ||
  FILE_EXTENSION_RE.test(arg);

const classifyArgs = (args: string[], pathExists: PathExists) => {
  const files: string[] = [];
  const passthrough: string[] = [];
  let previousFlag: FlagValue = "no";

  for (const arg of args) {
    if (arg.startsWith("-") && !pathExists(arg)) {
      passthrough.push(arg);
      previousFlag = takesValue(arg);
      continue;
    }

    // The value of a known value flag stays with it, even when it looks
    // like a target (`--tsconfig tsconfig.json`). After an unknown flag, a
    // token that doesn't look like a lint target is almost certainly the
    // flag's value (e.g. `--max-warnings 0`) — keep it adjacent to its flag
    // in the linter invocation instead of treating it as a target.
    const isValue =
      previousFlag === "yes" ||
      (previousFlag === "maybe" && !looksLikeTarget(arg, pathExists));

    previousFlag = "no";

    if (isValue) {
      passthrough.push(arg);
    } else {
      files.push(arg);
    }
  }

  return { files, passthrough };
};

export const splitLinterArgs = ({
  commandName,
  parsedArgs,
  pathExists = existsSync,
  rawArgs,
}: SplitLinterArgsOptions) => {
  const args = getCommandArgs(commandName, parsedArgs, rawArgs);
  const separatorIndex = args.indexOf("--");

  if (separatorIndex !== -1) {
    // Everything after `--` is a file, but positionals before it (e.g.
    // `ultracite fix src -- other.ts`) are still lint targets — dropping
    // them into passthrough would silently widen formatter runs to `.`.
    const classified = classifyArgs(args.slice(0, separatorIndex), pathExists);

    return {
      files: [...classified.files, ...args.slice(separatorIndex + 1)],
      passthrough: classified.passthrough,
    };
  }

  return classifyArgs(args, pathExists);
};
