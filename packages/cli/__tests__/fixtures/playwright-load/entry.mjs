import core from "../../../config/oxlint/core/index.mjs";
import { scopePlaywright } from "../../../config/oxlint/playwright/js-plugins/index.mjs";

// The preset scoped to e2e, as init writes it for a playwright.config with
// `testDir: "./e2e"`. The patterns start from this config's folder.
export default {
  extends: [core, scopePlaywright({ files: ["e2e/**/*.spec.ts"] })],
};
