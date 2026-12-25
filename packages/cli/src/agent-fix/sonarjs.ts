import { readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

import { UltraciteSetupError } from "../config-resolution";
import { isDirectory, namedLinterConfig } from "../linter-args";
import {
  readModuleImports,
  readModuleStrings,
  withoutModuleComments,
} from "../linters/config-module";
import { findLoadedJsPlugins } from "../linters/oxlint";
import { vitePlusLintConfig } from "../linters/vite-plus-config";
import type { VitePlusSetup } from "../linters/vite-plus-config";
import {
  eslintConfigNames,
  findNearestFile,
  oxlintConfigNames,
} from "../utils";
import type { Linter } from "../utils";
import type { Diagnostic } from "./types";

const SONARJS = "eslint-plugin-sonarjs";

// The names its rules are reported under when a config doesn't rename it.
const SONARJS_NAMES = ["sonarjs", SONARJS];

const SONARJS_MESSAGE =
  "`ultracite fix --claude` and `ultracite fix --codex` are disabled when the lint configuration uses SonarJS (eslint-plugin-sonarjs). Run `ultracite fix` without an agent flag to apply automatic fixes.";

// ESLint core registers the plugin and type-aware enables more of its rules.
// Reading literals also covers require() and imports under a different name.
const eslintSources = new Set([
  SONARJS,
  "ultracite/eslint/core",
  "ultracite/eslint/type-aware",
]);

const usesSonar = (
  source: string,
  linter: Linter,
  vitePlus?: VitePlusSetup
) => {
  if (linter === "eslint") {
    return readModuleStrings(source)?.some((name) => eslintSources.has(name));
  }

  // The reader recovers selectJsPlugins([...]) from text. A commented-out
  // selection must neither enable SonarJS nor mask the real selection.
  const code = withoutModuleComments(source);
  const lint = vitePlus ? vitePlusLintConfig(code) : null;

  return findLoadedJsPlugins(code, lint ?? undefined).includes(SONARJS);
};

// Oxlint takes a plugin as `{ name, specifier }` too, and then reports its
// rules under that name.
const SONARJS_ENTRY_RE = /\{[^{}]*["']eslint-plugin-sonarjs["'][^{}]*\}/gu;
const ENTRY_NAME_RE = /\bname["']?\s*:\s*["'](?<name>[^"']+)["']/u;

const readSonarNames = (source: string): string[] =>
  [...withoutModuleComments(source).matchAll(SONARJS_ENTRY_RE)].flatMap(
    ([entry]) => ENTRY_NAME_RE.exec(entry)?.groups?.name ?? []
  );

// ESLint accepts both the plugin shorthand and its full package name.
const addsSonarPlugin = (flags: string[]) =>
  flags.some((flag, index) => {
    if (flag !== "--plugin" && !flag.startsWith("--plugin=")) {
      return false;
    }

    const plugins =
      flag === "--plugin" ? flags[index + 1] : flag.slice("--plugin=".length);

    return plugins
      ?.split(",")
      .some((name) => name === "sonarjs" || name === SONARJS);
  });

const readConfig = (file: string): string => {
  try {
    return readFileSync(file, "utf-8");
  } catch {
    throw new UltraciteSetupError(
      `Could not check ${file} for SonarJS before running an agent.`
    );
  }
};

const targetDirs = (files: string[], passthrough: string[]) => {
  if (files.length === 0 || passthrough.includes("--disable-nested-config")) {
    return [process.cwd()];
  }

  return new Set(
    files.map((file) =>
      path.resolve(isDirectory(file) ? file : path.dirname(file))
    )
  );
};

/**
 * The names SonarJS's rules are reported under in the configs that lint these
 * files. Empty when none of them loads it.
 */
export const findSonarNames = (
  linter: Linter,
  files: string[],
  passthrough: string[],
  vitePlus?: VitePlusSetup
): string[] => {
  if (linter === "biome") {
    return [];
  }

  if (linter === "eslint" && addsSonarPlugin(passthrough)) {
    return SONARJS_NAMES;
  }

  const named = namedLinterConfig(passthrough) ?? vitePlus?.configPath;

  const names: readonly string[] =
    linter === "eslint" ? eslintConfigNames : oxlintConfigNames;

  const configs = new Set<string>();

  if (named) {
    configs.add(named);
  } else if (
    linter !== "eslint" ||
    !passthrough.includes("--no-config-lookup")
  ) {
    for (const dir of targetDirs(files, passthrough)) {
      const config = findNearestFile(names, dir);

      if (config) {
        configs.add(config.path);
      }
    }
  }

  for (const config of configs) {
    const source = readConfig(config);

    if (usesSonar(source, linter, vitePlus)) {
      return [...SONARJS_NAMES, ...readSonarNames(source)];
    }

    // Workspace configs written by init import the root config. The Set
    // visits it once, even across many workspaces or a cycle of imports.
    for (const entry of readModuleImports(source) ?? []) {
      if (
        !entry.typeOnly &&
        entry.source.startsWith(".") &&
        names.includes(path.basename(entry.source))
      ) {
        configs.add(path.resolve(path.dirname(config), entry.source));
      }
    }
  }

  return [];
};

/** Check before probing the agent or running any of the tools that write files. */
export const assertAgentConfig = (
  linter: Linter,
  files: string[],
  passthrough: string[],
  vitePlus?: VitePlusSetup
): void => {
  if (findSonarNames(linter, files, passthrough, vitePlus).length > 0) {
    throw new UltraciteSetupError(SONARJS_MESSAGE);
  }
};

// ESLint includes rule URLs even for plugin aliases.
const isSonarDiagnostic = (
  { rule, url }: Diagnostic,
  names: string[]
): boolean =>
  names.some((name) => rule.startsWith(`${name}/`)) ||
  url?.startsWith("https://sonarsource.github.io/rspec/") === true;

// A nested or dynamically composed config can load the plugin without naming
// it in the file we checked.
export const assertAgentDiagnostics = (diagnostics: Diagnostic[]): void => {
  if (
    diagnostics.some((diagnostic) =>
      isSonarDiagnostic(diagnostic, SONARJS_NAMES)
    )
  ) {
    throw new UltraciteSetupError(SONARJS_MESSAGE);
  }
};

// ESLint and Bun print a rule as `sonarjs/rule`, Oxlint as `sonarjs(rule)`.
const SONARJS_RULE_RE = /sonarjs[/(]/u;

/** Whether what a linter printed names a SonarJS rule. */
export const mentionsSonar = (output: string): boolean =>
  SONARJS_RULE_RE.test(output);

/**
 * The diagnostics an agent can be given: all but SonarJS's own, and those
 * about a comment that disables one of its rules, which say what it reported.
 */
export const withoutSonar = (
  diagnostics: Diagnostic[],
  names: string[]
): Diagnostic[] =>
  diagnostics.filter(
    (diagnostic) =>
      !isSonarDiagnostic(diagnostic, [...SONARJS_NAMES, ...names]) &&
      !mentionsSonar(diagnostic.message)
  );
