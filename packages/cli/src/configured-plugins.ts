import { readFileSync } from "node:fs";

import {
  eslintCoreDevDependencies,
  eslintFrameworkDevDependencies,
  eslintOptInDevDependencies,
  OXLINT_JS_PLUGIN_DEV_DEPENDENCIES,
} from "./dependencies";
import { readInheritedConfigs } from "./inherited-configs";
import { findLoadedJsPlugins } from "./linters/oxlint";
import { vitePlusLintConfig } from "./linters/vite-plus-config";
import type { VitePlusSetup } from "./linters/vite-plus-config";
import { eslintConfigNames, findNearestFile, oxlintConfigNames } from "./utils";
import type { Linter } from "./utils";

/**
 * Which lint plugins a project's config loads. `ultracite doctor` checks the
 * installed version of each one and `ultracite upgrade` reinstalls them, so
 * whatever doctor flags, upgrade can fix.
 */

// The nearest config's source, and that of the root config a workspace's
// imports, whose plugins it loads too.
const readNearestConfigs = (names: readonly string[]): string[] => {
  const found = findNearestFile(names);

  return found
    ? readInheritedConfigs(found.path, names).map(({ source }) => source)
    : [];
};

const ESLINT_PRESET_RE = /ultracite\/eslint\/(?<preset>[a-z-]+)/gu;

/**
 * The Ultracite presets the project's ESLint config imports: core,
 * type-aware and the framework presets. Their plugins are reinstalled even
 * when package.json lacks them, so a preset that gained a plugin in a newer
 * release (e.g. nestjs) gets it on upgrade.
 */
export const getConfiguredEslintFrameworks = (): Set<string> =>
  new Set(
    readNearestConfigs(eslintConfigNames).flatMap((source) =>
      Array.from(
        source.matchAll(ESLINT_PRESET_RE),
        (match) => match.groups?.preset ?? ""
      )
    )
  );

/** The npm JS plugins the project's Oxlint config loads. */
export const getConfiguredOxlintJsPlugins = (
  vitePlus?: VitePlusSetup
): Set<keyof typeof OXLINT_JS_PLUGIN_DEV_DEPENDENCIES> => {
  if (vitePlus) {
    const source = readFileSync(vitePlus.configPath, "utf-8");
    const lint = vitePlusLintConfig(source);

    return new Set(lint ? findLoadedJsPlugins(source, lint) : []);
  }

  return new Set(
    readNearestConfigs(oxlintConfigNames).flatMap((source) =>
      findLoadedJsPlugins(source)
    )
  );
};

// eslint-plugin-*, @scope/eslint-plugin and @scope/eslint-plugin-*. The
// presets also load parsers, shared configs, globals and Prettier plugins,
// which don't define the rules the presets name.
const ESLINT_PLUGIN_RE = /(?:^|\/)eslint-plugin(?:-|$)/u;

// The one parser that's checked like a plugin: the Angular template plugin
// only loads with the template parser of exactly its own version.
const VERSIONED_WITH_PLUGIN = new Set(["@angular-eslint/template-parser"]);

/**
 * The rule plugins the project's config loads, each mapped to the range this
 * release installs it at. The presets name their rules, so a plugin older
 * than that range can be missing some, and the linter then refuses to load
 * the config.
 */
export const getConfiguredPlugins = (
  linter: Linter,
  vitePlus?: VitePlusSetup
): Map<string, string> => {
  const plugins = new Map<string, string>();

  if (linter === "eslint") {
    const presets = getConfiguredEslintFrameworks();

    const dependencies: Record<string, string>[] = [
      ...(presets.has("core") ? [eslintCoreDevDependencies] : []),
      ...Object.entries({
        ...eslintFrameworkDevDependencies,
        ...eslintOptInDevDependencies,
      }).flatMap(([preset, presetDependencies]) =>
        presets.has(preset) ? [presetDependencies] : []
      ),
    ];

    for (const [name, range] of dependencies.flatMap((entries) =>
      Object.entries(entries)
    )) {
      if (ESLINT_PLUGIN_RE.test(name) || VERSIONED_WITH_PLUGIN.has(name)) {
        plugins.set(name, range);
      }
    }
  }

  // Bun runs the same oxlint.config.ts, loading its JS plugins from
  // node_modules like Oxlint does.
  if (linter === "oxlint" || linter === "bun") {
    for (const name of getConfiguredOxlintJsPlugins(vitePlus)) {
      plugins.set(name, OXLINT_JS_PLUGIN_DEV_DEPENDENCIES[name]);
    }
  }

  return plugins;
};

/**
 * Plugins whose rules come from another package. The ESLint React Doctor
 * plugin wraps the Oxlint one and pins it to its own version, so the two only
 * differ when an override or resolution forces the inner package to another
 * release, and then the wrapper's version says nothing about its rules.
 */
export const pluginRuleSources = new Map([
  ["eslint-plugin-react-doctor", "oxlint-plugin-react-doctor"],
]);
