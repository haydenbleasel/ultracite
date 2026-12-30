import { readFile, rm } from "node:fs/promises";
import path from "node:path";

import { log } from "@clack/prompts";
import fastGlob from "fast-glob";

import { ignorePatterns } from "../../config/shared/ignores.mjs";
import type { options } from "../data/options";
import { withLineEndingsOf } from "../line-endings";
import {
  findPlaywrightTestFiles,
  warnUnreadPlaywrightConfig,
} from "../playwright-test-files";
import { readPackageJsonSync } from "../schemas";
import type { PackageJson } from "../schemas";
import {
  canHoldEsmConfig,
  eslintConfigNames,
  findRootConfig,
  findWorkspaceConfig,
  legacyEslintConfigNames,
  validateFrameworkName,
  writeProjectFile,
} from "../utils";
import { pathToRoot, readWorkspacePackageJson } from "../workspace-frameworks";
import type { WorkspaceFrameworks } from "../workspace-frameworks";
import {
  parseConfigModule,
  PRINT_WIDTH,
  renderEntries,
  renderStringArray,
  restoreComments,
} from "./config-module";
import type {
  ConfigEntry,
  ConfigModule,
  ModuleImport,
  RenderedEntry,
} from "./config-module";

const defaultConfigPath = "./eslint.config.mjs";

const ULTRACITE_PRESET_RE =
  /^ultracite\/eslint\/(?<preset>[a-z0-9-]+(?:\/[a-z0-9-]+)?)$/u;

const PRESET_WORD_BREAK_RE = /[-/](?<letter>[a-z0-9])/gu;

const TYPE_AWARE_PRESET = "type-aware";
const TYPE_AWARE_ADD_ON_SUFFIX = `/${TYPE_AWARE_PRESET}`;

// Presets whose plugins have rules that read type information. Those
// rules live in an add-on preset (ultracite/eslint/<preset>/type-aware)
// that goes with the type-aware preset.
const presetsWithTypeAwareAddOn = new Set([
  "angular",
  "jest",
  "nestjs",
  "qwik",
  "sonarjs",
  "tanstack",
  "vitest",
]);

const isTypeAwarePreset = (preset: string): boolean =>
  preset === TYPE_AWARE_PRESET || preset.endsWith(TYPE_AWARE_ADD_ON_SUFFIX);

// The name a preset is imported as: `type-aware` becomes `typeAware` and
// `jest/type-aware` becomes `jestTypeAware`.
const presetIdentifier = (preset: string): string =>
  preset.replaceAll(PRESET_WORD_BREAK_RE, (_match, letter: string) =>
    letter.toUpperCase()
  );

// The framework presets in order, each followed by its type-aware add-on
// when the config is type-aware.
const withTypeAwareAddOns = (
  frameworks: string[],
  typeAware: boolean
): string[] =>
  frameworks.flatMap((framework) =>
    typeAware && presetsWithTypeAwareAddOn.has(framework)
      ? [framework, `${framework}${TYPE_AWARE_ADD_ON_SUFFIX}`]
      : [framework]
  );

// The preset's specifier in either quote style, since a project's formatter
// may have rewritten the config with single quotes.
const TYPE_AWARE_IMPORT_RE = new RegExp(
  `["']ultracite/eslint/${TYPE_AWARE_PRESET}["']`,
  "u"
);

// Whether the root config already uses the type-aware preset, which a
// workspace config's framework add-ons then go with.
const configIsTypeAware = async (configPath: string): Promise<boolean> => {
  try {
    const content = await readFile(configPath, "utf-8");

    return TYPE_AWARE_IMPORT_RE.test(content);
  } catch {
    return false;
  }
};

const PLAYWRIGHT_PRESET = "playwright";

const PLAYWRIGHT_SOURCE = `ultracite/eslint/${PLAYWRIGHT_PRESET}`;

// The Playwright preset's export that applies it to given files only.
const SCOPE_PLAYWRIGHT = "scopePlaywright";

const presetImport = (preset: string, playwrightFiles: string[] | null) =>
  preset === PLAYWRIGHT_PRESET && playwrightFiles
    ? `import { ${SCOPE_PLAYWRIGHT} } from "${PLAYWRIGHT_SOURCE}";`
    : `import ${presetIdentifier(preset)} from "ultracite/eslint/${preset}";`;

// The Playwright preset scoped to the project's own test files, written the
// way Prettier and Oxfmt print it inside the exported array. The patterns
// start from the config's folder, so they still match when a workspace config
// spreads this one.
const scopedPlaywrightEntry = (files: string[]): string =>
  `...${SCOPE_PLAYWRIGHT}({\n    basePath: import.meta.dirname,\n    ${renderStringArray("files", files, "    ")},\n  })`;

const presetEntry = (preset: string, playwrightFiles: string[] | null) =>
  preset === PLAYWRIGHT_PRESET && playwrightFiles
    ? scopedPlaywrightEntry(playwrightFiles)
    : `...${presetIdentifier(preset)}`;

// The files to scope the Playwright preset to, from the project's
// playwright.config files, or null to keep the preset's own glob. That glob is
// what Playwright matches when a project has no config, but a config that
// can't be read could keep its tests anywhere, so that case is reported.
const findPlaywrightFiles = async (
  dir: string,
  configName: string
): Promise<string[] | null> => {
  const found = await findPlaywrightTestFiles(dir, { extglob: true });

  if (found.kind === "unreadable") {
    warnUnreadPlaywrightConfig(
      dir,
      found.config,
      configName,
      `replace \`...playwright\` with \`...scopePlaywright({ basePath: import.meta.dirname, files: [...] })\`, imported from "${PLAYWRIGHT_SOURCE}".`
    );
  }

  return found.kind === "found" ? found.files : null;
};

const getEslintConfigPath = (): string | null =>
  findRootConfig(eslintConfigNames);

const allConfigNames = [...eslintConfigNames, ...legacyEslintConfigNames];

// Every file in the project that can hold an ESLint config. ESLint 8 also reads
// one from package.json.
const PROJECT_CONFIG_PATTERNS = ["package.json", ...allConfigNames].map(
  (name) => `**/${name}`
);

// The files Ultracite never lints, and the other checkouts of the project that
// Claude Code keeps inside it.
const PROJECT_CONFIG_IGNORES = [...ignorePatterns, "**/.claude/worktrees"];

interface EslintOptions {
  frameworks?: (typeof options.frameworks)[number][];
  /**
   * Adds the type-aware preset. It is never removed, so re-running init
   * without --type-aware keeps a project's type-aware setup.
   */
  typeAware?: boolean;
}

// Everything in an existing Ultracite config besides the presets: carried
// over into the regenerated file as written.
interface EslintExtras {
  callee: string | null;
  callSuffix: string;
  container: "arguments" | "array";
  danglingComments: string[];
  entries: RenderedEntry[];
  exportLeading: string;
  imports: string[];
  // The comments on the entries that spread a preset.
  presetComments: Map<string, Pick<ConfigEntry, "comment" | "leading">>;
  // The presets the export lists, in the order it lists them.
  presets: string[];
  // Imports of presets the config only uses inside an entry of its own.
  scopedImports: { local: string; text: string }[];
  // Whether an entry applies the Playwright preset through scopePlaywright(),
  // which is carried over as written in place of the whole preset.
  scopesPlaywright: boolean;
  // That entry and its import, when it's the only one: they hold the preset's
  // place in the list. `presets` then has the Playwright preset too.
  scopedPlaywright: { entry: string; importText: string } | null;
  statements: string[];
  valueSuffix: string;
}

// Prettier puts a list of spreads on one line when it fits, so `ultracite
// check` passes on the file init wrote. Null when the list holds anything else
// or needs more lines.
const inlineSpreads = (
  spreads: string[],
  extras?: EslintExtras
): string | null => {
  if (
    extras?.entries.length ||
    extras?.danglingComments.length ||
    extras?.presetComments.size ||
    extras?.scopedPlaywright
  ) {
    return null;
  }

  const callee = extras?.callee;

  const list = `[${spreads.join(", ")}]${extras?.valueSuffix ?? ""}`;

  const line = `export default ${callee ? `${callee}(${list})${extras.callSuffix}` : list};`;

  return line.includes("\n") || line.length > PRINT_WIDTH ? null : list;
};

interface RenderedPreset {
  entry: RenderedEntry;
  identifier: string;
  importText: string;
}

// One preset as the config imports and lists it, keeping what an existing
// config wrote for it.
const renderPreset = (
  preset: string,
  playwrightFiles: string[] | null,
  extras?: EslintExtras
): RenderedPreset => {
  const scoped =
    preset === PLAYWRIGHT_PRESET ? (extras?.scopedPlaywright ?? null) : null;

  const comments = extras?.presetComments.get(preset);
  const text = scoped?.entry ?? presetEntry(preset, playwrightFiles);

  return {
    entry: {
      comment: comments?.comment ?? null,
      text: `${comments?.leading ?? ""}${text}`,
    },
    identifier:
      scoped || (preset === PLAYWRIGHT_PRESET && playwrightFiles)
        ? SCOPE_PLAYWRIGHT
        : presetIdentifier(preset),
    importText: scoped?.importText ?? presetImport(preset, playwrightFiles),
  };
};

// What the config exports: the list, on one line when it fits, or the call
// the existing config passed it to.
const renderExport = (
  inline: string | null,
  entries: string,
  extras?: EslintExtras
): string => {
  if (extras?.container === "arguments") {
    return `${extras.callee ?? ""}(\n${entries}\n)${extras.callSuffix}`;
  }

  const list = inline ?? `[\n${entries}\n]${extras?.valueSuffix ?? ""}`;

  return extras?.callee
    ? `${extras.callee}(${list})${extras.callSuffix}`
    : list;
};

const generateEslintConfig = (
  frameworks: string[],
  typeAware: boolean,
  playwrightFiles: string[] | null,
  extras?: EslintExtras
): string => {
  // The type-aware preset goes straight after core, which it extends, so
  // framework presets that switch its rules off for component scripts win.
  const presets = [
    "core",
    ...(typeAware ? [TYPE_AWARE_PRESET] : []),
    ...withTypeAwareAddOns(frameworks.map(validateFrameworkName), typeAware),
  ];

  const rendered = presets.map((preset) =>
    renderPreset(preset, playwrightFiles, extras)
  );

  const identifiers = new Set(rendered.map(({ identifier }) => identifier));

  const imports = [
    ...rendered.map(({ importText }) => importText),
    // A scoped preset that is now listed too is imported once, above.
    ...(extras?.scopedImports ?? [])
      .filter(({ local }) => !identifiers.has(local))
      .map(({ text }) => text),
    ...(extras?.imports ?? []),
  ].join("\n");

  const statements = extras?.statements.join("\n\n") ?? "";

  const entries = renderEntries(
    [...rendered.map(({ entry }) => entry), ...(extras?.entries ?? [])],
    extras?.danglingComments
  );

  const config = renderExport(
    inlineSpreads(
      presets.map((preset) => presetEntry(preset, playwrightFiles)),
      extras
    ),
    entries,
    extras
  );

  return `${imports}
${statements ? `\n${statements}\n` : ""}
${extras?.exportLeading ?? ""}export default ${config};
`;
};

// How an existing config relates to Ultracite's presets: `carried` when its
// export lists them (the presets and everything else are split apart),
// `unreadable` when it imports them but not in a shape init can regenerate,
// and `foreign` when it doesn't use them at all.
type ExistingConfig =
  | { extras: EslintExtras; kind: "carried" }
  | { kind: "foreign" }
  | { kind: "unreadable" };

// The one entry that scopes the Playwright preset, through an import of
// nothing else: it holds that preset's place in the list. Null for anything
// more, which is carried over as the project's own entries.
const findPlacedPlaywright = (
  config: ConfigModule,
  scopePlaywrightLocals: ReadonlySet<string>
): { entry: ConfigEntry; importText: string } | null => {
  const [entry, ...others] = config.entries.filter(({ names }) =>
    names.some((name) => scopePlaywrightLocals.has(name))
  );

  const scopedImport = config.imports.find(
    ({ defaultLocal, namedSpecifiers, source }) =>
      source === PLAYWRIGHT_SOURCE &&
      defaultLocal === null &&
      namedSpecifiers.length === 1
  );

  return entry?.spreadCallee &&
    scopePlaywrightLocals.has(entry.spreadCallee) &&
    others.length === 0 &&
    scopedImport
    ? { entry, importText: scopedImport.text }
    : null;
};

const readPresetComments = (
  entries: ConfigEntry[],
  presetOf: (entry: ConfigEntry) => string | undefined
): EslintExtras["presetComments"] =>
  new Map(
    entries.flatMap((entry) => {
      const preset = presetOf(entry);
      const { comment, leading } = entry;

      return preset && (comment || leading.trim())
        ? [[preset, { comment, leading }] as const]
        : [];
    })
  );

const readUltraciteConfig = (config: ConfigModule): ExistingConfig => {
  const presetLocals = new Map<string, string>();
  const otherImports: string[] = [];
  const presetImports = new Map<string, ModuleImport>();

  for (const moduleImport of config.imports) {
    const preset = ULTRACITE_PRESET_RE.exec(moduleImport.source)?.groups
      ?.preset;

    // The import is regenerated from the preset alone, which would drop the
    // other names it brings in (`import playwright, { scopePlaywright }`).
    if (
      preset &&
      moduleImport.defaultLocal &&
      moduleImport.namedSpecifiers.length > 0
    ) {
      return { kind: "unreadable" };
    }

    if (preset && moduleImport.defaultLocal && !moduleImport.typeOnly) {
      presetLocals.set(moduleImport.defaultLocal, preset);
      presetImports.set(moduleImport.defaultLocal, moduleImport);
    } else {
      otherImports.push(moduleImport.text);
    }
  }

  const scopePlaywrightLocals = new Set(
    config.imports.flatMap((moduleImport) =>
      moduleImport.source === PLAYWRIGHT_SOURCE
        ? moduleImport.namedSpecifiers
            .filter(({ imported }) => imported === SCOPE_PLAYWRIGHT)
            .map(({ local }) => local)
        : []
    )
  );

  const scopesPlaywright = config.entries.some((entry) =>
    entry.names.some((name) => scopePlaywrightLocals.has(name))
  );

  if (presetLocals.size === 0 && !scopesPlaywright) {
    return { kind: "foreign" };
  }

  if (config.container === "object") {
    return { kind: "unreadable" };
  }

  // A preset is part of the config when the export lists it, spread
  // (`...core`) or, as defineConfig() also takes it, bare (`core`). One the
  // config only uses inside an entry (`{ files, extends: [vitest] }`) is
  // scoped by the user and stays that way: its import is carried over and
  // it isn't added to the whole project.
  const ownPresetOf = (entry: ConfigEntry) =>
    presetLocals.get(entry.spreadOf ?? entry.identifier ?? "");

  const placed = [...presetLocals.values()].includes(PLAYWRIGHT_PRESET)
    ? null
    : findPlacedPlaywright(config, scopePlaywrightLocals);

  const presetOf = (entry: ConfigEntry) =>
    entry === placed?.entry ? PLAYWRIGHT_PRESET : ownPresetOf(entry);

  const presets = [
    ...new Set(config.entries.flatMap((entry) => presetOf(entry) ?? [])),
  ];

  if (presets.length === 0) {
    return { kind: "unreadable" };
  }

  const listed = new Set(presets);

  const scopedImports = [...presetImports].flatMap(([local, moduleImport]) =>
    listed.has(presetLocals.get(local) ?? "")
      ? []
      : [{ local, text: moduleImport.text }]
  );

  return {
    extras: {
      callee: config.callee,
      callSuffix: config.callSuffix,
      container: config.container,
      danglingComments: config.danglingComments,
      entries: config.entries.flatMap((entry) =>
        presetOf(entry) === undefined
          ? [{ comment: entry.comment, text: entry.text }]
          : []
      ),
      exportLeading: config.exportLeading,
      imports: otherImports.filter((text) => text !== placed?.importText),
      presetComments: readPresetComments(config.entries, presetOf),
      presets,
      scopedImports,
      scopedPlaywright: placed && {
        entry: placed.entry.text.slice(placed.entry.leading.length),
        importText: placed.importText,
      },
      scopesPlaywright,
      statements: config.statements.map((statement) => statement.text),
      valueSuffix: config.valueSuffix,
    },
    kind: "carried",
  };
};

const USES_ULTRACITE_PRESET_RE = /["']ultracite\/eslint\//u;

// Where update writes the config. ESLint loads a TypeScript config whatever
// the package's module type, so one stays where it is; moving it to .mjs
// would leave its type syntax in a JavaScript file. A CommonJS file can't
// hold the generated ES module, so it gets the default .mjs file (or .mts,
// from .cts), and the stale file is removed so ESLint doesn't resolve it
// over the new one.
const resolveTargetPath = (existingPath: string, carried: boolean): string => {
  if (existingPath.endsWith(".ts")) {
    return existingPath;
  }

  if (existingPath.endsWith(".cts")) {
    return "./eslint.config.mts";
  }

  // With no "type" in package.json, Node loads a .js file by its syntax, so
  // a config that is an ES module already works, and a nested config may
  // import it by name.
  const loadsAsEsm =
    carried &&
    existingPath.endsWith(".js") &&
    readPackageJsonSync()?.type === undefined;

  return loadsAsEsm || canHoldEsmConfig(existingPath)
    ? existingPath
    : defaultConfigPath;
};

const warnReplaced = (fileName: string): void => {
  log.warn(
    `Replaced ${fileName} with the Ultracite ESLint config. It didn't use Ultracite's presets, so its previous contents were not carried over; recover anything you need from version control.`
  );
};

// The identifier a workspace config imports the root config as.
const rootConfigIdentifier = "root";

// A workspace with its own package.json imports the presets and the root
// config from the root package, which core's import-x rules flag: the presets
// as a dependency the workspace doesn't declare, the root config as a
// relative import into another package. Only the rules that would fire are
// disabled, so the directive is never reported as unused.
const getWorkspaceDirective = (
  workspacePackage: PackageJson | undefined
): string => {
  if (!workspacePackage) {
    return "";
  }

  const declaresUltracite = [
    workspacePackage.dependencies,
    workspacePackage.devDependencies,
    workspacePackage.peerDependencies,
  ].some((dependencies) => dependencies?.ultracite !== undefined);

  const rules = [
    ...(declaresUltracite ? [] : ["import-x/no-extraneous-dependencies"]),
    "import-x/no-relative-packages",
  ];

  return `/* eslint-disable ${rules.join(", ")} -- imports the presets and config of the root package */\n`;
};

const generateWorkspaceConfig = (
  rootConfigImport: string,
  frameworks: string[],
  typeAware: boolean,
  playwrightFiles: string[] | null,
  workspacePackage: PackageJson | undefined
): string => {
  const presets = withTypeAwareAddOns(
    frameworks.map(validateFrameworkName),
    typeAware
  );

  const imports = presets
    .map((preset) => presetImport(preset, playwrightFiles))
    .join("\n");

  const spreads = [
    `...${rootConfigIdentifier}`,
    ...presets.map((preset) => presetEntry(preset, playwrightFiles)),
  ];

  const entries = renderEntries(
    spreads.map((text) => ({ comment: null, text }))
  );

  return `${getWorkspaceDirective(workspacePackage)}${imports}

import ${rootConfigIdentifier} from "${rootConfigImport}";

// ESLint lints each file with its nearest config alone, so this spreads the root config before the workspace's presets.
export default ${inlineSpreads(spreads) ?? `[\n${entries}\n]`};
`;
};

export const eslint = {
  create: async (opts?: EslintOptions) => {
    const frameworks = opts?.frameworks ?? [];

    const playwrightFiles = frameworks.includes(PLAYWRIGHT_PRESET)
      ? await findPlaywrightFiles(".", defaultConfigPath.slice(2))
      : null;

    const config = generateEslintConfig(
      frameworks,
      opts?.typeAware ?? false,
      playwrightFiles
    );

    await writeProjectFile(defaultConfigPath, config);
  },
  // ESLint uses the config nearest each file instead of merging it with the
  // root one, so a workspace config spreads the root config and adds the
  // workspace's presets.
  createWorkspace: async ({
    dir,
    frameworks,
  }: WorkspaceFrameworks): Promise<string> => {
    const rootConfigPath = getEslintConfigPath() ?? defaultConfigPath;
    const configPath = `${dir}/eslint.config.mjs`;

    const playwrightFiles = frameworks.includes(PLAYWRIGHT_PRESET)
      ? await findPlaywrightFiles(dir, configPath)
      : null;

    await writeProjectFile(
      `./${configPath}`,
      generateWorkspaceConfig(
        `${pathToRoot(dir)}/${rootConfigPath.slice(2)}`,
        frameworks,
        await configIsTypeAware(rootConfigPath),
        playwrightFiles,
        readWorkspacePackageJson(dir)
      )
    );

    return configPath;
  },
  exists: () => getEslintConfigPath() !== null,
  findWorkspaceConfig: (dir: string): string | null =>
    findWorkspaceConfig(eslintConfigNames, dir),
  /**
   * Whether any folder of the project has an ESLint config, in a file or under
   * package.json's `eslintConfig` key: a workspace can still run ESLint when
   * the root has moved to another linter. A project that can't be scanned
   * counts as having one, so what its editor runs is left alone.
   */
  hasConfigInProject: async (): Promise<boolean> => {
    if (findRootConfig(allConfigNames) !== null) {
      return true;
    }

    try {
      const files = await fastGlob(PROJECT_CONFIG_PATTERNS, {
        absolute: false,
        // A folder that starts with a dot, such as .storybook, can have one.
        dot: true,
        followSymbolicLinks: false,
        ignore: PROJECT_CONFIG_IGNORES,
      });

      return files.some(
        (file) =>
          path.basename(file) !== "package.json" ||
          readPackageJsonSync(file)?.eslintConfig !== undefined
      );
    } catch {
      return true;
    }
  },
  /** Resolves to whether it wrote the config; warns when it left it alone. */
  update: async (opts?: EslintOptions): Promise<boolean> => {
    const existingPath = getEslintConfigPath() ?? defaultConfigPath;
    const fileName = existingPath.slice(2);
    const source = await readFile(existingPath, "utf-8");
    const parsed = parseConfigModule(source);

    // A config that doesn't parse can't be carried over, and ESLint can't
    // load it either; leave it for the user to fix rather than discard it.
    if (parsed.kind === "unparseable") {
      log.warn(
        `Could not parse ${fileName}, so it was left unchanged. Fix its syntax and re-run \`ultracite init\`.`
      );

      return false;
    }

    const existing: ExistingConfig =
      parsed.kind === "module"
        ? readUltraciteConfig(parsed.module)
        : {
            kind: USES_ULTRACITE_PRESET_RE.test(source)
              ? "unreadable"
              : "foreign",
          };

    // A config built on the presets in a shape init can't regenerate (a
    // config held in a const, CommonJS `require`, a preset inside `extends`)
    // is the user's own work; replacing it would discard it.
    if (existing.kind === "unreadable") {
      log.warn(
        `${fileName} uses Ultracite's presets in a form init can't update, so it was left unchanged. Add any new presets to it yourself, or export an array that spreads them (\`export default [...core, ...react]\`) and re-run \`ultracite init\`.`
      );

      return false;
    }

    const extras = existing.kind === "carried" ? existing.extras : undefined;

    if (!extras) {
      warnReplaced(fileName);
    }

    // Keep the presets the config already had, in its order; init adds the
    // selected ones. The type-aware presets are regenerated from whether any
    // was there.
    const existingPresets = extras?.presets ?? [];

    // A config that already scopes the Playwright preset keeps that entry as
    // written, since its files may be the user's own.
    const frameworks = [
      ...new Set([...existingPresets, ...(opts?.frameworks ?? [])]),
    ].filter(
      (preset) =>
        preset !== "core" &&
        !isTypeAwarePreset(preset) &&
        !(
          extras?.scopesPlaywright &&
          !extras.scopedPlaywright &&
          preset === PLAYWRIGHT_PRESET
        )
    );

    const typeAware =
      opts?.typeAware === true || existingPresets.some(isTypeAwarePreset);

    const targetPath = resolveTargetPath(existingPath, extras !== undefined);

    const playwrightFiles =
      frameworks.includes(PLAYWRIGHT_PRESET) && !extras?.scopedPlaywright
        ? await findPlaywrightFiles(".", targetPath.slice(2))
        : null;

    const config = generateEslintConfig(
      frameworks,
      typeAware,
      playwrightFiles,
      extras
    );

    await writeProjectFile(
      targetPath,
      withLineEndingsOf(
        parsed.kind === "module" && extras
          ? restoreComments(parsed.module, config)
          : config,
        source
      )
    );

    if (existingPath !== targetPath) {
      await rm(existingPath, { force: true });
    }

    return true;
  },
};
