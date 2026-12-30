import { describe, expect, test } from "bun:test";
import path from "node:path";
import process from "node:process";

import {
  getConfiguredEslintFrameworks,
  getConfiguredPlugins,
} from "../src/configured-plugins";
import {
  eslintFrameworkDevDependencies,
  eslintOptInDevDependencies,
  OXLINT_JS_PLUGIN_DEV_DEPENDENCIES,
} from "../src/dependencies";
import { mockFileSystem, restoreFileSystemMock } from "./mock-fs";

const withConfig = <T>(fileName: string, contents: string, run: () => T): T => {
  mockFileSystem({ [path.join(process.cwd(), fileName)]: contents });

  try {
    return run();
  } finally {
    restoreFileSystemMock();
  }
};

const eslintImports = (...presets: string[]): string =>
  presets
    .map((preset) => `import ${preset} from "ultracite/eslint/${preset}";`)
    .join("\n");

// The plugins of an ESLint config with these presets.
const pluginsOf = (...presets: string[]): ReadonlyMap<string, string> =>
  withConfig("eslint.config.mjs", eslintImports(...presets), () =>
    getConfiguredPlugins("eslint")
  );

const configDir = path.join(import.meta.dir, "..", "config", "eslint");

// The package names a preset's own files import.
const presetImports = (preset: string): Set<string> => {
  const dir = path.join(configDir, preset);
  const rulesDir = path.join(dir, "rules");

  const sources = [
    path.join(dir, "eslint.config.mjs"),
    ...(globalThis.__realReaddirSync(dir).includes("rules")
      ? globalThis
          .__realReaddirSync(rulesDir)
          .map((file) => path.join(rulesDir, String(file)))
      : []),
  ];

  return new Set(
    sources.flatMap((source) =>
      [
        ...globalThis
          .__realReadFileSync(source, "utf-8")
          .matchAll(/from "(?<specifier>[^".][^"]*)"/gu),
      ].map((match) => match.groups?.specifier ?? "")
    )
  );
};

// Plugins a preset loads without importing them itself.
const loadedIndirectly = new Map([
  // eslint-plugin-astro loads it for the astro/jsx-a11y/* rules.
  ["astro", ["eslint-plugin-jsx-a11y"]],
]);

describe("a workspace's config", () => {
  const root = path.dirname(process.cwd());

  test("counts the presets of the root ESLint config it imports", () => {
    mockFileSystem({
      [path.join(process.cwd(), "eslint.config.mjs")]:
        `import root from "../eslint.config.mjs";\n${eslintImports("react")}\nexport default [...root, ...react];`,
      [path.join(root, "eslint.config.mjs")]:
        `${eslintImports("core")}\nexport default core;`,
    });

    try {
      expect(getConfiguredEslintFrameworks()).toEqual(
        new Set(["core", "react"])
      );
    } finally {
      restoreFileSystemMock();
    }
  });

  test("counts the JS plugins of the root Oxlint config it extends", () => {
    mockFileSystem({
      [path.join(process.cwd(), "oxlint.config.ts")]:
        'import root from "../oxlint.config.ts";\nexport default { extends: [root] };',
      [path.join(root, "oxlint.config.ts")]:
        'import { selectJsPlugins } from "ultracite/oxlint/js-plugins";\nexport default { extends: [selectJsPlugins(["github"])] };',
    });

    try {
      expect([...getConfiguredPlugins("oxlint").keys()]).toEqual([
        "eslint-plugin-github",
      ]);
    } finally {
      restoreFileSystemMock();
    }
  });
});

describe("getConfiguredEslintFrameworks", () => {
  test("reads the presets the ESLint config imports", () => {
    expect([
      ...withConfig(
        "eslint.config.mjs",
        `${eslintImports("core", "nestjs")}\n\nexport default [...core, ...nestjs];`,
        getConfiguredEslintFrameworks
      ),
    ]).toEqual(["core", "nestjs"]);
  });

  test("is empty without an ESLint config", () => {
    expect([...getConfiguredEslintFrameworks()]).toEqual([]);
  });
});

describe("getConfiguredPlugins", () => {
  test("lists the rule plugins of the ESLint presets the config imports", () => {
    const plugins = withConfig(
      "eslint.config.mjs",
      eslintImports("core", "react"),
      () => getConfiguredPlugins("eslint")
    );

    expect(plugins.get("eslint-plugin-react-doctor")).toBe(
      eslintFrameworkDevDependencies.react["eslint-plugin-react-doctor"]
    );
    expect(plugins.has("eslint-plugin-unicorn")).toBe(true);
    expect(plugins.has("@typescript-eslint/eslint-plugin")).toBe(true);

    // Parsers, shared configs, globals and formatters aren't rule plugins.
    for (const name of [
      "@eslint/js",
      "@typescript-eslint/parser",
      "eslint",
      "eslint-config-prettier",
      "globals",
      "prettier",
    ]) {
      expect(plugins.has(name)).toBe(false);
    }

    // Presets the config doesn't import contribute nothing.
    expect(plugins.has("eslint-plugin-vue")).toBe(false);
  });

  test("checks the Angular template parser alongside its plugin", () => {
    const plugins = withConfig(
      "eslint.config.mjs",
      eslintImports("core", "angular"),
      () => getConfiguredPlugins("eslint")
    );

    expect(plugins.get("@angular-eslint/eslint-plugin-template")).toBe(
      eslintFrameworkDevDependencies.angular[
        "@angular-eslint/eslint-plugin-template"
      ]
    );
    expect(plugins.get("@angular-eslint/template-parser")).toBe(
      eslintFrameworkDevDependencies.angular["@angular-eslint/template-parser"]
    );
  });

  test("checks SonarJS only when the ESLint config has its preset", () => {
    expect(pluginsOf("core").has("eslint-plugin-sonarjs")).toBe(false);
    expect(pluginsOf("core", "sonarjs").get("eslint-plugin-sonarjs")).toBe(
      eslintOptInDevDependencies.sonarjs["eslint-plugin-sonarjs"]
    );
  });

  test("lists the JS plugins the Oxlint config loads", () => {
    const plugins = withConfig(
      "oxlint.config.ts",
      [
        'import core from "ultracite/oxlint/core";',
        'import { selectJsPlugins } from "ultracite/oxlint/js-plugins";',
        'const jsPlugins = selectJsPlugins(["react-doctor"]);',
      ].join("\n"),
      () => getConfiguredPlugins("oxlint")
    );

    expect([...plugins]).toEqual([
      [
        "oxlint-plugin-react-doctor",
        OXLINT_JS_PLUGIN_DEV_DEPENDENCIES["oxlint-plugin-react-doctor"],
      ],
    ]);
  });

  test("lists the JS plugins a Bun config loads", () => {
    const plugins = withConfig(
      "oxlint.config.ts",
      [
        'import { defineConfig } from "ultracite/bun";',
        'import core from "ultracite/oxlint/core";',
        'import { selectJsPlugins } from "ultracite/oxlint/js-plugins";',
        'const jsPlugins = selectJsPlugins(["sonarjs"]);',
      ].join("\n"),
      () => getConfiguredPlugins("bun")
    );

    expect([...plugins]).toEqual([
      [
        "eslint-plugin-sonarjs",
        OXLINT_JS_PLUGIN_DEV_DEPENDENCIES["eslint-plugin-sonarjs"],
      ],
    ]);
  });

  test("has nothing to check for Biome", () => {
    expect(getConfiguredPlugins("biome").size).toBe(0);
  });

  test("finds the active Vite+ plugin selection through aliases", () => {
    const dir = process.cwd();
    const configPath = path.join(dir, "vite.config.ts");

    const plugins = withConfig(
      "vite.config.ts",
      `
import core from "ultracite/oxlint/core";
import { selectJsPlugins } from "ultracite/oxlint/js-plugins";
const jsPlugins = selectJsPlugins(["github"]);
const jsPlugins2 = selectJsPlugins(["sonarjs"]);
const alias = jsPlugins;
const active = alias;
export default { lint: { extends: [core, active] } };
`,
      () =>
        getConfiguredPlugins("oxlint", {
          configPath,
          dir,
          fmt: false,
          lint: true,
        })
    );

    expect([...plugins.keys()]).toEqual(["eslint-plugin-github"]);
  });

  // Doctor fails a configured plugin that's missing, so it must only check
  // plugins the preset really loads.
  test.each([
    "core",
    ...Object.keys(eslintFrameworkDevDependencies),
    ...Object.keys(eslintOptInDevDependencies),
  ])("only lists plugins the %s preset loads", (preset) => {
    const plugins = withConfig("eslint.config.mjs", eslintImports(preset), () =>
      getConfiguredPlugins("eslint")
    );

    const loaded = new Set([
      ...presetImports(preset),
      ...(loadedIndirectly.get(preset) ?? []),
    ]);

    // Vessel has no ESLint plugin: its preset only changes core's rules.
    expect(plugins.size === 0).toBe(preset === "vessel");
    expect([...plugins.keys()].filter((name) => !loaded.has(name))).toEqual([]);
  });
});
