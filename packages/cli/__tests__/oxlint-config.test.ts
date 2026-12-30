import { describe, expect, setDefaultTimeout, test } from "bun:test";
/**
 * Oxlint config rule conflict tests
 *
 * These tests validate that mutually exclusive rules in oxlint configs are
 * not both enabled simultaneously. When two rules conflict, one must be
 * explicitly disabled.
 *
 * The core config also validates that it only contains rules from core plugins
 * (not jest, vitest, react, etc.) to prevent cross-plugin conflicts when
 * framework configs activate their plugins (#660).
 */
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync as _readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import type { OxfmtConfig } from "oxfmt";
import type { OxlintConfig, OxlintOverride } from "oxlint";

import oxfmtPreset from "../config/oxfmt/index.mjs";
import antiSlop from "../config/oxlint/anti-slop/index.mjs";
import corePreset from "../config/oxlint/core/index.mjs";
import drizzleJsPlugins from "../config/oxlint/drizzle/js-plugins/index.mjs";
import gdp from "../config/oxlint/gdp/index.mjs";
import jsPlugins, {
  selectJsPlugins,
} from "../config/oxlint/js-plugins/index.mjs";
import type { OxlintJsPluginName } from "../config/oxlint/js-plugins/index.mjs";
import landmines from "../config/oxlint/landmines/index.mjs";
import nextJsPlugins from "../config/oxlint/next/js-plugins/index.mjs";
import playwrightJsPlugins, {
  scopePlaywright,
} from "../config/oxlint/playwright/js-plugins/index.mjs";
import reactPreset from "../config/oxlint/react/index.mjs";
import shadcn from "../config/oxlint/shadcn/index.mjs";
import tanstackJsPlugins from "../config/oxlint/tanstack/js-plugins/index.mjs";
import vitestPreset from "../config/oxlint/vitest/index.mjs";
import packageJson from "../package.json";

// The test preload mocks node:fs (readFileSync returns "{}"), so read real
// declaration files through the unmocked readFileSync it stashes on
// globalThis, falling back to the import.
// SAFETY: preload.ts stashes the unmocked node:fs readFileSync on globalThis
// under this key before installing the fs mock.
const readFileSync =
  (globalThis as { __realReadFileSync?: typeof _readFileSync })
    .__realReadFileSync ?? _readFileSync;

// Many tests here spawn oxlint or load ESLint plugins in a subprocess, and a
// cold JS plugin load on a Windows runner comes close to Bun's 5s default.
// Fixture runs give up before the test does, so a hung oxlint fails naming
// its fixture rather than as a bare test timeout.
const SUBPROCESS_TIMEOUT_MS = 20_000;
const TEST_TIMEOUT_MS = 30_000;

setDefaultTimeout(TEST_TIMEOUT_MS);

const readOxlintConfig = async (name: string) => {
  const configPath = path.join(import.meta.dirname, `../config/oxlint/${name}`);
  const mod = await import(configPath);

  return mod.default;
};

type OxlintRuleSeverity = "error" | "warn" | "off";

// A rule's entry in a config: a severity, or a severity and its options.
type OxlintRuleSetting = NonNullable<OxlintConfig["rules"]>[string];

// The exit code is null when a signal ended the run.
const fixtureRuns = new Map<
  string,
  { exitCode: number | null; output: string }
>();

// Runs oxlint over a committed fixture using the fixture's entry config.
// oxlint resolves any JS plugin specifiers relative to the entry config's
// directory, which walks up to the repo's node_modules. Fixtures don't change
// during a run, so each fixture and target is linted once. An absolute target
// is linted where it is, with the fixture's config.
const runFixture = (fixture: string, target: string) => {
  const key = `${fixture}/${target}`;
  const cached = fixtureRuns.get(key);

  if (cached) {
    return cached;
  }

  const cliDir = path.join(import.meta.dirname, "..");
  const oxlintBin = path.join(cliDir, "node_modules/.bin/oxlint");
  const fixtureDir = path.join(import.meta.dirname, "fixtures", fixture);

  const result = Bun.spawnSync(
    [
      oxlintBin,
      "-c",
      path.join(fixtureDir, "entry.mjs"),
      "--format=unix",
      path.resolve(fixtureDir, target),
    ],
    { cwd: cliDir, timeout: SUBPROCESS_TIMEOUT_MS }
  );

  if (result.exitedDueToTimeout) {
    throw new Error(
      `oxlint did not finish linting fixtures/${key} within ${SUBPROCESS_TIMEOUT_MS}ms`
    );
  }

  const run = {
    exitCode: result.exitCode,
    output: result.stdout.toString() + result.stderr.toString(),
  };

  fixtureRuns.set(key, run);

  return run;
};

// Lints a fixture and returns oxlint's exit code, its combined output, and
// the basenames flagged by a given rule.
const lintFixture = (fixture: string, target = "src") => {
  const { exitCode, output } = runFixture(fixture, target);

  const flaggedBy = (rule: string) =>
    output
      .split("\n")
      .filter((line) => line.includes(rule))
      .map((line) => path.basename(line.split(":")[0] ?? ""))
      .toSorted();

  return { exitCode, flaggedBy, output };
};

// Every flag that makes oxlint write a fix: what `ultracite fix` passes, what
// `fix --unsafe` passes, and the one for suggestions.
const OXLINT_FIX_FLAGS = ["--fix", "--fix-dangerously", "--fix-suggestions"];

// Applies every kind of fix oxlint has to a copy of a fixture, and returns
// oxlint's output with what each file in `src` holds afterwards, by basename.
// The copy goes in the system temp directory with the fixture's tsconfig, so
// the type-aware rules run on it, and is linted with the fixture's entry
// config.
const fixFixtureCopy = async (fixture: string) => {
  const cliDir = path.join(import.meta.dirname, "..");
  const oxlintBin = path.join(cliDir, "node_modules/.bin/oxlint");
  const fixtureDir = path.join(import.meta.dirname, "fixtures", fixture);

  const copyDir = path.join(
    os.tmpdir(),
    `ultracite-${fixture}-${randomUUID()}`
  );

  const sources = [...new Bun.Glob("src/**/*").scanSync({ cwd: fixtureDir })];

  try {
    await Promise.all(
      ["tsconfig.json", ...sources].map((file) =>
        Bun.write(
          path.join(copyDir, file),
          Bun.file(path.join(fixtureDir, file))
        )
      )
    );

    const result = Bun.spawnSync(
      [
        oxlintBin,
        "-c",
        path.join(fixtureDir, "entry.mjs"),
        ...OXLINT_FIX_FLAGS,
        "--format=unix",
        path.join(copyDir, "src"),
      ],
      { cwd: cliDir, timeout: SUBPROCESS_TIMEOUT_MS }
    );

    if (result.exitedDueToTimeout) {
      throw new Error(
        `oxlint did not finish fixing a copy of fixtures/${fixture} within ${SUBPROCESS_TIMEOUT_MS}ms`
      );
    }

    const fixed = Object.fromEntries(
      await Promise.all(
        sources.map(
          async (file) =>
            [
              path.basename(file),
              await Bun.file(path.join(copyDir, file)).text(),
            ] as const
        )
      )
    );

    return {
      fixed,
      output: result.stdout.toString() + result.stderr.toString(),
    };
  } finally {
    await Bun.$`rm -rf ${copyDir}`.quiet();
  }
};

// The severity of a rule's entry, with or without options.
const severityOf = (setting: OxlintRuleSetting | undefined) =>
  Array.isArray(setting) ? setting[0] : setting;

const isEnabled = (rule: OxlintRuleSeverity | undefined) =>
  rule === "error" || rule === "warn";

const CORE_PLUGINS = [
  "eslint",
  "typescript",
  "unicorn",
  "oxc",
  "import",
  "jsdoc",
  "node",
  "promise",
];

// ESLint plugins bridged into the opt-in js-plugins preset via oxlint's JS
// plugin support. They are not part of oxlint's native rule catalog, so they
// are validated separately (against the plugin's own rule metadata) rather
// than against `oxlint --rules`.
const JS_PLUGINS = [
  { plugin: "eslint-plugin-github", prefix: "github" },
  { plugin: "eslint-plugin-jsdoc", prefix: "jsdoc-js" },
  { plugin: "eslint-plugin-sonarjs", prefix: "sonarjs" },
  { plugin: "eslint-plugin-tsdoc", prefix: "tsdoc" },
];

// Every rule the js-plugins preset can enable: the full preset's, plus the
// documentation override that only an explicit selection adds.
const readEverySelectableJsPluginRule = () => {
  const config = selectJsPlugins([
    "github",
    "jsdoc-js",
    "react-doctor",
    "sonarjs",
    "tsdoc",
  ]);

  return [
    ...Object.entries(config.rules ?? {}),
    ...(config.overrides ?? []).flatMap((override: OxlintOverride) =>
      Object.entries(override.rules ?? {})
    ),
  ];
};

const readDocumentationRules = (pluginNames: OxlintJsPluginName[]) =>
  selectJsPlugins(pluginNames).overrides?.find(
    (override: OxlintOverride) =>
      override.files?.includes("**/*.{ts,tsx,mts,cts}") &&
      Object.keys(override.rules ?? {}).some((rule) => rule.startsWith("jsdoc"))
  )?.rules;

const pluginRuleDeprecations = new Map<string, Record<string, boolean>>();

// Rule name → whether it's deprecated, read in a separate process: some
// plugins (eslint-plugin-jsdoc) read files while loading, which a node:fs
// mock leaked from another test file breaks.
const readPluginRuleDeprecations = (plugin: string) => {
  const cached = pluginRuleDeprecations.get(plugin);

  if (cached) {
    return cached;
  }

  const script = `const { default: plugin } = await import(${JSON.stringify(plugin)});
console.log(JSON.stringify(Object.fromEntries(Object.entries(plugin.rules).map(([name, rule]) => [name, Boolean(rule.meta?.deprecated)]))));`;

  const result = Bun.spawnSync([process.execPath, "-e", script], {
    cwd: path.join(import.meta.dirname, ".."),
  });

  // SAFETY: decoding the JSON object the script above prints.
  const deprecations = JSON.parse(result.stdout.toString()) as Record<
    string,
    boolean
  >;

  pluginRuleDeprecations.set(plugin, deprecations);

  return deprecations;
};

const DOCUMENTATION_DIAGNOSTIC_RE =
  /\[(?:Error|Warning)\/(?:jsdoc|jsdoc-js|tsdoc)\(/u;

interface OxlintRuleCatalogEntry {
  category: string;
  scope: string;
  type_aware: boolean;
  value: string;
}

let ruleCatalog: OxlintRuleCatalogEntry[] | undefined;

/**
 * Parse `oxlint --rules --format=json`, the rule catalog of the installed
 * oxlint. The plain markdown output of `--rules` is empty as of oxlint 1.72,
 * which made the previous text-parsing version of this helper silently
 * return nothing. The catalog doesn't change during a run, so it's read once.
 */
const readOxlintRuleCatalog = (): OxlintRuleCatalogEntry[] => {
  if (ruleCatalog) {
    return ruleCatalog;
  }

  // Bun.spawnSync rather than the ../src/spawn-sync adapter — several test
  // files install module-level mocks of that adapter which leak across files
  // when the suite runs without --isolate.
  //
  // Run from outside the repo with an absolute binary path so oxlint does not
  // walk up and auto-discover the repo's `oxlint.config.ts`, which the
  // config-independent catalog has no use for. The directory is a new, empty
  // one because `--rules` still walks the working directory for files: from
  // the system temp directory itself that took seconds.
  const { mkdtempSync, rmdirSync } = globalThis.__realFileSystem;
  const emptyDir = mkdtempSync(path.join(os.tmpdir(), "ultracite-rules-"));

  const oxlintBin = path.join(
    import.meta.dirname,
    "../node_modules/.bin/oxlint"
  );

  try {
    const result = Bun.spawnSync([oxlintBin, "--rules", "--format=json"], {
      cwd: emptyDir,
    });

    // SAFETY: decoding oxlint's own `--rules --format=json` output, whose
    // entries carry scope/value/category strings and a type_aware flag.
    const catalog = JSON.parse(
      result.stdout.toString()
    ) as OxlintRuleCatalogEntry[];

    ruleCatalog = catalog;

    return catalog;
  } finally {
    rmdirSync(emptyDir);
  }
};

// A rule's name in config files: "no-eval", "typescript/no-explicit-any".
// JSON scopes use underscores (react_perf); config prefixes use hyphens.
const configRuleName = (entry: OxlintRuleCatalogEntry) => {
  const plugin = entry.scope.replaceAll("_", "-");

  return plugin === "eslint" ? entry.value : `${plugin}/${entry.value}`;
};

/**
 * The non-nursery rules oxlint implements for specific plugins, by their
 * names in config files.
 */
const getOxlintRulesForPlugins = (plugins: string[]): string[] => {
  const rules: string[] = [];

  for (const entry of readOxlintRuleCatalog()) {
    if (entry.category === "nursery") {
      continue;
    }

    if (plugins.includes(entry.scope.replaceAll("_", "-"))) {
      rules.push(configRuleName(entry));
    }
  }

  if (rules.length === 0) {
    throw new Error(
      `oxlint --rules returned no rules for plugins: ${plugins.join(", ")}`
    );
  }

  return rules.toSorted();
};

/**
 * The rules that need type information, which oxlint only runs with
 * `options.typeAware` and oxlint-tsgolint.
 */
const getTypeAwareOxlintRules = (): Set<string> => {
  const rules = new Set(
    readOxlintRuleCatalog()
      .filter((entry) => entry.type_aware)
      .map(configRuleName)
  );

  if (rules.size === 0) {
    throw new Error("oxlint --rules returned no type-aware rules");
  }

  return rules;
};

// The files core's JavaScript override and the typed-javascript preset cover.
const JAVASCRIPT_FILES = ["**/*.{js,jsx,cjs,mjs}"];

const findJavaScriptOverride = (config: OxlintConfig) =>
  config.overrides?.find((override) =>
    override.files.includes(JAVASCRIPT_FILES[0] ?? "")
  );

/**
 * The type-aware rules core leaves on for JavaScript files: they work from
 * the types TypeScript infers, so untyped code can pass them. A type-aware
 * rule new to core goes here, or in core's JavaScript override if it reports
 * a value for being `any` or its only fix is a type annotation. One that
 * reports `any` values goes in the typed-javascript preset too. To tell
 * which, run it over fixtures/type-aware-javascript/src.
 */
const TYPE_AWARE_RULES_ON_JAVASCRIPT = [
  "typescript/await-thenable",
  "typescript/consistent-return",
  "typescript/consistent-type-exports",
  "typescript/dot-notation",
  "typescript/no-array-delete",
  "typescript/no-base-to-string",
  "typescript/no-confusing-void-expression",
  "typescript/no-deprecated",
  "typescript/no-duplicate-type-constituents",
  "typescript/no-floating-promises",
  "typescript/no-for-in-array",
  "typescript/no-generated-empty-object-type",
  "typescript/no-meaningless-void-operator",
  "typescript/no-misused-promises",
  "typescript/no-misused-spread",
  "typescript/no-mixed-enums",
  "typescript/no-redundant-type-constituents",
  "typescript/no-unnecessary-boolean-literal-compare",
  "typescript/no-unnecessary-qualifier",
  "typescript/no-unnecessary-template-expression",
  "typescript/no-unnecessary-type-arguments",
  "typescript/no-unnecessary-type-assertion",
  "typescript/no-unnecessary-type-conversion",
  "typescript/no-unnecessary-type-parameters",
  "typescript/no-unsafe-class-instance-assignment",
  "typescript/no-unsafe-enum-assignment",
  "typescript/no-unsafe-enum-comparison",
  "typescript/no-unsafe-type-assertion",
  "typescript/no-unsafe-unary-minus",
  "typescript/no-useless-default-assignment",
  "typescript/non-nullable-type-assertion-style",
  "typescript/only-throw-error",
  "typescript/prefer-find",
  "typescript/prefer-includes",
  "typescript/prefer-nullish-coalescing",
  "typescript/prefer-reduce-type-parameter",
  "typescript/prefer-regexp-exec",
  "typescript/prefer-return-this-type",
  "typescript/prefer-string-starts-ends-with",
  "typescript/promise-function-async",
  "typescript/related-getter-setter-pairs",
  "typescript/require-array-sort-compare",
  "typescript/require-await",
  "typescript/restrict-plus-operands",
  "typescript/restrict-template-expressions",
  "typescript/return-await",
  "typescript/strict-void-return",
  "typescript/switch-exhaustiveness-check",
  "typescript/unbound-method",
];

/**
 * The rules in core's JavaScript override that the typed-javascript preset
 * leaves off. JSDoc can satisfy them, but oxlint's fixes for them write
 * TypeScript syntax (`readonly`, `: unknown`) into the JavaScript file.
 */
const TYPESCRIPT_SYNTAX_FIX_RULES = [
  "typescript/prefer-readonly",
  "typescript/use-unknown-in-catch-callback-variable",
];

const FIXTURE_REPORT_RE =
  /^(?<file>.+):\d+:\d+: .*\[(?:Error|Warning)\/(?<plugin>[a-z_-]+)\((?<rule>[a-z-]+)\)\]$/u;

/**
 * The type-aware rules a fixture run reported, by the basename of the file
 * each was reported in. Files with no type-aware report are left out.
 */
const typeAwareReports = (output: string): Record<string, string[]> => {
  const typeAwareRules = getTypeAwareOxlintRules();
  const reports = new Map<string, Set<string>>();

  for (const line of output.split("\n")) {
    const { file, plugin, rule } = FIXTURE_REPORT_RE.exec(line)?.groups ?? {};
    const name = `${plugin?.replaceAll("_", "-")}/${rule}`;

    if (file !== undefined && typeAwareRules.has(name)) {
      const basename = path.basename(file);

      reports.set(basename, (reports.get(basename) ?? new Set()).add(name));
    }
  }

  return Object.fromEntries(
    [...reports]
      .map(([file, rules]) => [file, [...rules].toSorted()] as const)
      .toSorted(([left], [right]) => left.localeCompare(right))
  );
};

describe("oxlint package exports", () => {
  test("publishes typed oxlint subpath exports", () => {
    expect(packageJson.exports["./oxlint/*"]).toEqual({
      default: "./config/oxlint/*/index.mjs",
      types: "./config/oxlint/*/index.d.mts",
    });
  });

  test("ships declaration files for each oxlint config", () => {
    const oxlintConfigDirectory = path.join(
      import.meta.dirname,
      "../config/oxlint"
    );

    // Presets can nest one level deep (e.g. next/js-plugins).
    const configs = readdirSync(oxlintConfigDirectory, {
      recursive: true,
      withFileTypes: true,
    })
      .filter((entry) => entry.isFile() && entry.name === "index.mjs")
      .map((entry) => path.relative(oxlintConfigDirectory, entry.parentPath))
      .toSorted();

    const typedConfigs = configs.filter((config) => {
      const configFiles = readdirSync(path.join(oxlintConfigDirectory, config));

      return configFiles.includes("index.d.mts");
    });

    expect(typedConfigs).toEqual(configs);
  });

  test("js-plugins declaration needs no optional oxlint installation", () => {
    const declaration = readFileSync(
      path.join(import.meta.dirname, "../config/oxlint/js-plugins/index.d.mts"),
      "utf-8"
    );

    expect(declaration).not.toContain('from "oxlint"');
  });

  test("publishes typed oxfmt export", () => {
    expect(packageJson.exports["./oxfmt"]).toEqual({
      default: "./config/oxfmt/index.mjs",
      types: "./config/oxfmt/index.d.mts",
    });
  });

  test("ships oxfmt declaration file", () => {
    const oxfmtFiles = readdirSync(
      path.join(import.meta.dirname, "../config/oxfmt")
    );

    expect(oxfmtFiles).toContain("index.d.mts");
  });

  /**
   * scripts/generate-dts.ts infers each default export's type from the
   * preset, but named exports are declared by hand there, so they can
   * silently drift when a preset gains a runtime export — jsPluginSettings
   * was missing from the js-plugins declaration this way (#773).
   */
  test("declaration files declare every runtime export", async () => {
    const configDirectory = path.join(import.meta.dirname, "../config");
    const oxlintConfigDirectory = path.join(configDirectory, "oxlint");

    // Presets can nest one level deep (e.g. next/js-plugins).
    const presetDirectories = readdirSync(oxlintConfigDirectory, {
      recursive: true,
      withFileTypes: true,
    })
      .filter((entry) => entry.isFile() && entry.name === "index.mjs")
      .map((entry) => entry.parentPath)
      .toSorted();

    presetDirectories.push(path.join(configDirectory, "oxfmt"));

    const presets = await Promise.all(
      presetDirectories.map(async (presetDirectory) => ({
        exportNames: Object.keys(
          await import(path.join(presetDirectory, "index.mjs"))
        ),
        presetDirectory,
      }))
    );

    const declaredDefaultPattern = /^export default /mu;
    const missing: string[] = [];

    for (const { exportNames, presetDirectory } of presets) {
      const declaration = readFileSync(
        path.join(presetDirectory, "index.d.mts"),
        "utf-8"
      );

      for (const exportName of exportNames) {
        const declared =
          exportName === "default"
            ? declaredDefaultPattern.test(declaration)
            : new RegExp(
                `^export declare (?:const|function|let) ${exportName}\\b`,
                "mu"
              ).test(declaration);

        if (!declared) {
          missing.push(
            `${path.relative(configDirectory, presetDirectory)}: ${exportName}`
          );
        }
      }
    }

    expect(missing).toEqual([]);
  });

  /**
   * Generated configs spread these presets' jsPlugins onto the root config
   * (#784), so their declarations must type it as non-null: `bun run types`
   * fails here with TS2488 otherwise (#834), and the spreads throw at
   * runtime if a preset stops shipping jsPlugins.
   */
  test("presets that ship plugins declare jsPlugins as non-null", () => {
    const combined = [
      ...jsPlugins.jsPlugins,
      ...selectJsPlugins(["github"]).jsPlugins,
      ...shadcn.jsPlugins,
      ...landmines.jsPlugins,
      ...antiSlop.jsPlugins,
      ...drizzleJsPlugins.jsPlugins,
      ...gdp.jsPlugins,
      ...nextJsPlugins.jsPlugins,
      ...tanstackJsPlugins.jsPlugins,
    ];

    expect(combined.length).toBeGreaterThan(0);
  });

  /**
   * The declarations describe what each preset sets, so a config can spread
   * a preset's fields. `bun run types` fails here if a declaration widens
   * back to the generic config type, where every field is optional (#874).
   */
  test("declarations type the fields each preset sets", () => {
    const oxfmtConfig = {
      ...oxfmtPreset,
      sortImports: { ...oxfmtPreset.sortImports, newlinesBetween: false },
      sortTailwindcss: {
        ...oxfmtPreset.sortTailwindcss,
        functions: [...oxfmtPreset.sortTailwindcss.functions, "myCn"],
        stylesheet: "./app/globals.css",
      },
    } satisfies OxfmtConfig;

    const selected = selectJsPlugins(["github"]);

    const oxlintConfig = {
      env: { ...corePreset.env, node: true },
      extends: [corePreset, reactPreset, vitestPreset, selected],
      ignorePatterns: [...corePreset.ignorePatterns, "generated"],
      overrides: [
        ...corePreset.overrides,
        ...vitestPreset.overrides,
        ...selected.overrides,
      ],
      plugins: [...corePreset.plugins, ...reactPreset.plugins],
      rules: { ...corePreset.rules, ...reactPreset.rules, ...selected.rules },
      settings: { ...selected.settings },
    } satisfies OxlintConfig;

    expect(oxfmtConfig.sortTailwindcss.functions).toContain("myCn");
    expect(oxlintConfig.ignorePatterns).toContain("generated");
    expect(oxlintConfig.settings).toEqual(jsPlugins.settings);
  });
});

describe("oxlint core config", () => {
  /**
   * Core config must only contain rules from core plugins (#660).
   *
   * Previously, the core config used `categories: { correctness: "error", ... }` which
   * armed ALL rules across ALL plugins. These rules stayed inert until a framework config
   * activated their plugin — at which point non-core rules (jest, vitest, react, etc.)
   * would fire unexpectedly, causing cross-plugin conflicts.
   *
   * Now the core config explicitly lists rules for core plugins only.
   */
  // oxlint doesn't merge `env` from extended configs, so init re-declares
  // core's on the root config. Without it, no-implied-eval doesn't know
  // `setTimeout` is the browser global and reports nothing.
  test("reports string timers through the config init writes", () => {
    const { flaggedBy } = lintFixture("implied-eval", "sample.js");

    expect(flaggedBy("eslint(no-implied-eval)")).toEqual([
      "sample.js",
      "sample.js",
      "sample.js",
    ]);
  });

  test("does not use categories (uses explicit rules instead)", async () => {
    const config = await readOxlintConfig("core");
    expect(
      config.categories,
      "core config must not use categories — use explicit rules to avoid arming non-core plugin rules"
    ).toBeUndefined();
  });

  test("contains all non-nursery rules for core plugins", async () => {
    const expectedRules = getOxlintRulesForPlugins(CORE_PLUGINS);
    const config = await readOxlintConfig("core");
    const configRules = new Set(Object.keys(config.rules ?? {}).toSorted());

    const missingRules = expectedRules.filter((rule) => !configRules.has(rule));
    expect(
      missingRules,
      `Core config is missing ${missingRules.length} rules from core plugins: ${missingRules.join(", ")}`
    ).toEqual([]);
  });

  test("does not contain rules from non-core plugins", async () => {
    const config = await readOxlintConfig("core");
    const configRules = Object.keys(config.rules ?? {});

    // Also check overrides
    const overrideRules = (config.overrides ?? []).flatMap(
      (override: { rules?: Record<string, OxlintRuleSeverity> }) =>
        Object.keys(override.rules ?? {})
    );

    // The github/sonarjs JS-plugin rules live in the separate js-plugins
    // preset now, so core must contain only native core-plugin rules.
    const allowedPlugins = new Set(CORE_PLUGINS);
    const allRules = [...configRules, ...overrideRules];

    const nonCoreRules = allRules.filter((rule) => {
      const plugin = rule.includes("/") ? rule.split("/")[0] : "eslint";

      return !allowedPlugins.has(plugin);
    });

    expect(
      nonCoreRules,
      `Core config contains rules from non-core plugins: ${nonCoreRules.join(", ")}`
    ).toEqual([]);
  });

  // Regression guard for #805: Astro compiles frontmatter into a render
  // function, so a top-level `return` is valid there. The override lives in
  // core (not the astro preset) because oxlint lints `.astro` files by
  // default, so a core-only config hits the false positive too.
  test("disables prefer-module for Astro files", async () => {
    const config = await readOxlintConfig("core");

    const astroOverride = config.overrides?.find(
      (override: { files?: string[] }) => override.files?.includes("**/*.astro")
    );

    expect(astroOverride?.files).toEqual(["**/*.astro"]);
    expect(astroOverride?.rules?.["unicorn/prefer-module"]).toBe("off");
  });

  test("allows top-level returns in Astro frontmatter", () => {
    const { exitCode, output } = lintFixture(
      "astro-prefer-module",
      "src/response.astro"
    );

    expect(output).not.toContain("unicorn(prefer-module)");
    expect(exitCode).toBe(0);
  });

  // prefer-module has no option to allow only `return`, so turning it off
  // also drops its CommonJS checks; the override backfills those with rules
  // that do take options.
  test("still rejects CommonJS in Astro frontmatter", () => {
    const { flaggedBy } = lintFixture(
      "astro-prefer-module",
      "src/commonjs.astro"
    );

    expect(flaggedBy("import(no-commonjs)")).toEqual([
      "commonjs.astro",
      "commonjs.astro",
      "commonjs.astro",
    ]);
    expect(flaggedBy("eslint(no-restricted-globals)")).toEqual([
      "commonjs.astro",
      "commonjs.astro",
    ]);
  });

  // #851: the rule can't see parameter types, so it skips call arguments (a
  // required `T | undefined` parameter needs an explicit `undefined`) but
  // keeps its other checks.
  test("allows undefined arguments but still reports useless initializers", () => {
    const { flaggedBy } = lintFixture("useless-undefined");

    expect(flaggedBy("unicorn(no-useless-undefined)")).toEqual([
      "initializer.ts",
    ]);
  });

  // `fix` deletes an unused catch binding, so a rule that only looked at
  // clauses with one would stop reporting the lost error.
  test("reports a new error that loses the caught one, with or without a binding", () => {
    const { flaggedBy } = lintFixture("lost-causes");

    expect(flaggedBy("eslint(preserve-caught-error)")).toEqual([
      "no-parameter.ts",
      "unused-parameter.ts",
    ]);
  });

  // #854: prefer-await-to-then matches `.catch()` by name, so it flagged
  // Zod's parse fallback and is off. catch-or-return still reports a promise
  // chain that nothing handles.
  test("allows non-promise .catch() but reports unhandled promise chains", () => {
    const { flaggedBy } = lintFixture("promise-chains");

    expect(flaggedBy("promise(prefer-await-to-then)")).toEqual([]);
    expect(flaggedBy("promise(catch-or-return)")).toEqual(["unhandled.ts"]);
  });

  // `typeof import("x")` is the only way to type a lazily loaded module
  // without loading it, so `import()` type annotations are allowed. An import
  // used only as a type is still reported.
  test("allows import() type annotations but still reports a type-only import", () => {
    const { flaggedBy } = lintFixture("type-imports");

    expect(flaggedBy("typescript(consistent-type-imports)")).toEqual([
      "type-only.ts",
    ]);
  });

  // #890: an untyped parameter or `require()` result is `any`, so with
  // type-aware linting on the no-unsafe-* rules reported nearly every line
  // of plain JavaScript. Core turns off, for JavaScript files, the type-aware
  // rules untyped code can't pass, and leaves on the ones that work from
  // inferred types. Every type-aware rule core lists has to be on one side:
  // in core's JavaScript override or in TYPE_AWARE_RULES_ON_JAVASCRIPT.
  test("sorts every type-aware rule it lists into off or on for JavaScript", async () => {
    // SAFETY: readOxlintConfig returns an untyped module default, which is an
    // OxlintConfig for every preset in config/oxlint.
    const config = (await readOxlintConfig("core")) as OxlintConfig;
    const typeAwareRules = getTypeAwareOxlintRules();

    const listed = Object.keys(config.rules ?? {}).filter((rule) =>
      typeAwareRules.has(rule)
    );

    const offForJavaScript = Object.keys(
      findJavaScriptOverride(config)?.rules ?? {}
    );

    expect(offForJavaScript).toContain("typescript/no-unsafe-assignment");
    expect(TYPE_AWARE_RULES_ON_JAVASCRIPT).toContain(
      "typescript/no-floating-promises"
    );
    expect(
      [...offForJavaScript, ...TYPE_AWARE_RULES_ON_JAVASCRIPT].toSorted()
    ).toEqual(listed.toSorted());
  });

  test("turns those rules off for JavaScript files only", async () => {
    // SAFETY: readOxlintConfig returns an untyped module default, which is an
    // OxlintConfig for every preset in config/oxlint.
    const config = (await readOxlintConfig("core")) as OxlintConfig;

    const rules = [
      ...Object.keys(findJavaScriptOverride(config)?.rules ?? {}),
      ...TYPE_AWARE_RULES_ON_JAVASCRIPT,
    ];

    // Overrides apply in order, so the last one that matches and sets the
    // rule wins.
    const severityFor = (file: string, rule: string) => {
      let setting = config.rules?.[rule];

      for (const override of config.overrides ?? []) {
        const overrideSetting = override.rules?.[rule];

        if (
          overrideSetting !== undefined &&
          override.files.some((glob) => new Bun.Glob(glob).match(file))
        ) {
          setting = overrideSetting;
        }
      }

      return severityOf(setting);
    };

    const severities = (file: string) =>
      Object.fromEntries(rules.map((rule) => [rule, severityFor(file, rule)]));

    const topLevel = Object.fromEntries(
      rules.map((rule) => [rule, severityOf(config.rules?.[rule])])
    );

    const onJavaScript = Object.fromEntries(
      rules.map((rule) => [
        rule,
        TYPE_AWARE_RULES_ON_JAVASCRIPT.includes(rule) ? topLevel[rule] : "off",
      ])
    );

    for (const file of [
      "load-config.cjs",
      "src/index.js",
      "src/app.jsx",
      "scripts/build.mjs",
      "src/index.test.js",
    ]) {
      expect(severities(file), file).toEqual(onJavaScript);
    }

    for (const file of [
      "src/index.ts",
      "src/app.tsx",
      "scripts/build.mts",
      "load-config.cts",
      "src/index.test.ts",
    ]) {
      expect(severities(file), file).toEqual(topLevel);
    }
  });

  // load-config.cjs is the file from #890, and untyped.mjs trips the rest of
  // the rules core turns off. inferred.mjs shows tsgolint type-checks the
  // fixture's JavaScript and that the other type-aware rules still report
  // there. The fixture's own config turns no-unsafe-return back on for
  // opted-in.mjs, so a project's overrides still win over core's.
  test("reports type-aware rules on JavaScript only where the types are inferred", () => {
    const { output } = lintFixture("type-aware-javascript");

    expect(typeAwareReports(output)).toEqual({
      "inferred.mjs": [
        "typescript/consistent-return",
        "typescript/dot-notation",
        "typescript/no-floating-promises",
        "typescript/no-misused-promises",
      ],
      "opted-in.mjs": ["typescript/no-unsafe-return"],
      "parse.ts": ["typescript/no-unsafe-return"],
    });
  });
});

describe("oxlint typed-javascript config", () => {
  test("gives core's settings back to the rules core turns off for untyped values", async () => {
    // SAFETY: readOxlintConfig returns an untyped module default, which is an
    // OxlintConfig for every preset in config/oxlint.
    const core = (await readOxlintConfig("core")) as OxlintConfig;

    // SAFETY: as above.
    const typedJavascript = (await readOxlintConfig(
      "typed-javascript"
    )) as OxlintConfig;

    const offForJavaScript = Object.keys(
      findJavaScriptOverride(core)?.rules ?? {}
    );

    // A rule core leaves off everywhere has no setting to give back, and one
    // whose fix writes TypeScript syntax stays off for JavaScript.
    const expected = Object.fromEntries(
      offForJavaScript
        .filter((rule) => !TYPESCRIPT_SYNTAX_FIX_RULES.includes(rule))
        .map((rule) => [rule, core.rules?.[rule]] as const)
        .filter(([, setting]) => severityOf(setting) !== "off")
    );

    expect(offForJavaScript).toEqual(
      expect.arrayContaining(TYPESCRIPT_SYNTAX_FIX_RULES)
    );
    expect(Object.keys(expected)).toContain("typescript/no-unsafe-assignment");
    expect(typedJavascript.overrides).toEqual([
      { files: JAVASCRIPT_FILES, rules: expected },
    ]);
  });

  // The fixture's JavaScript declares its types with JSDoc. With the preset
  // extended after core, the rules core turns off for untyped values report
  // there again. annotations.mjs trips prefer-readonly and
  // use-unknown-in-catch-callback-variable, which the preset leaves off.
  test("reports the rules core turns off on typed JavaScript", () => {
    const { output } = lintFixture("type-aware-typed-javascript");

    expect(typeAwareReports(output)).toEqual({
      "config.mjs": [
        "typescript/no-unsafe-return",
        "typescript/strict-boolean-expressions",
      ],
    });
  });

  // With prefer-readonly and use-unknown-in-catch-callback-variable on,
  // `ultracite fix` writes `readonly #step` into annotations.mjs and
  // `fix --unsafe` writes `(error: unknown)`, and the file no longer parses.
  // Every kind of fix runs over a copy of the fixture here, and each file
  // has to still be JavaScript afterwards. A rule added to the preset is
  // held to that once the fixture has code that trips it.
  test("leaves JavaScript files as JavaScript when its rules are fixed", async () => {
    const { fixed, output } = await fixFixtureCopy(
      "type-aware-typed-javascript"
    );

    const transpiler = new Bun.Transpiler({ loader: "js" });

    // The type-aware rules ran on the copy, with the preset on.
    expect(output).toContain("typescript(no-unsafe-return)");
    expect(Object.keys(fixed).toSorted()).toEqual([
      "annotations.mjs",
      "config.mjs",
    ]);

    for (const [file, source] of Object.entries(fixed)) {
      expect(() => transpiler.transformSync(source), file).not.toThrow();
    }
  });
});

describe("oxlint nestjs config", () => {
  // The rule's fix writes `import type`, which erases the class at runtime.
  // An injected service then fails to resolve, and `ValidationPipe`, which
  // reads a `@Body()` DTO class from `design:paramtypes`, validates against
  // `Object` and skips validation silently. The type-imports fixture is the
  // control: core alone reports an import that is only used as a type.
  test("leaves the imports of an injected service and a @Body() DTO alone", () => {
    const { flaggedBy, output } = lintFixture("nestjs-type-imports");

    expect(output).toContain("cats.controller.ts");
    expect(flaggedBy("typescript(consistent-type-imports)")).toEqual([]);
  });
});

describe("oxlint vitest config", () => {
  /**
   * prefer-called-once vs prefer-called-times
   *
   * These two rules are mutually exclusive and enforce opposite styles:
   * - prefer-called-once: enforce toHaveBeenCalledOnce() over toHaveBeenCalledTimes(1)
   * - prefer-called-times: enforce toHaveBeenCalledTimes(1) over toHaveBeenCalledOnce()
   *
   * Enabling both causes an unfixable conflict: any valid code would trigger one of
   * the two rules simultaneously. The ESLint vitest config resolves this by disabling
   * prefer-called-times (see packages/cli/config/eslint/vitest/rules/vitest.mjs).
   * The oxlint vitest config must be consistent.
   */
  describe("prefer-called-once vs prefer-called-times conflict", () => {
    test("prefer-called-times is explicitly disabled to avoid conflict with prefer-called-once", async () => {
      const config = await readOxlintConfig("vitest");
      const rules = config.overrides?.[0]?.rules ?? {};

      // prefer-called-times must be "off" — it directly contradicts prefer-called-once
      expect(rules["vitest/prefer-called-times"]).toBe("off");
    });

    test("prefer-called-once and prefer-called-times are not both enabled", async () => {
      const config = await readOxlintConfig("vitest");
      const rules = config.overrides?.[0]?.rules ?? {};

      const calledOnceEnabled = isEnabled(rules["vitest/prefer-called-once"]);
      const calledTimesEnabled = isEnabled(rules["vitest/prefer-called-times"]);

      expect(
        calledOnceEnabled && calledTimesEnabled,
        "prefer-called-once and prefer-called-times are both enabled — they conflict: one enforces toHaveBeenCalledOnce(), the other enforces toHaveBeenCalledTimes(1)"
      ).toBe(false);
    });
  });

  /**
   * prefer-to-be-truthy/falsy vs prefer-strict-boolean-matchers
   *
   * These rules are mutually exclusive and enforce opposite styles:
   * - prefer-to-be-truthy: enforce toBeTruthy() over toBe(true)
   * - prefer-to-be-falsy: enforce toBeFalsy() over toBe(false)
   * - prefer-strict-boolean-matchers: enforce toBe(true)/toBe(false) over toBeTruthy()/toBeFalsy()
   *
   * Enabling both causes an unfixable conflict. Both vitest configs keep the strict rule,
   * because the fix for the other two loosens a test: toBeTruthy() also passes for a promise
   * nobody awaited (see packages/cli/config/eslint/vitest/rules/vitest.mjs).
   */
  /**
   * prefer-describe-function-title vs valid-title (#665)
   *
   * These rules are mutually exclusive:
   * - prefer-describe-function-title: enforce describe(fn, ...) with a function reference
   * - valid-title: enforce describe('string', ...) with a string literal
   *
   * Enabling both causes an unfixable conflict: prefer-describe-function-title auto-fixes
   * string titles to function references, then valid-title flags the result as an error.
   */
  describe("prefer-describe-function-title vs valid-title conflict", () => {
    test("valid-title is explicitly disabled to avoid conflict with prefer-describe-function-title", async () => {
      const config = await readOxlintConfig("vitest");
      const rules = config.overrides?.[0]?.rules ?? {};

      expect(rules["vitest/valid-title"]).toBe("off");
    });

    test("valid-title and prefer-describe-function-title are not both enabled", async () => {
      const config = await readOxlintConfig("vitest");
      const rules = config.overrides?.[0]?.rules ?? {};

      const validTitleEnabled = isEnabled(rules["vitest/valid-title"]);

      const preferDescribeFnEnabled = isEnabled(
        rules["vitest/prefer-describe-function-title"]
      );

      expect(
        validTitleEnabled && preferDescribeFnEnabled,
        "valid-title and prefer-describe-function-title are both enabled — they conflict: one requires string titles, the other requires function references"
      ).toBe(false);
    });
  });

  describe("prefer-to-be-truthy/falsy vs prefer-strict-boolean-matchers conflict", () => {
    test("the strict rule is on and the two loose ones are explicitly disabled", async () => {
      const config = await readOxlintConfig("vitest");
      const rules = config.overrides?.[0]?.rules ?? {};

      expect(rules["vitest/prefer-strict-boolean-matchers"]).toBe("error");
      expect(rules["vitest/prefer-to-be-falsy"]).toBe("off");
      expect(rules["vitest/prefer-to-be-truthy"]).toBe("off");
    });

    test("prefer-strict-boolean-matchers is not enabled alongside prefer-to-be-truthy or prefer-to-be-falsy", async () => {
      const config = await readOxlintConfig("vitest");
      const rules = config.overrides?.[0]?.rules ?? {};

      const strictBooleanEnabled = isEnabled(
        rules["vitest/prefer-strict-boolean-matchers"]
      );

      const truthyEnabled = isEnabled(rules["vitest/prefer-to-be-truthy"]);
      const falsyEnabled = isEnabled(rules["vitest/prefer-to-be-falsy"]);

      expect(
        strictBooleanEnabled && (truthyEnabled || falsyEnabled),
        "prefer-strict-boolean-matchers conflicts with prefer-to-be-truthy/prefer-to-be-falsy — they enforce opposite matcher styles"
      ).toBe(false);
    });
  });
});

describe("oxlint vessel config", () => {
  // Vessel's docs export function declarations from pages and route handlers,
  // and often an async `load` with nothing to await. A route handler is still
  // held to the second rule, and the app's other files to both.
  test("allows the functions Vessel's docs export", () => {
    const { flaggedBy } = lintFixture("vessel-pages", "app");

    expect(flaggedBy("eslint(func-style)")).toEqual(["card.tsx"]);
    expect(flaggedBy("eslint(require-await)")).toEqual([
      "route.ts",
      "title.ts",
    ]);
  });

  // Oxlint applies a preset's overrides after a config's own `rules`, so a
  // rule set to "error" here would report in the pages of a project that has
  // it off.
  test("only turns rules off", async () => {
    const config = await readOxlintConfig("vessel");

    const settings = (config.overrides ?? []).flatMap(
      ({ rules = {} }: { rules?: Record<string, OxlintRuleSetting> }) =>
        Object.values(rules)
    );

    expect(config.rules).toBeUndefined();
    expect(new Set(settings)).toEqual(new Set(["off"]));
  });
});

describe("oxlint tanstack config", () => {
  test("disables filename-case for TanStack route files", async () => {
    const config = await readOxlintConfig("tanstack");

    const routeOverride = config.overrides?.find(
      (override: { files?: string[] }) =>
        override.files?.includes("**/routes/**/*.{js,jsx,svelte,ts,tsx}")
    );

    expect(routeOverride).toBeDefined();
    expect(routeOverride?.rules?.["unicorn/filename-case"]).toBe("off");
  });

  test("leaves no-use-before-define to core in TanStack route files", async () => {
    const core = await readOxlintConfig("core");
    const config = await readOxlintConfig("tanstack");

    const routeOverride = config.overrides?.find(
      (override: { files?: string[] }) =>
        override.files?.includes("**/routes/**/*.{js,jsx,svelte,ts,tsx}")
    );

    // Core's `variables: false` lets a component read `Route` inside its
    // body, so the route override no longer turns the rule off.
    expect(core.rules?.["no-use-before-define"]).toEqual([
      "error",
      { variables: false },
    ]);
    expect(routeOverride?.rules?.["no-use-before-define"]).toBeUndefined();
  });

  test("leaves sort-keys off, as core has it", async () => {
    const core = await readOxlintConfig("core");
    const config = await readOxlintConfig("tanstack");

    expect(core.rules?.["sort-keys"]).toBe("off");
    expect(config.rules?.["sort-keys"]).toBeUndefined();
  });

  test("keeps routeTree.gen.ts filename-case override", async () => {
    const config = await readOxlintConfig("tanstack");

    const routeTreeOverride = config.overrides?.find(
      (override: { files?: string[] }) =>
        override.files?.includes("**/routeTree.gen.ts")
    );

    expect(routeTreeOverride).toBeDefined();
    expect(routeTreeOverride?.rules?.["unicorn/filename-case"]).toBe("off");
    expect(
      routeTreeOverride?.rules?.["unicorn/no-abusive-eslint-disable"]
    ).toBe("off");
  });
});

describe("oxlint js-plugins config", () => {
  test("core does not declare any JS plugins", async () => {
    const config = await readOxlintConfig("core");

    expect(config.jsPlugins).toBeUndefined();
  });

  test("declares the bridged JavaScript plugins", async () => {
    const config = await readOxlintConfig("js-plugins");

    expect(config.jsPlugins).toEqual([
      { name: "github", specifier: "eslint-plugin-github" },
      { name: "sonarjs", specifier: "eslint-plugin-sonarjs" },
      { name: "react-doctor", specifier: "oxlint-plugin-react-doctor" },
    ]);
  });

  test("selectJsPlugins narrows plugins and rules to the selection", async () => {
    const full = await readOxlintConfig("js-plugins");

    const selected = selectJsPlugins(["github", "sonarjs"]);

    expect(selected.jsPlugins).toEqual([
      { name: "github", specifier: "eslint-plugin-github" },
      { name: "sonarjs", specifier: "eslint-plugin-sonarjs" },
    ]);

    const selectedRules = Object.keys(selected.rules ?? {});
    expect(selectedRules.length).toBeGreaterThan(0);
    expect(
      selectedRules.every(
        (rule) => rule.startsWith("github/") || rule.startsWith("sonarjs/")
      )
    ).toBe(true);
    // Every selected-plugin rule from the full preset survives the filter.
    expect(selectedRules).toEqual(
      Object.keys(full.rules ?? {}).filter(
        (rule) => rule.startsWith("github/") || rule.startsWith("sonarjs/")
      )
    );

    // Per-override rules are filtered the same way.
    for (const override of selected.overrides ?? []) {
      expect(
        Object.keys(override.rules ?? {}).every(
          (rule) => rule.startsWith("github/") || rule.startsWith("sonarjs/")
        )
      ).toBe(true);
    }

    // The full preset export is left untouched, and only an explicit
    // selection adds the documentation plugins' rules.
    expect(full.jsPlugins?.length).toBe(3);

    const fullRules = [
      ...Object.keys(full.rules ?? {}),
      ...(full.overrides ?? []).flatMap((override: OxlintOverride) =>
        Object.keys(override.rules ?? {})
      ),
    ];

    expect(fullRules.filter((rule) => rule.startsWith("jsdoc"))).toEqual([]);
    expect(fullRules.filter((rule) => rule.startsWith("tsdoc/"))).toEqual([]);
  });

  test("selects TSDoc and public API documentation rules by plugin alias", () => {
    expect(selectJsPlugins(["jsdoc-js"]).jsPlugins).toEqual([
      { name: "jsdoc-js", specifier: "eslint-plugin-jsdoc" },
    ]);
    expect(selectJsPlugins(["tsdoc"]).jsPlugins).toEqual([
      { name: "tsdoc", specifier: "eslint-plugin-tsdoc" },
    ]);
    expect(readDocumentationRules(["jsdoc-js"])).toEqual({
      "jsdoc-js/require-jsdoc": [
        "error",
        {
          contexts: expect.any(Array),
          // Its fix writes an empty block, which jsdoc/no-blank-blocks reports.
          enableFixer: false,
          require: { FunctionDeclaration: false },
        },
      ],
      "jsdoc/require-param": "error",
      "jsdoc/require-returns": "error",
    });
    expect(readDocumentationRules(["tsdoc"])).toEqual({
      "jsdoc/check-tag-names": [
        "error",
        { definedTags: expect.arrayContaining(["remarks", "typeParam"]) },
      ],
      "jsdoc/require-yields": "off",
      "jsdoc/require-yields-type": "off",
      "tsdoc/syntax": "error",
    });
    // TSDoc can't name destructured properties, so only the parameter
    // itself is required when both are selected.
    const combinedRules = readDocumentationRules(["jsdoc-js", "tsdoc"]);
    expect(combinedRules?.["jsdoc/require-param"]).toEqual([
      "error",
      { checkDestructured: false },
    ]);
  });

  // Regression guard: oxlint's JS plugin bridge only registers a subset of
  // each ESLint plugin's rules, and naming a rule it does not register makes
  // oxlint hard-fail config parsing. Statically reading the config object
  // can't catch this, so actually run oxlint with core + js-plugins loaded via
  // a committed fixture.
  test("js-plugins loads through oxlint with all bridged rules registered", () => {
    const { exitCode, output } = lintFixture("js-plugins-load", "sample.ts");

    expect(output).not.toContain("not found in plugin");
    expect(output).not.toContain("Failed to parse oxlint configuration");
    expect(output).not.toContain("Failed to load JS plugin");
    expect(exitCode).toBe(0);
  });

  // sonarjs/no-regex-spaces throws on a two-space pattern held in a constant.
  // Oxlint then prints "Error running JS plugin" and drops every JS plugin
  // report for the file, so the rule is off.
  test("js-plugins keep reporting on a regex pattern held in a constant", () => {
    const { flaggedBy, output } = lintFixture(
      "js-plugins-load",
      "regex-pattern.ts"
    );

    expect(output).not.toContain("Error running JS plugin");
    expect(flaggedBy("sonarjs(duplicates-in-character-class)")).toEqual([
      "regex-pattern.ts",
    ]);
  });

  test("enforces public TSDoc without requiring duplicated TS types", () => {
    const { flaggedBy, output } = lintFixture("jsdoc-load", "sample.ts");

    expect(output).not.toContain("not found in plugin");
    expect(output).not.toContain("Failed to load JS plugin");
    // Five exported declarations, an exported class with three public
    // members, and two exports that wrap a function.
    expect(flaggedBy("jsdoc-js(require-jsdoc)")).toHaveLength(11);
    expect(flaggedBy("tsdoc(syntax)")).toEqual(["sample.ts"]);
    expect(output).not.toContain("jsdoc(require-param-type)");
    expect(output).not.toContain("jsdoc(require-returns-type)");
  });

  test("accepts TSDoc that satisfies core's native jsdoc rules", () => {
    const { output } = lintFixture("jsdoc-load", "compat.ts");

    expect(
      output
        .split("\n")
        .filter((line) => DOCUMENTATION_DIAGNOSTIC_RE.test(line))
    ).toEqual([]);
  });

  test("disables github/filenames-match-regex for route files", async () => {
    const config = await readOxlintConfig("js-plugins");

    const routeOverride = config.overrides?.find(
      (override: { files?: string[] }) =>
        override.files?.includes("**/routes/**/*.{js,jsx,svelte,ts,tsx}")
    );

    expect(routeOverride).toBeDefined();
    expect(routeOverride?.rules?.["github/filenames-match-regex"]).toBe("off");
  });

  // Regression guard for #799: TanStack route filenames (`__root.tsx`,
  // `$.tsx`, `posts.$postId.tsx`) must pass github/filenames-match-regex
  // inside route directories, while the rule keeps rejecting non-kebab-case
  // names everywhere else. The fixture deliberately omits the tanstack
  // preset: in a non-TanStack project, core's unicorn/filename-case still
  // flags `routes/BadName.tsx`, so the override does not open a bypass.
  test("route override exempts route files but not other files", () => {
    const { flaggedBy } = lintFixture("route-filenames");

    expect(flaggedBy("github(filenames-match-regex)")).toEqual([
      "Button.test.tsx",
    ]);
    expect(flaggedBy("unicorn(filename-case)")).toEqual([
      "BadName.tsx",
      "Button.test.tsx",
    ]);
  });

  test("uses a bracket-aware filenames-match-regex for page route files", async () => {
    const config = await readOxlintConfig("js-plugins");

    const pagesOverride = config.overrides?.find(
      (override: { files?: string[] }) =>
        override.files?.includes(
          "**/pages/**/*.{astro,js,jsx,mjs,mts,ts,tsx,vue}"
        )
    );

    expect(pagesOverride).toBeDefined();

    const [severity, pattern] =
      pagesOverride?.rules?.["github/filenames-match-regex"] ?? [];

    expect(severity).toBe("error");

    const regex = new RegExp(pattern, "u");

    for (const name of [
      "[slug]",
      "[...slug]",
      "[[...slug]]",
      "[lang]-[version]",
      "[slug].json",
      "rss.xml",
      "index",
      "404",
      "_app",
      "_document",
      "_error",
    ]) {
      expect(regex.test(name), name).toBe(true);
    }

    for (const name of [
      "BadPage",
      "[Slug]",
      "[slug",
      "a.b.c",
      "__app",
      "_BadPage",
      "[postId]",
    ]) {
      expect(regex.test(name), name).toBe(false);
    }
  });

  // Regression guard for #804: Astro and Next.js page routes use bracketed
  // filenames such as `[slug].astro`, `[...slug].ts` and `[[...slug]].tsx`
  // across every extension the routers accept. The rule stays live inside
  // `pages/` (`BadPage.ts`) and everywhere else (`BadName.ts`,
  // `BadName.astro` — the latter also proves `.astro` files reach the plugin).
  test("exempts page route filenames but not other names", () => {
    const { flaggedBy } = lintFixture("astro-route-filenames");

    expect(flaggedBy("github(filenames-match-regex)")).toEqual([
      "BadName.astro",
      "BadName.ts",
      "BadPage.ts",
    ]);
    expect(flaggedBy("unicorn(filename-case)")).toEqual([
      "BadName.astro",
      "BadName.ts",
      "BadPage.ts",
    ]);
  });

  for (const { plugin, prefix } of JS_PLUGINS) {
    test(`js-plugins only references ${prefix} rules that exist in ${plugin}`, () => {
      const rules = readPluginRuleDeprecations(plugin);
      const configuredRules = readEverySelectableJsPluginRule();

      const unknown = configuredRules
        .map(([rule]) => rule)
        .filter((key) => key.startsWith(`${prefix}/`))
        .filter((key) => !(key.replace(`${prefix}/`, "") in rules));

      expect(unknown).toEqual([]);
    });

    test(`js-plugins does not enable deprecated ${prefix} rules`, () => {
      const rules = readPluginRuleDeprecations(plugin);
      const configuredRules = readEverySelectableJsPluginRule();

      const deprecated = configuredRules
        .filter(([key]) => key.startsWith(`${prefix}/`))
        .filter(([, severity]) => severity !== "off")
        .map(([key]) => key.replace(`${prefix}/`, ""))
        .filter((name) => rules[name]);

      expect(deprecated).toEqual([]);
    });
  }

  // Framework-specific react-doctor rules fire on generic JSX (<img>, <a>)
  // and recommend framework replacements, so they live in per-framework
  // add-on presets rather than the base js-plugins preset (#752).
  test("js-plugins does not contain framework-specific react-doctor rules", async () => {
    const config = await readOxlintConfig("js-plugins");

    const frameworkRules = Object.keys(config.rules ?? {}).filter(
      (rule) =>
        rule.startsWith("react-doctor/nextjs-") ||
        rule.startsWith("react-doctor/query-") ||
        rule.startsWith("react-doctor/tanstack-")
    );

    expect(frameworkRules).toEqual([]);
  });

  for (const [addOn, prefixes] of [
    ["next/js-plugins", ["react-doctor/nextjs-"]],
    ["tanstack/js-plugins", ["react-doctor/query-", "react-doctor/tanstack-"]],
  ] as const) {
    test(`${addOn} declares react-doctor and only contains framework rules`, async () => {
      const config = await readOxlintConfig(addOn);

      expect(config.jsPlugins).toEqual([
        { name: "react-doctor", specifier: "oxlint-plugin-react-doctor" },
      ]);

      const ruleNames = Object.keys(config.rules ?? {});
      expect(ruleNames.length).toBeGreaterThan(0);

      const misplaced = ruleNames.filter(
        (rule) => !prefixes.some((prefix) => rule.startsWith(prefix))
      );

      expect(misplaced).toEqual([]);
    });
  }

  test("no-empty-test-file is enabled only for test files", async () => {
    const rule = "sonarjs/no-empty-test-file";

    // sonarjs >= 4.2.3 dropped its internal test-file check, so enabling the
    // rule globally reports every non-test source file (#885). Both presets
    // turn it on for the files sonarjs 4.2.2 checked, which leaves out
    // helpers under __tests__ and type-test files.
    const expected = {
      "cypress/e2e/login.cy.ts": "error",
      "src/__tests__/helpers.ts": "off",
      "src/example.spec.tsx": "error",
      "src/example.test.ts": "error",
      "src/example.ts": "off",
      "src/types.test-d.ts": "off",
    } satisfies Record<string, OxlintRuleSeverity>;

    const files = Object.keys(expected);

    // SAFETY: readOxlintConfig returns an untyped module default, which is an
    // OxlintConfig for every preset in config/oxlint.
    const oxlint = (await readOxlintConfig("js-plugins")) as OxlintConfig;

    // Overrides apply in order, so the last one that matches and sets the
    // rule wins.
    const oxlintSeverity = (file: string) => {
      let severity = oxlint.rules?.[rule];

      for (const override of oxlint.overrides ?? []) {
        const setting = override.rules?.[rule];

        if (
          setting !== undefined &&
          override.files.some((glob) => new Bun.Glob(glob).match(file))
        ) {
          severity = setting;
        }
      }

      return severity;
    };

    expect(
      Object.fromEntries(files.map((file) => [file, oxlintSeverity(file)]))
    ).toEqual(expected);

    // The ESLint presets load plugins that touch node:fs at import time, which
    // other test files mock, so ESLint resolves them in a subprocess.
    const script = `
      const { ESLint } = await import("eslint");
      const { default: core } = await import("./config/eslint/core/eslint.config.mjs");
      const { default: sonarjs } = await import("./config/eslint/sonarjs/eslint.config.mjs");
      const eslint = new ESLint({ overrideConfig: [...core, ...sonarjs], overrideConfigFile: true });
      const severities = {};
      for (const file of ${JSON.stringify(files)}) {
        const config = await eslint.calculateConfigForFile(file);
        const [severity = 0] = config?.rules?.[${JSON.stringify(rule)}] ?? [];
        severities[file] = ["off", "warn", "error"][severity];
      }
      console.log(JSON.stringify(severities));
    `;

    const result = Bun.spawnSync([process.execPath, "-e", script], {
      cwd: path.join(import.meta.dirname, ".."),
    });

    expect(result.exitCode, result.stderr.toString()).toBe(0);
    expect(JSON.parse(result.stdout.toString())).toEqual(expected);
  });

  test("js-plugins does not enable sonarjs rules that require type checking", async () => {
    const config = await readOxlintConfig("js-plugins");

    // SAFETY: the ESLint preset's sonarjs module exports worksWithoutTypes as
    // a Set of unprefixed rule names.
    const { worksWithoutTypes } = (await import(
      path.join(
        import.meta.dirname,
        "../config/eslint/sonarjs/rules/sonarjs.mjs"
      )
    )) as { worksWithoutTypes: Set<string> };

    const mod = await import("eslint-plugin-sonarjs");

    // SAFETY: adapting the untyped ESLint plugin module — its default export
    // is a plugin object whose rules map holds rule objects with optional meta.
    const { rules } = mod.default as {
      rules: Record<
        string,
        { meta?: { docs?: { requiresTypeChecking?: boolean } } }
      >;
    };

    const typeAware = Object.entries(config.rules ?? {})
      .filter(([key]) => key.startsWith("sonarjs/"))
      .filter(([, severity]) => severity !== "off")
      .map(([key]) => key.replace("sonarjs/", ""))
      .filter((name) => rules[name]?.meta?.docs?.requiresTypeChecking)
      .filter((name) => !worksWithoutTypes.has(name));

    expect(typeAware).toEqual([]);
  });
});

describe("oxlint anti-slop config", () => {
  test("declares the vendored anti-slop JS plugin via an absolute path", async () => {
    const config = await readOxlintConfig("anti-slop");

    expect(config.jsPlugins).toHaveLength(1);
    const [plugin] = config.jsPlugins;
    expect(plugin.name).toBe("anti-slop");
    // The specifier is computed from the preset's own location so the
    // vendored bundle resolves regardless of the consumer's package layout.
    expect(path.isAbsolute(plugin.specifier)).toBe(true);
    expect(plugin.specifier.endsWith("plugin.mjs")).toBe(true);
  });

  test("enables exactly the rules the vendored plugin registers", async () => {
    const config = await readOxlintConfig("anti-slop");
    const mod = await import("../config/oxlint/anti-slop/plugin.mjs");

    // SAFETY: adapting the untyped vendored plugin bundle — its default export
    // is a plugin object whose rules map holds rule objects with meta/docs.
    const { rules } = mod.default as {
      rules: Record<string, { meta?: { docs?: { description?: string } } }>;
    };

    const registered = Object.keys(rules)
      .map((name) => `anti-slop/${name}`)
      .toSorted();

    const configuredEntries = Object.entries(config.rules ?? {});

    const configured = configuredEntries
      .map(([name]) => name)
      .filter((name) => name.startsWith("anti-slop/"))
      .toSorted();

    expect(configured).toEqual(registered);

    for (const [name, severity] of configuredEntries) {
      if (name.startsWith("anti-slop/")) {
        // Configured rules are "error", optionally with rule options
        // (e.g. no-runtime-typeof's allowInTypeGuards).
        const level = Array.isArray(severity) ? severity[0] : severity;
        expect(level).toBe("error");
      } else {
        expect(severity).toBe("off");
      }
    }
  });

  test("turns off the core rules that conflict with anti-slop", async () => {
    const config = await readOxlintConfig("anti-slop");

    // consistent-indexed-object-style's autofix rewrites index-signature
    // interfaces into `Record` aliases that no-known-value-widening re-flags,
    // no-immediate-mutation bans the empty-accumulator escape from the same
    // rule, and prefer-reflect-apply recommends the `Reflect.apply` call that
    // no-reflect-apply rejects — so extending this preset after core disables
    // all three.
    expect(config.rules["typescript/consistent-indexed-object-style"]).toBe(
      "off"
    );
    expect(config.rules["unicorn/no-immediate-mutation"]).toBe("off");
    expect(config.rules["unicorn/prefer-reflect-apply"]).toBe("off");
  });

  // Run oxlint for real with core + anti-slop loaded via a committed fixture
  // and assert the vendored plugin's diagnostics actually fire — a config
  // that loads but silently registers nothing would pass the static checks.
  test("anti-slop loads through oxlint and reports violations", () => {
    const { output } = lintFixture("anti-slop-load", "sample.ts");

    expect(output).not.toContain("Failed to parse oxlint configuration");
    expect(output).not.toContain("Failed to load JS plugin");
    expect(output).toContain("anti-slop(no-reflect-get)");
    expect(output).toContain(
      "anti-slop(require-safety-comment-for-type-assertion)"
    );
  });
});

describe("oxlint landmines config", () => {
  // The rules the preset turns on. Every other rule the plugin registers is
  // listed "off" in the preset, with its reason beside it.
  const LANDMINES_RULES = [
    "landmines/colocated-tests",
    "landmines/no-clipboard-read-text",
    "landmines/no-cold-import-in-test",
    "landmines/no-cold-start-in-test",
    "landmines/no-comments",
    "landmines/no-conditional-expect",
    "landmines/no-elapsed-time-bound",
    "landmines/no-explicit-return-types",
    "landmines/no-fixed-sleep",
    "landmines/no-flake-masking",
    "landmines/no-imported-mutation",
    "landmines/no-inline-hex-encoding",
    "landmines/no-parameter-branch",
    "landmines/no-project-max-workers",
    "landmines/no-self-container-query",
    "landmines/no-shared-signal",
    "landmines/no-silent-catch",
    "landmines/no-stale-render-assertion",
    "landmines/no-styling-class-assertion",
    "landmines/no-test-doubles",
    "landmines/no-unsignaled-poll",
    "landmines/package-exports",
    "landmines/strict-msw",
    "landmines/test-dir-only-cross-functional",
    "landmines/test-file-names",
  ];

  // no-silent-catch skips test files, and takes any file below a directory
  // named `test`, `tests`, `__tests__` or `e2e` in its repository for one.
  // Every committed fixture sits below `__tests__`, so it is checked from a
  // copy instead.
  const SKIPS_FIXTURES = "landmines/no-silent-catch";

  test("declares the @interfere/landmines package as one JS plugin", async () => {
    const config = await readOxlintConfig("landmines");

    expect(config.jsPlugins).toEqual([
      { name: "landmines", specifier: "@interfere/landmines" },
    ]);

    // A new entry point upstream means a plugin this preset does not load.
    const landminesPackage = await import("@interfere/landmines/package.json");

    const entryPoints = Object.keys(landminesPackage.default.exports).filter(
      (entry) => !entry.endsWith(".json")
    );

    expect(entryPoints).toEqual(["."]);
  });

  // A rule upstream adds later fails this test until the preset lists it,
  // on or off.
  test("lists every rule the plugin registers, on or off", async () => {
    const config = await readOxlintConfig("landmines");
    const { default: plugin } = await import("@interfere/landmines");

    const registered = Object.keys(plugin.rules)
      .map((rule) => `${plugin.meta?.name}/${rule}`)
      .toSorted();

    expect(registered).toEqual(expect.arrayContaining(LANDMINES_RULES));
    expect(config.rules).toEqual({
      ...Object.fromEntries(
        registered.map((rule) => [
          rule,
          LANDMINES_RULES.includes(rule) ? "error" : "off",
        ])
      ),
      "landmines/no-comments": ["error", { allow: ["WARNING", "SAFETY"] }],
    });
  });

  // Run oxlint for real with core + landmines loaded via a committed fixture
  // and assert the plugin's diagnostics actually fire — a config that loads
  // but silently registers nothing would pass the static checks.
  test("landmines loads through oxlint and reports violations", () => {
    const { flaggedBy, output } = lintFixture("landmines-load", ".");

    expect(output).not.toContain("Failed to parse oxlint configuration");
    expect(output).not.toContain("Failed to load JS plugin");

    for (const rule of LANDMINES_RULES) {
      if (rule !== SKIPS_FIXTURES) {
        expect(flaggedBy(rule.replace("/", "("))).not.toEqual([]);
      }
    }

    expect(flaggedBy("landmines(colocated-tests)")).toEqual([
      "detached.test.ts",
    ]);
    expect(flaggedBy("landmines(test-file-names)")).toEqual([
      "math.spec.ts",
      "nested.test.ts",
    ]);
  });

  // settings.ts discards a promise behind an empty rejection handler. Linted
  // from the system temp directory, where no parent directory looks like a
  // test directory, the rule reports it.
  test("no-silent-catch reports a file outside a test directory", async () => {
    const fixtureDir = path.join(
      import.meta.dirname,
      "fixtures/landmines-load"
    );

    const copy = path.join(
      os.tmpdir(),
      `ultracite-landmines-${randomUUID()}.ts`
    );

    await Bun.write(copy, Bun.file(path.join(fixtureDir, "src/settings.ts")));

    const { output } = lintFixture("landmines-load", copy);

    await Bun.file(copy).delete();

    expect(lintFixture("landmines-load", ".").output).not.toContain(
      "landmines(no-silent-catch)"
    );
    expect(output).toContain("landmines(no-silent-catch)");
  });

  test("directives and TSDoc on exports are not prose comments", () => {
    const { flaggedBy } = lintFixture("landmines-load", ".");

    expect(flaggedBy("landmines(no-comments)")).not.toContain("clean.ts");
    expect(flaggedBy("landmines(no-explicit-return-types)")).not.toContain(
      "clean.ts"
    );
  });
});

describe("oxlint landmines and anti-slop together", () => {
  // anti-slop demands a `SAFETY:` comment on a type assertion, and
  // no-comments used to report it (interfere-inc/landmines#4). The fixture
  // extends both presets and holds one assertion with the comment and one
  // without.
  test("a SAFETY comment satisfies both presets", () => {
    const { flaggedBy, output } = lintFixture("landmines-anti-slop-load");
    const safetyRule = "anti-slop(require-safety-comment-for-type-assertion)";

    expect(output).not.toContain("Failed to parse oxlint configuration");
    expect(output).not.toContain("Failed to load JS plugin");
    expect(flaggedBy(safetyRule)).toEqual(["unchecked.ts"]);
    expect(flaggedBy("landmines(no-comments)")).toEqual(["prose.ts"]);
  });
});

describe("oxlint shadcn config", () => {
  const SHADCN_RULES = [
    "shadcn/no-arbitrary-values",
    "shadcn/no-inline-styles",
    "shadcn/no-raw-colors",
    "shadcn/no-restyle",
    "shadcn/no-unknown-classes",
    "shadcn/require-static-classes",
  ];

  test("declares the @shadcn/lint JS plugin", async () => {
    const config = await readOxlintConfig("shadcn");

    expect(config.jsPlugins).toEqual([
      { name: "shadcn", specifier: "@shadcn/lint" },
    ]);
  });

  test("enables every rule the plugin registers at error", async () => {
    const config = await readOxlintConfig("shadcn");
    const mod = await import("@shadcn/lint");

    // SAFETY: adapting the plugin's untyped runtime export — its `plugin`
    // object holds a rules map keyed by rule name, each with ESLint meta.
    const { rules } = mod.plugin as {
      rules: Record<string, { meta?: { docs?: { description?: string } } }>;
    };

    const registered = Object.keys(rules)
      .map((name) => `shadcn/${name}`)
      .toSorted();

    expect(registered).toEqual(SHADCN_RULES);

    const configuredEntries = Object.entries(config.rules ?? {});
    expect(configuredEntries.map(([name]) => name).toSorted()).toEqual(
      SHADCN_RULES
    );

    for (const [, severity] of configuredEntries) {
      const level = Array.isArray(severity) ? severity[0] : severity;
      expect(level).toBe("error");
    }
  });

  test("lets pages place components while keeping their appearance", async () => {
    const config = await readOxlintConfig("shadcn");

    // The upstream recommended policy: margin/width/flex are the page's
    // business, padding/colors/typography/shape belong to the component.
    expect(config.rules["shadcn/no-restyle"]).toEqual([
      "error",
      { allow: ["layout"] },
    ]);
    expect(config.rules["shadcn/no-arbitrary-values"]).toEqual([
      "error",
      { allow: ["layout"] },
    ]);
  });

  test("relaxes the component-authoring rules inside the UI directory", async () => {
    const config = await readOxlintConfig("shadcn");

    expect(config.overrides).toHaveLength(1);
    const [override] = config.overrides;
    expect(override.files).toEqual(["**/components/ui/**"]);
    // Components restyle siblings, use structural arbitrary values, and call
    // their own variant functions — but token and inline-style rules stay on.
    expect(override.rules).toEqual({
      "shadcn/no-arbitrary-values": "off",
      "shadcn/no-restyle": "off",
      "shadcn/require-static-classes": "off",
    });
  });

  // Run oxlint for real with core + shadcn loaded via a committed fixture
  // and assert the plugin's diagnostics actually fire — a config that loads
  // but silently registers nothing would pass the static checks.
  test("shadcn loads through oxlint and reports violations", () => {
    const { flaggedBy, output } = lintFixture("shadcn-load", "src");

    expect(output).not.toContain("Failed to parse oxlint configuration");
    expect(output).not.toContain("Failed to load JS plugin");

    for (const rule of SHADCN_RULES) {
      expect(flaggedBy(rule.replace("/", "("))).toContain("page.tsx");
    }
  });

  test("component-directory override carries through extends", () => {
    const { flaggedBy } = lintFixture("shadcn-load", "src");

    // card.tsx restyles Button, uses ring-[3px], and builds a dynamic class
    // inside components/ui — none of which may be reported there.
    for (const rule of [
      "shadcn(no-restyle)",
      "shadcn(no-arbitrary-values)",
      "shadcn(require-static-classes)",
    ]) {
      expect(flaggedBy(rule)).not.toContain("card.tsx");
      expect(flaggedBy(rule)).not.toContain("button.tsx");
    }
  });
});

describe("oxlint Playwright JS-plugin config", () => {
  test("lists every rule eslint-plugin-playwright registers, as the ESLint preset sets it", async () => {
    const { default: plugin } = await import("eslint-plugin-playwright");

    const [override] = playwrightJsPlugins.overrides;

    expect(Object.keys(override?.rules ?? {}).toSorted()).toEqual(
      Object.keys(plugin.rules)
        .map((rule) => `playwright/${rule}`)
        .toSorted()
    );
    expect(
      Object.entries(override?.rules ?? {}).flatMap(([rule, severity]) =>
        severity === "off" ? [rule] : []
      )
    ).toEqual([
      "playwright/no-hooks",
      "playwright/require-soft-assertions",
      "playwright/require-tags",
    ]);
  });

  test("applies the default export to Playwright's default testMatch", () => {
    expect(playwrightJsPlugins.jsPlugins).toEqual([
      { name: "playwright", specifier: "eslint-plugin-playwright" },
    ]);
    expect(playwrightJsPlugins.overrides.map(({ files }) => files)).toEqual([
      ["**/*.{test,spec}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}"],
    ]);
  });

  test("scopePlaywright applies the same rules to the given files only", () => {
    const scoped = scopePlaywright({ files: ["e2e/**/*.spec.ts"] });

    expect(scoped.jsPlugins).toEqual(playwrightJsPlugins.jsPlugins);
    expect(scoped.overrides).toEqual([
      {
        files: ["e2e/**/*.spec.ts"],
        rules: playwrightJsPlugins.overrides[0]?.rules,
      },
    ]);
  });

  // The fixture scopes the preset to e2e, next to a Vitest test that
  // Playwright's rules misread.
  test("loads through oxlint and reports on the scoped files only", () => {
    const { flaggedBy, output } = lintFixture("playwright-load", ".");

    expect(output).not.toContain("Failed to parse oxlint configuration");
    expect(output).not.toContain("Failed to load JS plugin");
    expect(flaggedBy("playwright(no-wait-for-timeout)")).toEqual([
      "home.spec.ts",
    ]);
    expect(
      output
        .split("\n")
        .filter((line) => line.includes("playwright("))
        .map((line) => path.basename(line.split(":")[0] ?? ""))
    ).not.toContain("sum.test.ts");
  });
});

// The default export of a module that ships no types.
const importUntyped = async (specifier: string) => {
  const mod = await import(specifier);

  return mod.default;
};

describe("oxlint Drizzle JS-plugin config", () => {
  test("lists every rule eslint-plugin-drizzle registers, as the ESLint preset sets it", async () => {
    const plugin = await importUntyped("eslint-plugin-drizzle");

    const eslintRules = await importUntyped(
      "../config/eslint/drizzle/rules/drizzle.mjs"
    );

    expect(drizzleJsPlugins.jsPlugins).toEqual([
      { name: "drizzle", specifier: "eslint-plugin-drizzle" },
    ]);
    expect(Object.keys(drizzleJsPlugins.rules).toSorted()).toEqual(
      Object.keys(plugin.rules)
        .map((rule) => `drizzle/${rule}`)
        .toSorted()
    );
    expect(drizzleJsPlugins.rules).toEqual(eslintRules);
  });

  // The fixture holds a delete and an update with no where(), next to a file
  // that names its rows and calls Map#delete.
  test("loads through oxlint and reports only the calls that change every row", () => {
    const { flaggedBy, output } = lintFixture("drizzle-load");

    expect(output).not.toContain("Failed to parse oxlint configuration");
    expect(output).not.toContain("Failed to load JS plugin");
    expect(flaggedBy("drizzle(enforce-delete-with-where)")).toEqual([
      "unsafe.ts",
    ]);
    expect(flaggedBy("drizzle(enforce-update-with-where)")).toEqual([
      "unsafe.ts",
    ]);
  });
});

describe("oxlint gdp config", () => {
  test("declares the gdp-ts JS plugin shipped by @gdp-ts/core", async () => {
    const config = await readOxlintConfig("gdp");

    expect(config.jsPlugins).toEqual([
      { name: "gdp-ts", specifier: "@gdp-ts/core/lint/plugin" },
    ]);
  });

  test("configures every rule the plugin registers except the redundant no-any", async () => {
    const config = await readOxlintConfig("gdp");
    const mod = await import("@gdp-ts/core/lint/plugin");

    const registered = Object.keys(mod.default.rules)
      .map((name) => `gdp-ts/${name}`)
      .toSorted();

    const overrides: OxlintOverride[] = config.overrides ?? [];

    const configured = new Set(
      [config.rules ?? {}, ...overrides.map((override) => override.rules ?? {})]
        .flatMap((rules) => Object.keys(rules))
        .filter((name) => name.startsWith("gdp-ts/"))
    );

    // Core's typescript/no-explicit-any already bans `any` everywhere, so
    // upstream's strict-mode no-any would only report each `any` twice.
    expect([...configured].toSorted()).toEqual(
      registered.filter((name) => name !== "gdp-ts/no-any")
    );

    for (const [name, severity] of Object.entries(config.rules ?? {})) {
      expect(name.startsWith("gdp-ts/")).toBe(true);
      expect(severity).toBe("error");
    }
  });

  test("enables upstream strict mode outside the trusted modules", async () => {
    const config = await readOxlintConfig("gdp");

    expect(config.rules).toEqual({
      "gdp-ts/no-define-proof": "error",
      "gdp-ts/no-proof-assertion": "error",
      "gdp-ts/no-type-assertion": "error",
    });
  });

  test("lets trusted modules mint proofs and declare them as empty interfaces", async () => {
    const config = await readOxlintConfig("gdp");
    const overrides: OxlintOverride[] = config.overrides ?? [];

    const proofs = overrides.find((override) =>
      override.files.includes("**/proofs/**")
    );

    expect(proofs?.rules).toEqual({
      "gdp-ts/no-define-proof": "off",
      "gdp-ts/no-exported-prover": "error",
      "gdp-ts/no-proof-assertion": "off",
      "gdp-ts/no-type-assertion": "off",
      "typescript/no-empty-interface": ["error", { allowSingleExtends: true }],
      "typescript/no-empty-object-type": [
        "error",
        { allowInterfaces: "with-single-extends" },
      ],
    });
  });

  test("allows assertions in branded-id constructors", async () => {
    const config = await readOxlintConfig("gdp");
    const overrides: OxlintOverride[] = config.overrides ?? [];

    const ids = overrides.find((override) =>
      override.files.includes("**/lib/ids.ts")
    );

    expect(ids?.rules).toEqual({ "gdp-ts/no-type-assertion": "off" });
  });

  // Run oxlint for real with core + gdp loaded via a committed fixture and
  // assert the plugin's diagnostics actually fire — a config that loads but
  // silently registers nothing would pass the static checks.
  test("gdp loads through oxlint and reports forged proofs", () => {
    const { flaggedBy, output } = lintFixture("gdp-load", "src");

    expect(output).not.toContain("Failed to parse oxlint configuration");
    expect(output).not.toContain("Failed to load JS plugin");

    for (const rule of [
      "gdp-ts(no-define-proof)",
      "gdp-ts(no-proof-assertion)",
      "gdp-ts(no-type-assertion)",
    ]) {
      expect(flaggedBy(rule)).toContain("forge.ts");
    }

    expect(flaggedBy("gdp-ts(no-exported-prover)")).toEqual([
      "user-is-admin.ts",
    ]);
  });

  test("trusted-module and branded-id overrides carry through extends", () => {
    const { flaggedBy } = lintFixture("gdp-load", "src");

    // user-is-admin.ts calls defineProof, asserts, and declares its proof as
    // an empty interface; ids.ts asserts a branded id. None may be reported.
    for (const rule of [
      "gdp-ts(no-define-proof)",
      "gdp-ts(no-type-assertion)",
      "typescript(no-empty-interface)",
      "typescript(no-empty-object-type)",
    ]) {
      expect(flaggedBy(rule)).not.toContain("user-is-admin.ts");
      expect(flaggedBy(rule)).not.toContain("ids.ts");
    }
  });
});

describe("oxlint react config", () => {
  const REACT_PLUGINS = ["react", "react-perf", "jsx-a11y"];

  test("contains all non-nursery rules for react plugins", async () => {
    const expectedRules = getOxlintRulesForPlugins(REACT_PLUGINS);
    const config = await readOxlintConfig("react");
    const configRules = new Set(Object.keys(config.rules ?? {}).toSorted());

    const missingRules = expectedRules.filter((rule) => !configRules.has(rule));
    expect(
      missingRules,
      `React config is missing ${missingRules.length} rules from react plugins: ${missingRules.join(", ")}`
    ).toEqual([]);
  });

  test("mirrors the ESLint react preset's off decisions", async () => {
    const config = await readOxlintConfig("react");

    // Rules turned off in config/eslint/react/rules — keep in sync.
    for (const rule of [
      "react/forward-ref-uses-ref",
      "react/jsx-filename-extension",
      "react/no-array-index-key",
      "jsx-a11y/no-autofocus",
    ]) {
      expect(config.rules?.[rule], `${rule} should be off`).toBe("off");
    }
  });
});

describe("oxlint solid and qwik configs", () => {
  const LABEL_RULE = "jsx-a11y/label-has-associated-control";

  for (const framework of ["solid", "qwik"]) {
    test(`${framework} enables jsx-a11y and only contains its rules`, async () => {
      const config = await readOxlintConfig(framework);

      expect(config.plugins).toEqual(["jsx-a11y"]);
      expect(
        Object.keys(config.rules ?? {}).filter(
          (rule) => !rule.startsWith("jsx-a11y/")
        )
      ).toEqual([]);
    });

    test(`${framework} contains all non-nursery jsx-a11y rules`, async () => {
      const expectedRules = getOxlintRulesForPlugins(["jsx-a11y"]);
      const config = await readOxlintConfig(framework);
      const configRules = new Set(Object.keys(config.rules ?? {}));

      expect(expectedRules.filter((rule) => !configRules.has(rule))).toEqual(
        []
      );
    });

    test(`${framework} matches the react preset's jsx-a11y decisions, apart from the label rule`, async () => {
      const config = await readOxlintConfig(framework);
      const react = await readOxlintConfig("react");

      const reactRules = Object.fromEntries(
        Object.entries(react.rules ?? {}).filter(([rule]) =>
          rule.startsWith("jsx-a11y/")
        )
      );

      expect(config.rules).toEqual({ ...reactRules, [LABEL_RULE]: "off" });
      expect(reactRules[LABEL_RULE]).not.toBe("off");
    });

    test(`${framework} reports accessibility problems and accepts a label's \`for\``, () => {
      const { flaggedBy } = lintFixture(`${framework}-a11y`);

      expect(flaggedBy("jsx-a11y(alt-text)")).toEqual(["signup-form.tsx"]);

      // The label rule is off: Oxlint only accepts `for` through a setting it
      // doesn't read from a preset, so it would report this labelled field.
      expect(flaggedBy("jsx-a11y(label-has-associated-control)")).toEqual([]);
      expect(flaggedBy("jsx-a11y(no-autofocus)")).toEqual([]);
    });
  }

  test("solid reports a click handler with no keyboard equivalent", () => {
    const { flaggedBy } = lintFixture("solid-a11y");

    for (const rule of [
      "jsx-a11y(click-events-have-key-events)",
      "jsx-a11y(no-static-element-interactions)",
    ]) {
      expect(flaggedBy(rule)).toEqual(["signup-form.tsx"]);
    }
  });

  // The handler rules don't know Qwik's `onClick$`, so they're silent on it.
  // When this fails, Oxlint has learned the `$` names: update the Qwik
  // preset's comment, the docs and the "Rules waiting on a release" table.
  test("qwik handlers ending in $ are not seen by the handler rules", () => {
    const { flaggedBy } = lintFixture("qwik-a11y");

    expect(flaggedBy("jsx-a11y(anchor-is-valid)")).toEqual(["signup-form.tsx"]);

    for (const rule of [
      "jsx-a11y(click-events-have-key-events)",
      "jsx-a11y(no-static-element-interactions)",
    ]) {
      expect(flaggedBy(rule)).toEqual([]);
    }
  });
});

describe("oxlint vue config", () => {
  test("contains all non-nursery vue rules", async () => {
    const expectedRules = getOxlintRulesForPlugins(["vue"]);
    const config = await readOxlintConfig("vue");
    const configRules = new Set(Object.keys(config.rules ?? {}));

    const missingRules = expectedRules.filter((rule) => !configRules.has(rule));
    expect(
      missingRules,
      `Vue config is missing ${missingRules.length} vue rules: ${missingRules.join(", ")}`
    ).toEqual([]);
  });
});

describe("oxlint test framework configs", () => {
  for (const plugin of ["jest", "vitest"]) {
    test(`${plugin} contains all non-nursery ${plugin} rules`, async () => {
      const expectedRules = getOxlintRulesForPlugins([plugin]);
      const config = await readOxlintConfig(plugin);

      const configRules = new Set(
        config.overrides?.flatMap((override: { rules?: object }) =>
          Object.keys(override.rules ?? {})
        )
      );

      const missingRules = expectedRules.filter(
        (rule) => !configRules.has(rule)
      );

      expect(
        missingRules,
        `${plugin} config is missing ${missingRules.length} rules: ${missingRules.join(", ")}`
      ).toEqual([]);
    });
  }
});

describe("oxlint next config", () => {
  test("contains all non-nursery nextjs rules", async () => {
    const expectedRules = getOxlintRulesForPlugins(["nextjs"]);
    const config = await readOxlintConfig("next");
    const configRules = new Set(Object.keys(config.rules ?? {}).toSorted());

    const missingRules = expectedRules.filter((rule) => !configRules.has(rule));
    expect(
      missingRules,
      `Next config is missing ${missingRules.length} nextjs rules: ${missingRules.join(", ")}`
    ).toEqual([]);
  });
});

describe("test file globs", () => {
  const TEST_FILE_GLOB =
    "**/*.{test,spec,test-d,spec-d}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}";

  const TESTS_DIR_GLOB = "**/__tests__/**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}";

  interface FilesEntry {
    files?: string[];
  }

  const readEslintConfig = async (name: string) => {
    const configPath = path.join(
      import.meta.dirname,
      `../config/eslint/${name}/eslint.config.mjs`
    );

    const mod = await import(configPath);

    // SAFETY: every eslint preset in config/eslint exports a flat-config array.
    return mod.default as FilesEntry[];
  };

  const findTestOverride = (entries: FilesEntry[] | undefined) =>
    entries?.find((entry) => entry.files?.includes(TESTS_DIR_GLOB));

  test("oxlint core, js-plugins and vitest share the same test file glob", async () => {
    const names = ["core", "js-plugins", "vitest"];
    const configs = await Promise.all(names.map(readOxlintConfig));

    for (const [index, config] of configs.entries()) {
      const name = names[index];
      const override = findTestOverride(config.overrides);

      expect(
        override,
        `${name} should have a test file override`
      ).toBeDefined();
      expect(override?.files, `${name} test file glob`).toContain(
        TEST_FILE_GLOB
      );
    }
  });

  test("eslint sonarjs and vitest share the same test file glob", () => {
    // Read as text rather than importing: the presets pull in plugins that
    // touch node:fs at import time, which other test files mock.
    for (const name of ["sonarjs", "vitest"]) {
      const configPath = path.join(
        import.meta.dirname,
        `../config/eslint/${name}/eslint.config.mjs`
      );

      const source = readFileSync(configPath, "utf-8");

      expect(source, `${name} test file glob`).toContain(`"${TEST_FILE_GLOB}"`);
    }
  });

  test("biome core relaxes rules for type-test files", () => {
    const biomePath = path.join(
      import.meta.dirname,
      "../config/biome/core/biome.jsonc"
    );

    const biome = readFileSync(biomePath, "utf-8");

    expect(biome).toContain(`"${TEST_FILE_GLOB}"`);
  });

  test("biome jest declares the Jest globals for test files", () => {
    const biomePath = path.join(
      import.meta.dirname,
      "../config/biome/jest/biome.jsonc"
    );

    const biome = readFileSync(biomePath, "utf-8");

    expect(biome).toContain('"**/__tests__/**/*"');

    for (const name of ["describe", "expect", "it", "jest", "test"]) {
      expect(biome, name).toContain(`"${name}"`);
    }
  });

  test("eslint vitest enables typecheck so expectTypeOf counts as an assertion", async () => {
    const config = await readEslintConfig("vitest");

    // SAFETY: the vitest preset's test override is a flat-config entry, which
    // may carry a `settings` block alongside `files`.
    const override = findTestOverride(config) as
      | { settings?: { vitest?: { typecheck?: boolean } } }
      | undefined;

    expect(override?.settings?.vitest?.typecheck).toBe(true);
  });
});
