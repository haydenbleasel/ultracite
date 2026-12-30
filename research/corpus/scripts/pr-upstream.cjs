// Where the three implementations differ, one function per case: what the rule reports at its default
// and with property checks on. `expected` is what the case does, whatever a linter says about it.
//
// Usage: PR_TMP=<scratch> node research/corpus/scripts/pr-upstream.cjs [--print]
// Writes results/param-reassign/upstream.json
"use strict";

const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./pr-lib.cjs");
const { NAME, lintAll } = require("./pr-presets.cjs");

const { ts } = l;
const isAssignment = (n) =>
  n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
  n.operatorToken.kind <= ts.SyntaxKind.LastAssignment;
const parsedFiles = new Map();
const parsed = (repo, file, text) => {
  const k = `${repo}/${file}`;
  if (!parsedFiles.has(k)) {
    parsedFiles.set(k, l.parse(file, text));
  }
  return parsedFiles.get(k);
};
const LINTERS = ["oxlint", "eslint", "biome"];
// [what it shows, code, "reassigns" | "changes" | "neither"]
const CASES = [
  [
    "a destructured parameter",
    "export function f({ q }) { q = 1; return q; }",
    "reassigns",
  ],
  [
    "an array-destructured parameter",
    "export function f([q]) { q = 1; return q; }",
    "reassigns",
  ],
  [
    "a destructured rest",
    "export function f({ a, ...rest }) { rest = a; return rest; }",
    "reassigns",
  ],
  [
    "a destructured parameter with a default",
    "export function f({ q = 1 }) { q = 2; return q; }",
    "reassigns",
  ],
  [
    "a rest parameter",
    "export function f(...p) { p = []; return p; }",
    "reassigns",
  ],
  [
    "an arrow without parentheses",
    "export const f = p => { p = 1; return p; };",
    "reassigns",
  ],
  ["a statement of its own", "export function f(p) { p.a = 1; }", "changes"],
  [
    "an arrow without parentheses, property",
    "export const f = p => { p.a = 1; };",
    "changes",
  ],
  ["returned", "export function f(p) { return (p.a = 1); }", "changes"],
  ["an arrow's body", "export const f = (p) => (p.a = 1);", "changes"],
  ["the right of ||", "export function f(p) { p.a || (p.a = 1); }", "changes"],
  [
    "a variable's initialiser",
    "export function f(p) { const x = (p.a = 1); return x; }",
    "changes",
  ],
  ["two levels down", "export function f(p) { p.a.b = 1; }", "changes"],
  ["three levels down", "export function f(p) { p.a.b.c = 1; }", "changes"],
  [
    "through a computed key",
    "export function f(p, k) { p[k].a = 1; }",
    "changes",
  ],
  ["an update", "export function f(p) { p.a++; }", "changes"],
  ["delete", "export function f(p) { delete p.a; }", "changes"],
  ["a pattern", "export function f(p, o) { ({ a: p.a } = o); }", "changes"],
  [
    "a loop's head",
    "export function f(p, o) { for (p.a of o) { console.log(p); } }",
    "changes",
  ],
  [
    "a cast",
    "export function f(p: unknown) { (p as { a: number }).a = 1; }",
    "changes",
  ],
  [
    "a non-null assertion",
    "export function f(p?: { a: number }) { p!.a = 1; }",
    "changes",
  ],
  [
    "a destructured parameter's property",
    "export function f({ q }) { q.a = 1; }",
    "changes",
  ],
  [
    "a rest parameter's item",
    "export function f(...p) { p[0] = 1; }",
    "neither",
  ],
  [
    "the right side reads it once",
    "export function f(p) { p.n = p.n + 1; }",
    "changes",
  ],
  [
    "the right side reads it twice",
    "export function f(p) { p.n = p.n + p.m; }",
    "changes",
  ],
  [
    "a default in a pattern",
    "export function f(p, o) { let x; ({ x = p } = o); return x; }",
    "neither",
  ],
  [
    "a property in a pattern's default",
    "export function f(p, o) { let x; ({ x = p.y } = o); return x; }",
    "neither",
  ],
  [
    "a default in an array pattern",
    "export function f(p, o) { let x; [x = p] = o; return x; }",
    "neither",
  ],
  [
    "a key in a pattern",
    "export function f(p, o) { let x; ({ [p.k]: x } = o); return x; }",
    "neither",
  ],
  ["a key", "export function f(p, o) { o.x[p.k] = 1; }", "changes"],
  [
    "what a call returned",
    "export function f(p) { p.get().a = 1; }",
    "neither",
  ],
  ["what new made", "export function f(p) { new p.Thing().a = 1; }", "neither"],
  [
    "a copy under the parameter's name",
    "export function f(p) { p = { ...p }; p.a = 1; return p; }",
    "reassigns",
  ],
  [
    "a class field in the function",
    "export function f(p) { class A { p = 1; } return [A, p]; }",
    "neither",
  ],
  [
    "a redeclared var",
    "export function f(p) { var p = 1; return p; }",
    "reassigns",
  ],
];
// Why Biome says nothing where Oxlint and ESLint do, over the whole corpus: the first class that fits.
const biomeMisses = () => {
  const events = l
    .readJsonl(join(l.OUT_DIR, "events.jsonl"))
    .filter((e) => e.group === "source" && l.EXTERNAL.includes(e.repo));
  const lines = (linter, variant) =>
    new Set(
      l
        .readJsonl(join(l.OUT_DIR, "reports.jsonl"))
        .filter(
          (r) =>
            r.linter === linter &&
            r.variant === variant &&
            r.mode === "raw" &&
            r.group === "source"
        )
        .map((r) => `${r.repo}|${r.file}|${r.line}`)
    );
  const key = (e) => `${e.repo}|${e.file}|${e.line}`;
  const classOf = (e) => {
    if (e.destructured) {
      return "a destructured parameter";
    }
    if (e.kind === "reassign") {
      return "something else";
    }
    if (e.form === "delete" || e.form === "update") {
      return e.form;
    }
    if (e.form === "destructuring" || e.form === "loop head") {
      return "a pattern or a loop's head";
    }
    const source = readFileSync(join(l.rootOf(e.repo), e.file), "utf8");
    const sf = parsed(e.repo, e.file, source);
    // the innermost assignment that starts where the write does
    let assignment = null;
    const find = (n) => {
      if (n.getStart(sf) > e.at || n.end <= e.at) {
        return;
      }
      if (
        ts.isBinaryExpression(n) &&
        isAssignment(n) &&
        n.left.getStart(sf) <= e.at &&
        n.left.end >= e.at
      ) {
        assignment = n;
      }
      ts.forEachChild(n, find);
    };
    find(sf);
    const target = assignment?.left.getText(sf) ?? "";
    if (/^\(|!\.|!\[|\)\.|\)!/u.test(target)) {
      return "a cast or a non-null assertion";
    }
    if (assignment && !ts.isExpressionStatement(assignment.parent)) {
      return "not a statement of its own";
    }
    if ((target.match(/\.|\[/gu) ?? []).length > 1) {
      return "more than two levels down, or through a computed key";
    }
    return "something else";
  };
  const oxlint = {
    default: lines("oxlint", "default"),
    props: lines("oxlint", "props"),
  };
  const biome = {
    default: lines("biome", "default"),
    props: lines("biome", "props"),
  };
  const missed = events.filter((e) => {
    const set = e.kind === "reassign" ? "default" : "props";
    return (
      oxlint[set].has(key(e)) &&
      !biome[set].has(key(e)) &&
      !(e.kind === "change" && (e.via || e.fresh || e.maybe))
    );
  });
  const by = (kind) =>
    l.countBy(
      missed.filter((e) => e.kind === kind),
      classOf
    );
  return {
    unit: "places on a line that Oxlint reports and Biome doesn't, leaving out changes to an object the function made. A line that also reassigns an ordinary parameter counts as reported.",
    reassigned: by("reassign"),
    changed: by("change"),
  };
};
(async () => {
  // each case in a file of its own, so that one name can be used throughout
  const files = new Map(
    CASES.map(([, code], i) => [
      `case-${String(i + 1).padStart(2, "0")}.ts`,
      `${code}\n`,
    ])
  );
  const rows = await lintAll("upstream", files, { presets: false });
  const list = CASES.map(([what, code, does], i) => {
    const file = `case-${String(i + 1).padStart(2, "0")}.ts`;
    const n = (linter, set) =>
      rows.filter(
        (r) =>
          r.file === file &&
          r.linter === linter &&
          r.set === set &&
          r.rule === NAME[linter]
      ).length;
    return {
      what,
      code,
      does,
      reports: Object.fromEntries(
        LINTERS.map((x) => [
          x,
          { default: n(x, "default"), props: n(x, "props") },
        ])
      ),
    };
  });
  const wrong = list
    .map((c) => {
      const bad = [];
      for (const x of LINTERS) {
        const r = c.reports[x];
        const want =
          c.does === "reassigns"
            ? ["default", 1]
            : ["props", c.does === "changes" ? 1 : 0];
        if (r[want[0]] === 0 && want[1] === 1) {
          bad.push(`${x} misses it`);
        } else if (r[want[0]] > 0 && want[1] === 0) {
          bad.push(`${x} reports it`);
        } else if (c.does === "changes" && r.props > 1) {
          bad.push(`${x} reports it ${r.props} times`);
        }
      }
      return { ...c, bad };
    })
    .filter((c) => c.bad.length > 0);
  l.writeJson(join(l.RESULTS_DIR, "upstream.json"), {
    generated: l.GENERATED,
    tools: l.toolVersions(),
    biomeMisses: biomeMisses(),
    cases: list,
    wrong: wrong.map(({ bad, code, what }) => ({ what, code, bad })),
  });
  if (l.flag("print")) {
    console.log(l.readJson(join(l.RESULTS_DIR, "upstream.json")).biomeMisses);
    for (const c of list) {
      console.log(
        c.does.padEnd(9),
        c.what.padEnd(40),
        LINTERS.map(
          (x) => `${c.reports[x].default}/${c.reports[x].props}`
        ).join("  ")
      );
    }
  }
})();
