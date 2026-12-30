import plugin from "eslint-plugin-github";

const { rules } = plugin;

const availableKeys = Object.keys(rules).filter(
  (key) => !rules[key].meta.deprecated
);

const baseRules = Object.fromEntries(
  availableKeys.map((key) => [`github/${key}`, "error"])
);

// Overrides mirror the oxlint js-plugins preset (config/oxlint/js-plugins),
// which is the benchmark for rule decisions across linters.
const overrideRules = {
  // Conflicts with unicorn/dom-node-dataset (prefer-dom-node-dataset in
  // oxlint), which is the benchmark.
  "github/no-dataset": "off",
  // oxlint's JS plugin bridge misreads module-scoped declarations (e.g. Astro
  // frontmatter) as implicit globals. Off in both linters to keep parity.
  "github/no-implicit-buggy-globals": "off",
  // Same name-only match as promise/prefer-await-to-then, which is off for
  // reporting non-promise APIs such as Zod's `.catch()` (#854).
  "github/no-then": "off",
  "github/unescaped-html-literal": "off",
};

const config = Object.assign(baseRules, overrideRules);

export default config;
