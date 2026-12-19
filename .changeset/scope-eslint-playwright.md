---
"ultracite": minor
---

The ESLint `playwright` preset can now apply to your Playwright tests alone, and `init` sets that up. The preset applies to every `.test` and `.spec` file, which a project that also runs Vitest, Jest or `node:test` uses for those tests too, and Playwright's rules misread them. `playwright/require-hook` reports each top-level `describe()` and `it()` as setup code outside a hook, and `playwright/prefer-lowercase-title` reports their titles. In the Astro repository at `9050e38`, which runs `node:test` and Vitest beside Playwright, the preset reported 8,520 times on 824 test files Playwright never runs, and 1,730 times on its 53 Playwright tests. We found this while looking into [#904](https://github.com/haydenbleasel/ultracite/issues/904).

`ultracite/eslint/playwright` now also exports `scopePlaywright()`, which applies the preset to the files you give it:

```js
import { scopePlaywright } from "ultracite/eslint/playwright";

export default [
  ...core,
  ...vitest,
  ...scopePlaywright({
    basePath: import.meta.dirname,
    files: ["e2e/**/*.{test,spec}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}"],
  }),
];
```

When Playwright is one of the frameworks, `init` reads `testDir` and `testMatch` from each `playwright.config` file in the project as text, without running it, and writes `scopePlaywright()` with those files in place of `...playwright`. It does the same for a workspace given `--workspace-framework <path>=playwright`. A config whose values come from a variable or a function call, or that spreads another config in, such as Nx's `nxE2EPreset()`, can't be read that way. Then `init` keeps the whole preset and prints a warning saying how to scope it yourself. To scope an existing config, run `init` again or replace `...playwright` by hand. A config that already calls `scopePlaywright()` keeps its files as written.

The default export is unchanged, so a config that spreads `...playwright` works as before.
