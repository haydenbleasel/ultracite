import { defineConfig } from "oxlint";

// @interfere/landmines (https://github.com/interfere-inc/landmines) is a set
// of Oxlint rules for the shortcuts a coding agent takes to get a green
// check: mocking the thing under test, sleeping until a race usually goes its
// way, retrying a flake, raising a timeout, and narrating the diff in
// comments. Each message says what to do instead.
//
// This preset is opt-in: extend it alongside core (and any framework preset)
// only when you want these conventions and accept the extra dependency plus
// the slower JS-plugin lint pass. Install the plugin in your project, then
// extend the preset:
//
//   npm install -D @interfere/landmines@^0.4.0
//
//   import { defineConfig } from "oxlint";
//   import core from "ultracite/oxlint/core";
//   import landmines from "ultracite/oxlint/landmines";
//
//   export default defineConfig({
//     env: core.env,
//     extends: [core, landmines],
//     ignorePatterns: core.ignorePatterns,
//     jsPlugins: landmines.jsPlugins,
//   });
//
// `jsPlugins: landmines.jsPlugins` re-declares the plugin package on the root
// config: oxlint loads it from the extended preset either way, but dependency
// analyzers such as Knip only read `jsPlugins` off the root and would
// otherwise flag the package as unused (#784).
//
// Since 0.2.0 the package is a single plugin, so every rule id is
// `landmines/<rule>`. 0.1 split the same rules across four plugins with ids
// such as `landmines-style/no-comments`, which no longer load.
//
// The preset turns on the ten rules 0.1 shipped, all at "error". The 24
// rules added in 0.2.0 to 0.4.0 are listed "off" in a group of their own:
// the move to 0.4.0 (#892) kept the preset to the rules it already had, and
// each new rule still needs a decision on whether it belongs here.
// Upstream's recommended config turns on its correctness and suspicious
// rules, such as no-silent-catch and no-conditional-expect, so those are the
// first to consider. The ten that are on are opinionated about more than
// tests:
//
// - landmines/no-comments leaves no way to write the comment core's no-empty
//   and no-fallthrough accept as an escape, so restructure the code instead.
//   Its `allow` option lists the single-line comment prefixes to keep.
//   Upstream defaults to `WARNING`; the preset adds `SAFETY`, the comment
//   anti-slop/require-safety-comment-for-type-assertion demands, so a type
//   assertion can pass both presets.
// - landmines/test-file-names wants `.test.ts`, `.fixture.ts` and
//   `.test-utils.ts`, and rejects `.spec.ts` and `__tests__` directories.
//   Turn it off for a framework whose convention is `.spec.ts` (Playwright,
//   Cypress, Angular, NestJS).
// - landmines/no-explicit-return-types reports every annotated return type on
//   a function with a body, other than a type predicate, `never`, or one
//   TypeScript needs: on a self-recursive function, or on a no-argument thunk
//   passed to `lazy` or `suspend`, such as Zod's `z.lazy`.
//
// no-fixed-sleep, strict-msw, no-flake-masking and no-unsignaled-poll take an
// `allow` map of file path to exact violation count, for adopting them in an
// existing codebase.
export default defineConfig({
  jsPlugins: [{ name: "landmines", specifier: "@interfere/landmines" }],
  rules: {
    // ── landmines ──
    "landmines/colocated-tests": "error",
    "landmines/no-comments": ["error", { allow: ["WARNING", "SAFETY"] }],
    "landmines/no-explicit-return-types": "error",
    "landmines/no-fixed-sleep": "error",
    "landmines/no-flake-masking": "error",
    "landmines/no-test-doubles": "error",
    "landmines/no-unsignaled-poll": "error",
    "landmines/package-exports": "error",
    "landmines/strict-msw": "error",
    "landmines/test-file-names": "error",

    // ── landmines, added after 0.1 ──
    // Off until each one is decided on for this preset (see the comment
    // above).
    "landmines/declared-test-inputs": "off",
    "landmines/max-exports-per-module": "off",
    "landmines/max-file-lines": "off",
    "landmines/max-files-per-directory": "off",
    "landmines/no-clipboard-read-text": "off",
    "landmines/no-cold-import-in-test": "off",
    "landmines/no-cold-start-in-test": "off",
    "landmines/no-conditional-expect": "off",
    "landmines/no-elapsed-time-bound": "off",
    "landmines/no-github-scripts": "off",
    "landmines/no-imported-mutation": "off",
    "landmines/no-inline-hex-encoding": "off",
    "landmines/no-parameter-branch": "off",
    "landmines/no-prefix-cluster": "off",
    "landmines/no-project-max-workers": "off",
    "landmines/no-scripts-directory": "off",
    "landmines/no-self-container-query": "off",
    "landmines/no-shared-signal": "off",
    "landmines/no-silent-catch": "off",
    "landmines/no-stale-render-assertion": "off",
    "landmines/no-styling-class-assertion": "off",
    "landmines/package-scripts": "off",
    "landmines/padding-between-statements": "off",
    "landmines/test-dir-only-cross-functional": "off",
  },
});
