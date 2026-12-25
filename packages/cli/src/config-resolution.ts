import { readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import process from "node:process";

import { exports as resolvePackageExports } from "resolve.exports";
import type { Package } from "resolve.exports";
import { z } from "zod";

import { UltraciteSetupError } from "./errors";
import { detectVitePlus } from "./linters/vite-plus-config";
import { biomeConfigSchema, parseJsonc } from "./schemas";
import {
  biomeConfigNames,
  detectLinter,
  exists,
  findStandaloneLinterConfig,
} from "./utils";
import type { Linter } from "./utils";

const PACKAGE_NAME = "ultracite";

const BIOME_EXTENDS_SPECIFIER = "ultracite/biome/core";

// The package specifier each linter's generated config resolves at runtime.
// Ultracite has no "." export, so resolution always goes through a subpath.
const linterSpecifiers = {
  biome: BIOME_EXTENDS_SPECIFIER,
  bun: "ultracite/bun",
  eslint: "ultracite/eslint/core",
  oxlint: "ultracite/oxlint/core",
} satisfies Record<Linter, string>;

/**
 * The filesystem reads this module needs, injectable so tests can describe a
 * project layout without mocking node:fs globally.
 */
export interface ConfigFileSystem {
  exists: (filePath: string) => boolean;
  readFile: (filePath: string) => string;
  /** Resolves symbolic links; a layout without any can leave it out. */
  realpath?: (filePath: string) => string;
}

const nodeFileSystem: ConfigFileSystem = {
  exists,
  readFile: (filePath) => readFileSync(filePath, "utf-8"),
  realpath: (filePath) => {
    try {
      return realpathSync(filePath);
    } catch {
      return filePath;
    }
  },
};

const walkUp = <T>(
  startDir: string,
  visit: (dir: string) => T | null
): T | null => {
  let dir = startDir;

  while (true) {
    const result = visit(dir);

    if (result !== null) {
      return result;
    }

    const parent = path.dirname(dir);

    if (parent === dir) {
      return null;
    }

    dir = parent;
  }
};

const findPackageDir = (
  name: string,
  startDir: string,
  fs: ConfigFileSystem
): string | null =>
  walkUp(startDir, (dir) => {
    const packageDir = path.join(dir, "node_modules", name);

    return fs.exists(path.join(packageDir, "package.json")) ? packageDir : null;
  });

const findUltracitePackage = (
  startDir: string,
  fs: ConfigFileSystem
): string | null => findPackageDir(PACKAGE_NAME, startDir, fs);

// The manifest fields the version and hand-off checks read; everything else
// in an installed package.json is irrelevant here. A string `bin` is npm's
// shorthand for a single executable named after the package, so it's
// normalised to the record form at the parse boundary.
const installedPackageManifestSchema = (name: string) =>
  z.looseObject({
    bin: z
      .union([
        z.string().transform((bin) => ({ [name]: bin })),
        z.record(z.string(), z.string()),
      ])
      .optional(),
    version: z.string().optional(),
  });

export interface InstalledPackage {
  dir: string;
  manifest: {
    bin?: Record<string, string>;
    version?: string;
  };
}

/**
 * Locate a package the way the linters do — through the nearest node_modules
 * walking up from `cwd` — and read its manifest. Returns null when it isn't
 * installed in the project or its package.json can't be parsed. Like
 * `resolveFrom`, this deliberately avoids `require.resolve`, which under Bun
 * can fall back to a global cache and report packages the project lacks.
 */
export const findInstalledPackage = (
  name: string,
  cwd = process.cwd(),
  fs: ConfigFileSystem = nodeFileSystem
): InstalledPackage | null => {
  const dir = findPackageDir(name, cwd, fs);

  if (!dir) {
    return null;
  }

  try {
    const manifest = installedPackageManifestSchema(name).safeParse(
      JSON.parse(fs.readFile(path.join(dir, "package.json")))
    );

    return manifest.success ? { dir, manifest: manifest.data } : null;
  } catch {
    return null;
  }
};

/**
 * Locate one of an installed package's dependencies the way Node resolves it
 * from inside that package: from the package's real directory (pnpm and Bun
 * link packages out of a store, next to their own dependencies), then up
 * through each node_modules.
 */
export const findPackageDependency = (
  name: string,
  parent: InstalledPackage,
  fs: ConfigFileSystem = nodeFileSystem
): InstalledPackage | null =>
  findInstalledPackage(name, fs.realpath?.(parent.dir) ?? parent.dir, fs);

/**
 * Resolve a package specifier the way Biome/ESLint/Oxlint do: through the
 * project's node_modules and the `exports` map found there.
 *
 * Deliberately not `require.resolve` — under Bun, that falls back to the global
 * auto-install cache and resolves specifiers the project's own node_modules
 * can't, which is exactly the state we need to detect.
 */
const resolveFrom = (
  specifier: string,
  dir: string,
  fs: ConfigFileSystem = nodeFileSystem
): string | null => {
  const packageDir = findUltracitePackage(dir, fs);

  if (!packageDir) {
    return null;
  }

  // resolve.exports's own Package type is the contract the parsed manifest is
  // read against; the library tolerates missing/malformed exports fields.
  let pkg: Package;

  try {
    pkg = JSON.parse(fs.readFile(path.join(packageDir, "package.json")));
  } catch {
    return null;
  }

  const subpath = `.${specifier.slice(PACKAGE_NAME.length)}`;

  let targets: readonly string[] | undefined;

  try {
    // Conditional exports ({ types, default }) resolve to their "default"
    // branch — the only condition a linter reading a config file off disk
    // cares about. `unsafe` keeps resolve.exports from adding the node/import
    // conditions on top of it.
    targets =
      resolvePackageExports(pkg, subpath, { unsafe: true }) ?? undefined;
  } catch {
    // resolve.exports throws when the subpath matches no export entry.
    return null;
  }

  const [target] = targets ?? [];

  if (!target) {
    return null;
  }

  const resolved = path.join(packageDir, target);

  return fs.exists(resolved) ? resolved : null;
};

// Yarn Plug'n'Play installs packages without a node_modules folder, so the
// node_modules lookups above can't see them.
const pnpManifests = [".pnp.cjs", ".pnp.js"];

export const isYarnPnp = (
  cwd = process.cwd(),
  fs: ConfigFileSystem = nodeFileSystem
): boolean =>
  walkUp(cwd, (dir) =>
    pnpManifests.some((name) => fs.exists(path.join(dir, name))) ? true : null
  ) ?? false;

export const canResolveUltracite = (
  linter: Linter,
  cwd = process.cwd(),
  fs: ConfigFileSystem = nodeFileSystem
): boolean => resolveFrom(linterSpecifiers[linter], cwd, fs) !== null;

const findBiomeConfig = (
  startDir: string,
  fs: ConfigFileSystem
): string | null =>
  walkUp(startDir, (dir) => {
    for (const name of biomeConfigNames) {
      const configPath = path.join(dir, name);

      if (fs.exists(configPath)) {
        return configPath;
      }
    }

    return null;
  });

// The `extends` entries of a Biome config; a string is Biome's "//"
// shorthand for inheriting the root config of a monorepo.
const readBiomeExtends = (
  configPath: string,
  fs: ConfigFileSystem
): string[] => {
  try {
    const config = parseJsonc(fs.readFile(configPath), biomeConfigSchema);

    return [config?.extends ?? []].flat();
  } catch {
    return [];
  }
};

const BIOME_ROOT_EXTENDS = "//";

/**
 * The Biome config that applies from `startDir`. A nested monorepo config
 * that extends "//" inherits the root config, which is where Ultracite's
 * presets live, so resolution continues above it.
 */
export const findEffectiveBiomeConfig = (
  startDir = process.cwd(),
  fs: ConfigFileSystem = nodeFileSystem
): string | null => {
  let configPath = findBiomeConfig(startDir, fs);

  while (
    configPath &&
    readBiomeExtends(configPath, fs).includes(BIOME_ROOT_EXTENDS)
  ) {
    const configDir = path.dirname(configPath);
    const parentDir = path.dirname(configDir);

    const rootConfig =
      parentDir === configDir ? null : findBiomeConfig(parentDir, fs);

    if (!rootConfig) {
      return configPath;
    }

    configPath = rootConfig;
  }

  return configPath;
};

const extendsUltracite = (configPath: string, fs: ConfigFileSystem): boolean =>
  readBiomeExtends(configPath, fs).includes(BIOME_EXTENDS_SPECIFIER);

/**
 * Biome resolves `extends` package specifiers itself, from the config file's
 * directory, and reports an opaque "module not found" when it can't. That
 * happens whenever Ultracite isn't installed in the project — easy to miss,
 * because `npx ultracite check` / `bunx ultracite check` still run the CLI
 * from a temp cache, so the command itself works.
 *
 * Returns the config whose `extends` can't be resolved, or null when there's
 * nothing to warn about: no Biome config, a config that doesn't extend
 * Ultracite (e.g. one pointing at a relative path), or a resolvable one.
 */
export const findUnresolvableBiomeConfig = (
  cwd = process.cwd(),
  fs: ConfigFileSystem = nodeFileSystem
): string | null => {
  const configPath = findEffectiveBiomeConfig(cwd, fs);

  if (!configPath || !extendsUltracite(configPath, fs)) {
    return null;
  }

  return resolveFrom(BIOME_EXTENDS_SPECIFIER, path.dirname(configPath), fs)
    ? null
    : configPath;
};

export const buildUnresolvableBiomeConfigMessage = (
  configPath: string
): string =>
  [
    `${path.basename(configPath)} extends "${BIOME_EXTENDS_SPECIFIER}", but Ultracite could not be resolved from ${path.dirname(configPath)}.`,
    "Biome loads that config from your project's node_modules, so Ultracite has to be installed there — running the CLI through npx/bunx doesn't install it.",
    "Add it as a dev dependency (e.g. `npm install --save-dev ultracite`) and try again.",
  ].join(" ");

/** Throws when the project's Biome config extends an Ultracite it can't find. */
export const assertBiomeConfigResolvable = (): void => {
  const configPath = findUnresolvableBiomeConfig();

  if (configPath) {
    throw new UltraciteSetupError(
      buildUnresolvableBiomeConfigMessage(configPath)
    );
  }
};

export const detectToolchain = (startDir = process.cwd()) => {
  const vitePlus = detectVitePlus(startDir);

  if (vitePlus) {
    const standalone = findStandaloneLinterConfig(startDir);

    if (
      !standalone ||
      standalone.dir.length < vitePlus.dir.length ||
      (standalone.dir === vitePlus.dir && standalone.linter === "oxlint")
    ) {
      return { linter: "oxlint" as const, vitePlus };
    }

    return { linter: standalone.linter, vitePlus: undefined };
  }

  return { linter: detectLinter(startDir), vitePlus: undefined };
};

export { UltraciteSetupError } from "./errors";
