import type { FrameworkPageContent } from "./types";

export const vitest: FrameworkPageContent = {
  catches: [
    {
      body: "Vitest refuses `it.only` in CI by default, so you hear about it after you push. Locally it just runs one test.",
      rules: {
        biome: "suspicious/noFocusedTests",
        eslint: "vitest/no-focused-tests",
        oxlint: "vitest/no-focused-tests",
      },
      title: "A focused test, committed",
    },
    {
      body: "A test that asserts nothing passes as long as nothing throws. It stays green whatever the code returns.",
      rules: {
        biome: "suspicious/useExpect",
        eslint: "vitest/expect-expect",
        oxlint: "vitest/expect-expect",
      },
      title: "A test with no assertion",
    },
    {
      body: "An `expect` in a `catch` block only runs if something throws. When nothing does, the test passes without checking.",
      rules: {
        biome: "suspicious/noConditionalExpect",
        eslint: "vitest/no-conditional-expect",
        oxlint: "vitest/no-conditional-expect",
      },
      title: "An assertion that might not run",
    },
    {
      body: "`expect.poll()` retries until it passes, but only if you wait for it. Without `await`, the test ends first.",
      rules: {
        eslint: "vitest/require-awaited-expect-poll",
        oxlint: "vitest/require-awaited-expect-poll",
      },
      title: "`expect.poll()` without `await`",
    },
    {
      body: "Vitest moves `vi.mock()` to the top of the file before running it. Written further down, it reads as if it happens later, and it doesn’t.",
      rules: {
        eslint: "vitest/hoisted-apis-on-top",
        oxlint: "vitest/hoisted-apis-on-top",
      },
      title: "`vi.mock()` below other code",
    },
    {
      body: "`expect(a === b).toBe(true)` can only say “expected true, received false”. `toBe(b)` prints both values.",
      rules: {
        eslint: "vitest/prefer-equality-matcher",
        oxlint: "vitest/prefer-equality-matcher",
      },
      title: "A matcher that hides what failed",
    },
    {
      body: "An editor’s auto-import can take `test` from `node:test`. Vitest never sees that test.",
      rules: {
        eslint: "vitest/no-import-node-test",
        oxlint: "vitest/no-import-node-test",
      },
      title: "`test` from the wrong package",
    },
    {
      body: "When one of them fails, the report gives you a name that points to both.",
      rules: {
        biome: "suspicious/noIdenticalTestTitle",
        eslint: "vitest/no-identical-title",
        oxlint: "vitest/no-identical-title",
      },
      title: "Two tests with one name",
    },
  ],
  checked: {
    date: "2026-12-25",
    version: "Vitest 5.1",
  },
  example: {
    code: `import { describe, expect, it, vi } from "vitest";

import { format, load } from "./price";

describe("price", () => {
  it.only("formats cents", () => {
    expect(format(500) === "$5").toBe(true);
  });

  it("formats zero", () => {
    format(0);
  });

  it("loads the price", async () => {
    const spy = vi.fn();
    try {
      spy(await load());
    } catch (error) {
      expect(error).toBeDefined();
    }
    expect(spy).toHaveBeenCalled();
  });

  it("matches the receipt", () => {
    expect({ total: format(500) }).toMatchSnapshot();
  });
});
`,
    dependencies: ["vitest"],
    lang: "ts",
    path: "src/price.test.ts",
    presets: ["vitest"],
    support: {
      "src/price.ts": `export const format = (cents: number): string => \`$\${cents / 100}\`;
export const load = (): Promise<number> => Promise.resolve(500);
`,
    },
  },
  faqs: [
    {
      answer:
        "Oxlint. It has the rules of Vitest’s own ESLint plugin built in, so there’s nothing to add to `package.json`. Choose ESLint when your framework needs it. Biome’s test rules work with Vitest, but it has nothing for `vi.mock()` order, `expect.poll()` or the types of a mock.",
      question: "Which linter is best for Vitest?",
    },
    {
      answer:
        "In CI, yes: `allowOnly` is off there, so a focused test fails the run. The rule tells you before you commit, and also reports skipped tests, which Vitest allows.",
      question: "Doesn’t Vitest catch it.only already?",
    },
    {
      answer:
        "Some of it: matcher preferences, blank lines and hook order. It won’t touch a missing assertion or a focused test, because the fix depends on what you meant.",
      question: "Can `ultracite fix` fix what they find?",
    },
    {
      answer:
        "No. `vitest/prefer-importing-vitest-globals` is off for now, because its fix can add a second import for a name you already import from another module.",
      question: "Will it make me import describe and expect?",
    },
    {
      answer:
        "Yes. Three rules need type information and are in `ultracite/eslint/vitest/type-aware`, which `init --type-aware` adds.",
      question: "Does ESLint have type-aware rules for Vitest?",
    },
    {
      answer:
        "Yes. Vite+ runs Oxlint and Vitest, and `init --linter vite-plus` puts these presets in `vite.config.ts`.",
      question: "Do they work with Vite+?",
    },
  ],
  headline: "Vitest lint rules, from .only to typed mocks",
  intro:
    "Tests that check nothing, mocks with no types and polls that nobody awaits. Oxlint has {oxlint} Vitest rules built in, and ESLint has the same ones from Vitest’s own plugin. Biome has {biome}, for tests in general.",
  linters: {
    biome: {
      headline: "Biome’s test rules, for Vitest",
      highlights: [
        {
          body: "Vitest’s `allowOnly` is off in CI, so a stray `it.only` fails there. The rule tells you in your editor, a push earlier.",
          title: "Sooner than CI",
        },
        {
          body: "`test()` at the top level, `it()` inside a `describe`. Which one you write stops being a question in review, and the other presets agree.",
          title: "One way to write a test",
        },
        {
          body: "`noExportsInTest` reports an export from a test file. Importing it somewhere else would run those tests again.",
          title: "Tests don’t export",
        },
      ],
      intro:
        "Biome has {rules} rules for tests, and they fit Vitest as they are: focused and skipped tests, assertions that are missing or might not run, duplicate names.",
    },
    eslint: {
      headline: "ESLint for Vitest, set to strict",
      highlights: [
        {
          body: "`expect.poll()`, hoisted mocks and snapshots in concurrent tests each have a way to go wrong that Jest’s plugin has never heard of.",
          title: "Rules for Vitest’s own APIs",
        },
        {
          body: "`vitest/require-mock-type-parameters` asks for `vi.fn<Handler>()`. An untyped mock accepts any call, including one your real function would reject.",
          title: "Mocks get types",
        },
        {
          body: "`npx ultracite fix` takes care of blank lines, matcher preferences and hook order. What’s left is about behavior.",
          title: "Style fixes itself",
        },
      ],
      intro:
        "{rules} rules from Vitest’s own ESLint plugin, as errors, in your test files. They find tests that check nothing, mocks that aren’t typed, and a `poll` nobody awaits.",
    },
    oxlint: {
      headline: "Vitest rules, built into Oxlint",
      highlights: [
        {
          body: "`expect.poll()`, hoisted mocks and snapshots in concurrent tests are Vitest’s own features, with rules to match.",
          title: "It knows Vitest’s own APIs",
        },
        {
          body: "`vitest/require-mock-type-parameters` asks for `vi.fn<Handler>()`. An untyped mock accepts any call, including one your real function would reject.",
          title: "Mocks get types",
        },
        {
          body: "`no-empty-function` is off in tests. An empty mock is often the point, and naming it wouldn’t tell anyone more.",
          title: "Empty mocks are fine",
        },
      ],
      intro:
        "Oxlint has a Vitest plugin built in, and {rules} of its rules are on here as errors. There’s nothing to add to your `package.json`, and they only run on test files.",
    },
  },
  metaDescription:
    "Strict Vitest rules for Oxlint, Biome and ESLint: focused tests, missing assertions and conditional expects, plus typed mocks on two of them.",
  metaTitle: "Vitest lint config: Oxlint, Biome or ESLint | Ultracite",
  reading: [
    {
      description:
        "Why a promise nobody awaits passes your tests, and how rules find it.",
      href: "/research/floating-promises",
      title: "Floating promises",
    },
    {
      description:
        "The catch blocks that hide a failure, and the ones a rule can find.",
      href: "/research/swallowed-errors",
      title: "Swallowed errors",
    },
  ],
  related: ["jest", "playwright", "react"],
  sources: [
    {
      title: "Vitest: allowOnly",
      url: "https://vitest.dev/config/allowonly",
    },
    {
      title: "Vitest: vi.mock",
      url: "https://vitest.dev/api/vi.html#vi-mock",
    },
    {
      title: "Vitest: expect.poll",
      url: "https://vitest.dev/api/expect.html#poll",
    },
    {
      title: "@vitest/eslint-plugin",
      url: "https://github.com/vitest-dev/eslint-plugin-vitest",
    },
  ],
};
