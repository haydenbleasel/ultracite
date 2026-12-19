---
"ultracite": minor
---

Add an opt-in `ultracite/oxlint/playwright/js-plugins` preset, which runs [`eslint-plugin-playwright`](https://github.com/mskelton/eslint-plugin-playwright) through Oxlint's JS plugin support (#904). Oxlint has no Playwright plugin of its own, so `ultracite/oxlint/playwright` adds no Playwright rules. The new preset turns on the same 64 rules as the ESLint preset, and through the bridge they report what they report under ESLint: on 75 Playwright test files from Astro, qwik-ui and tRPC, Oxlint and ESLint gave the same 3,293 diagnostics, and `--fix` made the same changes.

Pick `eslint-plugin-playwright` in the JS plugins prompt, or pass it to `--js-plugins`:

```sh
npx ultracite init --linter oxlint --frameworks playwright --js-plugins eslint-plugin-playwright
```

As for the ESLint preset, `init` reads `testDir` and `testMatch` from your `playwright.config` files and applies the rules to your Playwright tests only, so they stay out of Vitest, Jest and `node:test` files, whose tests Playwright's rules misread:

```ts
import { scopePlaywright } from "ultracite/oxlint/playwright/js-plugins";

const playwrightJsPlugins = scopePlaywright({
  files: ["e2e/**/*.{test,spec}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}"],
});
```

Scoping also keeps the JS plugin pass short. On Astro, Oxlint took 321 ms with core alone, 508 ms with the preset scoped to Astro's Playwright tests, and 1,247 ms with it on every `.test` and `.spec` file. When init can't read a Playwright config, it extends the whole preset and says so, and a rerun keeps the scope you have as written. Oxlint matches the patterns from the folder of the config it lints a file with, so `init --workspace-framework` gives a workspace config a `scopePlaywright()` of its own when the root config loads the plugin. Bun and Vite+ run the preset too, and `ultracite doctor` and `upgrade` check and install the plugin like the other JS plugins.
