/* eslint-disable n/no-unpublished-import, n/no-extraneous-import, import-x/no-extraneous-dependencies, id-length */

import sonarjsPlugin from "eslint-plugin-sonarjs";

import { typeCheckedRules } from "../rules/sonarjs.mjs";

// The SonarJS rules that need type information. Added with
// ultracite/eslint/type-aware, after the sonarjs preset.
const sonarjsTypeAware = [
  {
    files: ["**/*.{ts,tsx,mts,cts}"],
    // The scripts of Astro pages, which exist only in memory: no tsconfig
    // holds them, so turning the project service on for them fails the page.
    ignores: ["**/*.astro/*.ts"],
    languageOptions: {
      parserOptions: {
        projectService: true,
      },
    },
    plugins: {
      sonarjs: sonarjsPlugin,
    },
    rules: {
      ...typeCheckedRules,
    },
  },
];

export default sonarjsTypeAware;
