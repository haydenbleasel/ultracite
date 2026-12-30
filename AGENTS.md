# AGENTS.md

Guide for coding agents working in this repository. The code standards Ultracite ships live in `skills/ultracite/references/code-standards.md`; this file covers how the repo is put together and how to change it safely.

## What this is

Ultracite is a zero-config linting and formatting preset for JS/TS projects, published to npm as `ultracite`. It ships:

- **Presets** for three linter backends: Oxlint + Oxfmt (recommended), Biome, and ESLint + Prettier + Stylelint, each with core and per-framework variants. A fourth provider, Bun, runs the Oxlint and Oxfmt presets with `bun lint` and `bun fmt`.
- **A CLI** (`ultracite init | check | fix | doctor | upgrade`) that installs the toolchain, writes config files, wires editors, git hooks, and AI agent rules, and shells out to the chosen linter.
- **An agent skill** (`skills/ultracite`) that ships inside the npm package.

The docs site at https://www.ultracite.ai lives in this repo too.

## Repo map

```
packages/cli/                 The published `ultracite` package
  src/index.ts                Bin entry: checks the Node.js version, then loads cli.ts
  src/cli.ts                  Commander entry; every subcommand is registered here
  src/ensure-node-engine.ts   The version check: an upgrade message on a Node.js too old to load the CLI
  src/commands/               check, fix, doctor, upgrade
  src/initialize.ts           `ultracite init` orchestration (prompts + flags)
  src/linters/                One adapter per tool: biome, eslint, oxlint, oxfmt, prettier, stylelint, plus Vite+ (vite-plus*.ts); bun.ts spawns `bun lint`/`bun fmt`
  src/integrations/           husky, lefthook, lint-staged, pre-commit
  src/agent-fix/              `fix --claude` / `fix --codex`: hand remaining diagnostics to an agent CLI
  src/data/                   Static tables: agents, editors, hooks, options, providers, rules (AGENTS.md template)
  src/dependencies.ts         Toolchain versions + peer ranges read from package.json; what `init` installs
  config/                     The presets (see "Presets" below)
  __tests__/                  bun:test suite, one file per source module, plus lint-for-real fixtures
  scripts/                    generate-dts, copy-skill, compare-rule-parity, vendor-anti-slop, sync-bun-rules, and the Biome, ESLint, Stylelint and Vite+ smoke tests
  build.ts                    Bun.build -> dist/ (index.js is the bin; it loads cli.js and a shared chunk. Minified ESM, deps external)
apps/docs/                    Docs + marketing site (blume on Astro, deployed to Cloudflare Workers)
  docs/**/*.mdx               Documentation content; meta.ts files order the sidebar
  blog/*.mdx                  Research posts (served at /research), each with a page in pages/research (see "Research posts" below)
  pages/                      Custom .astro routes: the homepage, landing pages, the research index and posts
  scripts/framework-data.ts   Writes the rules and reports the framework pages show (see "Docs site" below)
  blume.config.ts             Site config, content sources, redirects under /docs/*
skills/ultracite/             Source of the agent skill; copied into packages/cli/skills on pack
benchmark/                    PR-time performance regression gate for check/fix across all providers
research/                     Research harnesses: verified bibliography, real-codebase corpus, agent fix experiment (see research/README.md)
visibility/                   Tests of how people and agents find Ultracite, such as which linter an agent picks unprompted (see visibility/README.md)
scripts/                      validate-configs (loads every preset + runs the ESLint/oxlint parity check)
patches/                      bun patchedDependencies (currently oxfmt)
.changeset/                   Changesets; every user-facing change needs one
tmp/                          Gitignored scratch area for hand-testing the CLI against a sample project
```

## Toolchain

- **Bun 1.5.x** is the package manager, test runner, script runner, and bundler. Never use npm/yarn/pnpm here. Lockfile is `bun.lock`.
- **Turbo** fans out `build`, `test`, `types`, `dev` across workspaces.
- **TypeScript** type checks run through `bun check` (Bun's built-in checker, 1.4.3+), not `tsc`. It reports what `tsc` from the TypeScript 7 version bundled with Bun reports (`bun -p process.versions.typescript`), so upgrading Bun can change the checker version. `bun run types` at the root.
- **The repo lints itself with Oxlint + Oxfmt** via `oxlint.config.ts` and `oxfmt.config.ts` at the root, which extend the shipped core, react, astro and anti-slop presets. Do not run Biome, ESLint or Prettier on repo source; those tools are dev dependencies only so the presets can be validated.
- Don't leave TODO or FIXME comments in new code. For an existing one, do the task, delete it if it's done, or leave it; never reword it to get past the linter.
- The published CLI must run on **Node 22.18+ and Bun**, on Linux and Windows (`engines` in `packages/cli/package.json`). 22.18 is the first Node 22 that loads the `oxlint.config.ts` init writes. Don't raise the floor to match what a lint plugin declares: on a Node outside `engines`, npm resolves a plain `npx ultracite` to the newest release that accepts it, without saying so, which left Node 24.0 to 24.14 on 8.0.2 from 8.1.0 to 8.4.1. Check a new runtime dependency's `engines` against the floor. `dependencies.test.ts` checks the `engines` of every package `init` installs, with an allowlist for the ESLint setup's packages that declare more, and CI starts the built CLI on each runtime, including 22.18.0 and 24.0.0, where it also lints with every ESLint and Stylelint preset. On a Node major below the lowest one in `engines`, where the CLI's dependencies stop loading, the bin prints an upgrade message and exits 1 before it imports anything else (`src/ensure-node-engine.ts`; CI checks it on Node 20). Every other runtime is let through, including releases outside `engines` and any Bun, which reports a Node version of its own, so don't widen the check to the whole range. Keep `index.ts` and `ensure-node-engine.ts` free of imports that need a newer Node. It spawns the linters rather than bundling them, so keep new runtime dependencies to a minimum and avoid Bun-only APIs in `src/`. (Scripts, tests and `build.ts` may use Bun APIs.)

## Commands

Run from the repo root unless noted.

| Task | Command |
| --- | --- |
| Install | `bun install` |
| Build the CLI | `bun run build --filter ultracite` |
| Build everything (incl. docs) | `bun run build` |
| Run all tests | `bun test` |
| Run one test file | `bun test packages/cli/__tests__/oxlint.test.ts` |
| Coverage | `bun run test:coverage` |
| Lint + format check (repo source) | `bun run check` |
| Auto-fix lint + format | `bun run fix` |
| Type check | `bun run types` |
| Validate every preset + rule parity | `bun run validate:configs` |
| Run the CLI against a real Vite+ (needs the network) | `bun run smoke:vite-plus` |
| Docs dev server | `bun run dev --filter docs` (or `cd apps/docs && bun dev`) |
| Benchmark a packed build | See `benchmark/README.md` |
| Add a changeset | `bun changeset` |

`bun run check` and `bun run fix` execute the CLI straight from source (`packages/cli/src/index.ts`), so they need no build step. The husky pre-commit hook runs, in order: CLI build, tests, check, types, validate:configs. Anything that fails there fails CI too.

### Before you finish a change

1. `bun run fix` (formats and autofixes), then `bun run check` must be clean.
2. `bun run types`
3. `bun test`
4. `bun run validate:configs` if you touched anything under `packages/cli/config`.
5. `bun run smoke:vite-plus` if you touched the Vite+ modules, or `check`, `fix`, `doctor` or `init` where they branch on Vite+.
6. Add a changeset if the published package's behaviour changed (see Releasing).

## Presets (`packages/cli/config`)

Layout mirrors the package `exports` map in `packages/cli/package.json`:

```
config/oxlint/<preset>/index.mjs      ->  import "ultracite/oxlint/<preset>"
config/eslint/<preset>/eslint.config.mjs -> import "ultracite/eslint/<preset>"
config/biome/<preset>/biome.jsonc     ->  "extends": ["ultracite/biome/<preset>"]
config/oxfmt/index.mjs                ->  "ultracite/oxfmt"
config/prettier/prettier.config.mjs   ->  "ultracite/prettier"
config/stylelint/stylelint.config.mjs ->  "ultracite/stylelint"
config/bun/index.mjs                  ->  "ultracite/bun" (the Bun provider's defineConfig)
config/shared/ignores.mjs             ->  canonical ignore list for every tool
```

Presets: `core` plus framework variants (`angular`, `astro`, `cypress`, `drizzle`, `jest`, `nestjs`, `next`, `playwright`, `qwik`, `react`, `react-native`, `remix`, `solid`, `storybook`, `svelte`, `tanstack`, `turborepo`, `vessel`, `vitest`, `vue`; `vessel` adds no rules and only turns off core's in Vessel's pages and route handlers, `cypress` and `storybook` only have rules on ESLint, and `react-native` and `turborepo` only on ESLint and Biome, as have `playwright` and `drizzle` without Oxlint's opt-in `playwright/js-plugins` and `drizzle/js-plugins`), for oxlint and eslint also `gdp` (opt-in, never added by init), for oxlint also `js-plugins`, `next/js-plugins`, `tanstack/js-plugins`, `playwright/js-plugins`, `drizzle/js-plugins`, `anti-slop`, `shadcn`, `landmines` and `typed-javascript` (opt-in, never added by init), for eslint also `sonarjs` with its `sonarjs/type-aware` add-on (opt-in, never added by init), and for eslint and biome `type-aware`, plus `<framework>/type-aware` add-ons on eslint for frameworks whose plugins have type-aware rules.

SonarJS (`eslint-plugin-sonarjs`) stays out of ESLint's `core` and `type-aware` because its license restricts using AI on what it reports. `src/agent-fix/sonarjs.ts` finds it in a project's config: `fix --claude` and `--codex` then refuse to run, and `fix --hook` leaves its reports out of what the agent gets. A preset that loads the plugin has to be in that file's `eslintSources`.

### The Bun provider

`bun lint` and `bun fmt` reimplement oxlint and oxfmt and read their configs, so Bun has no presets of its own. Its configs are the Oxlint provider's, with `defineConfig` imported from `ultracite/bun`, which is also how `detectLinter` tells the two apart (`isBunConfig` in `utils.ts`, a scan for the module names that follow `from`, not a parse, because it runs on every check; a comment, the text of another string or an `import type` imports nothing). A nested config names its provider the same way, so a switch between `--linter oxlint` and `--linter bun` rewrites that import in every Oxlint config module below the root (`oxlint.findNestedConfigs`, a glob, since `--workspace-framework` takes any folder), not only the ones `--workspace-framework` names. `oxlint.retargetWorkspaceConfig` reads only the file's imports and edits each module name where the parser found it, so the export can be built any way and the comments stay; it also repoints a root config that init renamed to `.mts`, wherever the file names it (`readModuleSpecifiers`). A project is on whichever provider its root config is written for, so init asks `oxlint.leavesRootConfig` before it sets anything up (`settleProvider` in `initialize.ts`) and, for a root config it can't rewrite, runs as the provider that config is on, with a warning. Don't add a step that follows the linter init was asked for after that point. The Husky hook is written for the linter `fix` will run (`setupLinting` resolves to it), which is another one again when an interactive run keeps a Biome or ESLint config. The other names a config has for `defineConfig` (`defineConfig as dc`, `import * as ox`) move with it in both adapters, except a namespace of `oxfmt` that the kept code reads more than `defineConfig` from, which stays on `oxfmt` (`readsAnotherMember` in `linters/oxfmt.ts`); the Oxlint adapter moves its namespace regardless, because there the provider's `defineConfig` is what drops the rules Bun lacks. Bun supplies `oxlint` and `oxfmt`, with `defineConfig` and nothing else, to the config it loads, so a config that imports from them loads under `bun lint` and `bun fmt` with neither installed. It doesn't type check, though, and the Oxlint config's import is what picks the provider. That `defineConfig` drops the rules Bun doesn't implement from extended presets, using the rule list in `config/bun/rules.mjs`, and swaps a setting Bun's copy of a rule reads differently for one it can take (`bunRuleSettings`; drop `preserve-caught-error` from it once Bun's `requireCatchParameter` leaves alone a `catch` that throws nothing). Bun's rules are a fixed snapshot of oxlint's, so a toolchain bump that enables a rule Bun lacks shows up in the dropped-rules snapshot in `__tests__/bun-config.test.ts`; re-run `bun run packages/cli/scripts/sync-bun-rules.ts [path-to-bun]` after a Bun upgrade. The same test file lints `__tests__/fixtures/bun-lint` with the Bun running the tests, so the suite needs a Bun that has `bun lint` (1.5.0 or later). `bun lint`/`bun fmt` run a package.json `lint`/`fmt` script instead when there is one, unless they're passed `--no-script`, so spawn them through `spawnBun` in `src/linters/bun.ts`, which adds it, never `spawnSync("bun", ...)`. Both tools take `--staged` and `--changed`, which `check` and `fix` forward to `bun fmt` as well as `bun lint` (`bunFileSelectionArgs`); the Husky integration's hook for a Bun project is just `ultracite fix --staged`, which init rewrites when the project moves to another linter (`husky.hasBunStagedSection`). Oxlint and ESLint exit on those flags and their formatters never get them, so on those linters and on Vite+ `fix` refuses them before running anything (`assertGitSelectionSupported`); Biome takes them itself. The agent path keeps `bun fmt`'s result and stops on a failure the lint report doesn't explain with a fatal diagnostic (`checkFormatter` in `agent-fix/linters.ts`), as it does for `vp fmt`. `bun lint --fix` applies fixes one pass at a time and prints diagnostics a fix has settled, as Oxlint does, so `fix` gives it the same passes (`runOxlintConfigFix` in `commands/fix.ts`); `bun lint` doesn't inherit `env` through `extends` either, so doctor's and upgrade's `env` check covers Bun.

### Rules for changing rules

- **Oxlint is the benchmark.** Decide a rule's severity in `config/oxlint/<preset>/index.mjs` first, then mirror it in ESLint and Biome. `packages/cli/scripts/compare-rule-parity.ts` fails CI on any ESLint/oxlint divergence that is not in its `allowlist` with a reason.
- **Prefer maximum strictness over parity with a tool's defaults.** Every non-nursery rule a plugin implements is listed explicitly in the oxlint presets; ESLint presets enable every non-deprecated plugin rule and then override to match oxlint. Turn a rule off only with a comment saying why (false positives, upstream bug with a link, conflicts with another rule).
- Framework presets must only contain rules from the plugins they enable. `__tests__/oxlint-config.test.ts` asserts this and also that mutually exclusive rules are never both on.
- Rules that need type information are opt-in and never run from `core`. ESLint keeps them in `eslint/type-aware` and the `eslint/<framework>/type-aware` add-ons (split out with `config/eslint/core/type-checked.mjs`; the ESLint smoke test lints every framework preset without type information to catch new ones), Biome in `biome/type-aware`, and Oxlint lists them in core but runs them only with `options.typeAware` and `oxlint-tsgolint`. `init --type-aware` turns them on for each linter.
- On Oxlint the type-aware rules run on JavaScript files too, except the ones untyped code can't pass: core's JavaScript override turns off, for `.js`, `.jsx`, `.cjs` and `.mjs` files, a rule that reports a value for being `any` (the `no-unsafe-*` rules, `strict-boolean-expressions`) or whose only fix is a type annotation (`prefer-readonly`) (#890). The opt-in `typed-javascript` preset turns the first kind back on with core's settings, for JavaScript typed with JSDoc. It leaves the second kind off, because Oxlint's fixes for those rules write TypeScript syntax into the JavaScript file (see "Rules waiting on a release"). A type-aware rule added to core goes either in that override, and in the `typed-javascript` preset if it is the first kind, or in `TYPE_AWARE_RULES_ON_JAVASCRIPT` in `oxlint-config.test.ts`, which fails until it is in one. To tell which, run the rule over `__tests__/fixtures/type-aware-javascript/src`. For a rule that goes in the preset, add code that trips it to `__tests__/fixtures/type-aware-typed-javascript/src`: a test runs every kind of fix over a copy of that fixture and fails if a file no longer parses as JavaScript. Keep it an override that turns rules off for JavaScript, not one that turns them on for TypeScript: Oxlint applies a preset's overrides after a config's own `rules`, so the first only stops those settings reaching JavaScript files, and the second would stop them reaching TypeScript files.
- Ignore patterns go in `config/shared/ignores.mjs` only. The prebuild step syncs them into `biome/core/biome.jsonc` `files.includes`; the other tools import the module directly. `**/node_modules` must stay in that list (oxlint only skips node_modules via .gitignore; issue #737).
- The Stylelint preset's property order is the list in `config/stylelint/property-order.mjs`, copied from `stylelint-config-idiomatic-order` 10.0.0 (unmaintained, and its `stylelint-order` can't fix on Stylelint 18), and the preset loads `stylelint-order` itself. `__tests__/stylelint-config.test.ts` locks the list with a hash and the Stylelint smoke test checks what `--fix` writes. Changing the order reorders declarations in every project, so it needs a changeset that says so.
- Rule maps are grouped by plugin (`// ── eslint ──` style section comments) and alphabetised within each group. The `sort-keys` lint rule is off for preset files, so keep that order by hand.

### Generated files (do not hand-edit)

- `config/oxlint/**/index.d.mts` and `config/oxfmt/index.d.mts`: gitignored, and written by `packages/cli/scripts/generate-dts.ts` on `bun install` (the root `prepare` script) and on every build (`prebuild`). They ship in the npm package through `files`. Run `bun run generate` after changing a preset if you need fresh types without a build; the tests and `bun run types` read them. Each default export is declared with the type TypeScript infers for the preset's `defineConfig()` call, so the build fails if that call doesn't type-check (a plain shared object spread into it needs a JSDoc `@satisfies`, as `react/jsx-a11y.mjs` has). The script uses the `typescript` package's JS API, so check that it still exists before moving that devDependency to TypeScript 7.
- `config/biome/core/biome.jsonc` -> `files.includes`: synced from `shared/ignores.mjs` by the same script.
- `config/bun/rules.mjs` and `rules.d.mts`: every rule name `bun lint` knows, written by `packages/cli/scripts/sync-bun-rules.ts`.
- `config/oxlint/anti-slop/plugin.mjs` and `plugin.d.mts`: a vendored bundle of https://github.com/dmmulroy/anti-slop. Re-vendor with `bun run packages/cli/scripts/vendor-anti-slop.ts [ref]` and bump `PINNED_REF`; then update the rule list in `anti-slop/index.mjs`.
- `packages/cli/skills/`: gitignored copy of `skills/ultracite`, refreshed by `prepack`. Edit `skills/ultracite` at the repo root.

### Adding a framework preset

1. Add `config/oxlint/<name>/index.mjs`, `config/eslint/<name>/eslint.config.mjs` and `config/biome/<name>/biome.jsonc`.
2. Add the framework to `src/data/options.ts` and, for ESLint, the plugin versions to `src/dependencies.ts` (`eslintFrameworkDevDependencies`).
3. Make sure each linter adapter in `src/linters/` extends the new preset when the framework is selected, and add tests in the matching `__tests__` file. Add a fixture to `packages/cli/scripts/biome-smoke.ts` and `eslint-smoke.ts`, which fail for a preset without one; both load the preset with the installed linter and check that its rules report.
4. Run `bun run validate:configs`; the parity script must pass or get an allowlisted, justified exception.
5. Document it in `apps/docs/docs/(get-started)/languages.mdx` and the provider pages, and give it a page at `/presets/<name>` (see "Docs site").

### Oxlint JS plugins

`js-plugins` bridges `eslint-plugin-github`, `eslint-plugin-sonarjs` and `oxlint-plugin-react-doctor` through oxlint's `jsPlugins`. They are opt-in via `init --js-plugins` because they are much slower (issue #741 is why the benchmark exists). Their npm packages must be **root** devDependencies so a clean install can load `oxlint.config.ts`. `anti-slop`, `@shadcn/lint`, `@interfere/landmines`, `eslint-plugin-playwright` (`playwright/js-plugins`), `eslint-plugin-drizzle` (`drizzle/js-plugins`) and `gdp` are standalone presets extended directly, not through `selectJsPlugins`. `gdp` loads its plugin from `@gdp-ts/core`, which is a runtime library in user projects, so init must never install or prune it.

`eslint-plugin-drizzle` requires `@typescript-eslint/utils` without declaring it, so `init` and `upgrade` install that package with the plugin and `doctor` checks that Node finds it from there (`undeclaredPluginDependencies` in `dependencies.ts`). Being installed directly, it also brings a `typescript` peer range that leaves out TypeScript 7, which only npm enforces, so npm projects get an `overrides` entry (`typescriptPeerOverridePackages`). `dependencies.test.ts` fails when a plugin release declares the package, and both entries can go then.

## The CLI (`packages/cli/src`)

- `index.ts` is the bin: it runs the Node.js version check and then imports `cli.ts`, which registers commands with Commander. `check` and `fix` pass unknown flags straight through to the underlying linter via `linter-args.ts`; keep that behaviour when adding options.
- Each `linters/*.ts` adapter exposes the same shape (`exists`, `create`, `update`, `check`, `fix`, ...) and is the only place that knows a tool's config filename and CLI flags. `utils.ts` holds the config-name tables and `detectLinter`.
- `config-resolution.ts` finds the active linter and config; throw `UltraciteSetupError` for user-facing setup problems and `LinterExitError` to propagate a linter's exit code (`run-command.ts`).
- Spawn processes through `spawn-sync.ts`, never `node:child_process` directly. It normalises Windows `.cmd` shims and is what tests mock.
- Write project files through `writeProjectFile` / `updatePackageJson` in `utils.ts`; they guard against writing outside the project.
- `data/rules.ts` is the template for the block `init` writes into a project's `AGENTS.md` (and `replit.md`). It tells the project's agent how to use Ultracite: the commands, when to run them, and how to fix what they report. It is in every session's context, so it must not restate the rules, which the linter reports by name; `data-rules.test.ts` caps its length. A line belongs under "Fixing what it reports" only when an experiment in `research/agent-experiment` shows agents taking an edit that quiets the linter and leaves the problem. The code standards themselves live in `skills/ultracite/references/code-standards.md`, which an agent loads on demand.
- `init` finds that block by the `RULES_START` and `RULES_END` markers, so its text can change freely between releases. `agents.ts` still recognises the unmarked `# Ultracite Code Standards` block earlier versions wrote, to replace it in place.
- `dependencies.ts` derives everything `init` and `upgrade` install from `packages/cli/package.json`. Do not hardcode versions elsewhere.
- The ESLint Playwright preset's `*.{test,spec}.*` glob matches Vitest, Jest and `node:test` files too, which Playwright's rules misread. So init writes `scopePlaywright({ basePath, files })` in its place, with the files from `playwright-test-files.ts`. That module reads `testDir` and `testMatch` from every `playwright*.config.*` as text and never runs one. When a config can't be read, the preset stays unscoped and init warns. `basePath: import.meta.dirname` keeps the patterns matching when a workspace config spreads the root one, because ESLint reads `files` relative to the nearest config. Oxlint's opt-in `playwright/js-plugins` preset is scoped from the same module, through a `const playwrightJsPlugins = scopePlaywright({ files })` that init writes ahead of the export and keeps as written on a rerun (`extras.scopedPlaywright` in `linters/oxlint.ts`). Oxlint has no `basePath`: it matches every pattern from the folder of the config that lints a file, extended configs' included, so a workspace config that extends the root loses the root's scope, and `createWorkspace` scopes it to the workspace's own tests when the root loads the plugin. Vite+'s merge is planned synchronously, so init reads the tests first and passes them in as `playwrightFiles`.
- No `catalog:` references in the published package; changesets cannot resolve them.

### Vite+

`init --linter vite-plus` is Oxlint and Oxfmt run by [Vite+](https://viteplus.dev/guide) instead of installed on their own. `vite-plus` is a value of init's `--linter` flag and nothing more (`options.initLinters`, not `options.linters`): past the flag it isn't a `Linter` value, so the linter stays `oxlint`, and `detectToolchain` in `config-resolution.ts` returns the Vite+ setup beside it, which `check`, `fix`, `doctor`, `upgrade` and `fix --claude` branch on.

- `linters/vite-plus.ts` merges the presets into the project's `vite.config.ts` with text edits, so the user's formatting and comments survive, and refuses a config it can't edit safely (a function export, a spread, computed `lint` or `fmt`). The first merge spreads Ultracite's `ignorePatterns` and `env` ahead of the project's own, the way migrating an `.oxlintrc.json` does; once the presets are applied the values are the project's and stay as written. The preset imports go where Ultracite's Oxfmt preset sorts them when the config's own package imports are in order, so the merged file isn't reported for its import order. `linters/vite-plus-config.ts` reads a config and detects a merged one, and `linters/vite-plus-runner.ts` runs `vp`.
- `check` and `fix` run one `vp check` when every flag is one it takes. For any other flag (a reporter, say) the run is split into `vp lint` and `vp fmt`, which leans on things Vite+ accepts but doesn't document: `--config` on both, `--type-check-only` on `vp lint`, and the `resolveConfigFromFile` export of `vite-plus`.
- The unit tests mock `vp`. `bun run smoke:vite-plus` (`packages/cli/scripts/vite-plus-smoke.ts`) installs the Vite+ release pinned in `VITE_PLUS_VERSION` into a temporary project and runs init, check, a split run, fix and doctor against it, and CI runs it in the `validate-configs` job. It isn't part of `validate:configs` because the install needs the network and the pre-commit hook runs that.
- Don't add `vite-plus` to this repo's devDependencies. It puts `tsrs-lint` in `node_modules/.bin`, which Oxlint prefers to `oxlint-tsgolint`, so the repo's own type-aware rules would change engine. For the same reason a Vite+ project's type-aware rules run on the engine Vite+ bundles, and init installs no `oxlint-tsgolint` there.

### Toolchain version bumps

`peerDependencies` in `packages/cli/package.json` are what `ultracite doctor` checks and what package managers warn about. When a bump enables rules or options older tool releases do not know:

1. Raise the matching peer range to the new minimum.
2. State the new minimum on its own line in the changeset (e.g. `Requires oxlint >= 1.82.0`).

Vite+ pins exact versions of Oxlint and oxfmt, and `init --linter vite-plus` and `doctor` refuse a Vite+ whose pins are below the peer ranges. So before raising the `oxlint` or `oxfmt` floor, check what the latest Vite+ pins (`bun info vite-plus dependencies`). A floor above it locks Vite+ projects out until Vite+ catches up: hold the bump if you can, and otherwise say so in the changeset. Then set `VITE_PLUS_VERSION` in `packages/cli/scripts/vite-plus-smoke.ts` to a release that meets the floor, run `bun run smoke:vite-plus`, and put the new minimum in the changeset (`Requires vite-plus >= 1.9.0`). Run the smoke test against each new Vite+ release too, since it is what notices a flag from the list under "Vite+" going away.

Lint plugins have no peer ranges. `doctor` checks each plugin the project's config loads against its devDependency range (the one `init` and `upgrade` install), so bumping a plugin raises the floor doctor enforces. `src/configured-plugins.ts` decides which plugins a config loads, and `upgrade` reinstalls the same set, so anything doctor flags is something upgrade can fix. Keep the two reading from it.

### Rules waiting on a release

Some rules are off, or missing, only until a linter or plugin changes. Nothing else flags the day that happens, so check this list on every bump, act on anything that has moved, and remove the entry.

| Tool | Rule | Waiting for | When it lands |
| --- | --- | --- | --- |
| Oxlint | `no-useless-assignment` | Leaving nursery | Enable it in core. Dead stores are ESLint-only until then. |
| Oxlint, ESLint | `jsdoc/no-bad-blocks` | Oxlint leaving Solid's comment markers alone: [oxc-project/oxc#31293](https://github.com/oxc-project/oxc/issues/31293), with a fix open ([#31294](https://github.com/oxc-project/oxc/pull/31294)). The rule's fix turns `/*@once*/` and `/* @refresh reload */` into JSDoc blocks, which Solid's compiler and solid-refresh then no longer read. eslint-plugin-jsdoc leaves them alone from 65.8.3 ([gajus/eslint-plugin-jsdoc#2017](https://github.com/gajus/eslint-plugin-jsdoc/issues/2017)) | Turn it on in `oxlint/core` and in ESLint's `jsdoc.mjs` with its default options, with the `oxlint` peer range at the release that has the fix (check what Vite+ pins first) and `eslint-plugin-jsdoc` at 65.8.3 or later. |
| Biome | `noImpliedEval` | Leaving nursery | Enable it in core. Biome flags no `new Function` or string timers until then. |
| Biome | `noFloatingPromises` | Leaving nursery | Enable it in `biome/type-aware`. `noVoid` is already off for it. |
| Biome | `useConsistentFunctionStyle` | Leaving nursery | Enable it in core to match `func-style`. |
| ESLint | `jsx-a11y/prefer-tag-over-role` | A release with the fix for [jsx-eslint/eslint-plugin-jsx-a11y#1102](https://github.com/jsx-eslint/eslint-plugin-jsx-a11y/issues/1102) (the rule crashes the run on an object-valued `role`) | Turn it back on and drop its parity allowlist entry. |
| Oxlint | `jsx-a11y/label-has-associated-control` in the `solid` and `qwik` presets | [oxc-project/oxc#28047](https://github.com/oxc-project/oxc/issues/28047): `settings` from an extended config applying. Solid and Qwik write a label's target as `for`, which the rule only accepts through `settings["jsx-a11y"].attributes`, so from a preset it reports every `<label for="…">` | Add `settings` with `htmlAttributeSettings` (`config/shared/jsx-a11y.mjs`) to both presets, drop the two `off` entries so the React options apply, and update the fixture tests in `oxlint-config.test.ts` that assert the rule is silent. |
| Oxlint, ESLint | The jsx-a11y handler rules on Qwik (`click-events-have-key-events`, `mouse-events-have-key-events`, `interactive-supports-focus`, `no-static-element-interactions`, `no-noninteractive-element-interactions`) | Oxlint and eslint-plugin-jsx-a11y recognising Qwik's `onClick$` handler names: [oxc-project/oxc#29332](https://github.com/oxc-project/oxc/issues/29332) and [jsx-eslint/eslint-plugin-jsx-a11y#1108](https://github.com/jsx-eslint/eslint-plugin-jsx-a11y/issues/1108). The rules are on and silent until then | A test in `oxlint-config.test.ts` and the Qwik fixture in `eslint-smoke.ts` fail. Flip their expectations, and remove the limit from the Qwik presets' comments, `languages.mdx` and `configuration.mdx`. Expect new errors in Qwik projects, so say so in the changeset. |
| Oxlint, ESLint | The same handler rules on Solid's `on:click` | Oxlint and eslint-plugin-jsx-a11y recognising that form (the same two issues). Both already match lowercase `onclick` | Remove the limit from the Solid presets' comments and the docs. |
| Oxlint, ESLint | `vitest/prefer-importing-vitest-globals` | The rule leaving alone a `test`, `expect` or other name the file already imports from another module (`@playwright/test`, `bun:test`, `node:test`). Today it reports it as a global and its fix adds a second import from `vitest`, which doesn't parse: [oxc-project/oxc#29284](https://github.com/oxc-project/oxc/issues/29284) and [vitest-dev/eslint-plugin-vitest#864](https://github.com/vitest-dev/eslint-plugin-vitest/issues/864) | Turn it back on in both vitest presets and flip the `forbid` in the vitest fixture of `eslint-smoke.ts`. |
| ESLint | `solid/removed-api` | eslint-plugin-solid checking the installed Solid version. Today the rule reports the APIs Solid 2.0 removed (`onMount`, `batch`, `mergeProps`, `solid-js/web` imports) in Solid 1.x projects too, whatever `settings.solid.version` says | Turn it back on in the Solid ESLint preset. |
| Oxlint, Biome, ESLint | `consistent-type-imports` / `useImportType` in the `nestjs` and `angular` presets | Oxlint and Biome leaving alone an import that decorator metadata needs at runtime: [oxc-project/oxc#28813](https://github.com/oxc-project/oxc/pull/28813) and [biomejs/biome#10496](https://github.com/biomejs/biome/pull/10496), both open pull requests. Until then the fix writes `import type` for an injected class or a `@Body()` DTO, which compiles and then fails at runtime | Turn the rule back on in both presets in all three linters, with whatever option the two releases add. On ESLint, set `parserOptions.emitDecoratorMetadata` and `experimentalDecorators` in the `nestjs` preset: typescript-eslint already holds back when it sees both, without type information. Angular sets neither flag, so check what its compiler needs before turning the rule on there. Flip the `forbid` entries in the `nestjs` fixtures of `eslint-smoke.ts` and `biome-smoke.ts` into cases that still pass with the rule on, and keep the test in `oxlint-config.test.ts`. |
| Oxlint | `typescript/prefer-readonly` and `typescript/use-unknown-in-catch-callback-variable` in the `typed-javascript` preset | Their fixes leaving a JavaScript file as JavaScript, by writing JSDoc (`@readonly`, `@param {unknown}`) or by not applying there. Today `fix` writes `readonly` and `fix --unsafe` writes `: unknown`, and the file no longer parses. Nothing is filed upstream for it yet | Add both to the preset and take them out of `TYPESCRIPT_SYNTAX_FIX_RULES` in `oxlint-config.test.ts`. The fix test there runs over `annotations.mjs` in the `type-aware-typed-javascript` fixture, which trips both, and has to still pass. Update the preset's comment, `configuration.mdx` and `presets.mdx`. |
| typescript-eslint | `no-use-before-define` | Its planned deprecation ([typescript-eslint#11014](https://github.com/typescript-eslint/typescript-eslint/issues/11014)); a test fails when it lands | Turn the base rule back on for TypeScript files, since the preset drops deprecated rules. |

`apps/docs/lib/upstream-reports.ts` lists every issue and pull request we've opened on these tools ourselves, and every one of someone else's that we've added findings to, open and closed. Before filing, search the tracker's issues and pull requests, open and recently merged, and comment on an open one that already covers the finding instead of opening another. Add an entry to `tracked` there in the same change that files or comments, check the tracked ones on every bump, and move one to `settled` once you've acted on it. It's the data behind https://www.ultracite.ai/research/upstream, so write it for readers. The comment at the top of the file says how.

`bun run bump-tools` updates the linter/formatter packages; `bun run bump-deps` updates everything else. Upgrading oxfmt has needed a clean reinstall (`rm -rf node_modules && bun install`) and a regenerated `patches/oxfmt@*.patch` in the past.

## Tests

- Runner is `bun:test`. Files live in `packages/cli/__tests__/<module>.test.ts`, one per source module. Root `bunfig.toml` preloads `packages/cli/__tests__/preload.ts`, so `bun test` works from the root or from `packages/cli`.
- The preload loads the real `nypm` and `@clack/prompts`, so a test file's mock of either reaches source modules that are already loaded, and globally mocks `node:fs`, `fast-glob` and `find-workspaces`. CI on Linux runs the files in another order than macOS does, so a mock that depends on order can pass locally and fail there. `mock.module` in Bun is global and does not restore, so use `mockFileSystem` / `restoreFileSystemMock` from `__tests__/mock-fs.ts` and restore at the end of the test. Real implementations are stashed on `globalThis.__realReadFileSync`, `__realReaddirSync`, `__realSpawnSync`.
- On Bun 1.5.0, the first `mock.module("node:fs")` in a test file (`mockFileSystem`) can unload a source module an earlier test file loaded, and a later `mock.module` of that module no longer reaches the code already linked to it. It failed the Bun tests in `check.test.ts` on Windows only, where `check` kept the previous test's `detectLinter`. In a describe block whose tests re-mock `../src/utils`, keep the ones that call `mockFileSystem` last, as `check.test.ts` and `fix.test.ts` do. Bun 1.4.5 doesn't do this.
- `ULTRACITE_TEST=true` stops `cli.ts` from parsing argv on import.
- `__tests__/fixtures/*` are small projects that get linted **for real** with the workspace `oxlint` binary (see `lintFixture` in `oxlint-config.test.ts`). Use this pattern when a change must prove a plugin loads or a rule fires. Fixtures are excluded from repo linting in `oxlint.config.ts`; add new ones there with a comment.
- Tests that touch paths must pass on Windows (CI runs the suite there). Use `path.join` and compare against `path.sep`-aware expectations.
- Assertions belong inside `test()`/`it()`. No `.only`, no `.skip`, no done callbacks. Prefer flat `describe` blocks.

## Releasing

- **Changesets drive releases.** Add one under `.changeset/` for any change to the published package: bug fixes, features, preset rule changes, toolchain bumps, docs that change usage. Skip it for internal refactors, tests, CI, and the docs site (the `docs` workspace is ignored by changesets).
- Severity: `patch` for fixes and rule tweaks, `minor` for new presets, options or commands, `major` for breaking changes. Write the body as a changelog entry for users, in full sentences, with backticked identifiers and links to upstream where relevant.
- On push to `main`, `release.yml` runs tests, builds, and either opens a "Version Packages" PR or publishes to npm. The docs site deploys **only** after a publish (or manual dispatch), never on a plain push.
- Commits: imperative subject line, a body that explains the why and the user-visible effect, and `Resolves #<n>` when closing an issue. No `Co-Authored-By` trailers.
- Do not edit `packages/cli/CHANGELOG.md` by hand; changesets generates it.
- Maintainer changes go straight to `main`. External contributions come in as PRs against `main`; CI (`validate.yml` + `benchmark.yml`) must pass.

## Docs site (`apps/docs`)

- Built with `blume` (an Astro-based docs framework) as a **server** build with the Cloudflare adapter. Every page is still prerendered; the small generated Worker exists so content routes honour `Accept: text/markdown`.
- Content is `docs/**/*.mdx`; sidebar order comes from `meta.ts` in each folder. The changelog page is generated from GitHub releases at build time.
- Redirects: declare every redirect in `blume.config.ts`, as exact paths. Blume doesn't take wildcards, and the Worker answers every page path without reading `public/_redirects`.
- Keep the site fully static Astro. Do not introduce React or client-side component libraries.
- When punctuation follows a link or another tag in text you pass to a component or a named slot, put the text in an element, such as `<span slot="caption">`. Straight inside the component or a `<Fragment slot>`, Astro keeps the line break Oxfmt puts before the punctuation, which shows as a space ([withastro/compiler-rs#216](https://github.com/withastro/compiler-rs/issues/216)).
- The rule counts on the provider pages come from `lib/rule-counts.ts`. Change them there after a recount, along with the breakdown in the component that shows one (`coverage.astro`, `plugins.astro`, `rules.astro`).
- `/presets/<framework>` has a page for each framework preset, with a section for each linter that has rules for it, by default or opt-in (`/presets/next#eslint`), and `/presets` compares the counts. A page shows one linter at a time, through a script in `components/frameworks/framework-page.astro`, but every section is in the HTML, so keep ids unique and don't write copy that depends on which one shows. The copy is in `lib/framework-pages/<framework>.ts`, and `lib/framework-directory.ts` lists the frameworks. The rules, counts, reports and configs on the page are in `lib/framework-data/<framework>.json`, which `bun run apps/docs/scripts/framework-data.ts [framework…]` writes by loading the presets and running the linters on the page's example. Run it after changing a preset or a linter version, then read the diff, since the copy may need to follow. It fails when a page names a rule that isn't on. Each page is its own `.astro` file, for the sitemap, and the build fails when a framework has none.
- `/compare` runs Oxlint, Biome and ESLint on the mistakes in `lib/compare-mistakes.ts`. `bun run apps/docs/scripts/compare-data.ts` writes what each one reported, with its own setup and with Ultracite's, to `lib/compare-data.json`. Run it after changing a preset or a linter version (it needs the network), then read the diff and what it prints, since the copy may need to follow. Don't drop a mistake because of which linter catches it. The times are `compareTimings` in `lib/compare.ts`, all from one session.
- Code is highlighted with the Shiki themes in `lib/code-theme.ts`: Vitesse, with the colors under 4.5:1 contrast replaced. Check new colors against the code background in both modes.
- `/research/upstream` lists the bugs we've reported to other projects. The reports are in `lib/upstream-reports.ts`, the only copy. Each one's `whenItLands` is a note to ourselves that the page leaves out.
- Blume writes a Markdown copy of every custom page from its rendered `<main>` for `llms.txt`, `llms-full.txt` and `Accept: text/markdown`. Mark anything that means nothing as text, such as calls to action, color legends and code annotations, with `data-blume-visibility="web"`, and put `aria-hidden="true"` on decorative numbers a list already provides.
- Deploy is `wrangler deploy --config dist/server/wrangler.json` after `blume build`; CI handles it.

## Research posts (`apps/docs/blog`, served at `/research`)

The Research section at `/research` publishes long reads on the rules Ultracite turns on. Ultracite presents itself as a code quality research company, and these posts are where that has to be earned. The post sources live in `apps/docs/blog/` (an internal name), and the harnesses that produce their data live in `research/`. A post is not a rule reference page. It explains where a rule came from, how it works, what the research says, what it means for people and for agents writing the code, what it costs at scale, where it breaks, and how to use it well. Each post is the canonical answer to "why is this rule on?", so it has to hold up to an expert reader.

### Standards for a post

- **Do the homework, and show it.** Cite history, research papers and official specs, not just linter docs. Open every source and check it says what you claim; never cite from memory. Prefer primary sources (DOI or publisher pages, arXiv, official PDFs, the rule's own docs). Link sources inline and list them in a `## References` section at the end. Start from `research/bibliography/`, which holds sources already opened and checked, one file per topic, and add what you verify to it.
- **Keep it evergreen.** Posts should stay true as Ultracite and the linters change. Leave out details that will change: Ultracite's current thresholds and options, which preset or linter enables what, tool versions, whether a linter supports a rule natively, and CLI flags. Link to the docs for current settings instead (for example `/docs/configuration#overriding-rules`). Measurements and experiments are fine, since they're dated facts: say when they were run, and with what.
- **Every number is measured.** Get rule scores by running the actual rule. Get codebase statistics from real repos at pinned commits, and keep the commit SHAs and tool versions with the scripts. Get claims about agent behavior from running agents (`claude -p` or `codex exec`, with the prompt from `packages/cli/src/agent-fix/prompt.ts`), not from intuition. Keep the scripts so the numbers can be reproduced. The harnesses for all of this are in `research/` (see `research/README.md`): the corpus of eight pinned codebases, a scoring utility, and the agent experiment. Reuse and extend them rather than starting over, and commit each post's results under `results/<topic>/`.
- **Know what Ultracite ships before writing about it.** Read the rule's config in `packages/cli/config` for Oxlint core, the Oxlint JS plugins preset, Biome and ESLint, so nothing in the post contradicts it, even though the post won't list it. Run the rule in each linter on the same code: implementations of the "same" rule often score differently, which is worth explaining in general terms. If you find a preset inconsistency, raise it with Hayden rather than writing around it.
- **Find the real history of the decision.** Use `git log -S "<rule name>"`, `packages/cli/CHANGELOG.md`, and `gh issue list` / `gh pr list --search`, so the post's reasoning matches what actually happened. Don't invent a rationale. If none was recorded, ask Hayden.
- **Be honest about weaknesses.** Every post covers where the rule breaks: what it can't see, how it can be gamed, where the evidence is thin, and where implementations disagree. Frame hypotheses about agents as hypotheses unless a source or an experiment backs them.
- **Plain, specific prose.** Short sentences, concrete examples, no marketing language, and never call Ultracite a "thought leader". Code examples should be realistic and scored by the real rule.

### Adding a post

- A post is two files: the MDX at `apps/docs/blog/<slug>.mdx`, and a page at `apps/docs/pages/research/<slug>.astro`. The page template is in the comment at the top of `apps/docs/lib/blog.ts`. Every post needs its own static page, because Blume leaves dynamic `[slug].astro` routes out of the sitemap. The index fails the build if a post has no page.
- Frontmatter: `title`, `description` (used on the index, at the top of the post, in structured data and the RSS feed), `summary` (the meta description search results show, 160 characters or fewer; required when `description` is longer, and optional otherwise), `searchTitle` (the `<title>` search results show, for a `title` over 48 characters, since " — Ultracite" follows it and results cut off at about 60), `date` (`2026-10-10`; used for ordering and structured data, never shown, so posts read as evergreen), `author` (a key of `authors` in `lib/blog.ts`), `rules` (config names, such as `sonarjs/cognitive-complexity`), `next` (two or so `label`/`href` links to the docs pages that put the post's advice to work, so settings that change stay in the docs), `results` (the `research/` harnesses holding the post's results, `corpus` and `agent-experiment`, each linked to its `results/<slug>/REPORT.md`), and optional `updated`. `lib/blog.ts` validates all of these at build time. End the body with `<NextSteps />` just above `## References`; it renders `next` and `results`, and the build fails without it.
- Vary the shape of titles. The index reads as a list, so not every title should be `Topic: hook`. A plain claim ("Security lint rules find the sink, not the bug"), a "what happens" or "why" phrase ("What happens to a promise nobody awaits") or "X and the Y" all work. Look at the existing titles before choosing one. Keep the rule's common name or its subject in the title for search, and don't open the description with the title's words.
- Don't repeat the title in the body. The layout renders the title, description, byline and reading time. `##` headings become the "In this post" rail, so keep them short.
- Write headings about this post, not the template. Every post covers the same ground (history, what the rules see, research, real code, agents, the experiment, weaknesses, advice), but the headings shouldn't show it: no "What the research says", "Where it breaks" or "Using it well". Name the finding, the question or what's at stake instead, like "Do types prevent bugs?", "Sixteen runs, three fixes" or "The cheapest change wins", and check the other posts so no two share a heading. `## References` is the only fixed one. When you rename a heading, update links to its anchor from other posts.
- Blume's MDX components (callouts with `:::note`, `CodeGroup`, `Tabs`, `Steps` and more) are wired in through `components/blog/post-components.ts`. To use another Blume component, add it there.
- Oxfmt formats code fences inside MDX: it moves trailing comments onto their own lines and restyles quoted code. Put `{/* prettier-ignore */}` on the line above a fence that has to stay as written, such as code with score annotations or a verbatim excerpt from another project.
- Shallow-clone repos you measure into the gitignored `research/corpus/repos/`, and never install or run their code. Only parse it with the repo's own tooling. Never commit agent session logs, stdout or stderr; the agent harness gitignores them and redacts what it copies back.
- Preview with `cd apps/docs && bun run dev --port 4377` (any non-default port), then check `/research` and `/research/<slug>` in light and dark mode and at 390px wide. `bun run build` in `apps/docs` checks routes and renders the share card at `/research/og/<slug>.png` from the post's `title` and `description` (`pages/research/_og-card.png.ts`; Blume's own cards for custom pages can't take a description).
- The RSS feed at `/research/rss.xml` (`pages/research/_rss.xml.ts`) lists every post from its frontmatter, so a new post needs nothing extra. Blume only builds feeds for its own content types.

## Gotchas

- `ultracite fix` on a project with no `.gitignore` used to rewrite `node_modules`. Any change to ignore handling needs a test proving `**/node_modules` survives.
- `oxlint` does not merge `settings` from extended configs. Anything that needs `settings` (react-doctor) must be hoisted onto the root config; see `jsPluginSettings` in `config/oxlint/js-plugins`.
- Biome's `extends` does not carry `files.includes` through a transitive chain when the consumer defines its own (#679), which is why the ignore list is inlined into `biome/core`.
- `tmp/` at the root is a gitignored scratch project for trying the CLI by hand (`cd tmp && bun ../packages/cli/src/index.ts init ...`). Nothing in it is source.
