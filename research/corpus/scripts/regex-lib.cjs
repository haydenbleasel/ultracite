// Shared definitions for the regex scripts (regex-*.cjs): how real code writes regular expressions,
// what adding the `u` or `v` flag would change in each one, what the regex rules report, and what
// their fixes and suggestions do.
//
// The rules, and what Ultracite does with them (read from packages/cli/config by regex-rules.cjs,
// which fails if these settings drift):
//   require-unicode-regexp          Oxlint core and ESLint core "error" (no options: `u` or `v`)
//   prefer-named-capture-group      Oxlint core and ESLint core "error"
//   no-useless-escape, no-misleading-character-class, no-control-regex, no-invalid-regexp,
//   no-empty-character-class, no-regex-spaces, no-useless-backreference, no-div-regex,
//   prefer-regex-literals           Oxlint core and ESLint core "error"
//   unicorn/prefer-regexp-test      Oxlint core and ESLint core; typescript/prefer-regexp-exec is
//                                   type-aware in both (Oxlint core runs it only with typeAware)
//   unicorn/prefer-string-replace-all, unicorn/prefer-string-starts-ends-with, unicorn/escape-case
//                                   Oxlint and ESLint core: fixes that rewrite or remove a regex
//   sonarjs regex rules             ESLint core (the ones that work without types) and the Oxlint
//                                   js-plugins preset
//   react-doctor/js-hoist-regexp    Oxlint js-plugins and the ESLint react preset
//   Biome                           useUnicodeRegex, useNamedCaptureGroup, useTopLevelRegex,
//                                   noUselessEscapeInRegex, useRegexLiterals, useRegexpTest and the
//                                   rest of its regex rules, core "error"
//
// The inventory runs one ESLint `Linter` pass per file with the TypeScript parser and its scope
// analysis: a census rule records every regex literal and every `RegExp(...)` / `new RegExp(...)`
// (pattern static, resolved through constants, partly static or dynamic), its flags, where it sits
// and whether it's reused, and every use of it (`test`, `exec`, `match`, `matchAll`, `replace`,
// `replaceAll`, `split`, `search`) with which capture groups the code reads and how. The real ESLint
// rules run in the same pass, so their reports join to the inventory exactly. Each pattern is
// parsed with @eslint-community/regexpp (ESLint's own parser) for its features.
//
// Read-only with respect to the clones: files are parsed, never run. Linters, fix passes and the
// differential test run on copies under TMP; the differential test runs regexes copied out of the
// files on generated strings, in this repo's own scripts.
"use strict";

// The React codebases from the accessibility post are a separate set. Must be set before
// collect-files.cjs is loaded anywhere in the process.
process.env.CORPUS_REPO_LISTS ??= "repos-accessibility.json";

const {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const { homedir, tmpdir } = require("node:os");
const { dirname, join, resolve } = require("node:path");

const HERE = resolve(__dirname, "..");
const TOPIC = "regex";
// Copies the linters, fix passes and differential tests work on. Ultracite's presets ignore
// `**/out`. The libraries this one reuses write their own configs under their TMP; point them here.
const TMP = process.env.REGEX_TMP ?? join(tmpdir(), "ultracite-research-regex");
process.env.TYPE_IMPORTS_TMP ??= join(TMP, "lib-type-imports");
process.env.NESTED_TERNARIES_TMP ??= join(TMP, "lib-nested-ternaries");
process.env.LENGTH_TMP ??= join(TMP, "lib-length");
process.env.SORT_KEYS_TMP ??= join(TMP, "lib-sort-keys");

const ti = require("./type-imports-lib.cjs");

const { dc, nt } = { dc: ti.dc, nt: ti };
const RESULTS_DIR = join(HERE, "results", TOPIC);
const OUT_DIR = join(HERE, "out", TOPIC);
const CALIBRATION_DIR = join(HERE, "calibration", TOPIC);
const EXAMPLES_DIR = join(HERE, "examples", TOPIC);
const HISTORY_DIR = join(HERE, "repos", "history");
const { CLI, ULTRACITE } = ti;

// ── tools ──────────────────────────────────────────────────────────────
const fromCli = (name) => require(require.resolve(name, { paths: [CLI] }));
const eslintDir = dirname(
  require.resolve("eslint/package.json", { paths: [CLI] })
);
const fromEslint = (name) =>
  require(require.resolve(name, { paths: [eslintDir] }));
const regexpp = fromEslint("@eslint-community/regexpp");
const eslintUtils = fromEslint("@eslint-community/eslint-utils");
const sonarDir = dirname(
  require.resolve("eslint-plugin-sonarjs/package.json", { paths: [CLI] })
);
const fromSonar = (name) =>
  require(require.resolve(name, { paths: [sonarDir] }));
// scslre (the super-linear backtracking analyser sonarjs's slow-regex and super-linear-regex use),
// and regexp-ast-analysis, both dependencies of eslint-plugin-sonarjs in the Bun store.
const scslre = fromSonar("scslre");
const scslreDir = dirname(
  require.resolve("scslre/package.json", { paths: [sonarDir] })
);
const regexpAst = require(
  require.resolve("regexp-ast-analysis", { paths: [scslreDir] })
);
const versionOfDir = (dir) =>
  JSON.parse(readFileSync(join(dir, "package.json"), "utf8")).version;
const packageDirFrom = (name, base) => {
  let dir = dirname(require.resolve(name, { paths: [base] }));
  while (!existsSync(join(dir, "package.json"))) {
    dir = dirname(dir);
  }
  return dir;
};
const reactDoctorModule = fromCli("eslint-plugin-react-doctor");
const reactDoctor = reactDoctorModule.default ?? reactDoctorModule;
const toolVersions = () => ({
  ...ti.toolVersions(),
  "@eslint-community/regexpp": versionOfDir(
    packageDirFrom("@eslint-community/regexpp", eslintDir)
  ),
  "@eslint-community/eslint-utils": versionOfDir(
    packageDirFrom("@eslint-community/eslint-utils", eslintDir)
  ),
  "eslint-plugin-react-doctor": versionOfDir(
    packageDirFrom("eslint-plugin-react-doctor", CLI)
  ),
  "regexp-ast-analysis": versionOfDir(
    packageDirFrom("regexp-ast-analysis", scslreDir)
  ),
  scslre: versionOfDir(scslreDir),
  "node unicode": process.versions.unicode,
  "node icu": process.versions.icu,
  v8: process.versions.v8,
});

// ── the rules ──────────────────────────────────────────────────────────
// Oxlint names of the native regex rules and the fixes that rewrite or remove a regex.
const OXLINT_RULES = [
  "require-unicode-regexp",
  "prefer-named-capture-group",
  "no-useless-escape",
  "no-misleading-character-class",
  "no-control-regex",
  "no-invalid-regexp",
  "no-empty-character-class",
  "no-regex-spaces",
  "no-useless-backreference",
  "no-div-regex",
  "prefer-regex-literals",
  "unicorn/prefer-regexp-test",
  "unicorn/prefer-string-replace-all",
  "unicorn/prefer-string-starts-ends-with",
  "unicorn/escape-case",
  "unicorn/no-hex-escape",
  "oxc/bad-match-all-arg",
  "oxc/bad-replace-all-arg",
];
const OXLINT_TYPED_RULES = [
  "typescript/prefer-regexp-exec",
  "typescript/prefer-string-starts-ends-with",
];
// sonarjs's regex rules (Oxlint js-plugins preset; ESLint core keeps those that work without types,
// the type-aware preset adds existing-groups, unused-named-groups and prefer-regexp-exec).
const SONAR_RULES = [
  "anchor-precedence",
  "concise-regex",
  "duplicates-in-character-class",
  "empty-string-repetition",
  "no-control-regex",
  "no-empty-after-reluctant",
  "no-empty-alternatives",
  "no-empty-character-class",
  "no-empty-group",
  "no-invalid-regexp",
  "no-misleading-character-class",
  "no-regex-spaces",
  "regex-complexity",
  "single-char-in-character-classes",
  "single-character-alternation",
  "slow-regex",
  "stateful-regex",
  "super-linear-regex",
  "unicode-aware-regex",
];
const SONAR_TYPED_RULES = [
  "existing-groups",
  "unused-named-groups",
  "prefer-regexp-exec",
];
const REACT_DOCTOR_RULES = [
  "js-hoist-regexp",
  "no-unescaped-dynamic-string-in-regexp",
];
// ESLint: Ultracite's options (regex-rules.cjs checks them against the resolved preset).
const ESLINT_CORE_RULES = {
  "no-control-regex": "error",
  "no-div-regex": "error",
  "no-empty-character-class": "error",
  "no-invalid-regexp": ["error", {}],
  "no-misleading-character-class": ["error", { allowEscape: false }],
  "no-regex-spaces": "error",
  "no-useless-backreference": "error",
  "no-useless-escape": ["error", { allowRegexCharacters: [] }],
  "prefer-named-capture-group": "error",
  "prefer-regex-literals": ["error", { disallowRedundantWrapping: false }],
  "require-unicode-regexp": ["error", {}],
  "unicorn/escape-case": ["error", "uppercase"],
  "unicorn/prefer-regexp-escape": "error",
  "unicorn/prefer-regexp-exec": "error",
  "unicorn/prefer-regexp-test": "error",
  "unicorn/prefer-short-escape-sequences": "error",
  "unicorn/prefer-string-match-all": "error",
  "unicorn/prefer-string-replace-all": "error",
  "unicorn/prefer-string-starts-ends-with": "error",
  "unicorn/prefer-unicode-code-point-escapes": "error",
  ...Object.fromEntries(SONAR_RULES.map((r) => [`sonarjs/${r}`, "error"])),
  "sonarjs/regex-complexity": ["error", { threshold: 20 }],
  "react-doctor/js-hoist-regexp": "error",
  "react-doctor/no-unescaped-dynamic-string-in-regexp": "error",
};
// Option variants, run in the same pass under an alias plugin so each can carry its own options.
const ESLINT_VARIANTS = {
  "variant/require-unicode-regexp-u": [
    "require-unicode-regexp",
    ["error", { requireFlag: "u" }],
  ],
  "variant/require-unicode-regexp-v": [
    "require-unicode-regexp",
    ["error", { requireFlag: "v" }],
  ],
  "variant/prefer-regex-literals-wrapping": [
    "prefer-regex-literals",
    ["error", { disallowRedundantWrapping: true }],
  ],
};
// Biome: every regex rule the core preset sets, by group (regex-rules.cjs checks the levels).
const BIOME_RULES = {
  complexity: [
    "noAdjacentSpacesInRegex",
    "noDivRegex",
    "noUselessEscapeInRegex",
    "useRegexLiterals",
    "useRegexpTest",
  ],
  correctness: ["noEmptyCharacterClassInRegex"],
  performance: ["useTopLevelRegex"],
  style: ["useNamedCaptureGroup", "useUnicodeRegex"],
  suspicious: [
    "noControlCharactersInRegex",
    "noMisleadingCharacterClass",
    "noUselessRegexBackrefs",
  ],
};
// The same concept in each linter, for joining diagnostics (Oxlint name → ESLint, Biome).
const CONCEPTS = {
  "require-unicode-regexp": {
    biome: "style/useUnicodeRegex",
    eslint: "require-unicode-regexp",
    oxlint: "require-unicode-regexp",
    sonar: "sonarjs/unicode-aware-regex",
  },
  "prefer-named-capture-group": {
    biome: "style/useNamedCaptureGroup",
    eslint: "prefer-named-capture-group",
    oxlint: "prefer-named-capture-group",
  },
  "no-useless-escape": {
    biome: "complexity/noUselessEscapeInRegex",
    eslint: "no-useless-escape",
    oxlint: "no-useless-escape",
  },
  "no-misleading-character-class": {
    biome: "suspicious/noMisleadingCharacterClass",
    eslint: "no-misleading-character-class",
    oxlint: "no-misleading-character-class",
    sonar: "sonarjs/no-misleading-character-class",
  },
  "no-control-regex": {
    biome: "suspicious/noControlCharactersInRegex",
    eslint: "no-control-regex",
    oxlint: "no-control-regex",
    sonar: "sonarjs/no-control-regex",
  },
  "no-invalid-regexp": {
    eslint: "no-invalid-regexp",
    oxlint: "no-invalid-regexp",
    sonar: "sonarjs/no-invalid-regexp",
  },
  "no-empty-character-class": {
    biome: "correctness/noEmptyCharacterClassInRegex",
    eslint: "no-empty-character-class",
    oxlint: "no-empty-character-class",
    sonar: "sonarjs/no-empty-character-class",
  },
  "no-regex-spaces": {
    biome: "complexity/noAdjacentSpacesInRegex",
    eslint: "no-regex-spaces",
    oxlint: "no-regex-spaces",
    sonar: "sonarjs/no-regex-spaces",
  },
  "no-useless-backreference": {
    biome: "suspicious/noUselessRegexBackrefs",
    eslint: "no-useless-backreference",
    oxlint: "no-useless-backreference",
  },
  "no-div-regex": {
    biome: "complexity/noDivRegex",
    eslint: "no-div-regex",
    oxlint: "no-div-regex",
  },
  "prefer-regex-literals": {
    biome: "complexity/useRegexLiterals",
    eslint: "prefer-regex-literals",
    oxlint: "prefer-regex-literals",
  },
  "unicorn/prefer-regexp-test": {
    biome: "complexity/useRegexpTest",
    eslint: "unicorn/prefer-regexp-test",
    oxlint: "unicorn/prefer-regexp-test",
  },
  "top-level-regex": {
    biome: "performance/useTopLevelRegex",
    eslint: "react-doctor/js-hoist-regexp",
    oxlint: "react-doctor/js-hoist-regexp",
  },
};

// ── repos and files ────────────────────────────────────────────────────
const {
  ALL,
  CORE,
  DOGFOOD,
  PINNED,
  REACT,
  SETS,
  checkPinned,
  filesOf,
  getRepo,
  permalink,
  repoMeta,
  setOf,
  shaOf,
} = ti;

// ── small helpers ──────────────────────────────────────────────────────
const FUNCTION_TYPES = new Set([
  "FunctionDeclaration",
  "FunctionExpression",
  "ArrowFunctionExpression",
]);
const LOOP_TYPES = new Set([
  "ForStatement",
  "ForInStatement",
  "ForOfStatement",
  "WhileStatement",
  "DoWhileStatement",
]);
const TS_WRAPPERS = new Set([
  "TSAsExpression",
  "TSSatisfiesExpression",
  "TSNonNullExpression",
  "TSTypeAssertion",
  "TSInstantiationExpression",
]);
const ITERATION_METHODS = new Set([
  "map",
  "forEach",
  "filter",
  "some",
  "every",
  "find",
  "findIndex",
  "findLast",
  "findLastIndex",
  "flatMap",
  "reduce",
  "reduceRight",
  "sort",
  "toSorted",
]);
const STRING_METHODS = new Set([
  "match",
  "matchAll",
  "replace",
  "replaceAll",
  "split",
  "search",
]);
const REGEX_METHODS = new Set(["test", "exec"]);
const GLOBAL_OBJECTS = new Set(["globalThis", "window", "self", "global"]);

const propName = (member) => {
  if (!member || member.type !== "MemberExpression") {
    return null;
  }
  if (!member.computed && member.property.type === "Identifier") {
    return member.property.name;
  }
  if (member.property.type === "Literal") {
    return String(member.property.value);
  }
  if (
    member.computed &&
    member.property.type === "MemberExpression" &&
    member.property.object.type === "Identifier" &&
    member.property.object.name === "Symbol"
  ) {
    return `@@${propName(member.property)}`;
  }
  return null;
};
// Climb out of TypeScript wrappers, `?.` chains and parentheses (which aren't nodes).
const outerOf = (node) => {
  let n = node;
  while (
    n.parent &&
    (TS_WRAPPERS.has(n.parent.type) || n.parent.type === "ChainExpression")
  ) {
    n = n.parent;
  }
  return n;
};
const unwrap = (node) => {
  let n = node;
  while (n && (TS_WRAPPERS.has(n.type) || n.type === "ChainExpression")) {
    n = n.expression;
  }
  return n;
};
const calleeName = (callee) => {
  const c = unwrap(callee);
  if (!c) {
    return null;
  }
  if (c.type === "Identifier") {
    return c.name;
  }
  if (c.type === "MemberExpression") {
    return propName(c);
  }
  return null;
};
const isNullish = (n) =>
  n &&
  ((n.type === "Literal" && n.value === null) ||
    (n.type === "Identifier" && n.name === "undefined"));
const isEmptyFallback = (n) =>
  n &&
  ((n.type === "ArrayExpression" && n.elements.length === 0) ||
    (n.type === "ObjectExpression" && n.properties.length === 0) ||
    isNullish(n) ||
    (n.type === "Literal" && n.value === false) ||
    (n.type === "Literal" && n.value === ""));
// Is the expression `n` (whose parent is `p`) used only for its truthiness?
const inBooleanContext = (n) => {
  const p = n.parent;
  if (!p) {
    return false;
  }
  switch (p.type) {
    case "IfStatement":
    case "WhileStatement":
    case "DoWhileStatement":
    case "ForStatement":
    case "ConditionalExpression":
      return p.test === n;
    case "UnaryExpression":
      return p.operator === "!";
    case "LogicalExpression":
      if (p.left === n && p.operator !== "??") {
        return inBooleanContext(p) || p.operator === "&&";
      }
      return p.right === n && inBooleanContext(p);
    case "BinaryExpression":
      return (
        ["===", "!==", "==", "!="].includes(p.operator) &&
        (isNullish(p.left === n ? p.right : p.left) ||
          (p.right.type === "Literal" && typeof p.right.value === "boolean"))
      );
    case "CallExpression":
      return (
        p.callee.type === "Identifier" &&
        p.callee.name === "Boolean" &&
        p.arguments[0] === n
      );
    default:
      return false;
  }
};

// ── pattern features (regexpp) ─────────────────────────────────────────
const PARSER = new regexpp.RegExpParser({ ecmaVersion: 2025 });
const VALIDATOR = new regexpp.RegExpValidator({ ecmaVersion: 2025 });
const parseOptions = (flags) => ({
  unicode: flags.includes("u"),
  unicodeSets: flags.includes("v"),
});
// Parse a pattern under its own flags. Returns { ast } or { error }.
const parse = (pattern, flags) => {
  try {
    return {
      ast: PARSER.parsePattern(pattern, 0, pattern.length, parseOptions(flags)),
    };
  } catch (error) {
    return { error: String(error.message) };
  }
};
const validate = (pattern, flags) => {
  try {
    VALIDATOR.validatePattern(pattern, 0, pattern.length, parseOptions(flags));
    return null;
  } catch (error) {
    return String(error.message);
  }
};
// V8's own verdict (the engine Node uses to load a module).
const nodeCompile = (pattern, flags) => {
  try {
    return { re: new RegExp(pattern, flags) };
  } catch (error) {
    return { error: String(error.message) };
  }
};
const isSurrogate = (c) => c >= 0xd8_00 && c <= 0xdf_ff;
const isHigh = (c) => c >= 0xd8_00 && c <= 0xdb_ff;

// Cased code points whose case-insensitive equivalents differ between `i` and `iu` (computed once
// by brute force against V8, cached in out/regex/fold-affected.json).
let foldAffected = null;
const foldAffectedSet = () => {
  if (foldAffected) {
    return foldAffected;
  }
  const cache = join(OUT_DIR, "fold-affected.json");
  if (existsSync(cache)) {
    const j = JSON.parse(readFileSync(cache, "utf8"));
    if (j.v8 === process.versions.v8) {
      foldAffected = new Set(j.codePoints);
      return foldAffected;
    }
  }
  const cased = [];
  for (let cp = 0; cp <= 0x10_ff_ff; cp++) {
    if (isSurrogate(cp)) {
      continue;
    }
    const s = String.fromCodePoint(cp);
    if (
      s.toLowerCase() !== s ||
      s.toUpperCase() !== s ||
      /\p{Changes_When_Casefolded}/u.test(s) ||
      /\p{Changes_When_Casemapped}/u.test(s)
    ) {
      cased.push(cp);
    }
  }
  const universe = cased;
  const strs = universe.map((cp) => String.fromCodePoint(cp));
  // every character escaped by code unit (non-u) or code point (u), so no escape is invalid
  const escNonU = (s) =>
    s
      .split("")
      .map((c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`)
      .join("");
  const escU = (cp) => `\\u{${cp.toString(16)}}`;
  const affected = [];
  for (let i = 0; i < universe.length; i++) {
    const a = new RegExp(`^(?:${escNonU(strs[i])})$`, "i");
    const b = new RegExp(`^(?:${escU(universe[i])})$`, "iu");
    for (let j = 0; j < universe.length; j++) {
      if (a.test(strs[j]) !== b.test(strs[j])) {
        affected.push(universe[i]);
        break;
      }
    }
  }
  foldAffected = new Set(affected);
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(
    cache,
    JSON.stringify({ codePoints: affected, v8: process.versions.v8 })
  );
  return foldAffected;
};

// Every feature of a parsed pattern that matters here.
const featuresOf = (pattern, flags) => {
  const parsed = parse(pattern, flags);
  if (parsed.error) {
    return { parseError: parsed.error };
  }
  const { ast } = parsed;
  const f = {
    alternations: 0,
    assertions: { "^": 0, $: 0, "\\b": 0, "\\B": 0 },
    astralLiteral: 0,
    backreferences: 0,
    braceEscape: /(?:^|[^\\])(?:\\\\)*\\u\{/.test(pattern),
    capturing: 0,
    characterClasses: 0,
    classRanges: 0,
    classWithSurrogates: 0,
    dot: 0,
    escapes: {},
    groupNames: [],
    identityEscapes: [],
    lookahead: 0,
    lookbehind: 0,
    loneSurrogateEscape: 0,
    maxQuantifier: 0,
    named: 0,
    namedBackreferences: 0,
    negatedClasses: 0,
    nonAscii: /[^\x00-\x7f]/.test(pattern),
    nonCapturing: 0,
    propertyEscapes: 0,
    quantifiers: 0,
    surrogatePairEscape: 0,
    unboundedQuantifiers: 0,
  };
  const groups = [];
  const charSeq = [];
  regexpp.visitRegExpAST(ast, {
    onAssertionEnter(n) {
      if (n.kind === "start") {
        f.assertions["^"]++;
      } else if (n.kind === "end") {
        f.assertions.$++;
      } else if (n.kind === "word") {
        f.assertions[n.negate ? "\\B" : "\\b"]++;
      } else if (n.kind === "lookahead") {
        f.lookahead++;
      } else if (n.kind === "lookbehind") {
        f.lookbehind++;
      }
    },
    onBackreferenceEnter(n) {
      f.backreferences++;
      if (typeof n.ref === "string") {
        f.namedBackreferences++;
      }
    },
    onCapturingGroupEnter(n) {
      f.capturing++;
      if (n.name) {
        f.named++;
        f.groupNames.push(n.name);
      }
      groups.push({
        end: n.end,
        index: groups.length + 1,
        name: n.name ?? null,
        raw: n.raw.length > 80 ? `${n.raw.slice(0, 77)}...` : n.raw,
        start: n.start,
      });
    },
    onCharacterClassEnter(n) {
      f.characterClasses++;
      if (n.negate) {
        f.negatedClasses++;
      }
      const units = [];
      regexpp.visitRegExpAST(
        { ...n, parent: null },
        {
          onCharacterEnter(c) {
            units.push(c.value);
          },
        }
      );
      if (units.some((u) => isSurrogate(u) || u > 0xff_ff)) {
        f.classWithSurrogates++;
      }
    },
    onCharacterClassRangeEnter() {
      f.classRanges++;
    },
    onCharacterEnter(n) {
      if (n.raw.startsWith("\\")) {
        const key = n.raw.length <= 2 ? n.raw : n.raw.slice(0, 2);
        f.escapes[key] = (f.escapes[key] ?? 0) + 1;
        // an escape of a character that isn't syntax: valid only outside `u`/`v`
        if (
          n.raw.length === 2 &&
          !/^\\[\\^$.*+?()[\]{}|/fnrtv0bBdDsSwW]$/.test(n.raw) &&
          !/^\\[1-9]$/.test(n.raw)
        ) {
          f.identityEscapes.push(n.raw);
        }
        if (/^\\u[dD][89a-fA-F]/.test(n.raw)) {
          f.loneSurrogateEscape++;
        }
      }
      if (n.value > 0xff_ff) {
        f.astralLiteral++;
      }
      charSeq.push(n);
    },
    onCharacterSetEnter(n) {
      if (n.kind === "any") {
        f.dot++;
      } else if (n.kind === "property") {
        f.propertyEscapes++;
      } else {
        const key = `\\${n.negate ? n.kind[0].toUpperCase() : n.kind[0]}`;
        f.escapes[key] = (f.escapes[key] ?? 0) + 1;
      }
    },
    onDisjunctionEnter() {},
    onGroupEnter() {
      f.nonCapturing++;
    },
    onPatternEnter(n) {
      f.alternations = n.alternatives.length - 1;
    },
    onQuantifierEnter(n) {
      f.quantifiers++;
      if (n.max === Number.POSITIVE_INFINITY) {
        f.unboundedQuantifiers++;
      } else {
        f.maxQuantifier = Math.max(f.maxQuantifier, n.max);
      }
    },
  });
  // surrogate pairs written as two escapes (`😀`) outside a class, in non-u mode
  for (let i = 0; i + 1 < charSeq.length; i++) {
    const a = charSeq[i];
    const b = charSeq[i + 1];
    if (
      isHigh(a.value) &&
      b.value >= 0xdc_00 &&
      b.value <= 0xdf_ff &&
      a.end === b.start &&
      a.raw.startsWith("\\u") &&
      b.raw.startsWith("\\u")
    ) {
      f.surrogatePairEscape++;
      if (f.loneSurrogateEscape >= 2) {
        f.loneSurrogateEscape -= 2;
      }
    }
  }
  // astral characters written literally are two Character nodes (surrogates) in non-u mode
  if (!flags.includes("u") && !flags.includes("v")) {
    f.astralLiteral = (pattern.match(/[\u{10000}-\u{10FFFF}]/gu) ?? []).length;
  }
  f.groups = groups;
  return f;
};

// Features whose meaning changes when `u` is added (static check, on the non-u parse).
const uChangeFeatures = (pattern, flags) => {
  const parsed = parse(pattern, flags);
  if (parsed.error) {
    return null;
  }
  const out = new Set();
  const icase = flags.includes("i");
  const affected = icase ? foldAffectedSet() : null;
  const hitsRange = (min, max) => {
    for (const cp of affected) {
      if (cp >= min && cp <= max) {
        return true;
      }
    }
    return false;
  };
  if (/(?:^|[^\\])(?:\\\\)*\\u\{/.test(pattern)) {
    out.add("\\u{…} without u");
  }
  if (/[\u{10000}-\u{10FFFF}]/u.test(pattern)) {
    out.add("astral character in the pattern");
  }
  // an empty match: a global scan, split and replace step past it by one code unit without `u` and
  // by one code point with it, so they can split a surrogate pair
  try {
    if (regexpAst.isPotentiallyZeroLength(parsed.ast.alternatives, {})) {
      out.add("can match the empty string");
    }
  } catch {
    /* the analysis doesn't cover every pattern */
  }
  regexpp.visitRegExpAST(parsed.ast, {
    onAssertionEnter(n) {
      if (n.kind === "word" && icase) {
        out.add("\\b or \\B under i");
      }
    },
    onCharacterClassEnter(n) {
      if (n.negate) {
        out.add("negated class");
      }
      const units = n.elements
        .filter((e) => e.type === "Character")
        .map((e) => e.value);
      if (units.some((u) => isSurrogate(u))) {
        out.add("surrogates in a class");
      }
    },
    onCharacterClassRangeEnter(n) {
      if (isSurrogate(n.min.value) || isSurrogate(n.max.value)) {
        out.add("surrogates in a class");
      }
      if (icase && hitsRange(n.min.value, n.max.value)) {
        out.add("case folding under i");
      }
    },
    onCharacterEnter(n) {
      if (
        n.parent.type !== "CharacterClassRange" &&
        isSurrogate(n.value) &&
        n.raw.startsWith("\\u")
      ) {
        out.add("surrogate escape");
      }
      if (
        icase &&
        n.parent.type !== "CharacterClassRange" &&
        affected.has(n.value)
      ) {
        out.add("case folding under i");
      }
    },
    onCharacterSetEnter(n) {
      if (n.kind === "any") {
        out.add("dot");
      } else if (n.negate && n.kind !== "property") {
        out.add(`\\${n.kind[0].toUpperCase()}`);
      } else if (n.kind === "word" && icase) {
        out.add("\\w under i");
      }
    },
  });
  return [...out].sort();
};

// ── pattern resolution ─────────────────────────────────────────────────
const staticValue = (node, scope) => {
  try {
    return eslintUtils.getStaticValue(node, scope);
  } catch {
    return null;
  }
};
// For `RegExp(...)` arguments: static (a literal), const (resolved through constants or
// concatenation), regex (a regex literal or another regex's value), partial (some parts static),
// dynamic, or none (no argument).
const resolvePattern = (arg, scope, sc) => {
  if (!arg) {
    return { pattern: "(?:)", status: "none" };
  }
  if (arg.type === "SpreadElement") {
    return { pattern: null, status: "dynamic", source: "spread" };
  }
  const a = unwrap(arg);
  const v = staticValue(a, scope);
  if (v && typeof v.value === "string") {
    const direct =
      a.type === "Literal" ||
      (a.type === "TemplateLiteral" && a.expressions.length === 0);
    return { pattern: v.value, status: direct ? "static" : "const" };
  }
  if (v && v.value instanceof RegExp) {
    return {
      inheritedFlags: v.value.flags,
      pattern: v.value.source,
      status: "regex",
    };
  }
  // `re.source` of a regex we can resolve
  if (a.type === "MemberExpression" && propName(a) === "source") {
    const o = staticValue(a.object, scope);
    if (o && o.value instanceof RegExp) {
      return { pattern: o.value.source, status: "regex" };
    }
  }
  // partly static: a template or a + chain with some static parts
  const parts = [];
  const flatten = (n) => {
    const u = unwrap(n);
    if (u.type === "BinaryExpression" && u.operator === "+") {
      flatten(u.left);
      flatten(u.right);
      return;
    }
    if (u.type === "TemplateLiteral") {
      u.quasis.forEach((q, i) => {
        if (q.value.cooked) {
          parts.push({ text: q.value.cooked });
        }
        if (i < u.expressions.length) {
          flatten(u.expressions[i]);
        }
      });
      return;
    }
    const sv = staticValue(u, scope);
    if (sv && ["string", "number"].includes(typeof sv.value)) {
      parts.push({ text: String(sv.value) });
      return;
    }
    if (sv && sv.value instanceof RegExp) {
      parts.push({ text: sv.value.source });
      return;
    }
    if (u.type === "MemberExpression" && propName(u) === "source") {
      const o = staticValue(u.object, scope);
      if (o && o.value instanceof RegExp) {
        parts.push({ text: o.value.source });
        return;
      }
    }
    parts.push({
      dynamic: sc.getText(u).slice(0, 80),
      escaped: /escape|quote/i.test(calleeName(u.callee ?? null) ?? ""),
    });
  };
  if (
    a.type === "TemplateLiteral" ||
    (a.type === "BinaryExpression" && a.operator === "+")
  ) {
    flatten(a);
    if (parts.some((p) => p.text !== undefined)) {
      return {
        parts,
        pattern: null,
        // each dynamic part replaced by a plain letter, for the syntax check only
        placeholder: parts.map((p) => p.text ?? "x").join(""),
        status: "partial",
      };
    }
  }
  let source = a.type;
  if (a.type === "CallExpression") {
    source = /escape|quote/i.test(calleeName(a.callee) ?? "")
      ? "escape call"
      : "call";
  } else if (a.type === "Identifier") {
    const variable = eslintUtils.findVariable(scope, a);
    const def = variable?.defs?.[0];
    source = def?.type === "Parameter" ? "parameter" : "identifier";
  } else if (a.type === "MemberExpression") {
    source = "member";
  }
  return { pattern: null, source, status: "dynamic" };
};
const resolveFlags = (arg, scope, inherited) => {
  if (!arg) {
    return { flags: inherited ?? "", status: inherited ? "inherited" : "none" };
  }
  const v = staticValue(unwrap(arg), scope);
  if (v && typeof v.value === "string") {
    return { flags: v.value, status: "static" };
  }
  return { flags: null, status: "dynamic" };
};

// ── the census rule ────────────────────────────────────────────────────
const isRegExpCallee = (callee, scope) => {
  const c = unwrap(callee);
  if (c.type === "Identifier" && c.name === "RegExp") {
    const variable = eslintUtils.findVariable(scope, c);
    return !variable || variable.defs.length === 0;
  }
  return (
    c.type === "MemberExpression" &&
    propName(c) === "RegExp" &&
    c.object.type === "Identifier" &&
    GLOBAL_OBJECTS.has(c.object.name)
  );
};
const fnNameOf = (fn) => {
  if (fn.id?.name) {
    return fn.id.name;
  }
  const p = fn.parent;
  if (p?.type === "VariableDeclarator" && p.id.type === "Identifier") {
    return p.id.name;
  }
  if (
    (p?.type === "MethodDefinition" ||
      p?.type === "Property" ||
      p?.type === "PropertyDefinition") &&
    p.key
  ) {
    return p.key.name ?? (typeof p.key.value === "string" ? p.key.value : null);
  }
  if (
    p?.type === "AssignmentExpression" &&
    p.left.type === "MemberExpression"
  ) {
    return propName(p.left);
  }
  if (p?.type === "AssignmentExpression" && p.left.type === "Identifier") {
    return p.left.name;
  }
  return null;
};
const locationOf = (node) => {
  let inLoop = false;
  let loopKind = null;
  let fn = null;
  let iterationCallback = null;
  let classField = null;
  const names = [];
  let depth = 0;
  for (let child = node, p = node.parent; p; child = p, p = p.parent) {
    if (LOOP_TYPES.has(p.type) && !fn) {
      // the loop body, test or update re-runs; a for-of's right side runs once
      const once =
        (p.type === "ForOfStatement" || p.type === "ForInStatement") &&
        p.right === child;
      const init = p.type === "ForStatement" && p.init === child;
      if (!once && !init) {
        inLoop = true;
        loopKind = loopKind ?? p.type;
      }
    }
    if (FUNCTION_TYPES.has(p.type)) {
      depth++;
      if (!fn) {
        fn = p;
        const call = p.parent;
        if (
          call?.type === "CallExpression" &&
          call.arguments.includes(p) &&
          ITERATION_METHODS.has(calleeName(call.callee))
        ) {
          iterationCallback = calleeName(call.callee);
        }
      }
      const name = fnNameOf(p);
      if (name) {
        names.push(name);
      }
    }
    if (p.type === "PropertyDefinition" && p.value === child && !fn) {
      classField = p.static ? "static" : "instance";
    }
    if (p.type === "StaticBlock" && !fn) {
      classField = "static block";
    }
  }
  let scope = "module";
  if (fn) {
    scope = "function";
  } else if (classField === "instance") {
    scope = "class field";
  } else if (classField) {
    scope = "class static";
  }
  return {
    fnDepth: depth,
    fnNames: names.slice(0, 4),
    inLoop,
    iterationCallback,
    loopKind,
    scope,
  };
};
const enclosingFunction = (node) => {
  for (let p = node.parent; p; p = p.parent) {
    if (FUNCTION_TYPES.has(p.type)) {
      return p;
    }
  }
  return null;
};

// What the code reads from a match result `expr` (an exec/match/matchAll call, or an identifier
// holding its result): group indices, group names, the groups object, `index`, truthiness only,
// or something this analysis can't follow (`unknown`).
const newReads = () => ({
  boolean: false,
  destructured: false,
  groupsObject: false,
  index: false,
  indices: new Set(),
  names: new Set(),
  unknown: [],
  whole: false,
});
const mergeReads = (a, b) => {
  a.boolean ||= b.boolean;
  a.destructured ||= b.destructured;
  a.groupsObject ||= b.groupsObject;
  a.index ||= b.index;
  a.whole ||= b.whole;
  for (const i of b.indices) {
    a.indices.add(i);
  }
  for (const n of b.names) {
    a.names.add(n);
  }
  a.unknown.push(...b.unknown);
  return a;
};
const readsFromPattern = (pattern, sc, depth, r) => {
  if (pattern.type === "Identifier") {
    const variable = sc.scopeManager
      .getDeclaredVariables(pattern.parent)
      .find((v) => v.name === pattern.name);
    if (variable) {
      for (const ref of variable.references) {
        if (ref.isRead()) {
          mergeReads(r, readsOf(ref.identifier, sc, depth + 1));
        }
      }
    } else {
      r.unknown.push("binding");
    }
    return;
  }
  if (pattern.type === "ArrayPattern") {
    r.destructured = true;
    pattern.elements.forEach((e, i) => {
      if (!e) {
        return;
      }
      if (e.type === "RestElement") {
        r.unknown.push("rest element");
        return;
      }
      if (i === 0) {
        r.whole = true;
      } else {
        r.indices.add(i);
      }
    });
    return;
  }
  if (pattern.type === "ObjectPattern") {
    r.destructured = true;
    for (const prop of pattern.properties) {
      if (prop.type === "RestElement") {
        r.unknown.push("rest element");
        continue;
      }
      const key = prop.key?.name ?? String(prop.key?.value);
      if (key === "groups") {
        r.groupsObject = true;
        const v =
          prop.value.type === "AssignmentPattern"
            ? prop.value.left
            : prop.value;
        if (v.type === "ObjectPattern") {
          for (const q of v.properties) {
            r.names.add(q.key?.name ?? String(q.key?.value));
          }
        } else {
          r.unknown.push("groups object");
        }
      } else if (/^\d+$/.test(key)) {
        if (key === "0") {
          r.whole = true;
        } else {
          r.indices.add(Number(key));
        }
      } else if (key === "index") {
        r.index = true;
      }
    }
    return;
  }
  if (pattern.type === "AssignmentPattern") {
    readsFromPattern(pattern.left, sc, depth, r);
    return;
  }
  r.unknown.push(pattern.type);
};
// a variable's read references, for an identifier that's being assigned
const variableOf = (id, sc) => {
  const scope = sc.getScope(id);
  return eslintUtils.findVariable(scope, id);
};
const readsOf = (expr, sc, depth = 0) => {
  const r = newReads();
  if (depth > 4) {
    r.unknown.push("depth");
    return r;
  }
  let n = expr;
  let p = n.parent;
  while (
    p &&
    (TS_WRAPPERS.has(p.type) ||
      p.type === "ChainExpression" ||
      p.type === "AwaitExpression" ||
      (p.type === "LogicalExpression" &&
        p.left === n &&
        ["??", "||"].includes(p.operator) &&
        isEmptyFallback(p.right)))
  ) {
    n = p;
    p = p.parent;
  }
  if (!p) {
    r.unknown.push("none");
    return r;
  }
  if (inBooleanContext(n)) {
    r.boolean = true;
    return r;
  }
  if (p.type === "MemberExpression" && p.object === n) {
    const prop = propName(p);
    if (
      p.computed &&
      p.property.type === "Literal" &&
      typeof p.property.value === "number"
    ) {
      if (p.property.value === 0) {
        r.whole = true;
      } else {
        r.indices.add(p.property.value);
      }
      return r;
    }
    if (prop === "groups") {
      r.groupsObject = true;
      const g = outerOf(p);
      const gp = g.parent;
      if (gp?.type === "MemberExpression" && gp.object === g && propName(gp)) {
        r.names.add(propName(gp));
      } else if (gp?.type === "VariableDeclarator" && gp.init === g) {
        if (gp.id.type === "ObjectPattern") {
          for (const q of gp.id.properties) {
            if (q.type === "RestElement") {
              r.unknown.push("groups rest");
            } else {
              r.names.add(q.key?.name ?? String(q.key?.value));
            }
          }
        } else if (gp.id.type === "Identifier") {
          const variable = sc.scopeManager
            .getDeclaredVariables(gp)
            .find((v) => v.name === gp.id.name);
          for (const ref of variable?.references ?? []) {
            const rp = outerOf(ref.identifier).parent;
            if (rp?.type === "MemberExpression" && propName(rp)) {
              r.names.add(propName(rp));
            } else if (ref.isRead()) {
              r.unknown.push("groups object");
            }
          }
        }
      } else if (!inBooleanContext(g)) {
        r.unknown.push("groups object");
      }
      return r;
    }
    if (prop === "index") {
      r.index = true;
      return r;
    }
    if (prop === "input" || prop === "length") {
      return r;
    }
    if (prop && p.parent?.type === "CallExpression" && p.parent.callee === p) {
      // m.slice(1), m.map(...), matches.forEach((m) => ...)
      const call = p.parent;
      const cb = call.arguments[0];
      if (
        [
          "map",
          "forEach",
          "filter",
          "find",
          "some",
          "every",
          "flatMap",
        ].includes(prop) &&
        cb &&
        FUNCTION_TYPES.has(cb.type) &&
        cb.params[0]
      ) {
        readsFromPattern(cb.params[0], sc, depth, r);
        return r;
      }
      r.unknown.push(`.${prop}()`);
      return r;
    }
    r.unknown.push(`.${prop}`);
    return r;
  }
  if (p.type === "VariableDeclarator" && p.init === n) {
    readsFromPattern(p.id, sc, depth, r);
    return r;
  }
  if (p.type === "AssignmentExpression" && p.right === n) {
    if (p.left.type === "Identifier") {
      const variable = variableOf(p.left, sc);
      for (const ref of variable?.references ?? []) {
        if (ref.isRead() && ref.identifier !== p.left) {
          mergeReads(r, readsOf(ref.identifier, sc, depth + 1));
        }
      }
      // `while ((m = re.exec(s)) !== null)`: the assignment's own value is a test
      if (!inBooleanContext(p)) {
        /* the value is also used elsewhere */
      }
      return r;
    }
    readsFromPattern(p.left, sc, depth, r);
    return r;
  }
  if (p.type === "ForOfStatement" && p.right === n) {
    const left =
      p.left.type === "VariableDeclaration"
        ? p.left.declarations[0].id
        : p.left;
    readsFromPattern(left, sc, depth, r);
    return r;
  }
  if (p.type === "SpreadElement" && p.parent?.type === "ArrayExpression") {
    // [...s.matchAll(re)] then .map(...)
    return mergeReads(r, readsOf(p.parent, sc, depth + 1));
  }
  if (
    p.type === "CallExpression" &&
    p.arguments[0] === n &&
    p.callee.type === "MemberExpression" &&
    p.callee.object.type === "Identifier" &&
    p.callee.object.name === "Array" &&
    propName(p.callee) === "from"
  ) {
    const cb = p.arguments[1];
    if (cb && FUNCTION_TYPES.has(cb.type) && cb.params[0]) {
      readsFromPattern(cb.params[0], sc, depth, r);
      return r;
    }
    return mergeReads(r, readsOf(p, sc, depth + 1));
  }
  if (p.type === "ExpressionStatement") {
    return r;
  }
  r.unknown.push(p.type);
  return r;
};

// `$` tokens in a replacement string.
const replacementTokens = (s) => {
  const out = [];
  const re = /\$(?:(\$)|(&)|(`)|(')|(\d\d?)|<([^>]*)>)/g;
  for (let m = re.exec(s); m; m = re.exec(s)) {
    if (m[1]) {
      out.push({ kind: "$$" });
    } else if (m[2]) {
      out.push({ kind: "$&" });
    } else if (m[3] || m[4]) {
      out.push({ kind: m[0] });
    } else if (m[5]) {
      out.push({ kind: "index", raw: m[5] });
    } else {
      out.push({ kind: "name", name: m[6] });
    }
  }
  return out;
};
// What a replace/replaceAll callback reads: positional parameters and whether it uses a rest
// parameter or `arguments` (then the trailing offset/string/groups arguments matter).
const callbackShape = (fn, sc) => {
  const params = fn.params.map((p, i) => {
    if (p.type === "RestElement") {
      return { index: i, rest: true, used: true };
    }
    const target = p.type === "AssignmentPattern" ? p.left : p;
    if (target.type !== "Identifier") {
      return { index: i, used: true };
    }
    const variable = sc.scopeManager
      .getDeclaredVariables(fn)
      .find((v) => v.name === target.name);
    return {
      index: i,
      name: target.name,
      used: Boolean(variable?.references.some((r) => r.isRead())),
    };
  });
  let usesArguments = false;
  if (fn.type !== "ArrowFunctionExpression") {
    const scope = sc.scopeManager.acquire(fn);
    const args = scope?.variables.find((v) => v.name === "arguments");
    usesArguments = Boolean(args?.references.length);
  }
  return { params, usesArguments };
};
const functionValue = (node, sc) => {
  const n = unwrap(node);
  if (FUNCTION_TYPES.has(n.type)) {
    return n;
  }
  if (n.type === "Identifier") {
    const variable = eslintUtils.findVariable(sc.getScope(n), n);
    const def = variable?.defs?.[0];
    if (def?.type === "FunctionName") {
      return def.node;
    }
    if (
      def?.type === "Variable" &&
      def.node.init &&
      FUNCTION_TYPES.has(unwrap(def.node.init).type)
    ) {
      return unwrap(def.node.init);
    }
  }
  return null;
};

// One use of a regex value at `site` (the regex node itself or a reference to its binding).
const literalString = (node) => {
  const n = node && unwrap(node);
  if (n?.type === "Literal" && typeof n.value === "string") {
    return n.value;
  }
  if (n?.type === "TemplateLiteral" && n.expressions.length === 0) {
    return n.quasis[0].value.cooked ?? null;
  }
  return null;
};
const classifyUse = (site, sc) => {
  const n = outerOf(site);
  const p = n.parent;
  const use = {
    fnNames: locationOf(site).fnNames,
    line: site.loc.start.line,
    range: null,
  };
  if (!p) {
    return { ...use, kind: "other" };
  }
  if (p.type === "MemberExpression" && p.object === n) {
    const prop = propName(p);
    const call = outerOf(p).parent;
    if (call?.type === "CallExpression" && unwrap(call.callee) === p) {
      use.range = call.range;
      use.kind = prop;
      use.subject = literalString(call.arguments[0]);
      use.subjectText = call.arguments[0]
        ? sc.getText(call.arguments[0]).slice(0, 60)
        : null;
      if (prop === "exec") {
        use.reads = readsOf(call, sc);
      }
      if (prop === "test") {
        use.reads = newReads();
      }
      use.inBoolean = inBooleanContext(outerOf(call));
      return use;
    }
    if (
      prop === "lastIndex" &&
      p.parent?.type === "AssignmentExpression" &&
      p.parent.left === p
    ) {
      return { ...use, kind: "lastIndex write" };
    }
    return { ...use, kind: `.${prop ?? "?"}` };
  }
  if (p.type === "CallExpression" && p.arguments[0] === n) {
    const callee = unwrap(p.callee);
    const m = callee.type === "MemberExpression" ? propName(callee) : null;
    if (m && STRING_METHODS.has(m)) {
      use.range = p.range;
      use.kind = m;
      use.inBoolean = inBooleanContext(outerOf(p));
      use.subject = literalString(callee.object);
      use.subjectText = sc.getText(callee.object).slice(0, 60);
      if (m === "match" || m === "matchAll") {
        use.reads = readsOf(p, sc);
      }
      if (m === "replace" || m === "replaceAll") {
        const repl = p.arguments[1];
        if (!repl) {
          use.replacement = { kind: "none" };
        } else {
          const v = staticValue(unwrap(repl), sc.getScope(repl));
          if (v && typeof v.value === "string") {
            use.replacement = {
              kind: "string",
              text:
                v.value.length > 120 ? `${v.value.slice(0, 117)}...` : v.value,
              tokens: replacementTokens(v.value),
            };
          } else {
            const fn = functionValue(repl, sc);
            use.replacement = fn
              ? { kind: "callback", ...callbackShape(fn, sc) }
              : { kind: "dynamic" };
          }
        }
      }
      return use;
    }
    return {
      ...use,
      callee: calleeName(p.callee),
      kind: "argument",
      range: p.range,
    };
  }
  if (
    (p.type === "CallExpression" || p.type === "NewExpression") &&
    p.arguments.includes(n)
  ) {
    return { ...use, callee: calleeName(p.callee), kind: "argument" };
  }
  if (
    p.type === "ReturnStatement" ||
    (p.type === "ArrowFunctionExpression" && p.body === n)
  ) {
    return { ...use, kind: "returned" };
  }
  if (p.type === "ExportSpecifier" || p.type === "ExportDefaultDeclaration") {
    return { ...use, kind: "exported" };
  }
  return { ...use, kind: p.type };
};

// Where a regex value lives: inline, a variable, a class field, an object property.
const bindingOf = (node, sc) => {
  const n = outerOf(node);
  const p = n.parent;
  if (
    p?.type === "VariableDeclarator" &&
    p.init === n &&
    p.id.type === "Identifier"
  ) {
    const decl = p.parent;
    const variable = sc.scopeManager
      .getDeclaredVariables(p)
      .find((v) => v.name === p.id.name);
    const reads = (variable?.references ?? []).filter(
      (r) => r.isRead() && r.identifier !== p.id
    );
    const writes = (variable?.references ?? []).filter(
      (r) => r.isWrite() && r.identifier !== p.id
    );
    const exported =
      decl?.parent?.type === "ExportNamedDeclaration" ||
      Boolean(
        variable?.references.some(
          (r) => outerOf(r.identifier).parent?.type === "ExportSpecifier"
        )
      );
    return {
      exported,
      kind: decl?.kind ?? "var",
      name: p.id.name,
      reassigned: writes.length > 0,
      sites: reads.map((r) => r.identifier),
    };
  }
  if (p?.type === "PropertyDefinition" && p.value === n) {
    const name = p.key?.name ?? String(p.key?.value);
    const cls = p.parent;
    const sites = [];
    const visit = (x) => {
      if (!x || typeof x.type !== "string") {
        return;
      }
      if (
        x.type === "MemberExpression" &&
        propName(x) === name &&
        (x.object.type === "ThisExpression" ||
          (p.static &&
            x.object.type === "Identifier" &&
            x.object.name === cls.parent?.id?.name))
      ) {
        sites.push(x);
      }
      for (const k of Object.keys(x)) {
        if (k === "parent") {
          continue;
        }
        const v = x[k];
        if (Array.isArray(v)) {
          v.forEach(visit);
        } else if (v && typeof v.type === "string") {
          visit(v);
        }
      }
    };
    visit(cls);
    return { kind: p.static ? "static field" : "field", name, sites };
  }
  if (p?.type === "AssignmentExpression" && p.right === n) {
    if (p.left.type === "Identifier") {
      const variable = variableOf(p.left, sc);
      return {
        kind: "assigned",
        name: p.left.name,
        sites: (variable?.references ?? [])
          .filter((r) => r.isRead())
          .map((r) => r.identifier),
      };
    }
    return { kind: "member assigned", name: propName(p.left), sites: [] };
  }
  if (p?.type === "Property" && p.value === n) {
    return {
      kind: "object property",
      name: p.key?.name ?? String(p.key?.value),
      sites: [],
    };
  }
  if (p?.type === "ArrayExpression") {
    return { kind: "array element", sites: [] };
  }
  return { kind: "inline", sites: [node] };
};

const lineCol = (node) => ({
  column: node.loc.start.column,
  endColumn: node.loc.end.column,
  endLine: node.loc.end.line,
  line: node.loc.start.line,
});
const serialiseReads = (r) =>
  r
    ? {
        boolean: r.boolean,
        destructured: r.destructured,
        groupsObject: r.groupsObject,
        index: r.index,
        indices: [...r.indices].sort((a, b) => a - b),
        names: [...r.names].sort(),
        unknown: [...new Set(r.unknown)].slice(0, 6),
        whole: r.whole,
      }
    : null;

const makeCensusRule = (sink) => ({
  create(context) {
    const sc = context.sourceCode;
    const regexes = [];
    const calls = new Map();
    const record = (node, kind) => {
      const scope = sc.getScope(node);
      let pattern;
      let flags;
      let patternInfo = {};
      let flagsInfo = {};
      if (kind === "literal") {
        pattern = node.regex.pattern;
        flags = node.regex.flags;
        patternInfo = { status: "literal" };
        flagsInfo = { status: "literal" };
      } else {
        patternInfo = resolvePattern(node.arguments[0], scope, sc);
        flagsInfo = resolveFlags(
          node.arguments[1],
          scope,
          patternInfo.inheritedFlags
        );
        pattern = patternInfo.pattern;
        flags = flagsInfo.flags;
      }
      const binding = bindingOf(node, sc);
      const declFn = enclosingFunction(node);
      const uses = binding.sites.map((s) => {
        const u = classifyUse(s, sc);
        // used in a different function from where it's created: kept across calls
        u.crossCall = s !== node && enclosingFunction(s) !== declFn;
        u.inLoop = s !== node && locationOf(s).inLoop;
        return u;
      });
      const raw = sc.getText(node);
      regexes.push({
        binding: {
          exported: binding.exported ?? false,
          kind: binding.kind,
          name: binding.name ?? null,
          reassigned: binding.reassigned ?? false,
          uses: binding.sites.length,
        },
        callee: kind === "literal" ? null : sc.getText(unwrap(node.callee)),
        flags,
        flagsStatus: flagsInfo.status,
        kind,
        ...lineCol(node),
        location: locationOf(node),
        nargs: kind === "literal" ? null : node.arguments.length,
        parts: patternInfo.parts ?? null,
        pattern,
        patternSource: patternInfo.source ?? null,
        patternStatus: patternInfo.status,
        placeholder: patternInfo.placeholder ?? null,
        range: node.range,
        raw: raw.length > 300 ? `${raw.slice(0, 297)}...` : raw,
        uses: uses.map((u) => ({
          ...u,
          reads: u.reads ? serialiseReads(u.reads) : undefined,
        })),
      });
    };
    return {
      CallExpression(node) {
        if (isRegExpCallee(node.callee, sc.getScope(node))) {
          record(node, "call");
        }
        // string arguments by callee name, for realistic inputs
        const name = calleeName(node.callee);
        if (name) {
          for (const a of node.arguments) {
            if (
              a.type === "Literal" &&
              typeof a.value === "string" &&
              a.value.length <= 400
            ) {
              const list = calls.get(name) ?? [];
              if (list.length < 400) {
                list.push(a.value);
              }
              calls.set(name, list);
            } else if (
              a.type === "TemplateLiteral" &&
              a.expressions.length === 0
            ) {
              const v = a.quasis[0].value.cooked;
              if (typeof v === "string" && v.length <= 400) {
                const list = calls.get(name) ?? [];
                if (list.length < 400) {
                  list.push(v);
                }
                calls.set(name, list);
              }
            }
          }
        }
      },
      "Literal[regex]"(node) {
        record(node, "literal");
      },
      NewExpression(node) {
        if (isRegExpCallee(node.callee, sc.getScope(node))) {
          record(node, "new");
        }
      },
      "Program:exit"(node) {
        sink.result = {
          calls: Object.fromEntries(calls),
          lines: sc.lines.length,
          program: node.range,
          regexes,
        };
      },
    };
  },
  meta: { schema: [] },
});

// ── the ESLint pass ────────────────────────────────────────────────────
const { Linter } = require(require.resolve("eslint", { paths: [CLI] }));
const { builtinRules } = require(
  require.resolve("eslint/use-at-your-own-risk", { paths: [CLI] })
);
const linter = new Linter({ configType: "flat" });
const { sonarjs, unicorn, tsParser } = ti;
const variantPlugin = {
  rules: Object.fromEntries(
    Object.entries(ESLINT_VARIANTS).map(([k, [base]]) => [
      k.replace(/^variant\//, ""),
      builtinRules.get(base),
    ])
  ),
};
const ESLINT_ALL = {
  ...ESLINT_CORE_RULES,
  ...Object.fromEntries(
    Object.entries(ESLINT_VARIANTS).map(([k, [, o]]) => [k, o])
  ),
};
const configFor = (sink, rel, { inline = false, rules = ESLINT_ALL } = {}) => [
  {
    files: ["**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}"],
    languageOptions: {
      ecmaVersion: "latest",
      parser: tsParser,
      parserOptions: { ecmaFeatures: { jsx: /\.[jt]sx$/.test(rel) } },
      sourceType: rel.endsWith(".cjs") ? "commonjs" : "module",
    },
    linterOptions: {
      noInlineConfig: !inline,
      reportUnusedDisableDirectives: "off",
    },
    plugins: {
      census: { rules: { census: makeCensusRule(sink) } },
      "react-doctor": reactDoctor,
      sonarjs,
      unicorn,
      variant: variantPlugin,
    },
    rules: { "census/census": "error", ...rules },
  },
];
const lineStarts = (text) => {
  const starts = [0];
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 10) {
      starts.push(i + 1);
    }
  }
  return starts;
};
// One file: the inventory and every ESLint report of the topic's rules, each joined to the regex
// it's about (the smallest regex whose range contains the report, or whose use contains it).
const inventory = (text, rel, opts = {}) => {
  const sink = {};
  let messages;
  try {
    messages = linter.verify(text, configFor(sink, rel, opts), {
      filename: rel.replace(/^.*\//, ""),
    });
  } catch (error) {
    return { error: String(error?.message ?? error).slice(0, 300) };
  }
  const fatal = messages.find((m) => m.fatal);
  if (fatal || !sink.result) {
    return { error: fatal?.message ?? "no result" };
  }
  const r = sink.result;
  const starts = lineStarts(text);
  const offsetOf = (line, col) => (starts[line - 1] ?? 0) + col;
  const eslint = [];
  for (const m of messages) {
    if (
      !m.ruleId ||
      m.ruleId === "census/census" ||
      /^Definition for rule '.*' was not found\.$/.test(m.message)
    ) {
      continue;
    }
    const offset = offsetOf(m.line, m.column - 1);
    eslint.push({
      column: m.column - 1,
      endColumn: m.endColumn ? m.endColumn - 1 : null,
      endLine: m.endLine ?? null,
      fix: m.fix ? { range: m.fix.range, text: m.fix.text } : null,
      line: m.line,
      message: m.message,
      messageId: m.messageId ?? null,
      offset,
      regex: joinOffset(r.regexes, offset),
      rule: m.ruleId,
      suggestions: (m.suggestions ?? []).map((s) => ({
        desc: s.desc,
        fix: s.fix ? { range: s.fix.range, text: s.fix.text } : null,
        messageId: s.messageId ?? null,
      })),
    });
  }
  return { ...r, eslint };
};
// The index of the regex a diagnostic at `offset` is about: the smallest containing range, or
// else a use whose call contains it (prefer-regexp-test, prefer-string-replace-all).
const joinOffset = (regexes, offset) => {
  let best = -1;
  let bestLen = Number.POSITIVE_INFINITY;
  regexes.forEach((x, i) => {
    if (offset >= x.range[0] && offset < x.range[1]) {
      const len = x.range[1] - x.range[0];
      if (len < bestLen) {
        best = i;
        bestLen = len;
      }
    }
  });
  if (best !== -1) {
    return best;
  }
  regexes.forEach((x, i) => {
    for (const u of x.uses) {
      if (u.range && offset >= u.range[0] && offset < u.range[1]) {
        const len = u.range[1] - u.range[0];
        if (len < bestLen) {
          best = i;
          bestLen = len;
        }
      }
    }
  });
  return best === -1 ? null : best;
};

// ── mirrors and copies ─────────────────────────────────────────────────
const DIRECTIVES = /\b(?:eslint|oxlint)-(?:disable|enable)|biome-ignore/g;
const neutralise = (text) =>
  text.replace(
    DIRECTIVES,
    (m) => "x".repeat(m.indexOf("-")) + m.slice(m.indexOf("-"))
  );
const writeMirror = (name, files, mode) => {
  const root = getRepo(name).root;
  const dest = join(TMP, "mirror", mode, name);
  rmSync(dest, { force: true, recursive: true });
  let neutralised = 0;
  for (const rel of files) {
    const text = readFileSync(join(root, rel), "utf8");
    const out = join(dest, rel);
    mkdirSync(dirname(out), { recursive: true });
    if (mode === "raw") {
      const n = text.match(DIRECTIVES)?.length ?? 0;
      neutralised += n;
      writeFileSync(out, n ? neutralise(text) : text);
    } else {
      copyFileSync(join(root, rel), out);
    }
  }
  return { neutralised, root: dest };
};

// ── linters on copies ──────────────────────────────────────────────────
const sonarPluginEntry = require.resolve("eslint-plugin-sonarjs", {
  paths: [ULTRACITE],
});
const reactDoctorEntry = require.resolve("oxlint-plugin-react-doctor", {
  paths: [ULTRACITE],
});
const OX_CATEGORIES_OFF = {
  correctness: "off",
  nursery: "off",
  pedantic: "off",
  perf: "off",
  restriction: "off",
  style: "off",
  suspicious: "off",
};
// An Oxlint config with exactly these rules (JS plugins by absolute path, so the config can live
// under TMP).
const writeOxlintRules = (name, rules, { js = false } = {}) => {
  const dir = join(TMP, "configs");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `oxlint.${name}.json`);
  writeFileSync(
    file,
    `${JSON.stringify(
      {
        categories: OX_CATEGORIES_OFF,
        plugins: ["unicorn", "typescript", "oxc"],
        ...(js
          ? {
              jsPlugins: [
                { name: "sonarjs", specifier: sonarPluginEntry },
                { name: "react-doctor", specifier: reactDoctorEntry },
              ],
              settings: { "react-doctor": { portedRuleMode: "curated" } },
            }
          : {}),
        rules,
      },
      null,
      2
    )}\n`
  );
  return file;
};
const OX_FIX_FLAGS = {
  dangerous: ["--fix-dangerously"],
  fix: ["--fix"],
  suggestions: ["--fix-suggestions"],
  "suggestions+dangerous": ["--fix-suggestions", "--fix-dangerously"],
};
const runOxlint = ({
  cwd,
  files,
  configFile,
  typeAware = false,
  tsconfig = null,
}) => {
  if (!typeAware) {
    return ti.runOxlint({ configFile, cwd, files });
  }
  const out = [];
  const CHUNK = 300;
  for (let i = 0; i < files.length; i += CHUNK) {
    const chunk = files.slice(i, i + CHUNK);
    const r = ti.spawnSync(
      process.execPath,
      [
        ti.oxlintBin,
        "-c",
        configFile,
        "--disable-nested-config",
        "--type-aware",
        ...(tsconfig ? ["--tsconfig", tsconfig] : []),
        "--format",
        "json",
        ...chunk,
      ],
      {
        cwd,
        encoding: "utf8",
        env: { ...process.env, OXLINT_TSGOLINT_PATH: dc.tsgolintPath() },
        maxBuffer: 1 << 30,
      }
    );
    const start = r.stdout.indexOf("{");
    if (start === -1) {
      throw new Error(`oxlint printed no JSON: ${r.stderr.slice(0, 500)}`);
    }
    const report = JSON.parse(r.stdout.slice(start));
    for (const d of report.diagnostics) {
      const span = d.labels?.[0]?.span ?? {};
      out.push({
        column: span.column ?? null,
        file: d.filename.replace(/^\.\//, ""),
        help: d.help ?? null,
        length: span.length ?? null,
        line: span.line ?? null,
        message: d.message,
        offset: span.offset ?? null,
        rule: d.code ? dc.oxlintRule(d.code) : "oxlint",
      });
    }
  }
  return out;
};
const biomeRulesConfig = (name, rules) =>
  ti.biomeRulesConfig(join(TMP, "configs", `biome-${name}`), rules);
const biomeTopicRules = () =>
  Object.fromEntries(
    Object.entries(BIOME_RULES).map(([g, names]) => [
      g,
      Object.fromEntries(names.map((n) => [n, "error"])),
    ])
  );

// ── misc ───────────────────────────────────────────────────────────────
const realTmp = (() => {
  try {
    return realpathSync(tmpdir());
  } catch {
    return tmpdir();
  }
})();
const scrub = (s) => {
  if (typeof s !== "string") {
    return s;
  }
  let out = s.replace(/\x1b\[[0-9;]*m/g, "");
  const tmps = [
    TMP,
    process.env.TYPE_IMPORTS_TMP,
    process.env.NESTED_TERNARIES_TMP,
  ];
  for (const p of tmps) {
    if (!p) {
      continue;
    }
    out = out.split(p).join("<tmp>");
    if (existsSync(p)) {
      out = out.split(realpathSync(p)).join("<tmp>");
    }
  }
  return out
    .split(realTmp)
    .join("<tmp>")
    .split(tmpdir())
    .join("<tmp>")
    .split(ULTRACITE)
    .join("<repo>")
    .split(homedir())
    .join("<home>");
};
const scrubDeep = (v) =>
  typeof v === "string"
    ? scrub(v)
    : Array.isArray(v)
      ? v.map(scrubDeep)
      : v && typeof v === "object"
        ? Object.fromEntries(
            Object.entries(v).map(([k, x]) => [k, scrubDeep(x)])
          )
        : v;
const sum = (xs, f = (x) => x) => xs.reduce((s, x) => s + f(x), 0);
const per10k = (n, lines) =>
  lines ? Math.round((n / lines) * 1e5) / 10 : null;
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
const countBy = (xs, f) => {
  const out = {};
  for (const x of xs) {
    const k = f(x);
    if (k === undefined) {
      continue;
    }
    out[k] = (out[k] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1]));
};
const writeJson = (file, data) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
};
const readJson = (file, fallback = null) =>
  existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : fallback;
const writeJsonl = (file, rows) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(
    file,
    rows.map((r) => JSON.stringify(r)).join("\n") + (rows.length ? "\n" : "")
  );
};
const readJsonl = (file) =>
  existsSync(file)
    ? readFileSync(file, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l))
    : [];
const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1];
};
const flag = (name) => args.includes(`--${name}`);
const selectedRepos = (fallback = ALL) => {
  const only = (arg("repos", "") || "").split(",").filter(Boolean);
  return only.length > 0 ? only : fallback;
};
const isTs = (rel) => /\.[cm]?tsx?$/.test(rel);
// The census rows of one repo (regex-census.cjs writes them).
const censusRows = (name) =>
  readJsonl(join(OUT_DIR, "census", `${name}.jsonl`));
const regexId = (repo, rel, range) => `${repo}:${rel}:${range[0]}`;

module.exports = {
  ALL,
  BIOME_RULES,
  CALIBRATION_DIR,
  CLI,
  CONCEPTS,
  CORE,
  DOGFOOD,
  ESLINT_ALL,
  ESLINT_CORE_RULES,
  ESLINT_VARIANTS,
  EXAMPLES_DIR,
  FUNCTION_TYPES,
  HERE,
  HISTORY_DIR,
  OUT_DIR,
  OXLINT_RULES,
  OXLINT_TYPED_RULES,
  OX_FIX_FLAGS,
  PINNED,
  REACT,
  REACT_DOCTOR_RULES,
  RESULTS_DIR,
  SETS,
  SONAR_RULES,
  SONAR_TYPED_RULES,
  TMP,
  TOPIC,
  TS_WRAPPERS,
  ULTRACITE,
  arg,
  biomeRulesConfig,
  biomeTopicRules,
  builtinRules,
  censusRows,
  checkPinned,
  configFor,
  countBy,
  dc,
  eslintUtils,
  existsSync,
  featuresOf,
  filesOf,
  flag,
  foldAffectedSet,
  getRepo,
  inventory,
  isSurrogate,
  isTs,
  joinOffset,
  lineStarts,
  linter,
  mkdirSync,
  neutralise,
  nodeCompile,
  parse,
  pct,
  per10k,
  permalink,
  reactDoctor,
  readFileSync,
  readJson,
  readJsonl,
  readdirSync,
  regexId,
  regexpAst,
  regexpp,
  repoMeta,
  rmSync,
  runOxlint,
  scrub,
  scrubDeep,
  scslre,
  selectedRepos,
  setOf,
  shaOf,
  sonarjs,
  sum,
  ti,
  toolVersions,
  tsParser,
  uChangeFeatures,
  unicorn,
  validate,
  writeFileSync,
  writeJson,
  writeJsonl,
  writeMirror,
  writeOxlintRules,
};
