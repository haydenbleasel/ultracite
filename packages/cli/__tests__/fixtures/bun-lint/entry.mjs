import { defineConfig } from "../../../config/bun/index.mjs";
import core from "../../../config/oxlint/core/index.mjs";
import jest from "../../../config/oxlint/jest/index.mjs";
import vitest from "../../../config/oxlint/vitest/index.mjs";
import vue from "../../../config/oxlint/vue/index.mjs";

// What `ultracite init --linter bun --frameworks vue jest vitest` writes,
// with the package's own files in place of the `ultracite/*` imports. These
// four are the presets ultracite/bun drops rules from.
export default defineConfig({
  env: core.env,
  extends: [core, vue, jest, vitest],
  ignorePatterns: core.ignorePatterns,
});
