import { defineConfig } from "oxlint";

// Core turns off the type-aware rules that untyped code can't pass for
// JavaScript files (see the JavaScript override in core). This preset gives
// them core's settings on `.js`, `.jsx`, `.cjs` and `.mjs` files again. It is
// opt-in, for projects whose JavaScript declares its types, with JSDoc and
// `checkJs`:
//
//   import { defineConfig } from "oxlint";
//   import core from "ultracite/oxlint/core";
//   import typedJavascript from "ultracite/oxlint/typed-javascript";
//
//   export default defineConfig({
//     env: core.env,
//     extends: [core, typedJavascript],
//     ignorePatterns: core.ignorePatterns,
//     options: { typeAware: true },
//   });
//
// Extend it after core: Oxlint applies overrides in the order their presets
// are extended, so the later one wins. typescript/prefer-readonly-parameter-types
// isn't here because core leaves it off everywhere.
export default defineConfig({
  overrides: [
    {
      files: ["**/*.{js,jsx,cjs,mjs}"],
      rules: {
        "typescript/no-implied-eval": "error",
        "typescript/no-unsafe-argument": "error",
        "typescript/no-unsafe-assignment": "error",
        "typescript/no-unsafe-call": "error",
        "typescript/no-unsafe-member-access": "error",
        "typescript/no-unsafe-return": "error",
        "typescript/prefer-promise-reject-errors": "error",
        "typescript/prefer-readonly": "error",
        "typescript/strict-boolean-expressions": "error",
        "typescript/use-unknown-in-catch-callback-variable": "error",
      },
    },
  ],
});
