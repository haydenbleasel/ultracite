// The issues and pull requests on /research/upstream: every one we've opened on
// the tools Ultracite depends on, and every one of someone else's that we've
// added findings to. This is the only copy. Rules that are off or missing until
// a release lands, whoever reported the cause, are in the "Rules waiting on a
// release" table in AGENTS.md.
//
// Before filing:
// - Search the tracker's issues and its pull requests for the rule, open and
//   recently merged, and check the commits on the rule's file since the last
//   release. A fix can be merged with no issue attached: oxc-project/oxc#30412
//   was, four days before we filed #30527 for the same bug.
// - When an open issue or pull request already covers a finding, add the
//   finding there as a comment instead of opening a new one, and list it here
//   with `joined: true`.
//
// Keeping it current:
// - Add to `tracked` in the same change that files a report upstream or
//   comments on one.
// - On every toolchain bump, check each entry in `tracked`
//   (`gh issue view <n> -R <owner>/<repo> --json state,stateReason`) and set
//   `upstreamChecked`. When one closes, do what its `whenItLands` says, then
//   move it to `settled` with the outcome.
// - A fix that is merged but not released stays in `tracked` as "fixed", with
//   the pull request noted, until a release we can install has it.
//
// Write `problem` and `outcome` for a reader who doesn't know this repo.
// They're inline Markdown: `code` and [links](https://example.com), no more.
// `whenItLands` isn't shown on the page, so notes about our tests, docs and
// changesets go there.

interface UpstreamReport {
  /** The issue or pull request, as owner/repo#number. */
  issue: string;
  /** Someone else opened it, and we added what we found. */
  joined?: boolean;
  /** The day it was opened, such as 2026-12-29. */
  opened: string;
  /** What's wrong. */
  problem: string;
  pullRequest?: boolean;
}

export interface TrackedReport extends UpstreamReport {
  status: "fixed" | "open";
  /** What to change here once a release has the fix. Not on the page. */
  whenItLands: string;
}

export interface SettledReport extends UpstreamReport {
  /** The day it closed. */
  closed: string;
  /** How it ended, and what that means for Ultracite. */
  outcome: string;
  status: "duplicate" | "fixed" | "merged" | "notMerged" | "notPlanned";
}

/** When we last compared `tracked` with GitHub. */
export const upstreamChecked = "2026-12-30";

export const tracked: TrackedReport[] = [
  {
    issue: "oxc-project/oxc#29318",
    opened: "2026-11-12",
    problem:
      "The `unicorn/prefer-export-from` fix dropped an export when two imports share one `export { }` list. Oxlint 1.94.0 stopped offering the fix in that case ([#29574](https://github.com/oxc-project/oxc/pull/29574)), so the rule is back on. The issue stays open for a fix that keeps the other names ([#29716](https://github.com/oxc-project/oxc/pull/29716)).",
    status: "open",
    whenItLands: "Nothing more to change.",
  },
  {
    issue: "oxc-project/oxc#29322",
    opened: "2026-11-12",
    problem:
      "The `eslint/sort-keys` fix moves a `//` comment in front of the closing brace, so the file no longer parses. Two fix pull requests are open ([#29377](https://github.com/oxc-project/oxc/pull/29377), [#29379](https://github.com/oxc-project/oxc/pull/29379)).",
    status: "open",
    whenItLands:
      "Nothing to change: `sort-keys` is off in core for other reasons.",
  },
  {
    issue: "oxc-project/oxc#29323",
    opened: "2026-11-12",
    problem:
      "The `jsx-a11y/interactive-supports-focus` suggestion adds `tabIndex={0}` to an element with no key handler. A contributor’s fix ([#30420](https://github.com/oxc-project/oxc/pull/30420)) was closed without merging on 2026-11-30.",
    status: "open",
    whenItLands: "Nothing recorded in the presets.",
  },
  {
    issue: "oxc-project/oxc#29332",
    opened: "2026-11-12",
    problem:
      "The jsx-a11y handler rules don’t see Solid’s `on:click` or Qwik’s `onClick$`, so they are on and silent on those forms. Lowercase `onclick` is matched from Oxlint 1.94.0 ([#29570](https://github.com/oxc-project/oxc/pull/29570)). `onClick$` is matched when a rule’s `handlers` option lists it, which only `no-static-element-interactions` and `no-noninteractive-element-interactions` take (a contributor’s note on 2026-11-24, checked on 1.95.0). We are waiting for the rules to learn the names instead of setting that option in the Qwik presets. `on:click` isn’t matched either way.",
    status: "open",
    whenItLands:
      "A test in `oxlint-config.test.ts` fails. Follow the Qwik and Solid rows in `AGENTS.md`.",
  },
  {
    issue: "jsx-eslint/eslint-plugin-jsx-a11y#1108",
    opened: "2026-11-12",
    problem:
      "The ESLint side of the same gap: the handler rules don’t see Qwik’s `onClick$` or Solid’s `on:click`.",
    status: "open",
    whenItLands:
      "The Qwik fixture in `eslint-smoke.ts` fails. Follow the same rows in `AGENTS.md`.",
  },
  {
    issue: "biomejs/biome#13106",
    opened: "2026-11-12",
    problem:
      "`--unsafe` never terminates: `useAriaActivedescendantWithTabindex` and `noNoninteractiveTabindex` undo each other’s fix. Confirmed as a bug; a fix that detects fix loops is in review ([#13188](https://github.com/biomejs/biome/pull/13188)), and so is one that lets `noNoninteractiveTabindex` accept the attribute ([#13643](https://github.com/biomejs/biome/pull/13643)). Still the case on 2.6.12.",
    status: "open",
    whenItLands: "Nothing recorded in the presets.",
  },
  {
    issue: "biomejs/biome#13109",
    opened: "2026-11-12",
    problem:
      "The `useValidAriaProps` unsafe fix deletes a misspelled `aria-*` attribute instead of suggesting the right name. A maintainer called it working as intended and relabelled it a feature request.",
    status: "open",
    whenItLands: "Nothing recorded in the presets.",
  },
  {
    issue: "biomejs/biome#13110",
    opened: "2026-11-12",
    problem:
      "`useExhaustiveDependencies` asks for an Effect Event as a dependency when `useEffectEvent` isn’t imported from `react`.",
    status: "open",
    whenItLands: "Nothing recorded in the presets.",
  },
  {
    issue: "biomejs/biome#13741",
    opened: "2026-12-13",
    problem:
      "The `useConsistentTypeDefinitions` unsafe fix puts the `{` inside a line comment that comes before `=`: `type Foo // a comment` with `= { a: string };` on the next line becomes `interface Foo // a comment{`, which doesn’t parse. A block comment between `=` and `{` is dropped. Reached by `ultracite fix --unsafe`. Oxlint keeps the line break since [oxc-project/oxc#30371](https://github.com/oxc-project/oxc/pull/30371). Fixed on 2026-12-26 in [#13861](https://github.com/biomejs/biome/pull/13861), which isn’t in a release yet: 2.6.12 still has it.",
    status: "fixed",
    whenItLands:
      "Nothing recorded in the presets. Check the release on both cases, then move it to `settled`.",
  },
  {
    issue: "eslint-community/eslint-plugin-promise#673",
    opened: "2026-11-29",
    problem:
      "`promise/no-multiple-resolved` takes about twice as long for each `if` inside a `try` in a promise executor, so ESLint never finishes on a file with around twenty of them (Next.js’s `setup-dev-bundler.ts` is one). ESLint only: Oxlint has its own implementation.",
    status: "open",
    whenItLands: "Nothing to change: the rule stays on.",
  },
  {
    issue: "oxc-project/oxc#29875",
    opened: "2026-11-18",
    problem:
      "The `import/no-duplicates` fix merges a side-effect import into a named import of the same module, so Oxfmt’s `sortImports` then moves it and the module no longer evaluates first. Asked for the fix to skip side-effect imports, or an option. The triage bot reproduced it and judged it intended, because eslint-plugin-import does the same merge (labelled `triage: unable to fix`, P3). No maintainer has replied.",
    status: "open",
    whenItLands: "If an option is added, set it in `oxlint/core`.",
  },
  {
    issue: "withastro/prettier-plugin-astro#504",
    opened: "2026-10-25",
    problem:
      'Leading spaces in an element’s text are removed, though the Astro compiler keeps them. This is the plugin Prettier formats `.astro` files with, and Oxfmt did until 0.83. Oxfmt’s own formatter also collapses those spaces to one, unless the element is a `<pre>`. On 2026-11-25 a commenter proposed keeping same-line leading spaces on native elements under `astroCompressHTML: "jsx"`, and asked whether that should hold with the default `css` whitespace sensitivity. No maintainer has replied.',
    status: "open",
    whenItLands: "Nothing recorded in the presets.",
  },
  {
    issue: "gajus/eslint-plugin-jsdoc#2017",
    opened: "2026-12-13",
    problem:
      "The `jsdoc/no-bad-blocks` fix rewrites Solid’s `/*@once*/` and `/* @refresh reload */` as `/**@once*/` and `/** @refresh reload */`, which Solid’s compiler and solid-refresh don’t read: the marked expression is compiled as reactive again, and the file gets component HMR instead of the full reload it asked for. Asked for `once` and `refresh` in the rule’s default `ignore`, where [#1960](https://github.com/gajus/eslint-plugin-jsdoc/pull/1960) put `__PURE__` and `vite-ignore` for the same reason. Closed on 2026-12-14: fixed in [#2018](https://github.com/gajus/eslint-plugin-jsdoc/pull/2018) and released in eslint-plugin-jsdoc 65.8.3, which leaves both markers alone and still fixes an ordinary `/* @param */` block. Ultracite keeps the rule off until the Oxc side is fixed too.",
    status: "fixed",
    whenItLands:
      "The `jsdoc/no-bad-blocks` row in `AGENTS.md`: with the Oxc issue fixed too, the rule can go on with its default options, at `eslint-plugin-jsdoc` 65.8.3 or later. Then move it to `settled`.",
  },
  {
    issue: "oxc-project/oxc#31293",
    opened: "2026-12-13",
    problem:
      "The Oxlint side of gajus/eslint-plugin-jsdoc#2017: `jsdoc/no-bad-blocks`, new in Oxlint 1.97.0, has the same default `ignore` list and writes the same fix. The triage bot reproduced it (P3) and opened a fix ([#31294](https://github.com/oxc-project/oxc/pull/31294)), which is open. Still the case on 1.100.0, so `oxlint/core` lists the rule as off.",
    status: "open",
    whenItLands:
      "The same row, with the `oxlint` peer range at the release that has the fix.",
  },
  {
    issue: "drizzle-team/drizzle-orm#1910",
    joined: true,
    opened: "2024-02-21",
    problem:
      "Eslint-plugin-drizzle requires `@typescript-eslint/utils` but has it in its `devDependencies`, so the plugin doesn’t load where nothing else installs that package. The pull request makes it a dependency, at `^6.10.0`. We added, [on 2026-12-24](https://github.com/drizzle-team/drizzle-orm/pull/1910#issuecomment-8050982391), that 0.2.3 and 1.0.0-rc.5 still have the bug, that the readme’s npm install and Oxlint both hit it, and that `^8.0.0` avoids the peer warnings `^6.10.0` gives next to ESLint 9 and 10.",
    pullRequest: true,
    status: "open",
    whenItLands:
      "A test in `dependencies.test.ts` fails. Remove the plugin’s entry from `undeclaredPluginDependencies` and `@typescript-eslint/utils` from `typescriptPeerOverridePackages`, with the package and the override in the Drizzle section of `presets.mdx` and the `drizzle/js-plugins` preset’s comment.",
  },
  {
    issue: "drizzle-team/drizzle-orm#6374",
    joined: true,
    opened: "2026-09-24",
    problem:
      "`drizzle/enforce-delete-with-where` and `drizzle/enforce-update-with-where` go by the last property name they visited, so a `db.delete(users)` straight after `q = q.where(filter)` isn’t reported, on ESLint or Oxlint. Biome reports it. An update that calls `.from()` before `.where()` is reported though it has one ([#5612](https://github.com/drizzle-team/drizzle-orm/issues/5612)). We added, [on 2026-12-24](https://github.com/drizzle-team/drizzle-orm/pull/6374#issuecomment-8050982832), a Drizzle case for the first, and that the pull request’s branch fixes both.",
    pullRequest: true,
    status: "open",
    whenItLands:
      "Remove the two cases from the Drizzle section of `presets.mdx`, and say in the bump’s changeset that the rules report more deletes and updates.",
  },
  {
    issue: "oxc-project/oxc#32349",
    opened: "2026-12-26",
    problem:
      "The `no-eq-null` dangerous fix replaces everything between the operands, so a comment there is lost. `eqeqeq` had the same problem until [#30345](https://github.com/oxc-project/oxc/pull/30345), and with both rules on, `no-eq-null`’s fix is the one applied. Reached by `ultracite fix --unsafe`.",
    status: "open",
    whenItLands: "Nothing to change: both rules stay on.",
  },
  {
    issue: "vitest-dev/eslint-plugin-vitest#1024",
    opened: "2026-12-29",
    problem:
      "The `prefer-to-be-truthy` and `prefer-to-be-falsy` fixes loosen a test: `toBe(true)` becomes `toBeTruthy()`, which a promise nobody awaited also passes, so `eslint --fix` can turn a failing test green. `prefer-strict-boolean-matchers` does the same through `.not`. Asked for suggestions instead of fixes, as Oxlint did in [oxc-project/oxc#26761](https://github.com/oxc-project/oxc/pull/26761) and [#29500](https://github.com/oxc-project/oxc/pull/29500).",
    status: "open",
    whenItLands:
      "Nothing to change in the preset, which has had only the strict rule on since `8458c8ff`. Say in the bump’s changeset that `ultracite fix` no longer rewrites `toBeTruthy()` and `toBeFalsy()` on ESLint.",
  },
  {
    issue: "vitest-dev/eslint-plugin-vitest#1025",
    opened: "2026-12-29",
    problem:
      "The `prefer-called-with` fix makes passing tests fail: `toHaveBeenCalled()` becomes `toHaveBeenCalledWith()`, which asserts that the call had no arguments, and `toHaveBeenCalledOnce()` becomes `toHaveBeenCalledExactlyOnceWith()`. Reached by a plain `ultracite fix` on ESLint. On our own suite at `8881828c` it failed 243 of 1,910 tests. Asked for a suggestion or no fix, as Oxlint had the same report in [oxc-project/oxc#29481](https://github.com/oxc-project/oxc/issues/29481).",
    status: "open",
    whenItLands:
      "Nothing to change in the preset: the rule stays on. Say in the bump’s changeset that `ultracite fix` no longer makes this rewrite.",
  },
  {
    issue: "vitest-dev/eslint-plugin-vitest#1026",
    opened: "2026-12-29",
    problem:
      "The `consistent-test-it` fix renames `test` to `it` inside a `describe` and leaves the import alone, so the file fails unless `globals: true` is set. Reached by a plain `ultracite fix` on ESLint. Oxlint has the same report, with a fix open: [oxc-project/oxc#29181](https://github.com/oxc-project/oxc/issues/29181) and [#29309](https://github.com/oxc-project/oxc/pull/29309).",
    status: "open",
    whenItLands:
      "Nothing to change in the preset: the rule stays on. Mention the fix in the bump’s changeset.",
  },
  {
    issue: "vitest-dev/eslint-plugin-vitest#988",
    joined: true,
    opened: "2026-11-03",
    problem:
      "The `vitest/prefer-to-be` fix reverses a test, rewriting `expect(x).not.toBe(undefined)` to `expect(x).toBeUndefined()`. Reached by a plain `ultracite fix` on ESLint; Oxlint’s version gets it right. We added, [on 2026-12-29](https://github.com/vitest-dev/eslint-plugin-vitest/issues/988#issuecomment-8199145966), that 1.6.30 and `main` still have it, what it does to a passing and a failing test, four open source projects with the pattern, and that the open fix ([#987](https://github.com/vitest-dev/eslint-plugin-vitest/pull/987)) works, for `resolves` too.",
    status: "open",
    whenItLands:
      "Nothing to change in the preset: the rule stays on meanwhile. Take the release and mention the fix in the bump’s changeset.",
  },
  {
    issue: "biomejs/biome#13920",
    opened: "2026-12-29",
    problem:
      "`useExpect` skips a test written with `test.each`, and `noSkippedTests` skips `test.skip.each`. Both report the plain form.",
    status: "open",
    whenItLands:
      "Nothing to change in the preset. Expect new reports in `.each` tests, so say so in the bump’s changeset.",
  },
  {
    issue: "biomejs/biome#13921",
    opened: "2026-12-29",
    problem:
      "`noConditionalExpect` misses an `expect` in a callback, such as a `forEach`, when the call sits inside an `if`.",
    status: "open",
    whenItLands:
      "Nothing to change in the preset. Mention the new reports in the bump’s changeset.",
  },
  {
    issue: "biomejs/biome#13922",
    opened: "2026-12-29",
    problem:
      "`noMisplacedAssertion` reports every `expect` in a test made with `test.extend`, unless the result is itself named `test`. [#13818](https://github.com/biomejs/biome/issues/13818) is the same false positive for `it.skipIf()` and `it.runIf()`.",
    status: "open",
    whenItLands:
      "Nothing to change in the preset. Mention the fix in the bump’s changeset.",
  },
  {
    issue: "biomejs/biome#13935",
    opened: "2026-12-30",
    problem:
      "`noParameterAssign` doesn’t report a destructured parameter that’s given a new value, which is how most React components take their props. ESLint and Oxlint report it.",
    status: "open",
    whenItLands:
      "Nothing to change in the preset. Expect new reports in React components, so say so in the bump’s changeset, and update the sentence about Biome in `blog/param-reassign.mdx`.",
  },
  {
    issue: "biomejs/biome#13936",
    opened: "2026-12-30",
    problem:
      "With its option for property assignments on, `noParameterAssign` reports `p.n = p.n + 1` twice and `p.n = p.n + p.m` three times.",
    status: "open",
    whenItLands: "Nothing to change: the presets don’t set the option.",
  },
  {
    issue: "colinhacks/zod#6885",
    opened: "2026-12-30",
    problem:
      "`ctx.addIssue(issue)` writes onto the object it’s given. Reuse the object and the second failure shows the first one’s input. Freeze it and the call throws.",
    status: "open",
    whenItLands: "Nothing to change: the CLI doesn’t call `addIssue`.",
  },
  {
    issue: "oxc-project/oxc#32582",
    opened: "2026-12-29",
    problem:
      "`vitest/expect-expect` misses an `expect` in an object’s method (`onMessage() { … }`), so it reports a sound test. As an arrow function it’s seen.",
    status: "open",
    whenItLands:
      "Nothing to change in the preset. Mention the fix in the bump’s changeset.",
  },
  {
    issue: "oxc-project/oxc#32583",
    opened: "2026-12-29",
    problem:
      "`vitest/valid-expect` reports Chai’s `expect(x).to.equal(y)`, which Vitest supports and the ESLint plugin allows.",
    status: "open",
    whenItLands:
      "Nothing to change in the preset. Mention the fix in the bump’s changeset.",
  },
  {
    issue: "oxc-project/oxc#32584",
    opened: "2026-12-29",
    problem:
      'The `vitest/prefer-describe-function-title` fix replaces a title with an imported object of the same name, so `describe("biome")` becomes `describe(biome)` and Vitest prints `[object Object]`. Reached by a plain `ultracite fix`. The ESLint plugin does the same without type information, after [vitest-dev/eslint-plugin-vitest#757](https://github.com/vitest-dev/eslint-plugin-vitest/issues/757).',
    status: "open",
    whenItLands:
      "Nothing to change in the preset. Mention the fix in the bump’s changeset, and check whether the ESLint plugin still does it.",
  },
];

export const settled: SettledReport[] = [
  {
    closed: "2026-12-21",
    issue: "interfere-inc/landmines#59",
    joined: true,
    opened: "2026-11-24",
    outcome:
      "Fixed in 0.5.0, which reads the path below the project root only, and reports `maxWorkers` only on a project that shares its `sequence.groupOrder`. `no-project-max-workers` is on in the `landmines` preset.",
    problem:
      "`no-silent-catch` took a file for a test when any directory in its absolute path was named `test`, `tests`, `__tests__` or `e2e`. We added, [on 2026-12-01](https://github.com/interfere-inc/landmines/issues/59#issuecomment-7338775483), that five more rules used the same check. The issue also covered `no-project-max-workers`, which called a named Vitest project’s `maxWorkers` ignored.",
    status: "fixed",
  },
  {
    closed: "2026-12-21",
    issue: "interfere-inc/landmines#81",
    opened: "2026-12-01",
    outcome:
      "Fixed in 0.5.0 with an `allow` map of file path to count. The rule is on in the `landmines` preset.",
    problem:
      "`no-inline-hex-encoding` reported the shared hex helper its own message recommends, and took no options.",
    status: "fixed",
  },
  {
    closed: "2026-12-21",
    issue: "interfere-inc/landmines#80",
    opened: "2026-12-01",
    outcome:
      "Fixed in [#109](https://github.com/interfere-inc/landmines/pull/109), released in 0.5.0.",
    problem:
      "`no-cold-import-in-test` reported a dynamic `import()` in a callback passed to any method named like a hook, such as a Vue Router `router.beforeEach` guard, in files that aren’t tests.",
    status: "fixed",
  },
  {
    closed: "2026-12-14",
    issue: "typescript-eslint/typescript-eslint#13366",
    opened: "2026-12-13",
    outcome:
      "Fixed in [#13372](https://github.com/typescript-eslint/typescript-eslint/pull/13372), released in typescript-eslint 8.77.0, which keeps the line break and the comments.",
    problem:
      "The ESLint side of biomejs/biome#13741: the `consistent-type-definitions` fix turned `type Foo // a comment` with `= { a: string };` on the next line into `interface Foo // a comment { a: string }`, which doesn’t parse.",
    status: "fixed",
  },
  {
    closed: "2026-12-19",
    issue: "typescript-eslint/typescript-eslint#13367",
    opened: "2026-12-13",
    outcome:
      "Closed as not planned. A maintainer judged it too unlikely to special-case: getting there means writing the method without a return type, ignoring TypeScript’s error, and then ignoring the `any` the fix adds. The fix still writes `() => any` on 8.76.0. Nothing to change in the presets.",
    problem:
      "The `method-signature-style` fix writes `() => any` for a method with no return type, which hides strict mode’s implicit-`any` error (TS7010) and is then reported by `no-explicit-any`. Upstream added the `any` on purpose ([#2836](https://github.com/typescript-eslint/typescript-eslint/pull/2836)), so this asked for the fix to be skipped or made a suggestion there. Reached by `ultracite fix` on ESLint.",
    status: "notPlanned",
  },
  {
    closed: "2026-12-07",
    issue: "oxc-project/oxc#30526",
    opened: "2026-11-29",
    outcome:
      "Fixed in [#30529](https://github.com/oxc-project/oxc/pull/30529), released in Oxlint 1.98.0, which no longer applies the swap under `--fix` and offers it as a suggestion, as eslint-plugin-unicorn does. `ultracite fix --unsafe` still applies it.",
    problem:
      "The `unicorn/prefer-regexp-test` fix turned `text.match(COMMA)` into `COMMA.test(text)` for a `g` regex held in a constant. `test` keeps the regex’s position between calls and `match` doesn’t, so the result alternated. Reached by plain `ultracite fix`.",
    status: "fixed",
  },
  {
    closed: "2026-12-07",
    issue: "oxc-project/oxc#29876",
    opened: "2026-11-18",
    outcome:
      "Fixed in [#30945](https://github.com/oxc-project/oxc/pull/30945), released in Oxlint 1.98.0, which leaves the attributes off the type-only import and makes the fix a suggestion for such an import. Plain `ultracite fix` leaves the import reported, and `ultracite fix --unsafe` writes the split without the attributes.",
    problem:
      "The `import/consistent-type-specifier-style` fix copied import attributes onto the new `import type`, which TypeScript rejects (TS2857, TS1463). The first fix ([#29879](https://github.com/oxc-project/oxc/pull/29879)) was closed without merging.",
    status: "fixed",
  },
  {
    closed: "2026-12-01",
    issue: "biomejs/biome#13108",
    opened: "2026-11-12",
    outcome:
      "Fixed in [#13160](https://github.com/biomejs/biome/pull/13160), released in Biome 2.6.10.",
    problem:
      "`noUnusedExpressions` reported `x satisfies never;`, the usual exhaustiveness check.",
    status: "fixed",
  },
  {
    closed: "2026-12-01",
    issue: "un-ts/eslint-plugin-import-x#641",
    opened: "2026-11-18",
    outcome:
      "Fixed in [#643](https://github.com/un-ts/eslint-plugin-import-x/pull/643), released in eslint-plugin-import-x 4.19.0. The same pair now ends as `import { b }` and `import type { A }`.",
    problem:
      "The `import-x/no-duplicates` fix and `@typescript-eslint/consistent-type-imports`’s fix both applied in one pass, turning `import { A }` plus `import { b }` of one module into `import type { A, b }`, so a value became type-only.",
    status: "fixed",
  },
  {
    closed: "2026-11-30",
    issue: "biomejs/biome#13546",
    opened: "2026-11-29",
    outcome:
      "Fixed in [#13565](https://github.com/biomejs/biome/pull/13565), released in Biome 2.6.10.",
    problem:
      '`useNamedCaptureGroup` reported the escaped parentheses in `new RegExp("\\\\(x\\\\)")` as an unnamed capture group. The same regex written as a literal wasn’t reported.',
    status: "fixed",
  },
  {
    closed: "2026-11-30",
    issue: "biomejs/biome#13547",
    opened: "2026-11-29",
    outcome:
      "Fixed in [#13560](https://github.com/biomejs/biome/pull/13560), released in Biome 2.6.10, which puts each function type in parentheses.",
    problem:
      "The `useUnifiedTypeSignatures` unsafe fix merged two overloads into `(event: string) => void | () => void`, which doesn’t parse. Reached by `ultracite fix --unsafe`.",
    status: "fixed",
  },
  {
    closed: "2026-11-30",
    issue: "biomejs/biome#13548",
    opened: "2026-11-29",
    outcome:
      "Fixed in [#13559](https://github.com/biomejs/biome/pull/13559), released in Biome 2.6.10, which escapes the quote.",
    problem:
      'The `useLiteralKeys` unsafe fix turned the key `[\'a"b\']` into `"a"b"`, which doesn’t parse. Reached by `ultracite fix --unsafe`.',
    status: "fixed",
  },
  {
    closed: "2026-12-10",
    issue: "biomejs/biome#13544",
    opened: "2026-11-29",
    outcome:
      "Fixed in [#13568](https://github.com/biomejs/biome/pull/13568), released in Biome 2.6.11, which offers the fix only where the match stays the same and still reports the rest. `biome/core` no longer marks the fix unsafe, the `@biomejs/biome` peer range starts at 2.6.11 so an older Biome can’t apply the old fix.",
    problem:
      "The `useUnicodeRegex` safe fix added `u` to a regex that then matched differently: `/k/i` started matching the Kelvin sign, and `.` a whole emoji.",
    status: "fixed",
  },
  {
    closed: "2026-12-10",
    issue: "biomejs/biome#13545",
    opened: "2026-11-29",
    outcome:
      "Fixed in [#13568](https://github.com/biomejs/biome/pull/13568), released in Biome 2.6.11, which still reports the regex and offers no fix for it.",
    problem:
      "The `noMisleadingCharacterClass` safe fix added `u` to a regex that isn’t valid with it: `/[👍]{$/` became `/[👍]{$/u`, a syntax error. Reached by plain `ultracite fix`.",
    status: "fixed",
  },
  {
    closed: "2026-11-29",
    issue: "oxc-project/oxc#30527",
    opened: "2026-11-29",
    outcome:
      "A duplicate, which we closed ourselves: [#30412](https://github.com/oxc-project/oxc/pull/30412) was merged on 2026-11-27, before we filed. Released in Oxlint 1.96.0, which writes `a + b + (count += 1)`. [#29803](https://github.com/oxc-project/oxc/pull/29803), which would stop the fix where the value is used, is still open.",
    problem:
      "The `no-plusplus` dangerous fix turned `a + b + count++` into `a + b + count += 1`, which doesn’t parse. Reached by `ultracite fix --unsafe`.",
    status: "duplicate",
  },
  {
    closed: "2026-11-24",
    issue: "biomejs/biome#13304",
    opened: "2026-11-18",
    outcome:
      'Fixed in [#13394](https://github.com/biomejs/biome/pull/13394), released in Biome 2.6.9. An import whose specifiers are all inline `type`, such as `import { type A } from "x" with { … }`, is still reported, though TypeScript accepts it too.',
    problem:
      '`noTypeOnlyImportAttributes` reported `import { type A, b } from "x" with { … }` as a syntax error, though the import isn’t type-only and TypeScript accepts it.',
    status: "fixed",
  },
  {
    closed: "2026-11-23",
    issue: "un-ts/eslint-plugin-import-x#642",
    opened: "2026-11-18",
    outcome:
      "Fixed in [#647](https://github.com/un-ts/eslint-plugin-import-x/pull/647), released in eslint-plugin-import-x 4.19.0. `ultracite fix` on ESLint leaves that pair reported.",
    problem:
      "The ESLint side of oxc-project/oxc#29875: `import-x/no-duplicates` merged a side-effect import into a named import of the same module, and `import-x/order` then moved it. A maintainer ruled out an option and asked for the fix to be skipped when the side-effect import comes first.",
    status: "fixed",
  },
  {
    closed: "2026-11-19",
    issue: "oxc-project/oxc#29877",
    opened: "2026-11-18",
    outcome:
      "Fixed in [#29882](https://github.com/oxc-project/oxc/pull/29882), released in Oxlint 1.95.0.",
    problem:
      "The `unicorn/prefer-logical-operator-over-ternary` suggestion dropped parentheses the alternate needed: `x ? x : y ? a : b` became `x || y ? a : b`, and `f ? f : () => {}` became a syntax error. Reached by `ultracite fix --unsafe`.",
    status: "fixed",
  },
  {
    closed: "2026-11-19",
    issue: "oxc-project/oxc#29878",
    opened: "2026-11-18",
    outcome:
      "Fixed in [#29880](https://github.com/oxc-project/oxc/pull/29880), released in Oxlint 1.95.0, which also has [#29702](https://github.com/oxc-project/oxc/pull/29702) for `a + b ? true : false` becoming `a + b`.",
    problem:
      "The `no-unneeded-ternary` dangerous fix turned `f() ? true : true` into `true`, dropping the call.",
    status: "fixed",
  },
  {
    closed: "2026-11-18",
    issue: "interfere-inc/landmines#4",
    opened: "2026-11-17",
    outcome:
      "Fixed in 0.1.1 with an `allow` option ([#18](https://github.com/interfere-inc/landmines/pull/18)). The `landmines` preset sets it.",
    problem:
      "`no-comments` rejected the `SAFETY:` comment anti-slop requires on type assertions.",
    status: "fixed",
  },
  {
    closed: "2026-11-15",
    issue: "oxc-project/oxc#29320",
    opened: "2026-11-12",
    outcome:
      "Fixed in [#29441](https://github.com/oxc-project/oxc/pull/29441), released in Oxlint 1.94.0.",
    problem:
      "`jsx-a11y/lang` reported a missing `lang`, duplicating `html-has-lang`.",
    status: "fixed",
  },
  {
    closed: "2026-11-13",
    issue: "oxc-project/oxc#29319",
    opened: "2026-11-12",
    outcome:
      "Fixed in [#29430](https://github.com/oxc-project/oxc/pull/29430), released in Oxlint 1.94.0.",
    problem:
      "`react/exhaustive-deps` added `[]` to `useMemo` and `useCallback` under plain `--fix`.",
    status: "fixed",
  },
  {
    closed: "2026-11-13",
    issue: "oxc-project/oxc#29321",
    opened: "2026-11-12",
    outcome:
      "Fixed in [#29378](https://github.com/oxc-project/oxc/pull/29378), released in Oxlint 1.94.0.",
    problem:
      "`func-style` skipped a function declaration that shares its name with a type, interface or namespace.",
    status: "fixed",
  },
  {
    closed: "2026-11-13",
    issue: "biomejs/biome#13107",
    opened: "2026-11-12",
    outcome:
      "Fixed in [#13130](https://github.com/biomejs/biome/pull/13130), released in Biome 2.6.8.",
    problem:
      "The `noDistractingElements` unsafe fix removed only the opening `<marquee>` tag, leaving code that doesn’t parse.",
    status: "fixed",
  },
  {
    closed: "2026-10-16",
    issue: "oven-sh/bun#45405",
    opened: "2026-10-15",
    outcome:
      "Fixed in [#45482](https://github.com/oven-sh/bun/pull/45482). Matters for the Bun provider, released in Ultracite 8.4.0.",
    problem:
      "`bun lint` and `bun fmt` had no documented way to run when `package.json` has a `lint` or `fmt` script.",
    status: "fixed",
  },
  {
    closed: "2026-10-16",
    issue: "oven-sh/bun#45406",
    opened: "2026-10-15",
    outcome: "Fixed in [#45482](https://github.com/oven-sh/bun/pull/45482).",
    problem:
      "`bun fmt` didn’t format a file with classes to sort when `tailwindcss` wasn’t installed.",
    status: "fixed",
  },
  {
    closed: "2026-10-16",
    issue: "oven-sh/bun#45407",
    opened: "2026-10-15",
    outcome: "Fixed in [#45482](https://github.com/oven-sh/bun/pull/45482).",
    problem:
      "`bun lint` import resolution slowed down when a parent directory had many entries.",
    status: "fixed",
  },
  {
    closed: "2026-10-16",
    issue: "oven-sh/bun#45409",
    opened: "2026-10-15",
    outcome: "Fixed in [#45482](https://github.com/oven-sh/bun/pull/45482).",
    problem:
      "`bun lint` lost the location of a JS plugin report at `loc: { line: 0, column: 0 }`.",
    status: "fixed",
  },
  {
    closed: "2026-10-14",
    issue: "dmmulroy/anti-slop#45",
    opened: "2026-09-14",
    outcome: "Merged.",
    problem:
      "Keep consecutive single-line bindings grouped in `require-readable-spacing`.",
    pullRequest: true,
    status: "merged",
  },
  {
    closed: "2026-09-08",
    issue: "unjs/nypm#260",
    opened: "2026-08-27",
    outcome: "Merged.",
    problem: "Select the workspace root for aube and nub.",
    pullRequest: true,
    status: "merged",
  },
  {
    closed: "2026-08-14",
    issue: "dmmulroy/anti-slop#10",
    opened: "2026-08-14",
    outcome: "Fixed with an opt-in `allowInTypeGuards` option.",
    problem: "`no-runtime-typeof`: exempt `typeof` inside type predicates.",
    status: "fixed",
  },
  {
    closed: "2026-07-03",
    issue: "oxc-project/oxc#24096",
    opened: "2026-07-03",
    outcome:
      "Fixed: a maintainer confirmed on 2026-10-23 that Oxfmt supports directives.",
    problem:
      'Oxfmt collapsed `:::` directive fences onto one line with `proseWrap: "never"`.',
    status: "fixed",
  },
  {
    closed: "2026-06-07",
    issue: "oxc-project/oxc#23034",
    opened: "2026-06-06",
    outcome:
      "Fixed in [oxc-project/website#1144](https://github.com/oxc-project/website/pull/1144).",
    problem: "Docs pages were missing for recently added Oxlint rules.",
    status: "fixed",
  },
  {
    closed: "2026-05-03",
    issue: "oxc-project/oxc#21949",
    opened: "2026-04-29",
    outcome: "Closed as not planned.",
    problem:
      "`unicorn/number-literal-case` conflicts with Oxfmt’s hex literal formatting.",
    status: "notPlanned",
  },
  {
    closed: "2026-01-20",
    issue: "unjs/nypm#225",
    opened: "2026-01-08",
    outcome: "Closed without merging.",
    problem: "Replace corepack.",
    pullRequest: true,
    status: "notMerged",
  },
  {
    closed: "2026-02-14",
    issue: "biomejs/biome#8010",
    opened: "2025-11-06",
    outcome: "Closed without merging.",
    problem: "Add an allowlist option to `noNamespaceImport`.",
    pullRequest: true,
    status: "notMerged",
  },
  {
    closed: "2025-10-20",
    issue: "biomejs/website#3283",
    opened: "2025-10-20",
    outcome: "Merged.",
    problem:
      "Update the command for filtering data when investigating slowness.",
    pullRequest: true,
    status: "merged",
  },
];
