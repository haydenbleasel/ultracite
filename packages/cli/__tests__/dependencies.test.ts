import { describe, expect, test } from "bun:test";
import path from "node:path";

import { z } from "zod";

import packageJson from "../package.json" with { type: "json" };
import { options } from "../src/data/options";
import {
  biomeVersion,
  buildEslintDevDependencies,
  dependencyNamesByLinter,
  eslintCoreDevDependencies,
  eslintFrameworkDevDependencies,
  eslintOptInDevDependencies,
  eslintPeerOverridePackages,
  eslintPeerOverridesFor,
  eslintPluginTurboPeerRange,
  isOxlintNpmJsPlugin,
  OXLINT_JS_PLUGIN_DEV_DEPENDENCIES,
  OXLINT_TOOLCHAIN_DEV_DEPENDENCIES,
  oxfmtFrameworkDevDependencies,
  oxlintJsPluginDevDependencies,
  oxlintJsPlugins,
  typescriptPeerOverridePackages,
  typescriptPeerOverridesFor,
  undeclaredPluginDependencies,
} from "../src/dependencies";

// The preload mocks node:fs; the real readers are stashed on globalThis.
const readFile = (filePath: string): string =>
  globalThis.__realReadFileSync(filePath, "utf-8");

const readDir = (dirPath: string): string[] => {
  try {
    return globalThis.__realReaddirSync(dirPath).map(String);
  } catch {
    return [];
  }
};

const eslintConfigDir = path.join(import.meta.dir, "..", "config", "eslint");
const IMPORT_SOURCE_RE = /from\s+"(?<source>[^".][^"]*)"/gu;

// The npm package an import specifier resolves to: `@scope/name` for scoped
// packages, the first segment otherwise.
const packageName = (specifier: string): string => {
  const segments = specifier.split("/");

  return specifier.startsWith("@")
    ? segments.slice(0, 2).join("/")
    : (segments[0] ?? specifier);
};

const modulesIn = (dir: string): string[] =>
  readDir(dir)
    .filter((file) => file.endsWith(".mjs"))
    .map((file) => path.join(dir, file));

// Every package a preset's modules, rule files and type-aware add-on import.
const presetImports = (preset: string): string[] => {
  const presetDir = path.join(eslintConfigDir, preset);

  const files = [
    ...modulesIn(presetDir),
    ...modulesIn(path.join(presetDir, "rules")),
    ...modulesIn(path.join(presetDir, "type-aware")),
  ];

  const packages = new Set<string>();

  for (const file of files) {
    for (const match of readFile(file).matchAll(IMPORT_SOURCE_RE)) {
      const source = match.groups?.source ?? "";

      if (!source.startsWith("node:")) {
        packages.add(packageName(source));
      }
    }
  }

  return [...packages];
};

describe("ESLint dependencies", () => {
  test("installs every package the core preset imports", () => {
    const installed = Object.keys(eslintCoreDevDependencies);

    for (const dependency of presetImports("core")) {
      expect(installed).toContain(dependency);
    }
  });

  test("installs every package each framework preset imports", () => {
    for (const framework of options.frameworks) {
      const installed = Object.keys(buildEslintDevDependencies([framework]));

      for (const dependency of presetImports(framework)) {
        expect({
          dependency,
          framework,
          installed: installed.includes(dependency),
        }).toEqual({
          dependency,
          framework,
          installed: true,
        });
      }
    }
  });

  test("installs every package the type-aware preset imports", () => {
    const installed = Object.keys(eslintCoreDevDependencies);

    for (const dependency of presetImports("type-aware")) {
      expect(installed).toContain(dependency);
    }
  });

  test("installs Cypress and Storybook support only with their presets", () => {
    const core = Object.keys(eslintCoreDevDependencies);

    for (const name of [
      "eslint-plugin-cypress",
      "eslint-plugin-storybook",
      "storybook",
    ]) {
      expect(core).not.toContain(name);
    }

    expect(Object.keys(eslintFrameworkDevDependencies.cypress)).toEqual([
      "eslint-plugin-cypress",
    ]);
    expect(Object.keys(eslintFrameworkDevDependencies.storybook)).toEqual([
      "eslint-plugin-storybook",
      "storybook",
    ]);
  });

  test("leaves SonarJS to the project but still prunes it", () => {
    const installed = Object.keys(
      buildEslintDevDependencies([...options.frameworks])
    );

    expect(installed).not.toContain("eslint-plugin-sonarjs");
    expect(dependencyNamesByLinter.eslint.has("eslint-plugin-sonarjs")).toBe(
      true
    );

    for (const preset of ["core", "type-aware"]) {
      expect(presetImports(preset)).not.toContain("eslint-plugin-sonarjs");
    }
  });

  test("no longer installs the Prettier plugins but still prunes them", () => {
    const core = Object.keys(eslintCoreDevDependencies);

    for (const name of ["eslint-plugin-prettier", "stylelint-prettier"]) {
      expect(core).not.toContain(name);
      expect(dependencyNamesByLinter.eslint.has(name)).toBe(true);
    }
  });

  test("installs the Stylelint order plugin instead of the config that wrapped it", () => {
    const core = Object.keys(eslintCoreDevDependencies);

    expect(core).toContain("stylelint-order");
    expect(core).toContain("stylelint-config-standard");
    expect(core).not.toContain("stylelint-config-idiomatic-order");
    expect(
      dependencyNamesByLinter.eslint.has("stylelint-config-idiomatic-order")
    ).toBe(true);
  });

  // Bun runs the Oxlint config's JS plugins and the editors run oxlint,
  // oxfmt and oxlint-tsgolint on it, so switching between the two prunes
  // nothing either way.
  test("keeps the Oxlint packages when switching to Bun and back", () => {
    expect(dependencyNamesByLinter.bun).toEqual(dependencyNamesByLinter.oxlint);
  });

  test("pins every package instead of installing latest", () => {
    const versions = [
      ...Object.values(eslintCoreDevDependencies),
      ...Object.values(eslintFrameworkDevDependencies).flatMap((dependencies) =>
        Object.values(dependencies)
      ),
      ...Object.values(eslintOptInDevDependencies).flatMap((dependencies) =>
        Object.values(dependencies)
      ),
    ];

    expect(versions).not.toContain("latest");
  });

  test("prunes what oxfmt needs for a framework when switching off Oxlint", () => {
    const names = Object.values(oxfmtFrameworkDevDependencies).flatMap(
      (dependencies) => Object.keys(dependencies ?? {})
    );

    expect(names).toContain("@astrojs/compiler-rs");

    for (const name of names) {
      expect(dependencyNamesByLinter.oxlint.has(name)).toBe(true);
    }
  });

  test("installs the NestJS plugin with the nestjs preset", () => {
    expect(Object.keys(eslintFrameworkDevDependencies.nestjs)).toContain(
      "@darraghor/eslint-plugin-nestjs-typed"
    );
  });
});

const manifestSchema = z.looseObject({
  dependencies: z.record(z.string(), z.string()).optional(),
  engines: z.looseObject({ node: z.string().optional() }).optional(),
  peerDependencies: z.record(z.string(), z.string()).optional(),
  version: z.string(),
});

// The manifest of a package installed for this workspace.
const installedManifest = (name: string) =>
  manifestSchema.parse(
    JSON.parse(
      readFile(
        path.join(import.meta.dir, "..", "node_modules", name, "package.json")
      )
    )
  );

describe("undeclaredPluginDependencies", () => {
  // Fails when a release declares the package itself. The plugin's entry can
  // go then, along with whatever only it needed.
  test("lists only packages the plugin still leaves out of its dependencies", () => {
    for (const [plugin, required] of undeclaredPluginDependencies) {
      const { dependencies, peerDependencies } = installedManifest(plugin);

      for (const name of Object.keys(required)) {
        expect(dependencies?.[name]).toBeUndefined();
        expect(peerDependencies?.[name]).toBeUndefined();
      }
    }
  });

  test("are installed along with an Oxlint JS plugin that needs them", () => {
    expect(
      Object.keys(oxlintJsPluginDevDependencies("eslint-plugin-drizzle"))
    ).toEqual(["eslint-plugin-drizzle", "@typescript-eslint/utils"]);
    expect(
      Object.keys(oxlintJsPluginDevDependencies("eslint-plugin-playwright"))
    ).toEqual(["eslint-plugin-playwright"]);
  });
});

const excludesTypescript = (name: string, version: string): boolean => {
  const range = installedManifest(name).peerDependencies?.typescript;

  return range !== undefined && !Bun.semver.satisfies(version, range);
};

describe("typescriptPeerOverridePackages", () => {
  // ESLint setups can't move to TypeScript 7 yet whatever npm says, because
  // typescript-eslint doesn't run on it. Oxlint setups can.
  test("lists every package whose typescript peer range excludes a TypeScript its setup runs on", () => {
    const oxlintNames = oxlintJsPlugins
      .filter(isOxlintNpmJsPlugin)
      .flatMap((jsPlugin) =>
        Object.keys(oxlintJsPluginDevDependencies(jsPlugin))
      );

    const eslintNames = [
      ...Object.keys(eslintCoreDevDependencies),
      ...Object.values(eslintFrameworkDevDependencies).flatMap((deps) =>
        Object.keys(deps)
      ),
    ];

    const behind = new Set([
      ...oxlintNames.filter((name) => excludesTypescript(name, "7.0.0")),
      ...[...oxlintNames, ...eslintNames].filter((name) =>
        excludesTypescript(name, "5.9.3")
      ),
    ]);

    expect([...behind].toSorted()).toEqual(
      [...typescriptPeerOverridePackages].toSorted()
    );
  });

  test("picks the listed packages out of name@version specs", () => {
    expect(
      typescriptPeerOverridesFor([
        "eslint-plugin-drizzle@^0.2.3",
        "@typescript-eslint/utils@^8.75.0",
        "@typescript-eslint/parser@^8.75.0",
        "@vitest/eslint-plugin@^1.6.28",
      ])
    ).toEqual(["@typescript-eslint/utils", "@vitest/eslint-plugin"]);
  });
});

describe("eslintPeerOverridePackages", () => {
  test("lists every ESLint plugin whose eslint peer range excludes the ESLint init installs", () => {
    const eslintVersion = installedManifest("eslint").version;

    const names = new Set([
      ...Object.keys(eslintCoreDevDependencies),
      ...Object.values(eslintFrameworkDevDependencies).flatMap((deps) =>
        Object.keys(deps)
      ),
    ]);

    const behind = [...names].filter((name) => {
      const range = installedManifest(name).peerDependencies?.eslint;

      return range !== undefined && !Bun.semver.satisfies(eslintVersion, range);
    });

    expect(behind.toSorted()).toEqual(
      [...eslintPeerOverridePackages].toSorted()
    );
  });

  test("eslintPluginTurboPeerRange matches eslint-plugin-turbo's turbo peer", () => {
    expect(
      installedManifest("eslint-plugin-turbo").peerDependencies?.turbo
    ).toBe(eslintPluginTurboPeerRange);
  });

  test("picks the listed packages out of name@version specs", () => {
    expect(
      eslintPeerOverridesFor([
        "eslint@^10.12.0",
        "eslint-plugin-jsx-a11y@^6.10.2",
        "eslint-plugin-react@^7.37.5",
        "eslint-plugin-react-hooks@^7.1.1",
      ])
    ).toEqual(["eslint-plugin-jsx-a11y", "eslint-plugin-react"]);
    expect(eslintPeerOverridesFor(["eslint-plugin-jsx-a11y"])).toEqual([
      "eslint-plugin-jsx-a11y",
    ]);
  });
});

// The lowest version of each Node line Ultracite's engines range allows: the
// one it names, and the first release of the LTS line after it.
const ENGINE_FLOOR_RE = /\d+\.\d+\.\d+/gu;

const nodeFloors = [
  ...(packageJson.engines.node.match(ENGINE_FLOOR_RE) ?? []),
  "24.0.0",
];

// Packages init installs whose own engines field asks for more than
// Ultracite's floor. Only ESLint setups install them, and they run on it: CI
// lints with every ESLint and Stylelint preset on each floor. Ultracite
// doesn't declare what they do, because npm quietly gives a project below
// `engines` an old Ultracite release instead, whichever linter it uses.
const enginesAllowlist = {
  "@darraghor/eslint-plugin-nestjs-typed": "needs Node 24",
  "@react-native/eslint-plugin": "needs Node 24.3 on that line",
  "eslint-plugin-astro": "needs Node 22.22.3 or 24.16",
  "eslint-plugin-jsdoc": "needs Node 22.22.2 or 24.15",
  stylelint: "needs Node 22.22.2 or 24.15",
  "stylelint-config-standard": "needs Node 22.22.2 or 24.15",
} satisfies Record<string, string>;

describe("Node engines floor", () => {
  test("CI starts the built CLI on the lowest versions engines allows", () => {
    const workflow = readFile(
      path.join(
        import.meta.dir,
        "..",
        "..",
        "..",
        ".github",
        "workflows",
        "validate.yml"
      )
    );

    expect(nodeFloors.length).toBeGreaterThan(1);

    for (const floor of nodeFloors) {
      expect(Bun.semver.satisfies(floor, packageJson.engines.node)).toBe(true);
      expect(workflow).toContain(`node-version: ${floor}`);
    }
  });

  test("every package init installs supports the floor", () => {
    const names = new Set([
      "@biomejs/biome",
      ...Object.keys(eslintCoreDevDependencies),
      ...Object.values(eslintFrameworkDevDependencies).flatMap((deps) =>
        Object.keys(deps)
      ),
      ...Object.keys(OXLINT_TOOLCHAIN_DEV_DEPENDENCIES),
      ...Object.keys(OXLINT_JS_PLUGIN_DEV_DEPENDENCIES),
      ...Object.values(oxfmtFrameworkDevDependencies).flatMap((deps) =>
        Object.keys(deps ?? {})
      ),
    ]);

    const behind = [...names].filter((name) => {
      const range = installedManifest(name).engines?.node;

      return (
        range !== undefined &&
        nodeFloors.some((floor) => !Bun.semver.satisfies(floor, range))
      );
    });

    expect(biomeVersion).toBeDefined();
    expect(behind.toSorted()).toEqual(Object.keys(enginesAllowlist).toSorted());
  });
});
