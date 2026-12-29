// Item 4: what gets past the rules. Finds, by AST, the shapes of test that no rule about tests
// describes, says which linter reports them all the same, and prints a sample to read.
//
// Usage: node research/corpus/scripts/ta-past.cjs --find          (candidates.json)
//        node research/corpus/scripts/ta-past.cjs --show "<kind>"  (the sampled ones, to read)
//        node research/corpus/scripts/ta-past.cjs                  (scores, writes past.json)
"use strict";

const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./ta-lib.cjs");

const { ts } = l;
const SEED = 20261229;
const FOUND = join(l.OUT_DIR, "candidates.jsonl");
const SAMPLE = join(l.RESULTS_DIR, "past-sample.json");
const isNative = (t) => t.runner === "vitest" || t.runner === "jest";
const isCheck = (a) => a.family !== "type" && a.strength !== "type";
// The rules that ask whether a test can fail; the matcher rules only restyle.
const ABOUT = new Set([
  "conditional expect",
  "ends with expect",
  "expect in promise",
  "has an assertion",
  "standalone expect",
  "valid expect",
]);
const WAITER =
  /^(?:.*\.)?(?:waitFor\w*|retry\w*|act|poll|check|until\w*|runWithFakedTimers|step|instant|captureStderr|runTwice|runWithTrackedWorkStore|assertEvent)$/u;
const WRAPPER =
  /^(?:.*\.)?(?:with|using|forBoth|useTempDir|test[A-Z]|assert[A-Z]|snippetTest|captureE|disposeOnReturn)/u;

const kindsOf = (t, ownMocks) => {
  const as = t.asserts.filter(isCheck);
  if (as.length === 0) {
    return [];
  }
  const out = [];
  const every = (f) => as.every(f);
  const name = (a) => [...(a.mods ?? []), a.matcher].join(".");
  if (every((a) => a.constant?.startsWith("always-true"))) {
    out.push("constant");
  }
  if (as.some((a) => a.constant === "self-true")) {
    out.push("self");
  }
  if (
    every((a) =>
      /^(?:resolves\.)?(?:toBeDefined|not\.toBeUndefined|not\.toBeNull|not\.toBeNil|isDefined)$/u.test(
        name(a)
      )
    )
  ) {
    out.push("only toBeDefined");
  }
  if (
    every((a) =>
      /^(?:(?:resolves\.)?not\.toThrow(?:Error)?|doesNotThrow|doesNotReject)$/u.test(
        name(a)
      )
    )
  ) {
    out.push("only not.toThrow");
  }
  if (
    every(
      (a) =>
        a.where?.loop && !a.where.overLiteral && a.where.loop !== "ForStatement"
    )
  ) {
    out.push("only in a loop");
  }
  if (
    every(
      (a) =>
        a.where?.callback &&
        !WAITER.test(a.where.callback) &&
        !WRAPPER.test(a.where.callback)
    )
  ) {
    out.push("only in a callback");
  }
  if (every((a) => a.where?.then)) {
    out.push("only in a then");
  }
  if (every((a) => a.after)) {
    out.push("after an early return");
  }
  if (ownMocks && !out.includes("constant")) {
    out.push("only its own mocks");
  }
  return out;
};

// ── does the test use anything but itself? ─────────────────────────────
const LIB =
  /^(?:vitest|@jest\/globals|bun:test|node:test|node:assert(?:\/strict)?|assert|chai|sinon|@testing-library\/|jest-|expect-type)/u;
const GLOBALS = new Set(
  "expect vi jest it test describe suite beforeEach afterEach beforeAll afterAll assert sinon Sinon undefined NaN Infinity Object Array String Number Boolean Promise JSON Math Date Map Set WeakMap WeakSet Symbol BigInt RegExp Error TypeError RangeError Proxy Reflect Buffer Uint8Array ArrayBuffer setTimeout clearTimeout setInterval clearInterval setImmediate queueMicrotask structuredClone parseInt parseFloat isNaN console arguments require module process globalThis".split(
    " "
  )
);
const isMock = (n) =>
  n &&
  /^(?:vi|jest)\.fn\b|^(?:sinon|Sinon)\.(?:stub|spy|fake)\b|^mock(?:Fn)?\(/u.test(
    n.getText().trim()
  );
const plain = (n) => {
  if (!n) {
    return false;
  }
  n = l.unwrap(n);
  if (
    ts.isLiteralExpression(n) ||
    [
      ts.SyntaxKind.TrueKeyword,
      ts.SyntaxKind.FalseKeyword,
      ts.SyntaxKind.NullKeyword,
    ].includes(n.kind)
  ) {
    return true;
  }
  if (isMock(n)) {
    return true;
  }
  if (ts.isObjectLiteralExpression(n)) {
    return n.properties.every(
      (p) => ts.isPropertyAssignment(p) && plain(p.initializer)
    );
  }
  if (ts.isArrayLiteralExpression(n)) {
    return n.elements.every(plain);
  }
  return false;
};
const usesOnlyItself = (sf, fn) => {
  const top = new Map();
  for (const s of sf.statements) {
    if (ts.isVariableStatement(s)) {
      for (const d of s.declarationList.declarations) {
        if (ts.isIdentifier(d.name)) {
          top.set(
            d.name.text,
            s.declarationList.flags & ts.NodeFlags.Const && plain(d.initializer)
              ? "own"
              : "file"
          );
        }
      }
    }
    if (ts.isImportDeclaration(s) && s.importClause) {
      const kind = LIB.test(s.moduleSpecifier.text) ? "own" : "import";
      const c = s.importClause;
      const add = (id) => id && top.set(id.text, kind);
      add(c.name);
      if (c.namedBindings) {
        if (ts.isNamespaceImport(c.namedBindings)) {
          add(c.namedBindings.name);
        } else {
          for (const e of c.namedBindings.elements) {
            add(e.name);
          }
        }
      }
    }
  }
  const inside = new Set();
  const bind = (name) => {
    if (ts.isIdentifier(name)) {
      inside.add(name.text);
    } else {
      for (const e of name.elements) {
        if (!ts.isOmittedExpression(e)) {
          bind(e.name);
        }
      }
    }
  };
  let ok = true;
  const declare = (n) => {
    if ((ts.isVariableDeclaration(n) || ts.isParameter(n)) && n.name) {
      bind(n.name);
    }
    if (
      (ts.isFunctionDeclaration(n) ||
        ts.isClassDeclaration(n) ||
        ts.isFunctionExpression(n)) &&
      n.name
    ) {
      inside.add(n.name.text);
    }
    ts.forEachChild(n, declare);
  };
  declare(fn);
  // a fixture or context handed to the test comes from somewhere else
  if (fn.parameters?.length > 0) {
    return false;
  }
  const visit = (n) => {
    if (
      !ok ||
      ts.isTypeNode(n) ||
      ts.isTypeAliasDeclaration(n) ||
      ts.isInterfaceDeclaration(n)
    ) {
      return;
    }
    // JSX renders through the module's own pragma, and `screen` holds what a hook rendered
    if (
      ts.isJsxOpeningLikeElement(n) ||
      ts.isJsxFragment(n) ||
      (ts.isIdentifier(n) && n.text === "screen")
    ) {
      ok = false;
      return;
    }
    if (
      n.kind === ts.SyntaxKind.ImportKeyword ||
      (ts.isCallExpression(n) && n.expression.getText(sf) === "require")
    ) {
      ok = false;
      return;
    }
    if (ts.isIdentifier(n)) {
      const p = n.parent;
      const isName =
        (ts.isPropertyAccessExpression(p) && p.name === n) ||
        (ts.isPropertyAssignment(p) && p.name === n) ||
        (ts.isMethodDeclaration(p) && p.name === n) ||
        (ts.isBindingElement(p) && p.propertyName === n) ||
        ts.isJsxAttribute(p);
      // a parameter elsewhere in the test can share an import's name
      const imported = ["import", "file"].includes(top.get(n.text));
      if (
        !isName &&
        (imported || !inside.has(n.text)) &&
        !GLOBALS.has(n.text) &&
        top.get(n.text) !== "own"
      ) {
        if (!(ts.isJsxOpeningLikeElement(p) && /^[a-z]/u.test(n.text))) {
          ok = false;
        }
      }
      if (
        ["globalThis", "process"].includes(n.text) &&
        !isName &&
        !inside.has(n.text)
      ) {
        ok = false;
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(fn.body ?? fn);
  return ok;
};
const callbackAt = (sf, t) => {
  let found = null;
  const visit = (n) => {
    if (found) {
      return;
    }
    if (
      n.getStart(sf) === t.fnStart &&
      (ts.isArrowFunction(n) || ts.isFunctionExpression(n))
    ) {
      found = n;
      return;
    }
    if (n.pos <= t.fnStart && n.end >= t.fnStart) {
      ts.forEachChild(n, visit);
    }
  };
  visit(sf);
  return found;
};

// ── toBeDefined on something that is null when it's missing ────────────
// Headers.get, getAttribute, querySelector and queryBy... give null, and null is defined.
const NULL_CALLS =
  /^(?:querySelector|getElementById|closest|getAttribute|match|exec|getItem|queryBy\w+)$/u;
const nullChecks = (repo) => {
  const out = [];
  let of = 0;
  for (const t of l.readJsonl(join(l.OUT_DIR, `tests.${repo}.jsonl`))) {
    const as = t.asserts.filter((a) => {
      const not = (a.mods ?? []).includes("not");
      return (
        (a.matcher === "toBeDefined" && !not) ||
        (a.matcher === "toBeUndefined" && not)
      );
    });
    if (as.length === 0) {
      continue;
    }
    of += as.length;
    const text = readFileSync(join(l.rootOf(repo), t.file), "utf8");
    const sf = l.parse(t.file, text);
    const bare = (n) => {
      n = l.unwrap(n);
      return ts.isAwaitExpression(n) ? l.unwrap(n.expression) : n;
    };
    for (const a of as) {
      let arg = null;
      const seek = (n) => {
        if (arg || n.pos > a.end || n.end < a.pos) {
          return;
        }
        if (
          ts.isCallExpression(n) &&
          n.expression.getText(sf) === "expect" &&
          n.getStart(sf) >= a.pos &&
          n.end <= a.end
        ) {
          [arg] = n.arguments;
          return;
        }
        ts.forEachChild(n, seek);
      };
      seek(sf);
      if (!arg) {
        continue;
      }
      let x = bare(arg);
      if (ts.isIdentifier(x)) {
        let init = null;
        const seekInit = (n) => {
          if (
            ts.isVariableDeclaration(n) &&
            ts.isIdentifier(n.name) &&
            n.name.text === x.text &&
            n.initializer &&
            n.getStart(sf) < a.pos
          ) {
            init = n.initializer;
          }
          ts.forEachChild(n, seekInit);
        };
        seekInit(sf);
        if (init) {
          x = bare(init);
        }
      }
      if (!ts.isCallExpression(x)) {
        continue;
      }
      const name = ts.isPropertyAccessExpression(x.expression)
        ? x.expression.name.text
        : x.expression.getText(sf);
      const on = ts.isPropertyAccessExpression(x.expression)
        ? x.expression.expression.getText(sf)
        : "";
      if (
        !NULL_CALLS.test(name) &&
        !(name === "get" && /headers$|searchParams$/iu.test(on))
      ) {
        continue;
      }
      out.push({
        call: name === "get" ? "Headers.get" : name,
        file: t.file,
        line: a.line,
        // `a?.get("b")` is undefined when there is no `a`
        optional: /\?\.(?!\()/u.test(x.getText(sf)),
        onlyCheck: t.asserts.filter(isCheck).length === as.length,
        repo,
        test: `${t.file}|${t.start}`,
        title: t.title,
      });
    }
  }
  return { of, out };
};

const find = () => {
  const out = [];
  for (const repo of l.EXTERNAL) {
    const reported = new Map();
    for (const r of l.readJsonl(join(l.OUT_DIR, `reports.${repo}.jsonl`))) {
      if (ABOUT.has(r.key) && r.test !== null && r.test !== undefined) {
        const k = `${r.file}|${r.test}`;
        if (!reported.has(k)) {
          reported.set(k, new Set());
        }
        reported.get(k).add(`${r.linter}: ${r.rule}`);
      }
    }
    const files = new Map();
    for (const t of l.readJsonl(join(l.OUT_DIR, `tests.${repo}.jsonl`))) {
      if (!files.has(t.file)) {
        files.set(
          t.file,
          l.parse(t.file, readFileSync(join(l.rootOf(repo), t.file), "utf8"))
        );
      }
      const sf = files.get(t.file);
      let own = false;
      if (t.asserts.some(isCheck) && t.callback === "inline") {
        const fn = callbackAt(sf, t);
        own = fn ? usesOnlyItself(sf, fn) : false;
      }
      const kinds = kindsOf(t, own);
      if (kinds.length > 0) {
        out.push({
          repo,
          file: t.file,
          line: t.line,
          start: t.start,
          end: t.end,
          title: t.title,
          runner: t.runner,
          skip: t.skip,
          kinds,
          where: t.asserts.filter(isCheck)[0]?.where,
          reported: [...(reported.get(`${t.file}|${t.start}`) ?? [])].sort(),
        });
      }
    }
  }
  l.writeJsonl(FOUND, out);
  const N = {
    constant: 40,
    self: 40,
    "only its own mocks": 40,
    "only in a then": 20,
  };
  const rows = [];
  const counts = {};
  const kinds = [...new Set(out.flatMap((r) => r.kinds))].sort();
  for (const kind of kinds) {
    const all = out.filter((r) => r.kinds.includes(kind));
    const mine = all.filter((r) => isNative(r) && !r.skip);
    const quiet = (r, linter) => !r.reported.some((x) => x.startsWith(linter));
    counts[kind] = {
      all: all.length,
      "vitest and jest": mine.length,
      byRepo: l.countBy(mine, (r) => r.repo),
      "not reported by": Object.fromEntries(
        ["oxlint", "eslint", "biome"].map((x) => [
          x,
          mine.filter((r) => quiet(r, x)).length,
        ])
      ),
      "reported by none": mine.filter((r) => r.reported.length === 0).length,
    };
    const pool = mine.filter((r) => r.reported.length === 0);
    const pick = l.shuffle(pool, SEED).slice(0, N[kind] ?? 20);
    pick.forEach((r, i) => {
      rows.push({
        id: `${kind}#${i + 1}`,
        kind,
        repo: r.repo,
        file: r.file,
        line: r.line,
        start: r.start,
        end: r.end,
        title: r.title,
      });
    });
  }
  const nulls = l.EXTERNAL.map((r) => nullChecks(r));
  const sites = nulls.flatMap((x) => x.out);
  const sure = sites.filter((x) => !x.optional);
  counts["toBeDefined on null"] = {
    toBeDefined: l.sum(nulls, (x) => x.of),
    sites: sites.length,
    "behind an optional chain": sites.length - sure.length,
    "can't fail": sure.length,
    tests: new Set(sure.map((x) => `${x.repo}|${x.test}`)).size,
    "tests with no other check": new Set(
      sure.filter((x) => x.onlyCheck).map((x) => `${x.repo}|${x.test}`)
    ).size,
    byRepo: l.countBy(sure, (x) => x.repo),
    byCall: l.countBy(sure, (x) => x.call),
  };
  l.writeJson(SAMPLE, {
    seed: SEED,
    counts,
    rows,
    nullSites: sites.map((x) => ({
      call: x.call,
      link: l.permalink(x.repo, x.file, x.line),
      onlyCheck: x.onlyCheck,
      optional: x.optional,
      title: x.title,
    })),
  });
  for (const [k, v] of Object.entries(counts)) {
    console.log(k, JSON.stringify(v));
  }
};

const show = (kind) => {
  for (const r of l.readJson(SAMPLE).rows.filter((x) => x.kind === kind)) {
    const text = readFileSync(join(l.rootOf(r.repo), r.file), "utf8");
    const body = text.slice(r.start, r.end);
    const max = Number(l.arg("max", "900"));
    console.log(`\n######## ${r.id}  ${r.repo}/${r.file}:${r.line}`);
    console.log(
      body.length > max
        ? `${body.slice(0, max)}\n… (${body.length - max} more)`
        : body
    );
  }
};

const score = () => {
  const { counts, nullSites, rows } = l.readJson(SAMPLE);
  const labels = l.readJson(join(l.RESULTS_DIR, "labels-past.json"));
  const out = {
    generated: l.GENERATED,
    seed: SEED,
    kinds: {},
    nullChecks: { ...counts["toBeDefined on null"], sitesRead: nullSites },
  };
  for (const [kind, c] of Object.entries(counts)) {
    if (kind === "toBeDefined on null") {
      continue;
    }
    const mine = rows.filter((r) => r.kind === kind);
    const missing = mine.filter((r) => !labels[r.id]);
    if (missing.length > 0) {
      throw new Error(`no label: ${missing.map((r) => r.id).join(", ")}`);
    }
    out.kinds[kind] = {
      candidates: c,
      read: mine.length,
      labels: l.countBy(mine, (r) => labels[r.id].label),
      rows: mine.map((r) => ({
        ...labels[r.id],
        title: r.title,
        link: l.permalink(r.repo, r.file, r.line),
      })),
    };
    console.log(
      kind,
      c["vitest and jest"],
      "none reports",
      c["reported by none"],
      "read",
      mine.length,
      out.kinds[kind].labels
    );
  }
  // An async function doesn't throw, it rejects. runner-check.json has what each runner's matcher does.
  const asyncs = l.EXTERNAL.flatMap((repo) =>
    l.readJsonl(join(l.OUT_DIR, `tests.${repo}.jsonl`)).flatMap((t) =>
      t.asserts
        .filter(
          (a) =>
            /^async\b/u.test(a.got ?? "") &&
            a.matcher === "toThrow" &&
            (a.mods ?? []).join() === "not"
        )
        .map((a) => ({
          link: l.permalink(repo, t.file, a.line),
          runner: t.runner,
        }))
    )
  );
  out["not.toThrow on an async function"] = {
    sites: asyncs.length,
    rows: asyncs,
  };
  l.writeJson(join(l.RESULTS_DIR, "past.json"), out);
};

if (l.flag("find")) {
  find();
} else if (l.arg("show", "")) {
  show(l.arg("show"));
} else {
  score();
}
