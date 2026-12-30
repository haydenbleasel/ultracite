import { readFileSync } from "node:fs";
import { isBuiltin } from "node:module";
import path from "node:path";
import process from "node:process";

import { satisfies } from "semver";

import {
  findInstalledPackage,
  findPackageDependency,
  UltraciteSetupError,
} from "../config-resolution";
import type { InstalledPackage } from "../config-resolution";
import { toolchainPeerRanges } from "../dependencies";
import {
  assertWritableProjectPath,
  findStandaloneLinterConfig,
  VITE_CONFIG,
  writeProjectFile,
} from "../utils";
import {
  applyTextEdits,
  arrayEntries,
  arrayExpression,
  identifierName,
  objectEntries,
  objectExpression,
  renderEntries,
  renderImport,
} from "./config-module";
import type {
  ConfigEntry,
  ConfigModule,
  ConfigObject,
  ModuleImport,
  TextEdit,
} from "./config-module";
import { getOxfmtFrameworkEntries } from "./oxfmt";
import {
  compact,
  compareImportSources,
  hoistedPresets,
  isHoistedPluginList,
  importsPresetHelper,
  jsPluginsPath,
  oxlintSelectionStatements,
  renderEmbeddedOxlint,
} from "./oxlint";
import {
  declaresVitePlus,
  OXFMT_PRESET,
  presetAliases,
  readViteConfig,
  VITE_PLUS,
  viteConfigFile,
  vitePlusPresetUsage,
  vitePlusWorkspaceRoot,
} from "./vite-plus-config";

type OxlintOptions = Parameters<typeof renderEmbeddedOxlint>[2];

type OxfmtOptions = Parameters<typeof getOxfmtFrameworkEntries>[0];

type RenderedLint = NonNullable<ReturnType<typeof renderEmbeddedOxlint>>;

const replace = (
  node: { start?: number | null; end?: number | null },
  text: string
): TextEdit => ({
  end: node.end ?? 0,
  start: node.start ?? 0,
  text,
});

const insert = (start: number, text: string): TextEdit => ({
  end: start,
  start,
  text,
});

const leadingSpace = (text: string): string => /^[\t ]*/u.exec(text)?.[0] ?? "";

interface Span {
  end?: number | null;
  start?: number | null;
}

// Writes entries ahead of what an object or array literal already holds, the
// way it is written: on its one line, or one per line at the indentation of
// its first entry. `pad` is the space inside the brackets of a one-line
// literal, which an object has and an array doesn't.
const prependEntries = (
  source: string,
  container: Span,
  firstEntry: Span | undefined,
  properties: string[],
  pad: string
): TextEdit[] => {
  if (properties.length === 0) {
    return [];
  }

  const start = (container.start ?? 0) + 1;
  const existing = source.slice(start, (container.end ?? start) - 1);
  const space = leadingSpace(existing).length;
  const content = existing.slice(space);

  if (
    !existing.includes("\n") &&
    properties.every((property) => !property.includes("\n"))
  ) {
    return [
      {
        start,
        end: start + space,
        text: `${pad}${properties.join(", ")}${content ? ", " : pad}`,
      },
    ];
  }

  const outerIndent = leadingSpace(
    source.slice(source.lastIndexOf("\n", start) + 1)
  );

  const first = firstEntry?.start ?? start;
  const lineStart = source.lastIndexOf("\n", first) + 1;

  const indent =
    lineStart > start
      ? leadingSpace(source.slice(lineStart))
      : outerIndent + (outerIndent.includes("\t") ? "\t" : "  ");

  const nextIndent = content ? indent : outerIndent;
  const suffix = /^\r?\n/u.test(content) ? "" : `\n${nextIndent}`;

  return [
    {
      start,
      end: start + space,
      text: `\n${indent}${properties.join(`,\n${indent}`)},${suffix}`,
    },
  ];
};

const prepend = (
  source: string,
  object: ConfigObject,
  properties: string[]
): TextEdit[] =>
  prependEntries(source, object, object.properties[0], properties, " ");

type LiteralKind = "array" | "object";

// Puts a spread of Ultracite's value ahead of the list or object the project
// already wrote for the same key, so the project's entries are added to
// Ultracite's and still win, as init does when it migrates an .oxlintrc.json
// or .oxfmtrc.json. Without it the project's `ignorePatterns` would replace
// the preset's, `**/node_modules` included (issue #737).
const spreadAhead = (
  source: string,
  entry: ConfigEntry | undefined,
  generated: string,
  kind: LiteralKind
): TextEdit[] => {
  const spread = `...${generated}`;
  const code = compact(entry?.valueText ?? null);

  if (!entry?.value || code === generated || code.includes(spread)) {
    return [];
  }

  const array = arrayExpression(entry.value);

  if (array) {
    return prependEntries(
      source,
      array,
      array.elements[0] ?? undefined,
      [spread],
      ""
    );
  }

  const object = objectExpression(entry.value);

  if (object) {
    return prepend(source, object, [spread]);
  }

  const rest = `...(${entry.valueText})`;

  return [
    replace(
      entry.value,
      kind === "array" ? `[${spread}, ${rest}]` : `{ ${spread}, ${rest} }`
    ),
  ];
};

const staticKeys = (entries: ConfigEntry[]) => {
  const keys = entries.map(({ key }) => key);

  return !keys.includes(null) && new Set(keys).size === keys.length;
};

const readObject = (source: string, object: ConfigObject | null) =>
  object
    ? objectEntries(source, object)
    : { danglingComments: [], entries: [] };

const objectText = (properties: string[]): string =>
  `{\n${renderEntries(
    properties.map((text) => ({ comment: null, text })),
    [],
    "    "
  )}\n  }`;

const removeEntry = (source: string, entry: ConfigEntry): TextEdit => {
  const comma = /^[\t ]*,/u.exec(source.slice(entry.end));
  const end = entry.end + (comma?.[0].length ?? 0);
  const start = entry.start - entry.leading.length;
  const lineStart = source.lastIndexOf("\n", start - 1) + 1;

  const lineEnd = /^[\t ]*(?:\/\/[^\r\n]*)?(?:\r?\n|$)/u.exec(
    source.slice(end)
  );

  if (lineEnd && source.slice(lineStart, start).trim() === "") {
    return { start: lineStart, end: end + lineEnd[0].length, text: "" };
  }

  return { start, end, text: "" };
};

const managedPluginList = (
  entry: ConfigEntry,
  module: ConfigModule
): boolean => {
  const managedNames = new Set([
    ...oxlintSelectionStatements(module).flatMap(
      ({ declaredNames }) => declaredNames
    ),
    ...module.statements.flatMap(({ declaredNames, initCallee }) =>
      initCallee === "scopePlaywright" ? declaredNames : []
    ),
    ...module.imports.flatMap(({ source, defaultLocal, typeOnly }) =>
      !typeOnly && defaultLocal && hoistedPresets.includes(source)
        ? [defaultLocal]
        : []
    ),
  ]);

  return isHoistedPluginList(entry.valueText, managedNames);
};

// Whether the config calls the preset's `selectJsPlugins` itself, other than
// in a selection init wrote.
const hasOwnSelection = (module: ConfigModule): boolean => {
  const generated = new Set(oxlintSelectionStatements(module));

  return (
    importsPresetHelper(module, jsPluginsPath, "selectJsPlugins") &&
    [
      ...module.entries,
      ...module.statements.filter((statement) => !generated.has(statement)),
    ].some(({ names }) => names.includes("selectJsPlugins"))
  );
};

const settingsEdits = (
  source: string,
  settings: ConfigEntry | undefined,
  module: ConfigModule,
  addSettings: boolean
): TextEdit[] => {
  if (
    !settings?.value ||
    (settings.valueText === "jsPluginSettings" && addSettings)
  ) {
    return [];
  }

  const object = objectExpression(settings.value);
  const helper = importsPresetHelper(module, jsPluginsPath, "jsPluginSettings");

  const spread =
    object &&
    objectEntries(source, object).entries.find(
      ({ spreadOf }) => helper && spreadOf === "jsPluginSettings"
    );

  if (addSettings) {
    if (spread) {
      return [];
    }

    return object
      ? prepend(source, object, ["...jsPluginSettings"])
      : [
          replace(
            settings.value,
            `{ ...jsPluginSettings, ...(${settings.valueText}) }`
          ),
        ];
  }

  // Whether a selection of the project's own needs them isn't known.
  if (hasOwnSelection(module)) {
    return [];
  }

  if (helper && settings.valueText === "jsPluginSettings") {
    return [removeEntry(source, settings)];
  }

  return spread ? [removeEntry(source, spread)] : [];
};

// Oxlint doesn't carry `env` or `ignorePatterns` through `extends`, so the
// block's own are the only ones that apply. On the first merge the project
// wrote them without Ultracite in mind, and core's go in ahead of them. Once
// the presets are applied, what is there is the project's choice and stays
// as written, as it does in an oxlint.config.ts.
const coreValueEdits = (
  source: string,
  byKey: ReadonlyMap<string | null, ConfigEntry>,
  defaults: RenderedLint["defaults"],
  applied: boolean
): TextEdit[] =>
  applied
    ? []
    : [
        ...spreadAhead(source, byKey.get("env"), defaults.env, "object"),
        ...spreadAhead(
          source,
          byKey.get("ignorePatterns"),
          defaults.ignorePatterns,
          "array"
        ),
      ];

const lintEdits = (
  source: string,
  object: ConfigObject,
  entries: ConfigEntry[],
  { defaults, extendsEntries }: RenderedLint,
  module: ConfigModule,
  { applied, typeAware }: { applied: boolean; typeAware?: boolean }
): TextEdit[] => {
  const byKey = new Map(entries.map((entry) => [entry.key, entry]));

  const missing = Object.entries(defaults).flatMap(([key, value]) =>
    value === null || byKey.has(key) ? [] : [`${key}: ${value}`]
  );

  const edits = [
    ...prepend(source, object, missing),
    ...coreValueEdits(source, byKey, defaults, applied),
  ];

  const extendsNode = byKey.get("extends")?.value;
  const previous = arrayEntries(source, extendsNode ?? null);

  const sameOrder =
    previous?.length === extendsEntries.length &&
    previous.every(
      (entry, index) => entry.text.trim() === extendsEntries[index]?.text.trim()
    );

  if (extendsNode && !sameOrder) {
    edits.push(replace(extendsNode, defaults.extends));
  }

  const jsPlugins = byKey.get("jsPlugins");

  if (jsPlugins && managedPluginList(jsPlugins, module)) {
    edits.push(removeEntry(source, jsPlugins));
  }

  edits.push(
    ...settingsEdits(
      source,
      byKey.get("settings"),
      module,
      defaults.settings !== null
    )
  );

  const optionsEntry = byKey.get("options");

  if (typeAware && optionsEntry) {
    const options = objectExpression(optionsEntry.value);

    const error =
      "Cannot enable type-aware linting in vite.config.ts: lint.options must be an object literal with static keys. Set lint.options.typeAware to true manually.";

    if (!options) {
      throw new UltraciteSetupError(error);
    }

    const { entries: optionsEntries } = objectEntries(source, options);
    const existing = optionsEntries.findLast(({ key }) => key === "typeAware");

    if (existing?.valueText === "true" && optionsEntries.at(-1) === existing) {
      return edits;
    }

    if (!staticKeys(optionsEntries)) {
      throw new UltraciteSetupError(error);
    }

    if (existing?.value && existing.valueText !== "true") {
      edits.push(replace(existing.value, "true"));
    } else if (!existing) {
      edits.push(...prepend(source, options, ["typeAware: true"]));
    }
  }

  return edits;
};

// An import the merge adds.
interface AddedImport {
  source: string;
  text: string;
}

const lintImports = (
  module: ConfigModule,
  presets: RenderedLint["presetImports"]
): AddedImport[] =>
  presets.flatMap(({ defaultLocal, named, source }) => {
    const existing = module.imports.filter(
      (entry) => entry.source === source && !entry.typeOnly
    );

    const name = existing.some((entry) => entry.defaultLocal === defaultLocal)
      ? null
      : defaultLocal;

    const specs = named.filter(
      (specifier) =>
        !existing.some((entry) =>
          entry.namedSpecifiers.some(
            ({ imported, local }) =>
              imported === specifier && local === specifier
          )
        )
    );

    return name || specs.length > 0
      ? [{ source, text: renderImport(source, specs, name) }]
      : [];
  });

// A package, as opposed to a relative path, an alias or a builtin, which
// Oxfmt sorts into groups of their own.
const PACKAGE_SOURCE_RE = /^(?:@[\w-][\w.-]*\/)?[a-z\d][\w.-]*(?:\/|$)/iu;

const importsPackage = ({ source }: ModuleImport): boolean =>
  PACKAGE_SOURCE_RE.test(source) && !isBuiltin(source);

const inImportOrder = (imports: ModuleImport[]): boolean =>
  imports.every((entry, index) => {
    const previous = imports[index - 1];

    return (
      !previous || compareImportSources(previous.source, entry.source) <= 0
    );
  });

// Where the imports the merge adds go. Ultracite's Oxfmt preset sorts a
// file's package imports by source, so each one goes where it sorts among the
// config's own, and `ultracite check` doesn't report the config init has just
// written for the order of its imports. That takes package imports that are
// in order already, and no comment above an import a new one goes in front
// of: it can be a file header, or a `/// <reference>` that has to stay first.
// Any other config gets them together after its last import, for `ultracite
// fix` to sort.
const importEdits = (
  module: ConfigModule,
  added: AddedImport[]
): TextEdit[] => {
  const imports = added.toSorted((left, right) =>
    compareImportSources(left.source, right.source)
  );

  const lines = (items: AddedImport[]): string =>
    items.map(({ text }) => text).join("\n");

  const last = module.imports.at(-1);

  if (!last) {
    return [insert(module.exportStart, `${lines(imports)}\n\n`)];
  }

  const appended = [insert(last.end, `\n${lines(imports)}`)];
  const packages = module.imports.filter(importsPackage);
  const lastPackage = packages.at(-1);

  if (!(lastPackage && inImportOrder(packages))) {
    return appended;
  }

  const ahead = new Map<ModuleImport, AddedImport[]>();
  const behind: AddedImport[] = [];

  for (const item of imports) {
    const next = packages.find(
      ({ source }) => compareImportSources(source, item.source) > 0
    );

    if (!next) {
      behind.push(item);
    } else if (next.end - next.text.length < next.start) {
      // `text` starts at the comments above the import.
      return appended;
    } else {
      ahead.set(next, [...(ahead.get(next) ?? []), item]);
    }
  }

  const edits = [...ahead].map(([next, items]) =>
    insert(next.start, `${lines(items)}\n`)
  );

  if (behind.length > 0) {
    edits.push(insert(lastPackage.end, `\n${lines(behind)}`));
  }

  return edits;
};

const formatPlan = (
  source: string,
  { fmt, module }: NonNullable<ReturnType<typeof readViteConfig>>,
  rendered: RenderedLint,
  options: OxfmtOptions
) => {
  const value = fmt?.value ?? null;
  const object = objectExpression(value);
  const { entries } = readObject(source, object);
  const direct = identifierName(value);

  const aliases = presetAliases(module, OXFMT_PRESET);

  const alias =
    aliases.find(
      (name) =>
        name === direct || entries.some(({ spreadOf }) => spreadOf === name)
    ) ?? aliases[0];

  if (fmt && !object && (!alias || direct !== alias)) {
    return null;
  }

  const taken = new Set([
    ...module.statements.flatMap(({ declaredNames }) => declaredNames),
    ...module.imports.flatMap(
      ({ defaultLocal, namespaceLocal, namedSpecifiers }) => [
        defaultLocal,
        namespaceLocal,
        ...namedSpecifiers.map(({ local }) => local),
      ]
    ),
    ...rendered.presetImports.map(({ defaultLocal }) => defaultLocal),
  ]);

  let name = alias ?? "ultraciteFmt";

  if (!alias) {
    for (let suffix = 2; taken.has(name); suffix += 1) {
      name = `ultraciteFmt${suffix}`;
    }
  }

  const imported = alias ? null : renderImport(OXFMT_PRESET, [], name);

  const fields = getOxfmtFrameworkEntries(
    options,
    new Set(entries.map(({ key }) => key))
  ).map(({ text }) => text);

  if (object) {
    const applied = entries.some(({ spreadOf }) => spreadOf === name);

    // The project's `ignorePatterns` comes after the spread and replaces the
    // preset's, so on the first merge the preset's go into the list too.
    const ignores = applied
      ? []
      : spreadAhead(
          source,
          entries.find(({ key }) => key === "ignorePatterns"),
          `${name}.ignorePatterns`,
          "array"
        );

    return {
      edits: [
        ...prepend(source, object, [
          ...(applied ? [] : [`...${name}`]),
          ...fields,
        ]),
        ...ignores,
      ],
      imported,
      property: null,
    };
  }

  const contents = objectText([`...${name}`, ...fields]);

  if (value) {
    return {
      edits: fields.length > 0 ? [replace(value, contents)] : [],
      imported,
      property: null,
    };
  }

  return { edits: [], imported, property: `fmt: ${contents}` };
};

const moduleEdits = (
  source: string,
  module: ConfigModule,
  imports: AddedImport[],
  statements: RenderedLint["statements"]
): TextEdit[] => {
  const edits: TextEdit[] = [];

  // The js-plugins selection and the scoped Playwright preset, each added
  // ahead of the export or put in place of the one a previous run wrote.
  for (const statement of statements) {
    const previous = module.statements.find(
      ({ declaredNames, initCallee }) =>
        initCallee === statement.callee &&
        declaredNames.includes(statement.name)
    );

    if (!previous) {
      edits.push(insert(module.exportStart, `${statement.text}\n\n`));
    } else if (
      // A statement kept as written includes the comments above it, which
      // `start` and `end` leave out.
      previous.text !== statement.text &&
      source.slice(previous.start, previous.end) !== statement.text
    ) {
      edits.push(replace(previous, statement.text));
    }
  }

  if (imports.length > 0) {
    edits.push(...importEdits(module, imports));
  }

  return edits;
};

const withoutUnusedPluginHelpers = (source: string): string | null => {
  const parsed = readViteConfig(source);

  if (!parsed) {
    return null;
  }

  const { module } = parsed;

  const referenced = new Set([
    ...module.entries.flatMap(({ names }) => names),
    ...module.statements.flatMap(({ names }) => names),
  ]);

  const unusedSelections = new Set(
    oxlintSelectionStatements(module).filter(
      ({ declaredNames }) => !declaredNames.some((name) => referenced.has(name))
    )
  );

  const keptNames = new Set([
    ...module.entries.flatMap(({ names }) => names),
    ...module.statements.flatMap((statement) =>
      unusedSelections.has(statement) ? [] : statement.names
    ),
  ]);

  const edits = [...unusedSelections].map((statement) =>
    replace(statement, "")
  );

  for (const item of module.imports) {
    if (item.source !== jsPluginsPath || item.typeOnly) {
      continue;
    }

    const named = item.namedSpecifiers.filter(
      ({ imported, local }) =>
        imported !== local ||
        (imported !== "selectJsPlugins" && imported !== "jsPluginSettings") ||
        keptNames.has(local)
    );

    if (named.length !== item.namedSpecifiers.length) {
      edits.push(
        replace(
          { start: item.start, end: item.declarationEnd },
          named.length > 0 || item.defaultLocal
            ? renderImport(
                item.source,
                named.map(({ text }) => text),
                item.defaultLocal
              )
            : ""
        )
      );
    }
  }

  return applyTextEdits(source, edits);
};

export const mergeVitePlusConfig = (
  source: string,
  lintOptions: OxlintOptions,
  fmtOptions: OxfmtOptions
): string | null => {
  const config = readViteConfig(source);

  if (!config || !staticKeys(config.module.entries)) {
    return null;
  }

  const { lint, module, object } = config;
  const lintObject = objectExpression(lint?.value ?? null);
  const lintEntries = readObject(source, lintObject);

  if ((lint && !lintObject) || !staticKeys(lintEntries.entries)) {
    return null;
  }

  const rendered = renderEmbeddedOxlint(
    source,
    { ...module, ...lintEntries },
    lintOptions
  );

  if (!rendered) {
    return null;
  }

  const format = formatPlan(source, config, rendered, fmtOptions);

  if (!format) {
    return null;
  }

  const imports = lintImports(module, rendered.presetImports);

  if (format.imported) {
    imports.push({ source: OXFMT_PRESET, text: format.imported });
  }

  const properties = lintObject
    ? []
    : [
        `lint: ${objectText(
          Object.entries(rendered.defaults).flatMap(([key, value]) =>
            value === null ? [] : [`${key}: ${value}`]
          )
        )}`,
      ];

  if (format.property) {
    properties.push(format.property);
  }

  const edits = [
    ...moduleEdits(source, module, imports, rendered.statements),
    ...prepend(source, object, properties),
    ...(lintObject
      ? lintEdits(source, lintObject, lintEntries.entries, rendered, module, {
          applied: vitePlusPresetUsage(source)?.lint ?? false,
          typeAware: lintOptions.typeAware,
        })
      : []),
    ...format.edits,
  ];

  return withoutUnusedPluginHelpers(applyTextEdits(source, edits));
};

// The oxlint or oxfmt Vite+ runs: the project's own copy if it has one, and
// otherwise the one Vite+ bundles.
const findVitePlusTool = (
  tool: "oxfmt" | "oxlint",
  dir: string,
  vitePlus: InstalledPackage
) => {
  const direct = findInstalledPackage(tool, dir);

  return {
    source: direct ? "the project" : "Vite+",
    version: (direct ?? findPackageDependency(tool, vitePlus))?.manifest
      .version,
  };
};

export const vitePlusOxfmtVersion = (dir: string): string | undefined => {
  const installed = findInstalledPackage(VITE_PLUS, dir);

  return installed
    ? findVitePlusTool("oxfmt", dir, installed).version
    : undefined;
};

export const vitePlusCompatibilityError = (dir: string): string | null => {
  const installed = findInstalledPackage(VITE_PLUS, dir);

  if (!installed) {
    return "Vite+ is not installed. Install your project's dependencies and retry.";
  }

  const incompatible = (["oxlint", "oxfmt"] as const).flatMap((tool) => {
    const { source, version } = findVitePlusTool(tool, dir, installed);
    const range = toolchainPeerRanges[tool];

    return version && satisfies(version, range)
      ? []
      : [
          `${tool} ${version ?? "(missing)"} (requires ${range}) from ${source}`,
        ];
  });

  return incompatible.length > 0
    ? `Vite+ resolves incompatible tools: ${incompatible.join(", ")}. Update the project dependency or Vite+ and retry.`
    : null;
};

export const planVitePlusConfig = (lint: OxlintOptions, fmt: OxfmtOptions) => {
  const dir = process.cwd();
  const workspace = vitePlusWorkspaceRoot(dir);

  if (workspace && workspace !== dir) {
    throw new UltraciteSetupError(
      `Run init --linter vite-plus from the workspace root: ${workspace}`
    );
  }

  if (!declaresVitePlus(dir)) {
    throw new UltraciteSetupError(
      "Declare vite-plus in your project or workspace before running init --linter vite-plus."
    );
  }

  const effective = viteConfigFile(dir);

  if (effective && path.basename(effective) !== VITE_CONFIG) {
    throw new UltraciteSetupError(
      `Vite+ loads ${path.basename(effective)}, and init --linter vite-plus needs ${VITE_CONFIG} to be the active Vite config.`
    );
  }

  const standalone = findStandaloneLinterConfig(dir);

  if (standalone?.dir === dir && standalone.linter !== "oxlint") {
    throw new UltraciteSetupError(
      `${standalone.fileName} takes precedence over Vite+ for ultracite check and fix. Move or remove it before running init --linter vite-plus.`
    );
  }

  let source: string;

  try {
    source = readFileSync(VITE_CONFIG, "utf-8");
  } catch {
    throw new UltraciteSetupError(
      `Run init --linter vite-plus in the directory with your existing ${VITE_CONFIG}.`
    );
  }

  assertWritableProjectPath(VITE_CONFIG);
  const updated = mergeVitePlusConfig(source, lint, fmt);

  if (updated === null) {
    throw new UltraciteSetupError(
      `Ultracite could not safely merge into ${VITE_CONFIG}. Use a static config object with static lint and fmt blocks, or add the Ultracite presets manually.`
    );
  }

  const incompatibility = vitePlusCompatibilityError(dir);

  if (incompatibility) {
    throw new UltraciteSetupError(incompatibility);
  }

  return { source, updated };
};

export const writeVitePlusConfig = async ({
  source,
  updated,
}: ReturnType<typeof planVitePlusConfig>): Promise<boolean> => {
  if (updated === source) {
    return false;
  }

  if (readFileSync(VITE_CONFIG, "utf-8") !== source) {
    throw new UltraciteSetupError(
      `${VITE_CONFIG} changed during initialization. Re-run init to merge the current config.`
    );
  }

  await writeProjectFile(VITE_CONFIG, updated);

  return true;
};
