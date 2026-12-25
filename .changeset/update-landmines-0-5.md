---
"ultracite": patch
---

Update the opt-in `landmines` Oxlint preset to [`@interfere/landmines` 0.5.0](https://github.com/interfere-inc/landmines/releases/tag/%40interfere/landmines%400.5.0) and turn on three more of its rules:

- `landmines/no-project-max-workers` reports `maxWorkers` on a Vitest project that shares its `sequence.groupOrder` with another project, where Vitest doesn't apply it. It was off because it reported settings that do work.
- `landmines/no-inline-hex-encoding` reports bytes encoded as hex by hand with `toString(16).padStart(2, "0")`. It also reports a project's one shared helper, so list that in the rule's new `allow` option: `["error", { allow: { "src/hex.ts": 1 } }]`.
- `landmines/test-dir-only-cross-functional` reports a unit test in a `test/` directory. It was off because `landmines/colocated-tests` told you to put tests there, and now both ask for the test to go beside the code it covers. If you keep unit tests in `test/` on purpose, turn both off.

0.5.0 also fixes the false reports we listed in the docs. `no-cold-import-in-test` leaves a Vue Router `router.beforeEach` guard alone, `no-self-container-query` allows child variants and nested containers, and a repository checked out under a folder named `test` or `e2e` is no longer taken for test code. Several test rules now follow helpers imported from another file, so expect new reports from `no-fixed-sleep`, `no-cold-start-in-test` and `no-cold-import-in-test`.

The preset needs `@interfere/landmines` 0.5.0 or later. `ultracite doctor` reports an older one and `ultracite upgrade` installs it.
