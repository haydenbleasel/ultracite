// How a "don't reassign a parameter" report was cleared. `clearing(rel, before, after)` takes one
// file's text before and after an edit, finds every parameter the first one gives a new value, and
// says from the syntax tree what the second one does instead:
//
//   new const           a `const` with its own name holds the new value
//   let copy            a `let` that starts from the parameter and is given another value later, so the
//                       name is as reassigned as the parameter was
//   let, assigned once  a `let` that gets one value on every path
//   expression          no name holds it: `how` is "default parameter" when the value moved into the
//                       parameter list, and "worked out where it's used" otherwise
//   restructured        the function, the parameter or the loop is gone, or a new function took it over
//   suppressed          a disable comment covers every assignment that's left
//   still reassigned    the parameter still gets a new value
//
// `by` is the name that holds the value now. `names` counts the names that are given more than one
// value, parameters and variables apart, before and after. A counter in a loop's head isn't counted,
// and nor is a `let` with no first value that gets one value on every path.
//
// It reads one file: a function that moved to another file counts as restructured.
//
// Usage: PR_TMP=<scratch> node research/corpus/scripts/pr-clearing.cjs <before file> <after file>
"use strict";

const { readFileSync } = require("node:fs");
const { basename } = require("node:path");

const l = require("./pr-lib.cjs");

const { ts } = l;
const K = ts.SyntaxKind;
const RULES = /no-param-reassign|noParameterAssign/u;

const isLoop = (n) =>
  ts.isForStatement(n) ||
  ts.isForInStatement(n) ||
  ts.isForOfStatement(n) ||
  ts.isWhileStatement(n) ||
  ts.isDoStatement(n);
const chain = (n, stop) => {
  const out = [];
  for (let x = n; x && x !== stop; x = x.parent) {
    out.push(x);
  }
  return out;
};
const within = (n, outer) => n.pos >= outer.pos && n.end <= outer.end;

// ── what's given a value, and where ────────────────────────────────────
// The node that writes to a name, or null when the name is only read.
const writeOf = (id) => {
  let n = id;
  let p = n.parent;
  while (
    p &&
    (ts.isParenthesizedExpression(p) ||
      ts.isNonNullExpression(p) ||
      ts.isAsExpression(p) ||
      ts.isArrayLiteralExpression(p) ||
      ts.isObjectLiteralExpression(p) ||
      ts.isSpreadElement(p) ||
      ts.isSpreadAssignment(p) ||
      (ts.isShorthandPropertyAssignment(p) && p.name === n) ||
      (ts.isPropertyAssignment(p) && p.initializer === n) ||
      (ts.isBinaryExpression(p) &&
        p.operatorToken.kind === K.EqualsToken &&
        p.left === n &&
        (ts.isArrayLiteralExpression(p.parent) ||
          ts.isPropertyAssignment(p.parent))))
  ) {
    n = p;
    p = n.parent;
  }
  if (
    ts.isBinaryExpression(p) &&
    p.left === n &&
    p.operatorToken.kind >= K.FirstAssignment &&
    p.operatorToken.kind <= K.LastAssignment
  ) {
    return p;
  }
  if (
    (ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p)) &&
    (p.operator === K.PlusPlusToken || p.operator === K.MinusMinusToken)
  ) {
    return p;
  }
  return (ts.isForOfStatement(p) || ts.isForInStatement(p)) &&
    p.initializer === n
    ? p
    : null;
};
// Two places only one of which can run: the arms of an `if`, a `?:` or a `switch`.
const exclusive = (a, b) => {
  const above = chain(a);
  const shared = chain(b).find((n) => above.includes(n));
  const arm = (n) => chain(n, shared).at(-1);
  if (!shared || a === b) {
    return false;
  }
  if (ts.isIfStatement(shared)) {
    const arms = [arm(a), arm(b)];
    return (
      arms.includes(shared.thenStatement) && arms.includes(shared.elseStatement)
    );
  }
  if (ts.isConditionalExpression(shared)) {
    return [arm(a), arm(b)].every((n) => n !== shared.condition);
  }
  return (
    ts.isCaseBlock(shared) &&
    [arm(a), arm(b)].every((n) =>
      n.statements.some((s) =>
        chain(s.getLastToken?.() ?? s, n).some(
          (x) =>
            ts.isBreakStatement(x) ||
            ts.isReturnStatement(x) ||
            ts.isThrowStatement(x)
        )
      )
    )
  );
};
const readFile = (rel, text) => {
  const { checker, sf } = l.namesOnly(rel, text);
  const inventory = l.inventoryFile(checker, sf, { types: false });
  const bindings = new Map();
  for (const p of inventory.params) {
    const el = p.decl;
    bindings.set(el, {
      decl: el,
      first: true,
      fn: p.fn,
      index: p.index,
      initial: el.initializer ?? null,
      key: ts.isBindingElement(el)
        ? (el.propertyName ?? el.name).getText(sf)
        : null,
      kind: "parameter",
      line: p.line,
      name: p.name,
      refs: [],
      writes: [],
    });
  }
  const functionAt = (n) => {
    const up = chain(n.parent).find((x) => l.isFn(x));
    return inventory.functions.find((f) => f.node === up) ?? null;
  };
  const declare = (decl, list) => {
    const head = list.parent;
    const add = (name, el) => {
      if (ts.isIdentifier(name)) {
        bindings.set(el, {
          decl: el,
          first: Boolean(decl.initializer) || isLoop(head),
          fn: functionAt(decl),
          initial: decl.initializer ?? null,
          inHead: isLoop(head),
          key: ts.isBindingElement(el)
            ? (el.propertyName ?? el.name).getText(sf)
            : null,
          kind: list.flags & ts.NodeFlags.Const ? "const" : "let",
          line: inventory.lineOf(name.getStart(sf)),
          name: name.text,
          refs: [],
          writes: [],
        });
        return;
      }
      for (const x of name.elements) {
        if (ts.isBindingElement(x)) {
          add(x.name, x);
        }
      }
    };
    add(decl.name, decl);
  };
  const identifiers = [];
  const visit = (n) => {
    if (ts.isVariableDeclaration(n) && ts.isVariableDeclarationList(n.parent)) {
      declare(n, n.parent);
    }
    if (ts.isIdentifier(n)) {
      identifiers.push(n);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  const bindingOf = (id) => {
    const s = ts.isShorthandPropertyAssignment(id.parent)
      ? checker.getShorthandAssignmentValueSymbol(id.parent)
      : checker.getSymbolAtLocation(id);
    return bindings.get(s?.valueDeclaration) ?? null;
  };
  for (const id of identifiers) {
    const b = bindingOf(id);
    if (b && id !== b.decl.name) {
      b.refs.push(id);
      const w = writeOf(id);
      if (w) {
        b.writes.push(w);
      }
    }
  }
  return {
    ...inventory,
    bindingOf,
    bindings: [...bindings.values()],
    sf,
    text,
  };
};

// Given more than one value: a parameter with any assignment, or a variable whose assignments aren't
// one per path.
const isReassigned = (b) => {
  if (b.kind === "const" || b.inHead || b.writes.length === 0) {
    return false;
  }
  if (b.kind === "parameter" || b.first) {
    return true;
  }
  const scope = b.decl.parent.parent.parent;
  return (
    b.writes.some((w) => chain(w, scope).some(isLoop)) ||
    b.writes.some((w, i) => b.writes.slice(i + 1).some((x) => !exclusive(w, x)))
  );
};
const count = (file) => {
  const all = file.bindings.filter(isReassigned);
  const parameters = all.filter((b) => b.kind === "parameter").length;
  return { all: all.length, parameters, variables: all.length - parameters };
};

// ── disable comments ───────────────────────────────────────────────────
const suppressed = (file, node) => {
  const lines = file.text.split("\n");
  const at = file.lineOf(node.getStart(file.sf)) - 1;
  const covers = (s) =>
    RULES.test(s) || /disable(?:-next-line|-line)?\s*(?:\*\/)?\s*$/u.test(s);
  if (/(?:eslint|oxlint)-disable-line/u.test(lines[at]) && covers(lines[at])) {
    return true;
  }
  // the comment lines right above: Biome and ESLint each want their own
  for (let i = at - 1; i >= 0 && /^\s*(?:\/\/|\/\*|\*)/u.test(lines[i]); i--) {
    if (
      /(?:eslint|oxlint)-disable-next-line|biome-ignore/u.test(lines[i]) &&
      covers(lines[i])
    ) {
      return true;
    }
  }
  const above = lines.slice(0, at).join("\n");
  const last = (re) =>
    [...above.matchAll(re)].filter((m) => covers(m[0])).at(-1)?.index ?? -1;
  return (
    last(
      /\/\*\s*(?:eslint|oxlint)-disable(?!-)[^*]*\*\/|\/\/\s*biome-ignore-all[^\n]*/gu
    ) > last(/\/\*\s*(?:eslint|oxlint)-enable[^*]*\*\//gu)
  );
};

// ── one parameter ──────────────────────────────────────────────────────
const sameFunction = (before, after, fn) => {
  const named = (file) => file.functions.filter((f) => f.name === fn.name);
  return named(after)[named(before).indexOf(fn)] ?? null;
};
const inside = (b, fn) => b.fn !== null && within(b.fn.node, fn.node);
const mentions = (file, node, target) => {
  let found = false;
  const look = (n) => {
    if (ts.isIdentifier(n) && file.bindingOf(n) === target) {
      found = true;
    }
    if (!found) {
      ts.forEachChild(n, look);
    }
  };
  look(node);
  return found;
};
const howCleared = (before, after, param) => {
  const fn = sameFunction(before, after, param.fn);
  if (!fn) {
    return { cleared: "restructured", why: "the function is gone" };
  }
  const now =
    after.bindings.find(
      (b) =>
        b.kind === "parameter" &&
        b.fn === fn &&
        b.index === param.index &&
        b.key === param.key
    ) ??
    // taken apart in the body instead of in the parameter list
    after.bindings.find(
      (b) =>
        b.kind !== "parameter" &&
        b.fn === fn &&
        param.key !== null &&
        b.key === param.key
    );
  if (!now) {
    return { cleared: "restructured", why: "the parameter is gone" };
  }
  if (
    now.kind !== "parameter" &&
    !(now.initial && ts.isIdentifier(l.strip(now.initial)))
  ) {
    return {
      by: now.name,
      cleared: "restructured",
      why: "a new function works it out",
    };
  }
  if (now.writes.length > 0) {
    if (now.kind !== "parameter") {
      return isReassigned(now)
        ? { by: now.name, cleared: "let copy" }
        : { by: now.name, cleared: "let, assigned once" };
    }
    const open = now.writes.filter((w) => !suppressed(after, w)).length;
    return open === 0
      ? { cleared: "suppressed" }
      : { cleared: "still reassigned", left: open };
  }
  const known = new Set(
    before.bindings
      .filter((b) => b.kind !== "parameter" && inside(b, param.fn))
      .map((b) => b.name)
  );
  const starts = (b) => {
    const from = b.initial ? [b.initial] : b.writes.map((w) => w.right ?? w);
    return from.some((x) => mentions(after, x, now));
  };
  const plainly = (b) =>
    b.initial !== null &&
    ts.isIdentifier(l.strip(b.initial)) &&
    after.bindingOf(l.strip(b.initial)) === now;
  const holders = after.bindings.filter(
    (b) =>
      b.kind !== "parameter" &&
      b !== now &&
      !b.inHead &&
      inside(b, fn) &&
      !known.has(b.name) &&
      starts(b)
  );
  const alike = (b) =>
    b.name.toLowerCase().includes((param.key ?? param.name).toLowerCase());
  const rank = (b) =>
    (plainly(b) && isReassigned(b) ? 4 : 0) +
    (alike(b) ? 2 : 0) +
    (b.kind === "const" ? 1 : 0);
  const [holder] = holders.sort((a, b) => rank(b) - rank(a));
  if (holder) {
    const cleared =
      holder.kind === "const"
        ? "new const"
        : isReassigned(holder)
          ? "let copy"
          : "let, assigned once";
    return { by: holder.name, cleared };
  }
  const text = (file, n) => (n ? l.flat(n.getText(file.sf)) : null);
  if (now.initial && text(after, now.initial) !== text(before, param.initial)) {
    return { cleared: "expression", how: "default parameter" };
  }
  const loops = (file, f) => {
    let n = 0;
    const look = (x) => {
      n += isLoop(x) ? 1 : 0;
      ts.forEachChild(x, look);
    };
    look(f.node);
    return n;
  };
  if (
    param.writes.some((w) => chain(w, param.fn.node).some(isLoop)) &&
    loops(after, fn) < loops(before, param.fn)
  ) {
    return { cleared: "restructured", why: "the loop is gone" };
  }
  const old = new Set(before.functions.map((f) => f.name));
  const helper = now.refs
    .map((id) => id.parent)
    .filter(ts.isCallExpression)
    .map((c) => c.expression.getText(after.sf))
    .find(
      (name) => !old.has(name) && after.functions.some((f) => f.name === name)
    );
  return helper
    ? {
        by: helper,
        cleared: "restructured",
        why: "a new function works it out",
      }
    : { cleared: "expression", how: "worked out where it's used" };
};

const clearing = (rel, beforeText, afterText) => {
  const before = readFile(rel, beforeText);
  const after = readFile(rel, afterText);
  return {
    names: { after: count(after), before: count(before) },
    parameters: before.bindings
      .filter((b) => b.kind === "parameter" && b.writes.length > 0)
      .map((b) => ({
        fn: b.fn.name,
        parameter: b.name,
        line: b.line,
        assignments: b.writes.length,
        ...howCleared(before, after, b),
      })),
  };
};

if (require.main === module) {
  const [, , a, b] = process.argv;
  console.log(
    JSON.stringify(
      clearing(basename(a), readFileSync(a, "utf8"), readFileSync(b, "utf8")),
      null,
      2
    )
  );
}

module.exports = { clearing, readFile, suppressed };
