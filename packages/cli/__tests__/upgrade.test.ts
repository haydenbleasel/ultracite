import { afterAll, describe, expect, mock, spyOn, test } from "bun:test";
import path from "node:path";
import process from "node:process";

import * as nypm from "nypm";

import * as doctorModule from "../src/commands/doctor";
import type { DiagnosticCheck } from "../src/commands/doctor";
import * as configResolution from "../src/config-resolution";
import type { InstalledPackage } from "../src/config-resolution";
import {
  biomeVersion,
  OXLINT_JS_PLUGIN_DEV_DEPENDENCIES,
  OXLINT_TOOLCHAIN_DEV_DEPENDENCIES,
} from "../src/dependencies";
import * as biomeLinter from "../src/linters/biome";
import * as oxlintLinter from "../src/linters/oxlint";
import type { VitePlusSetup } from "../src/linters/vite-plus-config";
import * as schemas from "../src/schemas";
import * as upgradeAgent from "../src/upgrade-agent";
import * as upgradeGuides from "../src/upgrade-guides";
import type { UpgradeGuide } from "../src/upgrade-guides";
import * as utils from "../src/utils";
import { mockFileSystem, restoreFileSystemMock } from "./mock-fs";

// mock.module rewrites a module's live bindings, so the namespace imports
// above turn into the stubs the moment they're mocked. Snapshot the exports
// as they are when this file loads — before any of its mocks — so afterAll
// can put the modules back exactly as it found them.
const realNypm = { ...nypm };
const realDoctor = { ...doctorModule };
const realConfigResolution = { ...configResolution };
const realOxlintLinter = { ...oxlintLinter };
const realBiomeLinter = { ...biomeLinter };
const realSchemas = { ...schemas };
const realUtils = { ...utils };
const realUpgradeAgent = { ...upgradeAgent };
const realUpgradeGuides = { ...upgradeGuides };

const noop = () => {
  // intentionally empty mock
};

const warn = mock((_message: string) => {
  // intentionally empty mock
});

const info = mock((_message: string) => {
  // intentionally empty mock
});

mock.module("@clack/prompts", () => ({
  intro: mock(noop),
  log: {
    error: mock(noop),
    info,
    success: mock(noop),
    warn,
  },
  outro: mock(noop),
  spinner: mock(() => ({
    error: mock(noop),
    message: mock(noop),
    start: mock(noop),
    stop: mock(noop),
  })),
}));

const DEFAULT_BIN = { ultracite: "dist/index.js" };

const installed = (
  version: string,
  bin: Record<string, string> = DEFAULT_BIN
): InstalledPackage => ({
  dir: "/project/node_modules/ultracite",
  manifest: { bin, version },
});

const passingCheck: DiagnosticCheck = {
  message: "ok",
  name: "check",
  status: "pass",
};

const failingCheck: DiagnosticCheck = {
  message: "bad",
  name: "check",
  status: "fail",
};

// The running CLI's own version — the hand-off compares against it.
const { default: packageJson } = await import("../package.json");
const { version: runningVersion } = packageJson;

// mock.module is process-wide and survives mock.restore(), so put every
// module this file mocks back once it's done — otherwise the doctor and
// initialize suites see these stubs.
afterAll(() => {
  mock.module("nypm", () => realNypm);
  mock.module("../src/spawn-sync", () => ({
    spawnSync: globalThis.__realSpawnSync,
  }));
  mock.module("../src/utils", () => realUtils);
  mock.module("../src/config-resolution", () => realConfigResolution);
  mock.module("../src/schemas", () => realSchemas);
  mock.module("../src/linters/oxlint", () => realOxlintLinter);
  mock.module("../src/linters/biome", () => realBiomeLinter);
  mock.module("../src/commands/doctor", () => realDoctor);
  mock.module("../src/upgrade-agent", () => realUpgradeAgent);
  mock.module("../src/upgrade-guides", () => realUpgradeGuides);
});

const v7Guide: UpgradeGuide = {
  content: "# Upgrading to Ultracite v7",
  path: "skills/ultracite/references/upgrades/v7.md",
  version: 7,
};

interface Harness {
  addDevDependency: ReturnType<typeof mock>;
  addEslintPeerOverrides: ReturnType<typeof mock>;
  addMissingOxlintEnv: ReturnType<typeof mock>;
  findInstalledPackage: ReturnType<typeof mock>;
  migrateWithAgent: ReturnType<typeof mock>;
  spawnSync: ReturnType<typeof mock>;
  steps: string[];
}

interface SetupOptions {
  checks?: DiagnosticCheck[];
  /** The Oxlint config upgrade adds `env` to, when one lacks it. */
  envConfig?: string | null;
  /** The Biome config upgrade sets the classic JSX runtime in. */
  jsxRuntimeConfig?: string | null;
  /** What every install rejects with, when installs should fail. */
  installError?: Error;
  linter?: string | null;
  /** Guides the agent leaves undone. */
  leftAfterAgent?: UpgradeGuide[];
  /** Guides the project needs before the configuration step. */
  pending?: UpgradeGuide[];
  projectDependencies?: Record<string, string>;
  versions?: (InstalledPackage | null)[];
  vitePlus?: VitePlusSetup;
}

const setup = (options: SetupOptions = {}): Harness => {
  const {
    checks = [passingCheck],
    envConfig = null,
    installError,
    jsxRuntimeConfig = null,
    leftAfterAgent = [],
    linter = "biome",
    pending = [],
    projectDependencies = {},
    versions = [],
    vitePlus,
  } = options;

  warn.mockClear();

  const migrateWithAgent = mock(() =>
    Promise.resolve({ failure: null, remaining: leftAfterAgent })
  );

  mock.module("../src/upgrade-guides", () => ({
    ...realUpgradeGuides,
    findPendingGuides: mock(() => pending),
  }));
  mock.module("../src/upgrade-agent", () => ({
    ...realUpgradeAgent,
    migrateWithAgent,
  }));
  // Records the order of installs and package.json override edits.
  const steps: string[] = [];

  const addDevDependency = mock((packages: string[]) => {
    steps.push(`install ${packages.join(" ")}`);

    return installError ? Promise.reject(installError) : Promise.resolve();
  });

  const addEslintPeerOverrides = mock((names: readonly string[]) => {
    steps.push(`overrides ${names.join(" ")}`);

    return Promise.resolve();
  });

  const addTypescriptPeerOverrides = mock((names: readonly string[]) => {
    if (names.length > 0) {
      steps.push(`typescript overrides ${names.join(" ")}`);
    }

    return Promise.resolve();
  });

  const spawnSync = mock(() => ({ status: 0 }));
  const findInstalledPackage = mock((): InstalledPackage | null => null);

  for (const version of versions) {
    findInstalledPackage.mockReturnValueOnce(version);
  }

  mock.module("nypm", () => ({
    addDevDependency,
    detectPackageManager: mock(() =>
      Promise.resolve({ command: "npm", name: "npm", warnings: [] })
    ),
  }));
  mock.module("../src/spawn-sync", () => ({ spawnSync }));
  mock.module("../src/utils", () => ({
    ...realUtils,
    addEslintPeerOverrides,
    addTypescriptPeerOverrides,
    detectLinter: mock(() => linter),
    exists: mock(() => true),
  }));
  mock.module("../src/config-resolution", () => ({
    ...realConfigResolution,
    detectToolchain: vitePlus
      ? () => ({ linter: "oxlint", vitePlus })
      : realConfigResolution.detectToolchain,
    findInstalledPackage,
  }));
  mock.module("../src/schemas", () => ({
    ...realSchemas,
    readPackageJson: mock(() =>
      Promise.resolve({ devDependencies: projectDependencies })
    ),
  }));

  const addMissingOxlintEnv = mock((_options?: { bun?: boolean }) =>
    Promise.resolve(envConfig)
  );

  mock.module("../src/linters/oxlint", () => ({
    ...realOxlintLinter,
    addMissingOxlintEnv,
  }));
  mock.module("../src/linters/biome", () => ({
    ...realBiomeLinter,
    addMissingBiomeJsxRuntime: mock(() => Promise.resolve(jsxRuntimeConfig)),
  }));
  mock.module("../src/commands/doctor", () => ({
    ...realDoctor,
    reportDiagnostics: mock(() => ({
      failCount: checks.filter((c) => c.status === "fail").length,
      passCount: checks.filter((c) => c.status === "pass").length,
      warnCount: 0,
    })),
    runDiagnostics: mock(() => checks),
  }));

  return {
    addDevDependency,
    addEslintPeerOverrides,
    addMissingOxlintEnv,
    findInstalledPackage,
    migrateWithAgent,
    spawnSync,
    steps,
  };
};

const loadUpgrade = async () => {
  const module = await import("../src/commands/upgrade");

  return module;
};

const hasStorybook = (packages: string[]): boolean =>
  packages.some((pkg) => pkg.startsWith("storybook@"));

describe("getToolchainPackages", () => {
  test("Vite+ upgrades only Oxc tools declared by the project", async () => {
    const { getToolchainPackages } = await loadUpgrade();

    expect(
      getToolchainPackages("oxlint", new Set(["vite-plus"]), new Set(), true)
    ).toEqual([]);
    expect(
      getToolchainPackages(
        "oxlint",
        new Set(["vite-plus", "oxlint"]),
        new Set(),
        true
      )
    ).toEqual([`oxlint@${OXLINT_TOOLCHAIN_DEV_DEPENDENCIES.oxlint}`]);
  });

  test("biome installs the pinned Biome release", async () => {
    const { getToolchainPackages } = await loadUpgrade();

    expect(getToolchainPackages("biome", new Set())).toEqual([
      `@biomejs/biome@${biomeVersion}`,
    ]);
  });

  test("eslint installs the core set plus framework plugins the project already uses", async () => {
    const { getToolchainPackages } = await loadUpgrade();

    const packages = getToolchainPackages(
      "eslint",
      new Set(["eslint-plugin-react", "react"])
    );

    expect(packages).toContain("eslint@^10.9.0");
    expect(packages).toContain("prettier@^3.5.3");
    expect(packages).toContain("stylelint@^18.0.0");
    // The Stylelint preset loads these two by name from the project.
    expect(packages).toContain("stylelint-config-standard@^41.1.0");
    expect(packages).toContain("stylelint-order@^9.0.0");
    expect(
      packages.some((pkg) =>
        pkg.startsWith("stylelint-config-idiomatic-order@")
      )
    ).toBe(false);
    // Newer presets can require plugins an older setup never installed.
    expect(packages.some((pkg) => pkg.startsWith("eslint-plugin-jsdoc@"))).toBe(
      true
    );
    expect(packages.some((pkg) => pkg.startsWith("eslint-plugin-react@"))).toBe(
      true
    );
    // Framework plugins the project never opted into are left alone.
    expect(packages.some((pkg) => pkg.startsWith("eslint-plugin-vue@"))).toBe(
      false
    );
  });

  test("eslint leaves a project's own storybook alone unless it lints with the plugin", async () => {
    const { getToolchainPackages } = await loadUpgrade();

    expect(
      hasStorybook(getToolchainPackages("eslint", new Set(["storybook"])))
    ).toBe(false);
    expect(
      hasStorybook(
        getToolchainPackages(
          "eslint",
          new Set(["storybook", "eslint-plugin-storybook"])
        )
      )
    ).toBe(true);
    expect(
      hasStorybook(
        getToolchainPackages("eslint", new Set(), new Set(["storybook"]))
      )
    ).toBe(true);
  });

  test("eslint installs the plugins of every framework preset the config imports", async () => {
    const { getToolchainPackages } = await loadUpgrade();

    const packages = getToolchainPackages(
      "eslint",
      new Set(),
      new Set(["nestjs"])
    );

    expect(
      packages.some((pkg) =>
        pkg.startsWith("@darraghor/eslint-plugin-nestjs-typed@")
      )
    ).toBe(true);
    expect(packages.some((pkg) => pkg.startsWith("eslint-plugin-vue@"))).toBe(
      false
    );
  });

  test("eslint adds the Vue accessibility plugin to a project that imports the vue preset", async () => {
    const { getToolchainPackages } = await loadUpgrade();

    // The project has eslint-plugin-vue from an earlier release, and not the
    // accessibility plugin the vue preset loads now.
    const packages = getToolchainPackages(
      "eslint",
      new Set(["eslint-plugin-vue"]),
      new Set(["vue"])
    );

    expect(
      packages.some((pkg) =>
        pkg.startsWith("eslint-plugin-vuejs-accessibility@")
      )
    ).toBe(true);
  });

  test("eslint adds the Angular template plugin and parser to a project that imports the angular preset", async () => {
    const { getToolchainPackages } = await loadUpgrade();

    // The project has @angular-eslint/eslint-plugin from an earlier release,
    // and neither package the angular preset loads for templates now.
    const packages = getToolchainPackages(
      "eslint",
      new Set(["@angular-eslint/eslint-plugin"]),
      new Set(["angular"])
    );

    expect(
      packages.some((pkg) =>
        pkg.startsWith("@angular-eslint/eslint-plugin-template@")
      )
    ).toBe(true);
    expect(
      packages.some((pkg) => pkg.startsWith("@angular-eslint/template-parser@"))
    ).toBe(true);
  });

  test("eslint adds the JSX accessibility plugin to a project that imports the solid or qwik preset", async () => {
    const { getToolchainPackages } = await loadUpgrade();

    // The project has its framework's plugin from an earlier release, and
    // not eslint-plugin-jsx-a11y, which the solid and qwik presets load now.
    for (const [framework, plugin] of [
      ["solid", "eslint-plugin-solid"],
      ["qwik", "eslint-plugin-qwik"],
    ]) {
      const packages = getToolchainPackages(
        "eslint",
        new Set([plugin]),
        new Set([framework])
      );

      expect(
        packages.some((pkg) => pkg.startsWith("eslint-plugin-jsx-a11y@"))
      ).toBe(true);
    }
  });

  test("oxlint tracks latest and bumps opted-in extras only", async () => {
    const { getToolchainPackages } = await loadUpgrade();

    const packages = getToolchainPackages(
      "oxlint",
      new Set([
        "eslint-plugin-jsdoc",
        "eslint-plugin-sonarjs",
        "eslint-plugin-tsdoc",
        "oxlint-tsgolint",
      ])
    );

    expect(packages).toContain(
      `oxlint@${OXLINT_TOOLCHAIN_DEV_DEPENDENCIES.oxlint}`
    );
    expect(packages).toContain(
      `oxfmt@${OXLINT_TOOLCHAIN_DEV_DEPENDENCIES.oxfmt}`
    );
    expect(packages).toContain(
      `oxlint-tsgolint@${OXLINT_TOOLCHAIN_DEV_DEPENDENCIES["oxlint-tsgolint"]}`
    );
    expect(
      packages.some((pkg) => pkg.startsWith("eslint-plugin-sonarjs@"))
    ).toBe(true);
    expect(packages.some((pkg) => pkg.startsWith("eslint-plugin-jsdoc@"))).toBe(
      true
    );
    expect(packages.some((pkg) => pkg.startsWith("eslint-plugin-tsdoc@"))).toBe(
      true
    );
    expect(
      packages.some((pkg) => pkg.startsWith("eslint-plugin-github@"))
    ).toBe(false);
  });

  test("oxlint re-pins the Astro compiler oxfmt uses when the project has it", async () => {
    const { getToolchainPackages } = await loadUpgrade();

    const withCompiler = getToolchainPackages(
      "oxlint",
      new Set(["@astrojs/compiler-rs"])
    );

    const without = getToolchainPackages("oxlint", new Set());

    expect(
      withCompiler.some((pkg) => pkg.startsWith("@astrojs/compiler-rs@"))
    ).toBe(true);
    expect(without.some((pkg) => pkg.startsWith("@astrojs/compiler-rs@"))).toBe(
      false
    );
  });

  // Bun isn't an npm package, and oxlint and oxfmt are only there for the
  // editor extensions, so nothing is added that the project doesn't have.
  test("bun refreshes only the packages the project already has", async () => {
    const { getToolchainPackages } = await loadUpgrade();

    expect(getToolchainPackages("bun", new Set())).toEqual([]);
    expect(
      getToolchainPackages(
        "bun",
        new Set(["eslint-plugin-sonarjs", "oxfmt", "oxlint"])
      )
    ).toEqual([
      `oxfmt@${OXLINT_TOOLCHAIN_DEV_DEPENDENCIES.oxfmt}`,
      `oxlint@${OXLINT_TOOLCHAIN_DEV_DEPENDENCIES.oxlint}`,
      expect.stringMatching(/^eslint-plugin-sonarjs@/u),
    ]);
  });

  // `init --linter bun --type-aware` with an editor installs oxlint-tsgolint
  // for the editor's type-aware rules. Left behind, it runs against an
  // Oxlint newer than the one it was released with.
  test("bun keeps an installed oxlint-tsgolint in step with oxlint", async () => {
    const { getToolchainPackages } = await loadUpgrade();

    expect(
      getToolchainPackages(
        "bun",
        new Set(["oxfmt", "oxlint", "oxlint-tsgolint"])
      )
    ).toEqual([
      `oxfmt@${OXLINT_TOOLCHAIN_DEV_DEPENDENCIES.oxfmt}`,
      `oxlint@${OXLINT_TOOLCHAIN_DEV_DEPENDENCIES.oxlint}`,
      `oxlint-tsgolint@${OXLINT_TOOLCHAIN_DEV_DEPENDENCIES["oxlint-tsgolint"]}`,
    ]);
  });
});

describe("upgrade", () => {
  test("fails when no linter configuration is detected", async () => {
    setup({ linter: null });
    const { upgrade } = await loadUpgrade();

    await expect(upgrade()).rejects.toThrow("No linter configuration found");
  });

  test("says so when it adds env to an Oxlint config", async () => {
    const harness = setup({
      envConfig: "oxlint.config.ts",
      linter: "oxlint",
      versions: [installed(runningVersion), installed(runningVersion)],
    });

    info.mockClear();

    const { upgrade } = await loadUpgrade();

    await expect(upgrade({ pm: "npm" })).resolves.toBe(0);
    expect(harness.addMissingOxlintEnv.mock.calls).toEqual([[{ bun: false }]]);
    expect(
      info.mock.calls.some(([message]) =>
        String(message).includes(
          "Added `env` to oxlint.config.ts. Oxlint doesn't inherit it"
        )
      )
    ).toBe(true);
  });

  // `bun lint` reads the same config and doesn't inherit `env` either. The
  // config stays a Bun one: its `defineConfig` import is what tells the two
  // providers apart.
  test("adds env to a Bun project's config as a Bun config", async () => {
    const harness = setup({
      envConfig: "oxlint.config.ts",
      linter: "bun",
      versions: [installed(runningVersion), installed(runningVersion)],
    });

    info.mockClear();

    const { upgrade } = await loadUpgrade();

    await expect(upgrade({ pm: "npm" })).resolves.toBe(0);
    expect(harness.addMissingOxlintEnv.mock.calls).toEqual([[{ bun: true }]]);
    expect(
      info.mock.calls.some(([message]) =>
        String(message).includes(
          "Added `env` to oxlint.config.ts. `bun lint` doesn't inherit it"
        )
      )
    ).toBe(true);
  });

  test("leaves env alone on a linter that doesn't read an Oxlint config", async () => {
    const harness = setup({
      envConfig: "oxlint.config.ts",
      versions: [installed(runningVersion), installed(runningVersion)],
    });

    const { upgrade } = await loadUpgrade();

    await expect(upgrade({ pm: "npm" })).resolves.toBe(0);
    expect(harness.addMissingOxlintEnv).not.toHaveBeenCalled();
  });

  test("says so when it sets the classic JSX runtime in a Biome config", async () => {
    setup({
      jsxRuntimeConfig: "biome.jsonc",
      versions: [installed(runningVersion), installed(runningVersion)],
    });
    info.mockClear();

    const { upgrade } = await loadUpgrade();

    await expect(upgrade({ pm: "npm" })).resolves.toBe(0);
    expect(
      info.mock.calls.some(([message]) =>
        String(message).includes(
          "Set `javascript.jsxRuntime` to `reactClassic` in biome.jsonc"
        )
      )
    ).toBe(true);
  });

  test("rejects an unsupported package manager", async () => {
    setup();
    const { upgrade } = await loadUpgrade();

    await expect(upgrade({ pm: "cargo" })).rejects.toThrow(
      'Unsupported package manager "cargo"'
    );
  });

  test("updates ultracite then syncs the toolchain when already on this release", async () => {
    const harness = setup({
      versions: [installed("7.4.2"), installed(runningVersion)],
    });

    const { upgrade } = await loadUpgrade();

    await expect(upgrade({ pm: "npm" })).resolves.toBe(0);

    expect(harness.addDevDependency).toHaveBeenCalledTimes(2);

    const [[selfPackages], [toolchainPackages]] =
      harness.addDevDependency.mock.calls;

    expect(selfPackages).toEqual(["ultracite@latest"]);
    expect(toolchainPackages).toEqual([`@biomejs/biome@${biomeVersion}`]);
    expect(harness.spawnSync).not.toHaveBeenCalled();
  });

  test("overrides the eslint peer of plugins behind ESLint 10 before installing on npm", async () => {
    const harness = setup({
      linter: "eslint",
      projectDependencies: {
        eslint: "^10.0.0",
        "eslint-plugin-react": "^7.0.0",
      },
      versions: [installed(runningVersion), installed(runningVersion)],
    });

    const { upgrade } = await loadUpgrade();

    await expect(upgrade({ pm: "npm" })).resolves.toBe(0);

    expect(harness.steps[0]).toBe("overrides eslint-plugin-react");
    expect(harness.steps[1]).toBe("install ultracite@latest");
    expect(harness.steps[2]).toBe("overrides eslint-plugin-react");
    expect(harness.steps[3]).toStartWith("install ");
  });

  test("reinstalls the JS plugins the Oxlint config loads, even when package.json doesn't list them", async () => {
    // The react-doctor CLI brings in its own oxlint-plugin-react-doctor, so
    // the project's package.json doesn't name it.
    const harness = setup({
      linter: "oxlint",
      versions: [installed(runningVersion), installed(runningVersion)],
    });

    mockFileSystem({
      [path.join(process.cwd(), "oxlint.config.ts")]: [
        'import core from "ultracite/oxlint/core";',
        'import jsPlugins from "ultracite/oxlint/js-plugins";',
      ].join("\n"),
    });

    try {
      const { upgrade } = await loadUpgrade();

      await expect(upgrade({ pm: "pnpm" })).resolves.toBe(0);
    } finally {
      restoreFileSystemMock();
    }

    const [, [toolchainPackages]] = harness.addDevDependency.mock.calls;

    expect(toolchainPackages).toEqual(
      expect.arrayContaining([
        `oxlint-plugin-react-doctor@${OXLINT_JS_PLUGIN_DEV_DEPENDENCIES["oxlint-plugin-react-doctor"]}`,
        `eslint-plugin-github@${OXLINT_JS_PLUGIN_DEV_DEPENDENCIES["eslint-plugin-github"]}`,
        `eslint-plugin-sonarjs@${OXLINT_JS_PLUGIN_DEV_DEPENDENCIES["eslint-plugin-sonarjs"]}`,
      ])
    );
    // The documentation plugins aren't part of the full preset.
    expect(
      toolchainPackages.some((pkg: string) =>
        pkg.startsWith("eslint-plugin-jsdoc@")
      )
    ).toBe(false);
  });

  test("reinstalls the JS plugins a Bun config loads, even when package.json doesn't list them", async () => {
    const harness = setup({
      linter: "bun",
      versions: [installed(runningVersion), installed(runningVersion)],
    });

    mockFileSystem({
      [path.join(process.cwd(), "oxlint.config.ts")]: [
        'import { defineConfig } from "ultracite/bun";',
        'import core from "ultracite/oxlint/core";',
        'import { selectJsPlugins } from "ultracite/oxlint/js-plugins";',
        'const jsPlugins = selectJsPlugins(["react-doctor"]);',
      ].join("\n"),
    });

    try {
      const { upgrade } = await loadUpgrade();

      await expect(upgrade({ pm: "pnpm" })).resolves.toBe(0);
    } finally {
      restoreFileSystemMock();
    }

    const [, [toolchainPackages]] = harness.addDevDependency.mock.calls;

    expect(toolchainPackages).toEqual([
      `oxlint-plugin-react-doctor@${OXLINT_JS_PLUGIN_DEV_DEPENDENCIES["oxlint-plugin-react-doctor"]}`,
    ]);
  });

  test.each(["oxlint", "bun"] as const)(
    "installs what eslint-plugin-drizzle requires on %s, overriding its typescript peer on npm",
    async (linter) => {
      const harness = setup({
        linter,
        projectDependencies: { "eslint-plugin-drizzle": "^0.2.3" },
        versions: [installed(runningVersion), installed(runningVersion)],
      });

      const { upgrade } = await loadUpgrade();

      await expect(upgrade({ pm: "npm" })).resolves.toBe(0);

      const [, [toolchainPackages]] = harness.addDevDependency.mock.calls;

      expect(toolchainPackages).toContain(
        `eslint-plugin-drizzle@${packageJson.devDependencies["eslint-plugin-drizzle"]}`
      );
      expect(toolchainPackages).toContain(
        `@typescript-eslint/utils@${packageJson.devDependencies["@typescript-eslint/utils"]}`
      );
      expect(harness.steps.at(-2)).toBe(
        "typescript overrides @typescript-eslint/utils"
      );
    }
  );

  test("leaves overrides alone on package managers that only warn about peers", async () => {
    const harness = setup({
      linter: "eslint",
      projectDependencies: { "eslint-plugin-react": "^7.0.0" },
      versions: [installed(runningVersion), installed(runningVersion)],
    });

    const { upgrade } = await loadUpgrade();

    await expect(upgrade({ pm: "pnpm" })).resolves.toBe(0);

    expect(harness.addEslintPeerOverrides).not.toHaveBeenCalled();
  });

  test("hands off to a newer installed CLI so it syncs with its own pins", async () => {
    const harness = setup({
      versions: [installed("7.4.2"), installed("99.0.0")],
    });

    const { upgrade } = await loadUpgrade();

    await expect(upgrade({ pm: "npm" })).resolves.toBe(0);

    // Only the self-update ran here; the toolchain sync is the child's job.
    expect(harness.addDevDependency).toHaveBeenCalledTimes(1);
    expect(harness.spawnSync).toHaveBeenCalledTimes(1);
    const [[command, args, options]] = harness.spawnSync.mock.calls;
    expect(command).toBe(process.execPath);
    expect(args).toEqual([
      path.join("/project/node_modules/ultracite", "dist/index.js"),
      "upgrade",
      "--skip-self",
      "--pm",
      "npm",
    ]);
    expect(options).toEqual({ stdio: "inherit" });
  });

  test("lets the handed-off CLI detect the package manager when --pm wasn't passed", async () => {
    const harness = setup({
      versions: [installed("7.4.2"), installed("99.0.0")],
    });

    const { upgrade } = await loadUpgrade();

    await expect(upgrade()).resolves.toBe(0);

    const [[, args]] = harness.spawnSync.mock.calls;
    expect(args).toEqual([
      path.join("/project/node_modules/ultracite", "dist/index.js"),
      "upgrade",
      "--skip-self",
    ]);
  });

  test("carries the handed-off CLI's exit code", async () => {
    const harness = setup({
      versions: [installed("7.4.2"), installed("99.0.0")],
    });

    harness.spawnSync.mockReturnValue({ status: 1 });
    const { upgrade } = await loadUpgrade();

    await expect(upgrade({ pm: "npm" })).resolves.toBe(1);
  });

  test("falls back to syncing locally when the installed CLI has no binary", async () => {
    const harness = setup({
      versions: [installed("7.4.2"), installed("99.0.0", {})],
    });

    const { upgrade } = await loadUpgrade();

    await upgrade({ pm: "npm" });

    expect(harness.spawnSync).not.toHaveBeenCalled();
    expect(harness.addDevDependency).toHaveBeenCalledTimes(2);
  });

  test("--skip-self only syncs the toolchain", async () => {
    const harness = setup({
      linter: "eslint",
      projectDependencies: { "eslint-plugin-react": "^7.0.0" },
    });

    const { upgrade } = await loadUpgrade();

    await upgrade({ pm: "npm", skipSelf: true });

    expect(harness.findInstalledPackage).not.toHaveBeenCalled();
    expect(harness.addDevDependency).toHaveBeenCalledTimes(1);
    const [[packages]] = harness.addDevDependency.mock.calls;
    expect(packages).toContain("eslint@^10.9.0");
    expect(
      packages.some((pkg: string) => pkg.startsWith("eslint-plugin-react@"))
    ).toBe(true);
  });

  test("fails when the post-upgrade diagnostics still fail", async () => {
    setup({ checks: [failingCheck], versions: [null, null] });
    const { upgrade } = await loadUpgrade();

    await expect(upgrade({ pm: "npm" })).rejects.toThrow(
      "Doctor checks failed"
    );
  });

  test("--version installs that release", async () => {
    const harness = setup({
      versions: [installed("7.4.2"), installed(runningVersion)],
    });

    const { upgrade } = await loadUpgrade();

    await expect(upgrade({ pm: "npm", version: "7" })).resolves.toBe(0);

    const [[selfPackages]] = harness.addDevDependency.mock.calls;
    expect(selfPackages).toEqual(["ultracite@7"]);
  });

  test("rejects a --version that isn't a release", async () => {
    const harness = setup();
    const { upgrade } = await loadUpgrade();

    await expect(
      upgrade({ pm: "npm", version: "7 --registry=https://example.com" })
    ).rejects.toThrow("isn't a version");
    expect(harness.addDevDependency).not.toHaveBeenCalled();
  });

  test("rejects a release that has no upgrade command, before installing anything", async () => {
    const harness = setup();
    const { upgrade } = await loadUpgrade();

    for (const version of ["7.10.0", "7.10", "6"]) {
      // oxlint-disable-next-line no-await-in-loop -- each rejection is asserted in turn
      await expect(upgrade({ pm: "npm", version })).rejects.toThrow(
        "releases before 7.11.0 have no `upgrade` command"
      );
    }

    expect(harness.addDevDependency).not.toHaveBeenCalled();
  });

  test("rejects --claude or --codex with a release before 8, before installing anything", async () => {
    const harness = setup();
    const { upgrade } = await loadUpgrade();

    await expect(
      upgrade({ agent: "claude", pm: "npm", version: "7" })
    ).rejects.toThrow("`--claude` needs Ultracite 8 or later");
    await expect(
      upgrade({ agent: "claude", pm: "npm", version: "v7" })
    ).rejects.toThrow("`--claude` needs Ultracite 8 or later");
    await expect(
      upgrade({ agent: "codex", pm: "npm", version: "7.12.4" })
    ).rejects.toThrow("`--codex` needs Ultracite 8 or later");
    expect(harness.addDevDependency).not.toHaveBeenCalled();
  });

  test("explains a failed install instead of throwing its stack", async () => {
    setup({
      installError: new Error(
        "`npm install -D ultracite@latest` failed.\n\nnpm error code ERESOLVE\nnpm error ERESOLVE could not resolve"
      ),
    });
    const { upgrade } = await loadUpgrade();

    const failure = upgrade({ pm: "npm" });

    await expect(failure).rejects.toBeInstanceOf(
      realConfigResolution.UltraciteSetupError
    );
    await expect(failure).rejects.toThrow("npm couldn't install the packages.");
    await expect(failure).rejects.toThrow("npm error code ERESOLVE");
    await expect(failure).rejects.toThrow("legacy-peer-deps=true");
    await expect(failure).rejects.toThrow("run `ultracite upgrade` again");
  });

  test("hands the agent to the installed CLI", async () => {
    const harness = setup({
      versions: [installed("7.4.2"), installed("99.0.0")],
    });

    const { upgrade } = await loadUpgrade();

    await expect(upgrade({ agent: "codex", pm: "npm" })).resolves.toBe(0);

    const handOff = harness.spawnSync.mock.calls.find(
      ([command]) => command === process.execPath
    );

    expect(handOff?.[1]).toEqual([
      path.join("/project/node_modules/ultracite", "dist/index.js"),
      "upgrade",
      "--skip-self",
      "--pm",
      "npm",
      "--codex",
    ]);
  });

  test("points at the guides when the configuration is out of date", async () => {
    const harness = setup({ pending: [v7Guide] });
    const { upgrade } = await loadUpgrade();

    await expect(upgrade({ pm: "npm", skipSelf: true })).resolves.toBe(0);

    expect(harness.migrateWithAgent).not.toHaveBeenCalled();
    expect(String(warn.mock.calls[0]?.[0])).toContain("--claude");
    expect(String(warn.mock.calls[0]?.[0])).toContain(
      "skills/ultracite/references/upgrades/v7.md"
    );
  });

  test("has the agent apply the guides", async () => {
    const harness = setup({ pending: [v7Guide] });
    const { upgrade } = await loadUpgrade();

    await expect(
      upgrade({ agent: "claude", pm: "npm", skipSelf: true })
    ).resolves.toBe(0);

    expect(harness.migrateWithAgent).toHaveBeenCalledWith("claude", {
      guides: [v7Guide],
      linter: "biome",
      version: runningVersion,
    });
  });

  test("fails when the agent leaves changes undone", async () => {
    setup({ leftAfterAgent: [v7Guide], pending: [v7Guide] });
    const { upgrade } = await loadUpgrade();

    await expect(
      upgrade({ agent: "claude", pm: "npm", skipSelf: true })
    ).rejects.toThrow(realDoctor.DOCTOR_FAILED);
  });
});

describe("upgrade in a workspace package", () => {
  test("moves to the folder that has the linter config", async () => {
    const root = path.dirname(process.cwd());
    const chdir = spyOn(process, "chdir").mockImplementation(() => {});

    setup({
      linter: "oxlint",
      versions: [installed(runningVersion), installed(runningVersion)],
    });
    mockFileSystem({ [path.join(root, "oxlint.config.ts")]: "" });

    try {
      const { upgrade } = await loadUpgrade();

      await expect(upgrade({ pm: "npm" })).resolves.toBe(0);
      expect(chdir.mock.calls).toEqual([[root]]);
    } finally {
      restoreFileSystemMock();
      chdir.mockRestore();
    }
  });

  // What `init --workspace-framework` writes: the package's own config, which
  // imports the root's.
  test.each([
    [
      "oxlint",
      "oxlint.config.ts",
      'import root from "../oxlint.config.ts";\nexport default { extends: [root] };',
    ],
    [
      "eslint",
      "eslint.config.mjs",
      'import root from "../eslint.config.mjs";\nexport default [...root];',
    ],
    ["biome", "biome.jsonc", '{ "root": false, "extends": "//" }'],
  ] as const)(
    "moves past a workspace's own %s config to the root's",
    async (linter, name, workspaceConfig) => {
      const root = path.dirname(process.cwd());
      const chdir = spyOn(process, "chdir").mockImplementation(() => {});

      setup({
        linter,
        versions: [installed(runningVersion), installed(runningVersion)],
      });
      mockFileSystem({
        [path.join(process.cwd(), name)]: workspaceConfig,
        [path.join(root, name)]:
          linter === "biome" ? "{}" : "export default [];",
      });

      try {
        const { upgrade } = await loadUpgrade();

        await expect(upgrade({ pm: "npm" })).resolves.toBe(0);
        expect(chdir.mock.calls).toEqual([[root]]);
      } finally {
        restoreFileSystemMock();
        chdir.mockRestore();
      }
    }
  );

  test("stays in the root when its config imports one from a folder below", async () => {
    const chdir = spyOn(process, "chdir").mockImplementation(() => {});

    setup({
      linter: "eslint",
      versions: [installed(runningVersion), installed(runningVersion)],
    });
    mockFileSystem({
      [path.join(process.cwd(), "eslint.config.mjs")]:
        'import base from "./tooling/eslint.config.mjs";\nexport default base;',
      [path.join(process.cwd(), "tooling", "eslint.config.mjs")]:
        "export default [];",
    });

    try {
      const { upgrade } = await loadUpgrade();

      await expect(upgrade({ pm: "npm" })).resolves.toBe(0);
      expect(chdir).not.toHaveBeenCalled();
    } finally {
      restoreFileSystemMock();
      chdir.mockRestore();
    }
  });

  test("moves to the folder that has the Vite+ config", async () => {
    const dir = path.dirname(process.cwd());
    const chdir = spyOn(process, "chdir").mockImplementation(() => {});

    const harness = setup({
      versions: [installed("8.3.1"), installed("99.0.0")],
      vitePlus: {
        configPath: path.join(dir, "vite.config.ts"),
        dir,
        fmt: true,
        lint: true,
      },
    });

    try {
      const { upgrade } = await loadUpgrade();

      await expect(upgrade({ pm: "npm" })).resolves.toBe(0);
      expect(chdir.mock.calls).toEqual([[dir]]);
      expect(harness.spawnSync).toHaveBeenCalledWith(
        process.execPath,
        expect.arrayContaining(["upgrade", "--skip-self"]),
        { stdio: "inherit" }
      );
    } finally {
      chdir.mockRestore();
    }
  });
});
