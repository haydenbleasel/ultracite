import { defineConfig } from "oxlint";

// Core turns off the type-aware rules that untyped code can't pass for
// JavaScript files (see the JavaScript override in core). This preset gives
// the ones that report a value for being `any` core's settings on `.js`,
// `.jsx`, `.cjs` and `.mjs` files again. It is opt-in, for projects whose
// JavaScript declares its types, with JSDoc and `checkJs`:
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
// are extended, so the later one wins. A config's own `overrides` apply after
// every extended preset's, so core has to reach the config through `extends`
// only. A config that spreads core (`...core`) or lists `core.overrides` in
// its own `overrides` applies core's JavaScript override after this one, and
// the preset does nothing. Such a config adds `...typedJavascript.overrides`
// after core's in its own `overrides` instead of extending the preset.
//
// This override also applies after a config's own `rules`, so with the preset
// extended, a setting there for one of these rules ("off", "warn" or options)
// only reaches TypeScript files. To change one for JavaScript files, a config
// sets it in its own `overrides`.
//
// The rest of core's JavaScript override stays off here.
// typescript/prefer-readonly and typescript/use-unknown-in-catch-callback-variable
// accept JSDoc (`@readonly`, `@param {unknown}`), but Oxlint's fixes for them
// write `readonly` and `: unknown` into the file, which then no longer parses
// as JavaScript. typescript/prefer-readonly-parameter-types is off in core
// everywhere.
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
        "typescript/strict-boolean-expressions": "error",
      },
    },
  ],
});
