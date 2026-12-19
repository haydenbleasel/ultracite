/* eslint-disable n/no-unpublished-import, n/no-extraneous-import, import-x/no-extraneous-dependencies */

import playwrightPlugin from "eslint-plugin-playwright";

import playwrightRules from "./rules/playwright.mjs";

// The files Playwright's default testMatch picks up. Other test runners'
// files match it too, so `ultracite init` writes scopePlaywright() with the
// project's own test files instead when it can read them from
// playwright.config.
const defaultTestFiles = ["**/*.{test,spec}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}"];

/**
 * @param {string[]} files - The patterns of the files the preset applies to.
 */
const playwrightConfig = (files) => ({
  files,
  plugins: {
    playwright: playwrightPlugin,
  },
  rules: {
    ...playwrightRules,
    // A hook that only needs testInfo takes an empty fixtures pattern:
    // test.beforeEach(async ({}, testInfo) => ...).
    "no-empty-pattern": ["error", { allowObjectPatternsAsParameters: true }],
  },
});

/**
 * The preset applied to the given files only, so Playwright's rules stay out
 * of another test runner's `.test` and `.spec` files. The patterns start from
 * `basePath`: pass `import.meta.dirname`, so they still match when a
 * workspace's config spreads this one into its own.
 *
 * @param {{ basePath?: string, files: string[] }} options - The folder the
 * patterns start from, and the patterns of the project's Playwright tests.
 */
export const scopePlaywright = ({ basePath, files }) => {
  const config = playwrightConfig(files);

  return [basePath === undefined ? config : { basePath, ...config }];
};

const playwright = [playwrightConfig(defaultTestFiles)];

export default playwright;
