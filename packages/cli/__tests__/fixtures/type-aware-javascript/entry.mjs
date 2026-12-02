import core from "../../../config/oxlint/core/index.mjs";

// The config `ultracite init --type-aware` writes for Oxlint, plus the kind
// of override the configuration docs show for running a type-aware rule on
// JavaScript. It covers one file, so the test can tell that tsgolint
// type-checks the JavaScript here and core's override is what keeps the
// rest quiet.
export default {
  env: core.env,
  extends: [core],
  ignorePatterns: core.ignorePatterns,
  options: { typeAware: true },
  overrides: [
    {
      files: ["**/opted-in.mjs"],
      rules: { "typescript/no-unsafe-return": "error" },
    },
  ],
};
