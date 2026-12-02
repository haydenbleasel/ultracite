import core from "../../../config/oxlint/core/index.mjs";
import typedJavascript from "../../../config/oxlint/typed-javascript/index.mjs";

// The config `ultracite init --type-aware` writes for Oxlint, with the
// typed-javascript preset extended after core, for a project whose
// JavaScript declares its types with JSDoc.
export default {
  env: core.env,
  extends: [core, typedJavascript],
  ignorePatterns: core.ignorePatterns,
  options: { typeAware: true },
};
