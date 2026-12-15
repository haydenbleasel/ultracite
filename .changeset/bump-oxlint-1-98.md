---
"ultracite": patch
---

Update Oxlint to 1.98.0 and `oxlint-tsgolint` to 7.0.2009, and turn on the rules Oxlint 1.96.0 and 1.97.0 add.

- `ultracite/oxlint/core`: [`jsdoc/require-template-description`](https://oxc.rs/docs/guide/usage/linter/rules/jsdoc/require-template-description.html) reports a `@template T` tag with no description, as the preset already does for `@param`, `@property` and `@returns`. The ESLint core preset turns on the `eslint-plugin-jsdoc` rule of the same name.
- `ultracite/oxlint/core`: [`jsdoc/require-hyphen-before-param-description`](https://oxc.rs/docs/guide/usage/linter/rules/jsdoc/require-hyphen-before-param-description.html) asks for a hyphen between a `@param` name and its description, as in `@param name - What it is.`, and [`jsdoc/require-asterisk-prefix`](https://oxc.rs/docs/guide/usage/linter/rules/jsdoc/require-asterisk-prefix.html) asks for a `*` at the start of every line of a JSDoc block. The ESLint core preset turns on the `eslint-plugin-jsdoc` rules of the same names. Expect new errors where a `@param` description has no hyphen. `ultracite fix` adds the hyphens and the asterisks.
- `ultracite/oxlint/jest` and `ultracite/oxlint/vitest`: five more `padding-around-*` rules, for `afterEach`, `beforeAll`, `beforeEach` and `describe` blocks and for groups of `expect` calls. Each asks for a blank line before and after, as `padding-around-test-blocks` and `padding-around-after-all-blocks` already did for tests and `afterAll`. Expect new errors in test files, most of them from [`padding-around-expect-groups`](https://oxc.rs/docs/guide/usage/linter/rules/vitest/padding-around-expect-groups.html), which reports an `expect` on the line after a statement that isn't one. `ultracite fix` adds the blank lines.

`padding-around-all` is off in the Jest and Vitest presets of both Oxlint and ESLint. It reports the same lines as the other seven rules, so the ESLint presets, which had all eight on, reported each missing blank line twice.

[`jsdoc/no-bad-blocks`](https://oxc.rs/docs/guide/usage/linter/rules/jsdoc/no-bad-blocks.html), also new in Oxlint 1.97.0, stays off in both linters. Its fix rewrites Solid's `/*@once*/` and `/* @refresh reload */` comments as JSDoc blocks, which Solid's compiler and solid-refresh then ignore ([oxc-project/oxc#31293](https://github.com/oxc-project/oxc/issues/31293)).

These releases repair three fixes we reported:

- `ultracite fix --unsafe` turned `a + b + count++` into `a + b + count += 1`, which doesn't parse, and now writes `a + b + (count += 1)` ([oxc-project/oxc#30527](https://github.com/oxc-project/oxc/issues/30527)).
- `ultracite fix` turned `text.match(COMMA)` into `COMMA.test(text)` for a `g` regex kept in a constant, which then gave a different answer on every other call. It is a suggestion now ([oxc-project/oxc#30526](https://github.com/oxc-project/oxc/issues/30526)).
- `ultracite fix` split `import { type A, b } from "./data.json" with { type: "json" }` into two imports and copied the attributes onto the `import type`, which TypeScript rejects. It is a suggestion now, and it leaves the attributes off ([oxc-project/oxc#29876](https://github.com/oxc-project/oxc/issues/29876)).

More rewrites became suggestions, so plain `ultracite fix` reports them and `--unsafe` applies them: `no-array-constructor` on a call with spread arguments, such as `new Array(...items)`, `valid-typeof` on a comparison with the bare `undefined`, `use-isnan` on a comparison with `NaN`, and the `jsx-a11y/scope` and `jsx-a11y/no-redundant-roles` fixes that delete an attribute.

Oxlint 1.98.0 changes what a bare `--no-ignore` means: it now turns off every ignore source, `.gitignore` and the presets' `ignorePatterns` included, where it used to turn off only `.eslintignore` and the ignore flags. `ultracite check --no-ignore` and `ultracite fix --no-ignore` pass the flag to Oxlint, so the lint run now reaches `node_modules` and build output. `--no-ignore=cli` is the old meaning.

Oxlint 1.97.0 throws in a JS plugin that reads a node inside `declare global`, `declare module "…"` or a `namespace` ([oxc-project/oxc#30960](https://github.com/oxc-project/oxc/issues/30960)), which the `anti-slop` preset's plugin does. 1.98.0 has the fix, so move past 1.97.0 if you use a JS plugin preset. Vite+ 1.10.0 bundles 1.97.0.

Many rules that were already on report code they used to miss, such as `delete (x)` for `no-delete-var` and `typeof x === 5` for `valid-typeof`. See the release notes for [1.96.0](https://github.com/oxc-project/oxc/releases/tag/oxlint_v1.96.0), [1.97.0](https://github.com/oxc-project/oxc/releases/tag/oxlint_v1.97.0) and [1.98.0](https://github.com/oxc-project/oxc/releases/tag/oxlint_v1.98.0).

Requires oxlint >= 1.97.0

Requires vite-plus >= 1.10.0
