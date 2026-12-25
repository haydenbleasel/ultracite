import { defineConfig } from "oxlint";

// Oxlint has no Drizzle rules of its own. eslint-plugin-drizzle's are in the
// opt-in ultracite/oxlint/drizzle/js-plugins, which runs them as an Oxlint JS
// plugin, and in ultracite/eslint/drizzle; Biome's are in
// ultracite/biome/drizzle. This preset keeps the framework selectable.
export default defineConfig({
  rules: {},
});
