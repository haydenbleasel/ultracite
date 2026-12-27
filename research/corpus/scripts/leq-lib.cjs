// Shared code for the loose-equality topic (nineteenth post): `==` and `!=`, the strict ways of
// asking the same thing, and the rules that look at them:
//   - every loose comparison: `eqeqeq` (Oxlint, ESLint), Biome's `noDoubleEquals`;
//   - a loose comparison with `null`: `no-eq-null` (Oxlint, ESLint), Biome's `noEqualsToNull`.
//
// The repos, file groups, linter runners, mirrors, git helpers and output helpers come from
// swe-lib.cjs, which also refuses to resolve `eslint-plugin-sonarjs`: no study uses it
// (research/README.md). This file adds the comparison inventory and its classifier, Ultracite's
// settings for these rules read from its own preset files, and the join from a report to a
// comparison.
//
// Nothing from a clone is run, built or installed.
"use strict";

const { tmpdir } = require("node:os");
const { join } = require("node:path");

// swe-lib.cjs keeps mirrors, fixed copies and generated configs under this directory.
process.env.SWE_TMP =
  process.env.LEQ_TMP ?? join(tmpdir(), "ultracite-research-loose-equality");
const base = require("./swe-lib.cjs");

const { HERE, strip, ts } = base;
const TOPIC = "loose-equality";
const RESULTS_DIR = join(HERE, "results", TOPIC);
const OUT_DIR = join(HERE, "out", TOPIC);
const CALIBRATION_DIR = join(HERE, "calibration", TOPIC);
const EXAMPLES_DIR = join(HERE, "examples", TOPIC);
const GENERATED = "2026-12-26";

const K = ts.SyntaxKind;
const EQ = new Map([
  [K.EqualsEqualsToken, "=="],
  [K.ExclamationEqualsToken, "!="],
  [K.EqualsEqualsEqualsToken, "==="],
  [K.ExclamationEqualsEqualsToken, "!=="],
]);
const isEq = (n) => ts.isBinaryExpression(n) && EQ.has(n.operatorToken.kind);
const isLoose = (op) => op === "==" || op === "!=";
const flat = (s) => s.replaceAll(/\s+/gu, " ").trim();

// ── operands ───────────────────────────────────────────────────────────
const operandKind = (node) => {
  const n = strip(node);
  if (n.kind === K.NullKeyword) {
    return "null";
  }
  if (ts.isIdentifier(n) && n.text === "undefined") {
    return "undefined";
  }
  if (ts.isVoidExpression(n)) {
    return "undefined";
  }
  if (ts.isTypeOfExpression(n)) {
    return "typeof";
  }
  if (ts.isStringLiteralLike(n)) {
    return "string";
  }
  if (
    ts.isNumericLiteral(n) ||
    ts.isBigIntLiteral(n) ||
    (ts.isPrefixUnaryExpression(n) &&
      (n.operator === K.MinusToken || n.operator === K.PlusToken) &&
      ts.isNumericLiteral(n.operand))
  ) {
    return "number";
  }
  if (n.kind === K.TrueKeyword || n.kind === K.FalseKeyword) {
    return "boolean";
  }
  return "expression";
};
const LITERAL = new Set(["string", "number", "boolean"]);
// The class of a comparison, by its two operands, the strongest first.
const classOf = (l, r) => {
  const has = (k) => l === k || r === k;
  if (l !== "expression" && r !== "expression" && !has("typeof")) {
    return "two literals";
  }
  if (has("null")) {
    return "null";
  }
  if (has("typeof")) {
    return "typeof";
  }
  if (has("undefined")) {
    return "undefined";
  }
  for (const k of LITERAL) {
    if (has(k)) {
      return `${k} literal`;
    }
  }
  return "two expressions";
};
const CLASSES = [
  "null",
  "undefined",
  "typeof",
  "two literals",
  "string literal",
  "number literal",
  "boolean literal",
  "two expressions",
];

// ── what a comparison is used for ──────────────────────────────────────
const isLogical = (n) =>
  ts.isBinaryExpression(n) &&
  (n.operatorToken.kind === K.AmpersandAmpersandToken ||
    n.operatorToken.kind === K.BarBarToken);
const EXITS = new Set([
  K.ReturnStatement,
  K.ThrowStatement,
  K.ContinueStatement,
  K.BreakStatement,
]);
const leaves = (s) => {
  if (!s) {
    return false;
  }
  if (EXITS.has(s.kind)) {
    return true;
  }
  return (
    ts.isBlock(s) && s.statements.length > 0 && leaves(s.statements.at(-1))
  );
};
const CALLBACKS =
  /^(?:filter|find|findLast|findIndex|findLastIndex|some|every)$/u;
const formOf = (node) => {
  let child = node;
  let p = node.parent;
  while (
    p &&
    (ts.isParenthesizedExpression(p) ||
      (ts.isPrefixUnaryExpression(p) && p.operator === K.ExclamationToken) ||
      isLogical(p))
  ) {
    // `x != null && value`: the comparison decides whether the right side is the value
    child = p;
    p = p.parent;
  }
  const inJsx = (n) => {
    for (let q = n; q; q = q.parent) {
      if (ts.isJsxExpression(q)) {
        return true;
      }
      if (base.isFn(q) || ts.isStatement(q)) {
        return false;
      }
    }
    return false;
  };
  if (!p) {
    return "other";
  }
  if (ts.isIfStatement(p) && p.expression === child) {
    return leaves(p.thenStatement) && !p.elseStatement ? "guard" : "if";
  }
  if (ts.isConditionalExpression(p) && p.condition === child) {
    return inJsx(p) ? "JSX" : "ternary";
  }
  if (
    ((ts.isWhileStatement(p) || ts.isDoStatement(p)) &&
      p.expression === child) ||
    (ts.isForStatement(p) && p.condition === child)
  ) {
    return "loop condition";
  }
  if (inJsx(p) || ts.isJsxExpression(p)) {
    return "JSX";
  }
  const fn =
    ts.isArrowFunction(p) && p.body === child
      ? p
      : ts.isReturnStatement(p) &&
          ts.isBlock(p.parent) &&
          base.isFn(p.parent.parent)
        ? p.parent.parent
        : null;
  if (
    fn &&
    fn.parent &&
    ts.isCallExpression(fn.parent) &&
    ts.isPropertyAccessExpression(fn.parent.expression) &&
    CALLBACKS.test(fn.parent.expression.name.text)
  ) {
    return "filter callback";
  }
  if (ts.isReturnStatement(p) || (ts.isArrowFunction(p) && p.body === child)) {
    return "returned";
  }
  if (
    ts.isVariableDeclaration(p) ||
    ts.isPropertyAssignment(p) ||
    ts.isPropertyDeclaration(p) ||
    (ts.isBinaryExpression(p) && p.operatorToken.kind === K.EqualsToken)
  ) {
    return "assigned";
  }
  if (ts.isCallExpression(p) || ts.isNewExpression(p)) {
    return "argument";
  }
  return "other";
};
const FORMS = [
  "guard",
  "if",
  "ternary",
  "loop condition",
  "JSX",
  "filter callback",
  "returned",
  "assigned",
  "argument",
  "other",
];

// ── helpers that ask the question by name ──────────────────────────────
const NULLISH_HELPER =
  /^(?:isNil|isNullish|isNullOrUndefined|isUndefinedOrNull|isNullOrUndef|isNone|isNotNil|isNotNullish|isNonNullish|isNonNullable|isNotNullOrUndefined|isPresent|isDefined|notEmpty|nonNullable|isMissing|notNullish|notNull|isNotNull)$/u;
const UNDEFINED_HELPER = /^(?:isUndefined|isNotUndefined)$/u;

// `x === null || x === undefined`, in either order, in the `&&` form with `!==`, anywhere in one
// chain of the same operator, with the same text on both sides.
const unwrapParens = (n) => {
  let x = n;
  while (ts.isParenthesizedExpression(x)) {
    x = x.expression;
  }
  return x;
};
const chainOf = (node, op) => {
  const n = unwrapParens(node);
  return ts.isBinaryExpression(n) && n.operatorToken.kind === op
    ? [...chainOf(n.left, op), ...chainOf(n.right, op)]
    : [n];
};
// What a strict comparison asks: `{ about: "x", kind: "null" | "undefined" }`, or null.
const strictAsk = (n, sf) => {
  if (!isEq(n) || isLoose(EQ.get(n.operatorToken.kind))) {
    return null;
  }
  const l = operandKind(n.left);
  const r = operandKind(n.right);
  const about = (x) => flat(strip(x).getText(sf));
  for (const [k, other] of [
    [r, n.left],
    [l, n.right],
  ]) {
    if (
      (k === "null" || k === "undefined") &&
      operandKind(other) === "expression"
    ) {
      return { about: about(other), kind: k };
    }
  }
  const typeofSide = l === "typeof" ? n.left : r === "typeof" ? n.right : null;
  const other = typeofSide === n.left ? n.right : n.left;
  if (
    typeofSide &&
    ts.isStringLiteralLike(strip(other)) &&
    strip(other).text === "undefined"
  ) {
    return {
      about: flat(strip(strip(typeofSide).expression).getText(sf)),
      kind: "typeof undefined",
    };
  }
  return null;
};

// Every equality comparison in one file, and every other way of asking "is there a value" that
// syntax alone can show.
const inventoryText = (rel, text) => {
  const sf = base.parse(rel, text);
  const lineOf = (at) => sf.getLineAndCharacterOfPosition(at).line + 1;
  const comparisons = [];
  const helpers = [];
  const truthy = [];
  const other = { "??": 0, "??=": 0, "?.": 0 };
  const paired = new Map();
  const pairs = [];
  const visit = (n) => {
    if (
      isLogical(n) &&
      !(
        isLogical(unwrapUp(n)) &&
        unwrapUp(n).operatorToken.kind === n.operatorToken.kind
      )
    ) {
      const op = n.operatorToken.kind;
      const want = op === K.BarBarToken ? "===" : "!==";
      const asks = chainOf(n, op)
        .map((c) => ({ ask: strictAsk(c, sf), node: c }))
        .filter((x) => x.ask && EQ.get(x.node.operatorToken.kind) === want);
      const used = new Set();
      for (const a of asks) {
        if (used.has(a) || a.ask.kind !== "null") {
          continue;
        }
        const b = asks.find(
          (x) =>
            !used.has(x) && x.ask.kind !== "null" && x.ask.about === a.ask.about
        );
        if (b) {
          used.add(a).add(b);
          const id = pairs.length;
          paired.set(a.node, id);
          paired.set(b.node, id);
          pairs.push({
            about: a.ask.about,
            form: formOf(n),
            line: lineOf(n.getStart(sf)),
            start: Math.min(a.node.getStart(sf), b.node.getStart(sf)),
            op: want,
          });
        }
      }
    }
    if (isEq(n)) {
      const op = EQ.get(n.operatorToken.kind);
      const l = operandKind(n.left);
      const r = operandKind(n.right);
      const cls = classOf(l, r);
      const row = {
        cls,
        end: n.end,
        form: formOf(n),
        left: flat(n.left.getText(sf)),
        leftKind: l,
        line: lineOf(n.getStart(sf)),
        op,
        opAt: n.operatorToken.getStart(sf),
        right: flat(n.right.getText(sf)),
        rightKind: r,
        start: n.getStart(sf),
        yoda: l !== "expression" && l !== "typeof" && r === "expression",
      };
      if (!isLoose(op)) {
        const ask = strictAsk(n, sf);
        row.ask = ask?.kind ?? null;
        if (paired.has(n)) {
          row.pair = paired.get(n);
        }
      }
      comparisons.push(row);
    }
    if (ts.isCallExpression(n) || ts.isNewExpression(n)) {
      const callee = ts.isPropertyAccessExpression(n.expression)
        ? n.expression.name.text
        : ts.isIdentifier(n.expression)
          ? n.expression.text
          : "";
      if (NULLISH_HELPER.test(callee) || UNDEFINED_HELPER.test(callee)) {
        helpers.push({
          asks: NULLISH_HELPER.test(callee) ? "both" : "undefined",
          line: lineOf(n.getStart(sf)),
          name: callee,
        });
      }
      for (const a of n.arguments ?? []) {
        if (
          ts.isIdentifier(a) &&
          (NULLISH_HELPER.test(a.text) || UNDEFINED_HELPER.test(a.text))
        ) {
          helpers.push({
            asks: NULLISH_HELPER.test(a.text) ? "both" : "undefined",
            line: lineOf(a.getStart(sf)),
            name: a.text,
          });
        }
      }
    }
    if (ts.isBinaryExpression(n)) {
      if (n.operatorToken.kind === K.QuestionQuestionToken) {
        other["??"] += 1;
      } else if (n.operatorToken.kind === K.QuestionQuestionEqualsToken) {
        other["??="] += 1;
      }
    }
    if (n.questionDotToken) {
      other["?."] += 1;
    }
    for (const t of truthinessOf(n)) {
      const x = strip(t.node);
      truthy.push({
        end: x.end,
        how: t.how,
        line: lineOf(x.getStart(sf)),
        start: x.getStart(sf),
        text: flat(x.getText(sf)).slice(0, 120),
      });
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return {
    comparisons,
    helpers,
    other,
    pairs,
    parseErrors: sf.parseDiagnostics?.length ?? 0,
    sf,
    truthy,
  };
};
const unwrapUp = (n) => {
  let p = n.parent;
  while (p && ts.isParenthesizedExpression(p)) {
    p = p.parent;
  }
  return p ?? n.getSourceFile();
};
// The values a node tests by truthiness: a name, a property, an element or a call, on its own as a
// condition, behind `!`, or on the left of `||` or `&&`. A comparison or a nested logical
// expression isn't one; its parts are visited on their own.
const plain = (node) => {
  const n = strip(node);
  return (
    ts.isIdentifier(n) ||
    ts.isPropertyAccessExpression(n) ||
    ts.isElementAccessExpression(n) ||
    ts.isCallExpression(n) ||
    ts.isAwaitExpression(n) ||
    n.kind === K.ThisKeyword
  );
};
const truthinessOf = (n) => {
  const out = [];
  const condition = (e, how) => {
    if (!e) {
      return;
    }
    if (plain(e)) {
      out.push({ how, node: e });
    } else {
      // the right end of `a && b` used as a condition
      const x = unwrapParens(e);
      if (isLogical(x) && plain(x.right)) {
        out.push({ how, node: x.right });
      } else if (isLogical(x)) {
        condition(x.right, how);
      }
    }
  };
  if (ts.isPrefixUnaryExpression(n) && n.operator === K.ExclamationToken) {
    if (plain(n.operand)) {
      const up = unwrapUp(n);
      const doubled =
        ts.isPrefixUnaryExpression(up) && up.operator === K.ExclamationToken;
      out.push({ how: doubled ? "!!x" : "!x", node: n.operand });
    }
  } else if (
    ts.isIfStatement(n) ||
    ts.isWhileStatement(n) ||
    ts.isDoStatement(n)
  ) {
    condition(n.expression, "if (x)");
  } else if (ts.isForStatement(n)) {
    condition(n.condition, "if (x)");
  } else if (ts.isConditionalExpression(n)) {
    condition(n.condition, "x ? a : b");
  } else if (isLogical(n) && plain(n.left)) {
    out.push({
      how: n.operatorToken.kind === K.BarBarToken ? "x || y" : "x && y",
      node: n.left,
    });
  } else if (
    ts.isCallExpression(n) &&
    ts.isIdentifier(n.expression) &&
    n.expression.text === "Boolean" &&
    n.arguments.length === 1 &&
    plain(n.arguments[0])
  ) {
    out.push({ how: "Boolean(x)", node: n.arguments[0] });
  }
  return out;
};

// ── the focus rules ────────────────────────────────────────────────────
const FOCUS = {
  loose: { biome: "noDoubleEquals", eslint: "eqeqeq", oxlint: "eqeqeq" },
  null: { biome: "noEqualsToNull", eslint: "no-eq-null", oxlint: "no-eq-null" },
};
// Every rule this topic runs at Ultracite's own settings, by linter.
const settings = async () => {
  const s = await base.ultraciteSettings();
  const pick = (rule) => s.biomeRule(rule);
  return {
    biome: {
      noDoubleEquals: pick("noDoubleEquals"),
      noEqualsToNull: pick("noEqualsToNull"),
      noUnnecessaryConditions: pick("noUnnecessaryConditions"),
    },
    eslint: {
      eqeqeq: s.eslint.eqeqeq,
      "no-eq-null": s.eslint["no-eq-null"],
    },
    oxlint: {
      eqeqeq: s.oxlint.rules.eqeqeq,
      "no-eq-null": s.oxlint.rules["no-eq-null"],
    },
    oxlintNeighbours: Object.fromEntries(
      [
        "valid-typeof",
        "use-isnan",
        "unicorn/no-typeof-undefined",
        "unicorn/no-null",
        "no-undefined",
        "typescript/no-unnecessary-condition",
        "typescript/strict-boolean-expressions",
        "typescript/prefer-nullish-coalescing",
        "typescript/prefer-optional-chain",
        "typescript/no-unnecessary-boolean-literal-compare",
      ].map((r) => [r, s.oxlint.rules[r] ?? "not listed"])
    ),
  };
};
const biomeRules = (s, names, options = {}) => {
  const out = {};
  for (const n of names) {
    const { group, setting } = s.biome[n];
    out[group] ??= {};
    out[group][n] = options[n]
      ? { level: "error", options: options[n], fix: "unsafe" }
      : setting;
  }
  return out;
};

// The ways of asking whether there's a value, in the order the tables use.
const WAYS = [
  "== null",
  "== undefined",
  "both, strictly",
  "=== null",
  "=== undefined",
  "typeof undefined",
  "helper",
];
// What one comparison asks, in WAYS' names. A two-sided strict check is counted at its null half.
const wayOf = (c) => {
  if (isLoose(c.op)) {
    return [
      c.cls === "null"
        ? "== null"
        : c.cls === "undefined"
          ? "== undefined"
          : "other loose",
    ];
  }
  if (c.pair !== undefined) {
    return c.ask === "null" ? ["both, strictly"] : [];
  }
  if (c.ask === null) {
    return [];
  }
  return [c.ask === "typeof undefined" ? c.ask : `=== ${c.ask}`];
};

// Percent agreement and Cohen's kappa of two readings, as [first, second] pairs.
const round = (x, places) => Number(x.toFixed(places));
const kappa = (pairs) => {
  const n = pairs.length;
  const agree = pairs.filter(([a, b]) => a === b).length / n;
  const labels = new Set(pairs.flat());
  const chance = base.sum(
    [...labels],
    (x) =>
      (pairs.filter(([a]) => a === x).length / n) *
      (pairs.filter(([, b]) => b === x).length / n)
  );
  return {
    n,
    agreement: round(100 * agree, 1),
    kappa: chance === 1 ? null : round((agree - chance) / (1 - chance), 2),
  };
};

module.exports = {
  kappa,
  ...base,
  CALIBRATION_DIR,
  CLASSES,
  EQ,
  EXAMPLES_DIR,
  FOCUS,
  FORMS,
  GENERATED,
  OUT_DIR,
  RESULTS_DIR,
  TOPIC,
  WAYS,
  biomeRules,
  classOf,
  flat,
  formOf,
  inventoryText,
  isEq,
  isLoose,
  operandKind,
  settings,
  truthinessOf,
  wayOf,
};
