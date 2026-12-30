import { readFile } from "node:fs/promises";
import path from "node:path";

import { log } from "@clack/prompts";
import fastGlob from "fast-glob";
import type { ASTNode } from "magicast";

import {
  parseProgram,
  propertyKey,
  unwrapExpression,
} from "./linters/config-module";

// Finds a project's Playwright test files from its playwright.config files,
// read as text and never run, so the Playwright preset can be scoped to them
// instead of every `.test` and `.spec` file, which other test runners use
// too. Playwright looks for tests in `testDir` (the config's folder by
// default) and matches them against `testMatch`, putting `**/` in front of a
// pattern that doesn't start with it. A project in `projects` takes the
// top-level values for the ones it doesn't set.

// Playwright's default testMatch, `**/*.@(spec|test).?(c|m)[jt]s?(x)`, as the
// Playwright preset writes it.
export const defaultTestMatch =
  "**/*.{test,spec}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}";

// playwright.config.ts and the names projects give a second config, such as
// playwright-ct.config.ts for component tests.
const CONFIG_PATTERNS = ["**/playwright*.config.{ts,mts,cts,js,mjs,cjs}"];

const CONFIG_IGNORES = [
  "**/.git/**",
  "**/node_modules/**",
  "**/dist/**",
  "**/build/**",
  "**/.next/**",
];

export type PlaywrightTestFiles =
  // Globs for the test files, relative to the folder that was searched.
  | { files: string[]; kind: "found" }
  // No Playwright config, so Playwright runs on its defaults, which are what
  // the unscoped preset matches.
  | { kind: "none" }
  // A config whose tests can't be told without running it.
  | { config: string; kind: "unreadable" };

/**
 * Says that the Playwright config in `dir` can't be read, so the linter config
 * at `configName` runs Playwright's rules on other test runners' files too.
 * `advice` is how to limit them there.
 */
export const warnUnreadPlaywrightConfig = (
  dir: string,
  playwrightConfig: string,
  configName: string,
  advice: string
): void => {
  const config = dir === "." ? playwrightConfig : `${dir}/${playwrightConfig}`;

  log.warn(
    `Couldn't tell from ${config} which files are Playwright tests, so ${configName} runs Playwright's rules on every .test and .spec file, other test runners' included. To limit them to your Playwright tests, ${advice}`
  );
};

interface TestScope {
  testDir?: string;
  testMatch?: string[];
}

interface ConfigScopes extends TestScope {
  projects?: TestScope[];
}

// A reason a config's tests can't be read.
const UNREADABLE = Symbol("unreadable");

type Unreadable = typeof UNREADABLE;

const stringValue = (node: ASTNode): string | Unreadable => {
  const value = unwrapExpression(node);

  if (value.type === "StringLiteral") {
    return value.value;
  }

  if (value.type === "TemplateLiteral" && value.expressions.length === 0) {
    return value.quasis[0]?.value.cooked ?? UNREADABLE;
  }

  return UNREADABLE;
};

// The extglob groups Playwright's patterns can hold, innermost first.
const OPTION_GROUP_RE = /(?<operator>[@?])\((?<options>[^()]*)\)/gu;

/**
 * A pattern with its `@(a|b)` and `?(a|b)` groups as braces, which mean the
 * same. Oxlint's globs have no extglob, so it would match no file with one.
 */
const withoutOptionGroups = (pattern: string): string => {
  const replaced = pattern.replaceAll(
    OPTION_GROUP_RE,
    (_match, operator: string, options: string) => {
      const choices = options.split("|");

      if (operator === "?") {
        choices.unshift("");
      }

      return choices.length === 1 ? options : `{${choices.join(",")}}`;
    }
  );

  // A group around another one is an innermost one now.
  return replaced === pattern ? pattern : withoutOptionGroups(replaced);
};

// The groups braces can't stand for: one or more, any number, none of.
const OTHER_GROUP_RE = /[+*!]\(/u;

// A RegExp has no glob form, so a testMatch that is one stands for
// Playwright's default pattern in its testDir.
const testMatchPattern = (node: ASTNode): string | Unreadable =>
  unwrapExpression(node).type === "RegExpLiteral"
    ? defaultTestMatch
    : stringValue(node);

const testMatchValue = (node: ASTNode): string[] | Unreadable => {
  const value = unwrapExpression(node);

  if (value.type !== "ArrayExpression") {
    const pattern = testMatchPattern(value);

    return pattern === UNREADABLE ? UNREADABLE : [pattern];
  }

  const patterns: string[] = [];

  for (const element of value.elements) {
    const pattern =
      element && element.type !== "SpreadElement"
        ? testMatchPattern(element)
        : UNREADABLE;

    if (pattern === UNREADABLE) {
      return UNREADABLE;
    }

    patterns.push(pattern);
  }

  return patterns;
};

const SCOPE_KEYS = new Set(["projects", "testDir", "testMatch"]);

// The testDir, testMatch and projects of a config object. A spread or a
// computed key could set any of them, so either makes the object unreadable.
const readScopes = (
  node: ASTNode,
  readsProjects: boolean
): ConfigScopes | Unreadable => {
  if (node.type !== "ObjectExpression") {
    return UNREADABLE;
  }

  const scopes: ConfigScopes = {};

  for (const property of node.properties) {
    if (property.type === "SpreadElement" || property.computed) {
      return UNREADABLE;
    }

    const key = propertyKey(property);

    if (key === null || !SCOPE_KEYS.has(key)) {
      continue;
    }

    if (property.type !== "ObjectProperty") {
      return UNREADABLE;
    }

    if (key === "testDir") {
      const testDir = stringValue(property.value);

      if (testDir === UNREADABLE) {
        return UNREADABLE;
      }

      scopes.testDir = testDir;
    } else if (key === "testMatch") {
      const testMatch = testMatchValue(property.value);

      if (testMatch === UNREADABLE) {
        return UNREADABLE;
      }

      scopes.testMatch = testMatch;
    } else if (readsProjects) {
      const projects = unwrapExpression(property.value);

      if (projects.type !== "ArrayExpression") {
        return UNREADABLE;
      }

      scopes.projects = [];

      for (const element of projects.elements) {
        // A project's own `projects` key means nothing to Playwright.
        const project =
          element && element.type !== "SpreadElement"
            ? readScopes(unwrapExpression(element), false)
            : UNREADABLE;

        if (project === UNREADABLE) {
          return UNREADABLE;
        }

        scopes.projects.push(project);
      }
    }
  }

  return scopes;
};

const isModuleExports = (node: ASTNode): boolean =>
  node.type === "MemberExpression" &&
  !node.computed &&
  node.object.type === "Identifier" &&
  node.object.name === "module" &&
  node.property.type === "Identifier" &&
  node.property.name === "exports";

// What the module exports: `export default ...` or `module.exports = ...`.
const exportedExpression = (program: ASTNode): ASTNode | null => {
  if (program.type !== "Program") {
    return null;
  }

  for (const statement of program.body) {
    if (statement.type === "ExportDefaultDeclaration") {
      return statement.declaration;
    }

    if (
      statement.type === "ExpressionStatement" &&
      statement.expression.type === "AssignmentExpression" &&
      isModuleExports(statement.expression.left)
    ) {
      return statement.expression.right;
    }
  }

  return null;
};

// The value a top-level `const name = ...` gives a name, for a config that
// exports `config` rather than the object itself.
const declaredValue = (program: ASTNode, name: string): ASTNode | null => {
  if (program.type !== "Program") {
    return null;
  }

  for (const statement of program.body) {
    const declaration =
      statement.type === "ExportNamedDeclaration"
        ? statement.declaration
        : statement;

    if (declaration?.type === "VariableDeclaration") {
      for (const declarator of declaration.declarations) {
        if (
          declarator.id.type === "Identifier" &&
          declarator.id.name === name &&
          declarator.init
        ) {
          return declarator.init;
        }
      }
    }
  }

  return null;
};

const MAX_REFERENCE_DEPTH = 4;

const isDefineConfig = (callee: ASTNode): boolean =>
  (callee.type === "Identifier" && callee.name === "defineConfig") ||
  (callee.type === "MemberExpression" &&
    !callee.computed &&
    callee.property.type === "Identifier" &&
    callee.property.name === "defineConfig");

// The config object, through a const it's held in and Playwright's
// defineConfig() with one argument. defineConfig() with more merges configs,
// and another wrapper could set testDir or testMatch itself, so neither is
// read.
const configObject = (
  program: ASTNode,
  node: ASTNode,
  depth = 0
): ASTNode | null => {
  const value = unwrapExpression(node);

  if (value.type === "ObjectExpression") {
    return value;
  }

  // A const that names itself through others never ends.
  if (depth >= MAX_REFERENCE_DEPTH) {
    return null;
  }

  if (value.type === "Identifier") {
    const declared = declaredValue(program, value.name);

    return declared ? configObject(program, declared, depth + 1) : null;
  }

  if (
    value.type !== "CallExpression" ||
    !isDefineConfig(value.callee) ||
    value.arguments.length !== 1
  ) {
    return null;
  }

  const [argument] = value.arguments;

  return argument && argument.type !== "SpreadElement"
    ? configObject(program, argument, depth + 1)
    : null;
};

const TRAILING_SLASH_RE = /\/$/u;

// The globs for one config's tests, relative to the folder searched.
const scopeGlobs = (
  configPath: string,
  scopes: ConfigScopes
): string[] | Unreadable => {
  const configDir = path.posix.dirname(configPath);

  const projects =
    scopes.projects && scopes.projects.length > 0
      ? scopes.projects.map((project) => ({
          testDir: project.testDir ?? scopes.testDir,
          testMatch: project.testMatch ?? scopes.testMatch,
        }))
      : [scopes];

  const globs: string[] = [];

  for (const { testDir = ".", testMatch = [defaultTestMatch] } of projects) {
    if (path.posix.isAbsolute(testDir) || path.win32.isAbsolute(testDir)) {
      return UNREADABLE;
    }

    const dir = path.posix
      .normalize(path.posix.join(configDir, testDir))
      .replace(TRAILING_SLASH_RE, "");

    // A glob can't reach above the folder searched.
    if (dir === ".." || dir.startsWith("../")) {
      return UNREADABLE;
    }

    for (const pattern of testMatch) {
      const translated = withoutOptionGroups(pattern);

      const match = translated.startsWith("**/")
        ? translated
        : `**/${translated}`;

      const glob = dir === "." ? match : `${dir}/${match}`;

      if (!globs.includes(glob)) {
        globs.push(glob);
      }
    }
  }

  return globs;
};

/**
 * The globs for the tests one playwright.config file runs, relative to the
 * folder `configPath` is relative to, or null when they can't be read from
 * its text.
 */
export const readPlaywrightTestFiles = (
  configPath: string,
  source: string
): string[] | null => {
  const program = parseProgram(source);
  const exported = program ? exportedExpression(program) : null;
  const config = program && exported ? configObject(program, exported) : null;

  if (!config) {
    return null;
  }

  const scopes = readScopes(config, true);

  if (scopes === UNREADABLE) {
    return null;
  }

  const globs = scopeGlobs(configPath, scopes);

  return globs === UNREADABLE ? null : globs;
};

/**
 * The Playwright test files of the project in `dir` (the project root by
 * default), from every playwright.config file under it. Without `extglob`, for
 * a linter whose globs don't have it, a config whose patterns need it counts
 * as unreadable.
 */
export const findPlaywrightTestFiles = async (
  dir = ".",
  { extglob = false }: { extglob?: boolean } = {}
): Promise<PlaywrightTestFiles> => {
  let configs: string[];

  try {
    configs = await fastGlob(CONFIG_PATTERNS, {
      absolute: false,
      cwd: dir,
      // ESLint's globs match folders that start with a dot, so a config in
      // one is found too.
      dot: true,
      followSymbolicLinks: false,
      ignore: CONFIG_IGNORES,
    });
  } catch {
    return { kind: "none" };
  }

  if (configs.length === 0) {
    return { kind: "none" };
  }

  const sorted = configs.toSorted();

  const sources = await Promise.all(
    sorted.map(async (config) => {
      try {
        return await readFile(path.join(dir, config), "utf-8");
      } catch {
        return null;
      }
    })
  );

  const files: string[] = [];

  for (const [index, config] of sorted.entries()) {
    const source = sources[index];

    const globs =
      source === null || source === undefined
        ? null
        : readPlaywrightTestFiles(config, source);

    if (
      !globs ||
      (!extglob && globs.some((glob) => OTHER_GROUP_RE.test(glob)))
    ) {
      return { config, kind: "unreadable" };
    }

    for (const glob of globs) {
      if (!files.includes(glob)) {
        files.push(glob);
      }
    }
  }

  return { files, kind: "found" };
};
