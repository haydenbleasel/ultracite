import { readFile } from "node:fs/promises";

import { log } from "@clack/prompts";
import { lt } from "semver";

import type { options } from "../data/options";
import type { JsonObject } from "../data/types";
import { withLineEndingsOf } from "../line-endings";
import { jsonObjectSchema, parseJsoncStrict } from "../schemas";
import {
  configMigrationRefusal,
  exists,
  removeProjectFile,
  resolveEsmConfigPath,
  writeProjectFile,
} from "../utils";
import { BUN_CONFIG_MODULE } from "./bun";
import {
  buildsOnUltracite,
  findConfigWrapper,
  isOwnIgnoreList,
  noComments,
  parseConfigModule,
  renderEntries,
  renderJsonProperty,
  renderJsonValue,
  renderProviderImports,
  splitProviderImport,
  restoreComments,
} from "./config-module";
import type {
  ConfigComments,
  ConfigModule,
  RenderedEntry,
} from "./config-module";
import { withSpreadAhead } from "./literal-edits";

// Written as .ts in an ES module package and .mts otherwise; an existing
// config keeps its name (see resolveEsmConfigPath).
const oxfmtTsConfigPath = "./oxfmt.config.ts";
const oxfmtMtsConfigPath = "./oxfmt.config.mts";

const resolveOxfmtConfigPath = () =>
  resolveEsmConfigPath(oxfmtTsConfigPath, oxfmtMtsConfigPath);

const fileName = (filePath: string): string => filePath.slice(2);

// oxfmt refuses to run when one of these sits next to oxfmt.config.ts, so
// init migrates them into the TS config and removes them.
const oxfmtRcPaths = ["./.oxfmtrc.json", "./.oxfmtrc.jsonc"];

const ULTRACITE_OXFMT = "ultracite/oxfmt";

type Framework = (typeof options.frameworks)[number];

interface OxfmtOptions {
  // The major versions of Astro the project depends on.
  astroMajorVersions?: number[];
  /** Write the config for the Bun provider (see config/bun/index.mjs). */
  bun?: boolean;
  frameworks?: Framework[];
  /** The oxfmt Vite+ runs. Unset when init installs oxfmt itself. */
  oxfmtVersion?: string | undefined;
}

type OxfmtProperty = RenderedEntry & { key: string | null };

const ASTRO_JSX_WHITESPACE_MAJOR = 7;

// The first oxfmt that formats .astro files without the `astro` option.
const OXFMT_FORMATS_ASTRO_VERSION = "0.83.0";

const skipsAstroFiles = ({ oxfmtVersion }: OxfmtOptions): boolean =>
  Boolean(oxfmtVersion && lt(oxfmtVersion, OXFMT_FORMATS_ASTRO_VERSION));

// Astro 7 drops whitespace that contains a line break, as oxfmt assumes by
// default. Earlier versions collapse it to a space, so line breaks oxfmt adds
// between tags would show up on the page unless it follows HTML's whitespace
// rules. A project mixing versions gets Astro 7's.
const astroOption = (opts: OxfmtOptions): string | null => {
  const versions = opts.astroMajorVersions ?? [];

  if (
    versions.length > 0 &&
    versions.every((version) => version < ASTRO_JSX_WHITESPACE_MAJOR)
  ) {
    return 'astro: { compressHTML: "html" }';
  }

  return skipsAstroFiles(opts) ? "astro: true" : null;
};

/**
 * What to add to the `ignorePatterns` of a config that spreads the preset and
 * then lists its own, which replaces the preset's. Null when it keeps the
 * preset's, or when that can't be told.
 */
export const missingPresetIgnorePatterns = (
  contents: string
): string | null => {
  const parsed = parseConfigModule(contents);

  if (parsed.kind !== "module") {
    return null;
  }

  const { entries, imports } = parsed.module;

  const local = imports.find(
    ({ defaultLocal, source }) => source === ULTRACITE_OXFMT && defaultLocal
  )?.defaultLocal;

  const spread = local
    ? entries.findLastIndex(({ spreadOf }) => spreadOf === local)
    : -1;

  const later = spread === -1 ? [] : entries.slice(spread + 1);

  if (later.some(({ key }) => key === null)) {
    return null;
  }

  const own = later.findLast(({ key }) => key === "ignorePatterns");

  return own && isOwnIgnoreList(own) ? `...${local}.ignorePatterns` : null;
};

/**
 * Whether init installs @astrojs/compiler-rs. With the `astro` option set,
 * oxfmt also formats Astro code blocks in MDX files, through a bundled
 * prettier-plugin-astro that loads the compiler from the project, and without
 * the compiler every .mdx file fails. Init asks before it installs anything,
 * when it can't always tell the version of Astro. Then the answer is yes.
 */
export const needsAstroCompiler = (opts: OxfmtOptions): boolean =>
  (opts.frameworks ?? []).includes("astro") &&
  (skipsAstroFiles(opts) ||
    !(opts.astroMajorVersions ?? []).some(
      (version) => version >= ASTRO_JSX_WHITESPACE_MAJOR
    ));

// Options a framework needs that the preset can't set for every project. Null
// when the project's versions do without.
const frameworkProperties: Partial<
  Record<Framework, (opts: OxfmtOptions) => OxfmtProperty | null>
> = {
  astro: (opts) => {
    const text = astroOption(opts);

    return text ? { comment: null, key: "astro", text } : null;
  },
};

// Everything in an existing config that isn't Ultracite's: carried over into
// the regenerated file as written.
interface OxfmtExtras {
  callSuffix: string;
  danglingComments: string[];
  // The other names the config has for its provider's defineConfig, which the
  // code init carries over may call: a second name for it (`defineConfig as
  // dc`), and the module it comes from as a whole (`import * as fmt`). They
  // follow the provider, as defineConfig does.
  defineConfigAliases: string[];
  defineConfigNamespaces: string[];
  exportLeading: string;
  // The comments above the config's first import.
  comments: ConfigComments;
  imports: string[];
  // The names bound to oxfmt as a whole that the code carried over reads
  // something other than defineConfig from. They stay oxfmt's (see
  // readsAnotherMember).
  oxfmtNamespaces: string[];
  oxfmtSpecifiers: string[];
  properties: OxfmtProperty[];
  // The comments on Ultracite's spread.
  spreadComments: { comment: string | null; leading: string };
  // How many of the properties come before that spread, which overrides them.
  spreadIndex: number;
  statements: string[];
  ultraciteLocal: string;
  valueSuffix: string;
}

const emptyExtras = (): OxfmtExtras => ({
  callSuffix: "",
  danglingComments: [],
  defineConfigAliases: [],
  defineConfigNamespaces: [],
  exportLeading: "",
  comments: noComments,
  imports: [],
  oxfmtNamespaces: [],
  oxfmtSpecifiers: [],
  properties: [],
  spreadComments: { comment: null, leading: "" },
  spreadIndex: 0,
  statements: [],
  ultraciteLocal: "ultracite",
  valueSuffix: "",
});

// A read of a member off a name: `fmt.FormatOptions`, `fmt.defineConfig`.
const MEMBER_READ_RE =
  /(?<![\p{ID_Continue}$.])(?<object>[\p{ID_Start}$_][\p{ID_Continue}$]*)\s*\.\s*(?<member>[\p{ID_Start}$_][\p{ID_Continue}$]*)/gu;

// Whether code reads anything but defineConfig off a namespace import of
// oxfmt: a type such as `fmt.FormatOptions`, or `fmt.format`. ultracite/bun
// exports defineConfig and nothing else, so a namespace moved there would
// leave that read with nothing to resolve to. It stays oxfmt's instead, like
// the other names a config imports from oxfmt. A formatter config's
// defineConfig returns its argument in both modules, so a call made through
// the namespace comes to the same thing. The text is searched, not the
// parsed code, because a type position is a read too.
const readsAnotherMember = (code: string, local: string): boolean =>
  [...code.matchAll(MEMBER_READ_RE)].some(
    (match) =>
      match.groups?.object === local && match.groups.member !== "defineConfig"
  );

// The options the selected frameworks need. A value the project already sets
// for one of these, such as `astro: false`, is kept instead.
export const getOxfmtFrameworkEntries = (
  opts: OxfmtOptions,
  existingKeys: ReadonlySet<string | null>
) =>
  (opts.frameworks ?? []).flatMap((framework) => {
    const property = frameworkProperties[framework]?.(opts);

    return property && !existingKeys.has(property.key) ? [property] : [];
  });

const generateConfigContent = (
  extras: OxfmtExtras = emptyExtras(),
  opts: OxfmtOptions = {}
) => {
  const imports = [
    // A Bun config imports defineConfig from ultracite/bun, so it loads (and
    // type checks) without oxfmt installed.
    ...renderProviderImports(opts.bun ? BUN_CONFIG_MODULE : "oxfmt", "oxfmt", {
      defineConfig: ["defineConfig", ...extras.defineConfigAliases],
      namespaces: extras.defineConfigNamespaces,
      own: extras.oxfmtSpecifiers,
      ownNamespaces: extras.oxfmtNamespaces,
    }),
    `import ${extras.ultraciteLocal} from "${ULTRACITE_OXFMT}";`,
    ...extras.imports,
  ].join("\n");

  const statements = extras.statements.join("\n\n");

  const frameworkEntries = getOxfmtFrameworkEntries(
    opts,
    new Set(extras.properties.map(({ key }) => key))
  );

  const entries = renderEntries(
    [
      ...extras.properties.slice(0, extras.spreadIndex),
      {
        comment: extras.spreadComments.comment,
        text: `${extras.spreadComments.leading}...${extras.ultraciteLocal}`,
      },
      ...frameworkEntries,
      ...extras.properties.slice(extras.spreadIndex),
    ],
    extras.danglingComments
  );

  return restoreComments(
    extras.comments,
    `${imports}
${statements ? `\n${statements}\n` : ""}
${extras.exportLeading}export default defineConfig({
${entries}
}${extras.valueSuffix})${extras.callSuffix};
`
  );
};

const readExistingConfig = (
  source: string,
  config: ConfigModule
): OxfmtExtras | null => {
  if (config.container !== "object") {
    return null;
  }

  const extras = emptyExtras();
  extras.comments = config;
  extras.exportLeading = config.exportLeading;
  extras.callSuffix = config.callSuffix;
  extras.valueSuffix = config.valueSuffix;

  for (const moduleImport of config.imports) {
    // The import of the provider's defineConfig, regenerated for whichever
    // provider init is writing for. The other names it gives defineConfig go
    // there too. Anything else it takes from oxfmt is the project's, and
    // stays an import from oxfmt.
    if (
      !moduleImport.typeOnly &&
      (moduleImport.source === BUN_CONFIG_MODULE ||
        moduleImport.source === "oxfmt")
    ) {
      const { aliases, own } = splitProviderImport(
        moduleImport,
        BUN_CONFIG_MODULE
      );

      extras.defineConfigAliases.push(...aliases.map(({ text }) => text));
      extras.oxfmtSpecifiers.push(...own.map(({ text }) => text));

      if (moduleImport.namespaceLocal) {
        (moduleImport.source === "oxfmt"
          ? extras.oxfmtNamespaces
          : extras.defineConfigNamespaces
        ).push(moduleImport.namespaceLocal);
      }

      continue;
    }

    if (moduleImport.typeOnly) {
      extras.imports.push(moduleImport.text);
    } else if (
      moduleImport.source === ULTRACITE_OXFMT &&
      moduleImport.defaultLocal
    ) {
      extras.ultraciteLocal = moduleImport.defaultLocal;
    } else {
      extras.imports.push(moduleImport.text);
    }
  }

  extras.statements.push(
    ...config.statements.map((statement) => statement.text)
  );

  const importsPreset = config.imports.some(
    (moduleImport) => moduleImport.source === ULTRACITE_OXFMT
  );

  // The names the code carried over reads.
  const usedNames = new Set(
    config.statements.flatMap((statement) => statement.names)
  );

  for (const entry of config.entries) {
    if (entry.spreadOf === extras.ultraciteLocal) {
      extras.spreadComments = {
        comment: entry.comment,
        leading: entry.leading,
      };
      extras.spreadIndex = extras.properties.length;
    } else {
      // A config without Ultracite's preset wrote its list without it in
      // mind, so the preset's goes in ahead. In one that has the preset, what
      // is there is the project's choice.
      const { comment, text } =
        entry.key === "ignorePatterns" && !importsPreset
          ? withSpreadAhead(
              source,
              entry,
              `${extras.ultraciteLocal}.ignorePatterns`,
              "array"
            )
          : entry;

      extras.properties.push({ comment, key: entry.key, text });

      for (const name of entry.names) {
        usedNames.add(name);
      }
    }
  }

  const carried = [
    ...extras.statements,
    ...extras.properties.map((property) => property.text),
  ].join("\n");

  // A namespace of oxfmt stays oxfmt's when the code carried over reads more
  // than defineConfig from it. The rest follow the provider, unless the
  // config only called one for its default export: nothing is left to read
  // that one, now that the export calls defineConfig.
  const oxfmtNamespaces = extras.oxfmtNamespaces.filter((local) =>
    readsAnotherMember(carried, local)
  );

  extras.defineConfigNamespaces = [
    ...extras.defineConfigNamespaces,
    ...extras.oxfmtNamespaces.filter(
      (local) => !oxfmtNamespaces.includes(local)
    ),
  ].filter((local) => usedNames.has(local));
  extras.oxfmtNamespaces = oxfmtNamespaces;

  extras.danglingComments.push(...config.danglingComments);

  return extras;
};

const ARRAY_ITEM_INDENT = "    ";

/**
 * Carry an .oxfmtrc.json's options over into the regenerated config. Its
 * ignorePatterns are added to Ultracite's rather than replacing them, and an
 * option the TS config already sets keeps the TS config's value.
 */
const mergeRcConfig = (rc: JsonObject, extras: OxfmtExtras): void => {
  const presentKeys = new Set(extras.properties.map(({ key }) => key));

  for (const [key, value] of Object.entries(rc)) {
    if (key === "$schema" || presentKeys.has(key)) {
      continue;
    }

    if (key === "ignorePatterns" && Array.isArray(value)) {
      if (value.length > 0) {
        const items = [
          `...${extras.ultraciteLocal}.ignorePatterns`,
          ...value.map((item) => renderJsonValue(item, ARRAY_ITEM_INDENT)),
        ];

        extras.properties.push({
          comment: null,
          key,
          text: `ignorePatterns: [\n${items
            .map((item) => `${ARRAY_ITEM_INDENT}${item},`)
            .join("\n")}\n  ]`,
        });
      }
    } else {
      extras.properties.push({ ...renderJsonProperty(key, value), key });
    }
  }
};

type ExistingOxfmtConfig =
  | { callee: string; kind: "wrapper" }
  | { contents: string; extras: OxfmtExtras; kind: "config" }
  | { kind: "unparseable" }
  | { kind: "unreadable" };

const readExistingOxfmtConfig = async (
  configPath: string | null
): Promise<ExistingOxfmtConfig> => {
  if (!configPath) {
    return { contents: "", extras: emptyExtras(), kind: "config" };
  }

  const contents = await readFile(configPath, "utf-8");
  const parsed = parseConfigModule(contents);

  if (parsed.kind === "unparseable") {
    return { kind: "unparseable" };
  }

  const extras =
    parsed.kind === "module"
      ? readExistingConfig(contents, parsed.module)
      : null;

  const wrapper =
    parsed.kind === "module" && extras
      ? findConfigWrapper(parsed.module)
      : null;

  if (wrapper) {
    return { callee: wrapper, kind: "wrapper" };
  }

  if (!extras && buildsOnUltracite(contents, ULTRACITE_OXFMT)) {
    return { kind: "unreadable" };
  }

  if (!extras) {
    log.warn(
      `${fileName(configPath)} doesn't export a config object init can update, so it was replaced with the Ultracite config. Its previous contents were not carried over; recover anything you need from version control.`
    );
  }

  return { contents, extras: extras ?? emptyExtras(), kind: "config" };
};

export const oxfmt = {
  create: async (opts?: OxfmtOptions) =>
    await writeProjectFile(
      resolveOxfmtConfigPath().target,
      generateConfigContent(emptyExtras(), opts)
    ),
  exists: () =>
    exists(oxfmtTsConfigPath) ||
    exists(oxfmtMtsConfigPath) ||
    oxfmtRcPaths.some(exists),
  update: async (opts?: OxfmtOptions): Promise<boolean> => {
    const paths = resolveOxfmtConfigPath();
    const configFile = fileName(paths.target);

    if (paths.conflict) {
      log.warn(
        `Both ${fileName(oxfmtTsConfigPath)} and ${fileName(oxfmtMtsConfigPath)} exist, and oxfmt won't load either, so they were left unchanged. Delete one and re-run \`ultracite init\`.`
      );

      return false;
    }

    const refusal = configMigrationRefusal(paths, oxfmtRcPaths);

    if (refusal) {
      log.warn(refusal);

      return false;
    }

    const rcPaths = oxfmtRcPaths.filter(exists);

    const rcContents = await Promise.all(
      rcPaths.map((rcPath) => readFile(rcPath, "utf-8"))
    );

    const rcConfigs: JsonObject[] = [];

    for (const [index, contents] of rcContents.entries()) {
      const config = parseJsoncStrict(contents, jsonObjectSchema);
      const rcFile = rcPaths[index]?.slice(2);

      // Writing the TS config next to an rc file that can't be migrated
      // would leave oxfmt unable to load either.
      if (!config) {
        log.warn(
          `Could not parse ${rcFile}, so the oxfmt config was left unchanged. oxfmt won't run with both ${rcFile} and ${configFile}; fix its syntax and re-run \`ultracite init\` to migrate it.`
        );

        return false;
      }

      rcConfigs.push(config);
    }

    const current = await readExistingOxfmtConfig(paths.existing);

    if (current.kind === "unparseable") {
      log.warn(
        `Could not parse ${fileName(paths.existing ?? paths.target)}, so it was left unchanged. Fix its syntax and re-run \`ultracite init\`.`
      );

      return false;
    }

    if (current.kind === "unreadable") {
      log.warn(
        `${fileName(paths.existing ?? paths.target)} uses Ultracite's oxfmt config in a form init can't update, so it was left unchanged. Export the options as an object that spreads it (\`export default defineConfig({ ...ultracite, semi: false })\`) and re-run \`ultracite init\`.`
      );

      return false;
    }

    if (current.kind === "wrapper") {
      log.warn(
        `${fileName(paths.existing ?? paths.target)} passes its config through \`${current.callee}\`, which init can't carry over, so it was left unchanged. Export the config with \`defineConfig\` and re-run \`ultracite init\`.`
      );

      return false;
    }

    for (const config of rcConfigs) {
      mergeRcConfig(config, current.extras);
    }

    await writeProjectFile(
      paths.target,
      withLineEndingsOf(
        generateConfigContent(current.extras, opts),
        current.contents
      )
    );

    // A .ts config in a "commonjs" package can't load, so it moved to .mts.
    const renamed =
      paths.existing && paths.existing !== paths.target ? paths.existing : null;

    await Promise.all(
      [...rcPaths, ...(renamed ? [renamed] : [])].map(removeProjectFile)
    );

    if (renamed) {
      log.info(
        `Renamed ${fileName(renamed)} to ${configFile}: package.json sets "type": "commonjs", so Node can't load the ES module syntax of a .ts config.`
      );
    }

    for (const rcPath of rcPaths) {
      log.info(
        `Moved the options from ${fileName(rcPath)} into ${configFile} and removed ${fileName(rcPath)}.`
      );
    }

    return true;
  },
};
