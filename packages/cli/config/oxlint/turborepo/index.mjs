import { defineConfig } from "oxlint";

// Oxlint has no Turborepo rules; they are in ultracite/eslint/turborepo and
// ultracite/biome/turborepo. This preset keeps the framework selectable.
export default defineConfig({
  rules: {},
});
