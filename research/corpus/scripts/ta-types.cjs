// Item 5, the part TypeScript can answer: what an assertion about a boolean is handed.
//
// For every `expect(x)` with toBe(true), toBe(false), toBeTruthy() or toBeFalsy() in a Vitest or Jest
// test file, the declared type of `x`, from a program built with the repo's own compiler options
// (swe-types.cjs) and its test files as roots.
//
// Nothing is installed in the clones and six of them hold only their test files, so many types don't
// resolve. Those rows keep what the expression alone shows: a comparison, a negation or a method that
// always gives a boolean (`includes`, `has`, `existsSync`), or one that never does (`querySelector`,
// `getByText`, `find`), looked up through one variable where the test keeps it in one. What's left is
// "unresolved".
//
// Usage: node research/corpus/scripts/ta-types.cjs [--repos zod] [--jobs 3]
// Writes out/test-assertions/types.<repo>.jsonl. Needs ta-inventory.cjs first.
"use strict";

const { spawn } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./ta-lib.cjs");
const types = require("./swe-types.cjs");

const { ts } = l;
const F = ts.TypeFlags;

const BOOLEAN_CALL =
  /^(?:includes|startsWith|endsWith|has|hasOwn|hasOwnProperty|some|every|test|existsSync|pathExists|isArray|isFile|isDirectory|isInteger|isFinite|isSafeInteger|isNaN|Boolean|equals|isEqual|matches|contains|is[A-Z]\w*|has[A-Z]\w*|should[A-Z]\w*|can[A-Z]\w*|are[A-Z]\w*|supports[A-Z]\w*)$/u;
const OTHER_CALL =
  /^(?:querySelector|querySelectorAll|getElementById|closest|find|findLast|match|exec|getAttribute|get|getItem|join|toString|trim|text|textContent|stringify|(?:get|query|find)(?:All)?By\w+|elementBy\w+)$/u;
// The DOM's own boolean properties.
const BOOLEAN_PROPERTY =
  /^(?:checked|indeterminate|disabled|defaultPrevented|hidden|selected|required|readOnly|multiple|isConnected)$/u;
// What `const x = …` or `let x = …` gave the variable, in the nearest block around the use.
const declaredAs = (id) => {
  for (let n = id.parent; n; n = n.parent) {
    if (ts.isBlock(n) || ts.isSourceFile(n)) {
      for (const s of n.statements) {
        if (ts.isVariableStatement(s)) {
          const d = s.declarationList.declarations.find(
            (x) => ts.isIdentifier(x.name) && x.name.text === id.text
          );
          if (d) {
            return d.initializer ?? null;
          }
        }
      }
    }
  }
  return null;
};
const bySyntax = (node, hops = 1) => {
  const n = l.unwrap(node);
  const k = l.receivedKind(n);
  if (["comparison", "negation"].includes(k)) {
    return "boolean";
  }
  if (
    n.kind === ts.SyntaxKind.TrueKeyword ||
    n.kind === ts.SyntaxKind.FalseKeyword
  ) {
    return "boolean";
  }
  if (ts.isAwaitExpression(n)) {
    return bySyntax(n.expression, hops);
  }
  if (ts.isIdentifier(n) && hops > 0) {
    const from = declaredAs(n);
    return from ? bySyntax(from, hops - 1) : null;
  }
  if (
    ts.isBinaryExpression(n) &&
    n.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
  ) {
    return bySyntax(n.right, hops);
  }
  if (ts.isCallExpression(n)) {
    const name = ts.isPropertyAccessExpression(n.expression)
      ? n.expression.name.text
      : ts.isIdentifier(n.expression)
        ? n.expression.text
        : "";
    // `a?.has(b)` is undefined when there is no `a`
    const optional = Boolean(n.flags & ts.NodeFlags.OptionalChain);
    if (BOOLEAN_CALL.test(name)) {
      return optional ? "boolean or missing" : "boolean";
    }
    if (OTHER_CALL.test(name)) {
      return "not boolean";
    }
  }
  if (ts.isPropertyAccessExpression(n)) {
    if (n.name.text === "length") {
      return "not boolean";
    }
    if (
      /^(?:is|has|should|can)[A-Z]/u.test(n.name.text) ||
      BOOLEAN_PROPERTY.test(n.name.text)
    ) {
      return "boolean";
    }
  }
  return null;
};

const describe = (checker, type) => {
  const parts = new Set();
  let error = false;
  const visit = (t) => {
    if (t.flags & F.Any) {
      parts.add("any");
      error ||= t.intrinsicName === "error";
      return;
    }
    if (t.flags & F.Unknown) {
      parts.add("unknown");
      return;
    }
    if (t.isUnion()) {
      t.types.forEach(visit);
      return;
    }
    if (
      t.flags &
      (F.TypeParameter | F.IndexedAccess | F.Conditional | F.Substitution)
    ) {
      const c = checker.getBaseConstraintOfType(t);
      if (!c || c === t) {
        parts.add("unknown");
      } else {
        visit(c);
      }
      return;
    }
    if (t.flags & F.BooleanLike) {
      parts.add("boolean");
    } else if (t.flags & (F.Null | F.Undefined | F.Void)) {
      parts.add("missing");
    } else if (checker.getPropertyOfType(t, "then")) {
      parts.add("promise");
    } else if (t.flags & F.StringLike) {
      parts.add("string");
    } else if (t.flags & (F.NumberLike | F.BigIntLike)) {
      parts.add("number");
    } else {
      parts.add("object");
    }
  };
  visit(type);
  return { error, parts: [...parts].sort() };
};
const classOf = (parts) => {
  if (parts.includes("any") || parts.includes("unknown")) {
    return parts.includes("any") ? "any" : "unknown";
  }
  if (parts.includes("promise")) {
    return "promise";
  }
  const rest = parts.filter((p) => p !== "missing");
  if (rest.length === 1 && rest[0] === "boolean") {
    return parts.length === 1 ? "boolean" : "boolean or missing";
  }
  if (rest.includes("boolean")) {
    return "boolean or something else";
  }
  return rest.length === 0 ? "missing" : "not boolean";
};
// "toBe(true)", "toBeTruthy" and so on, or null.
const askOf = (matcher, args, mods) => {
  const not = mods.includes("not");
  if (["toBeTruthy", "toBeFalsy"].includes(matcher)) {
    return `${not ? "not." : ""}${matcher}`;
  }
  if (
    ["toBe", "toEqual", "toStrictEqual"].includes(matcher) &&
    args.length === 1
  ) {
    const a = l.unwrap(args[0]);
    if (
      a.kind === ts.SyntaxKind.TrueKeyword ||
      a.kind === ts.SyntaxKind.FalseKeyword
    ) {
      return `${not ? "not." : ""}${matcher}(${a.getText()})`;
    }
  }
  return null;
};
// The matcher call around an `expect(...)`: its modifiers, matcher and arguments.
const chainOf = (call) => {
  const mods = [];
  let n = call;
  while (n.parent) {
    const p = n.parent;
    if (ts.isPropertyAccessExpression(p) && p.expression === n) {
      if (ts.isCallExpression(p.parent) && p.parent.expression === p) {
        return {
          args: [...p.parent.arguments],
          matcher: p.name.text,
          mods,
          node: p.parent,
        };
      }
      mods.push(p.name.text);
      n = p;
    } else if (ts.isParenthesizedExpression(p) || ts.isNonNullExpression(p)) {
      n = p;
    } else {
      return null;
    }
  }
  return null;
};
const sitesOf = (sf) => {
  const out = [];
  const visit = (n) => {
    if (
      ts.isCallExpression(n) &&
      ts.isIdentifier(n.expression) &&
      n.expression.text === "expect" &&
      n.arguments.length > 0
    ) {
      const c = chainOf(n);
      const ask = c && askOf(c.matcher, c.args, c.mods);
      if (ask) {
        out.push({ ask, c, received: n.arguments[0], start: n.getStart(sf) });
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
};

// The program holds only the files with a site: resolving every import in Next.js's tests took over ten minutes.
const SITE = /\(\s*(?:true|false)\s*,?\s*\)|toBeTruthy|toBeFalsy/u;
const worker = (name) => {
  const root = l.rootOf(name);
  const files = l
    .readJson(join(l.OUT_DIR, `files.${name}.json`))
    .files.filter((f) => ["vitest", "jest"].includes(f.runner))
    .map((f) => f.file)
    .filter((f) => SITE.test(readFileSync(join(root, f), "utf8")));
  const build = (overlay) =>
    types.buildProgram(name, {
      extraOptions: { allowJs: true, checkJs: false },
      overlay,
      roots: files,
    });
  let built = build(null);
  // Next.js's CommonJS entry points (packages/next/server.js) and vendored bundles stall the checker,
  // so they are read as empty and what they export counts as unresolved.
  const vendored = built.program
    .getSourceFiles()
    .map((f) => f.fileName)
    .filter(
      (f) =>
        f.startsWith(root) &&
        /\/compiled\/.*\.[cm]?js$|\/packages\/next\/[\w-]+\.js$/u.test(f)
    );
  if (vendored.length > 0) {
    built = build(new Map(vendored.map((f) => [f, "export {};\n"])));
  }
  const checker = built.program.getTypeChecker();
  const rows = [];
  let missing = 0;
  for (const file of files) {
    const sf = built.program.getSourceFile(join(root, file));
    if (!sf) {
      missing += 1;
      continue;
    }
    for (const s of sitesOf(sf)) {
      const d = describe(checker, checker.getTypeAtLocation(s.received));
      const cls = classOf(d.parts);
      const syntax = bySyntax(s.received);
      const open = ["any", "unknown"].includes(cls);
      rows.push({
        ask: s.ask,
        // the type where there is one, otherwise what the expression shows
        cls: open ? (syntax ?? "unresolved") : cls,
        declared: cls,
        file,
        from: open ? (syntax ? "syntax" : "none") : "type",
        line: sf.getLineAndCharacterOfPosition(s.start).line + 1,
        mods: s.c.mods,
        parts: d.parts,
        received: s.received.getText(sf).replaceAll(/\s+/gu, " ").slice(0, 160),
        repo: name,
        start: s.start,
      });
    }
  }
  l.writeJsonl(join(l.OUT_DIR, `types.${name}.jsonl`), rows);
  console.log(
    name,
    rows.length,
    "sites",
    missing,
    "files not in the program",
    JSON.stringify(built.resolution()),
    JSON.stringify(l.countBy(rows, (r) => `${r.cls} (${r.from})`))
  );
};

const main = async () => {
  const one = l.arg("worker", null);
  if (one) {
    worker(one);
    return;
  }
  const queue = [...l.selectedRepos(l.EXTERNAL)];
  const next = async () => {
    const name = queue.shift();
    if (!name) {
      return;
    }
    await new Promise((res, rej) => {
      spawn(
        process.execPath,
        ["--max-old-space-size=6000", __filename, "--worker", name],
        {
          stdio: ["ignore", "inherit", "inherit"],
        }
      ).on("exit", (code) =>
        code === 0 ? res() : rej(new Error(`${name} exited ${code}`))
      );
    });
    await next();
  };
  await Promise.all(Array.from({ length: Number(l.arg("jobs", 3)) }, next));
};

module.exports = { askOf, bySyntax, chainOf, sitesOf };
if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
