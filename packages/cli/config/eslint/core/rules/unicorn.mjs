import plugin from "eslint-plugin-unicorn";

const { rules } = plugin;

// Rules for other languages (CSS, JSON, Markdown) fail config validation when
// configured for JS files under ESLint 10. A rule with no languages is for
// JavaScript, and one with "*" is for every language.
const appliesToJavaScript = ({ meta }) =>
  !meta.languages ||
  meta.languages.includes("js/js") ||
  meta.languages.includes("*");

const availableKeys = Object.keys(rules).filter(
  (key) => !rules[key].meta.deprecated && appliesToJavaScript(rules[key])
);

const baseRules = Object.fromEntries(
  availableKeys.map((key) => [`unicorn/${key}`, "error"])
);

// Overrides mirror the oxlint core config (config/oxlint/core/index.mjs),
// which is the benchmark for rule decisions across linters.
const overrideRules = {
  // Rewrites the wording of comments, "application" to "app" for one, which
  // is left to people. oxlint has no port.
  "unicorn/comment-content": "off",
  // Conflicts with arrow-body-style: a multi-line arrow that only returns is
  // reported by this rule as a concise body and by arrow-body-style as a
  // block, and the two fixes undo each other.
  "unicorn/consistent-arrow-return-style": "off",
  // checkNamePlacement (v81) stays at its default, off. It reports the
  // `name = "ValidationError"` class field, which the rule and oxlint's
  // version of it accept, and wants the name defined on the prototype in a
  // static block.
  "unicorn/custom-error-definition": "error",
  // Reports nothing at its defaults: date checking is off upstream, and
  // no-warning-comments already reports every TODO, with or without a
  // condition.
  "unicorn/expiring-todo-comments": "off",
  "unicorn/explicit-length-check": "off",
  // File names only, as in oxlint's version of the rule. By default it also
  // reports every file in a folder that isn't kebab-case, and in a file-based
  // router the folder's name is the route's: renaming `app/[postId]` renames
  // the parameter the page reads.
  "unicorn/filename-case": ["error", { checkDirectories: false }],
  "unicorn/max-nested-calls": "off",
  // Renamed from unicorn/prevent-abbreviations in v68. Off: its autofix
  // renames identifiers across a file (`req` to `request`, `env` to
  // `environment`), and naming is left to people. oxlint has no port.
  "unicorn/name-replacements": "off",
  "unicorn/no-array-callback-reference": "off",
  // Strips the leading `*` from JSDoc lines, fighting the conventional
  // documentation-comment style that the formatter preserves.
  "unicorn/no-asterisk-prefix-in-documentation-comments": "off",
  // Reports every file that only re-exports, which is what a package's
  // entry point has to be. oxc/no-barrel-file, on in the oxlint preset, has
  // no ESLint version.
  "unicorn/no-barrel-files": "off",
  "unicorn/no-keyword-prefix": "off",
  // Prettier takes these lines out.
  "unicorn/no-leading-empty-lines": "off",
  // Reports every `\u…` and `\x…` escape that isn't a named constant of its
  // own, and has no fix. Translation strings and test expectations write
  // them inline: one of the research codebases got 1,412 reports, nearly all
  // in its translation files.
  "unicorn/no-magic-escape-sequences": "off",
  // Its fixer wraps the inner ternary in parentheses that Prettier strips,
  // so every `fix` run ping-pongs. eslint-config-prettier turns it off for
  // the same reason; the core `no-nested-ternary` still reports.
  "unicorn/no-nested-ternary": "off",
  "unicorn/no-null": "off",
  "unicorn/no-process-exit": "off",
  // v79 stopped reporting unknown calls during module evaluation unless
  // checkUnknownCalls is set; this keeps the check v77 ran. Known pure
  // helpers such as defineConfig() and React's memo() stay allowed.
  "unicorn/no-top-level-side-effects": ["error", { checkUnknownCalls: true }],
  // Asks for a `for…of` over a two-element array literal to be written out
  // as two statements. unicorn ships it off, because the loop is often the
  // point: all seven reports in this CLI were tests that run the same
  // checks over two cases.
  "unicorn/no-two-element-array-literal-loop": "off",
  // Off: it duplicates `no-else-return`, and its fix flattens an `else if`
  // chain into separate guards, which `no-else-return` (with its default
  // `allowElseIf`, as in oxlint) keeps.
  "unicorn/no-useless-else": "off",
  // Also report a push or unshift that spreads a ternary between an array
  // and `[]`, as in items.push(...(enabled ? [first] : [])), which an `if`
  // says plainly. Off by default upstream. oxlint's version of the rule has
  // no such option, so this is ESLint-only.
  "unicorn/no-useless-spread": ["error", { checkConditionalPushSpreads: true }],
  // Upstream already skips call arguments in TypeScript files, since a
  // required `T | undefined` parameter needs an explicit `undefined` (#851).
  // Matches oxlint, which skips them everywhere.
  "unicorn/no-useless-undefined": ["error", { checkArguments: false }],
  // Also combine guards whose bodies repeat the same statements before the
  // same exit. oxlint has no prefer-combined-guards, so this is ESLint-only.
  "unicorn/prefer-combined-guards": [
    "error",
    { checkMultiStatementBodies: true },
  ],
  "unicorn/prefer-global-this": "off",
  // Its fix changes the address code requests, and can't know whether that
  // server answers on HTTPS. oxlint has no port.
  "unicorn/prefer-https": "off",
  // Also merge branches that differ only in the callee or a computed member,
  // as in (test ? a : b)(value). Both options are off by default upstream,
  // and prefer-ternary takes the same two.
  "unicorn/prefer-minimal-ternary": [
    "error",
    { checkComputedMemberAccess: true, checkVaryingBase: true },
  ],
  // checkWithoutOptionsObject stays at its default, off. It also reports two
  // or more trailing optional parameters on a function with no options
  // object, as in clamp(value, minimum = 0, maximum = 1). That has no fix and
  // reported 25 places in this CLI's source against 7 without it, most of
  // them a second optional parameter that reads fine as it is.
  "unicorn/prefer-options-parameter": "error",
  "unicorn/prefer-string-raw": "off",
  // Enforces Temporal over Date, but Temporal still lacks broad runtime
  // support; unicorn ships it off by default. Premature to enforce.
  "unicorn/prefer-temporal": "off",
  // checkNestedTernaries (v80) stays off: it asks for the nested ternary
  // that no-nested-ternary reports.
  "unicorn/prefer-ternary": [
    "error",
    "always",
    { checkComputedMemberAccess: true, checkVaryingBase: true },
  ],
  "unicorn/prefer-top-level-await": "off",
  "unicorn/text-encoding-identifier-case": ["error", { withDash: true }],
};

const config = Object.assign(baseRules, overrideRules);

// prefer-await runs without type information, but then it matches
// `.then()`, `.catch()` and `.finally()` by name and reports non-promise APIs
// such as Zod's `.catch()` fallback (#854). With a TypeScript program it
// skips receivers that aren't promises, so it runs only there.
export const typeAwareOnlyRules = new Set(["unicorn/prefer-await"]);

// The rules unicorn marks `meta.docs.requiresTypeChecking` register nothing
// without a TypeScript program, so they run only with the type-aware preset.
const needsTypes = (key) => {
  const { docs } = rules[key.slice("unicorn/".length)]?.meta ?? {};

  return docs?.requiresTypeChecking === true || typeAwareOnlyRules.has(key);
};

const pickRules = (typeChecked) =>
  Object.fromEntries(
    Object.entries(config).filter(([key]) => needsTypes(key) === typeChecked)
  );

/** The rules core runs, which work without type information. */
export const syntacticRules = pickRules(false);

/** The rules the type-aware preset adds, which need a TypeScript program. */
export const typeCheckedRules = pickRules(true);

export default config;
