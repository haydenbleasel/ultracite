import {
  accessSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
} from "node:fs";
import { readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

import { any as findUpAny } from "empathic/find";
import { findWorkspaces } from "find-workspaces";
import { intersects, validRange } from "semver";
import { z } from "zod";

import type { Framework } from "./data/options";
import type { JsonObject, JsonValue } from "./data/types";
import { eslintPluginTurboPeerRange } from "./dependencies";
import { UltraciteSetupError } from "./errors";
import { withLineEndingsOf } from "./line-endings";
import {
  detectJsonFormatting,
  jsonObjectSchema,
  packageJsonSchema,
  parseJsoncStrict,
  readPackageJson,
  readPackageJsonSync,
} from "./schemas";

const pnpmWorkspaceFile = "pnpm-workspace.yaml";

export const exists = (filePath: string): boolean => {
  try {
    accessSync(filePath);

    return true;
  } catch {
    return false;
  }
};

export const isMonorepo = (): boolean => {
  if (exists(pnpmWorkspaceFile)) {
    return true;
  }

  const pkgJson = readPackageJsonSync();

  if (!pkgJson) {
    return false;
  }

  return !!pkgJson.workspaces || !!pkgJson.workspace;
};

export const ensureDirectory = (filePath: string): void => {
  const dir = path.dirname(filePath);

  if (dir !== ".") {
    const cleanDir = dir.startsWith("./") ? dir.slice(2) : dir;
    mkdirSync(cleanDir, { recursive: true });
  }
};

/** Whether `target` is `root` or somewhere below it. Both are absolute. */
export const isInsidePath = (target: string, root: string): boolean => {
  const relativePath = path.relative(root, target);

  // Only a leading `..` segment leaves the root; a directory can be named
  // `..apps`.
  const leavesRoot =
    relativePath === ".." || relativePath.startsWith(`..${path.sep}`);

  return relativePath === "" || (!leavesRoot && !path.isAbsolute(relativePath));
};

const getRealPath = (filePath: string): string =>
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- the test suites mock node:fs partially; when a mock omits realpathSync the guard falls back to path.resolve
  typeof realpathSync === "function"
    ? realpathSync(filePath)
    : path.resolve(filePath);

// Resolve the real path of the nearest existing ancestor so the escape check
// works for directories that haven't been created yet — segments that don't
// exist can't be symlinks, so checking the existing ancestor is sufficient.
const getRealPathOfNearestExistingAncestor = (target: string): string => {
  let current = target;

  while (true) {
    try {
      return getRealPath(current);
    } catch (error) {
      // SAFETY: errors thrown by fs realpath calls carry the ErrnoException
      // `code` field; on any other Error the read yields undefined, which
      // safely rethrows below.
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        throw error;
      }

      const parent = path.dirname(current);

      if (parent === current) {
        return path.resolve(current);
      }

      current = parent;
    }
  }
};

// Migration reads can copy a file into a different config. Check the source
// against the same boundary as the destination before carrying anything over.
export const projectPathRefusal = (
  filePath: string,
  action: "migrate" | "read" | "remove" | "write"
): string | null => {
  const projectRoot = getRealPath(process.cwd());
  const targetPath = path.resolve(process.cwd(), filePath);

  if (!isInsidePath(targetPath, projectRoot)) {
    return `Refusing to ${action} outside project: ${filePath}`;
  }

  const parentPath = path.dirname(targetPath);
  const realParentPath = getRealPathOfNearestExistingAncestor(parentPath);

  if (!isInsidePath(realParentPath, projectRoot)) {
    return `Refusing to ${action} through directory outside project: ${filePath}`;
  }

  try {
    const targetStats =
      // oxlint-disable-next-line anti-slop/no-runtime-typeof -- the test suites mock node:fs partially; when a mock omits lstatSync the symlink check is skipped
      typeof lstatSync === "function" ? lstatSync(targetPath) : undefined;

    // Agent instructions can link to another file in the project. Only
    // reading may follow that link, and its target must still be in bounds.
    if (action !== "read" && targetStats?.isSymbolicLink()) {
      return `Refusing to ${action} through symbolic link: ${filePath}`;
    }

    const realTargetPath = getRealPath(targetPath);

    if (!isInsidePath(realTargetPath, projectRoot)) {
      return `Refusing to ${action} outside project: ${filePath}`;
    }
  } catch (error) {
    // SAFETY: errors thrown by fs lstat/realpath calls carry the
    // ErrnoException `code` field; on any other Error the read yields
    // undefined, which safely rethrows below.
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
  }

  return null;
};

export const assertWritableProjectPath = (filePath: string): void => {
  const refusal = projectPathRefusal(filePath, "write");

  if (refusal) {
    throw new Error(refusal);
  }
};

export const removeProjectFile = async (filePath: string): Promise<void> => {
  const refusal = projectPathRefusal(filePath, "remove");

  if (refusal) {
    throw new Error(refusal);
  }

  await rm(filePath, { force: true });
};

export const writeProjectFile = async (
  filePath: string,
  content: string
): Promise<void> => {
  // Validate before creating directories so the guard can't be used to
  // mkdir outside the project
  assertWritableProjectPath(filePath);
  ensureDirectory(filePath);
  await writeFile(filePath, content);
};

const packageJsonPath = "package.json";

export const isJsonObject = (
  value: JsonValue | undefined
): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** `value` as JSON, with the indentation and line endings of `original`. */
export const renderJsonLike = (value: JsonValue, original: string): string => {
  const { insertSpaces, tabSize } = detectJsonFormatting(original);
  const indent = insertSpaces ? tabSize : "\t";

  return withLineEndingsOf(
    `${JSON.stringify(value, null, indent)}\n`,
    original
  );
};

/**
 * Read package.json, let `edit` change it in place, and write it back with the
 * file's own indentation and line endings. The raw document is edited rather
 * than a schema-parsed copy so every key keeps its position; new keys are
 * appended. Returning false from `edit` skips the write.
 */
export const editPackageJson = async (
  edit: (packageJson: JsonObject) => boolean | undefined
): Promise<boolean> => {
  let content: string | undefined;

  try {
    content = await readFile(packageJsonPath, "utf-8");
  } catch {
    content = undefined;
  }

  const packageJson =
    content === undefined
      ? undefined
      : parseJsoncStrict(content, jsonObjectSchema);

  if (
    content === undefined ||
    !packageJson ||
    !packageJsonSchema.safeParse(packageJson).success
  ) {
    throw new UltraciteSetupError(
      "Failed to parse package.json: file is missing or invalid"
    );
  }

  if (edit(packageJson) === false) {
    return false;
  }

  await writeProjectFile(packageJsonPath, renderJsonLike(packageJson, content));

  return true;
};

const mergeInto = (
  packageJson: JsonObject,
  key: string,
  values: Record<string, string>
): void => {
  const existing = packageJson[key];
  const merged: JsonObject = {};

  if (isJsonObject(existing)) {
    Object.assign(merged, existing);
  }

  packageJson[key] = Object.assign(merged, values);
};

export const updatePackageJson = async ({
  dependencies,
  devDependencies,
  scripts,
  type,
}: {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  scripts?: Record<string, string>;
  type?: string;
}) => {
  await editPackageJson((packageJson) => {
    if (type) {
      packageJson.type = type;
    }

    if (devDependencies) {
      mergeInto(packageJson, "devDependencies", devDependencies);
    }

    if (dependencies) {
      mergeInto(packageJson, "dependencies", dependencies);
    }

    if (scripts) {
      mergeInto(packageJson, "scripts", scripts);
    }

    return true;
  });
};

// The peers npm overrides point at the version the project itself depends on.
type OverriddenPeer = "eslint" | "typescript";

// npm's reference to that version, such as "$eslint".
const ownVersion = (peer: OverriddenPeer): string => `$${peer}`;

const dependsOn = (packageJson: JsonObject, name: string): boolean =>
  [
    packageJson.dependencies,
    packageJson.devDependencies,
    packageJson.optionalDependencies,
    packageJson.peerDependencies,
  ].some((dependencies) => isJsonObject(dependencies) && name in dependencies);

// One package's npm override with a peer pointed at the project's own
// version, keeping what the project already overrides for it. A version
// override moves under ".", npm's key for the package itself once the entry
// also overrides a dependency.
const withPeer = (
  existing: JsonValue | undefined,
  peer: OverriddenPeer
): JsonObject => {
  if (isJsonObject(existing)) {
    return { ...existing, [peer]: ownVersion(peer) };
  }

  const version = z.string().safeParse(existing);

  return version.success
    ? { ".": version.data, [peer]: ownVersion(peer) }
    : { [peer]: ownVersion(peer) };
};

// Adds each package's override to a package.json, leaving one the project
// already has for that peer as it is. Returns whether anything changed.
const addPeerOverrides = (
  packageJson: JsonObject,
  packageNames: readonly string[],
  peer: OverriddenPeer
): boolean => {
  const overrides: JsonObject = isJsonObject(packageJson.overrides)
    ? { ...packageJson.overrides }
    : {};

  const missing = packageNames.filter((name) => {
    const existing = overrides[name];

    return !(isJsonObject(existing) && peer in existing);
  });

  if (missing.length === 0) {
    return false;
  }

  for (const name of missing) {
    overrides[name] = withPeer(overrides[name], peer);
  }

  packageJson.overrides = overrides;

  return true;
};

/**
 * Add an npm `overrides` entry for each package that points its `eslint` peer
 * at the project's own ESLint (`"$eslint"`), so npm installs plugins whose
 * peer range hasn't caught up with the ESLint release. An `eslint` override
 * the project already has for a package is left as it is.
 */
export const addEslintPeerOverrides = async (
  packageNames: readonly string[]
): Promise<void> => {
  if (packageNames.length === 0) {
    return;
  }

  await editPackageJson((packageJson) =>
    addPeerOverrides(packageJson, packageNames, "eslint")
  );
};

/**
 * The same for packages whose `typescript` peer range leaves out a version
 * they run on. A project that doesn't depend on TypeScript is left alone: npm
 * picks a version the package takes, and can't resolve `"$typescript"`.
 */
export const addTypescriptPeerOverrides = async (
  packageNames: readonly string[]
): Promise<void> => {
  if (packageNames.length === 0) {
    return;
  }

  await editPackageJson(
    (packageJson) =>
      dependsOn(packageJson, "typescript") &&
      addPeerOverrides(packageJson, packageNames, "typescript")
  );
};

// Removes the overrides that point a peer at the project's own version, for
// the packages given or for all of them. Returns whether anything changed.
const removePeerOverrides = (
  packageJson: JsonObject,
  peer: OverriddenPeer,
  packageNames?: readonly string[]
): boolean => {
  if (!isJsonObject(packageJson.overrides)) {
    return false;
  }

  const overrides: JsonObject = {};
  let changed = false;

  for (const [name, value] of Object.entries(packageJson.overrides)) {
    if (
      !isJsonObject(value) ||
      value[peer] !== ownVersion(peer) ||
      packageNames?.includes(name) === false
    ) {
      overrides[name] = value;
      continue;
    }

    changed = true;

    const { [peer]: _peer, ...rest } = value;
    const keys = Object.keys(rest);

    // withPeer moved a version override under ".".
    if (keys.length === 1 && rest["."] !== undefined) {
      overrides[name] = rest["."];
    } else if (keys.length > 0) {
      overrides[name] = rest;
    }
  }

  if (!changed) {
    return false;
  }

  if (Object.keys(overrides).length > 0) {
    packageJson.overrides = overrides;
  } else {
    delete packageJson.overrides;
  }

  return true;
};

/**
 * Remove the overrides that point at a project's own ESLint (`"$eslint"`) once
 * it no longer has one. npm crashes on a reference to a package the project
 * doesn't depend on. Returns whether anything changed.
 */
export const removeEslintPeerOverrides = (packageJson: JsonObject): boolean =>
  !dependsOn(packageJson, "eslint") &&
  removePeerOverrides(packageJson, "eslint");

/**
 * Remove the overrides that point the given packages at a project's own
 * TypeScript, for packages it no longer has. Returns whether anything changed.
 */
export const removeTypescriptPeerOverrides = (
  packageJson: JsonObject,
  packageNames: readonly string[]
): boolean => removePeerOverrides(packageJson, "typescript", packageNames);

/**
 * The config writers generate ESM modules. Writing one into a JSON/YAML/TOML
 * rc file or a CommonJS module corrupts the config, so updates must check the
 * target can actually hold ESM before overwriting it in place.
 */
export const canHoldEsmConfig = (filePath: string): boolean => {
  if (filePath.endsWith(".mjs") || filePath.endsWith(".mts")) {
    return true;
  }

  if (filePath.endsWith(".js") || filePath.endsWith(".ts")) {
    return readPackageJsonSync()?.type === "module";
  }

  return false;
};

const SAFE_IDENTIFIER = /^[a-z][a-z0-9-]*$/u;

/**
 * Validates that a framework name is safe to interpolate into generated code.
 * Throws if the name contains characters outside [a-z0-9-].
 */
export const validateFrameworkName = (name: string): string => {
  if (!SAFE_IDENTIFIER.test(name)) {
    throw new Error(
      `Invalid framework name "${name}": must match ${SAFE_IDENTIFIER}`
    );
  }

  return name;
};

export type Linter = "biome" | "bun" | "eslint" | "oxlint";

// Canonical config file-name lists for each tool. These are the single source
// of truth shared by the linter writers, the init migration step, and doctor.ts
// so the lists can't drift apart. Ordering matters: the writers return the first
// existing match, so entries are listed in resolution precedence.
export const biomeConfigNames = [
  "biome.json",
  "biome.jsonc",
  ".biome.json",
  ".biome.jsonc",
] as const;

// ESLint flat config file locations, in the order ESLint looks for them
// (FLAT_CONFIG_FILENAMES in eslint/lib/config/config-loader.js).
// https://eslint.org/docs/latest/use/configure/configuration-files
export const eslintConfigNames = [
  "eslint.config.js",
  "eslint.config.mjs",
  "eslint.config.cjs",
  "eslint.config.ts",
  "eslint.config.mts",
  "eslint.config.cts",
] as const;

// Legacy (pre-flat) ESLint config file locations, migrated away from on init.
export const legacyEslintConfigNames = [
  ".eslintrc",
  ".eslintrc.json",
  ".eslintrc.js",
  ".eslintrc.cjs",
  ".eslintrc.yaml",
  ".eslintrc.yml",
] as const;

// Prettier config file locations, in the order Prettier searches a
// directory (after the "prettier" key in package.json).
// https://prettier.io/docs/configuration
export const prettierConfigNames = [
  ".prettierrc",
  ".prettierrc.json",
  ".prettierrc.yml",
  ".prettierrc.yaml",
  ".prettierrc.json5",
  ".prettierrc.js",
  "prettier.config.js",
  ".prettierrc.ts",
  "prettier.config.ts",
  ".prettierrc.mjs",
  "prettier.config.mjs",
  ".prettierrc.mts",
  "prettier.config.mts",
  ".prettierrc.cjs",
  "prettier.config.cjs",
  ".prettierrc.cts",
  "prettier.config.cts",
  ".prettierrc.toml",
] as const;

// Stylelint config file locations, in the order Stylelint (through
// cosmiconfig) searches a directory, after the "stylelint" key in
// package.json.
// https://stylelint.io/user-guide/configure
export const stylelintConfigNames = [
  ".stylelintrc",
  ".stylelintrc.json",
  ".stylelintrc.yaml",
  ".stylelintrc.yml",
  ".stylelintrc.js",
  ".stylelintrc.ts",
  ".stylelintrc.cjs",
  ".stylelintrc.mjs",
  "stylelint.config.js",
  "stylelint.config.ts",
  "stylelint.config.cjs",
  "stylelint.config.mjs",
] as const;

// Oxlint and oxfmt each load exactly one config per directory and refuse to
// run when two of these sit side by side. Ultracite writes the .ts form in an
// ES module package and the .mts form otherwise (see resolveEsmConfigPath);
// the JSON forms are what `oxlint --init` / `oxfmt --init` create.
export const oxlintConfigNames = [
  ".oxlintrc.json",
  ".oxlintrc.jsonc",
  "oxlint.config.ts",
  "oxlint.config.mts",
] as const;

export const oxfmtConfigNames = [
  "oxfmt.config.ts",
  "oxfmt.config.mts",
  ".oxfmtrc.json",
  ".oxfmtrc.jsonc",
] as const;

export const VITE_CONFIG = "vite.config.ts";

export const viteConfigNames = [
  "vite.config.js",
  "vite.config.mjs",
  VITE_CONFIG,
  "vite.config.cjs",
  "vite.config.mts",
  "vite.config.cts",
];

export interface EsmConfigPaths {
  // Both forms exist, which the tools refuse to load; nothing can be written.
  conflict: boolean;
  existing: string | null;
  target: string;
}

// A migration can merge several rc files and rename the existing module.
// If any input is unsafe, leave the whole set in place.
export const configMigrationRefusal = (
  paths: EsmConfigPaths,
  rcFiles: readonly string[]
): string | null => {
  for (const input of [paths.existing ?? paths.target, ...rcFiles]) {
    const refusal = projectPathRefusal(input, "migrate");

    if (refusal) {
      return refusal;
    }
  }

  return null;
};

/**
 * Which of a TS config's two names (`name.ts` / `name.mts`) to read and
 * write. Node loads ES module syntax from a .ts file only when package.json
 * says "type": "module": without a "type" it prints a
 * MODULE_TYPELESS_PACKAGE_JSON warning on every run, and with "commonjs" it
 * can't load it at all. A .mts file is always an ES module, so a new config
 * gets .ts in an ES module package and .mts otherwise. An existing config
 * keeps its name, except a .ts config in a "commonjs" package, which can't
 * load and moves to .mts. init never changes "type" itself: that would
 * change how every .js file in the package is loaded.
 */
export const resolveEsmConfigPath = (
  tsPath: string,
  mtsPath: string
): EsmConfigPaths => {
  const hasTs = exists(tsPath);
  const hasMts = exists(mtsPath);
  const type = readPackageJsonSync()?.type;

  if (hasTs && hasMts) {
    return { conflict: true, existing: null, target: tsPath };
  }

  if (hasMts) {
    return { conflict: false, existing: mtsPath, target: mtsPath };
  }

  if (hasTs) {
    return {
      conflict: false,
      existing: tsPath,
      target: type === "commonjs" ? mtsPath : tsPath,
    };
  }

  return {
    conflict: false,
    existing: null,
    target: type === "module" ? tsPath : mtsPath,
  };
};

// Map dep package names → framework IDs to enable. Multiple IDs cover
// meta-frameworks (e.g. Next.js implies React).
const FRAMEWORK_DEPENDENCIES = new Map<string, readonly Framework[]>([
  ["@angular/core", ["angular"]],
  ["@builder.io/qwik", ["qwik"]],
  ["@nestjs/core", ["nestjs"]],
  ["@playwright/test", ["playwright"]],
  ["@qwik.dev/core", ["qwik"]],
  ["@remix-run/node", ["remix"]],
  ["@remix-run/react", ["react", "remix"]],
  ["@tanstack/react-query", ["react", "tanstack"]],
  ["@tanstack/react-router", ["react", "tanstack"]],
  ["@tanstack/react-start", ["react", "tanstack"]],
  ["astro", ["astro"]],
  ["cypress", ["cypress"]],
  ["drizzle-orm", ["drizzle"]],
  ["jest", ["jest"]],
  ["next", ["react", "next"]],
  ["nuxt", ["vue"]],
  ["react", ["react"]],
  ["react-native", ["react", "react-native"]],
  ["react-router", ["react", "remix"]],
  ["solid-js", ["solid"]],
  // Storybook 7 and later install the `storybook` CLI package alongside the
  // framework packages (@storybook/react-vite and so on).
  ["storybook", ["storybook"]],
  ["svelte", ["svelte"]],
  ["vessel-react", ["react", "vessel"]],
  ["vitest", ["vitest"]],
  ["vue", ["vue"]],
]);

interface DependencyFields {
  dependencies?: Record<string, string | undefined>;
  devDependencies?: Record<string, string | undefined>;
  peerDependencies?: Record<string, string | undefined>;
}

const collectDeps = (pkg: DependencyFields | undefined): string[] => {
  if (!pkg) {
    return [];
  }

  return [
    ...Object.keys(pkg.dependencies ?? {}),
    ...Object.keys(pkg.devDependencies ?? {}),
    ...Object.keys(pkg.peerDependencies ?? {}),
  ];
};

const declaredTurboRange = (
  pkg: DependencyFields | undefined
): string | undefined =>
  pkg?.dependencies?.turbo ??
  pkg?.devDependencies?.turbo ??
  pkg?.peerDependencies?.turbo;

// Turborepo comes from a `turbo` dependency, but only with a turbo.json or
// turbo.jsonc in the project, as without one the ESLint preset's rule reports
// every variable. And only when every `turbo` range reaches
// eslint-plugin-turbo's peer, since npm won't install the plugin next to an
// older turbo. A range semver can't read (`catalog:`, `workspace:*`) counts.
const usesTurborepo = (turboRanges: (string | undefined)[]): boolean => {
  const declared = turboRanges.filter((range) => range !== undefined);

  return (
    declared.length > 0 &&
    declared.every(
      (range) =>
        validRange(range) === null ||
        intersects(range, eslintPluginTurboPeerRange)
    ) &&
    ["turbo.json", "turbo.jsonc"].some((name) => exists(name))
  );
};

/**
 * Scan the project's package.json (and workspace package.jsons in monorepos)
 * for known framework dependencies. Returns the framework IDs to pre-select
 * in the init prompt. Best-effort — returns whatever it can find on error.
 */
export const detectFrameworks = async (): Promise<Framework[]> => {
  const detected = new Set<Framework>();

  try {
    const rootPkg = await readPackageJson();
    const deps = new Set(collectDeps(rootPkg));
    const turboRanges = [declaredTurboRange(rootPkg)];

    // find-workspaces resolves npm/yarn/pnpm/lerna workspace declarations
    // (including negated globs) to the member packages of a monorepo.
    for (const workspace of findWorkspaces() ?? []) {
      for (const dep of collectDeps(workspace.package)) {
        deps.add(dep);
      }

      turboRanges.push(declaredTurboRange(workspace.package));
    }

    for (const dep of deps) {
      const frameworks = FRAMEWORK_DEPENDENCIES.get(dep);

      if (frameworks) {
        for (const framework of frameworks) {
          detected.add(framework);
        }
      }
    }

    if (usesTurborepo(turboRanges)) {
      detected.add("turborepo");
    }
  } catch {
    // best-effort — fall through with whatever we collected
  }

  return [...detected];
};

/** The first of a tool's config files that is in the project root. */
export const findRootConfig = (names: readonly string[]): string | null =>
  names.map((name) => `./${name}`).find((file) => exists(file)) ?? null;

/** The first of a tool's config files in the workspace at `dir`. */
export const findWorkspaceConfig = (
  names: readonly string[],
  dir: string
): string | null =>
  names.map((name) => `${dir}/${name}`).find((file) => exists(`./${file}`)) ??
  null;

/**
 * Walk up from startDir looking for the first existing file from fileNames,
 * mirroring how the linters themselves (and detectLinter) resolve configs —
 * so doctor's checks agree with what check/fix actually use in monorepos.
 */
export const findNearestFile = (
  fileNames: readonly string[],
  startDir = process.cwd()
): { dir: string; fileName: string; path: string } | null => {
  // empathic checks the names in order within each directory before moving to
  // the parent, matching how the linters themselves resolve configs.
  const found = findUpAny([...fileNames], { cwd: startDir });

  if (!found) {
    return null;
  }

  return {
    dir: path.dirname(found),
    fileName: path.basename(found),
    path: found,
  };
};

// The Bun provider writes the same oxlint.config.ts and oxfmt.config.ts as
// the Oxlint one, but imports `defineConfig` from ultracite/bun (see
// config/bun/index.mjs), which is what tells the two apart.
//
// So the question is which modules a config imports from. It is asked on
// every check and fix, which is why the file is scanned instead of parsed.
// The scan takes a module name only from a string that follows `from`. A
// config switched by hand often keeps the other provider's import commented
// out, and neither a comment nor the words inside another string import
// anything.
const BUN_CONFIG_MODULE_NAME = "ultracite/bun";
const OXFMT_MODULE_NAME = "oxfmt";

// `from` as the last word of the code before a string.
const FROM_RE = /(?<![\p{ID_Continue}$])from\s*$/u;

// The end of an import or re-export that only brings in types, which is gone
// by the time the file runs: `import type { A } from`, `import type * as a
// from`, `import type A from`, and each after `export`. `import type from`
// is a value that happens to be named `type`.
const TYPE_FROM_RE =
  /(?<![\p{ID_Continue}$.])(?:import|export)\s+type\s*(?:\{[^}]*\}|\*(?:\s*as\s+[\p{ID_Start}$_][\p{ID_Continue}$]*)?|\s[\p{ID_Start}$_][\p{ID_Continue}$]*)\s*from\s*$/u;

const QUOTES = new Set(['"', "'", "`"]);

// Where the line that `start` is on ends: at any of JavaScript's four line
// terminators, since each of them ends a `//` comment.
const lineEnd = (source: string, start: number): number => {
  const terminator = /[\n\r\u2028\u2029]/gu;
  terminator.lastIndex = start;

  return terminator.exec(source)?.index ?? source.length;
};

// Where the string that opens at `start` ends. One left open ends with its
// line, unless it is a template literal.
const stringEnd = (source: string, start: number): number => {
  const quote = source[start];
  let index = start + 1;

  while (index < source.length) {
    const char = source[index];

    if (char === quote) {
      return index + 1;
    }

    if ((char === "\n" || char === "\r") && quote !== "`") {
      return index;
    }

    index += char === "\\" ? 2 : 1;
  }

  return source.length;
};

// Where the comment that opens at `start` ends, or null when no comment opens
// there.
const commentEnd = (source: string, start: number): number | null => {
  const opener = source.slice(start, start + 2);

  if (opener === "//") {
    return lineEnd(source, start);
  }

  if (opener !== "/*") {
    return null;
  }

  const end = source.indexOf("*/", start + 2);

  return end === -1 ? source.length : end + 2;
};

/**
 * The module names a source file's `from` clauses name, with or without the
 * ones that only bring in types. A string is read whole, so the `//` of a URL
 * in one opens no comment, and an import written out inside one isn't an
 * import.
 */
const importSources = (source: string, types: boolean): Set<string> => {
  const sources = new Set<string>();
  // The code since the last string, comments left out.
  let code: string[] = [];
  let from = 0;
  let index = 0;

  while (index < source.length) {
    const comment = commentEnd(source, index);
    const quote = source[index] ?? "";

    if (comment !== null) {
      code.push(source.slice(from, index));
      from = comment;
      index = comment;
    } else if (QUOTES.has(quote)) {
      const end = stringEnd(source, index);
      code.push(source.slice(from, index));

      const clause = quote === "`" ? "" : code.join(" ");

      if (FROM_RE.test(clause) && (types || !TYPE_FROM_RE.test(clause))) {
        sources.add(source.slice(index + 1, end - 1));
      }

      code = [];
      from = end;
      index = end;
    } else {
      index += 1;
    }
  }

  return sources;
};

const fileImportsFrom = (
  filePath: string,
  moduleName: string,
  types: boolean
): boolean => {
  try {
    return importSources(readFileSync(filePath, "utf-8"), types).has(
      moduleName
    );
  } catch {
    return false;
  }
};

/**
 * Whether an Oxlint or oxfmt config file was written for the Bun provider:
 * it takes a value from `ultracite/bun`, which is the `defineConfig` it runs.
 * A type imported from there says nothing about which one that is.
 */
export const isBunConfig = (configPath: string): boolean =>
  fileImportsFrom(configPath, BUN_CONFIG_MODULE_NAME, false);

/**
 * Whether an oxfmt config imports from the `oxfmt` package, a type included.
 * `bun fmt` supplies that module to the config it loads, but the type checker
 * needs the package installed to resolve the import. An `.oxfmtrc.json`, or a
 * module that exports a plain object, imports nothing from it.
 */
export const importsOxfmt = (configPath: string): boolean =>
  fileImportsFrom(configPath, OXFMT_MODULE_NAME, true);

export const findStandaloneLinterConfig = (startDir = process.cwd()) => {
  // Precedence is per-directory: the nearest directory wins, and within a
  // directory Biome beats ESLint beats Oxlint — the concatenated name list
  // preserves that order at every level of the walk. Bun shares Oxlint's
  // config files and is told apart by their contents.
  const found = findNearestFile(
    [...biomeConfigNames, ...eslintConfigNames, ...oxlintConfigNames],
    startDir
  );

  if (!found) {
    return null;
  }

  if (biomeConfigNames.some((name) => name === found.fileName)) {
    return { ...found, linter: "biome" as const };
  }

  if (eslintConfigNames.some((name) => name === found.fileName)) {
    return { ...found, linter: "eslint" as const };
  }

  return isBunConfig(found.path)
    ? { ...found, linter: "bun" as const }
    : { ...found, linter: "oxlint" as const };
};

export const detectLinter = (startDir = process.cwd()): Linter | null =>
  findStandaloneLinterConfig(startDir)?.linter ?? null;
