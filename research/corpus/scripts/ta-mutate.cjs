// Item 6: what a looser assertion costs, on Ultracite's own CLI suite (`bun:test`). Wrong versions
// of packages/cli/src, one change each, run against the test files that import the changed module:
// once with the suite as written, and again with weakened and strengthened copies of it.
//
// Everything runs in a scratch copy of the repository, never in the repository: --setup copies it
// (node_modules included, as APFS clones), and each worker has its own copy of the package. Tests run
// under macOS's `sandbox-exec` with no network and no writes outside the worker's folder, because a
// mutated CLI could install packages or write anywhere. One test file runs per process, because the
// suite's module mocks leak between files.
//
//   --setup       copy the repository into TA_TMP/mutation
//   --plan        choose the mutants (seeded) and write mutation-plan.json. Run before anything else
//   --suites      write the six copies of the suite and check that each passes
//   --run [--suite as-written,...]   run them; resumable
//   --report      write mutation.json
//   --preset-fixes  the whole Vitest preset's fixes on the suite, and which tests fail afterwards.
//                 Writes own-suite-fixes.json
//
// --plan, --run and --report take --awaits for a second, smaller set: every `await` in those
// modules, dropped. It's the mistake a truthiness check can't see, because a promise is truthy.
//
// Usage: TA_TMP=<scratch dir> node research/corpus/scripts/ta-mutate.cjs <one of the above>
"use strict";

const { spawn, spawnSync } = require("node:child_process");
const {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} = require("node:fs");
const { dirname, join, relative } = require("node:path");

const l = require("./ta-lib.cjs");
const { ts } = l;
const K = ts.SyntaxKind;

const SEED = 20261229;
const PER_MODULE = 14;
const WORKERS = 6;
const WORK = join(l.TMP, "mutation");
const SHARED = join(WORK, "shared");
const slug = (s) => s.replaceAll(" ", "-");
const AWAITS = l.flag("awaits");
const PLAN = join(
  l.RESULTS_DIR,
  AWAITS ? "mutation-plan-awaits.json" : "mutation-plan.json"
);
const RUNS = join(l.OUT_DIR, "mutation");
const runFile = (suite, awaits = AWAITS) =>
  join(RUNS, `${slug(suite)}${awaits ? ".awaits" : ""}.jsonl`);
const SRC = "packages/cli/src";
const TESTS = "packages/cli/__tests__";
const SUITES = [
  "as written",
  "truthy",
  "defined",
  "hollow",
  "strict equal",
  "strict boolean",
];

// ── the mutator ────────────────────────────────────────────────────────
const FLIP = new Map([
  [K.EqualsEqualsEqualsToken, "!=="],
  [K.ExclamationEqualsEqualsToken, "==="],
  [K.EqualsEqualsToken, "!="],
  [K.ExclamationEqualsToken, "=="],
  [K.LessThanToken, "<="],
  [K.LessThanEqualsToken, "<"],
  [K.GreaterThanToken, ">="],
  [K.GreaterThanEqualsToken, ">"],
]);
const OPERATORS = [
  "flip a comparison",
  "negate a condition",
  "change a returned literal",
  "drop a statement",
  "swap && and ||",
  "empty an array",
  "empty a string",
];
const isReturned = (n) => {
  const p = n.parent;
  return (
    (ts.isReturnStatement(p) && p.expression === n) ||
    (ts.isArrowFunction(p) && p.body === n) ||
    (ts.isConditionalExpression(p) && p.condition !== n && isReturned(p)) ||
    (ts.isParenthesizedExpression(p) && isReturned(p))
  );
};
const inType = (n) => {
  let p = n;
  while (p) {
    if (
      ts.isTypeNode(p) ||
      ts.isInterfaceDeclaration(p) ||
      ts.isTypeAliasDeclaration(p) ||
      ts.isImportDeclaration(p) ||
      ts.isExportDeclaration(p)
    ) {
      return true;
    }
    p = p.parent;
  }
  return false;
};
const sitesOf = (rel, text) => {
  const sf = l.parse(rel, text);
  const out = [];
  const add = (operator, n, from, to, write) =>
    out.push({
      from,
      line: sf.getLineAndCharacterOfPosition(from).line + 1,
      operator,
      to,
      was: text.slice(from, to).replaceAll(/\s+/gu, " ").slice(0, 100),
      write,
    });
  const visit = (n) => {
    if (ts.isTypeNode(n) && !ts.isExpressionWithTypeArguments(n)) {
      return;
    }
    if (ts.isBinaryExpression(n)) {
      const op = n.operatorToken;
      if (FLIP.has(op.kind)) {
        add("flip a comparison", n, op.getStart(sf), op.end, FLIP.get(op.kind));
      }
      if (op.kind === K.AmpersandAmpersandToken || op.kind === K.BarBarToken) {
        add(
          "swap && and ||",
          n,
          n.getStart(sf),
          n.end,
          `((${n.left.getText(sf)}) ${op.kind === K.BarBarToken ? "&&" : "||"} (${n.right.getText(sf)}))`
        );
      }
    }
    const cond =
      ts.isIfStatement(n) || ts.isWhileStatement(n)
        ? n.expression
        : ts.isConditionalExpression(n)
          ? n.condition
          : null;
    // a bare comparison is the first operator's
    if (
      cond &&
      !(ts.isBinaryExpression(cond) && FLIP.has(cond.operatorToken.kind))
    ) {
      add(
        "negate a condition",
        cond,
        cond.getStart(sf),
        cond.end,
        `!(${cond.getText(sf)})`
      );
    }
    if (isReturnedLiteral(n)) {
      const text2 = n.getText(sf);
      const to =
        n.kind === K.TrueKeyword
          ? "false"
          : n.kind === K.FalseKeyword
            ? "true"
            : ts.isStringLiteralLike(n)
              ? n.text === ""
                ? '"mutant"'
                : '""'
              : ts.isNumericLiteral(n)
                ? String(Number(n.text) + 1)
                : n.kind === K.NullKeyword
                  ? '"mutant"'
                  : ts.isArrayLiteralExpression(n)
                    ? n.elements.length === 0
                      ? '["mutant"]'
                      : "[]"
                    : null;
      if (to !== null && to !== text2) {
        add("change a returned literal", n, n.getStart(sf), n.end, to);
      }
    } else if (
      ts.isArrayLiteralExpression(n) &&
      n.elements.length > 0 &&
      !inType(n)
    ) {
      add("empty an array", n, n.getStart(sf), n.end, "[]");
    } else if (
      (ts.isStringLiteralLike(n) || ts.isTemplateExpression(n)) &&
      n.getText(sf).length > 2 &&
      !inType(n) &&
      !(ts.isPropertyAssignment(n.parent) && n.parent.name === n) &&
      !ts.isElementAccessExpression(n.parent) &&
      !ts.isTaggedTemplateExpression(n.parent) &&
      !(
        ts.isCallExpression(n.parent) &&
        n.parent.expression.kind === K.ImportKeyword
      )
    ) {
      add("empty a string", n, n.getStart(sf), n.end, '""');
    }
    if (
      ts.isExpressionStatement(n) &&
      !ts.isStringLiteralLike(n.expression) &&
      n.expression.kind !== K.SuperKeyword &&
      !n.getText(sf).startsWith("super(")
    ) {
      add("drop a statement", n, n.getStart(sf), n.end, ";");
    }
    ts.forEachChild(n, visit);
  };
  const isReturnedLiteral = (n) =>
    (n.kind === K.TrueKeyword ||
      n.kind === K.FalseKeyword ||
      n.kind === K.NullKeyword ||
      ts.isStringLiteralLike(n) ||
      ts.isNumericLiteral(n) ||
      ts.isArrayLiteralExpression(n)) &&
    isReturned(n);
  visit(sf);
  return out;
};

// ── which tests run for a module ───────────────────────────────────────
const listFiles = (dir, base = dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? listFiles(join(dir, e.name), base)
      : [relative(base, join(dir, e.name)).split("\\").join("/")]
  );
const testsByModule = (root) => {
  const map = new Map();
  for (const f of readdirSync(join(root, TESTS)).filter((x) =>
    x.endsWith(".test.ts")
  )) {
    const text = readFileSync(join(root, TESTS, f), "utf8");
    // a static import or `await import(…)`; `mock.module(…)` replaces a module, so it doesn't count
    for (const m of text.matchAll(
      /(?:\bfrom|\bimport\()\s*["']\.\.\/src\/([\w/.-]+)["']/gu
    )) {
      const rel = `${SRC}/${m[1].replace(/\.ts$/u, "")}.ts`;
      if (existsSync(join(root, rel))) {
        if (!map.has(rel)) {
          map.set(rel, new Set());
        }
        map.get(rel).add(f);
      }
    }
  }
  return map;
};

const plan = () => {
  if (existsSync(PLAN) && !l.flag("force")) {
    throw new Error("the plan is already written; it's chosen before running");
  }
  const map = testsByModule(l.ULTRACITE);
  const modules = {};
  const mutants = [];
  const left = [];
  for (const rel of listFiles(join(l.ULTRACITE, SRC))
    .map((f) => `${SRC}/${f}`)
    .filter((f) => /\.ts$/u.test(f) && !f.endsWith(".d.ts"))
    .sort()) {
    const text = readFileSync(join(l.ULTRACITE, rel), "utf8");
    const sites = sitesOf(rel, text);
    const tests = [...(map.get(rel) ?? [])].sort();
    if (tests.length === 0) {
      left.push({
        module: rel,
        sites: sites.length,
        why: "no test file imports it",
      });
      continue;
    }
    if (sites.length === 0) {
      left.push({ module: rel, sites: 0, why: "nothing to mutate" });
      continue;
    }
    const byOp = OPERATORS.map((o) =>
      l.shuffle(
        sites.filter((s) => s.operator === o),
        SEED + rel.length + o.length
      )
    );
    const chosen = [];
    while (chosen.length < PER_MODULE && byOp.some((x) => x.length > 0)) {
      for (const list of byOp) {
        if (chosen.length < PER_MODULE && list.length > 0) {
          chosen.push(list.shift());
        }
      }
    }
    modules[rel] = { chosen: chosen.length, sites: sites.length, tests };
    for (const c of chosen) {
      mutants.push({ id: mutants.length + 1, module: rel, ...c });
    }
  }
  l.writeJson(PLAN, {
    generated: l.GENERATED,
    commit: "8881828c",
    seed: SEED,
    rule: `Every module under ${SRC} that at least one test file imports directly. Up to ${PER_MODULE} mutants a module, taken in turn from the seven operators, each operator's sites in a seeded order. A mutant runs against the test files that import its module, one process a file, and counts as caught when any of them fails or runs past the timeout.`,
    operators: OPERATORS,
    total: mutants.length,
    byOperator: l.countBy(mutants, (m) => m.operator),
    modules,
    left,
    mutants,
  });
  console.log(
    mutants.length,
    "mutants in",
    Object.keys(modules).length,
    "modules;",
    left.length,
    "left out"
  );
  console.log(l.countBy(mutants, (m) => m.operator));
};

const planAwaits = () => {
  if (existsSync(PLAN) && !l.flag("force")) {
    throw new Error("the plan is already written; it's chosen before running");
  }
  const map = testsByModule(l.ULTRACITE);
  const modules = {};
  const mutants = [];
  for (const rel of listFiles(join(l.ULTRACITE, SRC))
    .map((f) => `${SRC}/${f}`)
    .filter((f) => /\.ts$/u.test(f) && !f.endsWith(".d.ts"))
    .sort()) {
    const tests = [...(map.get(rel) ?? [])].sort();
    if (tests.length === 0) {
      continue;
    }
    const text = readFileSync(join(l.ULTRACITE, rel), "utf8");
    const sf = l.parse(rel, text);
    const visit = (n) => {
      if (ts.isAwaitExpression(n)) {
        const from = n.getStart(sf);
        mutants.push({
          from,
          id: mutants.length + 1,
          line: sf.getLineAndCharacterOfPosition(from).line + 1,
          module: rel,
          operator: "drop an await",
          to: n.expression.getStart(sf),
          used: !ts.isExpressionStatement(n.parent),
          was: n.getText(sf).slice(0, 120),
          write: "",
        });
        modules[rel] ??= { chosen: 0, tests };
        modules[rel].chosen += 1;
      }
      ts.forEachChild(n, visit);
    };
    visit(sf);
  }
  l.writeJson(PLAN, {
    generated: l.GENERATED,
    commit: "8881828c",
    rule: `Every \`await\` in a module under ${SRC} that at least one test file imports directly, dropped one at a time.`,
    total: mutants.length,
    modules,
    mutants,
  });
  console.log(
    mutants.length,
    "awaits in",
    Object.keys(modules).length,
    "modules"
  );
};

// ── the copies of the suite ────────────────────────────────────────────
const testDir = (suite) => join(WORK, "suites", slug(suite));
const topLevel = (dir) =>
  readdirSync(dir).filter((f) => f.endsWith(".test.ts"));
// Edits from the last position to the first, skipping one inside another.
const applyEdits = (text, edits) => {
  let out = text;
  let limit = Number.POSITIVE_INFINITY;
  for (const e of edits.sort((a, b) => b.from - a.from || b.to - a.to)) {
    if (e.to <= limit) {
      out = out.slice(0, e.from) + e.write + out.slice(e.to);
      limit = e.from;
    }
  }
  return out;
};
const allAssertions = (rel, text) => {
  const sf = l.parse(rel, text);
  const names = l.assertNames(l.importsOf(sf));
  const out = [];
  const visit = (n) => {
    if (ts.isCallExpression(n)) {
      const a = l.assertionAt(n, names, sf);
      if (a) {
        a.loose = l.looseOf(a);
        a.constant ??= l.constantOf(a);
        a.strength = l.strengthOf(a);
        out.push(a);
        // what's inside a replaced assertion goes with it
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return { out, sf };
};
// The outermost assertions only: an expect inside another's argument is replaced with it.
const outermost = (as) =>
  as.filter(
    (a) =>
      !as.some(
        (b) =>
          b !== a &&
          b.pos <= a.pos &&
          a.end <= b.end &&
          b.end - b.pos > a.end - a.pos
      )
  );

// The linter's own fix, on files whose import is written as Vitest's: the rules read the import, and
// this suite's is `bun:test`. The import is put back afterwards.
const toVitest = (t) => t.replaceAll('from "bun:test"', 'from "vitest"');
const toBun = (t) => t.replaceAll('from "vitest"', 'from "bun:test"');
const eslintFix = async (files, rules) => {
  const e = await l.eslintFor("vitest");
  const cfg = l.eslintTestConfig(e, rules);
  const out = new Map();
  for (const [f, text] of files) {
    const r = e.linter.verifyAndFix(toVitest(text), cfg, { filename: f });
    out.set(f, toBun(r.output));
  }
  return out;
};
const oxlintFixed = (files, rules, mode) => {
  const dir = join(WORK, "fixing");
  rmSync(dir, { force: true, recursive: true });
  mkdirSync(dir, { recursive: true });
  for (const [f, text] of files) {
    writeFileSync(join(dir, f), toVitest(text));
  }
  const cfg = l.writeOxlintRuleConfig(join(WORK, "fixing-config"), rules, {
    ignorePatterns: ["**/node_modules"],
    plugins: ["vitest"],
  });
  l.oxlintFix({ configFile: cfg, cwd: dir, files: [...files.keys()], mode });
  return new Map(
    [...files.keys()].map((f) => [f, toBun(readFileSync(join(dir, f), "utf8"))])
  );
};

// Three tests read eslint-plugin-sonarjs from node_modules, which this topic leaves out. They're
// taken out of every copy of the suite.
const NEEDS_SONARJS = new Set([
  "lists every package whose typescript peer range excludes a TypeScript its setup runs on",
  "every package init installs supports the floor",
  "lists every rule the ESLint type-aware presets run",
]);
const testCalls = (rel, text) => {
  const sf = l.parse(rel, text);
  const api = l.makeApi(sf, l.importsOf(sf));
  const out = [];
  const visit = (n) => {
    if (ts.isCallExpression(n)) {
      const o = api.apiOf(n.expression);
      if (o?.kind === "test" && !o.pending && n.arguments.length > 1) {
        const t = l.unwrap(n.arguments[0]);
        out.push({
          from: n.getStart(sf),
          title: ts.isStringLiteralLike(t)
            ? t.text
            : t.getText(sf).replaceAll(/^`|`$/gu, ""),
          to: n.end,
        });
        return;
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
};
// A title as the runner prints it: `%s` and `${x}` filled in.
const titleMatches = (title, printed) =>
  title === printed ||
  new RegExp(
    `^${title
      .split(/\$\{[^}]*\}|%[a-z]|\$[\w.]+/u)
      .map((x) => x.replaceAll(/[.*+?^${}()|[\]\\]/gu, "\\$&"))
      .join(".*")}$`,
    "su"
  ).test(printed);
// Puts the tests that fail in a changed copy back to their original text.
const restore = (suite, file, failing) => {
  const at = join(testDir(suite), file);
  const now = readFileSync(at, "utf8");
  const was = readFileSync(join(testDir("as written"), file), "utf8");
  const a = testCalls(file, now);
  const b = testCalls(file, was);
  if (a.length !== b.length) {
    throw new Error(`${file}: ${a.length} tests against ${b.length}`);
  }
  const put = [];
  a.forEach((t, i) => {
    if (
      failing.some((name) => titleMatches(t.title, name.split(" > ").at(-1)))
    ) {
      put.push({
        from: t.from,
        title: t.title,
        to: t.to,
        write: was.slice(b[i].from, b[i].to),
      });
    }
  });
  writeFileSync(at, applyEdits(now, put));
  return put.map((x) => x.title);
};

const buildSuites = async () => {
  const from = join(SHARED, TESTS);
  const original = new Map(
    topLevel(from).map((f) => {
      const text = readFileSync(join(from, f), "utf8");
      const out = testCalls(f, text).filter((t) => NEEDS_SONARJS.has(t.title));
      return [
        f,
        applyEdits(
          text,
          out.map((t) => ({ from: t.from, to: t.to, write: "" }))
        ),
      ];
    })
  );
  const sites = {};
  const made = { "as written": original };
  const countChanged = (a, b) => {
    let n = 0;
    for (const [f, t] of a) {
      n += t === b.get(f) ? 0 : 1;
    }
    return n;
  };
  // exact booleans → truthy and falsy: ESLint's --fix, checked against Oxlint's --fix-dangerously
  const truthyRules = {
    "vitest/prefer-to-be-falsy": "error",
    "vitest/prefer-to-be-truthy": "error",
  };
  made.truthy = await eslintFix(original, truthyRules);
  const oxTruthy = oxlintFixed(original, truthyRules, "--fix-dangerously");
  sites.truthy = {
    changedFiles: countChanged(original, made.truthy),
    oxlintSame: [...made.truthy].filter(([f, t]) => oxTruthy.get(f) === t)
      .length,
  };
  // toBeTruthy and toBeFalsy → toBe(true) and toBe(false)
  const strictRules = { "vitest/prefer-strict-boolean-matchers": "error" };
  made["strict boolean"] = await eslintFix(original, strictRules);
  const oxStrict = oxlintFixed(original, strictRules, "--fix-dangerously");
  sites["strict boolean"] = {
    changedFiles: countChanged(original, made["strict boolean"]),
    oxlintSame: [...made["strict boolean"]].filter(
      ([f, t]) => oxStrict.get(f) === t
    ).length,
  };
  // toEqual → toStrictEqual: Oxlint's --fix-dangerously
  made["strict equal"] = oxlintFixed(
    original,
    { "vitest/prefer-strict-equal": "error" },
    "--fix-dangerously"
  );
  sites["strict equal"] = {
    changedFiles: countChanged(original, made["strict equal"]),
  };
  // the two no linter writes
  made.defined = new Map();
  made.hollow = new Map();
  for (const [f, text] of original) {
    const { out, sf } = allAssertions(f, text);
    const loosen = outermost(
      out.filter(
        (a) =>
          a.family === "expect" &&
          a.called &&
          (a.matcher === "toBe" || a.matcher === "toEqual")
      )
    );
    made.defined.set(
      f,
      applyEdits(
        text,
        loosen.map((a) => ({
          from: a.pos,
          to: a.end,
          write: `expect(${a.received.getText(sf)})${a.mods
            .filter((m) => m === "resolves" || m === "rejects")
            .map((m) => `.${m}`)
            .join("")}.toBeDefined()`,
        }))
      )
    );
    const all = outermost(
      out.filter((a) => a.family !== "static" && a.family !== "type")
    );
    made.hollow.set(
      f,
      applyEdits(
        text,
        all.map((a) => ({
          from: a.pos,
          to: a.end,
          write: "expect(true).toBe(true)",
        }))
      )
    );
  }
  for (const s of SUITES) {
    const dir = testDir(s);
    rmSync(dir, { force: true, recursive: true });
    mkdirSync(dir, { recursive: true });
    for (const [f, t] of made[s]) {
      writeFileSync(join(dir, f), t);
    }
  }
  return { made, sites };
};

// ── workers ────────────────────────────────────────────────────────────
const workerDir = (i) => join(WORK, `w${i}`);
const makeWorker = (i) => {
  const dir = workerDir(i);
  if (existsSync(dir)) {
    return dir;
  }
  mkdirSync(dir, { recursive: true });
  for (const e of readdirSync(SHARED)) {
    if (e !== "node_modules") {
      const r = l.run("cp", ["-cR", join(SHARED, e), join(dir, e)]);
      if (r.status !== 0) {
        throw new Error(r.stderr);
      }
    }
  }
  symlinkSync(join(SHARED, "node_modules"), join(dir, "node_modules"));
  mkdirSync(join(dir, ".home"), { recursive: true });
  mkdirSync(join(dir, ".tmp"), { recursive: true });
  writeFileSync(
    join(dir, "sandbox.sb"),
    `(version 1)
(allow default)
(deny network*)
(deny file-write*)
(allow file-write* (subpath "${dir}") (subpath "/dev") (regex #"/xcrun_db"))
(deny file-write* (subpath "${join(SHARED)}"))
`
  );
  return dir;
};
const runTest = (dir, file, timeout) =>
  new Promise((done) => {
    const started = Date.now();
    const p = spawn(
      "/usr/bin/sandbox-exec",
      ["-f", join(dir, "sandbox.sb"), "bun", "test", `./__tests__/${file}`],
      {
        cwd: join(dir, "packages/cli"),
        detached: true,
        env: {
          CI: "",
          HOME: join(dir, ".home"),
          NO_COLOR: "1",
          PATH: process.env.PATH,
          TMPDIR: join(dir, ".tmp"),
        },
        stdio: ["ignore", "pipe", "pipe"],
      }
    );
    let text = "";
    const take = (b) => {
      if (text.length < 4_000_000) {
        text += b;
      }
    };
    p.stdout.on("data", take);
    p.stderr.on("data", take);
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try {
        process.kill(-p.pid, "SIGKILL");
      } catch {
        // already gone
      }
    }, timeout);
    p.on("close", (code) => {
      clearTimeout(timer);
      const n = (re) => Number(re.exec(text)?.[1] ?? 0);
      done({
        code,
        errors: n(/^\s*(\d+) errors?$/mu),
        fail: n(/^\s*(\d+) fail$/mu),
        failing: [...text.matchAll(/^\(fail\) (.+?)(?: \[[\d.]+m?s\])?$/gmu)]
          .map((m) => m[1])
          .slice(0, 40),
        ms: Date.now() - started,
        pass: n(/^\s*(\d+) pass$/mu),
        text,
        timedOut,
      });
    });
  });
const putSuite = (dir, suite) => {
  for (const f of topLevel(testDir(suite))) {
    writeFileSync(
      join(dir, TESTS, f),
      readFileSync(join(testDir(suite), f), "utf8")
    );
  }
};
const pool = async (jobs, width, start) => {
  const queue = [...jobs];
  await Promise.all(
    Array.from({ length: width }, async (_, i) => {
      for (;;) {
        const job = queue.shift();
        if (job === undefined) {
          return;
        }
        await start(job, i);
      }
    })
  );
};

const BASELINE = join(RUNS, "baseline.json");
const filesInPlan = (p) =>
  [...new Set(Object.values(p.modules).flatMap((m) => m.tests))].sort();

// Each copy has to pass before it can be scored. A test that fails in a changed copy goes back to
// its original text, and is counted: for the strict-boolean copy those are the tests the fix breaks.
const prepare = async () => {
  const p = l.readJson(PLAN);
  const { sites } = await buildSuites();
  const files = filesInPlan(p);
  const out = {};
  for (let i = 0; i < WORKERS; i++) {
    makeWorker(i);
  }
  for (const suite of SUITES) {
    out[suite] = { files: {}, restored: [], sites: sites[suite] };
    let todo = files;
    for (let round = 0; todo.length > 0 && round < 4; round++) {
      for (let i = 0; i < WORKERS; i++) {
        putSuite(workerDir(i), suite);
      }
      await pool(todo, WORKERS, async (f, i) => {
        const r = await runTest(workerDir(i), f, 180_000);
        out[suite].files[f] = {
          code: r.code,
          fail: r.fail,
          failing: r.failing,
          ms: r.ms,
          pass: r.pass,
          ...(r.code === 0 ? {} : { tail: l.scrub(r.text.slice(-1500)) }),
        };
        if (round === 0) {
          out[suite].files[f].first = { fail: r.fail, pass: r.pass };
        }
      });
      const bad = files.filter((f) => out[suite].files[f].code !== 0);
      console.log(
        suite,
        "round",
        round,
        JSON.stringify(sites[suite] ?? {}),
        "tests",
        l.sum(files, (f) => out[suite].files[f].pass),
        "failing files",
        bad.length,
        "failing tests",
        l.sum(files, (f) => out[suite].files[f].fail)
      );
      for (const f of bad) {
        console.log(
          "  ",
          f,
          out[suite].files[f].failing.join(" | ").slice(0, 200)
        );
        if (suite === "as written") {
          throw new Error("the suite as written has to pass");
        }
        out[suite].restored.push(
          ...restore(suite, f, out[suite].files[f].failing).map((title) => ({
            file: f,
            title,
          }))
        );
      }
      todo = bad;
    }
    if (files.some((f) => out[suite].files[f].code !== 0)) {
      throw new Error(`${suite}: still failing`);
    }
  }
  l.writeJson(BASELINE, out);
};

const runAll = async () => {
  const p = l.readJson(PLAN);
  const baseline = l.readJson(BASELINE);
  const width = Number(l.arg("width", String(WORKERS)));
  const only = l.arg("suite", "").split(",").filter(Boolean);
  for (const suite of SUITES.filter(
    (s) => only.length === 0 || only.includes(slug(s))
  )) {
    const file = runFile(suite);
    const done = new Map(l.readJsonl(file).map((r) => [r.id, r]));
    const rows = [...done.values()];
    for (let i = 0; i < width; i++) {
      makeWorker(i);
      putSuite(workerDir(i), suite);
    }
    const todo = p.mutants.filter((m) => !done.has(m.id));
    let n = 0;
    await pool(todo, width, async (m, i) => {
      const dir = workerDir(i);
      const at = join(dir, m.module);
      const text = readFileSync(join(SHARED, m.module), "utf8");
      writeFileSync(at, text.slice(0, m.from) + m.write + text.slice(m.to));
      const row = { id: m.id, caught: false, files: 0, ms: 0 };
      try {
        for (const t of p.modules[m.module].tests) {
          const base = baseline[suite].files[t].ms;
          const r = await runTest(dir, t, Math.max(20_000, base * 5));
          row.files += 1;
          row.ms += r.ms;
          if (r.timedOut || r.code !== 0) {
            row.caught = true;
            row.by = t;
            row.how = r.timedOut
              ? "timeout"
              : r.pass + r.fail === 0
                ? "didn't load"
                : "failed";
            row.fail = r.fail;
            row.passed = r.pass;
            row.assertion = (r.text.match(/^error: expect\(/gmu) ?? []).length;
            row.failing = r.failing.slice(0, 3);
            break;
          }
        }
      } finally {
        writeFileSync(at, text);
      }
      rows.push(row);
      n += 1;
      if (n % 25 === 0) {
        l.writeJsonl(
          file,
          rows.sort((a, b) => a.id - b.id)
        );
      }
    });
    l.writeJsonl(
      file,
      rows.sort((a, b) => a.id - b.id)
    );
    console.log(suite, rows.filter((r) => r.caught).length, "of", rows.length);
  }
};

// What Ultracite's Vitest preset (at 8881828c) says about each copy, with the suite's `bun:test`
// import written as Vitest's so the rules can tell what `test` and `expect` are.
const presetReports = async (suite, files) => {
  const s = (await l.testSettings()).vitest;
  const dir = join(WORK, "reporting");
  rmSync(dir, { force: true, recursive: true });
  mkdirSync(dir, { recursive: true });
  const texts = new Map(
    files.map((f) => [
      f,
      toVitest(readFileSync(join(testDir(suite), f), "utf8")),
    ])
  );
  for (const [f, t] of texts) {
    writeFileSync(join(dir, f), t);
  }
  const configFile = l.writeOxlintRuleConfig(
    join(WORK, "reporting-config"),
    Object.fromEntries(
      Object.entries(s.oxlint.rules).filter(([k]) => k.startsWith("vitest/"))
    ),
    { plugins: ["vitest"] }
  );
  const ox = l.runOxlint({ configFile, cwd: dir, files }).diagnostics;
  const e = await l.eslintFor("vitest");
  const full = l.eslintTestConfig(e, null);
  const es = [];
  for (const [f, t] of texts) {
    let r;
    try {
      r = e.linter.verify(t, full, { filename: f });
    } catch {
      r = e.linter.verify(t, [{ ...full[0], settings: {} }], { filename: f });
    }
    es.push(...r.filter((m) => m.ruleId && !l.MISSING_RULE.test(m.message)));
  }
  const byGroup = {};
  for (const [r, { group, setting }] of Object.entries(s.biome)) {
    (byGroup[group] ??= {})[r] = setting;
  }
  const bio = l
    .runBiome({
      configDir: l.writeBiomeConfig(join(WORK, "reporting-biome"), byGroup),
      cwd: dir,
      files,
      sources: texts,
    })
    .filter((d) => s.biome[d.rule]);
  const asked = new Set(Object.values(l.FOCUS).map((x) => `vitest/${x.rule}`));
  const sorted = (o) =>
    Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]));
  return {
    oxlint: {
      all: ox.length,
      "can it fail": ox.filter((d) => asked.has(d.rule)).length,
      byRule: sorted(l.countBy(ox, (d) => d.rule)),
    },
    eslint: {
      all: es.length,
      "can it fail": es.filter((d) => asked.has(d.ruleId)).length,
      byRule: sorted(l.countBy(es, (d) => d.ruleId)),
    },
    biome: {
      all: bio.length,
      "can it fail": bio.filter((d) =>
        Object.values(l.FOCUS).some((x) => x.biome === d.rule)
      ).length,
      byRule: sorted(l.countBy(bio, (d) => d.rule)),
    },
  };
};
const wilson = (k, n) => {
  if (n === 0) {
    return null;
  }
  const z = 1.96;
  const q = k / n;
  const d = 1 + z ** 2 / n;
  const c = q + z ** 2 / (2 * n);
  const e = z * Math.sqrt((q * (1 - q)) / n + z ** 2 / (4 * n ** 2));
  return [(c - e) / d, (c + e) / d].map((x) => Number((100 * x).toFixed(1)));
};
const report = async () => {
  const fixes = require("./ta-fixes.cjs");
  const main = l.readJson(join(l.RESULTS_DIR, "mutation-plan.json"));
  const awaitsPlan = l.readJson(
    join(l.RESULTS_DIR, "mutation-plan-awaits.json")
  );
  const baseline = l.readJson(BASELINE);
  const files = topLevel(testDir("as written"));
  const chainsOf = (suite, f) =>
    fixes.chainsOf(l.parse(f, readFileSync(join(testDir(suite), f), "utf8")));
  const score = (plan, awaits) => {
    const base = new Map(
      l.readJsonl(runFile("as written", awaits)).map((r) => [r.id, r])
    );
    const out = {};
    for (const suite of SUITES) {
      const rows = l.readJsonl(runFile(suite, awaits));
      if (rows.length === 0) {
        continue;
      }
      if (rows.length !== plan.mutants.length) {
        throw new Error(
          `${suite}: ${rows.length} of ${plan.mutants.length} run`
        );
      }
      const at = new Map(plan.mutants.map((m) => [m.id, m]));
      const caught = rows.filter((r) => r.caught);
      const lost = rows.filter((r) => !r.caught && base.get(r.id).caught);
      const gained = rows.filter((r) => r.caught && !base.get(r.id).caught);
      out[suite] = {
        mutants: rows.length,
        caught: caught.length,
        share: l.pct(caught.length, rows.length),
        ci95: wilson(caught.length, rows.length),
        how: l.countBy(caught, (r) => r.how),
        lost: lost.length,
        "lost, of those caught as written": l.pct(
          lost.length,
          [...base.values()].filter((r) => r.caught).length
        ),
        gained: gained.length,
        byOperator: Object.fromEntries(
          [...new Set(plan.mutants.map((m) => m.operator))].map((o) => {
            const mine = rows.filter((r) => at.get(r.id).operator === o);
            return [
              o,
              {
                mutants: mine.length,
                caught: mine.filter((r) => r.caught).length,
              },
            ];
          })
        ),
        ...(suite !== "as written" &&
        lost.length + gained.length > 0 &&
        lost.length < 30
          ? {
              lostMutants: lost.map((r) => at.get(r.id)),
              gainedMutants: gained.map((r) => at.get(r.id)),
            }
          : {}),
      };
    }
    return out;
  };
  const suites = {};
  for (const suite of SUITES) {
    let changed = 0;
    let filesChanged = 0;
    let total = 0;
    const kinds = {};
    for (const f of files) {
      const a = chainsOf("as written", f);
      const b = chainsOf(suite, f);
      total += b.length;
      const { pairs } = fixes.follow(a, b);
      const mine = pairs.filter(
        ([x, y]) => fixes.textOf(x) !== fixes.textOf(y)
      );
      changed += mine.length;
      filesChanged += mine.length > 0 ? 1 : 0;
      for (const [x, y] of mine) {
        const k = `${fixes.shape(x)} → ${fixes.shape(y)}`;
        kinds[k] = (kinds[k] ?? 0) + 1;
      }
    }
    const b = baseline[suite];
    suites[suite] = {
      assertions: total,
      changed,
      filesChanged,
      changes: Object.fromEntries(
        Object.entries(kinds)
          .sort((x, y) => y[1] - x[1])
          .slice(0, 12)
      ),
      testsPutBack: b.restored,
      passing: l.sum(Object.values(b.files), (f) => f.pass),
      reports: await presetReports(suite, files),
    };
  }
  // switching presets: the strict rule's fix over what the loose rules wrote
  const truthy = new Map(
    files.map((f) => [f, readFileSync(join(testDir("truthy"), f), "utf8")])
  );
  const back = await eslintFix(truthy, {
    "vitest/prefer-strict-boolean-matchers": "error",
  });
  const same = files.filter(
    (f) => back.get(f) === readFileSync(join(testDir("as written"), f), "utf8")
  ).length;
  l.writeJson(join(l.RESULTS_DIR, "mutation.json"), {
    generated: l.GENERATED,
    suite: "packages/cli/__tests__ at 8881828c, one bun test process a file",
    files: {
      all: files.length,
      run: Object.keys(baseline["as written"].files).length,
    },
    suites,
    "strict boolean fix over the truthy copy": {
      files: files.length,
      "back to the original text": same,
    },
    mutants: score(main, false),
    "dropped awaits": score(awaitsPlan, true),
  });
  const out = l.readJson(join(l.RESULTS_DIR, "mutation.json"));
  for (const suite of SUITES) {
    const m = out.mutants[suite];
    const a = out["dropped awaits"][suite];
    const x = out.suites[suite];
    console.log(
      suite,
      `| ${m.caught}/${m.mutants} ${m.share}% lost ${m.lost} gained ${m.gained} | awaits ${a ? `${a.caught}/${a.mutants} lost ${a.lost}` : "-"} | changed ${x.changed}/${x.assertions} in ${x.filesChanged} files, put back ${x.testsPutBack.length} | can it fail ${x.reports.oxlint["can it fail"]}/${x.reports.eslint["can it fail"]}/${x.reports.biome["can it fail"]} all ${x.reports.oxlint.all}/${x.reports.eslint.all}/${x.reports.biome.all}`
    );
  }
  console.log("round trip", same, "of", files.length);
};

module.exports = {
  PLAN,
  RUNS,
  SHARED,
  SRC,
  SUITES,
  TESTS,
  WORK,
  allAssertions,
  applyEdits,
  buildSuites,
  makeWorker,
  outermost,
  plan,
  pool,
  putSuite,
  runTest,
  sitesOf,
  slug,
  testDir,
  topLevel,
  workerDir,
};

// Every fix the Vitest preset has, on our own suite. Bun has `it` and `test` as globals, so a rename
// that leaves the import behind doesn't show here. prefer-describe-function-title is left out:
// Oxlint's version turns `describe("biome", …)` into `describe(biome, …)` for an imported object, and
// Bun refuses to load that file. Vitest would print a title nobody can read.
const TITLES = "vitest/prefer-describe-function-title";
const presetFixes = async () => {
  const p = l.readJson(PLAN);
  const baseline = l.readJson(BASELINE);
  const files = filesInPlan(p);
  const original = new Map(
    topLevel(testDir("as written")).map((f) => [
      f,
      readFileSync(join(testDir("as written"), f), "utf8"),
    ])
  );
  const s = await l.testSettings();
  const ox = Object.fromEntries(
    Object.entries(s.vitest.oxlint.rules).filter(
      ([k]) => k.startsWith("vitest/") && k !== TITLES
    )
  );
  const eslintPreset = async () => {
    const e = await l.eslintFor("vitest");
    const [base] = l.eslintTestConfig(e, null);
    const full = [{ ...base, rules: { ...base.rules, [TITLES]: "off" } }];
    const untyped = [{ ...full[0], settings: {} }];
    const out = new Map();
    for (const [f, text] of original) {
      let r;
      try {
        r = e.linter.verifyAndFix(toVitest(text), full, { filename: f });
      } catch {
        // prefer-comparison-matcher ends the run without type information
        r = e.linter.verifyAndFix(toVitest(text), untyped, { filename: f });
      }
      out.set(f, toBun(r.output));
    }
    return out;
  };
  const made = {
    "ESLint --fix": await eslintPreset(),
    "Oxlint --fix": oxlintFixed(original, ox, "--fix"),
    "Oxlint --fix-dangerously": oxlintFixed(original, ox, "--fix-dangerously"),
  };
  const out = {
    generated: l.GENERATED,
    presets:
      "the Vitest preset at 8881828c, without prefer-describe-function-title",
    files: files.length,
    suites: {},
  };
  for (const [label, texts] of Object.entries(made)) {
    for (let i = 0; i < WORKERS; i++) {
      makeWorker(i);
      for (const [f, t] of texts) {
        writeFileSync(join(workerDir(i), TESTS, f), t);
      }
    }
    const rows = [];
    await pool(files, WORKERS, async (f, i) => {
      const r = await runTest(workerDir(i), f, 180_000);
      const base = baseline["as written"].files[f];
      rows.push({
        file: f,
        changed: texts.get(f) !== original.get(f),
        pass: r.pass,
        fail: r.fail,
        ran: r.pass + r.fail,
        ranBefore: base.pass,
        errors: l.countBy(
          [
            ...r.text.matchAll(
              /^error: (?:expect\(received\)(?:\.\w+)*|[^\n]{0,80})/gmu
            ),
          ].map((m) => l.scrub(m[0])),
          (x) => x
        ),
        timedOut: r.timedOut || undefined,
      });
    });
    rows.sort((a, b) => a.file.localeCompare(b.file));
    const errors = {};
    for (const r of rows) {
      for (const [k, n] of Object.entries(r.errors)) {
        errors[k] = (errors[k] ?? 0) + n;
      }
    }
    out.suites[label] = {
      filesChanged: [...texts].filter(([f, t]) => original.get(f) !== t).length,
      testsRunBefore: l.sum(rows, (r) => r.ranBefore),
      testsRun: l.sum(rows, (r) => r.ran),
      testsFailing: l.sum(rows, (r) => r.fail),
      filesFailing: rows.filter((r) => r.fail > 0 || r.ran === 0).length,
      filesThatDidNotLoad: rows.filter((r) => r.ran === 0).map((r) => r.file),
      errors: Object.fromEntries(
        Object.entries(errors).sort((a, b) => b[1] - a[1])
      ),
      perFile: Object.fromEntries(
        rows
          .filter((r) => r.fail > 0 || r.ran === 0)
          .map((r) => [r.file, { fail: r.fail, of: r.ranBefore }])
      ),
    };
    console.log(
      label,
      JSON.stringify({ ...out.suites[label], perFile: undefined })
    );
  }
  for (let i = 0; i < WORKERS; i++) {
    putSuite(workerDir(i), "as written");
  }
  l.writeJson(join(l.RESULTS_DIR, "own-suite-fixes.json"), out);
};

const main = async () => {
  if (l.flag("preset-fixes")) {
    await presetFixes();
    return;
  }
  if (l.flag("setup")) {
    mkdirSync(SHARED, { recursive: true });
    for (const e of [
      "node_modules",
      "packages",
      "skills",
      "scripts",
      "patches",
      "package.json",
      "bunfig.toml",
      "bun.lock",
      "oxlint.config.ts",
      "oxfmt.config.ts",
      "turbo.json",
      "AGENTS.md",
      "CLAUDE.md",
      "README.md",
      "license.md",
      ".gitignore",
      ".gitattributes",
      ".github",
    ]) {
      if (!existsSync(join(SHARED, e))) {
        const r = l.run("cp", ["-cR", join(l.ULTRACITE, e), join(SHARED, e)]);
        if (r.status !== 0) {
          throw new Error(r.stderr);
        }
      }
    }
    // off limits for this topic, and no test in the plan needs it
    const bun = join(SHARED, "node_modules/.bun");
    for (const e of readdirSync(bun)) {
      if (e.startsWith("eslint-plugin-sonarjs")) {
        rmSync(join(bun, e), { force: true, recursive: true });
      }
    }
    rmSync(join(SHARED, "node_modules/eslint-plugin-sonarjs"), { force: true });
    return;
  }
  if (l.flag("plan")) {
    (AWAITS ? planAwaits : plan)();
    return;
  }
  if (l.flag("suites")) {
    await prepare();
    return;
  }
  if (l.flag("run")) {
    await runAll();
    return;
  }
  if (l.flag("report")) {
    await report();
    return;
  }
  throw new Error("pass --setup, --plan, --suites, --run or --report");
};
if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
