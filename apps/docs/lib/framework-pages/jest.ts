import type { FrameworkPageContent } from "./types";

export const jest: FrameworkPageContent = {
  catches: [
    {
      body: "One `it.only` left in and Jest skips the rest of the file. The run is green, and Jest’s CLI has no flag that fails CI for it.",
      rules: {
        biome: "suspicious/noFocusedTests",
        eslint: "jest/no-focused-tests",
        oxlint: "jest/no-focused-tests",
      },
      title: "A focused test, committed",
    },
    {
      body: "A test that asserts nothing passes as long as nothing throws. It stays green whatever the code returns.",
      rules: {
        biome: "suspicious/useExpect",
        eslint: "jest/expect-expect",
        oxlint: "jest/expect-expect",
      },
      title: "A test with no assertion",
    },
    {
      body: "Leave out `return` or `await` and the test is over before the promise settles. The `expect` in its `.then()` runs too late to fail anything.",
      rules: {
        eslint: "jest/valid-expect-in-promise",
        oxlint: "jest/valid-expect-in-promise",
      },
      title: "An assertion in a promise nobody waits for",
    },
    {
      body: "`expect(promise).rejects.toThrow()` is a promise itself. Without `await`, a failure turns up after the test has passed.",
      rules: {
        eslint: "jest/valid-expect",
        oxlint: "jest/valid-expect",
      },
      title: "`.rejects` without `await`",
    },
    {
      body: "An `expect` inside an `if` or a `catch` only runs when the code goes that way. When it doesn’t, the test passes without checking.",
      rules: {
        biome: "suspicious/noConditionalExpect",
        eslint: "jest/no-conditional-expect",
        oxlint: "jest/no-conditional-expect",
      },
      title: "An assertion that might not run",
    },
    {
      body: "When one of them fails, the report gives you a name that points to both.",
      rules: {
        biome: "suspicious/noIdenticalTestTitle",
        eslint: "jest/no-identical-title",
        oxlint: "jest/no-identical-title",
      },
      title: "Two tests with one name",
    },
    {
      body: "`expect(cart.length).toBe(1)` fails with “expected 1, received 2”. `toHaveLength(1)` prints the cart.",
      rules: {
        eslint: "jest/prefer-to-have-length",
        oxlint: "jest/prefer-to-have-length",
      },
      title: "A matcher that hides what failed",
    },
    {
      body: "A `done` callback that’s never reached times out, and says nothing about why. Return a promise instead.",
      rules: {
        biome: "style/noDoneCallback",
        eslint: "jest/no-done-callback",
        oxlint: "jest/no-done-callback",
      },
      title: "A `done` callback",
    },
  ],
  checked: {
    date: "2026-12-25",
    version: "Jest 30.5",
  },
  example: {
    code: `import { addItem, checkout } from "./cart";

describe("cart", () => {
  it.only("adds an item", () => {
    const cart = addItem([], "book");
    expect(cart.length).toBe(1);
  });

  it("adds an item", () => {
    const cart = addItem(["pen"], "book");
    if (cart.length > 1) {
      expect(cart).toContain("book");
    }
  });

  it("charges the customer", () => {
    checkout(["book"]).then((total) => {
      expect(total).toBe(1);
    });
  });

  it("rejects an empty cart", async () => {
    expect(checkout([])).rejects.toThrow();
  });

  beforeEach(() => {
    jest.resetAllMocks();
  });
});
`,
    dependencies: ["jest"],
    lang: "ts",
    path: "src/cart.test.ts",
    presets: ["jest"],
    support: {
      "src/cart.ts": `export const addItem = (cart: string[], item: string): string[] => [...cart, item];
export const checkout = (cart: string[]): Promise<number> => Promise.resolve(cart.length);
`,
    },
  },
  faqs: [
    {
      answer:
        "Oxlint. It has nearly every rule in `eslint-plugin-jest` built in and is much faster than ESLint. Stay on ESLint if something else keeps you there, such as a framework only it covers. Biome has fewer, and misses two about promises: `jest/valid-expect` and `jest/valid-expect-in-promise`.",
      question: "Which linter is best for Jest?",
    },
    {
      answer:
        "Only on ESLint, where `init` installs it. Oxlint and Biome have their test rules built in.",
      question: "Do I need eslint-plugin-jest?",
    },
    {
      answer:
        "On Oxlint and ESLint, test files only, so a helper called `it` elsewhere is left alone. Biome’s test rules go by names like `describe`, `it` and `expect` in any file.",
      question: "Which files do the rules check?",
    },
    {
      answer:
        "Some of it: matcher preferences, blank lines and hook order. It won’t touch a focused test or a missing `await`, because the fix depends on what you meant.",
      question: "Can `ultracite fix` fix what they find?",
    },
    {
      answer:
        "`jest/unbound-method` and three others need type information, so they’re in `ultracite/eslint/jest/type-aware`. `init --type-aware` adds it.",
      question: "Does ESLint have type-aware rules for Jest?",
    },
    {
      answer:
        "Change `--frameworks jest` to `vitest` when you migrate. Oxlint and ESLint have a separate preset for it. On Biome, the two presets turn on the same rules.",
      question: "What if I move to Vitest?",
    },
  ],
  headline: "Jest lint rules for tests that prove something",
  intro:
    "A green suite is only worth it if every test ran and checked something. Oxlint has {oxlint} of `eslint-plugin-jest`’s rules built in, ESLint runs the plugin itself, and Biome has {biome} test rules of its own.",
  linters: {
    biome: {
      headline: "Biome for the tests you trust",
      highlights: [
        {
          body: "`test()` at the top level, `it()` inside a `describe`. Which one you write stops being a question in review, and the other presets agree.",
          title: "One way to write a test",
        },
        {
          body: "Jest’s globals are declared for test files, so `describe` and `expect` aren’t reported as undefined when you don’t import them.",
          title: "Globals or imports, both work",
        },
        {
          body: "Skipped tests are reported too. If one has to stay, a `biome-ignore` comment with a reason tells the next person why.",
          title: "Skips need a reason",
        },
      ],
      intro:
        "{rules} test rules, built into Biome: focused and skipped tests, assertions that are missing or might not run, duplicate names.",
    },
    eslint: {
      headline: "ESLint for Jest, every rule on",
      highlights: [
        {
          body: "Jest has no setting that fails a CI run because of `it.only`. A lint rule is where to catch it.",
          title: "Jest won’t stop you",
        },
        {
          body: "`jest/prefer-ending-with-an-expect` asks for the assertion last. A test that keeps acting after its final check usually has another check missing.",
          title: "End on the assertion",
        },
        {
          body: "`jest/prefer-importing-jest-globals` asks you to import `describe` and `expect` from `@jest/globals`. If you rely on globals, turn it off first.",
          title: "It wants explicit imports",
        },
      ],
      intro:
        "Every rule in `eslint-plugin-jest` that doesn’t need types, as errors, in your test files only. It finds tests that pass without testing anything.",
    },
    oxlint: {
      headline: "Jest rules, built into Oxlint",
      highlights: [
        {
          body: "Jest has no setting that fails a CI run because of `it.only`. A lint rule is where to catch it.",
          title: "Jest won’t stop you",
        },
        {
          body: "`no-empty-function` is off in tests. An empty mock is often the point, and naming it wouldn’t tell anyone more.",
          title: "Empty mocks are fine",
        },
        {
          body: "`jest/prefer-importing-jest-globals` asks you to import `describe` and `expect` from `@jest/globals`. If you rely on globals, turn it off first.",
          title: "It wants explicit imports",
        },
      ],
      intro:
        "Oxlint has `eslint-plugin-jest`’s rules built in. {rules} of them are on here, for tests that are focused, assert nothing, or finish before the promise they’re checking.",
    },
  },
  metaDescription:
    "Strict Jest rules for Oxlint, Biome and ESLint: focused tests, missing assertions, conditional expects and duplicate names. One command to set up.",
  metaTitle: "Jest lint config: Oxlint, Biome or ESLint | Ultracite",
  reading: [
    {
      description:
        "Why a promise nobody awaits passes your tests, and how rules find it.",
      href: "/research/floating-promises",
      title: "Floating promises",
    },
    {
      description: "How to change a rule, a preset or one folder’s settings.",
      href: "/docs/configuration#overriding-rules",
      title: "Overriding rules",
    },
  ],
  related: ["vitest", "react", "playwright"],
  sources: [
    {
      title: "Jest: Testing asynchronous code",
      url: "https://jestjs.io/docs/asynchronous",
    },
    {
      title: "Jest: CLI options",
      url: "https://jestjs.io/docs/cli",
    },
    {
      title: "eslint-plugin-jest",
      url: "https://github.com/jest-community/eslint-plugin-jest",
    },
  ],
};
