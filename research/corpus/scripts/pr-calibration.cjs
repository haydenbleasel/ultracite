// Item 10: small functions that give a parameter a new value, change the object it points at, or do
// something that only looks like either. Each is run, and the caller's arguments are compared with a
// copy taken before the call; each is linted by the rule alone at the default, with property checks
// on and with Airbnb's exempt names, and by Ultracite's whole core and react presets.
//
// Usage: PR_TMP=<scratch> node research/corpus/scripts/pr-calibration.cjs
// Writes results/param-reassign/calibration.json
"use strict";

const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./pr-lib.cjs");
const { NAME, lintAll } = require("./pr-presets.cjs");

const { ts } = l;
const DIR = join(l.CALIBRATION_DIR, "cases");
const CALLS = require(join(DIR, "calls.cjs"));
const LINTERS = ["oxlint", "eslint", "biome"];

// What the caller can read of a value, whatever it's made of.
const snap = (v, seen = new Map()) => {
  if (v === null || typeof v !== "object") {
    return typeof v === "function" ? "function" : `${typeof v} ${String(v)}`;
  }
  if (seen.has(v)) {
    return `same as ${seen.get(v)}`;
  }
  seen.set(v, seen.size);
  if (v instanceof Date) {
    return `date ${v.getTime()}`;
  }
  if (v instanceof Map || v instanceof Headers) {
    return { entries: [...v].map((e) => snap(e, seen)) };
  }
  if (v instanceof Set) {
    return { items: [...v].map((e) => snap(e, seen)) };
  }
  if (typeof v.next === "function") {
    return "iterator";
  }
  return {
    keys: Object.fromEntries(
      Reflect.ownKeys(v).map((k) => [String(k), snap(v[k], seen)])
    ),
  };
};
const load = (rel) => {
  const text = readFileSync(join(DIR, rel), "utf8");
  const mod = { exports: {} };
  if (rel.endsWith(".cjs")) {
    // as a script file would run: not strict
    new Function("module", "exports", text)(mod, mod.exports);
    return { exports: mod.exports, text };
  }
  const js = ts.transpileModule(text, {
    compilerOptions: {
      jsx: ts.JsxEmit.React,
      jsxFactory: "h",
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2023,
    },
    fileName: rel,
  }).outputText;
  if (!/^"use strict"/u.test(js)) {
    throw new Error(`${rel} isn't strict`);
  }
  new Function("module", "exports", "h", js)(mod, mod.exports, () => null);
  return { exports: mod.exports, text };
};
// The lines each named function covers.
const rangesOf = (rel, text) => {
  const sf = l.parse(rel, text);
  const out = new Map();
  const line = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
  const add = (name, node) =>
    out.set(name, { from: line(node.getStart(sf)), node, to: line(node.end) });
  const visit = (node, cls) => {
    if (ts.isFunctionDeclaration(node) && node.name) {
      add(node.name.text, node);
    } else if (ts.isClassDeclaration(node)) {
      node.members.forEach((m) => visit(m, node.name.text));
      return;
    } else if (ts.isConstructorDeclaration(node)) {
      add(`${cls} constructor`, node);
    } else if (
      (ts.isMethodDeclaration(node) || ts.isSetAccessor(node)) &&
      cls
    ) {
      add(`${cls}.${node.name.text}`, node);
    } else if (
      ts.isVariableDeclaration(node) &&
      node.initializer &&
      l.isFn(node.initializer)
    ) {
      add(node.name.text, node);
    }
    if (ts.isVariableStatement(node)) {
      node.declarationList.declarations.forEach((d) => visit(d, cls));
    }
  };
  ts.forEachChild(sf, (n) => visit(n, null));
  return out;
};
const callerCanTell = (call, exports_, name) => {
  const args = call.args();
  const see = call.see ?? ((a) => a);
  const before = JSON.stringify(snap(see(args, false)));
  const log = console.log;
  console.log = () => {};
  let result;
  try {
    result = call.run ? call.run(exports_, args) : exports_[name](...args);
  } finally {
    console.log = log;
  }
  const after = JSON.stringify(snap(see(args, true)));
  return { result: snap(result), tells: before !== after };
};
// The preset rules that have something to say about new values and changes. The rest (names, types,
// unused variables) would report the case whatever it did, and is kept under `presetsOther`.
const ABOUT =
  /^(?:no-param-reassign|noParameterAssign|prefer-const|useConst|no-ex-assign|noCatchAssign|no-redeclare|noRedeclare|(?:typescript\/|@typescript-eslint\/)no-redeclare|no-var|noVar|prefer-object-spread|useObjectSpread|noDelete|(?:typescript\/|@typescript-eslint\/)no-dynamic-delete|unicorn\/no-array-(?:sort|reverse|front-mutation|fill-with-reference-type)|unicorn\/(?:no-delete-array-element|prefer-spread|prefer-structured-clone|prefer-map-from-entries|no-array-push-push|prefer-single-call)|oxc\/no-map-spread|react(?:-hooks)?\/(?:immutability|globals|refs|purity)|react-hooks\/.+|prefer-rest-params|noArguments|no-multi-assign|no-plusplus|operator-assignment|logical-assignment-operators)$/u;

(async () => {
  const texts = new Map(
    Object.keys(CALLS).map((rel) => [rel, readFileSync(join(DIR, rel), "utf8")])
  );
  const rows = await lintAll("calibration", texts, { names: true });
  const cases = [];
  for (const [rel, calls] of Object.entries(CALLS)) {
    const mod = load(rel);
    const ranges = rangesOf(rel, mod.text);
    for (const name of ranges.keys()) {
      if (!calls[name]) {
        throw new Error(`${rel}: ${name} has no call`);
      }
    }
    const lines = mod.text.split("\n");
    for (const [name, call] of Object.entries(calls)) {
      const range = ranges.get(name);
      if (!range) {
        throw new Error(`${rel}: no function called ${name}`);
      }
      const at =
        lines.findIndex(
          (x, i) => i + 1 >= range.from && i < range.to && x.includes(call.at)
        ) + 1;
      if (at === 0) {
        throw new Error(`${rel}: ${name} doesn't contain ${call.at}`);
      }
      const mine = rows.filter(
        (r) => r.file === rel && r.line >= range.from && r.line <= range.to
      );
      const reports = {};
      const elsewhere = {};
      const presets = {};
      const presetsOther = {};
      for (const linter of LINTERS) {
        reports[linter] = {};
        for (const set of Object.keys(l.VARIANTS)) {
          if (linter === "biome" && set.includes("Airbnb")) {
            continue;
          }
          const hits = mine.filter(
            (r) =>
              r.linter === linter && r.set === set && r.rule === NAME[linter]
          );
          reports[linter][set] = hits.some((r) => r.line === at);
          if (hits.some((r) => r.line !== at)) {
            (elsewhere[linter] ??= {})[set] = hits
              .filter((r) => r.line !== at)
              .map((r) => lines[r.line - 1].trim());
          }
        }
        const own = [
          ...new Set(
            mine
              .filter((r) => r.linter === linter && r.set === "presets")
              .map((r) => r.rule)
          ),
        ].sort();
        presets[linter] = own.filter((r) => ABOUT.test(r));
        presetsOther[linter] = own.filter((r) => !ABOUT.test(r));
      }
      const ran = callerCanTell(call, mod.exports, name);
      cases.push({
        name,
        file: rel,
        kind: call.kind,
        line: at,
        code: lines.slice(range.from - 1, range.to).join("\n"),
        at: lines[at - 1].trim(),
        callerCanTell: ran.tells,
        reports,
        ...(Object.keys(elsewhere).length > 0 ? { elsewhere } : {}),
        presets,
        presetsOther,
      });
    }
  }
  const main = cases.filter(
    (c) => c.file !== "names.ts" && c.file !== "components.tsx"
  );
  const table = {};
  for (const linter of LINTERS) {
    table[linter] = {};
    for (const set of ["default", "props"]) {
      const cell = (tells, reported) =>
        main
          .filter(
            (c) =>
              c.callerCanTell === tells && c.reports[linter][set] === reported
          )
          .map((c) => c.name);
      table[linter][set] = {
        callerCanTell: {
          notReported: cell(true, false),
          reported: cell(true, true),
        },
        callerCannotTell: {
          notReported: cell(false, false),
          reported: cell(false, true),
        },
      };
    }
  }
  const counts = Object.fromEntries(
    LINTERS.map((x) => [
      x,
      Object.fromEntries(
        ["default", "props"].map((set) => {
          const t = table[x][set];
          return [
            set,
            {
              "caller can tell, reported": t.callerCanTell.reported.length,
              "caller can tell, not reported":
                t.callerCanTell.notReported.length,
              "caller can't tell, reported": t.callerCannotTell.reported.length,
              "caller can't tell, not reported":
                t.callerCannotTell.notReported.length,
            },
          ];
        })
      ),
    ])
  );
  l.writeJson(join(l.RESULTS_DIR, "calibration.json"), {
    generated: l.GENERATED,
    tools: l.toolVersions(),
    how: "Reports are the rule's own, on the line that does it. The table leaves out names.ts (Airbnb's exempt names) and components.tsx (React), which repeat forms the others have.",
    cases: main.length,
    counts,
    table,
    byKind: l.countBy(
      main,
      (c) => `${c.kind}, caller ${c.callerCanTell ? "can" : "can't"} tell`
    ),
    list: cases,
  });
  console.log(JSON.stringify(counts, null, 1));
  if (l.flag("print")) {
    const f = (c, x) =>
      ["default", "props"].map((s) => (c.reports[x][s] ? "Y" : ".")).join("");
    for (const c of cases) {
      console.log(
        c.kind.padEnd(8),
        c.name.padEnd(24),
        c.callerCanTell ? "TELLS" : "-----",
        LINTERS.map((x) => f(c, x)).join(" "),
        c.reports.oxlint["props, Airbnb's names"] ? "n" : ".",
        LINTERS.map((x) => c.presets[x].join(",") || "-").join(" | "),
        c.elsewhere ? JSON.stringify(c.elsewhere) : ""
      );
    }
  }
})();
