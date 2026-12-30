// Shared code for the parameter topic (twenty-first post): what functions do to their parameters, and
// the rules that look at it:
//   - giving a parameter a new value: `no-param-reassign` (Oxlint, ESLint), Biome's
//     `noParameterAssign`;
//   - changing a property of what it points at: the same rules with `props: true` and
//     `propertyAssignment: "deny"`.
//
// Two words, kept apart everywhere:
//   reassign   the parameter gets a new value (`p = 1`, `p++`, `for (p of x)`)
//   change     the object it points at is altered (`p.x = 1`, `delete p.x`, `p.push()`,
//              `Object.assign(p, y)`, or any of these through an alias)
//
// The repos, file groups, linter runners, mirrors, git helpers and output helpers come from
// swe-lib.cjs, which also refuses to resolve `eslint-plugin-sonarjs`: no study uses it
// (research/README.md). This file adds the parameter inventory. Names are resolved by the TypeScript
// checker, so a shadowed name is never taken for the parameter. With a program that has types,
// mutating methods are split by what they're called on.
//
// Nothing from a clone is run, built or installed.
"use strict";

const { tmpdir } = require("node:os");
const { join } = require("node:path");

// swe-lib.cjs keeps mirrors, fixed copies and generated configs under this directory.
process.env.SWE_TMP =
  process.env.PR_TMP ?? join(tmpdir(), "ultracite-research-param-reassign");
const base = require("./swe-lib.cjs");

const { HERE, ts } = base;
const TOPIC = "param-reassign";
const RESULTS_DIR = join(HERE, "results", TOPIC);
const OUT_DIR = join(HERE, "out", TOPIC);
const CALIBRATION_DIR = join(HERE, "calibration", TOPIC);
const EXAMPLES_DIR = join(HERE, "examples", TOPIC);
const GENERATED = "2026-12-29";

const K = ts.SyntaxKind;
const F = ts.TypeFlags;
const flat = (s) => s.replaceAll(/\s+/gu, " ").trim();

// Airbnb's exempt names (eslint-config-airbnb-base, rules/best-practices.js), for `props: true`.
const AIRBNB_NAMES = [
  "acc",
  "accumulator",
  "e",
  "ctx",
  "context",
  "req",
  "request",
  "res",
  "response",
  "$scope",
  "staticContext",
];

// ── functions and parameters ───────────────────────────────────────────
const isFunction = (n) => base.isFn(n);
const enclosingFunction = (node) => {
  let n = node.parent;
  while (n && !isFunction(n)) {
    // a field initialiser or a static block runs apart from the function around the class
    n = n.parent;
  }
  return n ?? null;
};
const nameOfFunction = (fn) => {
  if (ts.isConstructorDeclaration(fn)) {
    const cls = fn.parent;
    return `${cls.name?.text ?? "class"}.constructor`;
  }
  if (fn.name) {
    return fn.name.getText();
  }
  let p = fn.parent;
  while (
    p &&
    (ts.isParenthesizedExpression(p) ||
      ts.isAsExpression(p) ||
      ts.isSatisfiesExpression(p))
  ) {
    p = p.parent;
  }
  if (p && (ts.isVariableDeclaration(p) || ts.isPropertyDeclaration(p))) {
    return p.name.getText();
  }
  if (p && ts.isPropertyAssignment(p)) {
    return p.name.getText();
  }
  if (p && ts.isBinaryExpression(p)) {
    return flat(p.left.getText()).slice(0, 60);
  }
  if (p && ts.isCallExpression(p)) {
    return `callback of ${flat(p.expression.getText()).slice(-60)}`;
  }
  return "";
};
const FN_KIND = new Map([
  [K.ArrowFunction, "arrow"],
  [K.FunctionExpression, "function expression"],
  [K.FunctionDeclaration, "function declaration"],
  [K.MethodDeclaration, "method"],
  [K.GetAccessor, "getter"],
  [K.SetAccessor, "setter"],
  [K.Constructor, "class constructor"],
]);
// The method a callback is passed to and where, for `reduce((acc, x) => …)` and the like.
const callbackOf = (fn) => {
  let p = fn.parent;
  let child = fn;
  while (p && (ts.isParenthesizedExpression(p) || ts.isAsExpression(p))) {
    child = p;
    p = p.parent;
  }
  if (p && ts.isCallExpression(p) && p.arguments.includes(child)) {
    const callee = p.expression;
    return {
      argument: p.arguments.indexOf(child),
      name: ts.isPropertyAccessExpression(callee)
        ? callee.name.text
        : flat(callee.getText()).slice(0, 60),
    };
  }
  return null;
};
const READONLY_NAME =
  /^(?:Readonly\w*|DeepReadonly\w*|Immutable\w*|\w*Readonly)$/u;
// How a parameter's own annotation says it won't be changed: `readonly T[]`, `Readonly<T>`,
// `ReadonlyArray<T>`, `ReadonlyMap<…>`.
const readonlyAnnotation = (type) => {
  if (!type) {
    return null;
  }
  if (ts.isParenthesizedTypeNode(type)) {
    return readonlyAnnotation(type.type);
  }
  if (ts.isTypeOperatorNode(type) && type.operator === K.ReadonlyKeyword) {
    return "readonly []";
  }
  if (ts.isTypeReferenceNode(type)) {
    const name = type.typeName.getText();
    return READONLY_NAME.test(name) ? name : null;
  }
  if (ts.isUnionTypeNode(type)) {
    for (const t of type.types) {
      const r = readonlyAnnotation(t);
      if (r) {
        return r;
      }
    }
  }
  return null;
};
// Every name a parameter list binds.
const bindingsOf = (fn) => {
  const out = [];
  fn.parameters.forEach((param, index) => {
    if (ts.isIdentifier(param.name) && param.name.text === "this") {
      return;
    }
    const visit = (name, decl, depth, restOf) => {
      if (ts.isIdentifier(name)) {
        out.push({
          decl,
          depth,
          destructured: depth > 0,
          hasDefault: Boolean(decl.initializer),
          index,
          name: name.text,
          node: name,
          param,
          property: depth === 0 && ts.isParameterPropertyDeclaration(param, fn),
          rest: Boolean(depth === 0 && param.dotDotDotToken),
          restBinding: restOf,
        });
        return;
      }
      for (const el of name.elements) {
        if (ts.isBindingElement(el)) {
          visit(el.name, el, depth + 1, Boolean(el.dotDotDotToken));
        }
      }
    };
    visit(param.name, param, 0, false);
  });
  return out;
};

// ── what an expression does to what it starts from ─────────────────────
const isWrapper = (p) =>
  ts.isParenthesizedExpression(p) ||
  ts.isAsExpression(p) ||
  ts.isNonNullExpression(p) ||
  ts.isTypeAssertionExpression(p) ||
  ts.isSatisfiesExpression(p);
const ASSIGN_OPS = new Set([
  K.EqualsToken,
  K.PlusEqualsToken,
  K.MinusEqualsToken,
  K.AsteriskEqualsToken,
  K.AsteriskAsteriskEqualsToken,
  K.SlashEqualsToken,
  K.PercentEqualsToken,
  K.LessThanLessThanEqualsToken,
  K.GreaterThanGreaterThanEqualsToken,
  K.GreaterThanGreaterThanGreaterThanEqualsToken,
  K.AmpersandEqualsToken,
  K.BarEqualsToken,
  K.CaretEqualsToken,
  K.BarBarEqualsToken,
  K.AmpersandAmpersandEqualsToken,
  K.QuestionQuestionEqualsToken,
]);
const isAssignment = (n) =>
  ts.isBinaryExpression(n) && ASSIGN_OPS.has(n.operatorToken.kind);
// Is this expression written to, and how? Follows destructuring patterns up to the assignment.
const writeTo = (node) => {
  let n = node;
  let p = n.parent;
  while (p && isWrapper(p)) {
    n = p;
    p = p.parent;
  }
  if (!p) {
    return null;
  }
  if (isAssignment(p) && p.left === n) {
    // `[a = 1] = x`: an assignment inside a pattern is a default, and the target is still written
    const inPattern =
      p.operatorToken.kind === K.EqualsToken && patternTop(p) !== null;
    return inPattern
      ? { how: "destructuring", node: patternTop(p) }
      : { how: "assign", node: p, op: p.operatorToken.getText() };
  }
  if (
    (ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p)) &&
    (p.operator === K.PlusPlusToken || p.operator === K.MinusMinusToken)
  ) {
    return { how: "update", node: p };
  }
  if (ts.isDeleteExpression(p)) {
    return { how: "delete", node: p };
  }
  if (
    (ts.isForOfStatement(p) || ts.isForInStatement(p)) &&
    p.initializer === n
  ) {
    return { how: "loop head", node: p };
  }
  const top = patternTop(n);
  return top ? { how: "destructuring", node: top } : null;
};
// The assignment (or loop) whose left side is a pattern that holds `node` as a target.
const patternTop = (node) => {
  let n = node;
  for (;;) {
    const p = n.parent;
    if (!p) {
      return null;
    }
    if (isWrapper(p)) {
      n = p;
      continue;
    }
    if (
      ts.isArrayLiteralExpression(p) ||
      ts.isSpreadElement(p) ||
      ts.isSpreadAssignment(p) ||
      ts.isObjectLiteralExpression(p) ||
      (ts.isPropertyAssignment(p) && p.initializer === n) ||
      (ts.isShorthandPropertyAssignment(p) && p.name === n)
    ) {
      n = p;
      continue;
    }
    const holder =
      ts.isArrayLiteralExpression(n) || ts.isObjectLiteralExpression(n);
    if (isAssignment(p) && p.left === n) {
      if (!holder && node === n) {
        return null;
      }
      // a default inside an outer pattern, or the assignment itself
      const outer =
        p.operatorToken.kind === K.EqualsToken ? patternTop(p) : null;
      return outer ?? (holder ? p : null);
    }
    if (
      (ts.isForOfStatement(p) || ts.isForInStatement(p)) &&
      p.initializer === n &&
      holder
    ) {
      return p;
    }
    return null;
  }
};

const METHODS = {
  array: new Set([
    "push",
    "pop",
    "shift",
    "unshift",
    "splice",
    "sort",
    "reverse",
    "fill",
    "copyWithin",
  ]),
  "Map or Set": new Set([
    "set",
    "add",
    "delete",
    "clear",
    "getOrInsert",
    "getOrInsertComputed",
  ]),
  "typed array": new Set(["set", "fill", "sort", "reverse", "copyWithin"]),
};
const OTHER_BUILT_IN = {
  CSSStyleDeclaration: /^(?:setProperty|removeProperty)$/u,
  DOMTokenList: /^(?:add|remove|toggle|replace)$/u,
  Date: /^set[A-Z]/u,
  FormData: /^(?:append|set|delete)$/u,
  Headers: /^(?:append|set|delete)$/u,
  Node: /^(?:append|appendChild|prepend|removeChild|insertBefore|replaceChild|replaceChildren|replaceWith|remove|setAttribute|setAttributeNS|removeAttribute|toggleAttribute|insertAdjacent\w+|normalize|setHTMLUnsafe)$/u,
  Storage: /^(?:setItem|removeItem|clear)$/u,
  URLSearchParams: /^(?:append|set|delete|sort)$/u,
};
const ANY_METHOD = new Set([...METHODS.array, ...METHODS["Map or Set"]]);
const TYPED_ARRAY =
  /^(?:Int8|Uint8|Uint8Clamped|Int16|Uint16|Int32|Uint32|Float16|Float32|Float64|BigInt64|BigUint64)Array$|^Buffer$/u;
const NODE_LIKE =
  /^(?:Node|Element|(?:HTML|SVG|MathML)\w*Element|Document|DocumentFragment|ShadowRoot|Attr|Text|CharacterData)$/u;
const MUTATORS = {
  Object: /^(?:assign|defineProperty|defineProperties|setPrototypeOf)$/u,
  Reflect: /^(?:set|deleteProperty|defineProperty|setPrototypeOf)$/u,
};

// What a mutating-looking method is called on, from its declared type.
const receiverKind = (checker, expr, method) => {
  const known = new Set();
  let unresolved = false;
  const seen = new Set();
  const visit = (t0) => {
    let t = t0;
    if (!t || seen.has(t)) {
      return;
    }
    seen.add(t);
    if (t.flags & (F.Any | F.Unknown)) {
      unresolved = true;
      return;
    }
    if (t.flags & (F.Null | F.Undefined | F.Void)) {
      return;
    }
    if (t.isUnion() || t.isIntersection()) {
      t.types.forEach(visit);
      return;
    }
    if (
      t.flags &
      (F.TypeParameter | F.IndexedAccess | F.Conditional | F.Substitution)
    ) {
      const c = checker.getBaseConstraintOfType(t);
      if (!c || c === t) {
        unresolved = true;
      } else {
        visit(c);
      }
      return;
    }
    if (checker.isArrayType(t) || checker.isTupleType(t)) {
      known.add("array");
      return;
    }
    const symbol = t.getSymbol();
    const name = symbol?.getName() ?? "";
    const isLib = (symbol?.declarations ?? []).some((d) =>
      /[\\/]typescript[\\/]lib[\\/]lib\.[^\\/]*\.d\.ts$/u.test(
        d.getSourceFile().fileName
      )
    );
    if (isLib) {
      if (/^(?:Map|Set|WeakMap|WeakSet)$/u.test(name)) {
        known.add("Map or Set");
      } else if (TYPED_ARRAY.test(name)) {
        known.add("typed array");
      } else if (NODE_LIKE.test(name)) {
        known.add("Node");
      } else if (name in OTHER_BUILT_IN) {
        known.add(name);
      } else {
        known.add("own class");
      }
      return;
    }
    // a class that extends one of them
    const bases = t.isClassOrInterface?.() ? checker.getBaseTypes(t) : [];
    const target = t.target?.isClassOrInterface?.()
      ? checker.getBaseTypes(t.target)
      : [];
    const all = [...bases, ...target];
    const before = known.size;
    if (all.length > 0) {
      all.forEach(visit);
    }
    if (known.size === before) {
      known.add("own class");
    }
  };
  visit(checker.getTypeAtLocation(expr));
  for (const k of ["array", "Map or Set", "typed array"]) {
    if (known.has(k) && METHODS[k].has(method)) {
      return k;
    }
  }
  for (const [k, re] of Object.entries(OTHER_BUILT_IN)) {
    if (known.has(k) && re.test(method)) {
      return "other built-in";
    }
  }
  if (known.size === 0 && unresolved) {
    return "unresolved";
  }
  return known.size === 0 ? "unresolved" : "own class";
};

// From a name, up through `.x`, `[x]`, casts and calls: what the whole expression does.
// Returns the writes it finds: `{ kind: "write" | "method" | "call", depth, how, … }`.
const useOf = (id) => {
  let n = id;
  let depth = 0;
  let throughCall = false;
  let throughLogical = false;
  const path = [];
  for (;;) {
    const p = n.parent;
    if (!p) {
      return null;
    }
    if (isWrapper(p)) {
      n = p;
      continue;
    }
    if (ts.isPropertyAccessExpression(p) && p.expression === n) {
      depth += 1;
      path.push(p.name.text);
      n = p;
      continue;
    }
    if (ts.isElementAccessExpression(p) && p.expression === n) {
      depth += 1;
      path.push(`[${flat(p.argumentExpression.getText()).slice(0, 40)}]`);
      n = p;
      continue;
    }
    if (ts.isCallExpression(p) && p.expression === n && depth > 0) {
      const callee = base.strip(n);
      if (ts.isPropertyAccessExpression(callee)) {
        const method = callee.name.text;
        if (
          ANY_METHOD.has(method) ||
          Object.values(OTHER_BUILT_IN).some((re) => re.test(method))
        ) {
          return {
            call: p,
            depth: depth - 1,
            how: "method",
            method,
            node: p,
            path: path.slice(0, -1),
            receiver: callee.expression,
            throughCall,
            throughLogical,
          };
        }
      }
      throughCall = true;
      path.push("()");
      n = p;
      continue;
    }
    if (
      ts.isBinaryExpression(p) &&
      (p.operatorToken.kind === K.BarBarToken ||
        p.operatorToken.kind === K.QuestionQuestionToken) &&
      ts.isParenthesizedExpression(p.parent)
    ) {
      throughLogical = true;
      n = p;
      continue;
    }
    break;
  }
  const w = writeTo(n);
  if (w) {
    return { ...w, depth, path, target: n, throughCall, throughLogical };
  }
  const p = n.parent;
  if (ts.isCallExpression(p) && p.arguments[0] === n) {
    const callee = p.expression;
    if (
      ts.isPropertyAccessExpression(callee) &&
      ts.isIdentifier(callee.expression)
    ) {
      const re = MUTATORS[callee.expression.text];
      if (re?.test(callee.name.text)) {
        return {
          depth,
          how: "Object.assign",
          method: `${callee.expression.text}.${callee.name.text}`,
          node: p,
          path,
          throughCall,
          throughLogical,
        };
      }
    }
  }
  return null;
};

// ── aliases ────────────────────────────────────────────────────────────
const LOOKUP = /^(?:get|at|find|findLast|pop|shift|item)$/u;
// Methods that give a new array with the same elements in it.
const SAME_ELEMENTS =
  /^(?:slice|filter|concat|toSorted|toReversed|toSpliced|with)$/u;
// Property names an object literal sets after its spread: those no longer come from the original.
const overridden = (literal) =>
  new Set(
    literal.properties
      .filter((p) => !ts.isSpreadAssignment(p) && p.name)
      .map((p) => p.name.getText().replaceAll(/^["']|["']$/gu, ""))
  );
// `{ ...p }`, `[...p]`, `p.slice()`, `Object.assign({}, p)`: what was copied, one level deep.
const shallowCopyOf = (n) => {
  if (ts.isObjectLiteralExpression(n)) {
    const spreads = n.properties.filter((p) => ts.isSpreadAssignment(p));
    return spreads.length === 1
      ? { from: spreads[0].expression, keys: overridden(n) }
      : null;
  }
  if (ts.isArrayLiteralExpression(n)) {
    const spreads = n.elements.filter((e) => ts.isSpreadElement(e));
    return spreads.length === 1
      ? { from: spreads[0].expression, keys: new Set() }
      : null;
  }
  if (ts.isCallExpression(n)) {
    const callee = flat(n.expression.getText());
    if (
      callee === "Object.assign" &&
      n.arguments.length === 2 &&
      ts.isObjectLiteralExpression(base.strip(n.arguments[0]))
    ) {
      return { from: n.arguments[1], keys: new Set() };
    }
    if (callee === "Array.from" && n.arguments.length === 1) {
      return { from: n.arguments[0], keys: new Set() };
    }
    const x = base.strip(n.expression);
    if (ts.isPropertyAccessExpression(x) && SAME_ELEMENTS.test(x.name.text)) {
      return { from: x.expression, keys: new Set() };
    }
  }
  return null;
};
// What a declaration takes from the name it starts with: the name itself, something inside it,
// something it looked up, or a copy one level deep. null when it takes nothing we can follow.
const rootOfInit = (expr) => {
  const n = base.strip(expr);
  if (ts.isIdentifier(n)) {
    return { depth: 0, id: n, via: "alias" };
  }
  if (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) {
    const r = rootOfInit(n.expression);
    return r && { ...r, depth: r.depth + 1 };
  }
  if (
    ts.isBinaryExpression(n) &&
    (n.operatorToken.kind === K.BarBarToken ||
      n.operatorToken.kind === K.QuestionQuestionToken)
  ) {
    return rootOfInit(n.left);
  }
  if (ts.isCallExpression(n)) {
    const callee = base.strip(n.expression);
    if (
      ts.isPropertyAccessExpression(callee) &&
      LOOKUP.test(callee.name.text)
    ) {
      const r = rootOfInit(callee.expression);
      return r && { ...r, depth: r.depth + 1, lookup: true, via: "lookup" };
    }
  }
  const copy = shallowCopyOf(n);
  if (copy) {
    const r = rootOfInit(copy.from);
    // a copy of a copy, or of something looked up, is left alone
    return r && !r.copy
      ? { ...r, copy: { keys: copy.keys, level: r.depth }, via: "shallow copy" }
      : null;
  }
  return null;
};
const rootOfIterable = (expr) => {
  const direct = rootOfInit(expr);
  if (direct) {
    return { ...direct, depth: direct.depth + 1, pairs: false };
  }
  const n = base.strip(expr);
  if (ts.isCallExpression(n)) {
    const callee = base.strip(n.expression);
    if (
      ts.isPropertyAccessExpression(callee) &&
      /^(?:values|entries)$/u.test(callee.name.text)
    ) {
      const isObject =
        ts.isIdentifier(callee.expression) &&
        callee.expression.text === "Object";
      const from = isObject ? n.arguments[0] : callee.expression;
      const r = from && rootOfInit(from);
      return (
        r && {
          ...r,
          depth: r.depth + 1,
          pairs: callee.name.text === "entries",
        }
      );
    }
  }
  return null;
};

// ── what a new value is for ────────────────────────────────────────────
const mentions = (checker, node, param) => {
  let hit = false;
  const visit = (n) => {
    if (hit) {
      return;
    }
    if (ts.isIdentifier(n) && n.text === param.name && param.refs.has(n)) {
      hit = true;
      return;
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  return hit;
};
const isMissingTest = (expr, param) => {
  const n = base.strip(expr);
  if (ts.isPrefixUnaryExpression(n) && n.operator === K.ExclamationToken) {
    const x = base.strip(n.operand);
    return param.refs.has(x);
  }
  if (ts.isBinaryExpression(n)) {
    if (
      n.operatorToken.kind === K.BarBarToken ||
      n.operatorToken.kind === K.AmpersandAmpersandToken
    ) {
      return isMissingTest(n.left, param) || isMissingTest(n.right, param);
    }
    if (
      n.operatorToken.kind === K.EqualsEqualsToken ||
      n.operatorToken.kind === K.EqualsEqualsEqualsToken
    ) {
      const l = base.strip(n.left);
      const r = base.strip(n.right);
      const about = (x) =>
        param.refs.has(x) ||
        (ts.isTypeOfExpression(x) && param.refs.has(base.strip(x.expression)));
      const empty = (x) =>
        x.kind === K.NullKeyword ||
        (ts.isIdentifier(x) && x.text === "undefined") ||
        (ts.isStringLiteralLike(x) && x.text === "undefined") ||
        ts.isVoidExpression(x);
      return (about(l) && empty(r)) || (about(r) && empty(l));
    }
  }
  return false;
};
const isTypeTest = (expr, param) => {
  let hit = false;
  const visit = (n) => {
    if (hit) {
      return;
    }
    if (
      (ts.isTypeOfExpression(n) && param.refs.has(base.strip(n.expression))) ||
      (ts.isBinaryExpression(n) &&
        n.operatorToken.kind === K.InstanceOfKeyword &&
        param.refs.has(base.strip(n.left))) ||
      (ts.isCallExpression(n) &&
        /(?:^|\.)is[A-Z]\w*$/u.test(n.expression.getText()) &&
        n.arguments.some((a) => param.refs.has(base.strip(a))))
    ) {
      hit = true;
      return;
    }
    ts.forEachChild(n, visit);
  };
  visit(expr);
  return hit;
};
const isLoop = (n) =>
  ts.isForStatement(n) ||
  ts.isForInStatement(n) ||
  ts.isForOfStatement(n) ||
  ts.isWhileStatement(n) ||
  ts.isDoStatement(n);
const COPY_CALL =
  /^(?:structuredClone|cloneDeep|clone|deepClone|deepCopy|Array\.from|Object\.fromEntries)$/u;
const COPY_METHOD =
  /^(?:slice|concat|map|filter|flat|flatMap|toSorted|toReversed|toSpliced|with|split)$/u;
// A new object of the same shape: `{ ...p }`, `[...p]`, `p.slice()`, `structuredClone(p)`.
const isFresh = (expr) => {
  const n = base.strip(expr);
  if (
    ts.isObjectLiteralExpression(n) ||
    ts.isArrayLiteralExpression(n) ||
    ts.isNewExpression(n)
  ) {
    return true;
  }
  if (ts.isCallExpression(n)) {
    const callee = flat(n.expression.getText());
    if (callee === "Object.assign") {
      return ts.isObjectLiteralExpression(base.strip(n.arguments[0]));
    }
    return (
      COPY_CALL.test(callee) ||
      /(?:^|\.)(?:cloneDeep|clone|structuredClone)$/u.test(callee) ||
      (ts.isPropertyAccessExpression(n.expression) &&
        COPY_METHOD.test(n.expression.name.text))
    );
  }
  if (ts.isBinaryExpression(n)) {
    // `p = p ? { ...p } : {}` and `(p ?? []).slice()` are handled by their parts
    return false;
  }
  if (ts.isConditionalExpression(n)) {
    return isFresh(n.whenTrue) && isFresh(n.whenFalse);
  }
  return false;
};
const isPlainLiteral = (expr) => {
  const n = base.strip(expr);
  return (
    n.kind === K.NullKeyword ||
    n.kind === K.TrueKeyword ||
    n.kind === K.FalseKeyword ||
    (ts.isIdentifier(n) && n.text === "undefined") ||
    ts.isVoidExpression(n) ||
    ts.isNumericLiteral(n) ||
    ts.isStringLiteralLike(n) ||
    (ts.isArrayLiteralExpression(n) && n.elements.length === 0) ||
    (ts.isObjectLiteralExpression(n) && n.properties.length === 0) ||
    (ts.isPrefixUnaryExpression(n) && ts.isNumericLiteral(n.operand))
  );
};
const REASSIGN_KINDS = [
  "default",
  "conversion",
  "conversion after a type test",
  "cursor or counter",
  "overload shuffle",
  "accumulator",
  "copy",
  "reset",
  "destructuring",
  "other new value",
];
// Why a parameter gets a new value, as far as its syntax shows. The readings in
// labels-reassign.json score this.
const reassignKind = (checker, w, param, owner) => {
  const at = w.node;
  let loop = false;
  const tests = [];
  for (let n = at, p = at.parent; p && n !== owner; n = p, p = p.parent) {
    if (isLoop(p)) {
      loop = true;
    }
    if (ts.isIfStatement(p) && p.expression !== n) {
      tests.push({ expr: p.expression, negated: p.elseStatement === n });
    }
    if (ts.isConditionalExpression(p) && p.condition !== n) {
      tests.push({ expr: p.condition, negated: p.whenFalse === n });
    }
    if (
      ts.isBinaryExpression(p) &&
      p.right === n &&
      (p.operatorToken.kind === K.AmpersandAmpersandToken ||
        p.operatorToken.kind === K.BarBarToken)
    ) {
      tests.push({
        expr: p.left,
        negated: p.operatorToken.kind === K.BarBarToken,
      });
    }
  }
  if (w.how === "update" || w.how === "loop head") {
    return "cursor or counter";
  }
  if (w.how === "destructuring") {
    return "destructuring";
  }
  if (w.op === "??=" || w.op === "||=") {
    return "default";
  }
  const guardedMissing = tests.some(
    (t) => !t.negated && isMissingTest(t.expr, param)
  );
  const right = at.right;
  const rhs = base.strip(right);
  const self = mentions(checker, right, param);
  if (w.op !== "=") {
    const type = checker.getTypeAtLocation(at.left);
    if (
      w.op === "+=" &&
      (type.flags & F.StringLike ||
        ts.isStringLiteralLike(rhs) ||
        ts.isTemplateExpression(rhs))
    ) {
      return "accumulator";
    }
    return loop ? "cursor or counter" : "conversion";
  }
  if (guardedMissing && !self) {
    return "default";
  }
  if (ts.isBinaryExpression(rhs)) {
    const op = rhs.operatorToken.kind;
    if (
      (op === K.QuestionQuestionToken || op === K.BarBarToken) &&
      param.refs.has(base.strip(rhs.left))
    ) {
      return "default";
    }
  }
  if (ts.isConditionalExpression(rhs)) {
    const branch =
      param.refs.has(base.strip(rhs.whenTrue)) ||
      param.refs.has(base.strip(rhs.whenFalse));
    if (branch && isMissingOrPresentTest(rhs.condition, param)) {
      return "default";
    }
  }
  if (ts.isIdentifier(rhs) && owner.parameters.length > 1) {
    for (const other of param.siblings) {
      if (other !== param && other.refs.has(rhs)) {
        return "overload shuffle";
      }
    }
  }
  if (
    ts.isElementAccessExpression(rhs) &&
    rhs.expression.getText() === "arguments"
  ) {
    return "overload shuffle";
  }
  if (self) {
    if (
      loop &&
      (ts.isPropertyAccessExpression(rhs) || ts.isElementAccessExpression(rhs))
    ) {
      return "cursor or counter";
    }
    if (
      loop &&
      ts.isBinaryExpression(rhs) &&
      (rhs.operatorToken.kind === K.PlusToken ||
        rhs.operatorToken.kind === K.MinusToken) &&
      ts.isNumericLiteral(base.strip(rhs.right))
    ) {
      return "cursor or counter";
    }
    if (
      ts.isBinaryExpression(rhs) &&
      rhs.operatorToken.kind === K.PlusToken &&
      checker.getTypeAtLocation(at.left).flags & F.StringLike
    ) {
      return "accumulator";
    }
    if (
      (ts.isObjectLiteralExpression(rhs) &&
        rhs.properties.some(
          (x) =>
            ts.isSpreadAssignment(x) && param.refs.has(base.strip(x.expression))
        )) ||
      (ts.isArrayLiteralExpression(rhs) &&
        rhs.elements.some(
          (x) =>
            ts.isSpreadElement(x) && param.refs.has(base.strip(x.expression))
        )) ||
      (ts.isCallExpression(rhs) &&
        (/^(?:structuredClone|cloneDeep|Object\.assign)$/u.test(
          flat(rhs.expression.getText())
        ) ||
          (ts.isPropertyAccessExpression(rhs.expression) &&
            /^(?:slice|concat)$/u.test(rhs.expression.name.text) &&
            param.refs.has(base.strip(rhs.expression.expression)) &&
            !(checker.getTypeAtLocation(at.left).flags & F.StringLike) &&
            (rhs.expression.name.text === "concat" ||
              rhs.arguments.length === 0))))
    ) {
      return "copy";
    }
    return tests.some((t) => isTypeTest(t.expr, param))
      ? "conversion after a type test"
      : "conversion";
  }
  // `if (typeof a === "function") { cb = a; a = undefined; }`: the other half of a shuffle
  if (isPlainLiteral(right)) {
    const block = ts.isBlock(at.parent?.parent) ? at.parent.parent : null;
    const near = block
      ? block.statements.some(
          (s) =>
            ts.isExpressionStatement(s) &&
            ts.isBinaryExpression(s.expression) &&
            s.expression.operatorToken.kind === K.EqualsToken &&
            param.refs.has(base.strip(s.expression.right)) &&
            param.siblings.some((o) =>
              o.refs.has(base.strip(s.expression.left))
            )
        )
      : false;
    return near ? "overload shuffle" : "reset";
  }
  return tests.some((t) => isTypeTest(t.expr, param))
    ? "conversion after a type test"
    : "other new value";
};
// How a write sits in its function, for a reader: whether it always runs, whether it's in a loop, how
// many lines on the new value is last read, and how often the name is read on each side of it.
const readerView = (w, param, owner, lineOf) => {
  let conditional = false;
  let loop = false;
  for (let n = w.node, p = n.parent; p && n !== owner; n = p, p = p.parent) {
    if (isLoop(p) && p.expression !== n) {
      loop = true;
    }
    if (
      (ts.isIfStatement(p) && p.expression !== n) ||
      (ts.isConditionalExpression(p) && p.condition !== n) ||
      ts.isCaseOrDefaultClause(p) ||
      ts.isCatchClause(p) ||
      (ts.isBinaryExpression(p) &&
        p.right === n &&
        (p.operatorToken.kind === K.AmpersandAmpersandToken ||
          p.operatorToken.kind === K.BarBarToken ||
          p.operatorToken.kind === K.QuestionQuestionToken))
    ) {
      conditional = true;
    }
  }
  const start = w.node.getStart();
  const reads = [...param.refs].filter(
    (r) => !(r.getStart() >= start && r.getStart() < w.node.end)
  );
  const after = reads.filter((r) => r.getStart() >= w.node.end);
  const last = Math.max(0, ...after.map((r) => r.getStart()));
  return {
    conditional,
    inLoop: loop,
    linesToLastUse: after.length > 0 ? lineOf(last) - lineOf(w.node.end) : 0,
    namesAfter: after.length,
    namesBefore: reads.length - after.length,
  };
};
const isMissingOrPresentTest = (expr, param) => {
  if (isMissingTest(expr, param)) {
    return true;
  }
  const n = base.strip(expr);
  if (param.refs.has(n)) {
    return true;
  }
  if (
    ts.isBinaryExpression(n) &&
    (n.operatorToken.kind === K.ExclamationEqualsToken ||
      n.operatorToken.kind === K.ExclamationEqualsEqualsToken)
  ) {
    const l = base.strip(n.left);
    const r = base.strip(n.right);
    const about = (x) =>
      param.refs.has(x) ||
      (ts.isTypeOfExpression(x) && param.refs.has(base.strip(x.expression)));
    const empty = (x) =>
      x.kind === K.NullKeyword ||
      (ts.isIdentifier(x) && x.text === "undefined") ||
      (ts.isStringLiteralLike(x) && x.text === "undefined");
    return (about(l) && empty(r)) || (about(r) && empty(l));
  }
  return false;
};

// ── one file ───────────────────────────────────────────────────────────
const CHANGE_FORMS = [
  "property",
  "nested property",
  "update",
  "delete",
  "destructuring",
  "loop head",
  "array method",
  "Map or Set method",
  "typed array method",
  "other built-in method",
  "Object.assign",
];
const REASSIGN_FORMS = [
  "=",
  "??= or ||=",
  "other compound",
  "update",
  "destructuring",
  "loop head",
];
const formOfChange = (u, receiver) => {
  if (u.how === "method") {
    return receiver === "array"
      ? "array method"
      : receiver === "Map or Set"
        ? "Map or Set method"
        : receiver === "typed array"
          ? "typed array method"
          : "other built-in method";
  }
  if (u.how === "assign") {
    return u.depth > 1 ? "nested property" : "property";
  }
  return u.how;
};
const formOfReassign = (u) =>
  u.how === "assign"
    ? u.op === "="
      ? "="
      : u.op === "??=" || u.op === "||="
        ? "??= or ||="
        : "other compound"
    : u.how;

// Every `let` and `var`, and each time one gets another value. A variable declared without a value is
// kept apart, since its first assignment is what gives it one.
const LOCAL_STARTS = [
  "a parameter",
  "part of a parameter",
  "worked out from a parameter",
  "something else",
  "nothing",
];
const localsOf = (
  checker,
  sf,
  { byDecl, declOf, identifiers, isReference, lineOf }
) => {
  const locals = new Map();
  const visit = (n) => {
    if (
      ts.isVariableDeclaration(n) &&
      ts.isVariableDeclarationList(n.parent) &&
      !(n.parent.flags & (ts.NodeFlags.Const | ts.NodeFlags.Using))
    ) {
      const owner = enclosingFunction(n);
      const head = n.parent.parent;
      const inHead =
        (ts.isForStatement(head) && head.initializer === n.parent) ||
        ts.isForInStatement(head) ||
        ts.isForOfStatement(head);
      const loopValue = ts.isForInStatement(head) || ts.isForOfStatement(head);
      const add = (name, decl) => {
        if (ts.isIdentifier(name)) {
          locals.set(decl, {
            decl,
            inHead,
            initial: loopValue ? "loop value" : (n.initializer ?? null),
            keyword: n.parent.flags & ts.NodeFlags.Let ? "let" : "var",
            line: lineOf(name.getStart(sf)),
            name: name.text,
            owner,
            plain: ts.isIdentifier(n.name),
            refs: new Set(),
            siblings: [],
            writes: [],
          });
          return;
        }
        for (const el of name.elements) {
          if (ts.isBindingElement(el)) {
            add(el.name, el);
          }
        }
      };
      add(n.name, n);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  if (locals.size === 0) {
    return [];
  }
  const names = new Set([...locals.values()].map((v) => v.name));
  for (const n of identifiers) {
    if (names.has(n.text) && isReference(n)) {
      const v = locals.get(declOf(n));
      if (v) {
        v.refs.add(n);
      }
    }
  }
  // the parameter a value starts from, if there's one
  const startOf = (v) => {
    if (v.initial === null) {
      return { start: "nothing" };
    }
    if (v.initial === "loop value") {
      return { start: "something else" };
    }
    const x = base.strip(v.initial);
    if (ts.isIdentifier(x) && v.plain && byDecl.get(declOf(x))) {
      return { from: byDecl.get(declOf(x)).name, start: "a parameter" };
    }
    const r = rootOfInit(x);
    if (r && !r.copy && byDecl.get(declOf(r.id))) {
      return {
        from: byDecl.get(declOf(r.id)).name,
        start: "part of a parameter",
      };
    }
    let from = null;
    const look = (n) => {
      if (from || isFunction(n)) {
        return;
      }
      if (ts.isIdentifier(n) && isReference(n) && byDecl.get(declOf(n))) {
        from = byDecl.get(declOf(n)).name;
        return;
      }
      ts.forEachChild(n, look);
    };
    look(x);
    return from
      ? { from, start: "worked out from a parameter" }
      : { start: "something else" };
  };
  const seen = new Set();
  for (const v of locals.values()) {
    for (const n of v.refs) {
      const u = useOf(n);
      if (
        u &&
        u.depth === 0 &&
        !u.throughCall &&
        u.how !== "method" &&
        u.how !== "Object.assign" &&
        u.how !== "delete" &&
        !seen.has(n)
      ) {
        seen.add(n);
        const owner = v.owner ?? { parameters: [] };
        v.writes.push({
          form: formOfReassign(u),
          line: lineOf(n.getStart(sf)),
          nested: enclosingFunction(n) !== v.owner,
          reader: readerView(u, v, v.owner ?? sf, lineOf),
          text: flat(u.node.getText(sf)).slice(0, 160),
          why: reassignKind(checker, u, v, owner),
        });
      }
    }
  }
  return [...locals.values()].map((v) => ({
    ...startOf(v),
    inFunction: v.owner !== null,
    inHead: v.inHead,
    keyword: v.keyword,
    line: v.line,
    name: v.name,
    owner: v.owner,
    refs: v.refs.size,
    writes: v.writes,
  }));
};

// `sf` belongs to `checker`'s program. `types: false` skips what a receiver is (a program without
// types can still resolve names).
const inventoryFile = (checker, sf, { types = true } = {}) => {
  const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
  const functions = [];
  const params = [];
  const byDecl = new Map();
  const identifiers = [];
  const visit = (n) => {
    if (isFunction(n) && n.body) {
      const fn = {
        end: n.end,
        id: functions.length,
        kind: FN_KIND.get(n.kind),
        line: lineOf(n.getStart(sf)),
        name: nameOfFunction(n),
        node: n,
        start: n.getStart(sf),
      };
      functions.push(fn);
      const mine = bindingsOf(n).map((b) => ({
        annotated: Boolean(b.param.type),
        at: b.node.getStart(sf),
        decl: b.decl,
        destructured: b.destructured,
        fn,
        hasDefault: b.hasDefault,
        id: 0,
        index: b.index,
        line: lineOf(b.node.getStart(sf)),
        name: b.name,
        property: b.property,
        readonly: readonlyAnnotation(b.param.type),
        refs: new Set(),
        rest: b.rest,
        restBinding: b.restBinding,
        siblings: [],
      }));
      for (const p of mine) {
        p.id = params.length;
        p.siblings = mine;
        params.push(p);
        byDecl.set(p.decl, p);
      }
      fn.params = mine;
    }
    if (ts.isIdentifier(n)) {
      identifiers.push(n);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  const names = new Set(params.map((p) => p.name));
  // a reference, not a property name or a declaration
  const isReference = (n) => {
    const p = n.parent;
    if (
      (ts.isPropertyAccessExpression(p) && p.name === n) ||
      (ts.isQualifiedName(p) && p.right === n) ||
      (ts.isPropertyAssignment(p) && p.name === n) ||
      (ts.isBindingElement(p) && (p.name === n || p.propertyName === n)) ||
      (ts.isParameter(p) && p.name === n) ||
      (ts.isVariableDeclaration(p) && p.name === n) ||
      ts.isJsxAttribute(p) ||
      ts.isMethodDeclaration(p) ||
      ts.isPropertyDeclaration(p) ||
      ts.isPropertySignature(p)
    ) {
      return (ts.isPropertyDeclaration(p) && p.initializer === n) || false;
    }
    return true;
  };
  const declOf = (n) => {
    const s = ts.isShorthandPropertyAssignment(n.parent)
      ? checker.getShorthandAssignmentValueSymbol(n.parent)
      : checker.getSymbolAtLocation(n);
    return s?.valueDeclaration ?? null;
  };
  // aliases: declaration → { param, depth, via }
  const aliases = new Map();
  const tracked = (n) => {
    const d = declOf(n);
    if (!d) {
      return null;
    }
    const p = byDecl.get(d);
    if (p) {
      return { alias: null, depth: 0, param: p };
    }
    const a = aliases.get(d);
    return a ? { alias: a, depth: a.depth, param: a.param } : null;
  };
  for (const n of identifiers) {
    if (names.has(n.text) && isReference(n)) {
      const p = byDecl.get(declOf(n));
      if (p) {
        p.refs.add(n);
      }
    }
  }
  const addPattern = (name, decl, from) => {
    if (ts.isIdentifier(name)) {
      if (!from.fresh) {
        aliases.set(decl, { ...from, decl, name: name.text });
      }
      return;
    }
    for (const el of name.elements) {
      if (ts.isBindingElement(el)) {
        addPattern(el.name, el, {
          ...from,
          depth: from.depth + 1,
          // `...rest` is a new object; what's in it isn't
          fresh: Boolean(el.dotDotDotToken),
          via: from.via === "loop" || from.lookup ? from.via : "destructured",
          viaFirst: from.viaFirst === "alias" ? "destructured" : from.viaFirst,
        });
      }
    }
  };
  const visitAliases = (n) => {
    if (ts.isVariableDeclaration(n) && n.initializer) {
      const r = rootOfInit(n.initializer);
      const t = r && tracked(r.id);
      if (t) {
        addPattern(n.name, n, {
          copy: r.copy
            ? { keys: r.copy.keys, level: t.depth + r.copy.level }
            : (t.alias?.copy ?? null),
          depth: t.depth + r.depth,
          lookup: Boolean(r.lookup || t.alias?.lookup),
          param: t.param,
          via: r.via,
          viaFirst: r.copy ? "shallow copy" : (t.alias?.viaFirst ?? r.via),
        });
      }
    } else if (
      ts.isForOfStatement(n) &&
      ts.isVariableDeclarationList(n.initializer)
    ) {
      const r = rootOfIterable(n.expression);
      const t = r && tracked(r.id);
      if (t) {
        const d = n.initializer.declarations[0];
        const from = {
          copy: r.copy
            ? { keys: r.copy.keys, level: t.depth + r.copy.level }
            : (t.alias?.copy ?? null),
          depth: t.depth + r.depth,
          lookup: false,
          param: t.param,
          via: "loop",
          viaFirst: "loop",
        };
        if (r.pairs && ts.isArrayBindingPattern(d.name)) {
          // `for (const [k, v] of p.entries())`: v is what the map holds, the pair is new
          const v = d.name.elements[1];
          if (v && ts.isBindingElement(v)) {
            addPattern(v.name, v, from);
          }
        } else if (!r.pairs) {
          addPattern(d.name, d, from);
        }
      }
    }
    ts.forEachChild(n, visitAliases);
  };
  visitAliases(sf);

  // where each parameter is given a value that isn't what was passed in
  const reassigned = new Map();
  const events = [];
  const seen = new Set();
  const refsTo = [];
  const aliasNames = new Set([...aliases.values()].map((a) => a.name));
  for (const n of identifiers) {
    if ((names.has(n.text) || aliasNames.has(n.text)) && isReference(n)) {
      const t = tracked(n);
      if (t) {
        refsTo.push([n, t]);
      }
    }
  }
  const unresolved = [];
  const otherClass = [];
  const aliasWrites = new Map();
  const place = (n) => enclosingFunction(n);
  for (const [n, t] of refsTo) {
    const u = useOf(n);
    if (!u) {
      continue;
    }
    if (u.depth === 0 && u.how !== "method" && u.how !== "Object.assign") {
      if (t.alias) {
        aliasWrites.set(t.alias.decl, n);
        continue;
      }
      if (u.how === "delete" || u.throughCall) {
        continue;
      }
      const row = {
        at: n.getStart(sf),
        end: u.node.end,
        form: formOfReassign(u),
        kind: "reassign",
        line: lineOf(n.getStart(sf)),
        nested: place(n) !== t.param.fn.node,
        param: t.param,
        start: u.node.getStart(sf),
        reader: readerView(u, t.param, t.param.fn.node, lineOf),
        use: u,
        why: reassignKind(checker, u, t.param, t.param.fn.node),
      };
      const key = `${row.at}`;
      if (!seen.has(key)) {
        seen.add(key);
        events.push(row);
        reassigned.set(t.param, [...(reassigned.get(t.param) ?? []), row]);
      }
    }
  }
  for (const [n, t] of refsTo) {
    const u = useOf(n);
    if (
      !u ||
      (u.depth === 0 && u.how !== "method" && u.how !== "Object.assign")
    ) {
      continue;
    }
    let receiver = null;
    if (u.how === "method") {
      receiver = types
        ? receiverKind(checker, u.receiver, u.method)
        : "unresolved";
      const info = {
        at: n.getStart(sf),
        line: lineOf(n.getStart(sf)),
        method: u.method,
        param: t.param,
        text: flat(u.node.getText(sf)).slice(0, 160),
        via: t.alias?.viaFirst ?? null,
      };
      if (receiver === "unresolved") {
        if (ANY_METHOD.has(u.method)) {
          unresolved.push(info);
        }
        continue;
      }
      if (receiver === "own class") {
        if (ANY_METHOD.has(u.method)) {
          otherClass.push(info);
        }
        continue;
      }
    }
    // a parameter that was given a new object first, in the same function: the change hits the copy
    const depth = u.depth + t.depth;
    const before = (reassigned.get(t.param) ?? []).filter(
      (r) => r.end <= n.getStart(sf) && !r.nested
    );
    const lastFresh = before
      .filter((r) => r.use.how === "assign" && r.use.op === "=")
      .at(-1);
    // `p = { ...p }` on every path to here: a statement of the function's own body
    const always =
      lastFresh &&
      isFresh(lastFresh.use.node.right) &&
      lastFresh.use.node.parent?.parent === t.param.fn.node.body;
    // how far down the object that changes is: 0 is what the parameter points at
    const level =
      u.how === "method" || u.how === "Object.assign" ? depth : depth - 1;
    const first = u.path[0];
    const copy = t.alias?.copy ?? null;
    const freshKeys =
      always &&
      ts.isObjectLiteralExpression(base.strip(lastFresh.use.node.right))
        ? overridden(base.strip(lastFresh.use.node.right))
        : new Set();
    const fresh =
      (t.param.rest || t.param.restBinding) && level === 0
        ? "rest"
        : always && (level === 0 || (!t.alias && freshKeys.has(first)))
          ? "copied first"
          : copy && (level === copy.level || copy.keys.has(first))
            ? "a copy"
            : null;
    events.push({
      alias: t.alias ? t.alias.name : null,
      aliasLet:
        t.alias !== null &&
        ts.isVariableDeclaration(t.alias.decl) &&
        !(t.alias.decl.parent.flags & ts.NodeFlags.Const),
      aliasDecl: t.alias?.decl ?? null,
      at: n.getStart(sf),
      depth,
      directDepth: u.depth,
      end: u.node.end,
      form: formOfChange({ ...u, depth }, receiver),
      fresh,
      kind: "change",
      level,
      line: lineOf(n.getStart(sf)),
      maybe: u.throughCall
        ? "through a call"
        : u.throughLogical
          ? "through ?? or ||"
          : null,
      method: u.method ?? null,
      nested: place(n) !== t.param.fn.node,
      op: u.op ?? null,
      param: t.param,
      path: u.path,
      receiver,
      start: u.node.getStart(sf),
      use: u,
      via: t.alias ? t.alias.viaFirst : null,
    });
  }
  const locals = localsOf(checker, sf, {
    byDecl,
    declOf,
    identifiers,
    isReference,
    lineOf,
  });
  // an alias declared with `let` and given another value later may no longer point into the parameter
  for (const e of events) {
    if (e.aliasDecl && aliasWrites.has(e.aliasDecl)) {
      e.maybe ??= "alias reassigned";
    }
  }
  return {
    events,
    functions,
    lineOf,
    locals,
    otherClass,
    params,
    sf,
    unresolved,
  };
};

// ── a program for a few files, or for text ─────────────────────────────
// Names resolve without types, so this one has no library and follows no import.
const namesOnly = (rel, text) => {
  const options = {
    allowJs: true,
    jsx: ts.JsxEmit.Preserve,
    noLib: true,
    noResolve: true,
    target: ts.ScriptTarget.Latest,
  };
  const file = `/${rel}`;
  const sf = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    /\.[cm]?ts$/u.test(rel)
      ? ts.ScriptKind.TS
      : rel.endsWith(".tsx")
        ? ts.ScriptKind.TSX
        : ts.ScriptKind.JSX
  );
  const host = {
    fileExists: (f) => f === file,
    getCanonicalFileName: (f) => f,
    getCurrentDirectory: () => "/",
    getDefaultLibFileName: () => "lib.d.ts",
    getNewLine: () => "\n",
    getSourceFile: (f) => (f === file ? sf : undefined),
    readFile: (f) => (f === file ? text : undefined),
    useCaseSensitiveFileNames: () => true,
    writeFile: () => {},
  };
  const program = ts.createProgram({ host, options, rootNames: [file] });
  return { checker: program.getTypeChecker(), sf: program.getSourceFile(file) };
};
// One file with TypeScript's own library, for the calibration cases and for hunks of text.
let libCache = null;
const withLib = (rel, text) => {
  const options = {
    allowJs: true,
    jsx: ts.JsxEmit.Preserve,
    lib: ["lib.esnext.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
    noEmit: true,
    skipLibCheck: true,
    strict: true,
    target: ts.ScriptTarget.ESNext,
    types: [],
  };
  libCache ??= { files: new Map(), host: ts.createCompilerHost(options, true) };
  const { files, host } = libCache;
  const file = `/${rel}`;
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.ESNext, true);
  const program = ts.createProgram({
    host: {
      ...host,
      fileExists: (f) => f === file || host.fileExists(f),
      getCurrentDirectory: () => "/",
      getSourceFile: (f, lang) => {
        if (f === file) {
          return sf;
        }
        if (!files.has(f)) {
          files.set(f, host.getSourceFile(f, lang));
        }
        return files.get(f);
      },
      readFile: (f) => (f === file ? text : host.readFile(f)),
    },
    oldProgram: libCache.program,
    options,
    rootNames: [file],
  });
  libCache.program = program;
  return { checker: program.getTypeChecker(), program, sf };
};

// ── what a linter can be expected to say ───────────────────────────────
// Every place where the parameter's object is changed, whoever made the object. `visible` leaves out
// the ones that hit an object the function made itself: a rest parameter's array, or a copy.
const isVisible = (e) => e.kind === "change" && !e.fresh;
const ROUTES = [
  "directly",
  "alias",
  "destructured",
  "loop",
  "lookup",
  "shallow copy",
];
const routeOf = (e) => e.via ?? "directly";

// ── the focus rules ────────────────────────────────────────────────────
const settings = async () => {
  const s = await base.ultraciteSettings();
  const pick = (names) =>
    Object.fromEntries(
      names.map((r) => [r, s.oxlint.rules[r] ?? "not listed"])
    );
  return {
    biome: { noParameterAssign: s.biomeRule("noParameterAssign") },
    eslint: { "no-param-reassign": s.eslint["no-param-reassign"] },
    oxlint: { "no-param-reassign": s.oxlint.rules["no-param-reassign"] },
    oxlintNeighbours: pick([
      "unicorn/no-array-sort",
      "unicorn/no-array-reverse",
      "unicorn/no-array-reduce",
      "oxc/no-accumulating-spread",
      "unicorn/no-immediate-mutation",
      "typescript/prefer-readonly-parameter-types",
      "typescript/prefer-readonly",
      "react/immutability",
      "react/no-direct-mutation-state",
      "prefer-const",
      "no-multi-assign",
      "default-param-last",
    ]),
  };
};
const VARIANTS = {
  default: {
    biome: { propertyAssignment: "allow" },
    rule: ["error", { props: false }],
  },
  props: {
    biome: { propertyAssignment: "deny" },
    rule: ["error", { props: true }],
  },
  "props, Airbnb's names": {
    biome: null,
    rule: [
      "error",
      { ignorePropertyModificationsFor: AIRBNB_NAMES, props: true },
    ],
  },
};

const round = (x, places = 1) => Number(x.toFixed(places));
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
    agreement: round(100 * agree, 1),
    kappa: chance === 1 ? null : round((agree - chance) / (1 - chance), 2),
    n,
  };
};

module.exports = {
  ...base,
  AIRBNB_NAMES,
  ANY_METHOD,
  CALIBRATION_DIR,
  CHANGE_FORMS,
  EXAMPLES_DIR,
  GENERATED,
  LOCAL_STARTS,
  OUT_DIR,
  REASSIGN_FORMS,
  REASSIGN_KINDS,
  RESULTS_DIR,
  ROUTES,
  TOPIC,
  VARIANTS,
  callbackOf,
  flat,
  inventoryFile,
  isFresh,
  isVisible,
  kappa,
  namesOnly,
  round,
  routeOf,
  settings,
  withLib,
};
