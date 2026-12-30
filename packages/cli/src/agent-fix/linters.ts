import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";

import {
  assertBiomeConfigResolvable,
  UltraciteSetupError,
} from "../config-resolution";
import {
  eslintIgnoredFileArgs,
  oxlintIgnoredFileArgs,
  isOxlintReporterArg,
  namedLinterConfig,
  toStylelintTargets,
  UNSAFE_FLAG,
} from "../linter-args";
import {
  assertBunCanLint,
  bunFileSelectionArgs,
  spawnBun,
} from "../linters/bun";
import type { VitePlusSetup } from "../linters/vite-plus-config";
import {
  readVitePlusCheckSettings,
  vitePlusFormatArgs,
  vitePlusLintArgs,
  vitePlusSteps,
  vitePlusTypeCheckFlags,
} from "../linters/vite-plus-runner";
import { exitOnCommandFailure } from "../run-command";
import { spawnSync } from "../spawn-sync";
import type { SpawnSyncResult } from "../spawn-sync";
import { findNearestFile, oxlintConfigNames } from "../utils";
import type { Linter } from "../utils";
import type { Diagnostic, LinterAdapter } from "./types";

const STDERR_TAIL_LENGTH = 500;

/**
 * Linters exit non-zero whenever diagnostics remain, which is the expected
 * state here — only a failure to spawn or a signal kill is an actual error.
 */
// A repo with a few thousand remaining diagnostics can exceed the default
// output buffer and abort the run with ENOBUFS, so raise it explicitly.
const PIPED_MAX_BUFFER = 512 * 1024 * 1024;

interface PipedRun {
  command: string;
  /** The exit code: non-zero when the linter reported something. */
  status: number;
  stderr: string;
  stdout: string;
}

const readPiped = (
  command: string,
  result: SpawnSyncResult,
  { optional = false } = {}
): PipedRun => {
  // An optional tool that isn't installed is skipped, as in the plain fix flow.
  if (optional && result.errorCode === "ENOENT") {
    return { command, status: 0, stderr: "", stdout: "" };
  }

  if (result.errorCode === "ENOENT") {
    exitOnCommandFailure(command, result);
  }

  if (result.error) {
    throw new Error(`Failed to run ${command}: ${result.error.message}`);
  }

  if (result.status === null) {
    throw new Error(
      `${command} was killed by signal ${result.signal ?? "unknown"}`
    );
  }

  return {
    command,
    status: result.status,
    stderr: String(result.stderr ?? ""),
    stdout: String(result.stdout ?? ""),
  };
};

const runPipedCommand = (
  command: string,
  args: string[],
  options: { optional?: boolean } = {}
): PipedRun =>
  readPiped(
    command,
    spawnSync(command, args, { maxBuffer: PIPED_MAX_BUFFER }),
    options
  );

const couldNotRun = (
  { command }: PipedRun,
  output: string,
  cause?: unknown
): UltraciteSetupError =>
  new UltraciteSetupError(`${command} couldn't run:\n\n${output}`, { cause });

const REPORT_START_RE = /^\s*[{[]/u;

/**
 * Parse a linter's JSON report. The type argument names the reporter's
 * schema; every field in those schemas is optional and defaulted by the
 * caller, so a payload that doesn't match degrades to empty diagnostics
 * instead of crashing.
 */
const parseJsonOutput = <T>(run: PipedRun): T => {
  const { command, stderr, stdout } = run;

  try {
    // SAFETY: T is a reporter schema whose fields are all optional and
    // defaulted downstream, so an unexpected payload can't be misused.
    return JSON.parse(stdout) as T;
  } catch (error) {
    // A linter that rejects its config or a flag explains it on stderr, or on
    // stdout where the report would be (Oxlint, Bun), and reports nothing.
    const reason =
      stderr.trim() || (REPORT_START_RE.test(stdout) ? "" : stdout.trim());

    if (reason) {
      throw couldNotRun(run, reason, error);
    }

    throw new Error(
      `Failed to parse JSON output from ${command}: ${stdout.slice(0, STDERR_TAIL_LENGTH) || "(empty output)"}`,
      { cause: error }
    );
  }
};

const toTargets = (files: string[], fallback: string): string[] =>
  files.length > 0 ? files : [fallback];

interface OxlintLabel {
  span?: { column?: number; line?: number };
}

interface OxlintDiagnostic {
  code?: string;
  filename?: string;
  help?: string;
  labels?: OxlintLabel[];
  message?: string;
  severity?: string;
  url?: string;
}

interface OxlintReport {
  diagnostics?: OxlintDiagnostic[];
}

// Oxlint reports codes as `plugin(rule)`, e.g. `eslint(no-eval)` or
// `typescript(no-explicit-any)`. The agent gets the name the rule has in the
// config instead: bare for the core ESLint rules, `plugin/rule` otherwise.
const OXLINT_CODE_RE = /^(?<plugin>[\w-]+)\((?<rule>[^)]+)\)$/u;

const toOxlintRuleName = (code: string): string => {
  const match = OXLINT_CODE_RE.exec(code);

  if (!match?.groups) {
    return code;
  }

  const { plugin, rule } = match.groups;

  return plugin === "eslint" ? rule : `${plugin}/${rule}`;
};

// The plugins the js-plugins preset bridges, by the name their rules carry.
const JS_PLUGIN_PACKAGES = new Map([
  ["github", "eslint-plugin-github"],
  ["jsdoc-js", "eslint-plugin-jsdoc"],
  ["react-doctor", "oxlint-plugin-react-doctor"],
  ["tsdoc", "eslint-plugin-tsdoc"],
]);

interface JsPluginRule {
  meta?: { docs?: { description?: string; url?: string } };
  /** React Doctor describes the fix here and has no `meta.docs`. */
  recommendation?: string;
}

interface JsPlugin {
  rules?: Record<string, JsPluginRule | undefined>;
}

interface JsPluginRuleDocs {
  help?: string;
  url?: string;
}

// By where they were resolved from and package name.
const jsPlugins = new Map<string, JsPlugin | null>();

// The path each directory's plugins resolve from, by directory.
const pluginBases = new Map<string, string>();

/**
 * Oxlint resolves a config's `jsPlugins` from the config file, so a file's
 * plugins are loaded from the config Oxlint lints it with: the one `-c`
 * names, otherwise the nearest one up from the file (from the working
 * directory with `--disable-nested-config`), found the way Oxlint finds it,
 * up to the filesystem root. Without one, from the working directory.
 */
const pluginBase = (file: string, passthrough: string[]): string => {
  const named = namedLinterConfig(passthrough);

  if (named) {
    return named;
  }

  const dir = passthrough.includes("--disable-nested-config")
    ? process.cwd()
    : path.dirname(path.resolve(file));

  const cached = pluginBases.get(dir);

  if (cached !== undefined) {
    return cached;
  }

  const base =
    findNearestFile(oxlintConfigNames, dir)?.path ??
    path.join(process.cwd(), "package.json");

  pluginBases.set(dir, base);

  return base;
};

/**
 * Loads a plugin from where Oxlint loads it (see pluginBase). Best effort
 * and cached: a plugin that can't be loaded just leaves its rules without
 * help text.
 */
const loadJsPlugin = (packageName: string, base: string): JsPlugin | null => {
  const key = `${base}\u0000${packageName}`;
  const cached = jsPlugins.get(key);

  if (cached !== undefined) {
    return cached;
  }

  let plugin: JsPlugin | null = null;

  try {
    const projectRequire = createRequire(base);

    // SAFETY: every field of JsPlugin is optional and read through optional
    // chaining, so a module of another shape yields no docs instead of failing.
    const loaded = projectRequire(packageName) as JsPlugin & {
      default?: JsPlugin;
    };

    plugin = loaded.rules ? loaded : (loaded.default ?? null);
  } catch {
    plugin = null;
  }

  jsPlugins.set(key, plugin);

  return plugin;
};

/**
 * Oxlint's JSON report has no help text or documentation URL for a rule that
 * comes from a JS plugin, so the agent would get the one-line message alone.
 * The plugin's own rule metadata fills them in, as ESLint's report does.
 */
const jsPluginRuleDocs = (
  ruleName: string,
  file: string,
  passthrough: string[]
): JsPluginRuleDocs => {
  const separator = ruleName.indexOf("/");
  const packageName = JS_PLUGIN_PACKAGES.get(ruleName.slice(0, separator));

  if (separator === -1 || !packageName) {
    return {};
  }

  const plugin = loadJsPlugin(packageName, pluginBase(file, passthrough));
  const rule = plugin?.rules?.[ruleName.slice(separator + 1)];

  return {
    help: rule?.meta?.docs?.description ?? rule?.recommendation,
    url: rule?.meta?.docs?.url,
  };
};

// Rule diagnostics carry a code. Of those that don't, everything but an
// unused disable directive is a parse or semantic error.
const UNUSED_DIRECTIVE_RE = /^Unused (?:oxlint|eslint)-(?:disable|enable)/u;

const isOxlintFatal = (diagnostic: OxlintDiagnostic): boolean =>
  !diagnostic.code && !UNUSED_DIRECTIVE_RE.test(diagnostic.message ?? "");

// With nothing to lint, Oxlint prints "No files found to lint…" on stdout
// ahead of its JSON report. A config it can't load is explained there too,
// quoting the config's own braces, so the report has to start a line.
const OXLINT_REPORT_RE = /^\{/mu;

const splitOxlintNotice = (
  stdout: string
): { notice: string; report: string } => {
  const start = stdout.search(OXLINT_REPORT_RE);

  return start > 0
    ? { notice: stdout.slice(0, start), report: stdout.slice(start) }
    : { notice: "", report: stdout };
};

const parseOxlintDiagnostics = (
  run: PipedRun,
  passthrough: string[]
): Diagnostic[] => {
  const { notice, report } = splitOxlintNotice(run.stdout);
  const parsed = parseJsonOutput<OxlintReport>({ ...run, stdout: report });
  const diagnostics: Diagnostic[] = [];

  for (const diagnostic of parsed.diagnostics ?? []) {
    if (!diagnostic.filename) {
      continue;
    }

    const span = diagnostic.labels?.[0]?.span;
    const rule = diagnostic.code ? toOxlintRuleName(diagnostic.code) : "oxlint";

    const docs =
      diagnostic.help || diagnostic.url
        ? {}
        : jsPluginRuleDocs(rule, diagnostic.filename, passthrough);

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

  // Failing with nothing to report: a path that isn't there, or a rule in the
  // config that Bun doesn't have.
  if (diagnostics.length === 0 && run.status !== 0) {
    const output = `${run.stderr}\n${notice}`.trim();

    throw couldNotRun(run, output || `It exited with code ${run.status}.`);
  }

  return diagnostics;
};

// A formatter run whose failure should stop the pass, under the name to
// report it by.
interface FormatterRun {
  command: string;
  result: SpawnSyncResult;
}

// A formatter that failed stops the run, with what it printed. The one
// failure the agent can repair is a file that doesn't parse, which the linter
// reports as a fatal diagnostic, so that one goes on to the agent.
const checkFormatter = (
  formatted: FormatterRun | null,
  diagnostics: Diagnostic[]
): void => {
  if (!formatted || formatted.result.status === 0) {
    return;
  }

  const { command, result } = formatted;

  if (result.status !== null && diagnostics.some(({ fatal }) => fatal)) {
    return;
  }

  const output = [result.stderr, result.stdout].filter(Boolean).join("\n");

  if (output) {
    process.stderr.write(`${output}\n`);
  }

  exitOnCommandFailure(command, result);
};

const formatVitePlusTargets = (
  setup: VitePlusSetup,
  targets: string[],
  flags: string[]
): FormatterRun => ({
  command: "vp fmt",
  result: spawnSync("vp", vitePlusFormatArgs(setup, targets, true, flags), {
    maxBuffer: PIPED_MAX_BUFFER,
  }),
});

// Runs `vp fmt` when the run formats at all (`--no-fmt` and the config's own
// settings can turn it off).
const formatWithVitePlus = (
  setup: VitePlusSetup,
  steps: ReturnType<typeof vitePlusSteps> | null,
  targets: string[]
): FormatterRun | null =>
  steps?.format
    ? formatVitePlusTargets(setup, targets, steps.formatFlags)
    : null;

// The linter and formatter an Oxlint config pass runs: oxlint and oxfmt, or
// `bun lint` and `bun fmt`, which read the same configs, take the same flags
// and print the same JSON report.
interface OxlintTools {
  /**
   * Runs the formatter. A failure should stop the pass (see
   * `checkFormatter`).
   */
  format: (args: string[]) => FormatterRun;
  lint: (args: string[]) => PipedRun;
}

const oxlintTools: OxlintTools = {
  format: (args) => {
    const result = spawnSync("oxfmt", args, { maxBuffer: PIPED_MAX_BUFFER });

    // As for `bun fmt` below: a missing oxfmt throws here, and an exit code
    // is checked once Oxlint has said whether a file failed to parse.
    readPiped("oxfmt", result);

    return { command: "oxfmt", result };
  },
  lint: (args) => runPipedCommand("oxlint", args),
};

// `selection` is the flags that pick files from Git (`--staged`, `--changed`).
// `bun lint` gets them with the rest of the passthrough; `bun fmt` gets them
// here, so it writes to the files the linter worked on and no others.
const bunTools = (selection: string[]): OxlintTools => ({
  format: (args) => {
    const result = spawnBun("fmt", [...selection, ...args], {
      maxBuffer: PIPED_MAX_BUFFER,
    });

    // Throws for a Bun that didn't start. An exit code is checked once the
    // linter has said whether a file failed to parse.
    readPiped("bun fmt", result);

    return { command: "bun fmt", result };
  },
  lint: (args) =>
    readPiped(
      "bun lint",
      spawnBun("lint", args, { maxBuffer: PIPED_MAX_BUFFER })
    ),
});

// An explicit file the formatter does not format (a Dockerfile, or a .svelte
// file for `bun fmt`) is an error without the flag, as in the plain fix.
const formatterArgs = (files: string[]): string[] => [
  "--write",
  "--no-error-on-unmatched-pattern",
  ...toTargets(files, "."),
];

interface VitePlusPass {
  settings: ReturnType<typeof readVitePlusCheckSettings>;
  setup: VitePlusSetup;
}

// How to lint these files, and to collect what is reported on them.
const prepareOxlint = (
  tools: OxlintTools,
  files: string[],
  passthrough: string[],
  vitePlus?: VitePlusPass
) => {
  const flags = passthrough.filter((arg) => arg !== UNSAFE_FLAG);
  const steps = vitePlus ? vitePlusSteps(vitePlus.settings, flags) : null;
  const setup = vitePlus?.setup;
  const lintFlags = steps?.lintFlags ?? flags;
  const targets = toTargets(files, ".");

  // Vite+ runs Oxlint through `vp`. Otherwise the linter is the tools' own.
  const lint = (args: string[]): PipedRun =>
    setup
      ? runPipedCommand("vp", vitePlusLintArgs(setup, args, targets))
      : tools.lint([...args, ...oxlintIgnoredFileArgs(files), ...targets]);

  const report = (): Diagnostic[] => {
    if (steps && !steps.lint && !steps.typeCheck) {
      return [];
    }

    // A user-supplied format flag would override the JSON reporter, or be an
    // error next to it, and break the parser.
    const reportFlags = lintFlags.filter(
      (flag, index) => !isOxlintReporterArg(flag, lintFlags[index - 1])
    );

    const run = lint([
      ...(steps && !steps.lint
        ? vitePlusTypeCheckFlags(reportFlags)
        : reportFlags),
      "-f",
      "json",
    ]);

    return parseOxlintDiagnostics(run, lintFlags);
  };

  return { lint, lintFlags, report, steps, targets };
};

// Lint fixes first, then the formatter, matching the plain `fix` path: a
// fixer can insert unformatted code and oxfmt is not a diagnostic source, so
// a formatter-first pass would report "no issues" on a file that still fails
// `oxfmt --check`. The diagnostics handed to the agent come from a final
// report-only pass so their line numbers reflect the formatted file.
//
// Oxlint applies fixes in one pass, and some only become possible after
// another has run (an import is merged, then split into values and types).
// A fix pass that reports anything is followed by a second, as in the plain
// path, so the agent isn't handed what one more autofix pass clears. Both go
// before oxfmt, so the formatter is the last to touch the file.
const runOxlintPass = (
  tools: OxlintTools,
  files: string[],
  passthrough: string[],
  vitePlus?: VitePlusPass
): Diagnostic[] => {
  const hasUnsafe = passthrough.includes(UNSAFE_FLAG);

  const { lint, lintFlags, report, steps, targets } = prepareOxlint(
    tools,
    files,
    passthrough,
    vitePlus
  );

  if (!steps || steps.lint) {
    const fixFlags = [hasUnsafe ? "--fix-dangerously" : "--fix", ...lintFlags];

    if (lint(fixFlags).status !== 0) {
      lint(fixFlags);
    }
  }

  const formatted = vitePlus
    ? formatWithVitePlus(vitePlus.setup, steps, targets)
    : tools.format(formatterArgs(files));

  const diagnostics = report();
  checkFormatter(formatted, diagnostics);

  return diagnostics;
};

const oxlintAdapter: LinterAdapter = {
  fixAndCollect: (files, passthrough) =>
    runOxlintPass(oxlintTools, files, passthrough),
  name: "Oxlint",
  report: (files, passthrough) =>
    prepareOxlint(oxlintTools, files, passthrough).report(),
  retryFormatting: (files) => {
    checkFormatter(oxlintTools.format(formatterArgs(files)), []);
  },
  verify: (file, passthrough) =>
    runOxlintPass(oxlintTools, [file], passthrough),
};

const runBunPass = (files: string[], passthrough: string[]): Diagnostic[] => {
  assertBunCanLint();

  return runOxlintPass(
    bunTools(bunFileSelectionArgs(passthrough)),
    files,
    passthrough
  );
};

const bunAdapter: LinterAdapter = {
  fixAndCollect: runBunPass,
  name: "Bun",
  report: (files, passthrough) =>
    prepareOxlint(bunTools([]), files, passthrough).report(),
  // `bun fmt` failed on a file that didn't parse, which went to the agent.
  // Anything it still fails on is reported now.
  retryFormatting: (files, passthrough) => {
    const formatted = bunTools(bunFileSelectionArgs(passthrough)).format(
      formatterArgs(files)
    );

    checkFormatter(formatted, []);
  },
  verify: (file, passthrough) => runBunPass([file], passthrough),
};

interface BiomeDiagnostic {
  category?: string;
  location?: {
    path?: string | { file?: string };
    start?: { column?: number; line?: number };
  };
  message?: string;
  severity?: string;
}

const biomeDiagnosticFile = (diagnostic: BiomeDiagnostic): string | null => {
  const diagnosticPath = diagnostic.location?.path;

  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- decoding Biome's JSON reporter, where `location.path` is either a string or a { file } object
  if (typeof diagnosticPath === "string") {
    return diagnosticPath;
  }

  return diagnosticPath?.file ?? null;
};

interface BiomeReport {
  diagnostics?: BiomeDiagnostic[];
}

// The group can contain digits: `lint/a11y/useAltText`.
const BIOME_RULE_CATEGORY_RE =
  /^(?<kind>lint|assist)\/[a-zA-Z0-9]+\/(?<rule>[a-zA-Z]+)$/u;

const UPPERCASE_RE = /[A-Z]/gu;

const parseBiomeRuleCategory = (
  category: string
): { kind: string; rule: string } | null => {
  const groups = BIOME_RULE_CATEGORY_RE.exec(category)?.groups;

  return groups?.kind && groups.rule
    ? { kind: groups.kind, rule: groups.rule }
    : null;
};

// Rule pages are the kebab-cased rule name: noExplicitAny is
// /linter/rules/no-explicit-any, organizeImports /assist/actions/organize-imports.
const biomeRuleUrl = (category: string): string | undefined => {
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
};

const BIOME_HEADING_RE = /^\S/u;

/**
 * The Description section of `biome explain <rule>`: the indented lines
 * between the "Description" heading and the next unindented one.
 */
const parseBiomeExplainDescription = (output: string): string | undefined => {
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
};

// Null for a rule Biome could not explain, so it is asked once.
const biomeRuleHelp = new Map<string, string | null>();

/**
 * Biome's JSON reporter leaves `advices` empty for lint rules, so without
 * this an agent gets only the message, e.g. an unnamed "This import is
 * unused." The rule's documentation, from `biome explain`, stands in for the
 * help text Oxlint reports. Best effort and cached per rule: a rule Biome
 * can't explain just goes without.
 */
const explainBiomeRule = (category: string): string | undefined => {
  const cached = biomeRuleHelp.get(category);
  const parsed = parseBiomeRuleCategory(category);

  if (cached !== undefined || !parsed) {
    return cached ?? undefined;
  }

  const result = spawnSync("biome", ["explain", parsed.rule]);

  const help =
    result.status === 0
      ? parseBiomeExplainDescription(String(result.stdout ?? ""))
      : undefined;

  biomeRuleHelp.set(category, help ?? null);

  return help;
};

// Categories of what Biome couldn't process rather than code to fix: a file
// it can't read or write (`internalError/io`, `fs/cantRead`), or one over
// `files.maxSize` (`check`).
const isBiomeFileError = (category: string): boolean =>
  category === "check" ||
  category.startsWith("fs/") ||
  category.startsWith("internalError/");

const parseBiomeDiagnostics = (run: PipedRun): Diagnostic[] => {
  const parsed = parseJsonOutput<BiomeReport>(run);
  const diagnostics: Diagnostic[] = [];
  const fileErrors: string[] = [];

  for (const diagnostic of parsed.diagnostics ?? []) {
    const file = biomeDiagnosticFile(diagnostic);
    const category = diagnostic.category ?? "biome";

    if (isBiomeFileError(category)) {
      fileErrors.push(
        [file, diagnostic.message].filter(Boolean).join(": ") || category
      );
      continue;
    }

    if (!file) {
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

  // Biome fails on a path that isn't there, and only warns about a file it
  // skipped in a folder.
  if (diagnostics.length === 0 && run.status !== 0 && fileErrors.length > 0) {
    throw couldNotRun(run, fileErrors.join("\n"));
  }

  return diagnostics;
};

const runBiomePass = (files: string[], passthrough: string[]): Diagnostic[] => {
  assertBiomeConfigResolvable();

  // Biome takes one reporter, and the parser needs the JSON one.
  const run = runPipedCommand("biome", [
    "check",
    "--write",
    "--no-errors-on-unmatched",
    ...passthrough.filter(
      (flag, index) =>
        flag !== "--reporter" &&
        !flag.startsWith("--reporter=") &&
        (passthrough[index - 1] !== "--reporter" || flag.startsWith("-"))
    ),
    "--reporter=json",
    ...toTargets(files, "./"),
  ]);

  return parseBiomeDiagnostics(run);
};

const biomeAdapter: LinterAdapter = {
  fixAndCollect: runBiomePass,
  name: "Biome",
  verify: (file, passthrough) => runBiomePass([file], passthrough),
};

interface EslintMessage {
  column?: number;
  fatal?: boolean;
  line?: number;
  message?: string;
  ruleId?: string | null;
  severity?: number;
}

interface EslintResult {
  filePath?: string;
  messages?: EslintMessage[];
}

interface EslintRuleMeta {
  docs?: { description?: string; url?: string };
}

// The json-with-metadata formatter: the json formatter's results, plus the
// meta of every rule that reported, which is where the docs live.
interface EslintReport {
  metadata?: { rulesMeta?: Record<string, EslintRuleMeta | undefined> };
  results?: EslintResult[];
}

const parseEslintDiagnostics = (run: PipedRun): Diagnostic[] => {
  const parsed = parseJsonOutput<EslintReport>(run);
  const rulesMeta = parsed.metadata?.rulesMeta ?? {};
  const diagnostics: Diagnostic[] = [];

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
};

const runPrettier = (files: string[]): FormatterRun => {
  const result = spawnSync(
    "prettier",
    ["--write", "--ignore-unknown", ...toTargets(files, ".")],
    { maxBuffer: PIPED_MAX_BUFFER }
  );

  readPiped("prettier", result);

  return { command: "prettier", result };
};

const reportEslint = (files: string[], passthrough: string[]): Diagnostic[] =>
  // The JSON reporter goes after the passthrough so a user-supplied format
  // flag can't override it and break the parser.
  parseEslintDiagnostics(
    runPipedCommand("eslint", [
      ...eslintIgnoredFileArgs(files, passthrough),
      ...passthrough,
      "-f",
      "json-with-metadata",
      ...toTargets(files, "."),
    ])
  );

/**
 * Stylelint and Prettier run as plain autofix steps — their issues are not
 * handed to the agent in v1, though a Prettier failure stops the pass. The order matches the plain fix flow: ESLint,
 * then Stylelint, then Prettier, so every fixer's output gets formatted. A
 * final report-only ESLint pass collects the diagnostics so their line
 * numbers reflect the formatted file.
 */
const runEslintPass = (
  files: string[],
  passthrough: string[]
): Diagnostic[] => {
  const targets = toTargets(files, ".");
  const ignoredFileArgs = eslintIgnoredFileArgs(files, passthrough);

  runPipedCommand("eslint", [
    "--fix",
    ...ignoredFileArgs,
    ...passthrough,
    ...targets,
  ]);

  const stylelintTargets = toStylelintTargets(files);

  if (stylelintTargets.length > 0) {
    runPipedCommand(
      "stylelint",
      ["--fix", "--allow-empty-input", ...stylelintTargets],
      { optional: true }
    );
  }

  const formatted = runPrettier(files);
  const diagnostics = reportEslint(files, passthrough);
  checkFormatter(formatted, diagnostics);

  return diagnostics;
};

const eslintAdapter: LinterAdapter = {
  fixAndCollect: runEslintPass,
  name: "ESLint",
  report: reportEslint,
  retryFormatting: (files) => {
    checkFormatter(runPrettier(files), []);
  },
  verify: (file, passthrough) => runEslintPass([file], passthrough),
};

const linterAdapters = {
  biome: biomeAdapter,
  bun: bunAdapter,
  eslint: eslintAdapter,
  oxlint: oxlintAdapter,
} satisfies Record<Linter, LinterAdapter>;

const vitePlusAdapter = (setup: VitePlusSetup): LinterAdapter => {
  let settings: ReturnType<typeof readVitePlusCheckSettings> | undefined;
  const getSettings = () => (settings ??= readVitePlusCheckSettings(setup));

  const run = (files: string[], passthrough: string[]) =>
    runOxlintPass(oxlintTools, files, passthrough, {
      settings: getSettings(),
      setup,
    });

  return {
    fixAndCollect: run,
    name: "Vite+",
    report: (files, passthrough) =>
      prepareOxlint(oxlintTools, files, passthrough, {
        settings: getSettings(),
        setup,
      }).report(),
    retryFormatting: (files, passthrough) => {
      const { format, formatFlags } = vitePlusSteps(
        getSettings(),
        passthrough.filter((flag) => flag !== UNSAFE_FLAG)
      );

      if (format) {
        checkFormatter(
          formatVitePlusTargets(setup, toTargets(files, "."), formatFlags),
          []
        );
      }
    },
    verify: (file, passthrough) => run([file], passthrough),
  };
};

export const getLinterAdapter = (
  linter: Linter,
  vitePlus?: VitePlusSetup
): LinterAdapter =>
  vitePlus ? vitePlusAdapter(vitePlus) : linterAdapters[linter];
