import plugin from "eslint-plugin-sonarjs";

const { rules } = plugin;

const availableKeys = Object.keys(rules).filter(
  (key) => !rules[key].meta.deprecated
);

const baseRules = Object.fromEntries(
  availableKeys.map((key) => [`sonarjs/${key}`, "error"])
);

// Overrides mirror the oxlint js-plugins preset (config/oxlint/js-plugins),
// which is the benchmark for rule decisions across linters.
const overrideRules = {
  // Fights the formatter (arrowParentheses: always).
  "sonarjs/arrow-function-convention": "off",
  // The same number as Biome's noExcessiveCognitiveComplexity limit, but the
  // two score functions differently, so the limits aren't equivalent.
  "sonarjs/cognitive-complexity": ["error", 20],
  // Reports comments that match a `regularExpression` option, and nothing
  // without one.
  "sonarjs/comment-regex": "off",
  // Its message says to replace `[\w\W]` and `[\d\D]` with `.`, which stops
  // matching line breaks unless the regex has the `s` flag. The rest of its
  // advice (`[0-9]` to `\d`, `{1,}` to `+`) is style only.
  "sonarjs/concise-regex": "off",
  // Duplicate of the core complexity rule.
  "sonarjs/cyclomatic-complexity": "off",
  "sonarjs/elseif-without-else": "off",
  // Requires a headerFormat option; errors on every file without one.
  "sonarjs/file-header": "off",
  // Fires on any file whose name differs from an exported class, which is
  // noise for config and module files that export objects, not classes.
  "sonarjs/file-name-differ-from-class": "off",
  // Duplicates no-warning-comments on every FIXME, with a message that says
  // the opposite ("take the required action" against "remove or rephrase"),
  // so one comment needed two suppressions.
  "sonarjs/fixme-tag": "off",
  // The preset disables max-lines everywhere.
  "sonarjs/max-lines": "off",
  "sonarjs/max-lines-per-function": "off",
  // Overlaps max-depth, which is off. Not a duplicate: it defaults to 3
  // levels rather than 4, and carries nesting across nested functions.
  "sonarjs/nested-control-flow": "off",
  // sonarjs >= 4.2.3 only runs this rule on test files when SonarQube's
  // analysis layer selects them; the standalone plugin has no such layer.
  // eslint.config.mjs turns it on for test files (#885).
  "sonarjs/no-empty-test-file": "off",
  // No dependency-manifest resolution in oxlint's JS plugin bridge, so this
  // flags builtin (bun:test) and workspace imports as missing dependencies.
  // Off in both linters to keep parity.
  "sonarjs/no-implicit-dependencies": "off",
  // Duplicate of the core no-invalid-regexp, which reports everything this
  // rule does and an invalid pair of flags as well. The other SonarJS copies
  // of core regex rules (no-control-regex, no-empty-character-class,
  // no-misleading-character-class) stay on: they also check a pattern held
  // in a constant, which a core rule misses in ESLint, oxlint or both.
  "sonarjs/no-invalid-regexp": "off",
  // Off: it reports the nesting that the core `no-nested-ternary` already
  // reports, a second time. It also sees a ternary nested through a template
  // literal or a call argument, which `no-nested-ternary` doesn't; that part
  // is given up for one report per problem.
  "sonarjs/no-nested-conditional": "off",
  // sonarjs 4.2.1 raised the default threshold to 5; keep the stricter 4.
  "sonarjs/no-nested-functions": ["error", { threshold: 4 }],
  // Throws "Expected regexp or string literal" on a pattern with two spaces
  // that isn't written in the call itself (`const p = "a  b"` and then
  // `new RegExp(p)`, or a concatenation). That stops the whole ESLint run,
  // and in oxlint it drops every JS plugin report for the file. The core
  // no-regex-spaces reports regex literals and string arguments.
  "sonarjs/no-regex-spaces": "off",
  // Duplicates no-unused-vars and has no options, so it reports the
  // underscore-prefixed names that rule's convention allows.
  "sonarjs/no-unused-vars": "off",
  // Libraries such as Zod and Radix document `import * as` as their API, and
  // bundlers tree-shake member access on a namespace. Matches
  // import/no-namespace being off in oxlint.
  "sonarjs/no-wildcard-import": "off",
  // Duplicates no-warning-comments; see sonarjs/fixme-tag.
  "sonarjs/todo-tag": "off",
};

const config = Object.assign(baseRules, overrideRules);

// SonarJS marks the rules that use type information with
// `meta.docs.requiresTypeChecking`. Most of them register nothing without a
// TypeScript program, so they run only with the type-aware preset. These
// marked rules also check the syntax tree, using types only where there are
// some, so the sonarjs preset keeps them, and so does the Oxlint js-plugins preset. The
// ESLint smoke test checks this list against the installed plugin.
export const worksWithoutTypes = new Set([
  "anchor-precedence",
  "arguments-order",
  "bitwise-operators",
  "class-prototype",
  "concise-regex",
  "disabled-auto-escaping",
  "dompurify-unsafe-config",
  "duplicates-in-character-class",
  "empty-string-repetition",
  "no-collection-size-mischeck",
  "no-control-regex",
  "no-empty-after-reluctant",
  "no-empty-alternatives",
  "no-empty-character-class",
  "no-empty-group",
  "no-inconsistent-returns",
  "no-invalid-regexp",
  "no-misleading-character-class",
  "no-regex-spaces",
  "no-require-or-define",
  "no-small-switch",
  "prefer-immediate-return",
  "reduce-initial-value",
  "regex-complexity",
  "single-char-in-character-classes",
  "single-character-alternation",
  "slow-regex",
  "sql-queries",
  "unicode-aware-regex",
  "unused-import",
  "void-use",
]);

const needsTypes = (key) => {
  const name = key.slice("sonarjs/".length);

  return (
    rules[name]?.meta?.docs?.requiresTypeChecking === true &&
    !worksWithoutTypes.has(name)
  );
};

const pickRules = (typeChecked) =>
  Object.fromEntries(
    Object.entries(config).filter(([key]) => needsTypes(key) === typeChecked)
  );

/** The rules the sonarjs preset runs, which work without type information. */
export const syntacticRules = pickRules(false);

/** The rules its type-aware add-on runs, which need a TypeScript program. */
export const typeCheckedRules = pickRules(true);

export default config;
