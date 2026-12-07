/* eslint-disable n/no-unpublished-import, n/no-extraneous-import, import-x/no-extraneous-dependencies, id-length */

import router from "@tanstack/eslint-plugin-router";
import start from "@tanstack/eslint-plugin-start";

import { typeCheckedRules as routerTypeCheckedRules } from "../rules/router.mjs";
import { typeCheckedRules as startTypeCheckedRules } from "../rules/start.mjs";

// The TanStack Router and Start rules that read TypeScript type information.
// Added with ultracite/eslint/type-aware, after the tanstack preset. Only
// TypeScript files: JavaScript has no type information to read.
const tanstackTypeAware = [
  {
    files: ["**/*.{ts,tsx,mts,cts}"],
    languageOptions: {
      parserOptions: {
        projectService: true,
      },
    },
    plugins: {
      "@tanstack/router": router,
      "@tanstack/start": start,
    },
    rules: {
      ...routerTypeCheckedRules,
      ...startTypeCheckedRules,
    },
  },
];

export default tanstackTypeAware;
