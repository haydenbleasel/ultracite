---
"ultracite": patch
---

Update Oxlint to 1.96.0 and `oxlint-tsgolint` to 7.0.2009, and turn on the rules Oxlint 1.96.0 adds.

- `ultracite/oxlint/core`: [`jsdoc/require-template-description`](https://oxc.rs/docs/guide/usage/linter/rules/jsdoc/require-template-description.html) reports a `@template T` tag with no description, as the preset already does for `@param`, `@property` and `@returns`. The ESLint core preset turns on the `eslint-plugin-jsdoc` rule of the same name.
- `ultracite/oxlint/jest` and `ultracite/oxlint/vitest`: five more `padding-around-*` rules, for `afterEach`, `beforeAll`, `beforeEach` and `describe` blocks and for groups of `expect` calls. Each asks for a blank line before and after, as `padding-around-test-blocks` and `padding-around-after-all-blocks` already did for tests and `afterAll`. Expect new errors in test files, most of them from [`padding-around-expect-groups`](https://oxc.rs/docs/guide/usage/linter/rules/vitest/padding-around-expect-groups.html), which reports an `expect` on the line after a statement that isn't one. `ultracite fix` adds the blank lines.

`padding-around-all` is off in the Jest and Vitest presets of both Oxlint and ESLint. It reports the same lines as the other seven rules, so the ESLint presets, which had all eight on, reported each missing blank line twice.

Oxlint 1.96.0 also repairs a fix we reported: `ultracite fix --unsafe` turned `a + b + count++` into `a + b + count += 1`, which doesn't parse, and now writes `a + b + (count += 1)` ([oxc-project/oxc#30527](https://github.com/oxc-project/oxc/issues/30527)).

Two rewrites became suggestions, so plain `ultracite fix` reports them and `--unsafe` applies them: `no-array-constructor` on a call with spread arguments, such as `new Array(...items)`, and `valid-typeof` on a comparison with the bare `undefined`.

Many rules that were already on report code they used to miss, such as `delete (x)` for `no-delete-var` and `typeof x === 5` for `valid-typeof`. See the [release notes](https://github.com/oxc-project/oxc/releases/tag/oxlint_v1.96.0).

Requires oxlint >= 1.96.0
