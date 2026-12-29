// Shared code for the test-assertions topic (twentieth post): tests that can't fail, and the rules
// meant to catch them.
//
// The repos, linter runners, git helpers and output helpers come from swe-lib.cjs, which also
// refuses to resolve `eslint-plugin-sonarjs`: no study uses it (research/README.md). This file adds
//   - the test files of each repo, found over the whole checkout and not only in the folders
//     collect-files.cjs measures, less fixtures and examples, each with its runner;
//   - the test inventory (`inventoryFile`): every test, its modifiers, every assertion in it with
//     its matcher, its strength and where it sits, and what a test without one does instead;
//   - Ultracite's settings for the test rules, read from its own Vitest and Jest presets, and
//     runners for those rules in Oxlint, ESLint and Biome;
//   - the join from a report to a test.
//
// Nothing from a clone is run, built or installed.
"use strict";

const { existsSync, readdirSync, readFileSync, statSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join, posix, relative, sep } = require("node:path");
const { pathToFileURL } = require("node:url");

// swe-lib.cjs keeps mirrors, fixed copies and generated configs under this directory.
process.env.SWE_TMP =
  process.env.TA_TMP ?? join(tmpdir(), "ultracite-research-test-assertions");
const base = require("./swe-lib.cjs");

const { CLI, HERE, isFn, parse, rootOf, ts } = base;
const TOPIC = "test-assertions";
const RESULTS_DIR = join(HERE, "results", TOPIC);
const OUT_DIR = join(HERE, "out", TOPIC);
const CALIBRATION_DIR = join(HERE, "calibration", TOPIC);
const EXAMPLES_DIR = join(HERE, "examples", TOPIC);
const GENERATED = "2026-12-29";
const K = ts.SyntaxKind;

// ── files ──────────────────────────────────────────────────────────────
// What Ultracite's Vitest preset covers. The Jest preset's list is the same without `test-d` and
// `spec-d`.
const TEST_NAME =
  /\.(?:test|spec|test-d|spec-d)\.(?:ts|tsx|js|jsx|mts|cts|mjs|cjs)$/u;
const TYPE_TEST_NAME = /\.(?:test|spec)-d\.[cm]?tsx?$/u;
const IN_TESTS_DIR =
  /(?:^|\/)__tests__\/.*\.(?:ts|tsx|js|jsx|mts|cts|mjs|cjs)$/u;
const covered = (rel) => TEST_NAME.test(rel) || IN_TESTS_DIR.test(rel);

// Folders whose test files are input for something else: a project's own tests run a tool over
// them, or a generator copies them out.
const FIXTURE_DIRS = new Set([
  "__fixtures__",
  "__mocks__",
  "__snapshots__",
  "__testfixtures__",
  "fixture",
  "fixtures",
  "sandbox",
  "test-template",
  "testdata",
  "vendor",
  "vendored",
]);
const EXAMPLE_DIRS = new Set(["example", "examples", "templates"]);
// Checked by hand: apps that a repo's own tests build or run, holding test files.
const FIXTURE_PATHS = {
  astro: ["packages/create-astro/test/fixtures"],
  "next.js": [
    "test/production/jest/new-link-behavior",
    "test/production/jest/next-image-preload/app",
    "test/production/jest/relay/app",
    "test/production/jest/remove-react-properties/app",
    "test/production/jest/rsc/app",
    "test/production/app-dir/image-jest-qualities/app",
    "test/e2e/next-test/basic-example",
    "test/e2e/next-test/first-time-setup-js",
    "test/e2e/next-test/first-time-setup-ts",
  ],
  ultracite: ["packages/cli/__tests__/fixtures", "research", "tmp", "apps"],
};
const skipSegments = (rel) => {
  const dirs = rel.split("/").slice(0, -1);
  if (dirs.some((d) => FIXTURE_DIRS.has(d) || d.includes("{{"))) {
    return "fixture";
  }
  if (dirs.some((d) => EXAMPLE_DIRS.has(d))) {
    return "example";
  }
  return null;
};
const walk = (root, dir, out) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isSymbolicLink() || e.name === "node_modules" || e.name === ".git") {
      continue;
    }
    const abs = join(dir, e.name);
    if (e.isDirectory()) {
      walk(root, abs, out);
    } else {
      const rel = relative(root, abs).split(sep).join("/");
      if (covered(rel)) {
        out.push(rel);
      }
    }
  }
  return out;
};
const fileCache = new Map();
const testFiles = (name) => {
  if (!fileCache.has(name)) {
    const root = rootOf(name);
    const files = [];
    const left = { example: [], fixture: [] };
    const start =
      name === "ultracite" ? join(root, "packages/cli/__tests__") : root;
    for (const rel of walk(root, start, []).sort()) {
      const listed = (FIXTURE_PATHS[name] ?? []).some((p) =>
        rel.startsWith(`${p}/`)
      );
      const why = listed ? "fixture" : skipSegments(rel);
      if (why) {
        left[why].push(rel);
      } else {
        files.push(rel);
      }
    }
    fileCache.set(name, { files, left });
  }
  return fileCache.get(name);
};

// ── the runner ─────────────────────────────────────────────────────────
// From the file's imports; without one, from the repo's own config, read by hand.
const RUNNER_OF = new Map([
  ["@jest/globals", "jest"],
  ["@playwright/test", "playwright"],
  ["bun:test", "bun"],
  ["mocha", "mocha"],
  ["node:test", "node"],
  ["vite-plus/test", "vitest"],
  ["vitest", "vitest"],
]);
const DEFAULT_RUNNER = {
  astro: (rel) =>
    rel.startsWith("packages/astro/e2e/") ||
    rel.startsWith("packages/integrations/alpinejs/")
      ? "playwright"
      : "node",
  excalidraw: () => "vitest",
  hono: (rel) => (rel.startsWith("runtime-tests/deno") ? "deno" : "vitest"),
  "next.js": () => "jest",
  radix: () => "vitest",
  "react-aria": () => "jest",
  shadcn: () => "vitest",
  supabase: (rel) => (rel.startsWith("e2e/") ? "playwright" : "vitest"),
  trpc: () => "vitest",
  ultracite: () => "bun",
  vite: () => "vitest",
  vscode: (rel) => (rel.startsWith("extensions/copilot/") ? "vitest" : "mocha"),
  zod: () => "vitest",
};
const importsOf = (sf) => {
  const out = [];
  for (const s of sf.statements) {
    if (ts.isImportDeclaration(s) && ts.isStringLiteral(s.moduleSpecifier)) {
      const c = s.importClause;
      const names = [];
      if (c?.name) {
        names.push({ imported: "default", local: c.name.text });
      }
      if (c?.namedBindings && ts.isNamespaceImport(c.namedBindings)) {
        names.push({ imported: "*", local: c.namedBindings.name.text });
      } else if (c?.namedBindings) {
        for (const e of c.namedBindings.elements) {
          names.push({
            imported: (e.propertyName ?? e.name).text,
            local: e.name.text,
          });
        }
      }
      out.push({ from: s.moduleSpecifier.text, names });
      continue;
    }
    // const { x } = require("y"), const y = require("y")
    if (ts.isVariableStatement(s)) {
      for (const d of s.declarationList.declarations) {
        const init = d.initializer;
        if (
          init &&
          ts.isCallExpression(init) &&
          ts.isIdentifier(init.expression) &&
          init.expression.text === "require" &&
          init.arguments[0] &&
          ts.isStringLiteralLike(init.arguments[0])
        ) {
          const names = [];
          if (ts.isIdentifier(d.name)) {
            names.push({ imported: "*", local: d.name.text });
          } else if (ts.isObjectBindingPattern(d.name)) {
            for (const e of d.name.elements) {
              if (ts.isIdentifier(e.name)) {
                names.push({
                  imported: e.propertyName?.getText(sf) ?? e.name.text,
                  local: e.name.text,
                });
              }
            }
          }
          out.push({ from: init.arguments[0].text, names });
        }
      }
    }
  }
  return out;
};
const runnerOf = (name, rel, imports) => {
  for (const i of imports) {
    const r = RUNNER_OF.get(i.from);
    if (
      r &&
      i.names.some((n) =>
        /^(?:\*|default|it|test|describe|suite|expect)$/u.test(n.imported)
      )
    ) {
      // `expect` from Playwright inside a Jest or Vitest file isn't the runner
      if (
        r === "playwright" &&
        !i.names.some((n) => n.imported === "test") &&
        imports.some((x) => RUNNER_OF.has(x.from) && x.from !== i.from)
      ) {
        continue;
      }
      return { from: "import", runner: r };
    }
  }
  return {
    from: "config",
    runner: (DEFAULT_RUNNER[name] ?? (() => "unknown"))(rel),
  };
};

// ── the test API in a file ─────────────────────────────────────────────
const TEST_WORDS = new Map([
  ["fit", ["only"]],
  ["it", []],
  ["test", []],
  ["xit", ["skip"]],
  ["xtest", ["skip"]],
]);
const SUITE_WORDS = new Map([
  ["context", []],
  ["describe", []],
  ["fdescribe", ["only"]],
  ["suite", []],
  ["xdescribe", ["skip"]],
]);
const HOOK_WORDS = new Set([
  "after",
  "afterAll",
  "afterEach",
  "before",
  "beforeAll",
  "beforeEach",
  "setup",
  "suiteSetup",
  "suiteTeardown",
  "teardown",
]);
// Members of `test` that are other things in Playwright and node:test.
const NOT_A_TEST = new Set([
  "abort",
  "after",
  "afterAll",
  "afterEach",
  "before",
  "beforeAll",
  "beforeEach",
  "expect",
  "info",
  "mock",
  "setTimeout",
  "slow",
  "snapshot",
  "step",
  "use",
]);
const MODIFIERS = new Set([
  "concurrent",
  "each",
  "fail",
  "failing",
  "fails",
  "fixme",
  "for",
  "only",
  "runIf",
  "sequential",
  "shuffle",
  "skip",
  "skipIf",
  "todo",
]);
const unwrap = (node) => {
  let n = node;
  while (
    n &&
    (ts.isParenthesizedExpression(n) ||
      ts.isAsExpression(n) ||
      ts.isNonNullExpression(n) ||
      ts.isTypeAssertionExpression(n) ||
      ts.isSatisfiesExpression(n))
  ) {
    n = n.expression;
  }
  return n;
};
const calleeText = (n) => n.getText().replaceAll(/\s+/gu, " ").slice(0, 100);

// What an expression is when it names a test function: { kind, mods, pending }. `pending` is set
// between `it.each` and the call that takes the table.
const makeApi = (sf, imports) => {
  const names = new Map();
  for (const [w, mods] of TEST_WORDS) {
    names.set(w, { kind: "test", mods });
  }
  for (const [w, mods] of SUITE_WORDS) {
    names.set(w, { kind: "suite", mods });
  }
  for (const w of HOOK_WORDS) {
    names.set(w, { kind: "hook", mods: [] });
  }
  const namespaces = new Set();
  // A test function a repo made for itself and imports: `testT`, `itTurbopack`, `flakySuite`.
  const imported = new Map();
  for (const i of imports) {
    const known = RUNNER_OF.has(i.from);
    for (const n of i.names) {
      if (/^(?:it|test)[A-Z]\w*$/u.test(n.imported) && i.from.startsWith(".")) {
        imported.set(n.local, { kind: "test", mods: [], unsure: true });
      } else if (/^flakySuite$/u.test(n.imported)) {
        imported.set(n.local, { kind: "suite", mods: [] });
      }
      if (known && (n.imported === "*" || n.imported === "default")) {
        if (i.from === "node:test" && n.imported === "default") {
          names.set(n.local, { kind: "test", mods: [] });
        } else {
          namespaces.add(n.local);
        }
      } else if (TEST_WORDS.has(n.imported)) {
        names.set(n.local, {
          kind: "test",
          mods: TEST_WORDS.get(n.imported),
        });
      } else if (SUITE_WORDS.has(n.imported) && known) {
        names.set(n.local, {
          kind: "suite",
          mods: SUITE_WORDS.get(n.imported),
        });
      } else if (names.has(n.local) && !known && !i.from.startsWith(".")) {
        // some other library's `context` or `setup`
        names.delete(n.local);
      }
    }
  }
  const apiOf = (expr) => {
    const n = unwrap(expr);
    if (!n) {
      return null;
    }
    if (ts.isIdentifier(n)) {
      return names.get(n.text) ?? imported.get(n.text) ?? null;
    }
    if (ts.isPropertyAccessExpression(n)) {
      const word = n.name.text;
      const owner = unwrap(n.expression);
      if (ts.isIdentifier(owner) && namespaces.has(owner.text)) {
        if (TEST_WORDS.has(word)) {
          return { kind: "test", mods: TEST_WORDS.get(word) };
        }
        if (SUITE_WORDS.has(word)) {
          return { kind: "suite", mods: SUITE_WORDS.get(word) };
        }
        return null;
      }
      if (ts.isIdentifier(owner) && owner.text === "Deno" && word === "test") {
        return { kind: "test", mods: [] };
      }
      const o = apiOf(n.expression);
      if (!o || o.kind === "hook") {
        return null;
      }
      if (o.kind === "test" && (word === "describe" || word === "suite")) {
        return { kind: "suite", mods: o.mods };
      }
      if (word === "extend") {
        return { ...o, extend: true };
      }
      if (word === "override" || word === "scoped") {
        return null;
      }
      if (o.kind === "test" && HOOK_WORDS.has(word)) {
        return { kind: "hook", mods: [] };
      }
      if (NOT_A_TEST.has(word)) {
        return null;
      }
      if (word === "parallel" || word === "serial" || word === "configure") {
        return word === "configure" ? null : o;
      }
      if (!MODIFIERS.has(word)) {
        return null;
      }
      const pending =
        word === "each" ||
        word === "for" ||
        word === "skipIf" ||
        word === "runIf"
          ? word
          : null;
      return { kind: o.kind, mods: [...o.mods, word], pending };
    }
    if (ts.isTaggedTemplateExpression(n)) {
      const o = apiOf(n.tag);
      return o?.pending ? { kind: o.kind, mods: o.mods } : null;
    }
    if (ts.isCallExpression(n)) {
      const o = apiOf(n.expression);
      if (o?.pending) {
        return { kind: o.kind, mods: o.mods, table: n };
      }
      if (o?.extend) {
        return { kind: o.kind, mods: o.mods };
      }
      // Astro's `testFactory(import.meta.url, …)`, VS Code's `defineSuite`-style factories
      if (!o && ts.isIdentifier(n.expression)) {
        if (
          /^(?:testFactory|createTest|mergeTests|makeTest)$/u.test(
            n.expression.text
          )
        ) {
          return { kind: "test", mods: [] };
        }
        // Next.js's `itif(condition)("…", fn)`
        if (/^(?:itif|itIf|testif|testIf)$/u.test(n.expression.text)) {
          return { kind: "test", mods: ["conditional"] };
        }
        if (/^describe[iI]f$/u.test(n.expression.text)) {
          return { kind: "suite", mods: ["conditional"] };
        }
      }
      return null;
    }
    if (ts.isConditionalExpression(n)) {
      const a = apiOf(n.whenTrue);
      const b = apiOf(n.whenFalse);
      const one = a ?? b;
      if (!one) {
        return null;
      }
      const skips = (x) =>
        !x || x.mods.includes("skip") || x.mods.includes("todo");
      const either = skips(a) !== skips(b);
      const mods = [
        ...new Set([...(a?.mods ?? []), ...(b?.mods ?? [])]),
      ].filter((m) => !either || (m !== "skip" && m !== "todo"));
      return {
        kind: one.kind,
        mods: either ? [...mods, "conditional"] : mods,
        pending: one.pending,
      };
    }
    if (
      ts.isBinaryExpression(n) &&
      (n.operatorToken.kind === K.BarBarToken ||
        n.operatorToken.kind === K.QuestionQuestionToken)
    ) {
      return apiOf(n.left) ?? apiOf(n.right);
    }
    return null;
  };
  // Names bound to a test function in this file, and local wrappers around one. `inner` holds the
  // test calls inside the wrappers: their title and callback are parameters, so they aren't tests.
  const inner = new Set();
  const visit = (n) => {
    if (
      ts.isVariableDeclaration(n) &&
      ts.isIdentifier(n.name) &&
      n.initializer
    ) {
      const init = unwrap(n.initializer);
      const o = isFn(init) ? null : apiOf(init);
      if (o && !o.pending && o.kind !== "hook") {
        names.set(n.name.text, o);
      } else if (isFn(init)) {
        const w = wrapperOf(init);
        if (w) {
          names.set(n.name.text, w);
        }
      }
    }
    if (ts.isFunctionDeclaration(n) && n.name && n.body) {
      const w = wrapperOf(n);
      if (w) {
        names.set(n.name.text, w);
      }
    }
    ts.forEachChild(n, visit);
  };
  // `const itOnLinux = (name, fn) => (isLinux ? it : it.skip)(name, fn)`: the wrapper takes the
  // callback as a parameter and hands it to a test function.
  const wrapperOf = (fn) => {
    const params = new Set(
      fn.parameters
        .filter((p) => ts.isIdentifier(p.name))
        .map((p) => p.name.text)
    );
    if (params.size < 2 || !fn.body) {
      return null;
    }
    let found = null;
    const look = (n) => {
      if (found) {
        return;
      }
      if (ts.isCallExpression(n)) {
        const o = apiOf(n.expression);
        if (o?.kind === "test" || o?.kind === "suite") {
          const usesParam = n.arguments.some((a) => {
            const x = unwrap(a);
            if (
              ts.isIdentifier(x) &&
              params.has(x.text) &&
              a !== n.arguments[0]
            ) {
              return true;
            }
            let calls = false;
            if (isFn(x) && x.body) {
              const within = (m) => {
                if (ts.isIdentifier(m) && params.has(m.text)) {
                  calls = true;
                }
                ts.forEachChild(m, within);
              };
              within(x.body);
            }
            return calls;
          });
          const titled =
            n.arguments[0] &&
            [...params].some((p) =>
              new RegExp(`\\b${p.replaceAll("$", "\\$")}\\b`, "u").test(
                n.arguments[0].getText(sf)
              )
            );
          if (usesParam && titled) {
            inner.add(n);
            found = { kind: o.kind, mods: [...o.mods, "wrapper"] };
            return;
          }
        }
      }
      ts.forEachChild(n, look);
    };
    look(fn.body);
    return found;
  };
  visit(sf);
  return { apiOf, inner, names };
};

// ── assertions ─────────────────────────────────────────────────────────
const ASSERT_MODULES = new Set([
  "assert",
  "assert/strict",
  "chai",
  "node:assert",
  "node:assert/strict",
]);
const SNAPSHOT = new Set([
  "toMatchFileSnapshot",
  "toMatchInlineSnapshot",
  "toMatchSnapshot",
  "toThrowErrorMatchingInlineSnapshot",
  "toThrowErrorMatchingSnapshot",
  "toMatchImageSnapshot",
  "toHaveScreenshot",
  "toMatchAriaSnapshot",
  "toMatchScreenshot",
]);
const THROWS = new Set(["toThrow", "toThrowError"]);
const CALLED = new Set(["toBeCalled", "toHaveBeenCalled"]);
const STATIC_EXPECT = new Set(["assertions", "hasAssertions"]);
const isLiteral = (node) => {
  const n = unwrap(node);
  if (!n) {
    return false;
  }
  return (
    ts.isStringLiteralLike(n) ||
    ts.isNumericLiteral(n) ||
    n.kind === K.TrueKeyword ||
    n.kind === K.FalseKeyword ||
    n.kind === K.NullKeyword ||
    (ts.isIdentifier(n) && n.text === "undefined") ||
    (ts.isPrefixUnaryExpression(n) && isLiteral(n.operand))
  );
};
const literalValue = (node) => {
  const n = unwrap(node);
  if (n.kind === K.TrueKeyword) {
    return true;
  }
  if (n.kind === K.FalseKeyword) {
    return false;
  }
  if (n.kind === K.NullKeyword) {
    return null;
  }
  if (ts.isStringLiteralLike(n)) {
    return n.text;
  }
  if (ts.isNumericLiteral(n)) {
    return Number(n.text);
  }
  if (ts.isPrefixUnaryExpression(n)) {
    const v = literalValue(n.operand);
    return n.operator === K.MinusToken
      ? -v
      : n.operator === K.ExclamationToken
        ? !v
        : v;
  }
  return undefined;
};
const hasCall = (node) => {
  let yes = false;
  const visit = (n) => {
    if (
      ts.isCallExpression(n) ||
      ts.isNewExpression(n) ||
      ts.isAwaitExpression(n)
    ) {
      yes = true;
    }
    if (!yes) {
      ts.forEachChild(n, visit);
    }
  };
  visit(node);
  return yes;
};
// What `expect(…)` receives.
const receivedKind = (node) => {
  const n = unwrap(node);
  if (!n) {
    return "nothing";
  }
  if (isLiteral(n)) {
    return "literal";
  }
  if (ts.isAwaitExpression(n)) {
    return "await";
  }
  if (isFn(n)) {
    return "function";
  }
  if (ts.isCallExpression(n)) {
    return "call";
  }
  if (ts.isBinaryExpression(n)) {
    const op = n.operatorToken.kind;
    if (
      [
        K.EqualsEqualsToken,
        K.EqualsEqualsEqualsToken,
        K.ExclamationEqualsToken,
        K.ExclamationEqualsEqualsToken,
        K.LessThanToken,
        K.LessThanEqualsToken,
        K.GreaterThanToken,
        K.GreaterThanEqualsToken,
        K.InstanceOfKeyword,
        K.InKeyword,
      ].includes(op)
    ) {
      return "comparison";
    }
    return "binary";
  }
  if (ts.isPrefixUnaryExpression(n) && n.operator === K.ExclamationToken) {
    return "negation";
  }
  if (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) {
    return "property";
  }
  if (ts.isIdentifier(n)) {
    return "identifier";
  }
  return "other";
};
const CONST_EQUAL = new Set([
  "deepEqual",
  "deepStrictEqual",
  "equal",
  "strictEqual",
  "toBe",
  "toEqual",
  "toStrictEqual",
]);
// Always true or always false whatever the code does: both sides are literals, or both sides are
// the same expression with no call in it.
const constantOf = (a) => {
  const { args, matcher, mods, received } = a;
  if (a.family === "type" || a.family === "static" || !received) {
    return null;
  }
  const not = mods.includes("not");
  const r = unwrap(received);
  if (isLiteral(r) && !mods.includes("resolves") && !mods.includes("rejects")) {
    const v = literalValue(r);
    let ok = null;
    if (CONST_EQUAL.has(matcher) && args[0] && isLiteral(args[0])) {
      ok = Object.is(v, literalValue(args[0]));
    } else if (/^(?:toBeTruthy|ok|assert|isTrue|true)$/u.test(matcher)) {
      ok = Boolean(v);
    } else if (/^(?:toBeFalsy|isFalse)$/u.test(matcher)) {
      ok = !v;
    } else if (matcher === "toBeDefined") {
      ok = v !== undefined;
    }
    if (ok !== null) {
      return ok === not ? "always-false" : "always-true";
    }
    return null;
  }
  if (
    CONST_EQUAL.has(matcher) &&
    args[0] &&
    !hasCall(r) &&
    !isFn(r) &&
    r.getText().replaceAll(/\s+/gu, "") ===
      unwrap(args[0]).getText().replaceAll(/\s+/gu, "")
  ) {
    return not ? "self-false" : "self-true";
  }
  return null;
};
const looseOf = (a) => {
  const { args, family, matcher, mods, received } = a;
  const not = mods.includes("not");
  if (family === "expect") {
    if (matcher === "toBeTruthy" || matcher === "toBeFalsy") {
      return matcher;
    }
    if (matcher === "toBeDefined" && !not) {
      return "toBeDefined";
    }
    if ((matcher === "toBeNull" || matcher === "toBeUndefined") && not) {
      return `not.${matcher}`;
    }
    if (
      not &&
      (matcher === "toBe" || matcher === "toEqual") &&
      args[0] &&
      /^(?:null|undefined)$/u.test(unwrap(args[0]).getText())
    ) {
      return `not.${matcher}(${unwrap(args[0]).getText()})`;
    }
    if (THROWS.has(matcher)) {
      if (not) {
        return "not.toThrow";
      }
      return args.length === 0 ? "toThrow()" : null;
    }
    if (CALLED.has(matcher) && !not) {
      return "toHaveBeenCalled()";
    }
    return null;
  }
  if (family === "assert") {
    if (matcher === "doesNotThrow" || matcher === "doesNotReject") {
      return matcher;
    }
    if (
      (matcher === "throws" || matcher === "rejects") &&
      args.filter((x) => !ts.isStringLiteralLike(unwrap(x))).length === 0
    ) {
      return `${matcher}(fn)`;
    }
    if (
      ["assert", "ok", "isOk", "exists", "isDefined"].includes(matcher) &&
      received
    ) {
      const k = receivedKind(received);
      return k === "identifier" || k === "property" || k === "await"
        ? "assert.ok(value)"
        : null;
    }
  }
  return null;
};
const EXACT = new Set(["toBe", "toEqual", "toStrictEqual"]);
const strengthOf = (a) => {
  if (a.family === "type") {
    return "type";
  }
  if (a.family === "static") {
    return "count";
  }
  if (!a.called) {
    return "not called";
  }
  if (a.constant?.startsWith("always") || a.constant?.startsWith("self")) {
    return "constant";
  }
  if (a.loose) {
    return "loose";
  }
  if (SNAPSHOT.has(a.matcher) || /snapshot/iu.test(a.matcher)) {
    return "snapshot";
  }
  if (
    EXACT.has(a.matcher) ||
    /^(?:strictEqual|equal|deepStrictEqual|deepEqual)$/u.test(a.matcher)
  ) {
    return "exact";
  }
  return "other";
};

// The names assertion functions have in one file.
const assertNames = (imports) => {
  const expectNames = new Set(["expect"]);
  const assertObjects = new Set();
  const assertFns = new Map();
  const typeNames = new Set(["expectTypeOf", "assertType"]);
  for (const i of imports) {
    for (const n of i.names) {
      if (n.imported === "expect") {
        expectNames.add(n.local);
      }
      if (n.imported === "expectTypeOf" || n.imported === "assertType") {
        typeNames.add(n.local);
      }
      if (ASSERT_MODULES.has(i.from)) {
        if (
          n.imported === "*" ||
          n.imported === "default" ||
          n.imported === "assert" ||
          n.imported === "strict"
        ) {
          assertObjects.add(n.local);
        } else if (n.imported !== "expect" && n.imported !== "AssertionError") {
          assertFns.set(n.local, n.imported);
        }
      }
      if (i.from === "vitest" && n.imported === "assert") {
        assertObjects.add(n.local);
      }
    }
  }
  return { assertFns, assertObjects, expectNames, typeNames };
};
const rootOfChain = (node) => {
  let n = node;
  for (;;) {
    if (ts.isCallExpression(n) || ts.isPropertyAccessExpression(n)) {
      n = n.expression;
    } else if (ts.isParenthesizedExpression(n) || ts.isNonNullExpression(n)) {
      n = n.expression;
    } else {
      return n;
    }
  }
};

// An assertion that starts at this node, or null. Called on every call expression; an `expect(…)`
// is reported once, from the inner `expect(…)` call.
const assertionAt = (n, names, sf) => {
  if (!ts.isCallExpression(n)) {
    return null;
  }
  const callee = n.expression;
  // ── expect ──
  const isExpectRoot = () => {
    if (ts.isIdentifier(callee)) {
      return names.expectNames.has(callee.text) ? [] : null;
    }
    if (ts.isPropertyAccessExpression(callee)) {
      const word = callee.name.text;
      const owner = unwrap(callee.expression);
      // expect.soft(x), expect.poll(fn), expect.element(x), t.expect(x), ctx.expect(x)
      if (
        ts.isIdentifier(owner) &&
        names.expectNames.has(owner.text) &&
        /^(?:soft|poll|element)$/u.test(word)
      ) {
        return [word];
      }
      if (word === "expect" && ts.isIdentifier(owner)) {
        return [];
      }
    }
    // expect.configure({…})(x)
    if (
      ts.isCallExpression(callee) &&
      ts.isPropertyAccessExpression(callee.expression) &&
      callee.expression.name.text === "configure" &&
      ts.isIdentifier(callee.expression.expression) &&
      names.expectNames.has(callee.expression.expression.text)
    ) {
      return [];
    }
    return null;
  };
  if (
    ts.isPropertyAccessExpression(callee) &&
    ts.isIdentifier(unwrap(callee.expression)) &&
    names.expectNames.has(unwrap(callee.expression).text)
  ) {
    const word = callee.name.text;
    if (STATIC_EXPECT.has(word)) {
      return {
        args: [...n.arguments],
        called: true,
        end: n.end,
        family: "static",
        matcher: word,
        mods: [],
        node: n,
        pos: n.getStart(sf),
        received: null,
      };
    }
    if (word === "unreachable" || word === "fail") {
      return {
        args: [...n.arguments],
        called: true,
        constant: "always-false",
        end: n.end,
        family: "fail",
        matcher: word,
        mods: [],
        node: n,
        pos: n.getStart(sf),
        received: null,
      };
    }
  }
  const root = isExpectRoot();
  if (root) {
    const mods = [...root];
    let top = n;
    let matcher = null;
    let called = false;
    let matcherCall = null;
    for (;;) {
      const p = top.parent;
      if (
        p &&
        (ts.isNonNullExpression(p) || ts.isParenthesizedExpression(p)) &&
        p.expression === top
      ) {
        top = p;
        continue;
      }
      if (p && ts.isPropertyAccessExpression(p) && p.expression === top) {
        if (matcher && !called) {
          mods.push(matcher);
        } else if (called) {
          break;
        }
        matcher = p.name.text;
        top = p;
        continue;
      }
      if (p && ts.isCallExpression(p) && p.expression === top && matcher) {
        called = true;
        matcherCall = p;
        top = p;
        continue;
      }
      break;
    }
    // chai's property assertions: expect(x).to.be.true
    const chai =
      !called &&
      mods.includes("to") &&
      /^(?:true|false|null|undefined|ok|exist|empty|NaN|exists)$/u.test(
        matcher ?? ""
      );
    return {
      args: matcherCall ? [...matcherCall.arguments] : [],
      called: called || chai,
      end: top.end,
      family: "expect",
      matcher: matcher ?? "(none)",
      message: n.arguments.length > 1,
      mods,
      node: top,
      pos: n.getStart(sf),
      received: n.arguments[0] ?? null,
    };
  }
  // ── type tests ──
  if (ts.isIdentifier(callee) && names.typeNames.has(callee.text)) {
    return {
      args: [...n.arguments],
      called: true,
      end: n.end,
      family: "type",
      matcher: callee.text,
      mods: [],
      node: n,
      pos: n.getStart(sf),
      received: null,
    };
  }
  // ── assert ──
  let matcher = null;
  if (ts.isIdentifier(callee)) {
    if (names.assertObjects.has(callee.text)) {
      matcher = "assert";
    } else if (names.assertFns.has(callee.text)) {
      matcher = names.assertFns.get(callee.text);
    }
  } else if (ts.isPropertyAccessExpression(callee)) {
    const chain = [];
    let o = callee;
    while (ts.isPropertyAccessExpression(o)) {
      chain.unshift(o.name.text);
      o = unwrap(o.expression);
    }
    if (ts.isIdentifier(o)) {
      if (names.assertObjects.has(o.text)) {
        matcher = chain.at(-1);
      } else if (chain[0] === "assert" && chain.length === 2) {
        // node:test's `t.assert.equal`, `sinon.assert.calledOnce`
        matcher = chain[1];
      }
    }
  }
  if (matcher) {
    const fail = matcher === "fail";
    return {
      args: [...n.arguments].slice(1),
      called: true,
      constant: fail ? "always-false" : undefined,
      end: n.end,
      family: fail ? "fail" : "assert",
      matcher,
      mods: [],
      node: n,
      pos: n.getStart(sf),
      received: n.arguments[0] ?? null,
    };
  }
  return null;
};

// Where an assertion sits between the test's callback and itself.
const RUNS_CALLBACK =
  /(?:^|\.)(?:act|allowConsole\w*|check|retry|retryUntil\w*|runWithFakedTimers|step|toPass|poll|waitFor\w*|with[A-Z]\w*|run[A-Z]?\w*|using|usingT\w*|withTest\w*)$/u;
const LOOP_METHOD =
  /^(?:every|filter|flatMap|forEach|map|reduce|some|eachDeep)$/u;
const contextOf = (node, stop) => {
  const out = {
    callback: null,
    catch: false,
    cond: null,
    loop: null,
    then: null,
  };
  let child = node;
  let n = node.parent;
  while (n && child !== stop) {
    if (ts.isIfStatement(n) && child !== n.expression) {
      out.cond ??= "if";
    } else if (ts.isConditionalExpression(n) && child !== n.condition) {
      out.cond ??= "ternary";
    } else if (
      ts.isBinaryExpression(n) &&
      child === n.right &&
      [
        K.AmpersandAmpersandToken,
        K.BarBarToken,
        K.QuestionQuestionToken,
      ].includes(n.operatorToken.kind)
    ) {
      out.cond ??= "logical";
    } else if (ts.isCaseClause(n) || ts.isDefaultClause(n)) {
      out.cond ??= "switch";
    } else if (ts.isCatchClause(n)) {
      out.catch = true;
    } else if (
      (ts.isForStatement(n) ||
        ts.isForOfStatement(n) ||
        ts.isForInStatement(n) ||
        ts.isWhileStatement(n)) &&
      child === n.statement
    ) {
      out.loop ??= ts.SyntaxKind[n.kind];
      if (ts.isForOfStatement(n)) {
        out.over ??= unwrap(n.expression)
          .getText()
          .replaceAll(/\s+/gu, " ")
          .slice(0, 80);
        out.overLiteral ??=
          ts.isArrayLiteralExpression(unwrap(n.expression)) &&
          unwrap(n.expression).elements.length > 0;
      }
    } else if (isFn(n) && n !== stop) {
      const p = n.parent;
      if (p && ts.isCallExpression(p) && p.arguments.includes(n)) {
        const callee = p.expression;
        const word = ts.isPropertyAccessExpression(callee)
          ? callee.name.text
          : ts.isIdentifier(callee)
            ? callee.text
            : calleeText(callee);
        if (word === "then" || word === "catch" || word === "finally") {
          out.then ??= word;
        } else if (
          LOOP_METHOD.test(word) &&
          ts.isPropertyAccessExpression(callee)
        ) {
          out.loop ??= word;
          out.over ??= callee.expression
            .getText()
            .replaceAll(/\s+/gu, " ")
            .slice(0, 80);
          const o = unwrap(callee.expression);
          out.overLiteral ??=
            ts.isArrayLiteralExpression(o) && o.elements.length > 0;
        } else {
          out.callback ??= calleeText(callee);
        }
      } else {
        // a function kept in a variable, an object or a class: something else has to call it
        out.callback ??= ts.isVariableDeclaration(p)
          ? `local ${p.name.getText().slice(0, 40)}`
          : ts.isPropertyAssignment(p)
            ? `property ${p.name.getText().slice(0, 40)}`
            : n.name
              ? `local ${n.name.getText().slice(0, 40)}`
              : "function";
      }
    }
    child = n;
    n = n.parent;
  }
  return out;
};

// ── helpers ────────────────────────────────────────────────────────────
// Functions a file defines, by name: declarations, `const x = () => {}`, `const x = wrap(() => {})`,
// methods and function-valued properties.
const functionsIn = (sf) => {
  const byName = new Map();
  const made = new Map();
  const methods = new Map();
  const add = (map, name, fn) => {
    if (!map.has(name)) {
      map.set(name, fn);
    }
  };
  const visit = (n) => {
    if (ts.isFunctionDeclaration(n) && n.name && n.body) {
      add(byName, n.name.text, n);
    } else if (
      ts.isVariableDeclaration(n) &&
      ts.isIdentifier(n.name) &&
      n.initializer
    ) {
      let init = unwrap(n.initializer);
      if (ts.isCallExpression(init)) {
        const inner = init.arguments.map(unwrap).find((a) => isFn(a));
        if (inner && !/^(?:useMemo)$/u.test(init.expression.getText(sf))) {
          init = inner;
        }
      }
      if (isFn(init)) {
        add(byName, n.name.text, init);
      } else if (ts.isCallExpression(init)) {
        add(made, n.name.text, init);
      }
    } else if (
      (ts.isMethodDeclaration(n) || ts.isGetAccessor(n)) &&
      n.body &&
      n.name
    ) {
      add(methods, n.name.getText(sf), n);
    } else if (ts.isPropertyAssignment(n) && isFn(unwrap(n.initializer))) {
      add(methods, n.name.getText(sf), unwrap(n.initializer));
    } else if (
      ts.isBinaryExpression(n) &&
      n.operatorToken.kind === K.EqualsToken &&
      isFn(unwrap(n.right))
    ) {
      if (ts.isIdentifier(n.left)) {
        add(byName, n.left.text, unwrap(n.right));
      } else if (ts.isPropertyAccessExpression(n.left)) {
        add(methods, n.left.name.text, unwrap(n.right));
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return { byName, made, methods };
};
const moduleCache = new Map();
const loadModule = (root, rel) => {
  const key = `${root}\0${rel}`;
  if (!moduleCache.has(key)) {
    const abs = join(root, rel);
    let mod = null;
    if (existsSync(abs) && statSync(abs).size < 2_000_000) {
      const text = readFileSync(abs, "utf8");
      mod = describeModule(rel, parse(rel, text));
    }
    moduleCache.set(key, mod);
  }
  return moduleCache.get(key);
};
const describeModule = (rel, sf) => {
  const imports = importsOf(sf);
  const reexports = [];
  for (const s of sf.statements) {
    if (
      ts.isExportDeclaration(s) &&
      s.moduleSpecifier &&
      ts.isStringLiteral(s.moduleSpecifier)
    ) {
      reexports.push({
        from: s.moduleSpecifier.text,
        names:
          s.exportClause && ts.isNamedExports(s.exportClause)
            ? s.exportClause.elements.map((e) => ({
                exported: e.name.text,
                imported: (e.propertyName ?? e.name).text,
              }))
            : null,
      });
    }
  }
  return {
    fns: functionsIn(sf),
    imports,
    names: assertNames(imports),
    reexports,
    rel,
    sf,
  };
};
const RESOLVE_EXT = [
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mts",
  ".mjs",
  ".cts",
  ".cjs",
];
const pathCache = new Map();
// Import aliases and workspace packages that hold test helpers, from each repo's own config.
const ALIASES = [
  ["/vite", "~utils", "playground/test-utils.ts"],
  ["/supabase", "@/", "apps/studio/"],
  ["/radix", "@repo/test-utils/", "internal/test-utils/src/"],
  [
    "/react-aria",
    "@react-spectrum/test-utils-internal",
    "packages/dev/test-utils/src/index.ts",
  ],
  [
    "/react-aria",
    "@react-aria/test-utils",
    "packages/@react-aria/test-utils/src/index.ts",
  ],
];
const aliased = (root, spec) => {
  for (const [r, from, to] of ALIASES) {
    if (
      root.endsWith(r) &&
      (spec === from || (from.endsWith("/") && spec.startsWith(from)))
    ) {
      return to + spec.slice(from.length);
    }
  }
  return null;
};
const isLocal = (root, spec) =>
  spec.startsWith(".") || aliased(root, spec) !== null;
const placeOf = (root, fromRel, spec) =>
  aliased(root, spec) ??
  posix.normalize(posix.join(posix.dirname(fromRel), spec));
// A file whose job is testing, going by its path.
const TESTISH =
  /(?:^|\/)(?:__tests__|tests?|e2e|testing|test-?utils?|spec)(?:\/|$)|[-_.]?(?:test|spec)s?[-_.]?|e2e-utils/iu;
const resolveRelative = (root, fromRel, spec) => {
  if (!isLocal(root, spec)) {
    return null;
  }
  const at = placeOf(root, fromRel, spec);
  const key = `${root}\0${at}`;
  if (!pathCache.has(key)) {
    pathCache.set(key, findFile(root, at));
  }
  return pathCache.get(key);
};
const findFile = (root, at) => {
  const tries = [at];
  if (/\.[cm]?jsx?$/u.test(at)) {
    tries.push(
      at.replace(/\.([cm]?)jsx?$/u, ".$1ts"),
      at.replace(/\.jsx?$/u, ".tsx")
    );
  }
  for (const e of RESOLVE_EXT) {
    tries.push(at + e, `${at}/index${e}`);
  }
  for (const t of tries) {
    const abs = join(root, t);
    if (existsSync(abs) && statSync(abs).isFile()) {
      return t;
    }
  }
  return null;
};

// Does a function assert, in its own body or through a function it calls? Returns null, or how:
// "expect", "assert", "throws" (it throws an error itself), "type".
const verdicts = new Map();
const assertsIn = (root, mod, fn, depth = 0) => {
  const key = `${root}\0${mod.rel}\0${fn.pos}`;
  if (verdicts.has(key)) {
    return verdicts.get(key);
  }
  verdicts.set(key, null);
  let found = null;
  let throws = false;
  let weak = null;
  const calls = [];
  const visit = (n) => {
    if (found) {
      return;
    }
    if (ts.isCallExpression(n)) {
      const a = assertionAt(n, mod.names, mod.sf);
      if (a && a.family !== "static") {
        found =
          a.family === "type"
            ? "type"
            : a.family === "expect"
              ? "expect"
              : "assert";
        return;
      }
      calls.push(n);
    }
    if (ts.isThrowStatement(n)) {
      throws = true;
    }
    ts.forEachChild(n, visit);
  };
  visit(fn.body ?? fn);
  if (!found && depth < 5) {
    for (const c of calls) {
      const h = resolveCall(root, mod, c, depth + 1);
      if (CHECKS.has(h?.how)) {
        found = h.how;
        break;
      }
      weak ??= h?.how === "missing" ? "missing" : null;
      throws ||= h?.how === "throws";
    }
  }
  const verdict = found ?? weak ?? (throws ? "throws" : null);
  verdicts.set(key, verdict);
  return verdict;
};
const exportedFunction = (root, mod, name, depth = 0) => {
  if (!mod || depth > 4) {
    return null;
  }
  const fn =
    mod.fns.byName.get(name) ??
    (name === "default"
      ? (mod.sf.statements
          .filter((s) => ts.isExportAssignment(s) && isFn(unwrap(s.expression)))
          .map((s) => unwrap(s.expression))[0] ??
        mod.sf.statements.find(
          (s) =>
            ts.isFunctionDeclaration(s) &&
            s.modifiers?.some((m) => m.kind === K.DefaultKeyword)
        ))
      : null);
  if (fn) {
    return { fn, mod };
  }
  for (const r of mod.reexports) {
    const hit = r.names?.find((n) => n.exported === name);
    if (r.names && !hit) {
      continue;
    }
    const to = resolveRelative(root, mod.rel, r.from);
    if (to) {
      const x = exportedFunction(
        root,
        loadModule(root, to),
        hit?.imported ?? name,
        depth + 1
      );
      if (x) {
        return x;
      }
    }
  }
  return null;
};
// The function a call runs, if it's in this file or a relative import: { how, name, where }. `how`
// is what it does when it fails; "missing" is a test helper whose file isn't in the checkout.
const resolveCall = (root, mod, call, depth = 0) => {
  let callee = unwrap(call.expression);
  // helper.call(this, …)
  if (
    ts.isPropertyAccessExpression(callee) &&
    /^(?:call|apply)$/u.test(callee.name.text)
  ) {
    callee = unwrap(callee.expression);
  }
  if (ts.isIdentifier(callee)) {
    const local = mod.fns.byName.get(callee.text);
    if (local) {
      return {
        how: assertsIn(root, mod, local, depth),
        name: callee.text,
        where: "same file",
      };
    }
    // const matchDom = createDomMatcher(browser)
    const made = mod.fns.made.get(callee.text);
    if (made && depth < 5) {
      const h = resolveCall(root, mod, made, depth + 1);
      return h ? { ...h, name: callee.text } : null;
    }
    for (const i of mod.imports) {
      const n = i.names.find((x) => x.local === callee.text);
      if (n) {
        return imported(root, mod, i, n.imported, callee.text, depth);
      }
    }
    return { how: undefined, name: callee.text, where: "unknown" };
  }
  if (ts.isPropertyAccessExpression(callee)) {
    const word = callee.name.text;
    const owner = unwrap(callee.expression);
    const local = mod.fns.methods.get(word);
    if (local) {
      return {
        how: assertsIn(root, mod, local, depth),
        name: calleeText(callee),
        where: "same file",
      };
    }
    // ns.helper(), Class.helper() or instance.helper() from a relative import of this file
    const ownerName = ts.isIdentifier(owner) ? owner.text : null;
    for (const i of mod.imports) {
      const to = resolveRelative(root, mod.rel, i.from);
      if (!to || !TESTISH.test(to)) {
        continue;
      }
      const direct = ownerName && i.names.some((x) => x.local === ownerName);
      const m = loadModule(root, to);
      if (!m) {
        continue;
      }
      const fn = direct
        ? (m.fns.byName.get(word) ?? m.fns.methods.get(word))
        : m.fns.methods.get(word);
      if (fn) {
        return {
          how: assertsIn(root, m, fn, depth),
          name: calleeText(callee),
          where: "relative import",
        };
      }
    }
    return { how: undefined, name: calleeText(callee), where: "unknown" };
  }
  return null;
};
// Next.js's own test helpers, which aren't in the sparse checkout. Setup calls check nothing.
const MISSING_TEST_PACKAGE =
  /^(?:e2e-utils|next-test-utils|development-sandbox)$/u;
const NOT_A_CHECK =
  /^(?:create[A-Z]\w*|with[A-Z]\w*|make[A-Z]\w*|new[A-Z]\w*|setup\w*|get[A-Z]\w*|render\w*|fetch\w*|launch\w*|kill\w*|find\w*|start\w*|stop\w*|next[A-Z]\w*|run[A-Z]\w*|build\w*|init\w*|stub\w*|mock\w*|fake\w*|to[A-Z]\w*|ensureNo\w*|dispose\w*|open[A-Z]?\w*|close[A-Z]?\w*)$/u;
const MATCHER_MAKER = /^create(?:\w*Matcher|\w*Assert\w*|\w*Check\w*)$/u;
const imported = (root, mod, i, name, local, depth) => {
  const to = resolveRelative(root, mod.rel, i.from);
  if (!to) {
    const place = isLocal(root, i.from)
      ? placeOf(root, mod.rel, i.from)
      : i.from;
    const missing =
      (isLocal(root, i.from)
        ? TESTISH.test(place)
        : MISSING_TEST_PACKAGE.test(i.from)) &&
      (!NOT_A_CHECK.test(name) || MATCHER_MAKER.test(name));
    return {
      how: missing ? "missing" : undefined,
      name: local,
      where: isLocal(root, i.from) ? "missing file" : "package",
    };
  }
  const x = exportedFunction(root, loadModule(root, to), name);
  // an `assert` inside the code under test isn't the test's own check
  if (!x || !TESTISH.test(x.mod.rel)) {
    return { how: undefined, name: local, where: "relative import" };
  }
  return {
    how: assertsIn(root, x.mod, x.fn, depth),
    name: local,
    where: "relative import",
  };
};
const CHECKS = new Set(["expect", "assert", "type"]);

const ASSERT_NAME =
  /(?:^|\.|_)(?:assert|expect|verify|ensure|should|validate|check)(?:[A-Z_]\w*|s|ed)?$|(?:Assert|Expect|Verify)[A-Z]?\w*$/u;
const THROWING_QUERY =
  /(?:^|\.)(?:(?:get|find)(?:All)?By[A-Z]\w*|waitFor[A-Z]?\w*|toPass|elementByCss\w*|elementById|waitForElementByCss)$/u;
const NO_THROW_TITLE =
  /\b(?:(?:does|do|should|must|will|can|shall)(?:n['’]?t| not| never)? ?(?:not )?(?:throw|crash|fail|error|panic|hang|explode|blow)|without (?:throwing|error|errors|crashing|failing|warnings?)|no (?:error|crash|throw)|never throws?|doesn['’]?t (?:throw|crash|fail|error|hang)|not (?:to )?(?:throw|crash|fail))/iu;

// ── the inventory ──────────────────────────────────────────────────────
const titleOf = (node) => {
  const n = unwrap(node);
  if (!n) {
    return null;
  }
  if (ts.isStringLiteralLike(n)) {
    return n.text;
  }
  return n.getText().replaceAll(/\s+/gu, " ").slice(0, 160);
};
// The callback of a test call, when it's written in place: `fn`, `wrap(fn)`, or a name defined in
// the file.
const callbackOf = (call, mod) => {
  const args = call.arguments.map(unwrap);
  for (let i = args.length - 1; i >= 0; i--) {
    const a = args[i];
    if (isFn(a)) {
      return { fn: a, form: "inline", index: i };
    }
    if (i > 0 && ts.isCallExpression(a)) {
      const inner = a.arguments.map(unwrap).find((x) => isFn(x));
      if (inner) {
        return { fn: inner, form: "wrapped", index: i };
      }
    }
    if (i > 0 && ts.isIdentifier(a) && mod.fns.byName.has(a.text)) {
      return { fn: mod.fns.byName.get(a.text), form: "named", index: i };
    }
  }
  return null;
};
const optionsOf = (call) => {
  const out = {};
  for (const a of call.arguments) {
    const o = unwrap(a);
    if (ts.isObjectLiteralExpression(o)) {
      for (const p of o.properties) {
        const name = p.name?.getText();
        if (["skip", "only", "todo", "fails"].includes(name)) {
          const v = ts.isPropertyAssignment(p) ? unwrap(p.initializer) : null;
          if (!v || v.kind === K.FalseKeyword) {
            if (!v) {
              out[name] = "conditional";
            }
            continue;
          }
          out[name] =
            v.kind === K.TrueKeyword || ts.isStringLiteralLike(v)
              ? "yes"
              : "conditional";
          if (ts.isStringLiteralLike(v)) {
            out.reason = v.text;
          }
        }
      }
    }
  }
  return out;
};
const skipState = (mods, options = {}) => {
  if (
    mods.includes("skip") ||
    mods.includes("fixme") ||
    options.skip === "yes"
  ) {
    return "skip";
  }
  if (mods.includes("todo") || options.todo === "yes") {
    return "todo";
  }
  if (
    mods.includes("skipIf") ||
    mods.includes("runIf") ||
    mods.includes("conditional") ||
    options.skip === "conditional"
  ) {
    return "conditional";
  }
  return null;
};

const inventoryFile = (name, rel, text, { root = rootOf(name) } = {}) => {
  const sf = parse(rel, text);
  const mod = describeModule(rel, sf);
  const { runner, from: runnerFrom } = runnerOf(name, rel, mod.imports);
  const api = makeApi(sf, mod.imports);
  const tests = [];
  const suites = [];
  const outside = [];
  const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
  const claimed = new Set();

  const readAssertions = (fn) => {
    const asserts = [];
    const calls = [];
    const returns = [];
    let nodes = 0;
    const visit = (n) => {
      nodes += 1;
      if (ts.isCallExpression(n)) {
        const a = assertionAt(n, mod.names, sf);
        if (a) {
          a.constant ??= constantOf(a);
          a.loose = looseOf(a);
          a.strength = strengthOf(a);
          a.where = contextOf(a.node, fn);
          const top = a.node;
          let p = top.parent;
          while (
            p &&
            (ts.isParenthesizedExpression(p) || ts.isNonNullExpression(p))
          ) {
            p = p.parent;
          }
          a.settled =
            p &&
            (ts.isAwaitExpression(p) ||
              ts.isReturnStatement(p) ||
              (ts.isArrowFunction(p) && p.body === top) ||
              ts.isArrayLiteralExpression(p) ||
              ts.isVoidExpression(p))
              ? ts.SyntaxKind[p.kind]
              : null;
          asserts.push(a);
        } else {
          calls.push(n);
        }
      }
      if (ts.isReturnStatement(n)) {
        // a return of the test itself, not of a function inside it
        let q = n.parent;
        while (q && q !== fn && !isFn(q)) {
          q = q.parent;
        }
        if (q === fn) {
          returns.push(n);
        }
      }
      ts.forEachChild(n, visit);
    };
    visit(fn.body);
    for (const a of asserts) {
      a.afterReturn = returns.some(
        (r) => r.end <= a.pos && !contains(blockOf(r), a.pos, r)
      );
    }
    return { asserts, calls, nodes, returns };
  };
  // A return ends the statements after it in its own block and, when it's in an `if`, the rest of
  // the test for that condition. `contains` is true when the assertion sits in the other branch.
  const blockOf = (r) => {
    let n = r.parent;
    while (n && !ts.isIfStatement(n) && !isFn(n)) {
      n = n.parent;
    }
    return n;
  };
  const contains = (n, pos) =>
    n && ts.isIfStatement(n) && n.getStart(sf) <= pos && pos < n.end;

  const addTest = (call, o, suiteStack) => {
    const cb = callbackOf(call, mod);
    const options = optionsOf(call);
    const mods = o.mods.filter((m) => m !== "wrapper");
    // Playwright's `test.skip(condition, "why")` and `test.skip()`, inside a test or a suite
    if (
      !cb &&
      !mods.includes("todo") &&
      options.todo !== "yes" &&
      (runner === "playwright" || call.arguments.length === 0) &&
      (mods.includes("skip") || mods.includes("fixme") || mods.includes("fail"))
    ) {
      return null;
    }
    if (call.arguments.length === 0) {
      return null;
    }
    const own = skipState(mods, options);
    const inherited = suiteStack.map((s) => s.skip).find(Boolean) ?? null;
    const row = {
      asserts: [],
      callback: cb?.form ?? (call.arguments.length > 1 ? "opaque" : "none"),
      end: call.end,
      file: rel,
      line: lineOf(call.getStart(sf)),
      mods,
      only:
        mods.includes("only") ||
        options.only === "yes" ||
        suiteStack.some((s) => s.only),
      ownOnly: mods.includes("only") || options.only === "yes",
      runner,
      skip: own ?? inherited,
      skipFrom: own ? "test" : inherited ? "suite" : null,
      start: call.getStart(sf),
      title: titleOf(call.arguments[0]),
      wrapper: o.mods.includes("wrapper"),
    };
    if (cb) {
      const { asserts, calls, nodes, returns } = readAssertions(cb.fn);
      row.nodes = nodes;
      row.fnStart = cb.fn.getStart(sf);
      row.empty = ts.isBlock(cb.fn.body) && cb.fn.body.statements.length === 0;
      row.returns = returns.length;
      row.asserts = asserts.map((a) => ({
        after: a.afterReturn || undefined,
        args: a.args.length,
        booleanArg:
          a.args[0] && typeof literalValue(a.args[0]) === "boolean"
            ? literalValue(a.args[0])
            : undefined,
        constant: a.constant ?? undefined,
        end: a.end,
        family: a.family,
        got: a.received?.getText(sf).replaceAll(/\s+/gu, " ").slice(0, 80),
        line: lineOf(a.pos),
        loose: a.loose ?? undefined,
        matcher: a.matcher,
        mods: a.mods.length > 0 ? a.mods : undefined,
        pos: a.pos,
        received: a.received ? receivedKind(a.received) : undefined,
        settled: a.settled ?? undefined,
        strength: a.strength,
        where: Object.fromEntries(Object.entries(a.where).filter(([, v]) => v)),
        zero:
          a.matcher === "assertions" && a.args[0]?.getText(sf) === "0"
            ? true
            : undefined,
      }));
      const checks = row.asserts.filter((a) => a.family !== "static");
      row.direct = checks.length;
      // what a test without an assertion of its own calls
      const seen = new Map();
      for (const c of calls) {
        const key = calleeText(c.expression);
        if (!seen.has(key)) {
          seen.set(key, resolveCall(root, mod, c));
        }
      }
      const resolved = [...seen.values()].filter(Boolean);
      // a wrapper of the file's own can hold the assertion itself
      if (row.wrapper) {
        const h = resolveCall(root, mod, call);
        if (CHECKS.has(h?.how)) {
          resolved.push(h);
        }
      }
      const helper = resolved.find((h) => CHECKS.has(h.how));
      row.helper = helper
        ? { how: helper.how, name: helper.name, where: helper.where }
        : undefined;
      if (row.direct === 0) {
        const names = [...seen.keys()];
        const body = text.slice(cb.fn.body.pos, cb.fn.body.end);
        row.no = noAssertionKind({ body, names, resolved, rel, row });
        row.calls = names.slice(0, 12);
      }
    } else {
      row.direct = 0;
      if (own !== "todo") {
        row.no = "opaque";
      }
    }
    tests.push(row);
    return cb;
  };

  const visit = (n, suiteStack, inTest) => {
    if (ts.isCallExpression(n)) {
      const o = api.apiOf(n.expression);
      if (o && !o.pending && !o.extend) {
        const sure =
          !o.unsure ||
          (n.arguments.length > 1 &&
            /^["'`]/u.test(n.arguments[0].getText(sf)) &&
            isFn(unwrap(n.arguments.at(-1))) &&
            unwrap(n.arguments.at(-1)).parameters.length === 0);
        if (o.kind === "test" && n.arguments.length > 0 && sure) {
          // A wrapper's own inner call isn't a test: its callback is a parameter.
          const last = unwrap(n.arguments.at(-1));
          const passesParam =
            n.arguments.length > 1 &&
            ts.isIdentifier(last) &&
            !mod.fns.byName.has(last.text) &&
            isParameter(last, last.text);
          if (!passesParam && !claimed.has(n) && !api.inner.has(n)) {
            claimed.add(n);
            const cb = addTest(n, o, suiteStack);
            if (cb) {
              for (const a of n.arguments) {
                visit(a, suiteStack, true);
              }
              return;
            }
          }
        } else if (o.kind === "suite") {
          const opts = optionsOf(n);
          const cb = callbackOf(n, mod);
          if (cb && cb.form !== "named") {
            const s = {
              line: lineOf(n.getStart(sf)),
              mods: o.mods,
              only: o.mods.includes("only") || opts.only === "yes",
              skip: skipState(o.mods, opts),
              title: titleOf(n.arguments[0]),
            };
            suites.push(s);
            visit(cb.fn.body, [...suiteStack, s], inTest);
            return;
          }
        }
      }
      if (!inTest) {
        const a = assertionAt(n, mod.names, sf);
        if (a && a.family !== "static") {
          outside.push({ line: lineOf(a.pos), matcher: a.matcher, pos: a.pos });
        }
      }
    }
    ts.forEachChild(n, (c) => visit(c, suiteStack, inTest));
  };
  const isParameter = (node, word) => {
    let n = node.parent;
    while (n) {
      if (
        isFn(n) &&
        n.parameters.some(
          (p) => ts.isIdentifier(p.name) && p.name.text === word
        )
      ) {
        return true;
      }
      n = n.parent;
    }
    return false;
  };
  visit(sf, [], false);
  return { outside, runner, runnerFrom, sf, suites, tests, text };
};

// What a test with no assertion of its own does instead, in this order.
const NO_KINDS = [
  "empty",
  "helper",
  "type",
  "asserts by name",
  "throwing query",
  "helper not in the checkout",
  "helper throws",
  "says it shouldn't throw",
  "no check found",
  "opaque",
];
const noAssertionKind = ({ body, names, resolved, rel, row }) => {
  if (row.empty) {
    return "empty";
  }
  const helper = resolved.find((h) => CHECKS.has(h.how));
  if (
    TYPE_TEST_NAME.test(rel) ||
    helper?.how === "type" ||
    /@ts-expect-error|\bsatisfies\b|\bExpect<|\bEqual<|\b(?:assertEqual|expectType|assertIs|assertAssignable|assertExtends|assertNever|assertNotAny)\s*</u.test(
      body
    )
  ) {
    return "type";
  }
  if (helper) {
    return "helper";
  }
  if (names.some((x) => ASSERT_NAME.test(x.replaceAll(/\([^)]*\)/gu, "")))) {
    return "asserts by name";
  }
  if (names.some((x) => THROWING_QUERY.test(x))) {
    return "throwing query";
  }
  if (resolved.some((h) => h.how === "missing")) {
    return "helper not in the checkout";
  }
  if (resolved.some((h) => h.how === "throws")) {
    return "helper throws";
  }
  if (NO_THROW_TITLE.test(row.title ?? "")) {
    return "says it shouldn't throw";
  }
  return "no check found";
};

// ── Ultracite's settings for the test rules ────────────────────────────
// One key per question a rule asks; the name each linter gives it.
const FOCUS = {
  "conditional expect": {
    biome: "noConditionalExpect",
    rule: "no-conditional-expect",
  },
  "disabled tests": { biome: "noSkippedTests", rule: "no-disabled-tests" },
  "ends with expect": {
    biome: null,
    only: "jest",
    rule: "prefer-ending-with-an-expect",
  },
  "expect in promise": { biome: null, rule: "valid-expect-in-promise" },
  "focused tests": { biome: "noFocusedTests", rule: "no-focused-tests" },
  "has an assertion": { biome: "useExpect", rule: "expect-expect" },
  "standalone expect": {
    biome: "noMisplacedAssertion",
    rule: "no-standalone-expect",
  },
  "throw message": { biome: null, rule: "require-to-throw-message" },
  "valid expect": { biome: null, rule: "valid-expect" },
};
// The rules that would replace a matcher.
const MATCHER_RULES = [
  "prefer-strict-equal",
  "prefer-to-be-truthy",
  "prefer-to-be-falsy",
  "prefer-strict-boolean-matchers",
  "prefer-called-with",
  "prefer-to-be",
  "prefer-equality-matcher",
  "prefer-comparison-matcher",
  "prefer-to-contain",
  "prefer-to-have-length",
  "prefer-expect-resolves",
  "consistent-test-it",
];
const importDefault = async (file) =>
  (await import(pathToFileURL(file).href)).default;
let settings = null;
const testSettings = async () => {
  if (settings) {
    return settings;
  }
  const cfg = join(CLI, "config");
  const out = {};
  for (const p of ["vitest", "jest"]) {
    const ox = await importDefault(join(cfg, "oxlint", p, "index.mjs"));
    const es = await importDefault(join(cfg, "eslint", p, "eslint.config.mjs"));
    const biomeText = readFileSync(
      join(cfg, "biome", p, "biome.jsonc"),
      "utf8"
    );
    const biome = ts.parseConfigFileTextToJson("biome.jsonc", biomeText).config;
    const biomeRules = {};
    for (const [group, rules] of Object.entries(biome.linter.rules)) {
      for (const [r, v] of Object.entries(rules)) {
        biomeRules[r] = { group, setting: v };
      }
    }
    out[p] = {
      biome: biomeRules,
      eslint: es[0],
      eslintConfig: es,
      oxlint: ox.overrides[0],
    };
  }
  settings = out;
  return out;
};
const presetFor = (runner) => (runner === "jest" ? "jest" : "vitest");

// ── ESLint with one test plugin ────────────────────────────────────────
const eslintCache = new Map();
const eslintFor = async (preset) => {
  if (!eslintCache.has(preset)) {
    const s = await testSettings();
    const { Linter } = base.fromCli("eslint");
    eslintCache.set(preset, {
      linter: new Linter({ configType: "flat" }),
      parser: base.fromCli("@typescript-eslint/parser"),
      preset: s[preset].eslint,
    });
  }
  return eslintCache.get(preset);
};
// `rules` null runs the whole preset.
const eslintTestConfig = (e, rules, { inline = true } = {}) => [
  {
    files: ["**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}"],
    languageOptions: {
      ...e.preset.languageOptions,
      parser: e.parser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    linterOptions: {
      noInlineConfig: !inline,
      reportUnusedDisableDirectives: "off",
    },
    plugins: e.preset.plugins,
    rules: rules ?? e.preset.rules,
    settings: e.preset.settings,
  },
];
const MISSING_RULE = /Definition for rule .* not found/u;

module.exports = {
  ...base,
  ASSERT_NAME,
  CALIBRATION_DIR,
  EXACT,
  EXAMPLES_DIR,
  FOCUS,
  GENERATED,
  MATCHER_RULES,
  MISSING_RULE,
  NO_KINDS,
  NO_THROW_TITLE,
  OUT_DIR,
  RESULTS_DIR,
  RUNS_CALLBACK,
  SNAPSHOT,
  THROWING_QUERY,
  TOPIC,
  TYPE_TEST_NAME,
  assertNames,
  assertionAt,
  calleeText,
  constantOf,
  covered,
  describeModule,
  eslintFor,
  eslintTestConfig,
  importDefault,
  importsOf,
  inventoryFile,
  isLiteral,
  looseOf,
  makeApi,
  presetFor,
  receivedKind,
  resolveRelative,
  runnerOf,
  strengthOf,
  testFiles,
  testSettings,
  unwrap,
};
