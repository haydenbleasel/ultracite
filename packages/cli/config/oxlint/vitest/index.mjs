import { defineConfig } from "oxlint";

export default defineConfig({
  overrides: [
    {
      files: [
        "**/*.{test,spec,test-d,spec-d}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}",
        "**/__tests__/**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}",
      ],
      plugins: ["vitest"],
      rules: {
        "vitest/consistent-each-for": "error",
        "vitest/consistent-test-filename": "error",
        "vitest/consistent-test-it": "error",
        "vitest/consistent-vitest-vi": "error",
        "vitest/expect-expect": "error",
        "vitest/hoisted-apis-on-top": "error",
        "vitest/max-expects": "error",
        "vitest/max-nested-describe": "error",
        "vitest/no-alias-methods": "error",
        "vitest/no-commented-out-tests": "error",
        "vitest/no-conditional-expect": "error",
        "vitest/no-conditional-tests": "error",
        "vitest/no-disabled-tests": "error",
        "vitest/no-duplicate-hooks": "error",
        "vitest/no-focused-tests": "error",
        "vitest/no-identical-title": "error",
        "vitest/no-import-node-test": "error",
        "vitest/no-interpolation-in-snapshots": "error",
        "vitest/no-large-snapshots": "error",
        "vitest/no-mocks-import": "error",
        "vitest/no-restricted-matchers": "error",
        "vitest/no-restricted-vi-methods": "error",
        "vitest/no-standalone-expect": "error",
        "vitest/no-test-prefixes": "error",
        "vitest/no-test-return-statement": "error",
        "vitest/no-unneeded-async-expect-function": "error",
        "vitest/padding-around-after-all-blocks": "error",
        "vitest/padding-around-after-each-blocks": "error",
        // Reports the same lines as the other padding-around-* rules, so with
        // both on every missing blank line is reported twice.
        "vitest/padding-around-all": "off",
        "vitest/padding-around-before-all-blocks": "error",
        "vitest/padding-around-before-each-blocks": "error",
        "vitest/padding-around-describe-blocks": "error",
        "vitest/padding-around-expect-groups": "error",
        "vitest/padding-around-test-blocks": "error",
        "vitest/prefer-called-exactly-once-with": "error",
        "vitest/prefer-called-once": "error",
        "vitest/prefer-called-with": "error",
        "vitest/prefer-comparison-matcher": "error",
        "vitest/prefer-describe-function-title": "error",
        "vitest/prefer-each": "error",
        "vitest/prefer-equality-matcher": "error",
        "vitest/prefer-expect-resolves": "error",
        "vitest/prefer-expect-type-of": "error",
        "vitest/prefer-hooks-in-order": "error",
        "vitest/prefer-hooks-on-top": "error",
        "vitest/prefer-import-in-mock": "error",
        // Reports `test` and `expect` imported from another runner as
        // globals, and its fix adds a second, clashing import from vitest.
        // This preset covers every *.test and *.spec file, so that rewrote
        // the Playwright (and bun:test, node:test) files of a project that
        // also uses Vitest into code that doesn't parse.
        "vitest/prefer-importing-vitest-globals": "off",
        "vitest/prefer-mock-promise-shorthand": "error",
        "vitest/prefer-mock-return-shorthand": "error",
        "vitest/prefer-snapshot-hint": "error",
        "vitest/prefer-spy-on": "error",
        "vitest/prefer-strict-boolean-matchers": "error",
        "vitest/prefer-strict-equal": "error",
        "vitest/prefer-to-be": "error",
        "vitest/prefer-to-be-object": "error",
        "vitest/prefer-to-contain": "error",
        "vitest/prefer-to-have-been-called-times": "error",
        "vitest/prefer-to-have-length": "error",
        "vitest/prefer-todo": "error",
        "vitest/require-awaited-expect-poll": "error",
        "vitest/require-local-test-context-for-concurrent-snapshots": "error",
        "vitest/require-mock-type-parameters": "error",
        "vitest/require-to-throw-message": "error",
        "vitest/require-top-level-describe": "error",
        "vitest/valid-describe-callback": "error",
        "vitest/valid-expect": "error",
        "vitest/valid-expect-in-promise": "error",
        // Disabled: conflicts with prefer-describe-function-title — function refs aren't string titles (#665)
        "vitest/valid-title": "off",
        "vitest/warn-todo": "error",

        // Disabled: mock callbacks often need empty functions
        "no-empty-function": "off",

        // Disabled: conflicts with prefer-describe-function-title — function names
        // aren't lowercase strings
        "vitest/prefer-lowercase-title": "off",

        // Conflict with prefer-strict-boolean-matchers (#645), and loosen a test:
        // their fix turns toBe(true) into toBeTruthy(), which also passes for a
        // promise nobody awaited.
        "vitest/prefer-to-be-falsy": "off",
        "vitest/prefer-to-be-truthy": "off",

        // Disabled: conflicts with prefer-called-once — both rules enforce opposite styles
        "vitest/prefer-called-times": "off",

        // Disabled: explicit imports are preferred over globals
        "vitest/no-importing-vitest-globals": "off",

        // Disabled: too strict for general use — not all async tests need explicit timeouts
        "vitest/require-test-timeout": "off",

        // Disabled: mock factories use conditionals for path-based routing
        "vitest/no-conditional-in-test": "off",

        // Disabled: bun:test uses beforeEach hooks for mock.restore()
        "vitest/no-hooks": "off",

        // Disabled: too strict for general use — not all tests need explicit assertion counts
        "vitest/prefer-expect-assertions": "off",

        // Disabled: bun:test mock.module() must be called at top level
        "vitest/require-hook": "off",
      },
    },
  ],
});
