import { readFile, rm } from "node:fs/promises";

import { log } from "@clack/prompts";

import type { options } from "../data/options";
import { withLineEndingsOf } from "../line-endings";
import { readPackageJsonSync } from "../schemas";
import {
  canHoldEsmConfig,
  editPackageJson,
  exists,
  prettierConfigNames,
  validateFrameworkName,
  writeProjectFile,
} from "../utils";
import {
  buildsOnUltracite,
  parseConfigModule,
  renderEntries,
  stringArrayValues,
  withHeader,
} from "./config-module";
import type { ConfigModule, RenderedEntry } from "./config-module";

const packageJsonPath = "./package.json";

const prettierConfigPaths = prettierConfigNames.map((name) => `./${name}`);

const defaultConfigPath = "./prettier.config.mjs";

const ULTRACITE_PRETTIER = "ultracite/prettier";
const TAILWIND_PLUGIN = "prettier-plugin-tailwindcss";

const hasPrettierKeyInPackageJson = (): boolean => {
  const packageJson = readPackageJsonSync(packageJsonPath);

  return packageJson?.prettier !== undefined;
};

const getPrettierConfigPath = (): string | null => {
  // Check for "prettier" key in package.json first
  if (hasPrettierKeyInPackageJson()) {
    return packageJsonPath;
  }

  // Check for config files
  for (const path of prettierConfigPaths) {
    if (exists(path)) {
      return path;
    }
  }

  return null;
};

const frameworkPlugins = new Map<string, string>([
  ["astro", "prettier-plugin-astro"],
  ["svelte", "prettier-plugin-svelte"],
]);

interface PrettierOptions {
  frameworks?: (typeof options.frameworks)[number][];
}

// Everything in an existing Ultracite config besides Ultracite's spread:
// carried over into the regenerated file as written.
interface PrettierExtras {
  callee: string | null;
  callSuffix: string;
  danglingComments: string[];
  entries: RenderedEntry[];
  exportLeading: string;
  imports: string[];
  // A plugins value init can't merge into (not a list of strings); kept as
  // written instead of the generated list.
  pluginsOverride: RenderedEntry | null;
  plugins: string[];
  statements: string[];
  // Ultracite's spread, with any comments it has.
  spread: RenderedEntry;
  ultraciteLocal: string;
  valueSuffix: string;
}

// oxlint-disable-next-line complexity -- refactor when next touched: one conditional per plugin and option the generated Prettier config can include
const generatePrettierConfig = (
  opts?: PrettierOptions,
  extras?: PrettierExtras
): string => {
  const plugins: string[] = [];

  for (const fw of opts?.frameworks ?? []) {
    const plugin = frameworkPlugins.get(validateFrameworkName(fw));

    if (plugin) {
      plugins.push(plugin);
    }
  }

  // Plugins the config already had, then the Tailwind CSS plugin, which is
  // always included and must be last.
  for (const plugin of extras?.plugins ?? []) {
    if (!plugins.includes(plugin) && plugin !== TAILWIND_PLUGIN) {
      plugins.push(plugin);
    }
  }

  plugins.push(TAILWIND_PLUGIN);

  const ultraciteLocal = extras?.ultraciteLocal ?? "config";

  const imports = [
    `import ${ultraciteLocal} from "${ULTRACITE_PRETTIER}";`,
    ...(extras?.imports ?? []),
  ].join("\n");

  const statements = extras?.statements.join("\n\n") ?? "";

  const entries = renderEntries(
    [
      extras?.spread ?? { comment: null, text: `...${ultraciteLocal}` },
      extras?.pluginsOverride ?? {
        comment: null,
        text: `plugins: [${plugins.map((plugin) => `"${plugin}"`).join(", ")}]`,
      },
      ...(extras?.entries ?? []),
    ],
    extras?.danglingComments
  );

  const config = `{\n${entries}\n}${extras?.valueSuffix ?? ""}`;

  return `${imports}
${statements ? `\n${statements}\n` : ""}
${extras?.exportLeading ?? ""}export default ${extras?.callee ? `${extras.callee}(${config})${extras.callSuffix}` : config};
`;
};

// Split a config that spreads Ultracite's Prettier config into that spread,
// its plugins, and everything else. Returns null for a config that doesn't
// build on Ultracite's, which init replaces.
const readUltraciteConfig = (config: ConfigModule): PrettierExtras | null => {
  const ultraciteImport = config.imports.find(
    (moduleImport) =>
      moduleImport.source === ULTRACITE_PRETTIER && moduleImport.defaultLocal
  );

  const ultraciteLocal = ultraciteImport?.defaultLocal;

  if (
    config.container !== "object" ||
    !ultraciteLocal ||
    !config.entries.some((entry) => entry.spreadOf === ultraciteLocal)
  ) {
    return null;
  }

  const extras: PrettierExtras = {
    callee: config.callee,
    callSuffix: config.callSuffix,
    danglingComments: config.danglingComments,
    entries: [],
    exportLeading: config.exportLeading,
    imports: config.imports
      .filter((moduleImport) => moduleImport !== ultraciteImport)
      .map((moduleImport) => moduleImport.text),
    plugins: [],
    pluginsOverride: null,
    spread: { comment: null, text: `...${ultraciteLocal}` },
    statements: config.statements.map((statement) => statement.text),
    ultraciteLocal,
    valueSuffix: config.valueSuffix,
  };

  for (const entry of config.entries) {
    if (entry.spreadOf === ultraciteLocal) {
      extras.spread = { comment: entry.comment, text: entry.text };
      continue;
    }

    if (entry.key === "plugins") {
      const plugins = stringArrayValues(entry.value);

      if (plugins) {
        extras.plugins = plugins;
      } else {
        extras.pluginsOverride = { comment: entry.comment, text: entry.text };
      }

      continue;
    }

    extras.entries.push({ comment: entry.comment, text: entry.text });
  }

  return extras;
};

const defaultConfigFile = defaultConfigPath.slice(2);

const SCRIPT_CONFIG_RE = /\.[cm]?[jt]s$/u;
const TYPESCRIPT_CONFIG_RE = /\.[cm]?ts$/u;
const BARE_PRESET_RE = /^\s*(?<quote>["']?)ultracite\/prettier\k<quote>\s*$/u;

const warnReplaced = (source: string, target = defaultConfigFile): void => {
  log.warn(
    `Replaced ${source} with ${target}, which builds on Ultracite's Prettier config. Its previous options were not carried over; recover anything you need from version control.`
  );
};

export const prettier = {
  create: async (opts?: PrettierOptions) => {
    const config = generatePrettierConfig(opts);
    await writeProjectFile(defaultConfigPath, config);
  },
  exists: () => {
    const path = getPrettierConfigPath();

    return path !== null;
  },
  update: async (opts?: PrettierOptions) => {
    const existingPath = getPrettierConfigPath() ?? defaultConfigPath;

    // Prettier reads the package.json key before any config file, so the new
    // file only takes effect once the key is gone.
    if (existingPath === packageJsonPath) {
      const existing = readPackageJsonSync(packageJsonPath)?.prettier;
      await writeProjectFile(defaultConfigPath, generatePrettierConfig(opts));
      await editPackageJson((manifest) => {
        delete manifest.prettier;

        return true;
      });

      if (existing !== ULTRACITE_PRETTIER) {
        warnReplaced('the "prettier" key in package.json');
      }

      return;
    }

    const fileName = existingPath.slice(2);
    const contents = await readFile(existingPath, "utf-8");

    const parsed = parseConfigModule(contents);

    if (parsed.kind === "unparseable" && SCRIPT_CONFIG_RE.test(fileName)) {
      log.warn(
        `Could not parse ${fileName}, so it was left unchanged. Fix its syntax and re-run \`ultracite init\`.`
      );

      return;
    }

    const existing =
      parsed.kind === "module" ? readUltraciteConfig(parsed.module) : null;

    if (!existing && buildsOnUltracite(contents, ULTRACITE_PRETTIER)) {
      log.warn(
        `${fileName} uses Ultracite's Prettier config in a form init can't update, so it was left unchanged. Export the options as an object that spreads it (\`export default { ...ultracite, semi: false }\`) and re-run \`ultracite init\` to have init update it.`
      );

      return;
    }

    // Only a config file that can hold the generated ESM module is updated in
    // place; JSON/YAML/TOML/CJS configs move to a module file instead, and
    // the stale file is removed so Prettier's config resolution doesn't keep
    // picking it up over the new one.
    let targetPath = existingPath;

    if (!canHoldEsmConfig(existingPath)) {
      targetPath =
        existing && TYPESCRIPT_CONFIG_RE.test(fileName)
          ? "./prettier.config.mts"
          : defaultConfigPath;
    }

    // A config that only names the preset had no options to lose.
    if (!existing && !BARE_PRESET_RE.test(contents)) {
      warnReplaced(fileName, targetPath.slice(2));
    }

    const config = generatePrettierConfig(opts, existing ?? undefined);

    await writeProjectFile(
      targetPath,
      withLineEndingsOf(
        parsed.kind === "module" && existing
          ? withHeader(parsed.module.header, config)
          : config,
        contents
      )
    );

    if (targetPath !== existingPath) {
      await rm(existingPath, { force: true });
    }
  },
};
