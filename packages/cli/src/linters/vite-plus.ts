import { readFileSync } from "node:fs";
import process from "node:process";

import { satisfies } from "semver";

import {
  findInstalledPackage,
  findPackageDependency,
  UltraciteSetupError,
} from "../config-resolution";
import { toolchainPeerRanges } from "../dependencies";
import { assertWritableProjectPath, writeProjectFile } from "../utils";
import {
  arrayEntries,
  identifierName,
  objectEntries,
  objectExpression,
  renderEntries,
  renderImport,
} from "./config-module";
import type { ConfigEntry, ConfigModule, ConfigObject } from "./config-module";
import { getOxfmtFrameworkEntries } from "./oxfmt";
import { renderEmbeddedOxlint } from "./oxlint";
import {
  declaresVitePlus,
  OXFMT_PRESET,
  presetAliases,
  readViteConfig,
  VITE_CONFIG,
  VITE_PLUS,
  vitePlusWorkspaceRoot,
} from "./vite-plus-config";

type OxlintOptions = Parameters<typeof renderEmbeddedOxlint>[2];

type OxfmtOptions = Parameters<typeof getOxfmtFrameworkEntries>[0];

type RenderedLint = NonNullable<ReturnType<typeof renderEmbeddedOxlint>>;

interface Edit {
  end: number;
  start: number;
  text: string;
}

const replace = (
  node: { start?: number | null; end?: number | null },
  text: string
): Edit => ({
  end: node.end ?? 0,
  start: node.start ?? 0,
  text,
});

const insert = (start: number, text: string): Edit => ({
  end: start,
  start,
  text,
});

const leadingSpace = (text: string): string => /^[\t ]*/u.exec(text)?.[0] ?? "";

const prepend = (
  source: string,
  object: ConfigObject,
  properties: string[]
): Edit[] => {
  if (properties.length === 0) {
    return [];
  }

  const start = (object.start ?? 0) + 1;
  const existing = source.slice(start, (object.end ?? start) - 1);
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
        text: ` ${properties.join(", ")}${content ? ", " : " "}`,
      },
    ];
  }

  const outerIndent = leadingSpace(
    source.slice(source.lastIndexOf("\n", start) + 1)
  );

  const first = object.properties[0]?.start ?? start;
  const lineStart = source.lastIndexOf("\n", first) + 1;

  const indent =
    lineStart > start
      ? leadingSpace(source.slice(lineStart))
      : outerIndent + (outerIndent.includes("\t") ? "\t" : "  ");

  const suffix = /^\r?\n/u.test(content)
    ? ""
    : `\n${content ? indent : outerIndent}`;

  return [
    {
      start,
      end: start + space,
      text: `\n${indent}${properties.join(`,\n${indent}`)},${suffix}`,
    },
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

const lintEdits = (
  source: string,
  object: ConfigObject,
  entries: ConfigEntry[],
  { defaults, extendsEntries, userJsPlugins }: RenderedLint,
  typeAware?: boolean
): Edit[] => {
  const byKey = new Map(entries.map((entry) => [entry.key, entry]));

  const missing = Object.entries(defaults).flatMap(([key, value]) =>
    value === null || byKey.has(key) ? [] : [`${key}: ${value}`]
  );

  const edits = prepend(source, object, missing);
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

  if (
    !userJsPlugins &&
    defaults.jsPlugins &&
    jsPlugins?.value &&
    jsPlugins.valueText !== defaults.jsPlugins
  ) {
    edits.push(replace(jsPlugins.value, defaults.jsPlugins));
  }

  const options = objectExpression(byKey.get("options")?.value ?? null);

  if (typeAware && options) {
    const { entries: optionsEntries } = objectEntries(source, options);

    if (
      staticKeys(optionsEntries) &&
      !optionsEntries.some(({ key }) => key === "typeAware")
    ) {
      edits.push(...prepend(source, options, ["typeAware: true"]));
    }
  }

  return edits;
};

const lintImports = (
  module: ConfigModule,
  presets: RenderedLint["presetImports"]
): string[] =>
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

    return name || specs.length > 0 ? [renderImport(source, specs, name)] : [];
  });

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
    const spread = entries.some(({ spreadOf }) => spreadOf === name)
      ? []
      : [`...${name}`];

    return {
      edits: prepend(source, object, [...spread, ...fields]),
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
  imports: string[],
  selection: RenderedLint["selection"]
): Edit[] => {
  const edits: Edit[] = [];

  if (selection) {
    const previous = module.statements.find(
      ({ declaredNames, initCallee }) =>
        initCallee === "selectJsPlugins" &&
        declaredNames.includes(selection.name)
    );

    if (!previous) {
      edits.push(insert(module.exportStart, `${selection.text}\n\n`));
    } else if (source.slice(previous.start, previous.end) !== selection.text) {
      edits.push(replace(previous, selection.text));
    }
  }

  if (imports.length > 0) {
    const last = module.imports.at(-1);
    edits.push(
      last
        ? insert(last.end, `\n${imports.join("\n")}`)
        : insert(module.exportStart, `${imports.join("\n")}\n\n`)
    );
  }

  return edits;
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
    imports.push(format.imported);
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
    ...moduleEdits(source, module, imports, rendered.selection),
    ...prepend(source, object, properties),
    ...(lintObject
      ? lintEdits(
          source,
          lintObject,
          lintEntries.entries,
          rendered,
          lintOptions.typeAware
        )
      : []),
    ...format.edits,
  ];

  const eol = source.includes("\r\n") ? "\r\n" : "\n";

  const updated = edits
    .toSorted((left, right) => right.start - left.start)
    .reduce(
      (text, { start, end, text: replacement }) =>
        text.slice(0, start) +
        replacement.replaceAll(/\r?\n/gu, eol) +
        text.slice(end),
      source
    );

  return readViteConfig(updated) ? updated : null;
};

export const vitePlusCompatibilityError = (dir: string): string | null => {
  const installed = findInstalledPackage(VITE_PLUS, dir);

  if (!installed) {
    return "Vite+ is not installed. Install your project's dependencies and retry.";
  }

  const incompatible = (["oxlint", "oxfmt"] as const).flatMap((tool) => {
    const version = findPackageDependency(tool, installed)?.manifest.version;
    const range = toolchainPeerRanges[tool];

    return version && satisfies(version, range)
      ? []
      : [`${tool} ${version ?? "(missing)"} (requires ${range})`];
  });

  return incompatible.length > 0
    ? `Vite+ bundles incompatible tools: ${incompatible.join(", ")}. Upgrade Vite+ to use these Ultracite presets.`
    : null;
};

export const planVitePlusConfig = (lint: OxlintOptions, fmt: OxfmtOptions) => {
  const dir = process.cwd();
  const workspace = vitePlusWorkspaceRoot(dir);

  if (workspace && workspace !== dir) {
    throw new UltraciteSetupError(
      `Run init --vite-plus from the workspace root: ${workspace}`
    );
  }

  if (!declaresVitePlus(dir)) {
    throw new UltraciteSetupError(
      "Declare vite-plus in your project or workspace before running init --vite-plus."
    );
  }

  let source: string;

  try {
    source = readFileSync(VITE_CONFIG, "utf-8");
  } catch {
    throw new UltraciteSetupError(
      `Run init --vite-plus in the directory with your existing ${VITE_CONFIG}.`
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
