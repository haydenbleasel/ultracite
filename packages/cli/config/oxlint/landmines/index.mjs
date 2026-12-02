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
//   npm install -D @interfere/landmines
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
// The preset turns on 22 of the plugin's 34 rules, all at "error": the ten
// 0.1 shipped, and twelve of the thirteen correctness and suspicious rules
// added since, the two categories upstream's recommended config turns on.
// The other twelve are listed "off", each with its reason. Some of the rules
// that are on reach well beyond tests:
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
// - landmines/no-silent-catch runs on every file that isn't a test, and
//   landmines/no-self-container-query on every JSX class attribute.
// - landmines/no-conditional-expect is the check the vitest and jest presets
//   already run as vitest/no-conditional-expect and jest/no-conditional-expect,
//   so a project that extends one of them gets two reports for one `expect`.
//   It stays on for the runners those presets don't cover.
//
// no-cold-import-in-test, no-cold-start-in-test, no-conditional-expect,
// no-fixed-sleep, no-flake-masking, no-imported-mutation, no-parameter-branch,
// no-shared-signal, no-styling-class-assertion, no-unsignaled-poll and
// strict-msw take an `allow` map of file path to exact violation count, for
// adopting them in an existing codebase.
export default defineConfig({
  jsPlugins: [{ name: "landmines", specifier: "@interfere/landmines" }],
  rules: {
    // ── landmines ──
    "landmines/colocated-tests": "error",
    // For Turbo monorepos: it reports a package test that reads a file
    // outside its package, so the read can be declared as a Turbo `test`
    // input. It runs in any workspace package with a `test` script, Turbo or
    // not, and reports a path a test only builds, such as one handed to a
    // mocked file system.
    "landmines/declared-test-inputs": "off",
    // The preset disables size limits everywhere: core turns max-lines off.
    "landmines/max-exports-per-module": "off",
    "landmines/max-file-lines": "off",
    "landmines/max-files-per-directory": "off",
    "landmines/no-clipboard-read-text": "error",
    "landmines/no-cold-import-in-test": "error",
    "landmines/no-cold-start-in-test": "error",
    "landmines/no-comments": ["error", { allow: ["WARNING", "SAFETY"] }],
    "landmines/no-conditional-expect": "error",
    "landmines/no-elapsed-time-bound": "error",
    "landmines/no-explicit-return-types": "error",
    "landmines/no-fixed-sleep": "error",
    "landmines/no-flake-masking": "error",
    // Repository policy: no `.ts`, `.sh` or `.py` file under `.github`. It
    // reports once per run, on the first line of whichever file is linted
    // first.
    "landmines/no-github-scripts": "off",
    "landmines/no-imported-mutation": "error",
    // Reports the shared helper its own message recommends, and the other fix
    // it offers, `Uint8Array.prototype.toHex()`, isn't in Node 22 or 24.
    "landmines/no-inline-hex-encoding": "off",
    "landmines/no-parameter-branch": "error",
    // Layout policy: three sibling modules that share the text before their
    // first hyphen have to move into a folder of that name, so `my-account.ts`,
    // `my-library.ts` and `my-videos.ts` are told to become a `my/` folder.
    "landmines/no-prefix-cluster": "off",
    // Says Vitest ignores `maxWorkers` in a named project and to delete it.
    // Vitest documents a project's `fileParallelism: false` as shorthand for
    // `maxWorkers: 1`, and the rule also reports the root config's
    // `maxWorkers` when the root has a `test.name`
    // (https://github.com/interfere-inc/landmines/issues/59).
    "landmines/no-project-max-workers": "off",
    // Repository policy: no code in any folder named `scripts`, including
    // `src/scripts`.
    "landmines/no-scripts-directory": "off",
    "landmines/no-self-container-query": "error",
    "landmines/no-shared-signal": "error",
    "landmines/no-silent-catch": "error",
    "landmines/no-stale-render-assertion": "error",
    "landmines/no-styling-class-assertion": "error",
    "landmines/no-test-doubles": "error",
    "landmines/no-unsignaled-poll": "error",
    "landmines/package-exports": "error",
    // Repository policy: `package.json` scripts have to use one of a fixed
    // list of names. `check` and `fix`, which `ultracite init` writes, aren't
    // on it.
    "landmines/package-scripts": "off",
    // Formatting: a blank line between nearly every pair of statements, well
    // past what anti-slop/require-readable-spacing asks for, so its fix
    // touches most files in a project. The fix is stable under oxfmt and
    // alongside that rule; turn it on if you want the style.
    "landmines/padding-between-statements": "off",
    "landmines/strict-msw": "error",
    // Reports a unit test in a `test/` directory, including the local `test/`
    // directory colocated-tests tells you to move a detached test into.
    "landmines/test-dir-only-cross-functional": "off",
    "landmines/test-file-names": "error",
  },
});
