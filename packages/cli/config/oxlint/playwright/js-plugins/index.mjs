import { defineConfig } from "oxlint";

// eslint-plugin-playwright's rules, run through Oxlint's JS plugin support.
// Oxlint has no Playwright plugin of its own, and through the bridge the
// plugin reports what it reports under ESLint. This preset is opt-in: extend
// it alongside core and the playwright preset when you accept the extra
// dependency and the JS-plugin pass, whose cost grows with the number of
// files the preset applies to. Install the plugin, then extend the preset
// scoped to your Playwright tests:
//
//   npm install -D eslint-plugin-playwright
//
//   import { defineConfig } from "oxlint";
//   import core from "ultracite/oxlint/core";
//   import playwright from "ultracite/oxlint/playwright";
//   import { scopePlaywright } from "ultracite/oxlint/playwright/js-plugins";
//
//   const playwrightJsPlugins = scopePlaywright({ files: ["e2e/**/*.spec.ts"] });
//
//   export default defineConfig({
//     env: core.env,
//     extends: [core, playwright, playwrightJsPlugins],
//     ignorePatterns: core.ignorePatterns,
//     jsPlugins: playwrightJsPlugins.jsPlugins,
//   });
//
// `jsPlugins: playwrightJsPlugins.jsPlugins` re-declares the plugin package on
// the root config for dependency analyzers such as Knip, which only read it
// there (#784).
//
// The default export applies the rules to the files Playwright's default
// testMatch picks up, every `.test` and `.spec` file. Vitest, Jest and
// node:test use those names too, and Playwright's rules misread their tests:
// require-hook reports each top-level describe() and it(). scopePlaywright()
// applies the rules to the given files instead, and `ultracite init` writes
// it with the files it reads from playwright.config. Oxlint matches the
// patterns from the folder of the config it lints a file with, so a workspace
// with an oxlint.config.ts of its own needs a scopePlaywright() of its own,
// with patterns that start from that folder.
const jsPlugins = [
  { name: "playwright", specifier: "eslint-plugin-playwright" },
];

// Every rule but three, as in the ESLint preset. The type keeps each severity
// a literal, so TypeScript can infer the configs that use these rules (#874).
/** @satisfies {import("oxlint").DummyRuleMap} */
const rules = {
  "playwright/consistent-spacing-between-blocks": "error",
  "playwright/expect-expect": "error",
  "playwright/max-expects": "error",
  "playwright/max-nested-describe": "error",
  "playwright/missing-playwright-await": "error",
  "playwright/no-action-timeout": "error",
  "playwright/no-commented-out-tests": "error",
  "playwright/no-conditional-expect": "error",
  "playwright/no-conditional-in-test": "error",
  "playwright/no-duplicate-hooks": "error",
  "playwright/no-duplicate-slow": "error",
  "playwright/no-element-handle": "error",
  "playwright/no-eval": "error",
  "playwright/no-export": "error",
  "playwright/no-focused-test": "error",
  "playwright/no-force-option": "error",
  "playwright/no-get-by-title": "error",
  // Hooks such as beforeEach are how Playwright tests share setup, and
  // prefer-hooks-on-top and prefer-hooks-in-order already keep them in order.
  "playwright/no-hooks": "off",
  "playwright/no-identical-title": "error",
  "playwright/no-magic-timeouts": "error",
  "playwright/no-nested-step": "error",
  "playwright/no-networkidle": "error",
  "playwright/no-nth-methods": "error",
  "playwright/no-page-pause": "error",
  "playwright/no-raw-locators": "error",
  "playwright/no-restricted-locators": "error",
  "playwright/no-restricted-matchers": "error",
  "playwright/no-restricted-roles": "error",
  "playwright/no-skipped-test": "error",
  "playwright/no-slowed-test": "error",
  "playwright/no-standalone-expect": "error",
  "playwright/no-template-literal-title": "error",
  "playwright/no-test-return-statement": "error",
  "playwright/no-unnecessary-assertions": "error",
  "playwright/no-unsafe-references": "error",
  "playwright/no-unused-locators": "error",
  "playwright/no-useless-await": "error",
  "playwright/no-useless-not": "error",
  "playwright/no-wait-for-navigation": "error",
  "playwright/no-wait-for-selector": "error",
  "playwright/no-wait-for-timeout": "error",
  "playwright/prefer-comparison-matcher": "error",
  "playwright/prefer-ending-with-an-expect": "error",
  "playwright/prefer-equality-matcher": "error",
  "playwright/prefer-hooks-in-order": "error",
  "playwright/prefer-hooks-on-top": "error",
  "playwright/prefer-locator": "error",
  "playwright/prefer-lowercase-title": "error",
  "playwright/prefer-native-locators": "error",
  "playwright/prefer-strict-equal": "error",
  "playwright/prefer-to-be": "error",
  "playwright/prefer-to-contain": "error",
  "playwright/prefer-to-have-count": "error",
  "playwright/prefer-to-have-length": "error",
  "playwright/prefer-web-first-assertions": "error",
  "playwright/require-annotation-reason": "error",
  "playwright/require-hook": "error",
  // Makes every assertion expect.soft(), so a failed check no longer stops
  // the test. Whether a check is soft is a choice per assertion.
  "playwright/require-soft-assertions": "off",
  // Tags are each project's own convention; this reports every untagged test.
  "playwright/require-tags": "off",
  "playwright/require-to-pass-timeout": "error",
  "playwright/require-to-throw-message": "error",
  "playwright/require-top-level-describe": "error",
  "playwright/valid-describe-callback": "error",
  "playwright/valid-expect": "error",
  "playwright/valid-expect-in-promise": "error",
  "playwright/valid-test-tags": "error",
  "playwright/valid-title": "error",
};

/**
 * The preset applied to the given files only, so Playwright's rules stay out
 * of another test runner's `.test` and `.spec` files.
 *
 * @param {{ files: string[] }} options - The patterns of the project's
 * Playwright tests, from the folder of the config that extends the result.
 */
export const scopePlaywright = ({ files }) =>
  defineConfig({ jsPlugins, overrides: [{ files, rules }], rules: {} });

export default defineConfig({
  jsPlugins,
  overrides: [
    {
      files: ["**/*.{test,spec}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}"],
      rules,
    },
  ],
  rules: {},
});
