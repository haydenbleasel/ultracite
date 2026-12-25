import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

import { intro, log, outro, spinner } from "@clack/prompts";
import { parse } from "jsonc-parser";
import type { ParseError } from "jsonc-parser";
import { gtr, satisfies, valid } from "semver";

import packageJson from "../../package.json" with { type: "json" };
import {
  canResolveUltracite,
  findInstalledPackage,
  findPackageDependency,
  isYarnPnp,
  detectToolchain,
} from "../config-resolution";
import type { InstalledPackage } from "../config-resolution";
import { getConfiguredPlugins, pluginRuleSources } from "../configured-plugins";
import {
  MIN_BUN_VERSION,
  toolchainPeerRanges,
  undeclaredPluginDependencies,
} from "../dependencies";
import type { ToolchainPackageName } from "../dependencies";
import { hasBunLint, isBunTooOld, readBunVersion } from "../linters/bun";
import { readCoreEnv } from "../linters/oxlint";
import type { CoreEnv, EnvBlocker } from "../linters/oxlint";
import { vitePlusCompatibilityError } from "../linters/vite-plus";
import { vitePlusLintConfig } from "../linters/vite-plus-config";
import type { VitePlusSetup } from "../linters/vite-plus-config";
import { biomeConfigSchema, readPackageJsonSync } from "../schemas";
import { spawnSync } from "../spawn-sync";
import { usesClassicJsxRuntime } from "../tsconfig";
import { installedTypescriptProblem } from "../typescript-version";
import {
  biomeConfigNames,
  eslintConfigNames,
  findNearestFile,
  importsOxfmt,
  isBunConfig,
  legacyEslintConfigNames,
  oxfmtConfigNames,
  oxlintConfigNames,
  prettierConfigNames,
  stylelintConfigNames,
} from "../utils";
import type { Linter } from "../utils";

export interface DiagnosticCheck {
  message: string;
  name: string;
  status: "fail" | "pass" | "warn";
}

// Check names, each reused across a check's pass/warn/fail branches.
const BIOME_CHECK = "Biome configuration";
const ESLINT_CHECK = "ESLint configuration";
const PRETTIER_CHECK = "Prettier configuration";
const STYLELINT_CHECK = "Stylelint configuration";
const BIOME_JSX_RUNTIME_CHECK = "Biome JSX runtime";
const OXLINT_CHECK = "Oxlint configuration";
const OXLINT_ENV_CHECK = "Oxlint environment";
const OXFMT_CHECK = "oxfmt configuration";
const BUN_CHECK = "Bun installation";
const BUN_FORMAT_CONFIG_CHECK = "Bun formatter configuration";
const BUNFIG_CHECK = "bunfig.toml";
const BUN_SCRIPTS_CHECK = "Bun scripts";
const ULTRACITE_DEP_CHECK = "Ultracite dependency";
const CONFLICTING_TOOLS_CHECK = "Conflicting tools";
const TYPESCRIPT_CHECK = "TypeScript version";
const PLUGIN_VERSIONS_CHECK = "Plugin versions";
const DOCTOR_COMPLETE = "Doctor complete";
export const DOCTOR_FAILED = "Doctor checks failed";

// ---------------------------------------------------------------------------
// Installation checks
// ---------------------------------------------------------------------------

const checkToolInstallation = (
  tool: string,
  required: boolean
): DiagnosticCheck => {
  const result = spawnSync(tool, ["--version"]);

  if (result.status === 0 && result.stdout) {
    // `vp --version` goes on to list every tool Vite+ bundles.
    const [version] = String(result.stdout).trim().split(/\r?\n/u);

    return {
      message: `${tool} is installed (${version})`,
      name: `${tool} installation`,
      status: "pass",
    };
  }

  return {
    message: `${tool} is not installed${required ? "" : " (optional)"}`,
    name: `${tool} installation`,
    status: required ? "fail" : "warn",
  };
};

/**
 * Compare an installed version against the range this Ultracite release was
 * verified with. Presets reference rule keys by name, so a tool or plugin
 * that's too old rejects the config outright — the "Found an unknown key"
 * crash — which is exactly what this catches before `check`/`fix` run into it.
 */
const checkVersion = (
  packageName: string,
  version: string,
  range: string
): DiagnosticCheck => {
  const name = `${packageName} version`;

  if (!valid(version)) {
    return {
      message: `${packageName} reports an unrecognized version (${version}); Ultracite ${packageJson.version} was verified against ${range}`,
      name,
      status: "warn",
    };
  }

  if (satisfies(version, range, { includePrerelease: true })) {
    return {
      message: `${packageName} ${version} satisfies ${range}`,
      name,
      status: "pass",
    };
  }

  if (gtr(version, range, { includePrerelease: true })) {
    return {
      message: `${packageName} ${version} is newer than Ultracite ${packageJson.version} supports (${range}) — update Ultracite once a release supports it`,
      name,
      status: "warn",
    };
  }

  return {
    message: `${packageName} ${version} is older than Ultracite ${packageJson.version} requires (${range}) — run \`ultracite upgrade\``,
    name,
    status: "fail",
  };
};

/**
 * Compare the tool installed in the project against its optional peer
 * dependency range.
 */
const checkToolVersion = (
  packageName: ToolchainPackageName,
  required: boolean
): DiagnosticCheck | null => {
  const range = toolchainPeerRanges[packageName];
  const name = `${packageName} version`;
  const version = findInstalledPackage(packageName)?.manifest.version;

  if (!version) {
    // Optional tools that aren't installed are already reported by the
    // installation check; there's no version to compare.
    if (!required) {
      return null;
    }

    return {
      message: isYarnPnp()
        ? `Could not determine the installed ${packageName} version — Yarn Plug'n'Play keeps packages out of node_modules, where doctor looks. Check that it satisfies ${range} with \`yarn why ${packageName}\``
        : `Could not determine the installed ${packageName} version — install it in this project so Ultracite can verify it satisfies ${range}`,
      name,
      status: "warn",
    };
  }

  return checkVersion(packageName, version, range);
};

/**
 * A plugin that takes its rules from another package (see pluginRuleSources)
 * is only as current as that package. Returns null when they agree.
 */
const checkPluginRuleSource = (
  installed: InstalledPackage,
  packageName: string,
  version: string,
  range: string
): DiagnosticCheck | null => {
  const source = pluginRuleSources.get(packageName);

  const sourceVersion = source
    ? findPackageDependency(source, installed)?.manifest.version
    : undefined;

  if (!(source && sourceVersion)) {
    return null;
  }

  const check = checkVersion(source, sourceVersion, range);

  if (check.status === "pass") {
    return null;
  }

  return {
    ...check,
    message: `${packageName} ${version} loads its rules from ${source} ${sourceVersion}, which doesn't satisfy ${range} — remove the override or resolution that pins ${source}`,
  };
};

/**
 * A plugin that requires a package it doesn't declare (see
 * undeclaredPluginDependencies) installs without a complaint and then fails to
 * load, which stops the linter. Returns null when Node finds each one from the
 * plugin.
 */
const checkUndeclaredDependencies = (
  installed: InstalledPackage,
  packageName: string
): DiagnosticCheck | null => {
  const missing = Object.keys(
    undeclaredPluginDependencies.get(packageName) ?? {}
  ).find((name) => !findPackageDependency(name, installed));

  return missing
    ? {
        message: `${packageName} needs ${missing}, which isn't installed, so the linter can't load it — run \`ultracite upgrade\``,
        name: `${packageName} version`,
        status: "fail",
      }
    : null;
};

/**
 * Check every rule plugin the config loads against the range this release
 * installs it at. A missing plugin fails like an old one, since the linter
 * can't load the config without it. `ultracite upgrade` reinstalls each of
 * these, so it fixes whatever fails here.
 */
const checkPluginVersions = (
  linter: Linter,
  vitePlus?: VitePlusSetup
): DiagnosticCheck[] | null => {
  const plugins = vitePlus
    ? getConfiguredPlugins(linter, vitePlus)
    : getConfiguredPlugins(linter);

  if (plugins.size === 0) {
    return null;
  }

  const problems: DiagnosticCheck[] = [];
  const unverifiable: string[] = [];
  let passed = 0;

  for (const [packageName, range] of plugins) {
    const installed = findInstalledPackage(packageName, vitePlus?.dir);
    const version = installed?.manifest.version;

    if (!(installed && version)) {
      if (isYarnPnp(vitePlus?.dir)) {
        unverifiable.push(`${packageName} (${range})`);
      } else {
        problems.push({
          message: `${packageName} isn't installed, but the config loads it — run \`ultracite upgrade\``,
          name: `${packageName} version`,
          status: "fail",
        });
      }

      continue;
    }

    const versionCheck = checkVersion(packageName, version, range);

    const check =
      versionCheck.status === "pass"
        ? (checkPluginRuleSource(installed, packageName, version, range) ??
          checkUndeclaredDependencies(installed, packageName))
        : versionCheck;

    if (check) {
      problems.push(check);
    } else {
      passed += 1;
    }
  }

  return [
    ...(passed > 0
      ? [
          {
            message: `${passed} lint ${passed === 1 ? "plugin" : "plugins"} the config loads ${passed === 1 ? "satisfies" : "satisfy"} the versions Ultracite ${packageJson.version} installs`,
            name: PLUGIN_VERSIONS_CHECK,
            status: "pass" as const,
          },
        ]
      : []),
    ...problems,
    ...(unverifiable.length > 0
      ? [
          {
            message: `Could not determine the installed versions of ${unverifiable.join(", ")} — Yarn Plug'n'Play keeps packages out of node_modules, where doctor looks. Check them with \`yarn why\``,
            name: PLUGIN_VERSIONS_CHECK,
            status: "warn" as const,
          },
        ]
      : []),
  ];
};

// ---------------------------------------------------------------------------
// Config checks
// ---------------------------------------------------------------------------

// A nested Biome config that extends "//" inherits the root config of the
// monorepo, which is the one that has to extend Ultracite.
const extendsBiomeRoot = (configPath: string): boolean => {
  try {
    const config = biomeConfigSchema.safeParse(
      parse(readFileSync(configPath, "utf-8"))
    );

    return config.success && [config.data.extends].flat().includes("//");
  } catch {
    return false;
  }
};

const findRootBiomeConfig = (): ReturnType<typeof findNearestFile> => {
  let found = findNearestFile(biomeConfigNames);

  while (found && extendsBiomeRoot(found.path)) {
    const parentDir = path.dirname(found.dir);

    const rootConfig =
      parentDir === found.dir
        ? null
        : findNearestFile(biomeConfigNames, parentDir);

    if (!rootConfig) {
      return found;
    }

    found = rootConfig;
  }

  return found;
};

const checkBiomeConfig = (): DiagnosticCheck => {
  // Walk up like detectLinter (and Biome itself) so monorepo packages that
  // inherit a root config — directly or through a nested config extending
  // "//" — don't fail the check.
  const found = findRootBiomeConfig();
  const configPath = found?.path ?? null;
  const biomeConfigFile = found?.fileName ?? null;

  if (!configPath) {
    return {
      message: `No Biome config file found (expected one of: ${biomeConfigNames.join(", ")})`,
      name: BIOME_CHECK,
      status: "fail",
    };
  }

  try {
    const configContent = readFileSync(configPath, "utf-8");
    // jsonc-parser recovers from syntax errors instead of throwing, and
    // Biome doesn't: it refuses a config that has any.
    const errors: ParseError[] = [];

    const config = parse(configContent, errors, {
      allowTrailingComma: true,
    });

    if (errors.length > 0) {
      return {
        message: `Could not parse ${biomeConfigFile}: Biome won't run until its syntax is fixed`,
        name: BIOME_CHECK,
        status: "fail",
      };
    }

    if (
      Array.isArray(config?.extends) &&
      config.extends.includes("ultracite/biome/core")
    ) {
      return {
        message: `${biomeConfigFile} extends ultracite/biome/core`,
        name: BIOME_CHECK,
        status: "pass",
      };
    }

    return {
      message: `${biomeConfigFile} exists but doesn't extend ultracite/biome/core`,
      name: BIOME_CHECK,
      status: "warn",
    };
  } catch {
    return {
      message: `Could not parse ${biomeConfigFile} file`,
      name: BIOME_CHECK,
      status: "fail",
    };
  }
};

// The `javascript.jsxRuntime` a Biome config sets itself.
const readBiomeJsxRuntime = (configPath: string): string | undefined => {
  const config = biomeConfigSchema.safeParse(
    parse(readFileSync(configPath, "utf-8"))
  );

  return config.success ? config.data.javascript?.jsxRuntime : undefined;
};

/**
 * Biome treats `import React from "react"` as unused in a file that only
 * uses JSX unless `javascript.jsxRuntime` is `reactClassic`, and the core
 * preset's safe fix for unused imports deletes it. A project whose tsconfig
 * compiles JSX with the classic runtime needs that import. Read from the
 * tsconfig.json or jsconfig.json beside the nearest Biome config; skipped
 * when it doesn't say `"jsx": "react"`, and for a config that can't be read.
 */
const checkBiomeJsxRuntime = (): DiagnosticCheck | null => {
  const nearest = findNearestFile(biomeConfigNames);

  try {
    if (!(nearest && usesClassicJsxRuntime(nearest.dir))) {
      return null;
    }

    // A nested config that extends "//" inherits the root config's setting.
    const root = findRootBiomeConfig() ?? nearest;

    const runtime =
      readBiomeJsxRuntime(nearest.path) ?? readBiomeJsxRuntime(root.path);

    if (runtime === "reactClassic") {
      return {
        message: `${root.fileName} sets the classic JSX runtime the tsconfig compiles with`,
        name: BIOME_JSX_RUNTIME_CHECK,
        status: "pass",
      };
    }

    // upgrade and init read the tsconfig and the config in the directory
    // they run in, and leave a `jsxRuntime` the config already sets alone.
    const command =
      runtime === undefined && root.dir === process.cwd()
        ? ", or run `ultracite upgrade` to have it added"
        : "";

    return {
      message: `The tsconfig compiles JSX with the classic runtime (\`"jsx": "react"\`), which needs React in scope, but ${root.fileName} doesn't tell Biome so. \`ultracite fix\` removes the \`import React from "react"\` that JSX needs. Set \`"javascript": { "jsxRuntime": "reactClassic" }\` in ${root.fileName}${command}`,
      name: BIOME_JSX_RUNTIME_CHECK,
      status: "warn",
    };
  } catch {
    return null;
  }
};

// The JSX runtime check only runs on a config Biome can load.
const checkBiomeConfigAndJsxRuntime = (): DiagnosticCheck[] => {
  const config = checkBiomeConfig();
  const jsxRuntime = config.status === "fail" ? null : checkBiomeJsxRuntime();

  return jsxRuntime ? [config, jsxRuntime] : [config];
};

const checkEslintConfig = (): DiagnosticCheck => {
  const configPath = findNearestFile(eslintConfigNames)?.path ?? null;

  if (!configPath) {
    return {
      message: "No eslint.config.* file found",
      name: ESLINT_CHECK,
      status: "fail",
    };
  }

  try {
    const configContent = readFileSync(configPath, "utf-8");

    if (configContent.includes("ultracite/eslint")) {
      return {
        message: "eslint.config.* imports ultracite/eslint",
        name: ESLINT_CHECK,
        status: "pass",
      };
    }

    return {
      message: "eslint.config.* exists but doesn't import ultracite/eslint",
      name: ESLINT_CHECK,
      status: "warn",
    };
  } catch {
    return {
      message: "Could not read eslint.config.* file",
      name: ESLINT_CHECK,
      status: "fail",
    };
  }
};

// The Prettier/Stylelint writers treat a matching package.json key as a
// valid existing config, so doctor must too. Both tools look for the key in
// every folder up from the file, so a workspace uses the root's.
const hasPackageJsonKey = (key: "prettier" | "stylelint"): boolean => {
  let dir = process.cwd();

  while (true) {
    const pkgJson = readPackageJsonSync(path.join(dir, "package.json"));

    if (pkgJson?.[key] !== undefined) {
      return true;
    }

    const parent = path.dirname(dir);

    if (parent === dir) {
      return false;
    }

    dir = parent;
  }
};

const checkPrettierConfig = (): DiagnosticCheck => {
  if (hasPackageJsonKey("prettier")) {
    return {
      message: "Prettier configuration found (package.json)",
      name: PRETTIER_CHECK,
      status: "pass",
    };
  }

  const found = findNearestFile(prettierConfigNames);

  if (found) {
    return {
      message: `Prettier configuration found (${found.fileName})`,
      name: PRETTIER_CHECK,
      status: "pass",
    };
  }

  return {
    message: "No Prettier configuration found",
    name: PRETTIER_CHECK,
    status: "fail",
  };
};

const checkStylelintConfig = (): DiagnosticCheck => {
  if (hasPackageJsonKey("stylelint")) {
    return {
      message: "Stylelint configuration found (package.json)",
      name: STYLELINT_CHECK,
      status: "pass",
    };
  }

  const found = findNearestFile(stylelintConfigNames);

  if (found) {
    return {
      message: `Stylelint configuration found (${found.fileName})`,
      name: STYLELINT_CHECK,
      status: "pass",
    };
  }

  return {
    message: "No Stylelint configuration found",
    name: STYLELINT_CHECK,
    status: "warn",
  };
};

// Oxlint and oxfmt each load one config per directory and refuse to run when
// two of their config files (JSON or TS) sit in the same directory.
// `.oxlintrc.json`, `.oxlintrc.jsonc` and their oxfmt counterparts, which init
// migrates into the TS config.
const JSON_CONFIG_RE = /\.jsonc?$/u;

const findConflictingConfigs = (
  dir: string,
  names: readonly string[]
): string[] => names.filter((name) => existsSync(path.join(dir, name)));

interface OxcConfigCheck {
  // In a Bun project, the Bun command that reads the config (`bun lint`).
  bunCommand: string | null;
  checkName: string;
  // The base name of the TS config, e.g. "oxlint.config".
  configName: string;
  names: readonly string[];
  // Text an Ultracite-based config contains.
  presetMarker: string;
  tool: string;
}

const checkOxcConfig = ({
  bunCommand,
  checkName,
  configName,
  names,
  presetMarker,
  tool,
}: OxcConfigCheck): DiagnosticCheck => {
  const found = findNearestFile(names);

  if (!found) {
    return {
      message: `No ${tool} config file found (expected one of: ${names.join(", ")})`,
      name: checkName,
      status: "fail",
    };
  }

  const tsName = `${configName}.ts`;
  const mtsName = `${configName}.mts`;
  const conflicting = findConflictingConfigs(found.dir, names);

  if (conflicting.length > 1) {
    const hasJsonConfig = conflicting.some((name) => JSON_CONFIG_RE.test(name));
    const count = conflicting.length > 2 ? "all" : "both";
    const none = conflicting.length > 2 ? "any of them" : "either";

    return {
      message: `${conflicting.join(" and ")} are ${count} present, so ${tool} won't load ${none} — ${hasJsonConfig ? "run `ultracite init` to migrate the JSON config into the TS one" : "delete one of them"}`,
      name: checkName,
      status: "fail",
    };
  }

  const packageType = readPackageJsonSync(
    path.join(found.dir, "package.json")
  )?.type;

  // detectLinter accepts the JSON configs, so their presence must not
  // hard-fail — but the Ultracite setup uses a TS config, so suggest
  // migrating.
  if (found.fileName !== tsName && found.fileName !== mtsName) {
    return {
      message: `${found.fileName} found — run \`ultracite init\` to migrate to ${packageType === "module" ? tsName : mtsName}`,
      name: checkName,
      status: "warn",
    };
  }

  // Node can't load ES module syntax from a .ts file in a CommonJS package.
  // Bun can, so a Bun project's own runs are fine and only what Node runs is
  // left without the config: the tool the editor extension starts.
  if (found.fileName === tsName && packageType === "commonjs") {
    return bunCommand
      ? {
          message: `${tsName} loads in \`${bunCommand}\`, but not in the ${tool} an editor extension runs, because package.json sets "type": "commonjs" — run \`ultracite init\` to rename it to ${mtsName}`,
          name: checkName,
          status: "warn",
        }
      : {
          message: `${tsName} can't load because package.json sets "type": "commonjs" — run \`ultracite init\` to rename it to ${mtsName}`,
          name: checkName,
          status: "fail",
        };
  }

  try {
    const configContent = readFileSync(found.path, "utf-8");

    if (configContent.includes(presetMarker)) {
      return {
        message: `${found.fileName} extends ultracite ${tool} config`,
        name: checkName,
        status: "pass",
      };
    }

    return {
      message: `${found.fileName} exists but doesn't extend ultracite config`,
      name: checkName,
      status: "warn",
    };
  } catch {
    return {
      message: `Could not read ${found.fileName} file`,
      name: checkName,
      status: "fail",
    };
  }
};

const checkOxlintConfig = (bunCommand: string | null): DiagnosticCheck =>
  checkOxcConfig({
    bunCommand,
    checkName: OXLINT_CHECK,
    configName: "oxlint.config",
    names: oxlintConfigNames,
    presetMarker: "ultracite/oxlint/",
    tool: "oxlint",
  });

const TS_CONFIG_RE = /\.m?ts$/u;

type FoundFile = NonNullable<ReturnType<typeof findNearestFile>>;

// Why `ultracite upgrade` can't add `env`, as the end of a sentence.
const describeEnvBlocker = (blocker: EnvBlocker): string => {
  switch (blocker.kind) {
    case "clash": {
      return `declares its own \`${blocker.name}\`, which the Ultracite config also declares`;
    }

    case "namespace": {
      return `imports ${blocker.source} with \`import * as ${blocker.local}\``;
    }

    case "reached": {
      return "takes the core preset through a name of its own";
    }

    case "spread": {
      const spread = blocker.spreadOf
        ? `\`...${blocker.spreadOf}\``
        : "a spread or computed key";

      return `has ${spread} ahead of \`${blocker.key}\`, and upgrade would move the spread after it`;
    }

    default: {
      return "doesn't parse";
    }
  }
};

// What to do about a config that sets no `env` of its own.
const missingEnvAdvice = (
  { blocker, spreads }: Extract<CoreEnv, { kind: "missing" }>,
  found: FoundFile
): string => {
  const unclear = spreads
    ? "Doctor can't tell whether an object it spreads in, or a computed key, sets one. "
    : "";

  if (blocker === null) {
    // upgrade only updates the config in the directory it runs in.
    const configDir = path.relative(process.cwd(), found.dir);
    const from = configDir ? ` from ${configDir}` : "";

    return `${unclear}Run \`ultracite upgrade\` or \`ultracite init\`${from} to add it`;
  }

  return `${unclear}Add an \`env\` to the config it exports, such as the core preset's own \`env\`. \`ultracite upgrade\` can't, since the config ${describeEnvBlocker(blocker)}`;
};

/**
 * Oxlint doesn't inherit `env` through `extends` (oxc-project/oxc#20087), so
 * a config that extends core has to declare it. Configs init wrote before it
 * did so lint without the browser and Node globals, which two security rules
 * depend on. Skipped for a config that doesn't extend core and one it can't
 * read. `bun lint` reads the same config and doesn't inherit `env` either,
 * so `tool` is the one the message names.
 */
const checkOxlintEnv = (tool: string): DiagnosticCheck | null => {
  const found = findNearestFile(oxlintConfigNames);

  if (!found || !TS_CONFIG_RE.test(found.fileName)) {
    return null;
  }

  try {
    const contents = readFileSync(found.path, "utf-8");

    if (!contents.includes("ultracite/oxlint/core")) {
      return null;
    }

    const env = readCoreEnv(contents);

    if (env === null) {
      return null;
    }

    if (env.kind === "missing") {
      return {
        message: `${found.fileName} extends the core preset but sets no \`env\` of its own, which ${tool} doesn't inherit through \`extends\`. Without it \`no-implied-eval\` misses \`setTimeout("code")\` and \`no-eval\` misses \`window.eval\`. ${missingEnvAdvice(env, found)}`,
        name: OXLINT_ENV_CHECK,
        status: "warn",
      };
    }

    return {
      message: `${found.fileName} declares the environments the core preset needs`,
      name: OXLINT_ENV_CHECK,
      status: "pass",
    };
  } catch {
    return null;
  }
};

// The env check only runs on a config Oxlint can load. The configuration
// check fails on one it can't (beside another Oxlint config, say, or a .ts
// one in a CommonJS package) and says how to fix it, and upgrade leaves
// those for init.
const checkOxlintConfigAndEnv = (
  tool: string,
  bunCommand: string | null = null
): DiagnosticCheck[] => {
  const config = checkOxlintConfig(bunCommand);
  const env = config.status === "fail" ? null : checkOxlintEnv(tool);

  return env ? [config, env] : [config];
};

const checkOxfmtConfig = (bunCommand: string | null): DiagnosticCheck =>
  checkOxcConfig({
    bunCommand,
    checkName: OXFMT_CHECK,
    configName: "oxfmt.config",
    names: oxfmtConfigNames,
    presetMarker: "ultracite/oxfmt",
    tool: "oxfmt",
  });

// ---------------------------------------------------------------------------
// Bun checks
// ---------------------------------------------------------------------------

// Bun isn't a dependency of the project, so it's checked by what it can do:
// a Bun without `bun lint` reports a missing "lint" script, and an early
// canary has no `--no-script` flag to run it with. Only a version below the
// minimum is called too old (see isBunTooOld).
const checkBunInstallation = (): DiagnosticCheck => {
  const installed = readBunVersion();

  if (installed === null) {
    return {
      message: `Bun is not installed — the Bun provider needs Bun ${MIN_BUN_VERSION} or later`,
      name: BUN_CHECK,
      status: "fail",
    };
  }

  if (!hasBunLint()) {
    return {
      message: isBunTooOld(installed)
        ? `Bun ${installed} is too old for the Bun provider, which needs Bun ${MIN_BUN_VERSION} or later — upgrade with \`bun upgrade\``
        : `Bun ${installed} has no \`bun lint\` with the \`--no-script\` flag the Bun provider runs it with: \`bun --help\` lists no \`lint\` command, or \`bun lint --help --all\` lists no \`--no-script\` — switch to a Bun build that has both`,
      name: BUN_CHECK,
      status: "fail",
    };
  }

  return {
    message: `Bun ${installed} is installed and has \`bun lint\` and \`bun fmt\``,
    name: BUN_CHECK,
    status: "pass",
  };
};

// The Bun provider's oxfmt config imports defineConfig from ultracite/bun, so
// it type checks without oxfmt installed. One that imports from oxfmt itself
// doesn't: `bun fmt` supplies that module to the config it loads, and nothing
// else does. A config that imports nothing from it (an .oxfmtrc.json, or a
// module exporting a plain object, with or without Ultracite's preset) has no
// such import to resolve, so there is nothing to say about it here.
//
// init keeps whatever else a config imports from oxfmt, a type for one, when
// it moves defineConfig to ultracite/bun. That import still needs the
// package, which a Bun project only has when it was installed for an editor.
const checkBunFormatConfig = (): DiagnosticCheck | null => {
  const found = findNearestFile(oxfmtConfigNames);

  if (!found) {
    return null;
  }

  if (isBunConfig(found.path)) {
    // The import is resolved from where the config is, which in a workspace
    // that inherits the root's config isn't where doctor was run.
    const unresolved =
      importsOxfmt(found.path) &&
      !findInstalledPackage("oxfmt", found.dir) &&
      !isYarnPnp(found.dir);

    return unresolved
      ? {
          message: `${found.fileName} imports defineConfig from ultracite/bun and something else from oxfmt, which isn't installed. \`bun fmt\` loads it, but it only type checks with oxfmt installed — install oxfmt, or take that import out`,
          name: BUN_FORMAT_CONFIG_CHECK,
          status: "warn",
        }
      : {
          message: `${found.fileName} imports defineConfig from ultracite/bun`,
          name: BUN_FORMAT_CONFIG_CHECK,
          status: "pass",
        };
  }

  if (!importsOxfmt(found.path)) {
    return null;
  }

  return {
    message: `${found.fileName} imports from oxfmt instead of ultracite/bun. \`bun fmt\` loads it, but it only type checks with oxfmt installed — run \`ultracite init\` to update it`,
    name: BUN_FORMAT_CONFIG_CHECK,
    status: "warn",
  };
};

const BUNFIG_SECTION_RE = /^\s*\[{1,2}(?<section>lint|fmt)(?:\.|\])/gmu;

// Bun applies bunfig.toml's [lint] and [fmt] sections on top of the oxlint
// and oxfmt configs, but the editor extensions only read those configs, so
// settings kept in bunfig.toml make the editor and `ultracite check` disagree.
const checkBunfig = (): DiagnosticCheck | null => {
  const bunfigPath = path.join(process.cwd(), "bunfig.toml");

  if (!existsSync(bunfigPath)) {
    return null;
  }

  const sections = [
    ...new Set(
      [...readFileSync(bunfigPath, "utf-8").matchAll(BUNFIG_SECTION_RE)].map(
        (match) => `[${match.groups?.section ?? ""}]`
      )
    ),
  ];

  if (sections.length === 0) {
    return null;
  }

  return {
    message: `bunfig.toml has ${sections.join(" and ")} settings, which Bun applies on top of oxlint.config.ts and oxfmt.config.ts but editors don't read — move them into those files`,
    name: BUNFIG_CHECK,
    status: "warn",
  };
};

// `bun lint` and `bun fmt` run a package.json script of the same name, when
// there is one, instead of linting or formatting. `ultracite check` and `fix`
// aren't affected, but typing `bun lint` would run the other tool.
const checkBunScripts = (): DiagnosticCheck | null => {
  const scripts = readPackageJsonSync(
    path.join(process.cwd(), "package.json")
  )?.scripts;

  const shadowing = (["lint", "fmt"] as const).filter((name) => {
    const script = scripts?.[name];

    return (
      script !== undefined &&
      !script.includes("ultracite") &&
      !script.includes(`bun ${name}`)
    );
  });

  if (shadowing.length === 0) {
    return null;
  }

  const runs = shadowing.map(
    (name) =>
      `\`bun ${name}\` runs the package.json "${name}" script (\`${scripts?.[name] ?? ""}\`)`
  );

  return {
    message: `${runs.join(" and ")} instead of Bun's own tool, unless you pass \`--no-script\` — \`ultracite check\` and \`ultracite fix\` always run Bun's`,
    name: BUN_SCRIPTS_CHECK,
    status: "warn",
  };
};

// ---------------------------------------------------------------------------
// Shared checks
// ---------------------------------------------------------------------------

const declaredUltracite = (
  pkgJson: ReturnType<typeof readPackageJsonSync>
): string | undefined =>
  pkgJson?.dependencies?.ultracite ??
  pkgJson?.devDependencies?.ultracite ??
  pkgJson?.peerDependencies?.ultracite;

// A workspace uses the Ultracite its root lists, as it uses the root's config.
const findParentUltracite = (dir: string): string | undefined => {
  const parent = path.dirname(dir);

  const found =
    parent === dir ? null : findNearestFile(["package.json"], parent);

  if (!found) {
    return undefined;
  }

  return (
    declaredUltracite(readPackageJsonSync(found.path)) ??
    findParentUltracite(found.dir)
  );
};

const checkUltraciteDependency = (
  linter: Linter,
  dir = process.cwd()
): DiagnosticCheck => {
  const packageJsonPath = path.join(dir, "package.json");

  if (!existsSync(packageJsonPath)) {
    return {
      message: "No package.json found",
      name: ULTRACITE_DEP_CHECK,
      status: "warn",
    };
  }

  const pkgJson = readPackageJsonSync(packageJsonPath);

  if (!pkgJson) {
    return {
      message: "Could not parse package.json",
      name: ULTRACITE_DEP_CHECK,
      status: "warn",
    };
  }

  const version = declaredUltracite(pkgJson) ?? findParentUltracite(dir);

  // Being listed in package.json isn't enough: the generated configs are
  // resolved out of the project's node_modules by Biome/ESLint/Oxlint
  // themselves, so an uninstalled dependency fails there with an opaque error.
  if (!canResolveUltracite(linter, dir)) {
    // Plug'n'Play resolves packages without node_modules, so an Ultracite
    // listed in package.json may well be installed.
    if (version && isYarnPnp(dir)) {
      return {
        message: `Ultracite is in package.json (${version}), but this project uses Yarn Plug'n'Play, so doctor can't confirm it's installed`,
        name: ULTRACITE_DEP_CHECK,
        status: "warn",
      };
    }

    return {
      message: version
        ? `Ultracite is in package.json (${version}) but isn't installed — run your package manager's install`
        : "Ultracite is not installed in this project — install it as a dev dependency",
      name: ULTRACITE_DEP_CHECK,
      status: "fail",
    };
  }

  if (version) {
    return {
      message: `Ultracite is installed (${version})`,
      name: ULTRACITE_DEP_CHECK,
      status: "pass",
    };
  }

  return {
    message: "Ultracite not found in package.json dependencies",
    name: ULTRACITE_DEP_CHECK,
    status: "warn",
  };
};

const checkConflictingTools = (
  linter: Linter,
  dir = process.cwd()
): DiagnosticCheck => {
  const conflicts: string[] = [];

  // Only warn about Prettier if NOT using ESLint (ESLint setup includes Prettier)
  if (
    linter !== "eslint" &&
    prettierConfigNames.some((file) => existsSync(path.join(dir, file)))
  ) {
    conflicts.push("Prettier");
  }

  // Check for old ESLint config files (legacy .eslintrc format). ESLint 10
  // doesn't read them, so they're inert on an ESLint setup and only flagged
  // as leftovers when the project has moved to another linter.
  if (
    linter !== "eslint" &&
    legacyEslintConfigNames.some((file) => existsSync(path.join(dir, file)))
  ) {
    conflicts.push("ESLint (legacy config)");
  }

  if (conflicts.length > 0) {
    return {
      message: `Found potentially conflicting tools: ${conflicts.join(", ")}`,
      name: CONFLICTING_TOOLS_CHECK,
      status: "warn",
    };
  }

  return {
    message: "No conflicting formatting/linting tools found",
    name: CONFLICTING_TOOLS_CHECK,
    status: "pass",
  };
};

// ---------------------------------------------------------------------------
// Build linter-specific check list
// ---------------------------------------------------------------------------

interface CheckEntry {
  // null means the check doesn't apply to this project and is skipped; a
  // check covering several packages can report one result for each.
  fn: () => DiagnosticCheck | DiagnosticCheck[] | null;
  name: string;
}

// The core preset loads typescript-eslint, so a TypeScript it can't load on
// stops every run, whatever the rest of the setup looks like.
const checkEslintTypescript = (): DiagnosticCheck | null => {
  const problem = installedTypescriptProblem();

  return problem
    ? { message: problem, name: TYPESCRIPT_CHECK, status: "fail" }
    : null;
};

const getChecksForLinter = (linter: Linter): CheckEntry[] => {
  const checks: CheckEntry[] = [];

  switch (linter) {
    case "biome": {
      checks.push(
        {
          fn: () => checkToolInstallation("biome", true),
          name: "Biome installation",
        },
        {
          fn: () => checkToolVersion("@biomejs/biome", true),
          name: "Biome version",
        },
        { fn: checkBiomeConfigAndJsxRuntime, name: BIOME_CHECK }
      );
      break;
    }

    case "eslint": {
      checks.push(
        {
          fn: () => checkToolInstallation("eslint", true),
          name: "ESLint installation",
        },
        {
          fn: () => checkToolVersion("eslint", true),
          name: "ESLint version",
        },
        { fn: checkEslintConfig, name: ESLINT_CHECK },
        { fn: checkEslintTypescript, name: TYPESCRIPT_CHECK },
        {
          fn: () => checkToolInstallation("prettier", true),
          name: "Prettier installation",
        },
        {
          fn: () => checkToolVersion("prettier", true),
          name: "Prettier version",
        },
        { fn: checkPrettierConfig, name: PRETTIER_CHECK },
        {
          fn: () => checkToolInstallation("stylelint", false),
          name: "Stylelint installation",
        },
        {
          fn: () => checkToolVersion("stylelint", false),
          name: "Stylelint version",
        },
        { fn: checkStylelintConfig, name: STYLELINT_CHECK },
        {
          fn: () => checkPluginVersions(linter),
          name: PLUGIN_VERSIONS_CHECK,
        }
      );
      break;
    }

    case "oxlint": {
      checks.push(
        {
          fn: () => checkToolInstallation("oxlint", true),
          name: "Oxlint installation",
        },
        {
          fn: () => checkToolVersion("oxlint", true),
          name: "Oxlint version",
        },
        { fn: () => checkOxlintConfigAndEnv("Oxlint"), name: OXLINT_CHECK },
        {
          fn: () => checkToolInstallation("oxfmt", true),
          name: "oxfmt installation",
        },
        {
          fn: () => checkToolVersion("oxfmt", true),
          name: "oxfmt version",
        },
        { fn: () => checkOxfmtConfig(null), name: OXFMT_CHECK },
        {
          fn: () => checkPluginVersions(linter),
          name: PLUGIN_VERSIONS_CHECK,
        }
      );
      break;
    }

    case "bun": {
      checks.push(
        { fn: checkBunInstallation, name: BUN_CHECK },
        {
          fn: () => checkOxlintConfigAndEnv("`bun lint`", "bun lint"),
          name: OXLINT_CHECK,
        },
        { fn: () => checkOxfmtConfig("bun fmt"), name: OXFMT_CHECK },
        { fn: checkBunFormatConfig, name: BUN_FORMAT_CONFIG_CHECK },
        { fn: checkBunfig, name: BUNFIG_CHECK },
        { fn: checkBunScripts, name: BUN_SCRIPTS_CHECK },
        // Only installed for the editor extensions, which run them on the
        // same configs.
        {
          fn: () => checkToolVersion("oxlint", false),
          name: "Oxlint version",
        },
        {
          fn: () => checkToolVersion("oxfmt", false),
          name: "oxfmt version",
        },
        {
          fn: () => checkPluginVersions(linter),
          name: PLUGIN_VERSIONS_CHECK,
        }
      );
      break;
    }

    default: {
      break;
    }
  }

  // Shared checks
  checks.push(
    { fn: () => checkUltraciteDependency(linter), name: ULTRACITE_DEP_CHECK },
    {
      fn: () => checkConflictingTools(linter),
      name: CONFLICTING_TOOLS_CHECK,
    }
  );

  return checks;
};

// ---------------------------------------------------------------------------
// Main doctor function
// ---------------------------------------------------------------------------

/**
 * The `lint` block of a Vite+ config is an Oxlint config, so it has to
 * declare `env` for the reason a standalone one does (see checkOxlintEnv).
 * init adds it when it merges the presets, but a block merged by hand, the
 * way doctor also accepts, may not have one. Skipped when the block doesn't
 * extend core or can't be read.
 */
const checkVitePlusEnv = (setup: VitePlusSetup): DiagnosticCheck | null => {
  if (!setup.lint) {
    return null;
  }

  try {
    const lint = vitePlusLintConfig(readFileSync(setup.configPath, "utf-8"));

    if (!lint) {
      return null;
    }

    const configName = path.basename(setup.configPath);

    if (lint.entries.some(({ key }) => key === "env")) {
      return {
        message: `${configName} declares the environments the core preset needs`,
        name: OXLINT_ENV_CHECK,
        status: "pass",
      };
    }

    // init only merges into the config in the directory it runs in, and
    // leaves a block with a spread or computed key alone.
    const configDir = path.relative(process.cwd(), setup.dir);
    const from = configDir ? ` from ${configDir}` : "";

    const advice = lint.entries.some(({ key }) => key === null)
      ? "Doctor can't tell whether an object it spreads in, or a computed key, sets one. Add an `env` to the block, such as the core preset's own `env`"
      : `Run \`ultracite init --linter vite-plus\`${from} to add it`;

    return {
      message: `The \`lint\` block in ${configName} extends the core preset but sets no \`env\` of its own, which Oxlint doesn't inherit through \`extends\`. Without it \`no-implied-eval\` misses \`setTimeout("code")\` and \`no-eval\` misses \`window.eval\`. ${advice}`,
      name: OXLINT_ENV_CHECK,
      status: "warn",
    };
  } catch {
    return null;
  }
};

const checkVitePlus = (setup: VitePlusSetup): DiagnosticCheck[] => {
  const compatibility = vitePlusCompatibilityError(setup.dir);
  const configName = path.basename(setup.configPath);
  const complete = setup.lint && setup.fmt;
  const missing = setup.lint ? "fmt" : "lint";
  const env = checkVitePlusEnv(setup);

  return [
    checkToolInstallation("vp", true),
    {
      message:
        compatibility ??
        "Vite+ resolves compatible versions of Oxlint and Oxfmt.",
      name: "Vite+ toolchain",
      status: compatibility ? "fail" : "pass",
    },
    {
      message: complete
        ? `${configName} applies the Ultracite lint and fmt presets.`
        : `${configName} is missing the Ultracite ${missing} preset. Run ultracite init --linter vite-plus.`,
      name: "Vite+ configuration",
      status: complete ? "pass" : "fail",
    },
    ...(env ? [env] : []),
    checkUltraciteDependency("oxlint", setup.dir),
    ...(checkPluginVersions("oxlint", setup) ?? []),
    checkConflictingTools("oxlint", setup.dir),
  ];
};

/**
 * Run every diagnostic that applies to the detected toolchain. Shared with
 * `ultracite upgrade`, which verifies the project the same way once the
 * dependencies are synced.
 */
export const runDiagnostics = (
  linter: Linter,
  vitePlus?: VitePlusSetup
): DiagnosticCheck[] => {
  if (vitePlus) {
    return checkVitePlus(vitePlus);
  }

  const checks: DiagnosticCheck[] = [];

  for (const { fn } of getChecksForLinter(linter)) {
    const check = fn();

    if (check) {
      checks.push(...[check].flat());
    }
  }

  return checks;
};

export interface DiagnosticSummary {
  failCount: number;
  passCount: number;
  warnCount: number;
}

/** Print each check and its summary line; returns the counts for the caller. */
export const reportDiagnostics = (
  checks: DiagnosticCheck[]
): DiagnosticSummary => {
  for (const check of checks) {
    if (check.status === "pass") {
      log.success(check.message);
    } else if (check.status === "warn") {
      log.warn(check.message);
    } else {
      log.error(check.message);
    }
  }

  const passCount = checks.filter((c) => c.status === "pass").length;
  const failCount = checks.filter((c) => c.status === "fail").length;
  const warnCount = checks.filter((c) => c.status === "warn").length;

  log.info(
    `Summary: ${passCount} passed, ${warnCount} warnings, ${failCount} failed`
  );

  return { failCount, passCount, warnCount };
};

export const doctor = (): void => {
  intro(`Ultracite v${packageJson.version} Doctor`);

  const { linter, vitePlus } = detectToolchain();

  if (!linter) {
    log.error(
      "No linter configuration found. Run `ultracite init` to set up a linter."
    );
    outro(DOCTOR_COMPLETE);
    throw new Error(DOCTOR_FAILED);
  }

  log.info(`Detected linter: ${vitePlus ? "Vite+ (Oxlint + Oxfmt)" : linter}`);

  const s = spinner();
  s.start("Running diagnostics...");

  const checks = vitePlus
    ? runDiagnostics(linter, vitePlus)
    : runDiagnostics(linter);

  s.stop("Diagnostics complete.");

  const { failCount, warnCount } = reportDiagnostics(checks);

  if (failCount > 0) {
    log.error(
      "Some checks failed. Run `ultracite upgrade` for version mismatches or `ultracite init` for configuration issues."
    );
    outro(DOCTOR_COMPLETE);
    throw new Error(DOCTOR_FAILED);
  }

  if (warnCount > 0) {
    log.warn(
      "Some checks have warnings. Run `ultracite init` to update the configuration."
    );
    outro(DOCTOR_COMPLETE);

    return;
  }

  log.success("Everything looks good!");
  outro(DOCTOR_COMPLETE);
};
