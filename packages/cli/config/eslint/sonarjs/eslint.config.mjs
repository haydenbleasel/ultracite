/* eslint-disable n/no-unpublished-import, n/no-extraneous-import, import-x/no-extraneous-dependencies, id-length */

import sonarjsPlugin from "eslint-plugin-sonarjs";

import { syntacticRules } from "./rules/sonarjs.mjs";

// SonarJS (https://github.com/SonarSource/SonarJS) is source-available, and
// its license restricts using AI on what it reports, which an agent does when
// it runs the linter. So it's opt-in: spread it after core. Mirrors the
// SonarJS rules of config/oxlint/js-plugins/index.mjs.

// The configs below name no component file (.vue, .svelte, .astro) in `files`,
// since ESLint would then lint those files in a project without their parser.
// They apply to every file another config matches, except these, whose syntax
// trees aren't JavaScript's. HTML is among them for Angular's templates.
const otherLanguages = ["**/*.{html,json,jsonc,json5,css,md}"];

const sonarjs = [
  {
    // Registered for every file, so a project can set a SonarJS rule without
    // `files`: ESLint stops at a file whose rules name a missing plugin.
    plugins: {
      sonarjs: sonarjsPlugin,
    },
  },
  {
    ignores: otherLanguages,
    rules: {
      ...syntacticRules,
      // Both are turned on below for the files they work on.
      "sonarjs/declarations-in-global-scope": "off",
      "sonarjs/no-reference-error": "off",
    },
  },
  {
    // The top-level declarations of a Svelte component or module belong to
    // it, not the global scope.
    ignores: [...otherLanguages, "**/*.svelte", "**/*.svelte.{js,ts}"],
    rules: {
      "sonarjs/declarations-in-global-scope":
        syntacticRules["sonarjs/declarations-in-global-scope"],
    },
  },
  {
    // The SonarJS equivalent of no-undef, with the same false positives on
    // ambient type-only globals in TypeScript; the compiler covers it there.
    files: ["**/*.{js,jsx,mjs,cjs}"],
    rules: {
      "sonarjs/no-reference-error":
        syntacticRules["sonarjs/no-reference-error"],
    },
  },
  {
    // Repeated string literals (test titles, expected values) are normal and
    // idiomatic in test files. Mirrors the oxlint core test override.
    files: [
      "**/*.{test,spec,test-d,spec-d}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}",
      "**/__tests__/**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}",
    ],
    rules: {
      "sonarjs/no-duplicate-string": "off",
    },
  },
  {
    // sonarjs 4.2.3 removed the rule's internal test-file check, so it is off
    // globally and enabled only for the test files sonarjs 4.2.2 checked,
    // leaving out `__tests__` helpers and `.test-d.ts` type tests. Mirrors
    // the oxlint js-plugins preset (#885).
    files: ["**/*.{test,spec,cy}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}"],
    rules: {
      "sonarjs/no-empty-test-file": "error",
    },
  },
];

export default sonarjs;
