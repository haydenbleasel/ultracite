// What holds a value that a loop moves along, in one version of a file, for round eight of the
// prompt-revision topic. `movingOf(before, after)` compares two versions and says what's new:
//
//   selfCalling   functions and methods that call themselves
//   lets          `let`s added, with how often each is written inside a loop and outside one, and
//                 whether it's in a `for` head
//   consts        `const`s added, by function
//   objectWrites  new values given to a property of a local `const` (`state.left -= …`)
//   parameters    parameters still given a new value
//   functions     functions and methods added
//
// It counts syntax. Whether a name says that the value moves is read by hand.
"use strict";

const { ts } = require("../../../../corpus/scripts/pr-lib.cjs");

const K = ts.SyntaxKind;
const isLoop = (n) =>
  ts.isIterationStatement(n, /* lookInLabeledStatements */ false);
const isNamedFunction = (n) =>
  ((ts.isMethodDeclaration(n) || ts.isFunctionDeclaration(n)) && n.name) ||
  ((ts.isArrowFunction(n) || ts.isFunctionExpression(n)) &&
    ts.isVariableDeclaration(n.parent) &&
    ts.isIdentifier(n.parent.name));
const nameOf = (n) => (n.name ?? n.parent.name).text;
const isWrite = (n) =>
  (ts.isBinaryExpression(n) &&
    n.operatorToken.kind >= K.FirstAssignment &&
    n.operatorToken.kind <= K.LastAssignment) ||
  ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) &&
    (n.operator === K.PlusPlusToken || n.operator === K.MinusMinusToken));
const rootOf = (node) => {
  let n = node;
  while (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) {
    n = n.expression;
  }
  return ts.isIdentifier(n) ? n.text : null;
};

/** Every named function of a file, with what it declares, writes and calls. */
function read(text) {
  const sf = ts.createSourceFile("a.ts", text, ts.ScriptTarget.Latest, true);
  const functions = new Map();
  const visit = (n, fn, loops) => {
    let [f, inside] = [fn, loops];
    if (isNamedFunction(n)) {
      f = {
        calls: new Set(),
        consts: [],
        lets: [],
        parameters: n.parameters
          .map((p) => (ts.isIdentifier(p.name) ? p.name.text : null))
          .filter(Boolean),
        writes: [],
      };
      functions.set(nameOf(n), f);
      inside = 0;
    } else if (isLoop(n)) {
      inside += 1;
    }
    if (f && ts.isVariableDeclaration(n) && ts.isIdentifier(n.name)) {
      const isConst = Boolean(n.parent.flags & ts.NodeFlags.Const);
      (isConst ? f.consts : f.lets).push({
        inHead: ts.isForStatement(n.parent.parent),
        name: n.name.text,
      });
    }
    if (f && isWrite(n)) {
      const target = ts.isBinaryExpression(n) ? n.left : n.operand;
      f.writes.push({
        inLoop: inside > 0,
        name: ts.isIdentifier(target) ? target.text : null,
        root: ts.isIdentifier(target) ? null : rootOf(target),
        text: target.getText(sf),
      });
    }
    if (f && ts.isCallExpression(n)) {
      f.calls.add(
        ts.isPropertyAccessExpression(n.expression)
          ? n.expression.expression.kind === K.ThisKeyword
            ? n.expression.name.text
            : null
          : ts.isIdentifier(n.expression)
            ? n.expression.text
            : null
      );
    }
    ts.forEachChild(n, (c) => visit(c, f, inside));
  };
  visit(sf, null, 0);
  return functions;
}

function movingOf(before, after) {
  const [was, now] = [read(before), read(after)];
  const out = {
    consts: [],
    functions: [...now.keys()].filter((name) => !was.has(name)),
    lets: [],
    objectWrites: [],
    parameters: [],
    selfCalling: [],
  };
  for (const [fn, f] of now) {
    const old = was.get(fn);
    if (f.calls.has(fn) && !old?.calls.has(fn)) {
      out.selfCalling.push(fn);
    }
    for (const v of f.lets) {
      if (old?.lets.some((x) => x.name === v.name)) {
        continue;
      }
      const writes = f.writes.filter((w) => w.name === v.name);
      out.lets.push({
        fn,
        ...v,
        inLoop: writes.filter((w) => w.inLoop).length,
        outsideLoop: writes.filter((w) => !w.inLoop).length,
      });
    }
    for (const v of f.consts) {
      if (!old?.consts.some((x) => x.name === v.name)) {
        out.consts.push({ fn, name: v.name });
      }
    }
    for (const w of f.writes) {
      if (w.name && f.parameters.includes(w.name)) {
        out.parameters.push({ fn, name: w.name });
      }
      if (w.root && f.consts.some((x) => x.name === w.root)) {
        out.objectWrites.push({ fn, target: w.text });
      }
    }
  }
  return out;
}

module.exports = { movingOf };
