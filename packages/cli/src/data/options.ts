import { agents } from "./agents";
import { editors } from "./editors";
import { hooks } from "./hooks";
import { providers } from "./providers";

/** Supported frameworks for framework-specific linting rules */
export const frameworks = [
  "react",
  "next",
  "solid",
  "vue",
  "svelte",
  "qwik",
  "remix",
  "tanstack",
  "angular",
  "astro",
  "nestjs",
  "jest",
  "vitest",
  "cypress",
  "storybook",
  "playwright",
  "react-native",
  "drizzle",
  "turborepo",
  "vessel",
] as const;

export type Framework = (typeof frameworks)[number];

/** Supported integrations for pre-commit hooks */
export const integrations = [
  "husky",
  "lefthook",
  "lint-staged",
  "pre-commit",
] as const;

export type Integration = (typeof integrations)[number];

/**
 * The `init --linter` value for Vite+. It isn't one of the linters: Vite+
 * runs Oxlint and Oxfmt itself, from the `lint` and `fmt` blocks of
 * vite.config.ts, so past init's flags the linter is `oxlint`.
 */
export const VITE_PLUS_LINTER = "vite-plus";

/** All CLI options consolidated */
export const options = {
  agents: agents.map((agent) => agent.id),
  editorConfigs: editors.map((editor) => editor.id),
  frameworks,
  hooks: hooks.map((hook) => hook.id),
  /** What `init --linter` takes: the linters, and Vite+. */
  initLinters: [...providers.map((provider) => provider.id), VITE_PLUS_LINTER],
  integrations,
  linters: providers.map((provider) => provider.id),
} as const;
