---
"ultracite": patch
---

Update ESLint to 10.16.0, typescript-eslint to 8.74.0 and the ESLint plugins, and decide on the rules they add.

New rules that are on:

- `ultracite/eslint/core` and `ultracite/oxlint/js-plugins`: [`sonarjs/links-identical-texts-different-targets`](https://sonarsource.github.io/rspec/#/rspec/S1101/javascript) reports two links with the same text, or two linked images with the same `alt`, that go to different places.
- `ultracite/eslint/cypress`: [`cypress/no-unnecessary-assertions`](https://github.com/cypress-io/eslint-plugin-cypress/blob/master/docs/rules/no-unnecessary-assertions.md) reports `expect(cy.get(".badge")).to.exist`, which checks the command chain and not the element. `ultracite fix` rewrites it to `cy.get(".badge").should("exist")`.
- `ultracite/eslint/tanstack`: [`@tanstack/router/no-unselected-router-state`](https://tanstack.com/router/latest/docs/eslint/no-unselected-router-state) reports `useRouterState()`, `useMatches()` and the other router state hooks called without `select`, which re-render on every router update.
- `ultracite/eslint/tanstack/type-aware`: [`@tanstack/router/prefer-structural-sharing`](https://tanstack.com/router/latest/docs/eslint/prefer-structural-sharing) reports a `select` that returns a new object or array without `structuralSharing: true`. It reads types, so it runs only in the type-aware add-on, which now loads the Router plugin as well as the Start one.
- `ultracite/eslint/vue`: [`vue/no-deprecated-html-elements`](https://eslint.vuejs.org/rules/no-deprecated-html-elements.html) reports `<center>`, `<font>`, `<marquee>` and the other elements HTML has dropped.

New rules that are off, in `ultracite/eslint/core`:

- `import-x/no-self-package-import` reports a package importing itself by name. shadcn/ui's monorepo layout does that on purpose: its CLI writes `@workspace/ui/lib/utils` into every component of `packages/ui`.
- `n/require-child-process-timeout` asks for a `timeout` or an `AbortSignal` on every `spawn`, `exec` and `fork`, and for a `timeout` on `spawnSync` and `execSync`. A child process that runs a dev server, a watcher or a build has no right timeout.

Other changes to the presets:

- `sonarjs/no-redundant-optional` moves from `ultracite/eslint/core` to `ultracite/eslint/type-aware`, and leaves `ultracite/oxlint/js-plugins`. From eslint-plugin-sonarjs 4.2.3 the rule reads types and reports nothing without them, so in core it was on and silent.
- `import-x/no-duplicates` sets the new `considerReexports` option, so it also reports two `export { … } from` statements for one module, and `ultracite fix` merges them. A type-only re-export stays apart from a value one.

eslint-plugin-import-x 4.19.0 fixes two things we reported about the `import-x/no-duplicates` fix. It no longer combines with the `@typescript-eslint/consistent-type-imports` fix to turn `import { A }` plus `import { b }` of one module into `import type { A, b }`, which made a value type-only ([un-ts/eslint-plugin-import-x#641](https://github.com/un-ts/eslint-plugin-import-x/issues/641)). And it no longer merges a named import into a side-effect import that comes first, which let `import-x/order` move the side-effect import ([un-ts/eslint-plugin-import-x#642](https://github.com/un-ts/eslint-plugin-import-x/issues/642)). That second pair is still reported, and `ultracite fix` now leaves it for you: delete the side-effect import if the order doesn't matter, or disable the rule on that line if it does.

Rules that were already on change too. `jsdoc/require-param-name` now has a fix, which fills in a missing `@param` name from the function's parameters. `cypress/no-chained-get` reports a `.get()` chained after other commands. eslint-plugin-vue 10.13.0 reports more in several rules: `vue/no-unused-components` matches names the way Vue resolves them, so a `myComponent` registration used only as `<MyComponent>` is reported, and `vue/define-props-declaration` covers `defineModel`. See the [eslint-plugin-vue 10.13.0 release notes](https://github.com/vuejs/eslint-plugin-vue/releases/tag/v10.13.0).

Requires eslint-plugin-import-x >= 4.19.0 on ESLint, and eslint-plugin-sonarjs >= 4.2.3 with `ultracite/oxlint/js-plugins`. `ultracite doctor` reports an older one and `ultracite upgrade` installs them.
