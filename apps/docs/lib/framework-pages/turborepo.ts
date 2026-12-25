import type { FrameworkPageContent } from "./types";

export const turborepo: FrameworkPageContent = {
  catches: [
    {
      body: "Turborepo hashes the variables you declare. Change one it doesn’t know about, and the build is a cache hit with the old value baked in.",
      rules: {
        biome: "suspicious/noUndeclaredEnvVars",
        eslint: "turbo/no-undeclared-env-vars",
      },
      title: "A cached build with yesterday’s settings",
    },
    {
      body: "In strict mode, Turborepo hides variables a task hasn’t declared. `process.env.API_KEY` is set in your shell and `undefined` in the build.",
      rules: {
        biome: "suspicious/noUndeclaredEnvVars",
        eslint: "turbo/no-undeclared-env-vars",
      },
      title: "A variable that’s missing only under `turbo`",
    },
  ],
  checked: {
    date: "2026-12-25",
    version: "Turborepo 2.11",
  },
  example: {
    code: `export const config = {
  analyticsId: process.env.ANALYTICS_ID ?? "",
  databaseUrl: process.env.DATABASE_URL ?? "",
  isProduction: process.env.NODE_ENV === "production",
  stripeKey: process.env.STRIPE_SECRET_KEY ?? "",
};
`,
    dependencies: [],
    lang: "ts",
    path: "apps/web/src/env.ts",
    presets: ["turborepo"],
    support: {
      "turbo.json": `{
  "$schema": "https://turborepo.com/schema.json",
  "globalEnv": [
    "NODE_ENV"
  ],
  "tasks": {
    "build": {
      "env": [
        "DATABASE_URL"
      ],
      "outputs": [
        "dist/**"
      ]
    }
  }
}
`,
      "apps/web/package.json": `{"name":"web","version":"0.0.0","private":true,"type":"module"}
`,
    },
  },
  faqs: [
    {
      answer:
        "Add it to `env` for the task that uses it, or to `globalEnv` if every task does. If it never affects a build’s output, use `passThroughEnv`, which lets it through without adding it to the hash.",
      question: "How do I declare a variable?",
    },
    {
      answer:
        "For ESLint, Turborepo’s guide has a `lint` task in each package, so unchanged packages come from the cache. For Oxlint and Biome it suggests a root task, because they’re quick enough without.",
      question: "Should lint be a turbo task in each package?",
    },
    {
      answer:
        "No. That config wraps the same plugin and turns the rule on. If you have it from `create-turbo`, you can remove it.",
      question: "Do I still need eslint-config-turbo?",
    },
    {
      answer:
        "The rule has an `allowList` option that takes patterns. Use it for variables your platform sets and you don’t control. Anything your build reads belongs in `turbo.json`.",
      question: "Can I ignore some variables on ESLint?",
    },
    {
      answer: "No, so use Biome or ESLint if you want `turbo.json` checked.",
      question: "Does Oxlint have this rule?",
    },
  ],
  headline: "Catch the env var turbo.json is missing",
  intro:
    "Turborepo’s cache is only right if `turbo.json` lists every variable your code reads. One rule checks that. It’s built into Biome, and on ESLint it comes from Turborepo’s own plugin.",
  linters: {
    biome: {
      headline: "Biome checks your turbo.json",
      highlights: [
        {
          body: '`process.env.API_URL ?? "http://localhost:3000"` hides the problem. With the variable filtered out, the build succeeds and ships the default.',
          title: "Defaults make it worse",
        },
        {
          body: "One `biome.jsonc` at the root covers every package. Give an app its own framework with `--workspace-framework apps/web=next`.",
          title: "One config at the root",
        },
        {
          body: "The rule reads each package’s `turbo.json` along with the root one, so a variable can be declared next to the code that uses it.",
          title: "Package configs count",
        },
      ],
      intro:
        "The check is `noUndeclaredEnvVars`. It’s built into Biome, and runs across the whole repo from one config.",
    },
    eslint: {
      headline: "ESLint checks your turbo.json",
      highlights: [
        {
          body: '`process.env.API_URL ?? "http://localhost:3000"` hides the problem. With the variable filtered out, the build succeeds and ships the default.',
          title: "Defaults make it worse",
        },
        {
          body: "ESLint is the slowest of the three, and a monorepo has the most to lint. If this rule is your only reason for it, Biome has the same one.",
          title: "Weigh up the speed",
        },
        {
          body: "The rule reads each package’s `turbo.json` along with the root one, so a variable can be declared next to the code that uses it.",
          title: "Package configs count",
        },
      ],
      intro:
        "The check is `turbo/no-undeclared-env-vars`, from Turborepo’s own ESLint plugin. This sets it up for the whole repo.",
    },
  },
  metaDescription:
    "Find environment variables missing from turbo.json before they cause a stale cache hit, with eslint-plugin-turbo or Biome’s noUndeclaredEnvVars.",
  metaTitle: "Turborepo lint config: undeclared env vars | Ultracite",
  reading: [
    {
      description:
        "Root configs, workspace configs and how Ultracite runs across packages.",
      href: "/docs/monorepos",
      title: "Monorepos",
    },
    {
      description: "How to change a rule, a preset or one folder’s settings.",
      href: "/docs/configuration#overriding-rules",
      title: "Overriding rules",
    },
  ],
  related: ["next", "react", "vitest"],
  sources: [
    {
      title: "Turborepo: Using environment variables",
      url: "https://turborepo.dev/docs/crafting-your-repository/using-environment-variables",
    },
    {
      title: "Turborepo: eslint-plugin-turbo",
      url: "https://turborepo.dev/docs/reference/eslint-plugin-turbo",
    },
    {
      title: "Turborepo: ESLint guide",
      url: "https://turborepo.dev/docs/guides/tools/eslint",
    },
    {
      title: "Turborepo: Biome guide",
      url: "https://turborepo.dev/docs/guides/tools/biome",
    },
  ],
};
