// What a reader meets in one version of a function, for round seven of the prompt-revision topic: how
// long it is, how many decisions it holds, how many ternaries sit inside another, and whether a `const`
// object is given new property values later, which would move a reassignment to a property.
//
//   shapeOf(text, fn)
//     functionLines   the lines of `fn`, signature included
//     fileLines       the lines of the file, so that code moved to a helper still counts
//     functions       the file's named functions and function-valued consts, `fn` included
//     ifs, ternaries  in the whole file
//     decisions       ifs, ternaries, `&&`, `||` and `??` in the whole file
//     nestedTernaries ternaries inside another ternary, with no function in between
//     propertyWrites  assignments to a property of a `const` declared in the file (`state.src = …`)
//
// It counts syntax. Whether the result is easier to follow is read by hand.
"use strict";

const { ts } = require("../../../../corpus/scripts/pr-lib.cjs");

const K = ts.SyntaxKind;
const LOGICAL = new Set([
  K.AmpersandAmpersandToken,
  K.BarBarToken,
  K.QuestionQuestionToken,
]);

const nameOf = (node) => {
  if (ts.isFunctionDeclaration(node)) {
    return node.name?.text ?? null;
  }
  return ts.isVariableDeclaration(node.parent) &&
    ts.isIdentifier(node.parent.name)
    ? node.parent.name.text
    : null;
};
const insideTernary = (node) => {
  for (let n = node.parent; n && !ts.isFunctionLike(n); n = n.parent) {
    if (ts.isConditionalExpression(n)) {
      return true;
    }
  }
  return false;
};
/** The name a property chain starts from: `state` in `state.a.b`. */
const rootOf = (node) => {
  let n = node;
  while (
    ts.isPropertyAccessExpression(n) ||
    ts.isElementAccessExpression(n) ||
    ts.isNonNullExpression(n) ||
    ts.isParenthesizedExpression(n)
  ) {
    n = n.expression;
  }
  return ts.isIdentifier(n) ? n.text : null;
};

function shapeOf(text, fn) {
  const sf = ts.createSourceFile("a.ts", text, ts.ScriptTarget.Latest, true);
  const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
  const out = {
    decisions: 0,
    fileLines: text.trimEnd().split("\n").length,
    functionLines: null,
    functions: [],
    ifs: 0,
    nestedTernaries: 0,
    propertyWrites: [],
    ternaries: 0,
  };
  const consts = new Set();
  const writes = [];
  const visit = (n) => {
    if (ts.isIfStatement(n)) {
      out.ifs++;
      out.decisions++;
    }
    if (ts.isConditionalExpression(n)) {
      out.ternaries++;
      out.decisions++;
      if (insideTernary(n)) {
        out.nestedTernaries++;
      }
    }
    if (ts.isBinaryExpression(n)) {
      const op = n.operatorToken.kind;
      if (LOGICAL.has(op)) {
        out.decisions++;
      }
      if (
        op >= K.FirstAssignment &&
        op <= K.LastAssignment &&
        !ts.isIdentifier(n.left)
      ) {
        writes.push({ line: lineOf(n.getStart(sf)), root: rootOf(n.left) });
      }
    }
    if (
      ts.isVariableDeclaration(n) &&
      ts.isIdentifier(n.name) &&
      n.parent.flags & ts.NodeFlags.Const
    ) {
      consts.add(n.name.text);
    }
    if (
      ts.isFunctionDeclaration(n) ||
      ts.isArrowFunction(n) ||
      ts.isFunctionExpression(n)
    ) {
      const name = nameOf(n);
      if (name) {
        out.functions.push(name);
      }
      if (name === fn) {
        out.functionLines = lineOf(n.end) - lineOf(n.getStart(sf)) + 1;
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  out.propertyWrites = writes.filter((w) => consts.has(w.root));
  return out;
}

module.exports = { shapeOf };
