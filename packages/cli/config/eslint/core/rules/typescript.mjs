import typescript from "@typescript-eslint/eslint-plugin";

const { rules } = typescript;

const availableKeys = Object.keys(rules).filter(
  (key) => !rules[key].meta.deprecated
);

const baseRules = Object.fromEntries(
  availableKeys.map((key) => [`@typescript-eslint/${key}`, "error"])
);

// Overrides mirror the oxlint core config (config/oxlint/core/index.mjs),
// which is the benchmark for rule decisions across linters. Notably,
// consistent-type-definitions is left at its default ("interface"),
// matching oxlint and Biome's useConsistentTypeDefinitions.
const overrideRules = {
  // `import()` type annotations are allowed: `typeof import("x")` is the
  // only way to type a lazily or conditionally loaded module without loading
  // it, and the report has no fix.
  "@typescript-eslint/consistent-type-imports": [
    "error",
    { disallowTypeAnnotations: false },
  ],
  "@typescript-eslint/explicit-function-return-type": "off",
  "@typescript-eslint/explicit-member-accessibility": "off",
  "@typescript-eslint/explicit-module-boundary-types": "off",
  "@typescript-eslint/init-declarations": "off",
  // Matches max-params being off in the oxlint config.
  "@typescript-eslint/max-params": "off",
  "@typescript-eslint/naming-convention": [
    "error",
    {
      format: ["camelCase", "PascalCase", "snake_case"],
      selector: "default",
    },
    {
      format: null,
      modifiers: ["requiresQuotes"],
      selector: "objectLiteralProperty",
    },
  ],
  "@typescript-eslint/no-magic-numbers": "off",
  "@typescript-eslint/no-require-imports": "off",
  // The oxlint convention for "unused on purpose": a leading underscore, a
  // rest sibling, a `using` declaration.
  "@typescript-eslint/no-unused-vars": [
    "error",
    {
      argsIgnorePattern: "^_",
      caughtErrorsIgnorePattern: "^_",
      destructuredArrayIgnorePattern: "^_",
      ignoreRestSiblings: true,
      ignoreUsingDeclarations: true,
      varsIgnorePattern: "^_",
    },
  ],
  // `variables: false` skips a reference from inside a function to a variable
  // declared later in an outer scope; functions that call each other have no
  // order that satisfies the default. Matches oxlint.
  "@typescript-eslint/no-use-before-define": ["error", { variables: false }],
  // `unicorn/prefer-at` covers it, in core and without type information. What
  // this one adds is `array[array.length - offset]` and `get()[get().length -
  // 1]`, where `.at()` isn't equivalent: an offset of 0 reads the first item,
  // and `get()` runs once instead of twice.
  "@typescript-eslint/prefer-at": "off",
  // Also reports `if (callback) { callback(); }`, which is `callback?.()`.
  "@typescript-eslint/prefer-optional-chain": [
    "error",
    { checkIfStatements: true },
  ],
  "@typescript-eslint/prefer-readonly-parameter-types": "off",
  // Kept on even though oxlint sets typescript/require-await off. oxlint runs
  // the base require-await rule on TS files instead, and that isn't
  // equivalent: the base rule also reports an async function that returns a
  // promise without awaiting it, which this one allows. The type-aware preset
  // swaps the base rule for this one, so it reports fewer functions than
  // oxlint does.
  "@typescript-eslint/require-await": "error",
  // For a library's public API, and marked experimental upstream. In an
  // application it reports every exported component whose props type is
  // private to the file, and every inline object type in a parameter.
  "@typescript-eslint/require-types-exports": "off",
  "@typescript-eslint/return-await": ["error", "always"],
};

const config = Object.assign(baseRules, overrideRules);

// The rules that need type information, as typescript-eslint lists them in
// the config that turns them off.
const typeCheckedRuleNames = new Set(
  Object.keys(typescript.configs["flat/disable-type-checked"].rules)
);

const pickRules = (typeChecked) =>
  Object.fromEntries(
    Object.entries(config).filter(
      ([key]) => typeCheckedRuleNames.has(key) === typeChecked
    )
  );

/** The rules core runs, which work from the syntax tree alone. */
export const syntacticRules = pickRules(false);

/** The rules the type-aware preset adds, which need a TypeScript program. */
export const typeCheckedRules = pickRules(true);

export default config;
