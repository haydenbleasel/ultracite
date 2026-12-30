import { readFile } from "node:fs/promises";
import path from "node:path";

import { log } from "@clack/prompts";
import fastGlob from "fast-glob";
import { stripComments } from "jsonc-parser";
import { z } from "zod";

import { options } from "../data/options";
import type { JsonObject, JsonValue } from "../data/types";
import { withLineEndingsOf } from "../line-endings";
import {
  findPlaywrightTestFiles,
  warnUnreadPlaywrightConfig,
} from "../playwright-test-files";
import type { PlaywrightTestFiles } from "../playwright-test-files";
import {
  jsonObjectSchema,
  parseJsoncStrict,
  readPackageJsonSync,
} from "../schemas";
import {
  configMigrationRefusal,
  exists,
  findWorkspaceConfig,
  isJsonObject,
  removeProjectFile,
  resolveEsmConfigPath,
  validateFrameworkName,
  writeProjectFile,
} from "../utils";
import { pathToRoot, readWorkspacePackageJson } from "../workspace-frameworks";
import type { WorkspaceFrameworks } from "../workspace-frameworks";
import { BUN_CONFIG_MODULE } from "./bun";
import {
  applyTextEdits,
  arrayDanglingComments,
  arrayEntries,
  buildsOnUltracite,
  compact,
  findConfigWrapper,
  identifierName,
  isOwnIgnoreList,
  noComments,
  parseConfigModule,
  readModuleImports,
  readModuleSpecifiers,
  readModuleStrings,
  renderEntries,
  renderImport,
  renderJsonProperty,
  renderJsonValue,
  renderProviderImports,
  splitProviderImport,
  restoreComments,
  withoutModuleComments,
} from "./config-module";
import type {
  ConfigComments,
  ConfigEntry,
  ConfigModule,
  ModuleStatement,
  ImportSpecifierText,
  ModuleImport,
  RenderedEntry,
  TextEdit,
} from "./config-module";
import { withSpreadAhead } from "./literal-edits";

// Written as .ts in an ES module package and .mts otherwise; an existing
// config keeps its name (see resolveEsmConfigPath).
const oxlintTsConfigPath = "./oxlint.config.ts";
const oxlintMtsConfigPath = "./oxlint.config.mts";

const resolveOxlintConfigPath = () =>
  resolveEsmConfigPath(oxlintTsConfigPath, oxlintMtsConfigPath);

const fileName = (filePath: string): string => filePath.slice(2);

// Oxlint refuses to run when this sits next to oxlint.config.ts, so init
// migrates it into the TS config and removes it.
const oxlintRcFiles = [".oxlintrc.json", ".oxlintrc.jsonc"] as const;

// The rc file the project has, if any. Oxlint loads either form.
const findOxlintRcFile = (): (typeof oxlintRcFiles)[number] | null =>
  oxlintRcFiles.find((file) => exists(`./${file}`)) ?? null;

// Standalone presets are enabled as a plain `ultracite/oxlint/<preset>`
// extend rather than through selectJsPlugins: anti-slop is vendored inside
// the ultracite package (nothing extra to install), and @shadcn/lint and
// @interfere/landmines each have a preset of their own at
// ultracite/oxlint/shadcn and ultracite/oxlint/landmines.
const antiSlopPreset = "anti-slop";
const landminesPlugin = "@interfere/landmines";
const landminesPreset = "landmines";

// eslint-plugin-drizzle has one at ultracite/oxlint/drizzle/js-plugins.
const drizzlePlugin = "eslint-plugin-drizzle";

// eslint-plugin-playwright has a preset of its own too, at
// ultracite/oxlint/playwright/js-plugins, which init scopes to the project's
// Playwright tests with its scopePlaywright helper.
const playwrightPlugin = "eslint-plugin-playwright";
const shadcnPlugin = "@shadcn/lint";
const shadcnPreset = "shadcn";

// Plugins bridged through the js-plugins preset and its selectJsPlugins
// helper.
const oxlintSelectableJsPluginNames = [
  "eslint-plugin-github",
  "eslint-plugin-jsdoc",
  "eslint-plugin-sonarjs",
  "eslint-plugin-tsdoc",
  "oxlint-plugin-react-doctor",
] as const;

const oxlintJsPluginNames = [
  antiSlopPreset,
  drizzlePlugin,
  landminesPlugin,
  playwrightPlugin,
  shadcnPlugin,
  ...oxlintSelectableJsPluginNames,
] as const;

type OxlintJsPlugin = (typeof oxlintJsPluginNames)[number];

type OxlintSelectableJsPlugin = (typeof oxlintSelectableJsPluginNames)[number];

// Widened, because `includes` on the list itself only takes one of its names.
const selectableJsPlugins: readonly OxlintJsPlugin[] =
  oxlintSelectableJsPluginNames;

const isSelectableJsPlugin = (
  jsPlugin: OxlintJsPlugin
): jsPlugin is OxlintSelectableJsPlugin =>
  selectableJsPlugins.includes(jsPlugin);

// The plugins the full js-plugins preset enables; the documentation plugins
// are only ever selected explicitly.
const fullPresetJsPlugins = [
  "eslint-plugin-github",
  "eslint-plugin-sonarjs",
  "oxlint-plugin-react-doctor",
] as const satisfies readonly OxlintSelectableJsPlugin[];

interface OxlintOptions {
  /** Write the config for the Bun provider (see config/bun/index.mjs). */
  bun?: boolean;
  frameworks?: (typeof options.frameworks)[number][];
  jsPlugins?: OxlintJsPlugin[];
  /**
   * The files to scope the Playwright JS-plugin preset to, read from the
   * project's playwright.config files, for a config written without reading
   * them first: Vite+'s merge into vite.config.ts. Oxlint's own create and
   * update read them.
   */
  playwrightFiles?: string[] | null;
  /**
   * Run the type-aware rules (Oxlint needs oxlint-tsgolint installed; Bun
   * gets types from `bun check`).
   */
  typeAware?: boolean;
}

// Equivalent to passing --type-aware on every run, so `ultracite check` and
// the editor extension run core's typed rules once oxlint-tsgolint is there.
const typeAwareOptions = "{ typeAware: true }";

// The text of an Oxlint or Vite+ config without its comments, so a setting
// that's commented out isn't read as one that's on. A file that doesn't parse
// comes back as it is.
const withoutComments = (contents: string): string =>
  parseJsoncStrict(contents, z.json()) === undefined
    ? withoutModuleComments(contents)
    : stripComments(contents);

const TYPE_AWARE_RE = /\btypeAware["']?\s*:\s*true\b/u;

/** Whether an Oxlint or Vite+ config turns on type-aware linting. */
export const setsTypeAware = (contents: string): boolean =>
  TYPE_AWARE_RE.test(withoutComments(contents));

const oxlintJsPluginConfig = {
  "eslint-plugin-github": { name: "github" },
  "eslint-plugin-jsdoc": { name: "jsdoc-js" },
  "eslint-plugin-sonarjs": { name: "sonarjs" },
  "eslint-plugin-tsdoc": { name: "tsdoc" },
  "oxlint-plugin-react-doctor": { name: "react-doctor" },
} satisfies Record<OxlintSelectableJsPlugin, { name: string }>;

// Helper to generate the module path for oxlint config imports
const getOxlintConfigPath = (name: string) => `ultracite/oxlint/${name}`;

// Frameworks with a react-doctor add-on preset (ultracite/oxlint/<name>/js-plugins)
// holding their framework-specific rules.
const reactDoctorFrameworkAddOns = ["next", "tanstack"];

// Helper to generate a valid import identifier from a config name. Nested
// paths keep every segment (next/js-plugins -> nextJsPlugins) so they never
// collide with the base js-plugins identifier.
const getOxlintConfigIdentifier = (configPath: string) => {
  const name = configPath
    .replace(/^ultracite\/oxlint\//u, "")
    .replaceAll("/", "-");

  return name.replaceAll(/-(?<letter>[a-z])/gu, (_, letter: string) =>
    letter.toUpperCase()
  );
};

const corePath = getOxlintConfigPath("core");
const antiSlopPath = getOxlintConfigPath(antiSlopPreset);
const drizzleJsPluginsPath = getOxlintConfigPath("drizzle/js-plugins");
export const jsPluginsPath = getOxlintConfigPath("js-plugins");
const landminesPath = getOxlintConfigPath(landminesPreset);
const playwrightJsPluginsPath = getOxlintConfigPath("playwright/js-plugins");
const shadcnPath = getOxlintConfigPath(shadcnPreset);

// The preset each standalone plugin is extended through, in presetOrder.
const standalonePresets = new Map<OxlintJsPlugin, string>([
  [drizzlePlugin, drizzleJsPluginsPath],
  [playwrightPlugin, playwrightJsPluginsPath],
  [shadcnPlugin, shadcnPath],
  [landminesPlugin, landminesPath],
  [antiSlopPreset, antiSlopPath],
]);

// anti-slop is vendored, so it has no package to hoist.
export const hoistedPresets = [
  jsPluginsPath,
  ...[...standalonePresets.values()].filter(
    (preset) => preset !== antiSlopPath
  ),
];

// The Playwright preset's helper that applies it to given files only.
const SCOPE_PLAYWRIGHT = "scopePlaywright";

// The js-plugins selection is bound to a `jsPlugins` const, mirroring the
// full preset's default-import identifier, or to `ultraciteJsPlugins` when
// the project already uses that name (see uniqueIdentifier).
const selectionIdentifier = getOxlintConfigIdentifier(jsPluginsPath);
const GENERATED_SELECTION_RE = /^(?:jsPlugins|ultraciteJsPlugins\d*)$/u;

// Stands in presetOrder for every preset it doesn't name, such as gdp.
const otherPresets = "*";

// The order presets are extended in. Each preset overrides the ones before
// it, so core goes first and anti-slop, which turns off core rules that pinch
// against its own, goes last. The order is fixed here rather than read from
// a config's imports, which `ultracite fix` sorts (#863).
const presetOrder = [
  corePath,
  ...options.frameworks.map(getOxlintConfigPath),
  otherPresets,
  jsPluginsPath,
  ...reactDoctorFrameworkAddOns.map((framework) =>
    getOxlintConfigPath(`${framework}/js-plugins`)
  ),
  ...standalonePresets.values(),
];

const presetRank = (preset: string): number => {
  const rank = presetOrder.indexOf(preset);

  return rank === -1 ? presetOrder.indexOf(otherPresets) : rank;
};

/**
 * The presets a config extends, in presetOrder: core, the given presets (a
 * new config's frameworks, or what an existing config extends) and the ones
 * the js-plugins selection adds.
 */
const resolvePresets = (
  presets: string[],
  jsPlugins: OxlintJsPlugin[]
): string[] => {
  const resolved = new Set([corePath, ...presets]);

  // The js-plugins slot holds the full preset or, when plugins are selected,
  // the selection that replaces it, so the selection sits where the full
  // preset would and anti-slop still comes last.
  if (jsPlugins.some(isSelectableJsPlugin)) {
    resolved.add(jsPluginsPath);
  }

  // Framework-specific react-doctor rules live in per-framework add-on
  // presets; wire them up when the framework preset is present.
  if (jsPlugins.includes("oxlint-plugin-react-doctor")) {
    for (const framework of reactDoctorFrameworkAddOns) {
      if (resolved.has(getOxlintConfigPath(framework))) {
        resolved.add(getOxlintConfigPath(`${framework}/js-plugins`));
      }
    }
  }

  for (const [plugin, preset] of standalonePresets) {
    if (jsPlugins.includes(plugin)) {
      resolved.add(preset);
    }
  }

  return [...resolved].toSorted(
    (left, right) => presetRank(left) - presetRank(right)
  );
};

// oxfmt's print width; the generated extends array switches to one entry per
// line beyond this so the file is emitted already formatted.
const generatedLineWidth = 80;

// The order oxfmt's `sortImports` puts two imports of one group in: by
// source, ignoring case. Preset imports are written in it, whatever order
// the presets are extended in, so a config passes `ultracite check` as
// written.
export const compareImportSources = (left: string, right: string): number => {
  const [leftSource, rightSource] = [left.toLowerCase(), right.toLowerCase()];

  if (leftSource === rightSource) {
    return 0;
  }

  return leftSource < rightSource ? -1 : 1;
};

// The properties Ultracite writes on the root config that a user may have
// customised; a customised one is kept as written instead of regenerated.
type OverridableProperty = "env" | "ignorePatterns" | "jsPlugins" | "settings";

// What the regenerated config provides, for overrides that extend it rather
// than replace it (e.g. .oxlintrc.json ignorePatterns on top of core's).
interface GeneratedProperties {
  // The name core is imported under.
  coreIdentifier: string;
  hasJsPluginSettings: boolean;
  hoistedJsPlugins: string[];
}

type PropertyOverride =
  | { build: (generated: GeneratedProperties) => RenderedEntry }
  | { entry: RenderedEntry };

// A project's own extends entries, kept where they sat among the presets:
// before the first one (so the presets override them), right after a given
// preset (the js-plugins one standing for the selection too), or after the
// last one (so they override the presets).
interface UserExtends {
  after: Map<string, RenderedEntry[]>;
  // The comments below the last entry.
  danglingComments: string[];
  leading: RenderedEntry[];
  presetComments: Map<string, Pick<ConfigEntry, "comment" | "leading">>;
  trailing: RenderedEntry[];
}

// A root property carried over, with the key it sets. `text` can't answer
// that: it opens with any comment above the property, and the key may be
// quoted.
type OxlintProperty = RenderedEntry & { key: string | null };

// Everything in an existing config that isn't Ultracite's: carried over into
// the regenerated file as written.
interface OxlintExtras {
  callSuffix: string;
  danglingComments: string[];
  // The other names the config has for its provider's defineConfig, which the
  // code init carries over may call: a second name for it (`defineConfig as
  // dc`), and the module it comes from as a whole (`import * as ox`). They
  // follow the provider, as defineConfig does.
  defineConfigAliases: string[];
  defineConfigNamespaces: string[];
  exportLeading: string;
  extendsEntries: UserExtends;
  // The comments above the config's first import.
  comments: ConfigComments;
  imports: string[];
  overrides: Partial<Record<OverridableProperty, PropertyOverride>>;
  oxlintSpecifiers: string[];
  // The name each imported preset is bound to, which the regenerated file
  // keeps (`import ultraciteCore from "ultracite/oxlint/core"`) so the
  // project's own references to it still resolve.
  presetIdentifiers: Map<string, string>;
  properties: OxlintProperty[];
  // How many of them the config has ahead of `settings`.
  propertiesAheadOfSettings: number;
  // The comments on the properties init regenerates.
  propertyComments: Map<string, Pick<ConfigEntry, "comment" | "leading">>;
  // The names the project's own imports and declarations bind, which a
  // generated import must not take.
  reservedIdentifiers: Set<string>;
  // The const a previous run scoped the Playwright JS-plugin preset with
  // (`const playwrightJsPlugins = scopePlaywright({ files })`), kept as
  // written since its files may be the project's own. `index` is where it sat
  // among `statements`, some of which it may read.
  scopedPlaywright: { index: number; name: string; text: string } | null;
  // Presets an older release's generated selection consts spread
  // (`...jsPlugins`), so a regenerated selection replaces them the way it
  // replaces an extend.
  selectionPresets: Set<string>;
  statements: string[];
  // The names the code carried over reads, such as a preset's in
  // `...fullPlugins.rules`. Property keys, comments and strings don't count.
  usedNames: Set<string>;
  valueSuffix: string;
}

const emptyExtras = (): OxlintExtras => ({
  callSuffix: "",
  danglingComments: [],
  defineConfigAliases: [],
  defineConfigNamespaces: [],
  exportLeading: "",
  extendsEntries: {
    after: new Map(),
    danglingComments: [],
    leading: [],
    presetComments: new Map(),
    trailing: [],
  },
  comments: noComments,
  imports: [],
  overrides: {},
  oxlintSpecifiers: [],
  presetIdentifiers: new Map(),
  properties: [],
  propertiesAheadOfSettings: 0,
  propertyComments: new Map(),
  reservedIdentifiers: new Set(),
  scopedPlaywright: null,
  selectionPresets: new Set(),
  statements: [],
  usedNames: new Set(),
  valueSuffix: "",
});

// The names the generated config binds besides the presets.
const generatedBindings = [
  "defineConfig",
  "jsPluginSettings",
  SCOPE_PLAYWRIGHT,
  "selectJsPlugins",
];

// `base`, or `ultraciteBase` (then `ultraciteBase2`, ...) when it's taken.
const uniqueIdentifier = (base: string, taken: Set<string>): string => {
  const prefixed = `ultracite${base.charAt(0).toUpperCase()}${base.slice(1)}`;
  let candidate = taken.has(base) ? prefixed : base;

  for (let suffix = 2; taken.has(candidate); suffix += 1) {
    candidate = `${prefixed}${suffix}`;
  }

  taken.add(candidate);

  return candidate;
};

interface PresetBindings {
  // Presets the project imports without extending them (for their rules,
  // say), or whose extend a selection replaces while its code still uses
  // them, by the name they're imported under; their imports stay.
  importedOnly: Map<string, string>;
  // The name each extended preset is written as. The js-plugins slot is the
  // selection's const when plugins are selected.
  names: Map<string, string>;
  presets: string[];
}

/**
 * The presets a config extends and the names it binds them to: the
 * project's own name for a preset it already imports, otherwise the usual
 * one unless the project's code binds that name already.
 */
const bindPresets = (
  extendsList: string[],
  jsPlugins: OxlintJsPlugin[],
  extras: OxlintExtras
): PresetBindings => {
  const presets = resolvePresets(extendsList, jsPlugins);
  const hasSelection = jsPlugins.some(isSelectableJsPlugin);

  // Whether a preset is written as an extended import under its own name;
  // with a selection, the js-plugins slot is the selection's const instead.
  const isExtendedImport = (preset: string) =>
    presets.includes(preset) && !(hasSelection && preset === jsPluginsPath);

  // A full js-plugins preset the config extended, itself or through an
  // older release's selection consts, is replaced by a selection, so it
  // keeps its import only when the project's own code still uses it (or it
  // was never extended).
  const wasExtended = (preset: string) =>
    extendsList.includes(preset) || extras.selectionPresets.has(preset);

  const importedOnly = new Map(
    [...extras.presetIdentifiers].filter(
      ([preset, identifier]) =>
        !isExtendedImport(preset) &&
        (!wasExtended(preset) || extras.usedNames.has(identifier))
    )
  );

  const kept = [...extras.presetIdentifiers].filter(([preset]) =>
    isExtendedImport(preset)
  );

  const taken = new Set([
    ...generatedBindings,
    ...extras.reservedIdentifiers,
    ...importedOnly.values(),
    ...kept.map(([, identifier]) => identifier),
  ]);

  const names = new Map<string, string>();

  for (const preset of presets) {
    const own = isExtendedImport(preset)
      ? extras.presetIdentifiers.get(preset)
      : undefined;

    names.set(
      preset,
      own ??
        uniqueIdentifier(
          hasSelection && preset === jsPluginsPath
            ? selectionIdentifier
            : getOxlintConfigIdentifier(preset),
          taken
        )
    );
  }

  return { importedOnly, names, presets };
};

// oxlint does not merge `settings` from extended configs, so react-doctor's
// settings (curated ported-rule mode, #771) must be applied on the root
// config rather than ride along inside the js-plugins preset. The full
// preset always includes react-doctor.
const needsJsPluginSettings = (
  presets: string[],
  jsPlugins: OxlintJsPlugin[]
): boolean =>
  jsPlugins.includes("oxlint-plugin-react-doctor") ||
  (!jsPlugins.some(isSelectableJsPlugin) && presets.includes(jsPluginsPath));

// The named exports of the js-plugins preset the generated config imports.
const jsPluginsHelpers = ["jsPluginSettings", "selectJsPlugins"];

// The names the generated config binds besides its preset imports.
const generatedHelpers = (
  presets: string[],
  jsPlugins: OxlintJsPlugin[]
): string[] => [
  "defineConfig",
  ...(jsPlugins.some(isSelectableJsPlugin) ? ["selectJsPlugins"] : []),
  ...(needsJsPluginSettings(presets, jsPlugins) ? ["jsPluginSettings"] : []),
];

const renderOverride = (
  override: PropertyOverride | undefined,
  generated: GeneratedProperties
): RenderedEntry | null => {
  if (!override) {
    return null;
  }

  return "entry" in override ? override.entry : override.build(generated);
};

// The root config's `jsPlugins` value for the presets whose plugins are
// hoisted onto it: one preset's list as it is, several spread into an array
// that wraps once it no longer fits on a line.
const renderHoistedJsPlugins = (identifiers: string[]): string | null => {
  const [first] = identifiers;

  if (first === undefined) {
    return null;
  }

  if (identifiers.length === 1) {
    return `${first}.jsPlugins`;
  }

  const spreads = identifiers.map((identifier) => `...${identifier}.jsPlugins`);
  const singleLine = `[${spreads.join(", ")}]`;

  if (`  jsPlugins: ${singleLine},`.length <= generatedLineWidth) {
    return singleLine;
  }

  return `[\n${spreads.map((spread) => `    ${spread},`).join("\n")}\n  ]`;
};

// `const <name> = scopePlaywright({ files: [...] });`, wrapped the way oxfmt
// prints it once it no longer fits on a line.
const renderScopedPlaywright = (name: string, files: string[]): string => {
  const quoted = files.map((file) => JSON.stringify(file));
  const start = `const ${name} = ${SCOPE_PLAYWRIGHT}({`;
  const inlineFiles = `files: [${quoted.join(", ")}]`;
  const singleLine = `${start} ${inlineFiles} });`;

  if (singleLine.length <= generatedLineWidth) {
    return singleLine;
  }

  const filesProperty =
    `  ${inlineFiles},`.length <= generatedLineWidth
      ? `  ${inlineFiles},`
      : `  files: [\n${quoted.map((file) => `    ${file},`).join("\n")}\n  ],`;

  return `${start}\n${filesProperty}\n});`;
};

// A const the generated config declares ahead of its export: the js-plugins
// selection, or the Playwright preset scoped to the project's tests. `callee`
// is what its value is called with, which tells a previous one apart.
export interface GeneratedStatement {
  callee: string;
  name: string;
  text: string;
}

interface PresetImport {
  defaultLocal: string | null;
  named: string[];
  source: string;
}

interface PlaywrightPreset {
  // The import of the preset, if the config needs one.
  presetImports: PresetImport[];
  // The const that scopes it, if it's scoped.
  statements: GeneratedStatement[];
}

// The js-plugins preset's import, given its default import (if any): the
// helpers the generated config uses, plus any the project's own carried-over
// code still uses from the preset (say, `settings: { ...jsPluginSettings }`
// next to a preset it only imports).
const planJsPluginsImport = (
  defaultLocal: string | null,
  helpers: string[],
  extras: OxlintExtras
): PresetImport[] => {
  const named = jsPluginsHelpers.filter(
    (helper) =>
      helpers.includes(helper) ||
      (extras.usedNames.has(helper) && !extras.reservedIdentifiers.has(helper))
  );

  return defaultLocal || named.length > 0
    ? [{ defaultLocal, named, source: jsPluginsPath }]
    : [];
};

/**
 * The Playwright JS-plugin preset as the generated config writes it. An
 * extended preset is scoped to the project's tests by a const: the one a
 * previous run wrote, as written, or one for the files read from
 * playwright.config. Without either it's extended whole, under the name it's
 * imported as (`importedAs`), and so is it when the project binds
 * `scopePlaywright` itself.
 */
const planPlaywrightPreset = (
  extended: boolean,
  identifier: string,
  importedAs: string | null,
  extras: OxlintExtras,
  playwrightFiles: string[] | null
): PlaywrightPreset => {
  const ownHelper = extras.reservedIdentifiers.has(SCOPE_PLAYWRIGHT);

  const newScope =
    playwrightFiles && !ownHelper
      ? {
          name: identifier,
          text: renderScopedPlaywright(identifier, playwrightFiles),
        }
      : null;

  const scope = extended ? (extras.scopedPlaywright ?? newScope) : null;

  // The project's own carried-over code may call the helper too.
  const importsHelper =
    scope !== null || (extras.usedNames.has(SCOPE_PLAYWRIGHT) && !ownHelper);

  const defaultLocal = scope ? null : importedAs;

  return {
    presetImports:
      defaultLocal || importsHelper
        ? [
            {
              defaultLocal,
              named: importsHelper ? [SCOPE_PLAYWRIGHT] : [],
              source: playwrightJsPluginsPath,
            },
          ]
        : [],
    statements: scope ? [{ callee: SCOPE_PLAYWRIGHT, ...scope }] : [],
  };
};

const renderOxlintConfig = (
  bindings: PresetBindings,
  jsPlugins: OxlintJsPlugin[],
  extras: OxlintExtras,
  typeAware: boolean,
  // The files to scope the Playwright JS-plugin preset to, or null to
  // extend its default export, which keeps the preset's own glob.
  playwrightFiles: string[] | null
) => {
  // anti-slop, eslint-plugin-drizzle, @shadcn/lint and landmines have their
  // own presets, so they become plain extends instead of selectJsPlugins
  // entries.
  const npmJsPlugins = jsPlugins.filter(isSelectableJsPlugin);
  const hasJsPlugins = npmJsPlugins.length > 0;

  const { importedOnly, names, presets: resolvedExtends } = bindings;

  const identifierOf = (preset: string) =>
    names.get(preset) ?? getOxlintConfigIdentifier(preset);

  const hasJsPluginSettings = needsJsPluginSettings(resolvedExtends, jsPlugins);
  const helpers = generatedHelpers(resolvedExtends, jsPlugins);

  // The full preset's default import when it's extended, or the one the
  // project imports without extending it (alongside a selection, say).
  const jsPluginsDefault =
    !hasJsPlugins && resolvedExtends.includes(jsPluginsPath)
      ? identifierOf(jsPluginsPath)
      : (importedOnly.get(jsPluginsPath) ?? null);

  // The name each preset is imported under: the ones the config extends,
  // and the ones the project imports without extending. The js-plugins
  // import is added below, since it can carry named helpers too.
  const defaultImports = new Map([
    ...importedOnly,
    ...resolvedExtends.map((preset) => [preset, identifierOf(preset)] as const),
  ]);

  defaultImports.delete(jsPluginsPath);

  // The Playwright preset's import is added below too, since it can carry
  // the helper that scopes it.
  const playwrightPreset = planPlaywrightPreset(
    resolvedExtends.includes(playwrightJsPluginsPath),
    identifierOf(playwrightJsPluginsPath),
    defaultImports.get(playwrightJsPluginsPath) ?? null,
    extras,
    playwrightFiles
  );

  defaultImports.delete(playwrightJsPluginsPath);

  const presetImports: PresetImport[] = [
    ...[...defaultImports].map(([source, defaultLocal]) => ({
      defaultLocal,
      named: [],
      source,
    })),
    ...planJsPluginsImport(jsPluginsDefault, helpers, extras),
    ...playwrightPreset.presetImports,
  ].toSorted((left, right) => compareImportSources(left.source, right.source));

  const pluginNames = npmJsPlugins.map(
    (jsPlugin) => `"${oxlintJsPluginConfig[jsPlugin].name}"`
  );

  const selectionStart = `const ${identifierOf(jsPluginsPath)} = selectJsPlugins([`;
  const singleLineSelection = `${selectionStart}${pluginNames.join(", ")}]);`;

  // One name per line once the declaration is wider than oxfmt prints.
  const selection =
    singleLineSelection.length <= generatedLineWidth
      ? singleLineSelection
      : `${selectionStart}\n${renderEntries(
          pluginNames.map((text) => ({ comment: null, text }))
        )}\n]);`;

  // The selection is bound to a const so it can be both extended and
  // hoisted onto the root config below, and so is the scoped Playwright
  // preset.
  const statements: GeneratedStatement[] = [
    ...(hasJsPlugins
      ? [
          {
            callee: "selectJsPlugins",
            name: identifierOf(jsPluginsPath),
            text: selection,
          },
        ]
      : []),
    ...playwrightPreset.statements,
  ];

  const userExtends = extras.extendsEntries;

  // Entries that followed a preset init no longer extends (the js-plugins
  // selection once it's dropped) go last.
  const orphanedExtends = [...userExtends.after]
    .filter(([preset]) => !resolvedExtends.includes(preset))
    .flatMap(([, entries]) => entries);

  const allExtends: RenderedEntry[] = [
    ...userExtends.leading,
    ...resolvedExtends.flatMap((preset) => {
      const comments = userExtends.presetComments.get(preset);

      return [
        {
          comment: comments?.comment ?? null,
          text: (comments?.leading ?? "") + identifierOf(preset),
        },
        ...(userExtends.after.get(preset) ?? []),
      ];
    }),
    ...orphanedExtends,
    ...userExtends.trailing,
  ];

  // Dependency analyzers such as Knip only read `jsPlugins` off the root
  // config — they never walk `extends` — so re-declare the selected plugin
  // specifiers there or the packages are reported as unused (#784). oxlint
  // dedupes a plugin that appears in both the root and an extended config.
  // The Drizzle, shadcn and landmines presets declare their own plugin
  // packages, so they are hoisted the same way (spread together with the
  // js-plugins selection when more than one is present).
  const hoistedJsPluginIdentifiers = hoistedPresets.flatMap((preset) =>
    resolvedExtends.includes(preset) ? [identifierOf(preset)] : []
  );

  const jsPluginsValue = renderHoistedJsPlugins(hoistedJsPluginIdentifiers);

  const inlineExtends = `[${allExtends.map(({ text }) => text).join(", ")}]`;

  // Oxfmt keeps the array on one line when it fits there and no comment or
  // entry of the project's own takes more than one.
  const extendsValue =
    inlineExtends.length + "  extends: ,".length <= generatedLineWidth &&
    !inlineExtends.includes("\n") &&
    allExtends.every(({ comment }) => comment === null) &&
    userExtends.danglingComments.length === 0 &&
    userExtends.presetComments.size === 0
      ? inlineExtends
      : `[\n${renderEntries(allExtends, userExtends.danglingComments, "    ")}\n  ]`;

  const coreIdentifier = identifierOf(corePath);

  const generated: GeneratedProperties = {
    coreIdentifier,
    hasJsPluginSettings,
    hoistedJsPlugins: hoistedJsPluginIdentifiers,
  };

  // A property init writes, under the comments the config had on it.
  const withComments = (property: string, value: string): RenderedEntry => {
    const comments = extras.propertyComments.get(property);

    return {
      comment: comments?.comment ?? null,
      text: `${comments?.leading ?? ""}${property}: ${value}`,
    };
  };

  const generatedProperty = (
    property: OverridableProperty,
    value: string | null
  ): RenderedEntry | null =>
    renderOverride(extras.overrides[property], generated) ??
    (value === null ? null : withComments(property, value));

  // oxlint doesn't carry `env` through `extends` either: without it the
  // browser globals core declares are unknown, so rules such as
  // no-implied-eval never see `setTimeout("…")` as the global. It goes
  // before `extends` to keep the keys sorted.
  const envProperty = generatedProperty("env", `${coreIdentifier}.env`);

  const defaults = {
    env: `${coreIdentifier}.env`,
    extends: extendsValue,
    ignorePatterns: `${coreIdentifier}.ignorePatterns`,
    jsPlugins: jsPluginsValue,
    options: typeAware ? typeAwareOptions : null,
    settings: hasJsPluginSettings ? "jsPluginSettings" : null,
  };

  const properties = [
    generatedProperty("ignorePatterns", defaults.ignorePatterns),
    generatedProperty("jsPlugins", defaults.jsPlugins),
    typeAware ? { comment: null, text: `options: ${typeAwareOptions}` } : null,
    ...extras.properties.slice(0, extras.propertiesAheadOfSettings),
    generatedProperty("settings", defaults.settings),
    ...extras.properties.slice(extras.propertiesAheadOfSettings),
  ].filter((property) => property !== null);

  return {
    body: `${envProperty ? `${renderEntries([envProperty])}\n` : ""}${renderEntries([withComments("extends", extendsValue)])}
${renderEntries(properties, extras.danglingComments)}`,
    defaults,
    extendsEntries: allExtends,
    presetImports,
    statements,
  };
};

// A Bun config imports defineConfig from ultracite/bun, so it loads (and
// type checks) without oxlint installed.
const providerModule = (bun: boolean): string =>
  bun ? BUN_CONFIG_MODULE : "oxlint";

const generateConfigContent = (
  bindings: PresetBindings,
  jsPlugins: OxlintJsPlugin[],
  extras: OxlintExtras,
  playwrightFiles: string[] | null,
  { bun = false, typeAware = false }: Pick<OxlintOptions, "bun" | "typeAware">
) => {
  const {
    body,
    presetImports,
    statements: generatedStatements,
  } = renderOxlintConfig(
    bindings,
    jsPlugins,
    extras,
    typeAware,
    playwrightFiles
  );

  const imports = [
    ...renderProviderImports(providerModule(bun), "oxlint", {
      defineConfig: ["defineConfig", ...extras.defineConfigAliases],
      // One the config only called for its default export has nothing left
      // to read it, now that the export calls defineConfig.
      namespaces: extras.defineConfigNamespaces.filter((local) =>
        extras.usedNames.has(local)
      ),
      own: extras.oxlintSpecifiers,
    }),
    ...presetImports.map(({ defaultLocal, named, source }) =>
      renderImport(source, named, defaultLocal)
    ),
    ...extras.imports,
  ].join("\n");

  const generated = generatedStatements.map(({ text }) => text);
  const ownStatements = [...extras.statements];
  const scope = extras.scopedPlaywright;

  // A Playwright scope kept from a previous run stays where it was among the
  // project's statements: it can't move ahead of a const it reads.
  if (scope && generated.includes(scope.text)) {
    generated.splice(generated.indexOf(scope.text), 1);
    ownStatements.splice(scope.index, 0, scope.text);
  }

  const statements = [...generated, ...ownStatements].join("\n\n");

  return restoreComments(
    extras.comments,
    `${imports}
${statements ? `\n${statements}\n` : ""}
${extras.exportLeading}export default defineConfig({
${body}
}${extras.valueSuffix})${extras.callSuffix};
`
  );
};

// A string literal in whichever quotes the project's formatter writes.
const QUOTED_STRING_RE = /(?<quote>["'`])(?<name>[^"'`]+)\k<quote>/gu;

const SELECT_JS_PLUGINS_CALL_RE = /\bselectJsPlugins\(/gu;

// The calls among those that name their plugins in an array of strings.
const NAMED_SELECTION_RE =
  /\bselectJsPlugins\(\s*\[\s*(?:(?<quote>["'`])[^"'`]*\k<quote>\s*(?:,\s*)?)*\]\s*,?\s*\)/gu;

// The current generated form, `const jsPlugins = selectJsPlugins(["github"]);`,
// and the same call written straight into `extends`. Init reads these and
// writes them again. A call given anything else (a variable, a ternary, a
// spread) is the project's own code, which init can't rewrite.
const GENERATED_SELECTION_CODE_RE =
  /^(?:const\s+\w+\s*=\s*)?selectJsPlugins\(\s*\[\s*(?:(?<quote>["'`])[^"'`]*\k<quote>\s*(?:,\s*)?)*\]\s*,?\s*\)\s*;?$/u;

const isGeneratedSelection = (text: string): boolean =>
  GENERATED_SELECTION_CODE_RE.test(withoutModuleComments(text).trim());

// Legacy generated form: an inlined filtering block driven by
// selectedJsPluginNames = new Set(["github", ...])
const SELECTED_JS_PLUGIN_NAMES_RE =
  /selectedJsPluginNames = new Set\((?<names>\[[^\]]*\])\)/u;

const jsPluginsByConfigName = new Map(
  oxlintSelectableJsPluginNames.map(
    (plugin) => [oxlintJsPluginConfig[plugin].name, plugin] as const
  )
);

// The plugins some strings name, each once.
const toJsPlugins = (names: string[]): OxlintJsPlugin[] => [
  ...new Set(names.flatMap((name) => jsPluginsByConfigName.get(name) ?? [])),
];

const quotedStrings = (code: string): string[] =>
  [...code.matchAll(QUOTED_STRING_RE)].map((match) => match.groups?.name ?? "");

/**
 * The plugins the js-plugins selections in some code load, in the current
 * selectJsPlugins([...]) form or the legacy inlined-filtering one. What a
 * call given a variable, a ternary or a spread selects is only known once the
 * config loads, so with one of those every plugin the config names in a
 * string counts.
 */
const parseExistingJsPlugins = (
  contents: string,
  // The project binds `selectJsPlugins` itself, so its calls aren't
  // Ultracite's selection.
  ownSelectJsPlugins = false,
  config = contents
): OxlintJsPlugin[] => {
  const code = withoutComments(contents);

  const calls = ownSelectJsPlugins
    ? []
    : [...code.matchAll(SELECT_JS_PLUGINS_CALL_RE)];

  if (calls.length === 0) {
    const legacy = SELECTED_JS_PLUGIN_NAMES_RE.exec(code)?.groups?.names;

    return toJsPlugins(quotedStrings(legacy ?? ""));
  }

  const named = [...code.matchAll(NAMED_SELECTION_RE)];

  return toJsPlugins(
    named.length === calls.length
      ? named.flatMap(([call]) => quotedStrings(call))
      : readConfigStrings(config)
  );
};

// Any reference to an Ultracite oxlint preset: an import source
// (`ultracite/oxlint/core`), a legacy node_modules path, or an
// .oxlintrc.json extends entry.
const ULTRACITE_PRESET_RE =
  /ultracite\/(?:config\/)?oxlint\/(?<preset>[a-z0-9-]+(?:\/js-plugins)?)/u;

const toUltracitePreset = (reference: string): string | null => {
  const preset = ULTRACITE_PRESET_RE.exec(reference)?.groups?.preset;

  return preset ? getOxlintConfigPath(preset) : null;
};

/** Whether a config imports a preset's named export under its own name. */
export const importsPresetHelper = (
  config: ConfigModule,
  preset: string,
  helper: string
): boolean =>
  config.imports.some(
    ({ source, namedSpecifiers, typeOnly }) =>
      !typeOnly &&
      toUltracitePreset(source) === preset &&
      namedSpecifiers.some(
        ({ imported, local }) => imported === helper && local === helper
      )
  );

/** The consts a js-plugins selection init wrote is declared as. */
export const oxlintSelectionStatements = (
  config: ConfigModule
): ModuleStatement[] =>
  importsPresetHelper(config, jsPluginsPath, "selectJsPlugins")
    ? config.statements.filter(
        ({ declaredNames, text }) =>
          declaredNames.length === 1 &&
          GENERATED_SELECTION_RE.test(declaredNames[0] ?? "") &&
          isGeneratedSelection(text)
      )
    : [];

// Constants earlier Ultracite releases generated for a js-plugins selection.
const legacySelectionConsts = new Set([
  "selectedJsPluginNames",
  "selectedJsPluginRulePrefixes",
  "selectedJsPlugins",
]);

// Named imports the regenerated config declares itself.
const generatedNamedImports = new Set([
  "jsPluginSettings",
  SCOPE_PLAYWRIGHT,
  "selectJsPlugins",
]);

const HOISTED_JS_PLUGINS_RE =
  /^(?:\w+\.jsPlugins|\[(?:\.\.\.\w+\.jsPlugins,?)+\])$/u;

const HOISTED_NAME_RE = /(?<name>\w+)\.jsPlugins/gu;

/**
 * Whether a config's `jsPlugins` is the value init writes: nothing but the
 * plugin lists of `managed`, the presets and consts init extends. The list of
 * any other name (`shared.jsPlugins`) is the project's own.
 */
export const isHoistedPluginList = (
  value: string | null,
  managed: ReadonlySet<string>
): boolean => {
  const code = compact(value);

  return (
    HOISTED_JS_PLUGINS_RE.test(code) &&
    [...code.matchAll(HOISTED_NAME_RE)].every(({ groups }) =>
      managed.has(groups?.name ?? "")
    )
  );
};

const toRendered = (entry: ConfigEntry): RenderedEntry => ({
  comment: entry.comment,
  text: entry.text,
});

interface ExistingConfig {
  extras: OxlintExtras;
  // The plugins of the js-plugins selection init wrote. A selection of the
  // project's own is carried over as written instead.
  jsPlugins: OxlintJsPlugin[];
  // The presets and the js-plugins selection (as the js-plugins preset) in
  // the order the config's own `extends` has them, for the reorder notice.
  order: string[];
  // The Ultracite presets the config extends, in the order it extends them.
  presets: string[];
  // The ones it extends through a name of its own instead: a const that is
  // or spreads one (`{ ...jsPlugins, rules }`), or `jp.default` for
  // `import * as jp`. Reading a property off one (`jsPlugins.rules`) doesn't
  // count. init carries those entries over as written; doctor and workspace
  // configs count them.
  reached: string[];
}

interface ReadExtends {
  order: string[];
  presets: string[];
  // The js-plugins selections written straight into the array.
  selections: string[];
  // The project's own entries.
  own: ConfigEntry[];
  userExtends: UserExtends;
}

// The presets an `extends` array names, in its order, and the project's own
// entries by where they sat among them.
const readExtends = (
  elements: ConfigEntry[],
  presetsByIdentifier: Map<string, string>,
  selectionIdentifiers: Set<string>,
  readsSelections: boolean
): ReadExtends => {
  const presets: string[] = [];
  const selections: string[] = [];

  const userExtends: UserExtends = {
    after: new Map(),
    danglingComments: [],
    leading: [],
    presetComments: new Map(),
    trailing: [],
  };

  const order: string[] = [];
  const own: ConfigEntry[] = [];
  let anchor: string | null = null;
  let pending: RenderedEntry[] = [];

  // The entries since the previous preset belong after it (or before every
  // preset, when there was none).
  const settle = (next: string, { comment, leading }: ConfigEntry) => {
    order.push(next);

    if (comment || leading.trim()) {
      userExtends.presetComments.set(next, { comment, leading });
    }

    if (anchor === null) {
      userExtends.leading.push(...pending);
    } else {
      userExtends.after.set(anchor, [
        ...(userExtends.after.get(anchor) ?? []),
        ...pending,
      ]);
    }

    pending = [];
    anchor = next;
  };

  for (const element of elements) {
    // A legacy string extend names its preset by path.
    const preset =
      element.identifier === null
        ? toUltracitePreset(element.text)
        : presetsByIdentifier.get(element.identifier);

    if (preset) {
      presets.push(preset);
      settle(preset, element);
    } else if (
      element.identifier &&
      selectionIdentifiers.has(element.identifier)
    ) {
      settle(jsPluginsPath, element);
    } else if (readsSelections && isGeneratedSelection(element.text)) {
      selections.push(element.text);

      if (!order.includes(jsPluginsPath)) {
        settle(jsPluginsPath, element);
      }
    } else {
      pending.push(toRendered(element));
      own.push(element);
    }
  }

  userExtends.trailing.push(...pending);

  return { order, own, presets, selections, userExtends };
};

// The values of core the root config has to repeat.
const coreValues = [
  ["env", "object"],
  ["ignorePatterns", "array"],
] as const;

// Split an existing oxlint.config.ts into the Ultracite presets it extends
// and everything else, which is carried over as written.
// oxlint-disable-next-line complexity -- refactor when next touched: one branch per kind of import, statement and config property an existing config can hold
const readExistingConfig = (
  source: string,
  config: ConfigModule,
  // A block of a Vite+ config, whose entries are edited in place.
  embedded = false
): ExistingConfig | null => {
  if (config.container !== "object") {
    return null;
  }

  const extras = emptyExtras();
  extras.comments = config;
  extras.exportLeading = config.exportLeading;
  extras.callSuffix = config.callSuffix;
  extras.valueSuffix = config.valueSuffix;
  const presets: string[] = [];
  let order: string[] = [];
  const presetsByIdentifier = new Map<string, string>();
  // The preset each import binds, by how code takes the whole preset:
  // `core` for a default import, `jp.default` for `import * as jp`.
  const presetBindings = new Map<string, string>();
  // The consts a generated js-plugins selection is declared as, found
  // below; a binding of the project's own is never one, whatever its name.
  const selectionIdentifiers = new Set<string>();
  // What each const of the project's own takes its value from.
  const ownConsts = new Map<string, string[]>();
  // What the project's own extends entries take their values from.
  let extendsSources: string[] = [];

  // Whether `selectJsPlugins` is the js-plugins preset's helper; one the
  // project imports from its own module declares the project's own consts.
  const importsSelectJsPlugins = importsPresetHelper(
    config,
    jsPluginsPath,
    "selectJsPlugins"
  );

  // The same for the Playwright preset's `scopePlaywright`.
  const importsScopePlaywright = importsPresetHelper(
    config,
    playwrightJsPluginsPath,
    SCOPE_PLAYWRIGHT
  );

  const generatedSelections = new Set(oxlintSelectionStatements(config));
  const selections: string[] = [];
  let settingsEntry: ConfigEntry | null = null;

  const reserve = (...names: (string | null)[]) => {
    for (const name of names) {
      if (name) {
        extras.reservedIdentifiers.add(name);
      }
    }
  };

  // Carries an entry over as written, noting the names it reads.
  const carry = (entry: ConfigEntry): RenderedEntry => {
    for (const name of entry.names) {
      extras.usedNames.add(name);
    }

    return toRendered(entry);
  };

  for (const moduleImport of config.imports) {
    const preset = toUltracitePreset(moduleImport.source);

    // The import of the provider's defineConfig, regenerated for whichever
    // provider init is writing for. The other names it gives defineConfig go
    // there too. Anything else it takes from oxlint is the project's, and
    // stays an import from oxlint.
    if (
      !moduleImport.typeOnly &&
      (moduleImport.source === BUN_CONFIG_MODULE ||
        moduleImport.source === "oxlint")
    ) {
      const { aliases, own } = splitProviderImport(
        moduleImport,
        BUN_CONFIG_MODULE
      );

      extras.defineConfigAliases.push(...aliases.map(({ text }) => text));
      extras.oxlintSpecifiers.push(...own.map(({ text }) => text));

      if (moduleImport.namespaceLocal) {
        extras.defineConfigNamespaces.push(moduleImport.namespaceLocal);
      }

      reserve(
        moduleImport.namespaceLocal,
        ...[...aliases, ...own].map(({ local }) => local)
      );
      continue;
    }

    if (moduleImport.typeOnly || !preset) {
      extras.imports.push(moduleImport.text);
      reserve(
        moduleImport.defaultLocal,
        moduleImport.namespaceLocal,
        ...moduleImport.namedSpecifiers.map((specifier) => specifier.local)
      );
      continue;
    }

    if (moduleImport.namespaceLocal) {
      presetBindings.set(`${moduleImport.namespaceLocal}.default`, preset);
    }

    // A second default import of a preset already imported under another
    // name is kept as written for the project's code that uses that name.
    let ownDefault: string | null = null;

    // Whether the preset is extended is up to the `extends` array; an
    // import alone keeps the import.
    if (moduleImport.defaultLocal) {
      presetBindings.set(moduleImport.defaultLocal, preset);
      presetsByIdentifier.set(moduleImport.defaultLocal, preset);

      if (extras.presetIdentifiers.has(preset)) {
        ownDefault = moduleImport.defaultLocal;
      } else {
        extras.presetIdentifiers.set(preset, moduleImport.defaultLocal);
      }
    }

    const userSpecifiers = moduleImport.namedSpecifiers.filter(
      (specifier) => !generatedNamedImports.has(specifier.local)
    );

    if (userSpecifiers.length > 0 || ownDefault) {
      extras.imports.push(
        renderImport(
          moduleImport.source,
          userSpecifiers.map((specifier) => specifier.text),
          ownDefault
        )
      );
      reserve(
        ownDefault,
        ...userSpecifiers.map((specifier) => specifier.local)
      );
    }
  }

  // Older releases declared their selection consts together, starting with
  // `selectedJsPluginNames = new Set([...])`; without that, a const with one
  // of their names is the project's own.
  const hasLegacySelection = config.statements.some(
    (statement) =>
      statement.declaredNames.includes("selectedJsPluginNames") &&
      SELECTED_JS_PLUGIN_NAMES_RE.test(statement.text)
  );

  for (const statement of config.statements) {
    // The scoped Playwright preset stands for the preset in `extends`, as a
    // selection stands for js-plugins, and is kept as written. A default
    // import of the preset already holds that place.
    const [declaredName] = statement.declaredNames;

    if (
      declaredName !== undefined &&
      statement.declaredNames.length === 1 &&
      statement.initCallee === SCOPE_PLAYWRIGHT &&
      importsScopePlaywright &&
      extras.scopedPlaywright === null &&
      !extras.presetIdentifiers.has(playwrightJsPluginsPath)
    ) {
      extras.scopedPlaywright = {
        index: extras.statements.length,
        name: declaredName,
        text: statement.text,
      };
      extras.presetIdentifiers.set(playwrightJsPluginsPath, declaredName);
      presetsByIdentifier.set(declaredName, playwrightJsPluginsPath);
      presetBindings.set(declaredName, playwrightJsPluginsPath);
      continue;
    }

    const isGenerated =
      generatedSelections.has(statement) ||
      (hasLegacySelection &&
        statement.declaredNames.length > 0 &&
        statement.declaredNames.every((name) =>
          legacySelectionConsts.has(name)
        ));

    if (isGenerated) {
      selections.push(statement.text);

      for (const name of statement.declaredNames) {
        selectionIdentifiers.add(name);
      }

      // The full preset an older release's selection spread.
      for (const name of statement.names) {
        const preset = presetsByIdentifier.get(name);

        if (preset) {
          extras.selectionPresets.add(preset);
        }
      }
    } else {
      extras.statements.push(statement.text);
      reserve(...statement.declaredNames);

      for (const name of statement.names) {
        extras.usedNames.add(name);
      }

      for (const [name, sources] of statement.sources) {
        ownConsts.set(name, sources);
      }
    }
  }

  // `core.env` is the generated value only when `core` is the imported core
  // preset; with no such import it's the project's own (`const core = ...`).
  const coreIdentifier = extras.presetIdentifiers.get(corePath) ?? null;

  const isGeneratedCoreValue = (entry: ConfigEntry, property: string) =>
    coreIdentifier !== null &&
    compact(entry.valueText) === `${coreIdentifier}.${property}`;

  for (const entry of config.entries) {
    if (entry.key && (entry.comment || entry.leading.trim())) {
      extras.propertyComments.set(entry.key, {
        comment: entry.comment,
        leading: entry.leading,
      });
    }

    if (entry.key === "extends") {
      const elements = arrayEntries(source, entry.value);

      if (!elements) {
        return null;
      }

      const read = readExtends(
        elements,
        presetsByIdentifier,
        selectionIdentifiers,
        importsSelectJsPlugins && !embedded
      );

      presets.push(...read.presets);
      selections.push(...read.selections);
      ({ order } = read);
      extras.extendsEntries = {
        ...read.userExtends,
        danglingComments: arrayDanglingComments(source, entry.value),
      };
      extendsSources = read.own.flatMap((element) => element.sources);

      for (const name of read.own.flatMap((element) => element.names)) {
        extras.usedNames.add(name);
      }
    } else if (entry.key === "env") {
      if (!isGeneratedCoreValue(entry, "env")) {
        extras.overrides.env = { entry: carry(entry) };
      }
    } else if (entry.key === "ignorePatterns") {
      if (!isGeneratedCoreValue(entry, "ignorePatterns")) {
        extras.overrides.ignorePatterns = { entry: carry(entry) };
      }
    } else if (entry.key === "jsPlugins") {
      const managed = new Set([
        ...presetsByIdentifier.keys(),
        ...selectionIdentifiers,
      ]);

      if (!isHoistedPluginList(entry.valueText, managed)) {
        extras.overrides.jsPlugins = { entry: carry(entry) };
      }
    } else if (entry.key === "settings") {
      extras.propertiesAheadOfSettings = extras.properties.length;

      if (identifierName(entry.value) === "jsPluginSettings") {
        settingsEntry = entry;
      } else {
        extras.overrides.settings = { entry: carry(entry) };
      }
    } else {
      extras.properties.push({ ...carry(entry), key: entry.key });
    }
  }

  extras.danglingComments.push(...config.danglingComments);

  // Init writes `settings` for the plugins it selects. Whether a selection of
  // the project's own needs them isn't known, so they stay.
  if (
    settingsEntry &&
    importsSelectJsPlugins &&
    extras.usedNames.has("selectJsPlugins")
  ) {
    extras.overrides.settings = { entry: carry(settingsEntry) };
  }

  // A scoped Playwright preset the config doesn't extend is the project's
  // own const, kept with the other statements.
  if (extras.scopedPlaywright && !presets.includes(playwrightJsPluginsPath)) {
    extras.statements.splice(
      extras.scopedPlaywright.index,
      0,
      extras.scopedPlaywright.text
    );
    extras.presetIdentifiers.delete(playwrightJsPluginsPath);
    extras.usedNames.add(SCOPE_PLAYWRIGHT);
    reserve(extras.scopedPlaywright.name);
    extras.scopedPlaywright = null;
  }

  // A preset an entry takes whole, itself or through the project's consts.
  const seen = new Set<string>();

  const reach = (names: string[]): string[] =>
    names.flatMap((name) => {
      if (seen.has(name)) {
        return [];
      }

      seen.add(name);
      const preset = presetBindings.get(name);

      return preset ? [preset] : reach(ownConsts.get(name) ?? []);
    });

  const reached = reach(extendsSources);

  // Oxlint carries neither of these through `extends`. A config that doesn't
  // extend core yet set them without Ultracite in mind, so core's go in ahead
  // of them. In one that does, what is there is the project's choice. The
  // Vite+ merge does the same with edits of its own.
  if (!embedded && ![...presets, ...reached].includes(corePath)) {
    for (const [key, kind] of coreValues) {
      const entry = config.entries.find((candidate) => candidate.key === key);

      if (entry) {
        extras.overrides[key] = {
          build: ({ coreIdentifier: local }) =>
            withSpreadAhead(source, entry, `${local}.${key}`, kind),
        };
      }
    }
  }

  return {
    extras,
    jsPlugins: [
      ...new Set(selections.flatMap((text) => parseExistingJsPlugins(text))),
    ],
    order,
    presets,
    reached,
  };
};

// `import * as core` reaches the preset as `core.default`, which the
// default import update regenerates would leave undefined, so update leaves
// such a config unchanged.
const findNamespacePresetImport = (config: ConfigModule) =>
  config.imports.find(
    (moduleImport) =>
      !moduleImport.typeOnly &&
      moduleImport.namespaceLocal !== null &&
      toUltracitePreset(moduleImport.source) !== null
  );

// The properties update writes in places of its own, ahead of everything it
// carries over as written.
const hoistedKeys = new Set([
  "env",
  "extends",
  "ignorePatterns",
  "jsPlugins",
  "settings",
]);

interface SpreadAhead {
  // The first property update writes that the spread comes before.
  key: string;
  // The name it spreads in, when it's a spread of one (`...shared`).
  spreadOf: string | null;
}

/**
 * A spread (`...shared`) or computed key ahead of a property update writes
 * in a place of its own. update writes those ahead of everything it carries
 * over, so the spread would end up after the property and override it, and
 * update leaves such a config unchanged. A spread after them stays after
 * them, and a property update adds goes ahead of it, so whatever the spread
 * sets still wins.
 */
const findSpreadAhead = (entries: ConfigEntry[]): SpreadAhead | null => {
  const first = entries.findIndex((entry) => entry.key === null);

  if (first === -1) {
    return null;
  }

  const key = entries
    .slice(first + 1)
    .find((entry) => entry.key !== null && hoistedKeys.has(entry.key))?.key;

  return key ? { key, spreadOf: entries[first]?.spreadOf ?? null } : null;
};

// The pre-parser way of finding presets, for a file init can't restructure:
// default imports of Ultracite presets, then legacy string extends.
const findPresetReferences = (contents: string): string[] => {
  const presets = [
    ...contents.matchAll(
      /import \w+(?:\s*,\s*\{[^}]*\})?\s+from ["'](?<source>[^"']+)["']/gu
    ),
  ].flatMap((match) => toUltracitePreset(match.groups?.source ?? "") ?? []);

  if (presets.length > 0) {
    return presets;
  }

  const body = /extends:\s*\[(?<body>[\s\S]*?)\]/u.exec(contents)?.groups?.body;

  return [...(body ?? "").matchAll(QUOTED_STRING_RE)].flatMap(
    (match) => toUltracitePreset(match.groups?.name ?? "") ?? []
  );
};

const readConfigModule = (contents: string): ConfigModule | null => {
  const parsed = parseConfigModule(contents);

  return parsed.kind === "module" ? parsed.module : null;
};

interface LoadedPresets {
  // The plugins a js-plugins selection loads.
  jsPlugins: OxlintJsPlugin[];
  presets: string[];
}

// What a config extends, read the way init reads it: from its `extends` when
// init can read the file (otherwise from its imports), including the presets
// its own entries extend through a const or an `import * as`, and with a
// `selectJsPlugins` of the project's own not counted as a selection.
const readLoadedPresets = (
  contents: string,
  embedded?: ConfigModule
): LoadedPresets => {
  const config = embedded ?? readConfigModule(contents);

  const existing = config
    ? readExistingConfig(contents, config, embedded !== undefined)
    : null;

  return {
    jsPlugins: embedded
      ? readLoadedSelection(contents, embedded)
      : parseExistingJsPlugins(
          contents,
          existing?.extras.reservedIdentifiers.has("selectJsPlugins")
        ),
    presets: existing
      ? [...existing.presets, ...existing.reached]
      : findPresetReferences(contents),
  };
};

// The strings a config's code holds. A module's are read from its parsed
// code and an .oxlintrc.json's from its text once the comments are out, so
// nothing a comment says is among them. A file that parses as neither gives
// every quoted run of its text, comments included.
const readConfigStrings = (contents: string): string[] => {
  const strings = readModuleStrings(contents);

  if (strings) {
    return strings;
  }

  return [...withoutComments(contents).matchAll(QUOTED_STRING_RE)].map(
    (match) => match.groups?.name ?? ""
  );
};

/**
 * The npm JS plugins a config loads: a selectJsPlugins selection, the full
 * js-plugins preset, the React Doctor framework add-ons, the Drizzle,
 * Playwright, shadcn or landmines preset, or a plugin package the config
 * names itself in a string.
 * A package only a comment names isn't loaded. anti-slop is vendored inside
 * Ultracite, so it never appears here.
 */
export const findLoadedJsPlugins = (
  contents: string,
  embedded?: ConfigModule
): Exclude<OxlintJsPlugin, typeof antiSlopPreset>[] => {
  const { jsPlugins: selection, presets } = readLoadedPresets(
    contents,
    embedded
  );

  const loaded = new Set<OxlintJsPlugin>(selection);
  const strings = readConfigStrings(contents);

  if (
    selection.length === 0 &&
    presets.includes(getOxlintConfigPath("js-plugins"))
  ) {
    for (const plugin of fullPresetJsPlugins) {
      loaded.add(plugin);
    }
  }

  if (
    reactDoctorFrameworkAddOns.some((framework) =>
      presets.includes(getOxlintConfigPath(`${framework}/js-plugins`))
    )
  ) {
    loaded.add("oxlint-plugin-react-doctor");
  }

  for (const [plugin, preset] of standalonePresets) {
    if (presets.includes(preset)) {
      loaded.add(plugin);
    }
  }

  // An import of the Playwright preset is enough to count: it can be extended
  // through scopePlaywright().
  if (strings.includes(playwrightJsPluginsPath)) {
    loaded.add(playwrightPlugin);
  }

  // A config that registers landmines itself names the package, which the
  // loop below finds, or a path inside it: one of its configs, such as
  // "@interfere/landmines/configs/recommended.json", or a 0.1 entry point,
  // such as "@interfere/landmines/testing".
  if (strings.some((text) => text.includes(`${landminesPlugin}/`))) {
    loaded.add(landminesPlugin);
  }

  for (const plugin of oxlintJsPluginNames) {
    if (strings.includes(plugin)) {
      loaded.add(plugin);
    }
  }

  return [...loaded].filter(
    (plugin): plugin is Exclude<OxlintJsPlugin, typeof antiSlopPreset> =>
      plugin !== antiSlopPreset
  );
};

const JSON_ARRAY_INDENT = "    ";

const renderArrayItems = (items: JsonValue[]): string[] =>
  items.map((item) => renderJsonValue(item, JSON_ARRAY_INDENT));

const renderSpreadArray = (
  property: string,
  spreads: string[],
  items: JsonValue[]
): RenderedEntry => ({
  comment: null,
  text: `${property}: [\n${[
    ...spreads.map((spread) => `...${spread}`),
    ...renderArrayItems(items),
  ]
    .map((item) => `${JSON_ARRAY_INDENT}${item},`)
    .join("\n")}\n  ]`,
});

const renderSpreadObject = (
  property: string,
  spreads: string[],
  value: JsonObject
): RenderedEntry => ({
  comment: null,
  text: `${property}: {\n${[
    ...spreads.map((spread) => `${JSON_ARRAY_INDENT}...${spread},`),
    ...Object.entries(value).map(
      ([key, item]) =>
        `${JSON_ARRAY_INDENT}${renderJsonProperty(key, item, JSON_ARRAY_INDENT).text},`
    ),
  ].join("\n")}\n  }`,
});

const isJsonArray = (value: JsonValue): value is JsonValue[] =>
  Array.isArray(value);

/**
 * Carry an .oxlintrc.json's settings over into the regenerated config: its
 * rules, overrides, plugins and the like become root properties, its
 * env, ignorePatterns, jsPlugins and settings are added to the ones Ultracite
 * generates, and its Ultracite extends become presets. Returns the extends
 * entries that can't be carried over (paths to other JSON configs).
 */
// oxlint-disable-next-line complexity -- refactor when next touched: one branch per .oxlintrc.json key, each merged into the config differently
const mergeRcConfig = (rc: JsonObject, existing: ExistingConfig): string[] => {
  const { extras, presets } = existing;
  const unmigrated: string[] = [];

  const presentKeys = new Set(
    extras.properties.map((property) => property.key)
  );

  for (const [key, value] of Object.entries(rc)) {
    if (key === "$schema") {
      continue;
    }

    if (key === "extends" && isJsonArray(value)) {
      for (const reference of value) {
        const preset = toUltracitePreset(String(reference));

        if (preset) {
          presets.push(preset);
        } else {
          unmigrated.push(String(reference));
        }
      }
    } else if (key === "ignorePatterns" && isJsonArray(value)) {
      if (!extras.overrides.ignorePatterns && value.length > 0) {
        extras.overrides.ignorePatterns = {
          build: ({ coreIdentifier }) =>
            renderSpreadArray(key, [`${coreIdentifier}.ignorePatterns`], value),
        };
      }
    } else if (key === "jsPlugins" && isJsonArray(value)) {
      extras.overrides.jsPlugins ??= {
        build: ({ hoistedJsPlugins }) =>
          renderSpreadArray(
            key,
            hoistedJsPlugins.map((identifier) => `${identifier}.jsPlugins`),
            value
          ),
      };
    } else if (key === "env" && isJsonObject(value)) {
      extras.overrides.env ??= {
        build: ({ coreIdentifier }) =>
          renderSpreadObject(key, [`${coreIdentifier}.env`], value),
      };
    } else if (key === "settings" && isJsonObject(value)) {
      extras.overrides.settings ??= {
        build: ({ hasJsPluginSettings }) =>
          renderSpreadObject(
            key,
            hasJsPluginSettings ? ["jsPluginSettings"] : [],
            value
          ),
      };
    } else if (!presentKeys.has(key)) {
      extras.properties.push({ ...renderJsonProperty(key, value), key });
    }
  }

  return unmigrated;
};

type OxlintRc =
  | { config: JsonObject; file: string; kind: "config" }
  | { file: string; kind: "invalid" }
  | null;

const readOxlintRc = async (): Promise<OxlintRc> => {
  const file = findOxlintRcFile();

  if (!file) {
    return null;
  }

  const config = parseJsoncStrict(
    await readFile(`./${file}`, "utf-8"),
    jsonObjectSchema
  );

  return config ? { config, file, kind: "config" } : { file, kind: "invalid" };
};

/**
 * Why update leaves a config's contents unchanged: they don't parse, they
 * import a preset with `import * as` (see findNamespacePresetImport), they
 * spread in an object ahead of a property update writes (see
 * findSpreadAhead), they pass the config through a function of their own, or
 * they declare a name the generated config declares
 * too, which would then be declared twice.
 */
type UpdateRefusal =
  | { kind: "clash"; name: string }
  | { kind: "namespace"; local: string; source: string }
  | ({ kind: "spread" } & SpreadAhead)
  | { kind: "unparseable" }
  | { kind: "unreadable" }
  | { callee: string; kind: "wrapper" };

interface CarriedConfig {
  existing: ExistingConfig;
  kind: "config";
  // Not an object init can read, so it's replaced rather than carried over.
  replaced: boolean;
}

/** A config's contents as update carries them over, or why it can't. */
const readCurrentConfig = (
  contents: string | null
): CarriedConfig | Exclude<UpdateRefusal, { kind: "clash" }> => {
  if (contents === null) {
    return {
      existing: {
        extras: emptyExtras(),
        jsPlugins: [],
        order: [],
        presets: [],
        reached: [],
      },
      kind: "config",
      replaced: false,
    };
  }

  const parsed = parseConfigModule(contents);

  if (parsed.kind === "unparseable") {
    return { kind: "unparseable" };
  }

  const config = parsed.kind === "module" ? parsed.module : null;
  const namespaceImport = config ? findNamespacePresetImport(config) : null;

  if (namespaceImport?.namespaceLocal) {
    return {
      kind: "namespace",
      local: namespaceImport.namespaceLocal,
      source: namespaceImport.source,
    };
  }

  const existing = config ? readExistingConfig(contents, config) : null;

  if (!existing && buildsOnUltracite(contents, "ultracite/oxlint/")) {
    return { kind: "unreadable" };
  }

  const wrapper = config && existing ? findConfigWrapper(config) : null;

  if (wrapper) {
    return { callee: wrapper, kind: "wrapper" };
  }

  const spreadAhead =
    config && existing ? findSpreadAhead(config.entries) : null;

  if (spreadAhead) {
    return { kind: "spread", ...spreadAhead };
  }

  return {
    // A config that's replaced has no order of its own to keep.
    existing: existing ?? {
      extras: emptyExtras(),
      jsPlugins: parseExistingJsPlugins(contents),
      order: [],
      presets: findPresetReferences(contents),
      reached: [],
    },
    kind: "config",
    replaced: !existing,
  };
};

interface UpdatePlan {
  addTypeAware: boolean;
  bindings: PresetBindings;
  existing: ExistingConfig;
  // An `options` object of the project's own, kept as written.
  existingOptions: RenderedEntry | undefined;
  jsPlugins: OxlintJsPlugin[];
  kind: "plan";
  replaced: boolean;
  // The .oxlintrc.json extends that can't be carried over.
  unmigrated: string[];
}

/**
 * What update writes for a config it carries over, with the .oxlintrc.json
 * settings it migrates, or the name that would be declared twice.
 */
const planUpdate = (
  { existing, replaced }: CarriedConfig,
  rc: JsonObject | null,
  opts?: OxlintOptions,
  embedded = false
): UpdatePlan | Extract<UpdateRefusal, { kind: "clash" }> => {
  const unmigrated = rc ? mergeRcConfig(rc, existing) : [];
  // generateConfigContent adds core and puts the presets in presetOrder.
  const newExtends = [...existing.presets];

  // Helper to check if a config is already present
  const hasConfig = (name: string) =>
    newExtends.includes(getOxlintConfigPath(name));

  // Add framework-specific configs if provided
  for (const framework of opts?.frameworks ?? []) {
    const name = validateFrameworkName(framework);

    if (!hasConfig(name)) {
      newExtends.push(getOxlintConfigPath(name));
    }
  }

  // Without an explicit new selection, keep the plugins the existing
  // config had selected.
  const requestedJsPlugins = opts?.jsPlugins ?? [];
  const currentJsPlugins = existing.jsPlugins;
  let jsPlugins = currentJsPlugins;

  if (requestedJsPlugins.length > 0) {
    // The full js-plugins preset already enables its plugins, so a
    // selection made on top of it (e.g. adding the documentation plugins)
    // keeps them rather than replacing the preset with just the new ones.
    const extendsFullJsPluginsPreset =
      currentJsPlugins.length === 0 && hasConfig("js-plugins");

    jsPlugins =
      extendsFullJsPluginsPreset &&
      requestedJsPlugins.some(isSelectableJsPlugin)
        ? [...new Set([...fullPresetJsPlugins, ...requestedJsPlugins])]
        : requestedJsPlugins;
  }

  // An `options` object of the project's own is kept as written, so
  // type-aware linting is only added to a config that has none.
  const existingOptions = existing.extras.properties.find(
    (property) => property.key === "options"
  );

  const bindings = bindPresets(newExtends, jsPlugins, existing.extras);

  // The generated config declares these itself, so a binding of the
  // project's own with the same name would be declared twice.
  const clash = generatedHelpers(bindings.presets, jsPlugins).find(
    (name) =>
      (!embedded || name !== "defineConfig") &&
      existing.extras.reservedIdentifiers.has(name)
  );

  if (clash) {
    return { kind: "clash", name: clash };
  }

  return {
    addTypeAware: Boolean(opts?.typeAware) && !existingOptions,
    bindings,
    existing,
    existingOptions,
    jsPlugins,
    kind: "plan",
    replaced,
    unmigrated,
  };
};

const extendsElements = (source: string, config: ConfigModule): ConfigEntry[] =>
  arrayEntries(
    source,
    config.entries.find(({ key }) => key === "extends")?.value ?? null
  ) ?? [];

// The plugins of the selections init wrote that a block's `extends` names.
const readActiveOxlintSelection = (
  source: string,
  config: ConfigModule
): OxlintJsPlugin[] => {
  const active = new Set(
    extendsElements(source, config).flatMap(({ sources }) => sources)
  );

  return oxlintSelectionStatements(config).flatMap(({ declaredNames, text }) =>
    declaredNames.some((name) => active.has(name))
      ? parseExistingJsPlugins(text)
      : []
  );
};

// The plugins of every selection a block's `extends` reaches: the ones it
// makes itself, and the ones in a const, named there or through another.
const readLoadedSelection = (
  source: string,
  config: ConfigModule
): OxlintJsPlugin[] => {
  if (!importsPresetHelper(config, jsPluginsPath, "selectJsPlugins")) {
    return [];
  }

  const elements = extendsElements(source, config);
  const active = new Set(elements.flatMap(({ sources }) => sources));

  const constSources = new Map(
    config.statements.flatMap((statement) => [...statement.sources])
  );

  for (const name of active) {
    for (const value of constSources.get(name) ?? []) {
      active.add(value);
    }
  }

  const reached = config.statements.filter(({ declaredNames }) =>
    declaredNames.some((name) => active.has(name))
  );

  const calls = [...elements, ...reached].flatMap(({ names, text }) =>
    names.includes("selectJsPlugins") ? [text] : []
  );

  return parseExistingJsPlugins(calls.join(";\n"), false, source);
};

export const renderEmbeddedOxlint = (
  source: string,
  config: ConfigModule,
  opts: OxlintOptions
) => {
  if (findNamespacePresetImport(config)) {
    return null;
  }

  const existing = readExistingConfig(source, config, true);

  if (!existing) {
    return null;
  }

  const plan = planUpdate(
    {
      existing: {
        ...existing,
        jsPlugins: readActiveOxlintSelection(source, config),
      },
      kind: "config",
      replaced: false,
    },
    null,
    opts,
    true
  );

  if (plan.kind !== "plan") {
    return null;
  }

  const rendered = renderOxlintConfig(
    plan.bindings,
    plan.jsPlugins,
    existing.extras,
    plan.addTypeAware,
    opts.playwrightFiles ?? null
  );

  return { ...rendered, defaults: { ...rendered.defaults, jsPlugins: null } };
};

// What update warns when it leaves a config unchanged.
const describeRefusal = (refusal: UpdateRefusal, file: string): string => {
  switch (refusal.kind) {
    case "clash": {
      return `${file} declares its own \`${refusal.name}\`, which the Ultracite config also declares, so it was left unchanged. Rename it and re-run \`ultracite init\`.`;
    }

    case "namespace": {
      const { local, source } = refusal;

      return `${file} imports ${source} with \`import * as ${local}\`, which init can't carry over, so it was left unchanged. Change it to \`import ${local} from "${source}"\`, write \`${local}\` where it says \`${local}.default\`, and re-run \`ultracite init\`.`;
    }

    case "spread": {
      const { key, spreadOf } = refusal;

      const spread = spreadOf
        ? `\`...${spreadOf}\``
        : "a spread or computed key";

      return `${file} has ${spread} ahead of \`${key}\`. init writes \`${key}\` ahead of everything it carries over, which would put the spread after it and let the spread override it, so ${file} was left unchanged. Move the spread below \`env\`, \`extends\`, \`ignorePatterns\`, \`jsPlugins\` and \`settings\`, taking out of the object it spreads in any of those it shouldn't override, and re-run \`ultracite init\`.`;
    }

    case "unreadable": {
      return `${file} uses Ultracite's presets in a form init can't update, so it was left unchanged. Export the config as an object (\`export default defineConfig({ extends: [core] })\`) and re-run \`ultracite init\`.`;
    }

    case "wrapper": {
      return `${file} passes its config through \`${refusal.callee}\`, which init can't carry over, so it was left unchanged. Export the config with \`defineConfig\` and re-run \`ultracite init\`.`;
    }

    default: {
      return `Could not parse ${file}, so it was left unchanged. Fix its syntax and re-run \`ultracite init\`.`;
    }
  }
};

/**
 * What stops upgrade adding `env` to a config that extends core without it:
 * update would leave the config unchanged, or the config takes core through
 * a name of its own (`const base = { ...core }`), which update would add
 * core to `extends` beside.
 */
export type EnvBlocker = UpdateRefusal | { kind: "reached" };

/**
 * What a root config that extends the core preset does about `env`.
 * `declared` when it sets `env` itself. Otherwise `missing`, with what stops
 * upgrade adding it (null when nothing does), and whether the config spreads
 * in an object, or has a computed key, that may set it. Null when it doesn't
 * extend core, or when the file can't be read that far: it doesn't parse, or
 * isn't an object init can read.
 */
export type CoreEnv =
  | { kind: "declared" }
  | { blocker: EnvBlocker | null; kind: "missing"; spreads: boolean };

// Why update, run the way upgrade runs it, would leave a config unchanged.
const findUpdateRefusal = (contents: string): UpdateRefusal | null => {
  const current = readCurrentConfig(contents);
  const plan = current.kind === "config" ? planUpdate(current, null) : current;

  return plan.kind === "plan" ? null : plan;
};

// A config that extends the core preset. Null for any other, and for one init
// can't read.
const readConfigWithCore = (contents: string) => {
  const parsed = parseConfigModule(contents);

  const existing =
    parsed.kind === "module"
      ? readExistingConfig(contents, parsed.module)
      : null;

  return parsed.kind === "module" &&
    existing &&
    [...existing.presets, ...existing.reached].includes(corePath)
    ? { entries: parsed.module.entries, existing }
    : null;
};

/**
 * Oxlint doesn't carry `env` through `extends` (oxc-project/oxc#20087), so
 * a config that extends core without its own runs `no-implied-eval` and
 * `no-eval` without the browser and Node globals they need, and they miss
 * string timers and `window.eval`. Configs init wrote before it declared
 * `env` look like this.
 */
export const readCoreEnv = (contents: string): CoreEnv | null => {
  const config = readConfigWithCore(contents);

  if (!config) {
    return null;
  }

  const { entries, existing } = config;

  if (entries.some((entry) => entry.key === "env")) {
    return { kind: "declared" };
  }

  return {
    blocker: existing.presets.includes(corePath)
      ? findUpdateRefusal(contents)
      : { kind: "reached" },
    kind: "missing",
    spreads: entries.some((entry) => entry.key === null),
  };
};

/**
 * What to add to a config that extends core without ignoring what core does:
 * Oxlint doesn't carry `ignorePatterns` through `extends` either. `own` is
 * whether the config lists patterns of its own. Null when it takes core's, or
 * when that can't be told.
 */
export const missingCoreIgnorePatterns = (
  contents: string
): { add: string; own: boolean } | null => {
  const config = readConfigWithCore(contents);

  if (!config || config.entries.some(({ key }) => key === null)) {
    return null;
  }

  const { presetIdentifiers } = config.existing.extras;
  const patterns = `${presetIdentifiers.get(corePath) ?? "core"}.ignorePatterns`;

  const own = config.entries.findLast(({ key }) => key === "ignorePatterns");

  if (!own) {
    return { add: `ignorePatterns: ${patterns}`, own: false };
  }

  return isOwnIgnoreList(own) ? { add: `...${patterns}`, own: true } : null;
};

/** Whether a root config lacks the `env` core needs, and upgrade can add it. */
export const lacksCoreEnv = (contents: string): boolean => {
  const env = readCoreEnv(contents);

  return env?.kind === "missing" && env.blocker === null;
};

// The identifier a workspace config imports the root config as.
const rootConfigIdentifier = "root";

// The properties `extends` doesn't carry over, which a workspace config
// repeats from the root config.
const inheritedProperties = ["env", "ignorePatterns", "settings"] as const;

/**
 * Which of those the root config has. Reading one it doesn't declare is a
 * type error in the workspace config (the root config's type is exactly what
 * it sets), which type-aware linting then reports too. A root config that
 * can't be read, or spreads in an object that may set any of them, is
 * assumed to have all three.
 */
const readInheritedProperties = (
  rootContents: string
): readonly (typeof inheritedProperties)[number][] => {
  const parsed = parseConfigModule(rootContents);

  if (parsed.kind !== "module" || parsed.module.container !== "object") {
    return inheritedProperties;
  }

  const { entries } = parsed.module;

  if (entries.some((entry) => entry.key === null)) {
    return inheritedProperties;
  }

  return inheritedProperties.filter((property) =>
    entries.some((entry) => entry.key === property)
  );
};

const generateWorkspaceConfigContent = (
  rootConfigImport: string,
  presets: string[],
  inherited: readonly (typeof inheritedProperties)[number][],
  bun: boolean,
  // The workspace's Playwright tests, to scope the Playwright JS-plugin
  // preset to, extended after the presets.
  playwrightFiles: string[] | null = null
): string => {
  const inherit = (property: (typeof inheritedProperties)[number]): string =>
    inherited.includes(property)
      ? `  ${property}: ${rootConfigIdentifier}.${property},\n`
      : "";

  const playwrightIdentifier = getOxlintConfigIdentifier(
    playwrightJsPluginsPath
  );

  const presetImports = [
    ...presets.map((preset) => ({
      source: preset,
      text: `import ${getOxlintConfigIdentifier(preset)} from "${preset}";`,
    })),
    ...(playwrightFiles
      ? [
          {
            source: playwrightJsPluginsPath,
            text: renderImport(playwrightJsPluginsPath, [SCOPE_PLAYWRIGHT]),
          },
        ]
      : []),
  ];

  const imports = [
    ...renderProviderImports(providerModule(bun), "oxlint"),
    ...presetImports
      .toSorted((left, right) =>
        compareImportSources(left.source, right.source)
      )
      .map(({ text }) => text),
  ].join("\n");

  const extendsEntries = [
    rootConfigIdentifier,
    ...presets.map(getOxlintConfigIdentifier),
    ...(playwrightFiles ? [playwrightIdentifier] : []),
  ];

  const playwrightStatement = playwrightFiles
    ? `${renderScopedPlaywright(playwrightIdentifier, playwrightFiles)}\n\n`
    : "";

  const singleLineExtends = `  extends: [${extendsEntries.join(", ")}],`;

  const extendsBlock =
    singleLineExtends.length <= generatedLineWidth
      ? singleLineExtends
      : `  extends: [\n${renderEntries(
          extendsEntries.map((text) => ({ comment: null, text })),
          [],
          "    "
        )}\n  ],`;

  return `${imports}

import ${rootConfigIdentifier} from "${rootConfigImport}";

${playwrightStatement}// Oxlint lints each file with its nearest config alone, so this extends the
// root config and repeats the properties that extends doesn't carry over.
export default defineConfig({
${inherit("env")}${extendsBlock}
${inherit("ignorePatterns")}${inherit("settings")}});
`;
};

// Removes the rc file update has just migrated, and says what it couldn't
// carry over.
const finishRcMigration = async (
  rc: OxlintRc,
  unmigrated: string[],
  configFile: string
): Promise<void> => {
  if (!rc) {
    return;
  }

  await removeProjectFile(`./${rc.file}`);
  log.info(
    `Moved the settings from ${rc.file} into ${configFile} and removed ${rc.file}.`
  );

  if (unmigrated.length > 0) {
    log.warn(
      `${rc.file} extended ${unmigrated.join(", ")}, which ${configFile} can't reference by path. Import those configs and add them to its \`extends\` yourself.`
    );
  }
};

// `defineConfig` under whatever name a file imports it: a retargeted
// workspace config is otherwise kept as written, so `defineConfig as dc` has
// to stay `dc`.
const isDefineConfig = (specifier: ImportSpecifierText): boolean =>
  specifier.imported === "defineConfig";

const NEEDS_ESCAPING_RE = /['\\]/u;

// A module name written in place of the one at `start` to `end`, in the
// quotes that one has. The string is replaced where the parser found it:
// searching the import for its text could land on the same words in a comment
// beside it, and misses a name written with an escape.
const renameSpecifier = (
  contents: string,
  { end, start }: Pick<TextEdit, "end" | "start">,
  name: string
): TextEdit => ({
  end,
  start,
  text:
    contents[start] === "'" && !NEEDS_ESCAPING_RE.test(name)
      ? `'${name}'`
      : JSON.stringify(name),
});

// What moves an import of the other provider's defineConfig, by name, under
// another name or as the module (`import * as ox`), to the provider init is
// setting up. Null for any other import.
const retargetDefineConfigImport = (
  contents: string,
  moduleImport: ModuleImport,
  bun: boolean
): TextEdit | null => {
  const { namedSpecifiers, namespaceLocal, source, typeOnly } = moduleImport;
  const defineConfig = namedSpecifiers.filter(isDefineConfig);

  if (
    typeOnly ||
    source !== providerModule(!bun) ||
    (namespaceLocal === null && defineConfig.length === 0)
  ) {
    return null;
  }

  // Everything the import names moves, so only the module's name changes,
  // and whatever else is in the declaration, a comment among its names say,
  // stays as written.
  if (defineConfig.length === namedSpecifiers.length) {
    return renameSpecifier(
      contents,
      { end: moduleImport.sourceEnd, start: moduleImport.sourceStart },
      providerModule(bun)
    );
  }

  // The other names it imports are Oxlint's own and stay there, so the
  // import is written again as two.
  return {
    end: moduleImport.declarationEnd,
    start: moduleImport.start,
    text: renderProviderImports(providerModule(bun), "oxlint", {
      defineConfig: defineConfig.map((specifier) => specifier.text),
      own: namedSpecifiers
        .filter((specifier) => !isDefineConfig(specifier))
        .map((specifier) => specifier.text),
    }).join("\n"),
  };
};

// A nested config that extends the root config names it by file, and init
// moves a root oxlint.config.ts in a "commonjs" package to .mts (see
// resolveEsmConfigPath). Whether a module name in the config at `configPath`
// is the name the root no longer has.
const namesRenamedRoot = (source: string, configPath: string): boolean =>
  source.startsWith(".") &&
  path.posix.join(path.posix.dirname(configPath), source) ===
    fileName(oxlintTsConfigPath) &&
  !exists(oxlintTsConfigPath) &&
  exists(oxlintMtsConfigPath);

// What update would do with the root config: the plan it would write, or why
// it would leave the config as it is. Nothing is written or logged here.
const planRootUpdate = async (opts?: OxlintOptions) => {
  const paths = resolveOxlintConfigPath();
  const configFile = fileName(paths.target);
  const existingFile = fileName(paths.existing ?? paths.target);

  if (paths.conflict) {
    return {
      refusal: `Both ${fileName(oxlintTsConfigPath)} and ${fileName(oxlintMtsConfigPath)} exist, and Oxlint won't load either, so they were left unchanged. Delete one and re-run \`ultracite init\`.`,
    };
  }

  const refusal = configMigrationRefusal(paths, oxlintRcFiles);

  if (refusal) {
    return { refusal };
  }

  const rc = await readOxlintRc();

  // Writing the TS config next to an .oxlintrc.json that can't be migrated
  // would leave Oxlint unable to load either.
  if (rc?.kind === "invalid") {
    return {
      refusal: `Could not parse ${rc.file}, so the Oxlint config was left unchanged. Oxlint won't run with both ${rc.file} and ${configFile}; fix its syntax and re-run \`ultracite init\` to migrate it.`,
    };
  }

  const contents = paths.existing
    ? await readFile(paths.existing, "utf-8")
    : null;

  const current = readCurrentConfig(contents);

  const plan =
    current.kind === "config"
      ? planUpdate(current, rc?.config ?? null, opts)
      : current;

  // A config update can't carry over as written (one that doesn't parse,
  // say, which Oxlint can't load either) is left for the user to fix
  // rather than discarded.
  if (plan.kind !== "plan") {
    return { refusal: describeRefusal(plan, existingFile) };
  }

  return {
    configFile,
    contents: contents ?? "",
    existingFile,
    paths,
    plan,
    rc,
    refusal: null,
  };
};

const workspaceConfigNames = [
  "oxlint.config.ts",
  "oxlint.config.mts",
  ...oxlintRcFiles,
] as const;

// Every Oxlint config module in a folder below the root. The folders left out
// are the ones the tsconfig scan leaves out.
const NESTED_CONFIG_PATTERNS = [
  "*/**/oxlint.config.ts",
  "*/**/oxlint.config.mts",
];

const NESTED_CONFIG_IGNORES = [
  "**/node_modules/**",
  "**/dist/**",
  "**/build/**",
  "**/.next/**",
];

/**
 * The Playwright tests in `dir`, from its playwright.config files, for the
 * config at `configName` to scope the Playwright JS-plugin preset to. Without
 * them it extends the preset's default export, whose glob is what Playwright
 * matches when a project has no config. A config that can't be read could
 * keep its tests anywhere, though, so that case is reported.
 */
const readPlaywrightTests = async (
  dir: string,
  configName: string
): Promise<PlaywrightTestFiles> => {
  const found = await findPlaywrightTestFiles(dir);

  if (found.kind === "unreadable") {
    warnUnreadPlaywrightConfig(
      dir,
      found.config,
      configName,
      `extend \`${SCOPE_PLAYWRIGHT}({ files: [...] })\` from "${playwrightJsPluginsPath}" in place of its default export.`
    );
  }

  return found;
};

/**
 * The files to scope the Playwright JS-plugin preset to in the config at
 * `configName`, or null to extend its default export.
 */
export const findOxlintPlaywrightFiles = async (
  dir: string,
  configName: string
): Promise<string[] | null> => {
  const found = await readPlaywrightTests(dir, configName);

  return found.kind === "found" ? found.files : null;
};

export const oxlint = {
  create: async (opts?: OxlintOptions) => {
    // resolvePresets adds core.
    const extendsList = (opts?.frameworks ?? []).map((framework) =>
      getOxlintConfigPath(validateFrameworkName(framework))
    );

    const { target } = resolveOxlintConfigPath();

    const extras = emptyExtras();
    const jsPlugins = opts?.jsPlugins ?? [];

    const playwrightFiles = jsPlugins.includes(playwrightPlugin)
      ? await findOxlintPlaywrightFiles(".", fileName(target))
      : null;

    return await writeProjectFile(
      target,
      generateConfigContent(
        bindPresets(extendsList, jsPlugins, extras),
        jsPlugins,
        extras,
        playwrightFiles,
        opts ?? {}
      )
    );
  },
  // Oxlint doesn't merge a nested config with the root one, so a workspace
  // config extends the root config and adds the workspace's presets.
  createWorkspace: async (
    { dir, frameworks }: WorkspaceFrameworks,
    { bun = false }: Pick<OxlintOptions, "bun"> = {}
  ): Promise<string> => {
    const root = resolveOxlintConfigPath();
    const rootConfigPath = root.existing ?? root.target;

    const rootContents = exists(rootConfigPath)
      ? await readFile(rootConfigPath, "utf-8")
      : "";

    const presets = frameworks.map((framework) =>
      getOxlintConfigPath(validateFrameworkName(framework))
    );

    // The root config loads react-doctor through a selection or the full
    // js-plugins preset; its framework rules live in add-on presets, wired up
    // here the way the root config wires them for its own frameworks.
    const rootPresets = readLoadedPresets(rootContents);

    const hasReactDoctor =
      rootPresets.jsPlugins.includes("oxlint-plugin-react-doctor") ||
      rootPresets.presets.includes(jsPluginsPath);

    if (hasReactDoctor) {
      for (const framework of reactDoctorFrameworkAddOns) {
        if (presets.includes(getOxlintConfigPath(framework))) {
          presets.push(getOxlintConfigPath(`${framework}/js-plugins`));
        }
      }
    }

    // Like a root config: .ts in an ES module package, .mts otherwise.
    const type = (readWorkspacePackageJson(dir) ?? readPackageJsonSync())?.type;
    const configPath = `${dir}/oxlint.config.${type === "module" ? "ts" : "mts"}`;

    // Oxlint matches the root's Playwright patterns from the folder of the
    // config that lints a file, which for this workspace's files is this
    // one, so a root that loads the Playwright preset has the workspace
    // scope it to its own tests. A workspace with no Playwright config has
    // none; one whose config can't be read takes the whole preset.
    const playwrightTests = findLoadedJsPlugins(rootContents).includes(
      playwrightPlugin
    )
      ? await readPlaywrightTests(dir, configPath)
      : null;

    if (playwrightTests?.kind === "unreadable") {
      presets.push(playwrightJsPluginsPath);
    }

    await writeProjectFile(
      `./${configPath}`,
      generateWorkspaceConfigContent(
        `${pathToRoot(dir)}/${fileName(rootConfigPath)}`,
        presets,
        readInheritedProperties(rootContents),
        bun,
        playwrightTests?.kind === "found" ? playwrightTests.files : null
      )
    );

    return configPath;
  },
  exists: () =>
    exists(oxlintTsConfigPath) ||
    exists(oxlintMtsConfigPath) ||
    findOxlintRcFile() !== null,
  /**
   * Whether update would leave the root config as it is, for one of the
   * reasons it warns about. Init asks before it sets anything else up, since
   * a root config it can't rewrite stays on the provider it has.
   */
  leavesRootConfig: async (opts?: OxlintOptions): Promise<boolean> => {
    const { refusal } = await planRootUpdate(opts);

    return refusal !== null;
  },
  /**
   * The Oxlint config modules in folders below the root, as project-relative
   * paths with forward slashes: a workspace's, and one in any other folder,
   * which the linter reads as a nested config just the same. Best-effort, like
   * the tsconfig scan: a project that can't be scanned gives none.
   */
  findNestedConfigs: async (): Promise<string[]> => {
    try {
      // A link to a folder isn't followed: it can lead out of the project,
      // to a config init has no business rewriting.
      const found = await fastGlob(NESTED_CONFIG_PATTERNS, {
        absolute: false,
        followSymbolicLinks: false,
        ignore: NESTED_CONFIG_IGNORES,
      });

      return found.toSorted();
    } catch {
      return [];
    }
  },
  findWorkspaceConfig: (dir: string): string | null =>
    findWorkspaceConfig(workspaceConfigNames, dir),
  /**
   * Bring an existing nested config's imports in line with the root config
   * init wrote, leaving the rest of the file as written. Its `defineConfig`
   * import follows the provider: Oxlint and Bun share config files, so a
   * nested config kept on a switch would otherwise still be detected as the
   * other one. Wherever it names the root config, in an import, a re-export
   * or an `import()`, the name follows a root that was renamed. Only those
   * are read, so the file can export its config any way it likes. Returns
   * whether the file changed.
   */
  retargetWorkspaceConfig: async (
    configPath: string,
    { bun = false }: Pick<OxlintOptions, "bun"> = {}
  ): Promise<boolean> => {
    const target = `./${configPath}`;

    if (
      oxlintRcFiles.some((file) => configPath.endsWith(file)) ||
      !exists(target)
    ) {
      return false;
    }

    const contents = await readFile(target, "utf-8");

    const edits = [
      ...(readModuleImports(contents) ?? []).flatMap(
        (moduleImport) =>
          retargetDefineConfigImport(contents, moduleImport, bun) ?? []
      ),
      ...(readModuleSpecifiers(contents) ?? [])
        .filter((specifier) => namesRenamedRoot(specifier.value, configPath))
        .map((specifier) =>
          renameSpecifier(
            contents,
            specifier,
            `${specifier.value.slice(0, -"ts".length)}mts`
          )
        ),
    ];

    if (edits.length === 0) {
      return false;
    }

    await writeProjectFile(target, applyTextEdits(contents, edits));

    return true;
  },
  // Resolves false when it left the config unchanged, having warned why.
  update: async (opts?: OxlintOptions): Promise<boolean> => {
    const planned = await planRootUpdate(opts);

    if (planned.refusal !== null) {
      log.warn(planned.refusal);

      return false;
    }

    const { configFile, contents, existingFile, paths, plan, rc } = planned;

    const { addTypeAware, bindings, existing, existingOptions, jsPlugins } =
      plan;

    if (plan.replaced) {
      log.warn(
        `${existingFile} doesn't export a config object init can update, so it was replaced with the Ultracite config. Its previous contents were not carried over; recover anything you need from version control.`
      );
    }

    // A Playwright preset the config already scopes stays as written; one
    // it extends whole is scoped now, if playwright.config can be read.
    const scopesPlaywright =
      bindings.presets.includes(playwrightJsPluginsPath) &&
      existing.extras.scopedPlaywright === null &&
      !existing.extras.reservedIdentifiers.has(SCOPE_PLAYWRIGHT);

    const playwrightFiles = scopesPlaywright
      ? await findOxlintPlaywrightFiles(".", configFile)
      : null;

    await writeProjectFile(
      paths.target,
      withLineEndingsOf(
        generateConfigContent(
          bindings,
          jsPlugins,
          existing.extras,
          playwrightFiles,
          { bun: opts?.bun, typeAware: addTypeAware }
        ),
        contents
      )
    );

    // Say so when what the config already extended moved, since that
    // changes which preset's setting wins for a rule.
    const resolvedPresets = bindings.presets;

    const previousOrder = [...new Set(existing.order)].filter((preset) =>
      resolvedPresets.includes(preset)
    );

    const newOrder = resolvedPresets.filter((preset) =>
      previousOrder.includes(preset)
    );

    if (newOrder.join(",") !== previousOrder.join(",")) {
      const identifiers = resolvedPresets.map(
        (preset) => bindings.names.get(preset) ?? preset
      );

      log.info(
        `Reordered the Ultracite presets in the \`extends\` of ${configFile} to [${identifiers.join(", ")}], the order they're built to override each other in. To change a rule a preset sets, set it under \`rules\` rather than moving the preset.`
      );
    }

    if (
      opts?.typeAware &&
      existingOptions &&
      !setsTypeAware(`({ ${existingOptions.text}\n})`)
    ) {
      log.warn(
        `${configFile} already sets \`options\`, so type-aware linting wasn't turned on. Add \`typeAware: true\` to its \`options\` to run the type-aware rules.`
      );
    }

    // A .ts config in a "commonjs" package can't load, so it moved to .mts.
    if (paths.existing && paths.existing !== paths.target) {
      await removeProjectFile(paths.existing);
      log.info(
        `Renamed ${fileName(paths.existing)} to ${configFile}: package.json sets "type": "commonjs", so Node can't load the ES module syntax of a .ts config.`
      );
    }

    await finishRcMigration(rc, plan.unmigrated, configFile);

    return true;
  },
};

/**
 * Adds `env` to a root config that extends core without it, for
 * `ultracite upgrade`. The rewrite is init's own update, so everything else
 * in the config is carried over the way init carries it. Anything update
 * would do more to than add a property (migrating .oxlintrc.json, renaming
 * the file, replacing a config it can't read) is left for `ultracite init`.
 * `bun` says the config is the Bun provider's, which keeps its
 * `defineConfig` import where it is.
 */
export const addMissingOxlintEnv = async (
  opts: Pick<OxlintOptions, "bun"> = {}
): Promise<string | null> => {
  const paths = resolveOxlintConfigPath();

  if (
    paths.conflict ||
    !paths.existing ||
    paths.existing !== paths.target ||
    findOxlintRcFile() !== null
  ) {
    return null;
  }

  // lacksCoreEnv reads the config the way update does, so a config update
  // would leave unchanged gets doctor's advice instead of update's warning.
  if (!lacksCoreEnv(await readFile(paths.existing, "utf-8"))) {
    return null;
  }

  return (await oxlint.update(opts)) ? fileName(paths.target) : null;
};
