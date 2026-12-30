import { defineConfig } from "oxlint";

import antislop from "./packages/cli/config/oxlint/anti-slop/index.mjs";
import astro from "./packages/cli/config/oxlint/astro/index.mjs";
import core from "./packages/cli/config/oxlint/core/index.mjs";
import react from "./packages/cli/config/oxlint/react/index.mjs";

export default defineConfig({
  // oxlint doesn't carry `env` through `extends`.
  env: core.env,
  extends: [core, react, astro, antislop],
  ignorePatterns: [
    "packages/cli/config/biome",
    "benchmark/fixtures",
    "benchmark/.work",
    // Vendored anti-slop oxlint plugin (generated bundle plus its
    // declaration) — see packages/cli/scripts/vendor-anti-slop.ts.
    "packages/cli/config/oxlint/anti-slop/plugin.mjs",
    "packages/cli/config/oxlint/anti-slop/plugin.d.mts",
    // Deliberately violates anti-slop rules so the plugin load test can
    // assert the vendored plugin's diagnostics actually fire.
    "packages/cli/__tests__/fixtures/anti-slop-load",
    // Deliberately violates the @shadcn/lint rules so the plugin load test
    // can assert the design-system diagnostics actually fire.
    "packages/cli/__tests__/fixtures/shadcn-load",
    // Breaks a Playwright rule in a Playwright test, next to a Vitest test the
    // preset must leave alone, for the Playwright JS-plugin load test.
    "packages/cli/__tests__/fixtures/playwright-load",
    // Deletes and updates every row, next to a file that names its rows, for
    // the Drizzle JS-plugin load test.
    "packages/cli/__tests__/fixtures/drizzle-load",
    // Deliberately violates the @interfere/landmines rules so the plugin load
    // test can assert their diagnostics actually fire.
    "packages/cli/__tests__/fixtures/landmines-load",
    // Deliberately leaves a type assertion without its `SAFETY:` comment and
    // writes a prose comment so the test can assert landmines and anti-slop
    // agree on which comments are allowed.
    "packages/cli/__tests__/fixtures/landmines-anti-slop-load",
    // Deliberately forges and leaks gdp-ts proofs so the plugin load test can
    // assert the gdp diagnostics actually fire.
    "packages/cli/__tests__/fixtures/gdp-load",
    // Deliberately contains missing docs and malformed TSDoc so the opt-in
    // public API and TSDoc rules can assert their diagnostics.
    "packages/cli/__tests__/fixtures/jsdoc-load",
    // Deliberately uses TanStack route filenames (`$.tsx`, `__root.tsx`) and a
    // PascalCase component so the route override test can assert on both.
    "packages/cli/__tests__/fixtures/route-filenames",
    // Deliberately uses Astro's bracketed page-route filenames and an invalid
    // component filename for the JS-plugin override test.
    "packages/cli/__tests__/fixtures/astro-route-filenames",
    // Deliberately breaks two core rules where the Vessel preset leaves them on,
    // so its test can assert they still report there.
    "packages/cli/__tests__/fixtures/vessel-pages",
    // Deliberately uses CommonJS in Astro frontmatter so the astro override
    // test can assert the backfilled rules still fire.
    "packages/cli/__tests__/fixtures/astro-prefer-module",
    // Deliberately passes strings to timers so the env test can assert
    // no-implied-eval fires through the config init writes.
    "packages/cli/__tests__/fixtures/implied-eval",
    // Deliberately initializes with `undefined` so the test can assert
    // no-useless-undefined still fires once call arguments are skipped.
    "packages/cli/__tests__/fixtures/useless-undefined",
    // Deliberately leaves a promise chain unhandled so the test can assert
    // catch-or-return fires once prefer-await-to-then is off.
    "packages/cli/__tests__/fixtures/promise-chains",
    // Deliberately throws errors without their cause so the test can assert
    // preserve-caught-error reports them with and without a catch parameter.
    "packages/cli/__tests__/fixtures/lost-causes",
    // Deliberately leave an image without alt text and put click handlers on
    // divs so the Solid and Qwik tests can assert the jsx-a11y rules fire.
    "packages/cli/__tests__/fixtures/solid-a11y",
    "packages/cli/__tests__/fixtures/qwik-a11y",
    // Deliberately import an injected service and a `@Body()` DTO as values
    // though they are only named as types, so the NestJS test can assert
    // consistent-type-imports leaves them alone.
    "packages/cli/__tests__/fixtures/nestjs-type-imports",
    // Deliberately imports a type without `import type` and types a
    // `require` with `typeof import()`, so the test can assert which of the
    // two consistent-type-imports reports.
    "packages/cli/__tests__/fixtures/type-imports",
    // Deliberately untyped JavaScript, floating promises and `any` returns,
    // so the tests can assert which type-aware rules report in JavaScript,
    // with and without the typed-javascript preset.
    "packages/cli/__tests__/fixtures/type-aware-javascript",
    "packages/cli/__tests__/fixtures/type-aware-typed-javascript",
    // Deliberately uses `var`, `==` and a focused test so the test can assert
    // the real `bun lint` reports them through ultracite/bun.
    "packages/cli/__tests__/fixtures/bun-lint",
    // Blog research harnesses (see research/README.md). The fixtures are
    // third-party code, deliberately complex cases and agent output, and the
    // results are generated. The scripts aren't shipped, and lint autofixes
    // (sorted keys, rewritten regexes) would change their output, which has to
    // stay byte-for-byte reproducible.
    "research",
  ],
  overrides: [
    {
      files: ["packages/cli/config/oxlint/**/*.mjs"],
      rules: {
        "sort-keys": "off",
      },
    },
  ],
});
