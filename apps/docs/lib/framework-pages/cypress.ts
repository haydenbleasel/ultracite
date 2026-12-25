import type { FrameworkPageContent } from "./types";

export const cypress: FrameworkPageContent = {
  catches: [
    {
      body: "`cy.wait(3000)` is too long on a fast day and too short on a slow one. Cypress already retries, so wait for the element, or alias the request.",
      rules: {
        eslint: "cypress/no-unnecessary-waiting",
      },
      title: "A fixed wait",
    },
    {
      body: "Cypress commands are queued and return nothing useful. `const button = cy.get(…)` holds a chain, and the button isn’t in it.",
      rules: {
        eslint: "cypress/no-assigning-return-values",
      },
      title: "A command saved in a variable",
    },
    {
      body: "`.btn-primary` changes when the design does. Cypress’s docs recommend a `data-*` attribute that’s only there for tests.",
      rules: {
        eslint: "cypress/require-data-selectors",
      },
      title: "A selector tied to styling",
    },
    {
      body: "`{ force: true }` clicks a button that’s covered, disabled or off screen. A person couldn’t, and the test should say so.",
      rules: {
        eslint: "cypress/no-force",
      },
      title: "A forced click",
    },
    {
      body: "The page can re-render after a click, and the next command in the chain keeps the old element. Start again from `cy`.",
      rules: {
        eslint: "cypress/unsafe-to-chain-command",
      },
      title: "A command chained off an action",
    },
    {
      body: "Cypress commands aren’t promises. An `async` test mixes two ways of waiting, and the commands can run after it has returned.",
      rules: {
        eslint: "cypress/no-async-tests",
      },
      title: "An `async` test",
    },
    {
      body: "`cy.pause()` stops the run until someone clicks. In CI, nobody will.",
      rules: {
        eslint: "cypress/no-pause",
      },
      title: "A `cy.pause()` left in",
    },
  ],
  checked: {
    date: "2026-12-25",
    version: "Cypress 16.7",
  },
  example: {
    code: `describe("checkout", () => {
  before(async () => {
    await cy.request("POST", "/api/reset");
  });

  it("buys a book", () => {
    cy.visit("/books/1");
    cy.wait(3000);

    const button = cy.get("button.btn-primary");
    button.click();

    cy.xpath("//a[@href='/cart']").click();
    cy.get(".total").click({ force: true }).should("contain", "$12");
    cy.pause();
  });
});
`,
    dependencies: ["cypress"],
    lang: "ts",
    path: "cypress/e2e/checkout.cy.ts",
    presets: ["cypress"],
  },
  faqs: [
    {
      answer:
        "`eslint-plugin-cypress`, Cypress’s own plugin. `init` installs it and turns on every rule that isn’t deprecated, all {eslint}, as errors.",
      question: "Which plugin does the Cypress preset use?",
    },
    {
      answer:
        "No. Neither has rules for Cypress. They’ll still lint your specs as TypeScript, but a fixed wait or a forced click gets through.",
      question: "Do Oxlint or Biome have Cypress rules?",
    },
    {
      answer:
        "`cypress/require-data-selectors` does, and it’s the rule most suites turn off first. If you query by role or text with Testing Library, or your markup has no `data-*` attributes yet, set it to `off` in `eslint.config.mjs`.",
      question: "Do I have to use data attributes everywhere?",
    },
    {
      answer:
        "Some dialogs and animated menus really do need `{ force: true }`. Disable the rule on that line and write down why, so the next forced click still has to explain itself.",
      question: "What if I need a forced click?",
    },
  ],
  headline: "Cypress lint rules, every one an error",
  intro:
    "A flaky end-to-end test usually has a fixed wait, a forced click or a fragile selector in it. Cypress’s own ESLint plugin reports all three. Oxlint and Biome have no rules for Cypress, so this one is for ESLint.",
  linters: {
    eslint: {
      headline: "ESLint for tests that don’t flake",
      highlights: [
        {
          body: "The rules follow Cypress’s best practices page, which calls fixed waits and saved return values anti-patterns.",
          title: "Cypress’s own advice, enforced",
        },
        {
          body: "`cy.get()` looks synchronous, and most mistakes come from treating it that way. Three of the rules are about exactly that.",
          title: "Commands aren’t values",
        },
        {
          body: "Component tests use the same commands and get the same rules. Add your framework’s preset for the components: `--frameworks react cypress`.",
          title: "Component tests count too",
        },
      ],
      intro:
        "All {rules} rules in `eslint-plugin-cypress` that aren’t deprecated, as errors, on top of strict TypeScript rules for the specs themselves.",
    },
  },
  metaDescription:
    "A strict ESLint flat config for Cypress: every eslint-plugin-cypress rule as an error, for fixed waits, forced clicks and async tests.",
  metaTitle: "ESLint config for Cypress tests | Ultracite",
  reading: [
    {
      description:
        "The other kind of missing wait: promises nobody awaits, and how rules find them.",
      href: "/research/floating-promises",
      title: "Floating promises",
    },
    {
      description: "How to change a rule, a preset or one folder’s settings.",
      href: "/docs/configuration#overriding-rules",
      title: "Overriding rules",
    },
  ],
  related: ["playwright", "storybook", "jest"],
  sources: [
    {
      title: "Cypress: Best practices",
      url: "https://docs.cypress.io/app/core-concepts/best-practices",
    },
    {
      title: "eslint-plugin-cypress",
      url: "https://github.com/cypress-io/eslint-plugin-cypress",
    },
  ],
};
