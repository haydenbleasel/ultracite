// What the framework pages (/presets/<framework>) and the lists
// that lead to them say about each framework preset. The CLI's list
// (packages/cli/src/data/options.ts) decides which exist; this adds what
// each one covers and which packages make `init` pick it.
// scripts/framework-data.ts checks `detectedBy` against the CLI.
import type { Framework } from "../../../packages/cli/src/data/options";

export type FrameworkGroup = "app" | "monorepo" | "server" | "testing";

export interface FrameworkEntry {
  /** Packages in package.json that make `init` select the preset. */
  detectedBy: string[];
  group: FrameworkGroup;
  name: string;
  /** One factual sentence on what the preset covers. */
  tagline: string;
}

/** The groups, in the order the lists show them. */
export const frameworkGroups: { id: FrameworkGroup; title: string }[] = [
  { id: "app", title: "Apps and components" },
  { id: "server", title: "Server and data" },
  { id: "testing", title: "Testing and stories" },
  { id: "monorepo", title: "Monorepos" },
];

export const frameworkDirectory = {
  angular: {
    detectedBy: ["@angular/core"],
    group: "app",
    name: "Angular",
    tagline:
      "Components, dependency injection and signals, plus the markup in inline and external templates.",
  },
  astro: {
    detectedBy: ["astro"],
    group: "app",
    name: "Astro",
    tagline:
      "Accessibility in `.astro` templates, unescaped HTML, and the frontmatter and scripts around them.",
  },
  cypress: {
    detectedBy: ["cypress"],
    group: "testing",
    name: "Cypress",
    tagline:
      "Fixed waits, forced clicks, assigned commands and async tests in your end-to-end specs.",
  },
  drizzle: {
    detectedBy: ["drizzle-orm"],
    group: "server",
    name: "Drizzle",
    tagline: "Every `delete` and `update` that forgets its `where`.",
  },
  jest: {
    detectedBy: ["jest"],
    group: "testing",
    name: "Jest",
    tagline:
      "Focused tests, assertions that never run and promises a test doesn’t wait for.",
  },
  nestjs: {
    detectedBy: ["@nestjs/core"],
    group: "server",
    name: "NestJS",
    tagline:
      "Decorators that don’t match: route params, validation pipes, providers, guards and Swagger docs.",
  },
  next: {
    detectedBy: ["next"],
    group: "app",
    name: "Next.js",
    tagline:
      "Images, fonts, scripts, metadata and the async request APIs, on top of the React preset.",
  },
  playwright: {
    detectedBy: ["@playwright/test"],
    group: "testing",
    name: "Playwright",
    tagline:
      "Missing awaits, timeouts, `networkidle` and assertions that don’t retry.",
  },
  qwik: {
    detectedBy: ["@builder.io/qwik", "@qwik.dev/core"],
    group: "app",
    name: "Qwik",
    tagline:
      "What a `$` closure can capture, where loaders live and code that runs eagerly in the browser.",
  },
  react: {
    detectedBy: ["react"],
    group: "app",
    name: "React",
    tagline:
      "Hooks, effects, keys, React Compiler diagnostics and accessibility in JSX.",
  },
  "react-native": {
    detectedBy: ["react-native"],
    group: "app",
    name: "React Native",
    tagline:
      "Raw text outside `<Text>`, deep imports, literal colors and unused styles.",
  },
  remix: {
    detectedBy: ["react-router", "@remix-run/react", "@remix-run/node"],
    group: "app",
    name: "React Router",
    tagline:
      "Loader types and route file names in React Router and Remix, on top of the React preset.",
  },
  solid: {
    detectedBy: ["solid-js"],
    group: "app",
    name: "Solid",
    tagline:
      "Destructured props and other ways to lose reactivity, plus accessibility in JSX.",
  },
  storybook: {
    detectedBy: ["storybook"],
    group: "testing",
    name: "Storybook",
    tagline: "Typed metadata, titles, story names and `play` functions.",
  },
  svelte: {
    detectedBy: ["svelte"],
    group: "app",
    name: "Svelte",
    tagline:
      "Runes, keyed blocks, unescaped HTML and the compiler’s own accessibility warnings.",
  },
  tanstack: {
    detectedBy: [
      "@tanstack/react-query",
      "@tanstack/react-router",
      "@tanstack/react-start",
    ],
    group: "app",
    name: "TanStack",
    tagline:
      "Query keys, route property order and route file names for Query, Router and Start.",
  },
  turborepo: {
    detectedBy: ["turbo"],
    group: "monorepo",
    name: "Turborepo",
    tagline:
      "Environment variables your code reads and `turbo.json` doesn’t declare.",
  },
  vessel: {
    detectedBy: ["vessel-react"],
    group: "app",
    name: "Vessel",
    tagline:
      "Exported `load`, `action` and `generateStaticParams` functions that pass, on top of the React preset.",
  },
  vitest: {
    detectedBy: ["vitest"],
    group: "testing",
    name: "Vitest",
    tagline:
      "Focused tests, tests with no assertion and matchers that say what failed.",
  },
  vue: {
    detectedBy: ["vue", "nuxt"],
    group: "app",
    name: "Vue",
    tagline:
      "Props, computed values and refs in `<script setup>`, and the template beside them.",
  },
} satisfies Record<Framework, FrameworkEntry>;

// SAFETY: `satisfies` above makes the keys exactly the CLI's frameworks.
export const frameworkIds = Object.keys(frameworkDirectory) as Framework[];
