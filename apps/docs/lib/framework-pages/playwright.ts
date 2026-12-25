import type { FrameworkPageContent } from "./types";

export const playwright: FrameworkPageContent = {
  catches: [
    {
      body: "`expect(locator).toHaveText()` retries, so it’s a promise. Without `await`, the test moves on and the check never counts.",
      rules: {
        biome: "correctness/noPlaywrightMissingAwait",
        eslint: "playwright/missing-playwright-await",
        oxlint: "playwright/missing-playwright-await",
      },
      title: "An assertion without `await`",
    },
    {
      body: "Playwright’s docs are blunt about `waitForTimeout()`: tests that wait for time are inherently flaky. Wait for what you need to see.",
      rules: {
        biome: "suspicious/noPlaywrightWaitForTimeout",
        eslint: "playwright/no-wait-for-timeout",
        oxlint: "playwright/no-wait-for-timeout",
      },
      title: "A fixed wait",
    },
    {
      body: "A page that polls or streams may never go quiet, and one that does may not be ready. The docs discourage it.",
      rules: {
        biome: "suspicious/noPlaywrightNetworkidle",
        eslint: "playwright/no-networkidle",
        oxlint: "playwright/no-networkidle",
      },
      title: "Waiting for `networkidle`",
    },
    {
      body: "`expect(await button.isVisible()).toBe(true)` looks once. `await expect(button).toBeVisible()` keeps looking until it times out.",
      rules: {
        eslint: "playwright/prefer-web-first-assertions",
        oxlint: "playwright/prefer-web-first-assertions",
      },
      title: "An assertion that doesn’t retry",
    },
    {
      body: "`page.$()` returns the element as it was at that moment. A locator finds it again each time you use it.",
      rules: {
        biome: "style/noPlaywrightElementHandle",
        eslint: "playwright/no-element-handle",
        oxlint: "playwright/no-element-handle",
      },
      title: "An element handle",
    },
    {
      body: "`{ force: true }` clicks a button that’s covered or disabled. A person couldn’t, and the test should say so.",
      rules: {
        biome: "suspicious/noPlaywrightForceOption",
        eslint: "playwright/no-force-option",
        oxlint: "playwright/no-force-option",
      },
      title: "A forced click",
    },
    {
      body: "`forbidOnly` stops this in CI if you’ve set it. The rule doesn’t need setting.",
      rules: {
        biome: "suspicious/noFocusedTests",
        eslint: "playwright/no-focused-test",
        oxlint: "playwright/no-focused-test",
      },
      title: "A focused test, committed",
    },
    {
      body: "`page.pause()` opens the inspector and waits for someone to press resume.",
      rules: {
        biome: "suspicious/noPlaywrightPagePause",
        eslint: "playwright/no-page-pause",
        oxlint: "playwright/no-page-pause",
      },
      title: "A `page.pause()` left in",
    },
  ],
  checked: {
    date: "2026-12-25",
    version: "Playwright 1.66",
  },
  example: {
    code: `import { expect, test } from "@playwright/test";

test.describe("checkout", () => {
  test.only("buys a book", async ({ page }) => {
    await page.goto("/books/1", { waitUntil: "networkidle" });
    await page.waitForTimeout(3000);

    const button = await page.$("button.buy");
    await button?.click({ force: true });

    page.getByRole("link", { name: "Cart" }).click();
    expect(page.getByTestId("total")).toHaveText("$12");
    expect(await page.getByText("Thank you").isVisible()).toBe(true);
  });

  test("applies a discount", async ({ page }) => {
    await page.goto("/cart");
    await page.pause();
  });
});
`,
    dependencies: ["@playwright/test"],
    lang: "ts",
    path: "e2e/checkout.spec.ts",
    presets: ["playwright"],
    support: {
      "playwright.config.ts": `import { defineConfig } from "@playwright/test";

export default defineConfig({ testDir: "./e2e" });
`,
    },
  },
  faqs: [
    {
      answer:
        "Biome, if you want no plugin: {biome} rules are built in, missing awaits among them. ESLint and Oxlint have {eslint}. One of those is `playwright/prefer-web-first-assertions`, which Biome has no rule for: `expect(await button.isVisible())` checks once and never retries.",
      question: "Which linter is best for Playwright?",
    },
    {
      answer:
        "Not on ESLint or Oxlint. `init` reads `testDir` and `testMatch` from your `playwright.config.ts` and limits the rules to those files. That matters when Vitest or Jest tests are called `.test.ts` as well, because Playwright’s rules misread them.",
      question: "Will it lint my unit tests by mistake?",
    },
    {
      answer:
        "They work together. Playwright’s docs recommend `@typescript-eslint/no-floating-promises`, which needs type information: add `--type-aware`. `missing-playwright-await` covers Playwright’s own calls without it.",
      question: "What about no-floating-promises?",
    },
    {
      answer:
        'On ESLint and Oxlint, yes: `page.locator(".buy")` is reported by `playwright/no-raw-locators`, in favor of `getByRole` and friends. If your app isn’t ready for that, turn the rule off and keep the rest.',
      question: "Do the rules ban CSS selectors?",
    },
    {
      answer:
        "A little, since the plugin is JavaScript and Oxlint isn’t. The rules only run on your Playwright files. If you’d rather have no plugin at all, Biome has the most important ones built in.",
      question: "Does the plugin slow Oxlint down?",
    },
    {
      answer:
        "Yes. Fixtures often start with `async ({}, use) =>`, which `noEmptyPattern` would report. The preset turns that rule off in test files.",
      question: "Does Biome handle Playwright’s fixtures?",
    },
  ],
  headline: "Playwright lint rules for tests that don’t flake",
  intro:
    "Missing awaits, fixed waits and assertions that don’t retry are what make a suite flaky. ESLint and Oxlint run `eslint-plugin-playwright`, limited to your Playwright tests. Biome has {biome} rules built in, with no plugin.",
  jsPlugins: "eslint-plugin-playwright",
  linters: {
    biome: {
      headline: "Playwright rules without a plugin",
      highlights: [
        {
          body: "Oxlint and ESLint both need `eslint-plugin-playwright`. Biome’s versions are compiled in, and on as soon as you select Playwright.",
          title: "The only one built in",
        },
        {
          body: "`noPlaywrightWaitForSelector`, `noPlaywrightWaitForNavigation` and `noPlaywrightEval` report calls Playwright now discourages, and point you to the locator that replaces them.",
          title: "It knows the old APIs",
        },
        {
          body: "Biome formats your specs with the rest of the project, from the same config file.",
          title: "Formatting included",
        },
      ],
      intro:
        "Biome is the only one of the three with Playwright rules built in: missing awaits, fixed waits, `networkidle`, element handles and forced clicks. No plugin, no type information.",
    },
    eslint: {
      headline: "ESLint for Playwright, scoped right",
      highlights: [
        {
          body: "The config imports `scopePlaywright` with the files Playwright runs, worked out from your Playwright config. You can read and change the list.",
          title: "It asks Playwright which files",
        },
        {
          body: "`{ timeout: 5000 }` on an action or an assertion is reported too. Set timeouts once, in the Playwright config.",
          title: "No numbers in the middle",
        },
        {
          body: "`playwright/require-annotation-reason` wants the reason written next to `test.skip()`, so months later someone can tell whether it still applies.",
          title: "Skips need a reason",
        },
      ],
      intro:
        "{rules} rules from `eslint-plugin-playwright`, limited to the files your `playwright.config.ts` says are tests. They find what makes a suite flaky before CI does.",
    },
    oxlint: {
      headline: "Playwright’s ESLint rules, in Oxlint",
      highlights: [
        {
          body: "`--frameworks playwright` alone adds no rules on Oxlint. The `--js-plugins` part of the command is what turns them on.",
          title: "Don’t drop the flag",
        },
        {
          body: "`scopePlaywright({ files })` is a line in your config that you can read and change. Run `init` again and it keeps what you wrote.",
          title: "The scope is yours",
        },
        {
          body: "The plugin is the same package ESLint uses, so rule names, options and docs all carry over.",
          title: "Same names, same docs",
        },
      ],
      intro:
        "Oxlint can run `eslint-plugin-playwright`. This command installs it, turns on {rules} rules and limits them to the tests your `playwright.config.ts` points to.",
    },
  },
  metaDescription:
    "Strict Playwright rules for ESLint, Biome and Oxlint: missing awaits, waitForTimeout, networkidle and focused tests. One command to set up.",
  metaTitle: "Playwright lint config: ESLint, Biome or Oxlint | Ultracite",
  reading: [
    {
      description:
        "Why a promise nobody awaits passes your tests, and how rules find it.",
      href: "/research/floating-promises",
      title: "Floating promises",
    },
    {
      description:
        "What each JavaScript plugin adds to Oxlint, and how to set it up.",
      href: "/docs/presets",
      title: "Optional presets",
    },
  ],
  related: ["vitest", "cypress", "storybook"],
  sources: [
    {
      title: "Playwright: Best practices",
      url: "https://playwright.dev/docs/best-practices",
    },
    {
      title: "Playwright: Page",
      url: "https://playwright.dev/docs/api/class-page",
    },
    {
      title: "Playwright: forbidOnly",
      url: "https://playwright.dev/docs/api/class-testconfig#test-config-forbid-only",
    },
    {
      title: "eslint-plugin-playwright",
      url: "https://github.com/mskelton/eslint-plugin-playwright",
    },
  ],
};
