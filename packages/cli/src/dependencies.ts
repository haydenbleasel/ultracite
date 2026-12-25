import packageJson from "../package.json" with { type: "json" };
import type { options } from "./data/options";

type Linter = (typeof options.linters)[number];

type Frameworks = (typeof options.frameworks)[number];

/**
 * The single source of truth for which toolchain packages each linter setup
 * needs and which versions this Ultracite release was verified against.
 * `ultracite init` installs from these tables and `ultracite upgrade`
 * re-syncs an existing project against them.
 */

/**
 * The Biome release the presets are verified against. Init installs it
 * exactly so the generated config's rule keys always exist.
 */
export const biomeVersion = packageJson.devDependencies["@biomejs/biome"];

/**
 * Version ranges the presets require of the tools they configure. Declared as
 * optional peer dependencies so package managers warn on a mismatch, and read
 * by `ultracite doctor` to fail loudly when the installed tool is too old.
 */
export const toolchainPeerRanges = packageJson.peerDependencies;

export type ToolchainPackageName = keyof typeof toolchainPeerRanges;

export const oxlintJsPlugins = [
  "@interfere/landmines",
  "@shadcn/lint",
  "anti-slop",
  "eslint-plugin-drizzle",
  "eslint-plugin-github",
  "eslint-plugin-jsdoc",
  "eslint-plugin-playwright",
  "eslint-plugin-sonarjs",
  "eslint-plugin-tsdoc",
  "oxlint-plugin-react-doctor",
] as const;

export type OxlintJsPlugin = (typeof oxlintJsPlugins)[number];

// anti-slop is vendored inside the ultracite package, so it has no dev
// dependency to install.
type OxlintNpmJsPlugin = Exclude<OxlintJsPlugin, "anti-slop">;

export const isOxlintNpmJsPlugin = (
  jsPlugin: OxlintJsPlugin
): jsPlugin is OxlintNpmJsPlugin => jsPlugin !== "anti-slop";

/**
 * The first Bun release with `bun lint` and `bun fmt`, which the Bun
 * provider runs. Bun isn't an npm dependency of the project, so `ultracite
 * doctor` and the Bun commands name this version when the Bun on PATH can't
 * run them. Bun 1.4.4 shipped `bun fmt` but kept `bun lint` to canary builds
 * (oven-sh/bun#46438), and 1.4.5 was cut from 1.4.4 without the change that
 * lifts that (oven-sh/bun#46439). Bun 1.5.0 is the first release with it:
 * its `bun --help` lists `lint`, and its `bun lint` has `--no-script`.
 */
export const MIN_BUN_VERSION = "1.5.0";

/**
 * The Oxlint toolchain `init` installs and `upgrade` re-syncs, at the ranges
 * the presets were verified against. oxfmt is pre-1.0, so its caret range
 * holds the minor version and formatting doesn't change under a project
 * between Ultracite releases.
 */
export const OXLINT_TOOLCHAIN_DEV_DEPENDENCIES = {
  oxfmt: packageJson.devDependencies.oxfmt,
  oxlint: packageJson.devDependencies.oxlint,
  "oxlint-tsgolint": packageJson.devDependencies["oxlint-tsgolint"],
};

/**
 * Extra devDependencies oxfmt needs for a framework, keyed by framework. With
 * the `astro` option init sets, it formats the Astro code blocks in MDX files
 * (and, before 0.83, .astro files) through a bundled prettier-plugin-astro.
 * That loads @astrojs/compiler-rs from the project, and Astro only depends on
 * the compiler from version 7.
 */
export const oxfmtFrameworkDevDependencies: Partial<
  Record<Frameworks, Record<string, string>>
> = {
  astro: {
    "@astrojs/compiler-rs": packageJson.devDependencies["@astrojs/compiler-rs"],
  },
};

export const OXLINT_JS_PLUGIN_DEV_DEPENDENCIES = {
  "@interfere/landmines": packageJson.devDependencies["@interfere/landmines"],
  "@shadcn/lint": packageJson.devDependencies["@shadcn/lint"],
  "eslint-plugin-drizzle": packageJson.devDependencies["eslint-plugin-drizzle"],
  "eslint-plugin-github": packageJson.devDependencies["eslint-plugin-github"],
  "eslint-plugin-jsdoc": packageJson.devDependencies["eslint-plugin-jsdoc"],
  "eslint-plugin-playwright":
    packageJson.devDependencies["eslint-plugin-playwright"],
  "eslint-plugin-sonarjs": packageJson.devDependencies["eslint-plugin-sonarjs"],
  "eslint-plugin-tsdoc": packageJson.devDependencies["eslint-plugin-tsdoc"],
  "oxlint-plugin-react-doctor":
    packageJson.devDependencies["oxlint-plugin-react-doctor"],
} satisfies Record<OxlintNpmJsPlugin, string>;

/**
 * What a lint plugin requires at runtime but leaves out of its own
 * dependencies, so the linter can't load it from an install of the plugin
 * alone. eslint-plugin-drizzle has @typescript-eslint/utils in its
 * devDependencies (drizzle-team/drizzle-orm#1910). An ESLint setup gets that
 * package from typescript-eslint; an Oxlint one has to install it.
 */
export const undeclaredPluginDependencies: ReadonlyMap<
  string,
  Record<string, string>
> = new Map([
  [
    "eslint-plugin-drizzle",
    {
      "@typescript-eslint/utils":
        packageJson.devDependencies["@typescript-eslint/utils"],
    },
  ],
]);

/** The packages an Oxlint JS plugin needs installed: itself first. */
export const oxlintJsPluginDevDependencies = (jsPlugin: OxlintNpmJsPlugin) => ({
  [jsPlugin]: OXLINT_JS_PLUGIN_DEV_DEPENDENCIES[jsPlugin],
  ...undeclaredPluginDependencies.get(jsPlugin),
});

// The core preset sets no-unmodified-loop-condition's
// checkConditionalExpressions option, which ESLint 10.9 added, so the peer
// range starts there. @eslint/js is versioned separately from ESLint since 10
// (its latest is 10.0.x), so it takes its own range.
const supportedEslintVersion = toolchainPeerRanges.eslint;

export const eslintCoreDevDependencies = {
  "@eslint/js": packageJson.devDependencies["@eslint/js"],
  "@typescript-eslint/eslint-plugin":
    packageJson.devDependencies["@typescript-eslint/eslint-plugin"],
  "@typescript-eslint/parser":
    packageJson.devDependencies["@typescript-eslint/parser"],
  eslint: supportedEslintVersion,
  "eslint-config-prettier":
    packageJson.devDependencies["eslint-config-prettier"],
  "eslint-import-resolver-typescript":
    packageJson.devDependencies["eslint-import-resolver-typescript"],
  "eslint-plugin-compat": packageJson.devDependencies["eslint-plugin-compat"],
  "eslint-plugin-github": packageJson.devDependencies["eslint-plugin-github"],
  "eslint-plugin-html": packageJson.devDependencies["eslint-plugin-html"],
  "eslint-plugin-import-x":
    packageJson.devDependencies["eslint-plugin-import-x"],
  "eslint-plugin-jsdoc": packageJson.devDependencies["eslint-plugin-jsdoc"],
  "eslint-plugin-n": packageJson.devDependencies["eslint-plugin-n"],
  "eslint-plugin-promise": packageJson.devDependencies["eslint-plugin-promise"],
  "eslint-plugin-unicorn": packageJson.devDependencies["eslint-plugin-unicorn"],
  "eslint-plugin-unused-imports":
    packageJson.devDependencies["eslint-plugin-unused-imports"],
  globals: packageJson.devDependencies.globals,
  // The Stylelint preset parses .less and .scss files with these syntaxes.
  "postcss-less": packageJson.devDependencies["postcss-less"],
  "postcss-scss": packageJson.devDependencies["postcss-scss"],
  prettier: toolchainPeerRanges.prettier,
  "prettier-plugin-tailwindcss":
    packageJson.devDependencies["prettier-plugin-tailwindcss"],
  stylelint: toolchainPeerRanges.stylelint,
  // The Stylelint preset extends the standard config and loads the order
  // plugin by name, and Stylelint resolves both from the project.
  "stylelint-config-standard":
    packageJson.devDependencies["stylelint-config-standard"],
  "stylelint-order": packageJson.devDependencies["stylelint-order"],
} satisfies Record<string, string>;

// Extra ESLint devDependencies, keyed by the framework that needs them.
export const eslintFrameworkDevDependencies = {
  angular: {
    "@angular-eslint/eslint-plugin":
      packageJson.devDependencies["@angular-eslint/eslint-plugin"],
    // The rules for Angular templates, and the parser that reads them. The
    // plugin's peer range pins the parser to its own version.
    "@angular-eslint/eslint-plugin-template":
      packageJson.devDependencies["@angular-eslint/eslint-plugin-template"],
    "@angular-eslint/template-parser":
      packageJson.devDependencies["@angular-eslint/template-parser"],
  },
  astro: {
    "eslint-plugin-astro": packageJson.devDependencies["eslint-plugin-astro"],
    // Loaded by the astro/jsx-a11y/* rules the Astro preset enables; without
    // it every .astro file reports "you need to install eslint-plugin-jsx-a11y".
    "eslint-plugin-jsx-a11y":
      packageJson.devDependencies["eslint-plugin-jsx-a11y"],
    "prettier-plugin-astro":
      packageJson.devDependencies["prettier-plugin-astro"],
  },
  cypress: {
    "eslint-plugin-cypress":
      packageJson.devDependencies["eslint-plugin-cypress"],
  },
  drizzle: {
    "eslint-plugin-drizzle":
      packageJson.devDependencies["eslint-plugin-drizzle"],
  },
  jest: {
    "eslint-plugin-jest": packageJson.devDependencies["eslint-plugin-jest"],
  },
  nestjs: {
    "@darraghor/eslint-plugin-nestjs-typed":
      packageJson.devDependencies["@darraghor/eslint-plugin-nestjs-typed"],
  },
  next: {
    "@next/eslint-plugin-next":
      packageJson.devDependencies["@next/eslint-plugin-next"],
    "eslint-plugin-react-doctor":
      packageJson.devDependencies["eslint-plugin-react-doctor"],
  },
  playwright: {
    "eslint-plugin-playwright":
      packageJson.devDependencies["eslint-plugin-playwright"],
  },
  qwik: {
    // Qwik components are JSX, so the preset loads the JSX accessibility
    // rules too.
    "eslint-plugin-jsx-a11y":
      packageJson.devDependencies["eslint-plugin-jsx-a11y"],
    "eslint-plugin-qwik": packageJson.devDependencies["eslint-plugin-qwik"],
  },
  react: {
    "eslint-plugin-jsx-a11y":
      packageJson.devDependencies["eslint-plugin-jsx-a11y"],
    "eslint-plugin-react": packageJson.devDependencies["eslint-plugin-react"],
    "eslint-plugin-react-doctor":
      packageJson.devDependencies["eslint-plugin-react-doctor"],
    "eslint-plugin-react-hooks":
      packageJson.devDependencies["eslint-plugin-react-hooks"],
  },
  "react-native": {
    // eslint-plugin-react-native's rules call context.getSourceCode(), which
    // ESLint 10 removed; the preset wraps the plugin with @eslint/compat.
    "@eslint/compat": packageJson.devDependencies["@eslint/compat"],
    "@react-native/eslint-plugin":
      packageJson.devDependencies["@react-native/eslint-plugin"],
    "eslint-plugin-react-native":
      packageJson.devDependencies["eslint-plugin-react-native"],
  },
  remix: {
    "eslint-plugin-remix": packageJson.devDependencies["eslint-plugin-remix"],
  },
  solid: {
    // Solid components are JSX, so the preset loads the JSX accessibility
    // rules too.
    "eslint-plugin-jsx-a11y":
      packageJson.devDependencies["eslint-plugin-jsx-a11y"],
    "eslint-plugin-solid": packageJson.devDependencies["eslint-plugin-solid"],
  },
  storybook: {
    "eslint-plugin-storybook":
      packageJson.devDependencies["eslint-plugin-storybook"],
    // Required peer of eslint-plugin-storybook, which the preset imports;
    // without it the config fails to load.
    storybook: packageJson.devDependencies.storybook,
  },
  svelte: {
    "eslint-plugin-svelte": packageJson.devDependencies["eslint-plugin-svelte"],
    "prettier-plugin-svelte":
      packageJson.devDependencies["prettier-plugin-svelte"],
  },
  tanstack: {
    "@tanstack/eslint-plugin-query":
      packageJson.devDependencies["@tanstack/eslint-plugin-query"],
    "@tanstack/eslint-plugin-router":
      packageJson.devDependencies["@tanstack/eslint-plugin-router"],
    "@tanstack/eslint-plugin-start":
      packageJson.devDependencies["@tanstack/eslint-plugin-start"],
    "eslint-plugin-react-doctor":
      packageJson.devDependencies["eslint-plugin-react-doctor"],
  },
  turborepo: {
    "eslint-plugin-turbo": packageJson.devDependencies["eslint-plugin-turbo"],
  },
  vitest: {
    "@vitest/eslint-plugin":
      packageJson.devDependencies["@vitest/eslint-plugin"],
  },
  vue: {
    "eslint-plugin-vue": packageJson.devDependencies["eslint-plugin-vue"],
    // Accessibility rules for Vue templates, which eslint-plugin-vue lacks.
    "eslint-plugin-vuejs-accessibility":
      packageJson.devDependencies["eslint-plugin-vuejs-accessibility"],
  },
} satisfies Record<Frameworks, Record<string, string>>;

// Extra ESLint devDependencies of the presets init never adds itself, keyed by
// preset. A project installs them when it adds the preset; doctor and upgrade
// then hold them to these versions.
export const eslintOptInDevDependencies = {
  sonarjs: {
    "eslint-plugin-sonarjs":
      packageJson.devDependencies["eslint-plugin-sonarjs"],
  },
} satisfies Record<string, Record<string, string>>;

// Opens a dependency→version literal into a mutable accumulator so entries can
// be added under computed names without widening the literal's known type.
export const asDependencyVersionMap = (map: Record<string, string>) => map;

export const buildEslintDevDependencies = (frameworks: Frameworks[]) => {
  const devDependencies = asDependencyVersionMap({
    ...eslintCoreDevDependencies,
  });

  for (const framework of frameworks) {
    Object.assign(devDependencies, eslintFrameworkDevDependencies[framework]);
  }

  return devDependencies;
};

export const buildOxfmtFrameworkDevDependencies = (
  frameworks: Frameworks[]
) => {
  const devDependencies = asDependencyVersionMap({});

  for (const framework of frameworks) {
    Object.assign(devDependencies, oxfmtFrameworkDevDependencies[framework]);
  }

  return devDependencies;
};

/**
 * ESLint plugins whose `eslint` peer range stops before ESLint 10, though they
 * run on it. npm refuses to install them next to ESLint 10 (ERESOLVE), and
 * `--legacy-peer-deps` would only get that one install through, so for npm
 * projects init and upgrade add an `overrides` entry pointing their `eslint`
 * peer at the project's own. A test checks this list against the installed
 * plugins' peer ranges.
 */
export const eslintPeerOverridePackages: readonly string[] = [
  "eslint-plugin-jsx-a11y",
  "eslint-plugin-react",
  "eslint-plugin-react-native",
];

/**
 * eslint-plugin-turbo's `turbo` peer range. npm refuses to install the plugin
 * next to an older turbo (ERESOLVE), so init only pre-selects the Turborepo
 * preset for a project whose `turbo` range reaches it. A test checks it
 * against the installed plugin's peer range.
 */
export const eslintPluginTurboPeerRange = ">2.0.0";

/** The package name of a `name@version` spec. */
const specName = (spec: string): string => {
  const versionAt = spec.lastIndexOf("@");

  return versionAt > 0 ? spec.slice(0, versionAt) : spec;
};

/** The packages among `name@version` specs whose ESLint peer npm rejects. */
export const eslintPeerOverridesFor = (specs: readonly string[]): string[] =>
  eslintPeerOverridePackages.filter((name) =>
    specs.some((spec) => specName(spec) === name)
  );

/**
 * Packages init adds to a project directly whose `typescript` peer range
 * stops before TypeScript 7, though the plugins that need them run on it. npm
 * refuses to install them next to TypeScript 7, now or when the project moves
 * to it, so npm projects get an `overrides` entry for them too. A test checks
 * this list against the installed packages' peer ranges.
 */
export const typescriptPeerOverridePackages: readonly string[] = [
  "@typescript-eslint/utils",
];

/** The packages among `name@version` specs whose TypeScript peer npm rejects. */
export const typescriptPeerOverridesFor = (
  specs: readonly string[]
): string[] =>
  typescriptPeerOverridePackages.filter((name) =>
    specs.some((spec) => specName(spec) === name)
  );

const eslintDevDependencyNames = new Set([
  ...Object.keys(eslintCoreDevDependencies),
  ...Object.values({
    ...eslintFrameworkDevDependencies,
    ...eslintOptInDevDependencies,
  }).flatMap((dependencies) => Object.keys(dependencies ?? {})),
]);

// The Oxlint toolchain and the JS plugins an Oxlint config can load. Bun
// reads the same configs and runs their JS plugins, and the editor
// extensions run oxlint, oxfmt and oxlint-tsgolint on them, so switching
// between Oxlint and Bun prunes nothing either way.
const oxlintDependencyNames = new Set([
  ...Object.keys(OXLINT_TOOLCHAIN_DEV_DEPENDENCIES),
  ...Object.keys(OXLINT_JS_PLUGIN_DEV_DEPENDENCIES),
  ...Object.values(oxfmtFrameworkDevDependencies).flatMap(Object.keys),
]);

export const dependencyNamesByLinter = {
  biome: new Set(["@biomejs/biome"]),
  bun: oxlintDependencyNames,
  // Only the Oxlint setup installs eslint-plugin-tsdoc, but it's an ESLint
  // plugin an ESLint config may load too, so ESLint setups don't prune it.
  // eslint-plugin-prettier and stylelint-prettier are what earlier versions
  // installed to run Prettier inside ESLint and Stylelint, and
  // stylelint-config-idiomatic-order is where the Stylelint preset took its
  // property order from before it held the list itself, so switching linters
  // still removes them.
  eslint: new Set([
    ...eslintDevDependencyNames,
    "eslint-plugin-prettier",
    "eslint-plugin-tsdoc",
    "stylelint-config-idiomatic-order",
    "stylelint-prettier",
  ]),
  oxlint: oxlintDependencyNames,
} satisfies Record<Linter, Set<string>>;
