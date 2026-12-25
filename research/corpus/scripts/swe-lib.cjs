// Shared code for the swallowed-errors topic (eighteenth post): `catch` clauses and promise
// rejection handlers, what they do with the error, and the rules that look at them:
//   - an empty block: `no-empty` (Oxlint, ESLint), Biome's `noEmptyBlockStatements`; an empty
//     handler function: `no-empty-function`, `@typescript-eslint/no-empty-function`;
//   - a new error without its cause: `preserve-caught-error`, Biome's `useErrorCause`;
//   - a catch that only rethrows: `no-useless-catch`, Biome's `noUselessCatch`;
//   - an unused parameter: `unicorn/prefer-optional-catch-binding`, Biome's
//     `noUselessCatchBinding`, and `no-unused-vars` / Biome's `noUnusedVariables`.
//
// This library stands on its own on purpose. `filenames-lib.cjs` and `tvi-lib.cjs`, which earlier
// topics share, load `length-lib.cjs`, and that loads `eslint-plugin-sonarjs`, whose licence
// excludes using it with AI tools. So nothing here requires them: the file inventory follows
// `filenames-lib.cjs` and `length-lib.cjs`'s test collection, and the runners, the type-check
// overlay and the git helpers follow `tvi-lib.cjs`. The hook below refuses to resolve the plugin
// at all, from any script that loads this file.
//
// What's here: the repos and file groups; the handler inventory (`inventoryFile`) and its
// classifier; Ultracite's settings for the focus rules, read from its own preset files; runners
// for Oxlint, ESLint and Biome with the positions converted to UTF-16 offsets; the join from a
// diagnostic to a handler; git on the history clones. The type-check overlay is in swe-types.cjs.
//
// Nothing from a clone is run, built or installed. Clones are read; git runs with
// GIT_NO_LAZY_FETCH=1.
"use strict";

const nodeModule = require("node:module");

const FORBIDDEN = /eslint-plugin-sonarjs/u;
nodeModule.registerHooks({
  resolve(specifier, context, nextResolve) {
    const r = nextResolve(specifier, context);
    if (FORBIDDEN.test(specifier) || FORBIDDEN.test(r.url)) {
      throw new Error(
        `refused to load ${specifier}: off limits for this topic`
      );
    }
    return r;
  },
});

process.env.CORPUS_REPO_LISTS ??= "repos-accessibility.json";

const { execFileSync, spawnSync } = require("node:child_process");
const {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} = require("node:fs");
const { homedir, tmpdir } = require("node:os");
const { dirname, join, relative, resolve, sep } = require("node:path");
const { pathToFileURL } = require("node:url");

const {
  EXCLUDED_DIR_NAMES,
  EXCLUDED_FILE_PATTERNS,
  collect,
  config: corpusConfig,
  getRepo,
} = require("./collect-files.cjs");

const HERE = resolve(__dirname, "..");
const ULTRACITE = resolve(HERE, "..", "..");
const CLI = join(ULTRACITE, "packages/cli");
const TOPIC = "swallowed-errors";
const RESULTS_DIR = join(HERE, "results", TOPIC);
const OUT_DIR = join(HERE, "out", TOPIC);
const CALIBRATION_DIR = join(HERE, "calibration", TOPIC);
const EXAMPLES_DIR = join(HERE, "examples", TOPIC);
const HISTORY_DIR = join(HERE, "repos", "history");
// Mirrors, fixed copies and every generated linter config live here, outside the repo.
const TMP =
  process.env.SWE_TMP ?? join(tmpdir(), "ultracite-research-swallowed-errors");

const CORE = [
  "zod",
  "hono",
  "trpc",
  "vite",
  "astro",
  "excalidraw",
  "next.js",
  "vscode",
];
const REACT = ["shadcn", "radix", "react-aria", "supabase"];
const EXTERNAL = [...CORE, ...REACT];
const DOGFOOD = ["ultracite"];
const ALL = [...EXTERNAL, ...DOGFOOD];
const setOf = (name) =>
  CORE.includes(name) ? "core" : REACT.includes(name) ? "react" : "dogfood";

// ── arguments ──────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1];
};
const flag = (name) => args.includes(`--${name}`);
const selectedRepos = (fallback = ALL) => {
  const only = (arg("repos", "") || "").split(",").filter(Boolean);
  return only.length > 0 ? only : fallback;
};

// ── tools ──────────────────────────────────────────────────────────────
const fromCli = (name) => require(require.resolve(name, { paths: [CLI] }));
const pkgJson = (name, base) => {
  try {
    return require(require.resolve(`${name}/package.json`, { paths: [base] }));
  } catch {
    // Some packages don't export package.json; walk up from the entry instead.
  }
  let dir = dirname(require.resolve(name, { paths: [base] }));
  for (let i = 0; i < 6; i++) {
    const p = join(dir, "package.json");
    if (existsSync(p)) {
      const j = JSON.parse(readFileSync(p, "utf8"));
      if (j.name === name) {
        return j;
      }
    }
    dir = dirname(dir);
  }
  return { version: null };
};
const pkgDir = (name, base) =>
  dirname(require.resolve(`${name}/package.json`, { paths: [base] }));
const ts = fromCli("typescript");
const oxlintBin = join(pkgDir("oxlint", ULTRACITE), "bin", "oxlint");
const biomeBin = join(pkgDir("@biomejs/biome", CLI), "bin", "biome");
const tscBin = join(pkgDir("typescript", ULTRACITE), "bin", "tsc");
const run = (cmd, argv, opts = {}) =>
  spawnSync(cmd, argv, {
    encoding: "utf8",
    input: "",
    maxBuffer: 1 << 30,
    timeout: 600_000,
    ...opts,
  });
const toolVersions = () => ({
  node: process.version,
  oxlint: pkgJson("oxlint", ULTRACITE).version,
  eslint: pkgJson("eslint", CLI).version,
  "eslint-plugin-unicorn": pkgJson("eslint-plugin-unicorn", CLI).version,
  "@typescript-eslint/eslint-plugin": pkgJson(
    "@typescript-eslint/eslint-plugin",
    CLI
  ).version,
  "@typescript-eslint/parser": pkgJson("@typescript-eslint/parser", CLI)
    .version,
  "@biomejs/biome": pkgJson("@biomejs/biome", CLI).version,
  typescript: ts.version,
  git: run("git", ["--version"]).stdout.trim(),
});
const gitHead = (dir) => {
  const r = run("git", ["-C", dir, "rev-parse", "HEAD"]);
  return r.status === 0 ? r.stdout.trim() : null;
};

// ── the repos ──────────────────────────────────────────────────────────
const rootOf = (name) => getRepo(name).root;
const githubOf = (name) =>
  corpusConfig.repos.find((r) => r.name === name)?.github;
const shaCache = new Map();
const shaOf = (name) => {
  if (!shaCache.has(name)) {
    shaCache.set(name, gitHead(rootOf(name)) ?? "unknown");
  }
  return shaCache.get(name);
};
const permalink = (name, file, line = 1, endLine) =>
  `https://github.com/${githubOf(name)}/blob/${shaOf(name)}/${file}#L${line}${
    endLine && endLine !== line ? `-L${endLine}` : ""
  }`;

// ── files ──────────────────────────────────────────────────────────────
// Source is exactly collect-files.cjs's list, as in every topic. Tests are what that list drops for
// being tests, with the same other exclusions, plus the sibling test directories. Scripts are the
// repos' own script and build-tooling folders outside the measured packages, and config files
// inside them. Everything else (declarations, stories, generated, vendored, fixtures) is left out.
const SOURCE_EXT = /\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs)$/u;
const DTS = /\.d\.[cm]?ts$|\.d\.[\w-]+\.ts$/u;
const TEST_DIR_NAMES = new Set([
  "__tests__",
  "__test__",
  "__tests_dts__",
  "test",
  "tests",
]);
const TEST_FILE = [
  /\.(?:test|spec)\.[cm]?[jt]sx?$/u,
  /(?:^|[-_.])test-?utils?\.[cm]?[jt]sx?$/iu,
];
const CONFIG_NAME =
  /^(?:\.[\w-]+rc(?:\.[\w-]+)?\.[cm]?[jt]s|[\w.-]*\.config(?:\.[\w-]+)?\.[cm]?[jt]s)$/iu;
const GENERATED_NAME = /(?:\.gen\.|\.generated\.|\.auto\.)/u;
const LICENSE_RE =
  /(?:MIT License|The MIT License|Copyright \(c\)|@copyright|Permission is hereby granted|Licensed under the Apache)/iu;
const EXTRA_TEST_ROOTS = {
  astro: ["packages/astro/test"],
  "react-aria": ["packages/react-aria-components/test"],
  trpc: [
    "client",
    "next",
    "openapi",
    "react-query",
    "server",
    "tanstack-react-query",
    "upgrade",
  ].map((p) => `packages/${p}/test`),
  ultracite: ["packages/cli/__tests__"],
};
const SCRIPT_ROOTS = {
  astro: ["scripts", ".github/scripts", "packages/astro/performance"],
  excalidraw: ["scripts"],
  hono: ["build", "perf-measures"],
  "next.js": [],
  radix: [],
  "react-aria": [],
  shadcn: [],
  supabase: [
    "packages/ui/scripts",
    "packages/ui-patterns/scripts",
    "packages/icons/scripts",
  ],
  trpc: ["scripts", "www/scripts"],
  ultracite: ["packages/cli/scripts", "scripts"],
  vite: ["scripts", "packages/vite/scripts"],
  vscode: [],
  zod: ["scripts", ".github/scripts"],
};
const headOf = (abs) =>
  readFileSync(abs, "utf8").split("\n").slice(0, 40).join("\n");
const thirdParty = (repo, abs) => {
  const head = headOf(abs);
  return (
    LICENSE_RE.test(head) &&
    !(repo.ownCopyright && new RegExp(repo.ownCopyright, "u").test(head))
  );
};
const walkFiles = (root, dir, onFile, skipDir) => {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) {
    return;
  }
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isSymbolicLink() || e.name === "node_modules" || e.name === ".git") {
      continue;
    }
    const abs = join(dir, e.name);
    const rel = relative(root, abs).split(sep).join("/");
    if (e.isDirectory()) {
      if (!skipDir?.(e.name, rel)) {
        walkFiles(root, abs, onFile, skipDir);
      }
    } else {
      onFile(e.name, rel, abs);
    }
  }
};
const collectTests = (name) => {
  const repo = getRepo(name);
  const excludedPaths = (repo.exclude ?? []).map((p) => p.replace(/\/$/u, ""));
  const isRepoExcluded = (rel) =>
    excludedPaths.some((p) => rel === p || rel.startsWith(`${p}/`));
  const out = new Set();
  const roots = [...repo.include, ...(EXTRA_TEST_ROOTS[name] ?? [])];
  for (const inc of roots) {
    const extra = (EXTRA_TEST_ROOTS[name] ?? []).includes(inc);
    walkFiles(
      repo.root,
      join(repo.root, inc),
      (base, rel, abs) => {
        if (!SOURCE_EXT.test(base) || isRepoExcluded(rel)) {
          return;
        }
        const below = rel.slice(inc.length).split("/").slice(0, -1);
        const inTests = extra || below.some((d) => TEST_DIR_NAMES.has(d));
        if (!inTests && !TEST_FILE.some((re) => re.test(base))) {
          return;
        }
        if (
          EXCLUDED_FILE_PATTERNS.some(
            ([re, reason]) => re.test(base) && !reason.includes("test")
          ) ||
          thirdParty(repo, abs)
        ) {
          return;
        }
        out.add(rel);
      },
      (base, rel) =>
        !TEST_DIR_NAMES.has(base) &&
        (EXCLUDED_DIR_NAMES.has(base) || isRepoExcluded(rel))
    );
  }
  return [...out].sort();
};
const collectScripts = (name, taken) => {
  const repo = getRepo(name);
  const out = new Set();
  const add = (base, rel, abs) => {
    if (
      SOURCE_EXT.test(base) &&
      !DTS.test(base) &&
      !GENERATED_NAME.test(base) &&
      !TEST_FILE.some((re) => re.test(base)) &&
      !taken.has(rel) &&
      !thirdParty(repo, abs)
    ) {
      out.add(rel);
    }
  };
  for (const root of SCRIPT_ROOTS[name] ?? []) {
    walkFiles(repo.root, join(repo.root, root), add, (base) =>
      EXCLUDED_DIR_NAMES.has(base)
    );
  }
  // config files at the repo root and beside the measured packages
  const dirs = new Set([repo.root]);
  for (const inc of repo.include) {
    dirs.add(dirname(join(repo.root, inc)));
  }
  for (const dir of dirs) {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isFile() && CONFIG_NAME.test(e.name)) {
        const abs = join(dir, e.name);
        add(e.name, relative(repo.root, abs).split(sep).join("/"), abs);
      }
    }
  }
  return [...out].sort();
};
// The files each topic calls source: collect-files.cjs's list minus config and generated names, which
// earlier topics keep apart too.
const filesOf = (name) => {
  const all = collect(name).files;
  const source = all.filter((rel) => {
    const base = rel.split("/").at(-1);
    return !CONFIG_NAME.test(base) || base === "config.ts";
  });
  const configs = all.filter((rel) => !source.includes(rel));
  const taken = new Set(all);
  const tests = collectTests(name).filter((rel) => !taken.has(rel));
  for (const rel of tests) {
    taken.add(rel);
  }
  const scripts = [...configs, ...collectScripts(name, taken)];
  return [
    ...source.map((rel) => ({ group: "source", rel })),
    ...tests.map((rel) => ({ group: "test", rel })),
    ...scripts.map((rel) => ({ group: "script", rel })),
  ];
};
const GROUPS = ["source", "test", "script"];

// ── the handler inventory ──────────────────────────────────────────────
const scriptKindOf = (rel) => {
  if (/\.[cm]?ts$/u.test(rel)) {
    return ts.ScriptKind.TS;
  }
  if (rel.endsWith(".tsx")) {
    return ts.ScriptKind.TSX;
  }
  return ts.ScriptKind.JSX;
};
const parse = (rel, text) =>
  ts.createSourceFile(
    rel,
    text,
    ts.ScriptTarget.Latest,
    true,
    scriptKindOf(rel)
  );
const strip = (node) => {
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
const isFn = (n) =>
  ts.isArrowFunction(n) ||
  ts.isFunctionExpression(n) ||
  ts.isFunctionDeclaration(n) ||
  ts.isMethodDeclaration(n) ||
  ts.isGetAccessor(n) ||
  ts.isSetAccessor(n) ||
  ts.isConstructorDeclaration(n);

// Calls outside nested functions: how much a `try` protects.
const countCalls = (nodes) => {
  let calls = 0;
  let awaits = 0;
  const callees = [];
  const visit = (n) => {
    if (isFn(n) || ts.isClassLike(n)) {
      return;
    }
    if (
      ts.isCallExpression(n) ||
      ts.isNewExpression(n) ||
      ts.isTaggedTemplateExpression(n)
    ) {
      calls += 1;
      const callee = ts.isTaggedTemplateExpression(n) ? n.tag : n.expression;
      callees.push(
        `${ts.isNewExpression(n) ? "new " : ""}${callee.getText()}`
          .replaceAll(/\s+/gu, " ")
          .slice(0, 80)
      );
    }
    if (ts.isAwaitExpression(n)) {
      awaits += 1;
    }
    ts.forEachChild(n, visit);
  };
  for (const n of nodes) {
    visit(n);
  }
  return { awaits, callees, calls };
};

// The comments inside a block, outside its nested nodes' own strings.
const commentsIn = (text, from, to, tsx) => {
  const scanner = ts.createScanner(
    ts.ScriptTarget.Latest,
    false,
    tsx ? ts.LanguageVariant.JSX : ts.LanguageVariant.Standard,
    text,
    undefined,
    from,
    to - from
  );
  const out = [];
  let kind = scanner.scan();
  const stack = [];
  while (kind !== ts.SyntaxKind.EndOfFileToken) {
    if (
      kind === ts.SyntaxKind.SingleLineCommentTrivia ||
      kind === ts.SyntaxKind.MultiLineCommentTrivia
    ) {
      out.push(scanner.getTokenText());
    } else if (kind === ts.SyntaxKind.TemplateHead) {
      stack.push("t");
    } else if (kind === ts.SyntaxKind.OpenBraceToken) {
      stack.push("b");
    } else if (kind === ts.SyntaxKind.CloseBraceToken) {
      if (stack.at(-1) === "t") {
        kind = scanner.reScanTemplateToken(false);
        if (kind === ts.SyntaxKind.TemplateTail) {
          stack.pop();
        }
      } else {
        stack.pop();
      }
    } else if (
      kind === ts.SyntaxKind.SlashToken ||
      kind === ts.SyntaxKind.SlashEqualsToken
    ) {
      // a regex where a value can start; division otherwise
      const before = text.slice(from, scanner.getTokenStart()).trimEnd();
      if (/(?:^|[(,=:[!&|?{};+\-*%~^<>]|\breturn|\btypeof)$/u.test(before)) {
        scanner.reScanSlashToken();
      }
    }
    kind = scanner.scan();
  }
  return out;
};
const commentText = (c) =>
  c
    .replace(/^\/\/+/u, "")
    .replace(/^\/\*+/u, "")
    .replace(/\*+\/$/u, "")
    .replaceAll(/^\s*\*\s?/gmu, "")
    .replaceAll(/\s+/gu, " ")
    .trim();
// A comment that only says the error is ignored, and nothing about why.
const WORD_ONLY =
  /^(?:(?:just |silently |intentionally |deliberately |safely )?(?:ignored?|ignoring|swallow(?:ed)?|suppress(?:ed)?|skip(?:ped)?|noop|no-op|no op|do nothing|nothing(?: to do)?|empty|pass|continue|fall ?through|not? ?handled)(?: (?:the |this |any |all )?(?:error|errors|exception|exceptions|failure|failures|err|it|this|here|silently|block|catch))*|(?:intentionally|deliberately) (?:empty|ignored|left empty|blank|left blank))[\s.!…]*$/iu;
const commentKind = (comments) => {
  const texts = comments.map(commentText).filter(Boolean);
  if (comments.length === 0) {
    return "none";
  }
  if (texts.length === 0) {
    return "blank";
  }
  const own = texts.filter(
    (t) => !/^(?:eslint|oxlint|biome|prettier|istanbul|c8|v8|@ts-|#)/iu.test(t)
  );
  if (own.length === 0) {
    return "directive";
  }
  if (own.every((t) => WORD_ONLY.test(t))) {
    return "word";
  }
  return "text";
};

const LOG_CALL =
  /(?:^|\.)console(?:\?)?\.\w+$|(?:^|\.|_)(?:log|logger|logging|logService|_logService|trace|telemetry)(?:\(\))?(?:\?)?(?:\.\w+)?$|(?:^|\.)(?:logger|log|Log|logService|_logService|reporter)(?:\?)?\.\w+$|^(?:debug|warn|warnOnce|errorOnce|logError|logWarning|log[A-Z]\w*|print\w*)$|(?:^|\.)(?:warn|warnOnce|errorOnce|debug|info|trace)$|^error$/u;
const THROWING_CALL = /(?:^|\.)throw[A-Z]\w*$|^this\.error$/u;
const REPORT_CALL =
  /captureException|captureMessage|captureCritical|reportError|reportException|onUnexpected\w*Error|trackError|recordException|recordError|setStatus|(?:^|\.)notify|toast(?!\.success)|showError|showNotification|onError|handleError|errorHandler|(?:^|\.)emit$|process\.exit|(?:^|\.)fail(?:ed|ure)?$|addIssue|setError|set\w*Error\w*|set\w*Fail\w*|(?:^|\.)abort$|(?:^|\.)destroy$|reject\w*$|(?:^|\.)next$|(?:^|\.)done$|(?:^|\.)pushError|errors?\.push$|issues?\.push$|invalid\w*$|onFail\w*|onerror(?:\.call)?$|sendError|writeHead$|redirect$|(?:^|\.)(?:badRequest|internalServerError|serverError|notFound|onNotFound|fatal)$|exitWithError|printAndExit|(?:^|\.)report[A-Z]\w*$|missing\w*\.push$|errored\w*\.\w+$|handleUnrepresentable$|_getInvalidInput$|renderDefaultError$/u;
// A string argument that says something failed: `requestFullReload("failed to import …")`.
const FAILURE_TEXT =
  /\b(?:fail(?:ed|ure|s)?|error|could ?n[o’']t|cannot|can['’]t|unable|unexpected|not (?:found|supported|available))\b/iu;
const FAILURE_KEY =
  /^(?:error|errors|err|issues|reason|failure|failed|isError|hasError|errorMessage|message|cause|rejected|unavailable|invalid)$/u;
const OK_KEY = /^(?:ok|success|succeeded|valid|isValid|isOk)$/u;

const isFalse = (n) => n?.kind === ts.SyntaxKind.FalseKeyword;
// An object literal that tells the caller something failed: `{ ok: false }`, `{ error: "…" }`.
const signalsFailure = (expr) => {
  const e = strip(expr);
  if (!e || !ts.isObjectLiteralExpression(e)) {
    return false;
  }
  return e.properties.some((p) => {
    if (!p.name || !(ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))) {
      return false;
    }
    const key = p.name.text;
    if (OK_KEY.test(key)) {
      return ts.isPropertyAssignment(p) && isFalse(strip(p.initializer));
    }
    if (!FAILURE_KEY.test(key)) {
      return /^(?:status|type|kind|result|state)$/u.test(key)
        ? ts.isPropertyAssignment(p) &&
            /^["'`](?:\w*(?:error|fail|invalid|reject)\w*)["'`]$/iu.test(
              p.initializer.getText()
            )
        : false;
    }
    if (!ts.isPropertyAssignment(p)) {
      return true;
    }
    const v = strip(p.initializer);
    return !(
      isFalse(v) ||
      v.kind === ts.SyntaxKind.NullKeyword ||
      (ts.isIdentifier(v) && v.text === "undefined") ||
      (ts.isStringLiteralLike(v) && v.text === "") ||
      (ts.isArrayLiteralExpression(v) && v.elements.length === 0)
    );
  });
};
// What the caller gets back: the shapes an empty or missing result has too.
const valueShape = (expr) => {
  if (!expr) {
    return "void";
  }
  const e = strip(expr);
  if (ts.isAwaitExpression(e)) {
    return valueShape(e.expression);
  }
  if (e.kind === ts.SyntaxKind.NullKeyword) {
    return "null";
  }
  if (ts.isIdentifier(e) && e.text === "undefined") {
    return "undefined";
  }
  if (ts.isVoidExpression(e)) {
    return "undefined";
  }
  if (isFalse(e)) {
    return "false";
  }
  if (e.kind === ts.SyntaxKind.TrueKeyword) {
    return "true";
  }
  if (ts.isArrayLiteralExpression(e)) {
    return e.elements.length === 0 ? "[]" : "array";
  }
  if (ts.isObjectLiteralExpression(e)) {
    if (signalsFailure(e)) {
      return "failure-object";
    }
    return e.properties.length === 0 ? "{}" : "object";
  }
  if (ts.isStringLiteralLike(e)) {
    return e.text === "" ? '""' : "string";
  }
  if (ts.isNumericLiteral(e) || ts.isPrefixUnaryExpression(e)) {
    return "number";
  }
  if (ts.isBlock(e)) {
    return "void";
  }
  if (ts.isIdentifier(e) || ts.isPropertyAccessExpression(e)) {
    return "variable";
  }
  if (ts.isCallExpression(e) || ts.isNewExpression(e)) {
    if (
      ts.isPropertyAccessExpression(e.expression) &&
      e.expression.getText() === "Promise.resolve"
    ) {
      return valueShape(e.arguments?.[0]);
    }
    return "call";
  }
  return "expression";
};
// Shapes a caller can't tell from an ordinary empty result.
const LOOKS_NORMAL = new Set([
  "null",
  "undefined",
  "void",
  "[]",
  "{}",
  "false",
  '""',
]);

const bindingNames = (name, out = []) => {
  if (!name) {
    return out;
  }
  if (ts.isIdentifier(name)) {
    out.push(name.text);
  } else {
    for (const el of name.elements) {
      if (ts.isBindingElement(el)) {
        bindingNames(el.name, out);
      }
    }
  }
  return out;
};
const declaresName = (fn, name) =>
  (fn.parameters ?? []).some((p) => bindingNames(p.name).includes(name));

// Every use of the caught error in a handler body, by the outermost thing it flows into.
const usesOf = (body, names) => {
  // name → "error" (the object itself) or "derived" (its message, a property, a string)
  const tracked = new Map(names.map((n) => [n, "error"]));
  const uses = [];
  const seen = new Set();
  const classify = (id, level) => {
    let how = null;
    let derived = level === "derived";
    let child = id;
    let sink = null;
    let logged = false;
    let throwCause = false;
    let throwArg = false;
    let inspect = false;
    let instanceofTest = false;
    for (let p = id.parent; p && child !== body; child = p, p = p.parent) {
      if (
        ts.isPropertyAccessExpression(p) &&
        p.expression === child &&
        !(
          ts.isCallExpression(p.parent) &&
          p.parent.expression === p &&
          p.name.text === "toString"
        )
      ) {
        if (
          ts.isBinaryExpression(p.parent) &&
          p.parent.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
          p.parent.left === p &&
          strip(child) === id
        ) {
          how ??= "mutated";
          derived = false;
          break;
        }
        derived = true;
      } else if (
        ts.isElementAccessExpression(p) ||
        ts.isTemplateSpan(p) ||
        (ts.isBinaryExpression(p) &&
          p.operatorToken.kind === ts.SyntaxKind.PlusToken)
      ) {
        derived = true;
      } else if (ts.isVoidExpression(p)) {
        return null;
      } else if (
        ts.isBinaryExpression(p) &&
        (p.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword ||
          p.operatorToken.kind === ts.SyntaxKind.InKeyword)
      ) {
        instanceofTest = true;
      } else if (ts.isPropertyAssignment(p) && p.initializer === child) {
        if (p.name.getText() === "cause" && !derived) {
          throwCause = true;
        }
      } else if (ts.isShorthandPropertyAssignment(p) && !derived) {
        if (p.name.text === "cause") {
          throwCause = true;
        }
      } else if (ts.isConditionalExpression(p) && p.condition === child) {
        inspect = true;
      } else if (
        ts.isCallExpression(p) ||
        ts.isNewExpression(p) ||
        ts.isTaggedTemplateExpression(p)
      ) {
        const callee = (p.expression ?? p.tag).getText();
        if (p.expression === child || p.tag === child) {
          // error.toString(), or a method on the error
          derived = true;
          continue;
        }
        if (
          /^(?:String|JSON\.stringify|util\.inspect|inspect)$/u.test(callee)
        ) {
          derived = true;
          continue;
        }
        if (LOG_CALL.test(callee) && !REPORT_CALL.test(callee)) {
          logged = true;
        }
        if (!derived && !instanceofTest) {
          throwArg = true;
        }
        sink = {
          callee: callee.replaceAll(/\s+/gu, " ").slice(0, 80),
          new: ts.isNewExpression(p),
        };
      } else if (ts.isThrowStatement(p)) {
        how = throwCause
          ? "throw-cause"
          : child === strip(child) && strip(p.expression) === id
            ? "throw-same"
            : strip(p.expression) === id
              ? "throw-same"
              : throwArg && !derived
                ? "throw-arg"
                : derived || inspect || instanceofTest
                  ? "throw-derived"
                  : "throw-same";
        break;
      } else if (
        (ts.isIfStatement(p) ||
          ts.isWhileStatement(p) ||
          ts.isDoStatement(p) ||
          ts.isSwitchStatement(p)) &&
        p.expression === child
      ) {
        how = "condition";
        break;
      } else if (ts.isCaseClause(p) && p.expression === child) {
        how = "condition";
        break;
      } else if (ts.isReturnStatement(p)) {
        how = sink ? (logged ? "logged" : "passed") : "returned";
        if (!sink && (inspect || instanceofTest)) {
          how = "test-in-value";
        }
        break;
      } else if (ts.isVariableDeclaration(p) && p.initializer) {
        // an alias or something derived from it: follow the new name
        for (const n of bindingNames(p.name)) {
          if (!tracked.has(n)) {
            tracked.set(
              n,
              derived || inspect || instanceofTest || !ts.isIdentifier(p.name)
                ? "derived"
                : sink
                  ? sink.new && throwCause
                    ? "carrier"
                    : "from-call"
                  : "error"
            );
          }
        }
        how = "alias";
        break;
      } else if (
        ts.isBinaryExpression(p) &&
        p.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
        p.operatorToken.kind <= ts.SyntaxKind.LastAssignment &&
        p.right === child
      ) {
        if (
          ts.isPropertyAccessExpression(p.left) &&
          p.left.name.text === "cause"
        ) {
          how = "throw-cause";
        } else {
          how = sink ? (logged ? "logged" : "passed") : "assigned";
        }
        break;
      } else if (
        ts.isExpressionStatement(p) ||
        (ts.isBinaryExpression(p) &&
          /^(?:AmpersandAmpersand|BarBar|QuestionQuestion)Token$/u.test(
            ts.SyntaxKind[p.operatorToken.kind]
          ) &&
          p.left === child &&
          !sink &&
          ts.isExpressionStatement(p.parent))
      ) {
        if (!ts.isExpressionStatement(p)) {
          how = "condition";
          break;
        }
        if (
          ts.isCallExpression(p.expression) &&
          THROWING_CALL.test(p.expression.expression.getText())
        ) {
          how = throwCause
            ? "throw-cause"
            : throwArg && !derived
              ? "throw-arg"
              : "throw-derived";
          break;
        }
        how = sink ? (logged ? "logged" : "passed") : "bare";
        break;
      } else if (isFn(p) && p !== body) {
        // used inside a closure: keep climbing to see what the closure flows into
        sink ??= { callee: "(closure)", new: false };
      }
    }
    if (how === null) {
      // the body itself is an expression: `(e) => f(e)`, `(e) => e`
      how = sink ? (logged ? "logged" : "passed") : "returned";
      if (!sink && (inspect || instanceofTest)) {
        how = "test-in-value";
      }
    }
    return { derived, how, sink: sink?.callee ?? null };
  };
  const visit = (n, shadow) => {
    if (isFn(n)) {
      const hidden = [...tracked.keys()].filter((x) => declaresName(n, x));
      const inner = new Set([...shadow, ...hidden]);
      ts.forEachChild(n, (c) => visit(c, inner));
      return;
    }
    if (ts.isCatchClause(n) && n.variableDeclaration) {
      const inner = new Set([
        ...shadow,
        ...bindingNames(n.variableDeclaration.name),
      ]);
      ts.forEachChild(n, (c) => visit(c, inner));
      return;
    }
    if (ts.isIdentifier(n) && tracked.has(n.text) && !shadow.has(n.text)) {
      const p = n.parent;
      const isName =
        (ts.isPropertyAccessExpression(p) && p.name === n) ||
        (ts.isPropertyAssignment(p) && p.name === n) ||
        (ts.isBindingElement(p) && (p.name === n || p.propertyName === n)) ||
        (ts.isVariableDeclaration(p) && p.name === n) ||
        (ts.isParameter(p) && p.name === n) ||
        (ts.isMethodDeclaration(p) && p.name === n) ||
        ts.isTypeReferenceNode(p) ||
        ts.isTypeQueryNode(p) ||
        ts.isJsxAttribute(p) ||
        ts.isLabeledStatement(p) ||
        (ts.isBinaryExpression(p) &&
          p.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
          p.left === n);
      if (!isName && !seen.has(n)) {
        seen.add(n);
        const level = tracked.get(n.text);
        const u = classify(
          n,
          level === "error" || level === "from-call" ? "error" : "derived"
        );
        if (u) {
          if (level === "carrier" && u.how === "throw-same") {
            u.how = "throw-cause";
          } else if (level === "carrier" && u.how.startsWith("throw")) {
            u.how = "throw-cause";
          } else if (level === "from-call" && u.how === "throw-same") {
            u.how = "throw-arg";
          } else if (level === "derived" && u.how === "throw-same") {
            u.how = "throw-derived";
          }
          uses.push({ ...u, node: n });
        }
      }
    }
    ts.forEachChild(n, (c) => visit(c, shadow));
  };
  visit(body, new Set());
  // `return { error: e instanceof Error ? e.message : String(e) }` formats the error it returns;
  // `return isNotFound(e) ? null : fallback` decides by it
  const returns = uses.some((u) => u.how === "returned");
  for (const u of uses) {
    if (u.how === "test-in-value") {
      u.how = returns ? "returned" : "condition";
    }
  }
  return { tracked, uses };
};

const enclosing = (node, stop, test) => {
  for (let p = node.parent; p && p !== stop; p = p.parent) {
    if (test(p)) {
      return p;
    }
  }
  return null;
};
const declaredIn = (body, name) => {
  let hit = false;
  const visit = (n) => {
    if (ts.isVariableDeclaration(n) && bindingNames(n.name).includes(name)) {
      hit = true;
    }
    if (!hit) {
      ts.forEachChild(n, visit);
    }
  };
  visit(body);
  return hit;
};
// The throws a handler makes itself (not inside a nested function), with how each carries the error.
const throwsOf = (body, names, uses, tracked, sf) => {
  const out = [];
  const visit = (n) => {
    // a nested function's throws leave that function, and a nested catch's belong to that catch
    if (n !== body && (isFn(n) || ts.isClassLike(n) || ts.isCatchClause(n))) {
      return;
    }
    const rejecting =
      ts.isReturnStatement(n) &&
      n.expression &&
      ts.isCallExpression(strip(n.expression)) &&
      strip(n.expression).expression.getText() === "Promise.reject"
        ? strip(n.expression).arguments[0]
        : null;
    // `throwNotFound(id)`, and the plugin context's `this.error(…)` (Rollup, Vite): both throw
    const helper =
      ts.isExpressionStatement(n) &&
      ts.isCallExpression(n.expression) &&
      THROWING_CALL.test(n.expression.expression.getText(sf))
        ? n.expression
        : null;
    if (ts.isThrowStatement(n) || rejecting || helper) {
      const expr = strip(helper ?? rejecting ?? n.expression);
      const mine = uses.filter(
        (u) => u.node.pos >= n.pos && u.node.end <= n.end
      );
      let carries;
      let picks = false;
      const branches = ts.isConditionalExpression(expr)
        ? [strip(expr.whenTrue), strip(expr.whenFalse)]
        : [];
      const isError = (e) =>
        ts.isIdentifier(e) &&
        (tracked.get(e.text) === "error" || names.includes(e.text));
      if (branches.some(isError)) {
        // `throw e instanceof Error ? e : new Error(String(e))` rethrows it, normalised;
        // `throw e === KNOWN ? new KnownError() : e` picks by what it is
        const other = branches.find((b) => !isError(b));
        carries = "same";
        picks =
          other !== undefined &&
          !uses.some((u) => u.node.pos >= other.pos && u.node.end <= other.end);
      } else if (
        ts.isIdentifier(expr) &&
        (tracked.get(expr.text) === "error" || names.includes(expr.text))
      ) {
        carries = "same";
      } else if (mine.some((u) => u.how === "throw-cause")) {
        carries = "cause";
      } else if ((rejecting || helper) && mine.some((u) => !u.derived)) {
        carries = "arg";
      } else if (mine.some((u) => u.how === "throw-arg")) {
        carries = "arg";
      } else if (mine.length > 0) {
        carries = "derived";
      } else {
        carries = "none";
        if (ts.isIdentifier(expr)) {
          // `const e2 = new Error(); e2.cause = err; throw e2;`, or a variable built from the error
          const how = uses.find(
            (u) =>
              u.how === "throw-cause" &&
              ts.isBinaryExpression(u.node.parent) &&
              ts.isPropertyAccessExpression(u.node.parent.left) &&
              u.node.parent.left.expression.getText(sf) === expr.text
          );
          if (how) {
            carries = "cause";
          } else if (!declaredIn(body, expr.text)) {
            // an error that existed before this one was caught
            carries = "other";
          }
        }
      }
      const cond = enclosing(
        n,
        body,
        (p) =>
          ts.isIfStatement(p) ||
          ts.isSwitchStatement(p) ||
          ts.isTryStatement(p) ||
          ts.isForStatement(p) ||
          ts.isForOfStatement(p) ||
          ts.isWhileStatement(p)
      );
      out.push({
        carries,
        conditional: Boolean(cond),
        expr: expr.getText(sf).replaceAll(/\s+/gu, " ").slice(0, 160),
        kind: ts.isNewExpression(expr)
          ? "new"
          : ts.isCallExpression(expr)
            ? "call"
            : ts.isIdentifier(expr)
              ? "identifier"
              : "other",
        name:
          ts.isNewExpression(expr) || ts.isCallExpression(expr)
            ? expr.expression.getText(sf).slice(0, 60)
            : null,
        picks,
        start: n.getStart(sf),
        via: helper ? "helper" : rejecting ? "Promise.reject" : "throw",
      });
    }
    ts.forEachChild(n, visit);
  };
  visit(body);
  return out;
};

// Anything that tells somebody without using the error: a log line, a toast, `reject(…)`, a result
// that says it failed, a variable named for a failure.
const signalsOf = (body, sf) => {
  const out = [];
  const visit = (n, nested) => {
    if (ts.isCallExpression(n) || ts.isNewExpression(n)) {
      const callee = n.expression.getText(sf).replaceAll(/\s+/gu, " ");
      const bare = (n.arguments?.length ?? 0) === 0;
      if (
        REPORT_CALL.test(callee) &&
        !(bare && /(?:^|\.)(?:next|done|emit)$/u.test(callee))
      ) {
        out.push({ callee: callee.slice(0, 80), how: "report" });
      } else if (LOG_CALL.test(callee)) {
        out.push({ callee: callee.slice(0, 80), how: "log" });
      } else if (/\.error$/u.test(callee)) {
        // a stream's or an observer's error channel
        out.push({ callee: callee.slice(0, 80), how: "report" });
      } else if (
        /(?:^|\.)status$/u.test(callee) &&
        Number(n.arguments?.[0]?.getText(sf)) >= 400
      ) {
        out.push({
          callee: `${callee}(${n.arguments[0].getText(sf)})`,
          how: "report",
        });
      } else if ((n.arguments ?? []).some(signalsFailure)) {
        out.push({ callee: callee.slice(0, 80), how: "failure-state" });
      } else if (
        (n.arguments ?? []).some((a) => {
          const v = strip(a);
          return (
            (ts.isStringLiteralLike(v) || ts.isTemplateExpression(v)) &&
            FAILURE_TEXT.test(v.getText(sf))
          );
        })
      ) {
        out.push({ callee: callee.slice(0, 80), how: "message" });
      }
    }
    if (ts.isReturnStatement(n) && !nested && n.expression) {
      if (signalsFailure(n.expression)) {
        out.push({ callee: "return", how: "failure-result" });
      }
      const e = strip(n.expression);
      if (ts.isNewExpression(e) && /Error$/u.test(e.expression.getText(sf))) {
        out.push({ callee: "return new Error", how: "failure-result" });
      }
    }
    if (
      ts.isBinaryExpression(n) &&
      n.operatorToken.kind === ts.SyntaxKind.EqualsToken
    ) {
      const left = n.left.getText(sf);
      const right = strip(n.right);
      if (
        (/(?:^|\.|_)(?:\w*(?:[eE]rror|[fF]ailed|[fF]ailure|[iI]nvalid)\w*)$/u.test(
          left
        ) &&
          !isFalse(right) &&
          right.kind !== ts.SyntaxKind.NullKeyword &&
          right.getText(sf) !== "undefined") ||
        signalsFailure(right) ||
        /(?:^|\.)(?:exitCode|statusCode)$/u.test(left)
      ) {
        out.push({ callee: left.slice(0, 60), how: "failure-state" });
      }
    }
    ts.forEachChild(n, (c) =>
      visit(c, nested || (n !== body && isFn(n)) || isFn(c))
    );
  };
  if (ts.isBlock(body)) {
    visit(body, false);
  } else {
    visit(body, false);
    if (signalsFailure(body)) {
      out.push({ callee: "return", how: "failure-result" });
    }
  }
  return out;
};

const CATEGORIES = [
  "rethrown",
  "wrapped-cause",
  "wrapped-arg",
  "wrapped-message",
  "wrapped-nothing",
  "throws-other",
  "inspected",
  "passed",
  "logged",
  "reported-without-error",
  "silent-fallback",
  "silent-comment",
  "silent-empty",
];
const SILENT = new Set(["silent-fallback", "silent-comment", "silent-empty"]);

// What a handler body does when it finishes.
const completionOf = (body, sf) => {
  if (!ts.isBlock(body)) {
    return { shape: valueShape(body), type: "return" };
  }
  const last = body.statements.at(-1);
  if (!last) {
    return { shape: "void", type: "falls-through" };
  }
  if (ts.isReturnStatement(last)) {
    return { shape: valueShape(last.expression), type: "return" };
  }
  if (ts.isContinueStatement(last) || ts.isBreakStatement(last)) {
    return { shape: null, type: "loop-control" };
  }
  if (ts.isThrowStatement(last)) {
    return { shape: null, type: "throw" };
  }
  if (
    ts.isExpressionStatement(last) &&
    /process\.exit/u.test(last.getText(sf))
  ) {
    return { shape: null, type: "exit" };
  }
  const assigns = body.statements.filter(
    (s) =>
      ts.isExpressionStatement(s) &&
      ts.isBinaryExpression(s.expression) &&
      s.expression.operatorToken.kind === ts.SyntaxKind.EqualsToken
  );
  if (assigns.length > 0) {
    return {
      shape: valueShape(assigns.at(-1).expression.right),
      type: "assigns",
    };
  }
  return { shape: "void", type: "falls-through" };
};

const classifyHandler = ({ body, names, sf, text, tsx }) => {
  const isBlock = ts.isBlock(body);
  const statements = isBlock ? body.statements.length : 1;
  const comments = isBlock
    ? commentsIn(text, body.getStart(sf) + 1, body.end - 1, tsx)
    : [];
  const { uses, tracked } = usesOf(body, names);
  const throws = isBlock ? throwsOf(body, names, uses, tracked, sf) : [];
  const signals = signalsOf(body, sf);
  const live = uses.filter((u) => u.how !== "alias" && u.how !== "bare");
  const inspects =
    live.some((u) => u.how === "condition") || throws.some((t) => t.picks);
  const top = throws.filter((t) => !t.conditional);
  let category;
  if (inspects) {
    category = "inspected";
  } else if (throws.length > 0) {
    const t = (top.length > 0 ? top : throws).at(-1);
    category = {
      arg: "wrapped-arg",
      cause: "wrapped-cause",
      derived: "wrapped-message",
      none: "wrapped-nothing",
      other: "throws-other",
      same: "rethrown",
    }[t.carries];
  } else if (live.length > 0) {
    category = live.every((u) => u.how === "logged") ? "logged" : "passed";
  } else if (signals.length > 0) {
    category = "reported-without-error";
  } else if (statements === 0) {
    category = comments.length > 0 ? "silent-comment" : "silent-empty";
  } else {
    category = "silent-fallback";
  }
  const completion = completionOf(body, sf);
  return {
    aliasOnly: uses.length > 0 && live.length === 0,
    category,
    commentKind: commentKind(comments),
    comments: comments.map(commentText),
    completion: completion.type,
    errorUsed: live.length > 0,
    // a new error thrown in this handler that doesn't carry the caught one
    lostCauses: throws.filter(
      (t) => t.carries === "derived" || t.carries === "none"
    ).length,
    looksNormal:
      completion.type === "return" || completion.type === "assigns"
        ? LOOKS_NORMAL.has(completion.shape)
        : completion.type === "falls-through"
          ? null
          : false,
    returnShape: completion.shape,
    signals: signals.slice(0, 4),
    silent: SILENT.has(category),
    sinks: [...new Set(live.map((u) => u.sink).filter(Boolean))].slice(0, 4),
    statements,
    throws,
    uses: Object.fromEntries(
      [...new Set(live.map((u) => u.how))].map((h) => [
        h,
        live.filter((u) => u.how === h).length,
      ])
    ),
  };
};

// Where a passed error goes, for the `passed` category.
const passedTo = (h) => {
  if (h.category !== "passed") {
    return null;
  }
  const s = h.sinks.join(" ");
  if (
    /(?:^|[\s.])reject\w*(?:$|\s)/u.test(s) ||
    /^reject$/u.test(h.reference ?? "")
  ) {
    return "reject";
  }
  if (
    /captureException|captureMessage|reportError|onUnexpected|recordException|trackError|recordError/u.test(
      s
    )
  ) {
    return "error-reporter";
  }
  if (/toast|notify|showError|showNotification/u.test(s)) {
    return "toast";
  }
  if (
    h.sinks.some((c) => LOG_CALL.test(c) && !REPORT_CALL.test(c)) &&
    !h.uses.returned &&
    !h.uses.assigned
  ) {
    return "log-and-more";
  }
  if (h.uses.returned || h.completion === "return") {
    return "returned";
  }
  if (h.uses.assigned || /(?:^|\s)set[A-Z]\w*/u.test(s)) {
    return "state";
  }
  return "callback";
};

const enclosingName = (node, sf) => {
  for (let p = node.parent; p; p = p.parent) {
    if (
      (ts.isFunctionDeclaration(p) ||
        ts.isMethodDeclaration(p) ||
        ts.isFunctionExpression(p) ||
        ts.isGetAccessor(p) ||
        ts.isSetAccessor(p)) &&
      p.name
    ) {
      return p.name.getText(sf);
    }
    if (ts.isConstructorDeclaration(p)) {
      return "constructor";
    }
    if (
      (ts.isArrowFunction(p) || ts.isFunctionExpression(p)) &&
      p.parent &&
      (ts.isVariableDeclaration(p.parent) ||
        ts.isPropertyAssignment(p.parent) ||
        ts.isPropertyDeclaration(p.parent))
    ) {
      return p.parent.name.getText(sf);
    }
  }
  return null;
};
const NOOP_NAME = /^(?:_?noop|noOp|NOOP|_|identity|doNothing|\w*\.noop)$/u;

// Every catch clause and rejection handler in one file.
const inventoryFile = (rel, text) => {
  const sf = parse(rel, text);
  const tsx = /\.(?:tsx|jsx|js)$/u.test(rel);
  const lineOf = (at) => sf.getLineAndCharacterOfPosition(at).line + 1;
  const handlers = [];
  const visit = (n) => {
    if (ts.isTryStatement(n) && n.catchClause) {
      const c = n.catchClause;
      const decl = c.variableDeclaration;
      const names = decl ? bindingNames(decl.name) : [];
      const tried = countCalls(n.tryBlock.statements);
      handlers.push({
        kind: "catch",
        ...classifyHandler({ body: c.block, names, sf, text, tsx }),
        binding: decl
          ? ts.isIdentifier(decl.name)
            ? "identifier"
            : "destructured"
          : "none",
        bindingName: decl && ts.isIdentifier(decl.name) ? decl.name.text : null,
        blockStart: c.block.getStart(sf),
        end: c.end,
        fn: enclosingName(n, sf),
        hasFinally: Boolean(n.finallyBlock),
        line: lineOf(c.getStart(sf)),
        endLine: lineOf(c.end),
        paramStart: decl ? decl.getStart(sf) : null,
        start: c.getStart(sf),
        tryAwaits: tried.awaits,
        tryCallees: tried.callees.slice(0, 12),
        tryCalls: tried.calls,
        tryLine: lineOf(n.getStart(sf)),
        tryLines: lineOf(n.tryBlock.end) - lineOf(n.tryBlock.getStart(sf)) + 1,
        tryStart: n.getStart(sf),
        tryStatements: n.tryBlock.statements.length,
        type: decl?.type?.getText(sf) ?? null,
      });
    }
    if (
      ts.isCallExpression(n) &&
      ts.isPropertyAccessExpression(n.expression) &&
      ((n.expression.name.text === "catch" && n.arguments.length === 1) ||
        (n.expression.name.text === "then" && n.arguments.length === 2))
    ) {
      const via = n.expression.name.text;
      const h = strip(n.arguments.at(-1));
      const tried = countCalls([n.expression.expression]);
      const base = {
        end: h.end,
        fn: enclosingName(n, sf),
        kind: via === "catch" ? ".catch" : ".then",
        line: lineOf(h.getStart(sf)),
        endLine: lineOf(h.end),
        start: h.getStart(sf),
        tryAwaits: tried.awaits,
        tryCallees: tried.callees.slice(0, 12),
        tryCalls: tried.calls,
        tryLine: lineOf(n.getStart(sf)),
        tryStart: n.getStart(sf),
      };
      if (ts.isArrowFunction(h) || ts.isFunctionExpression(h)) {
        const p = h.parameters[0];
        handlers.push({
          ...base,
          ...classifyHandler({
            body: h.body,
            names: p ? bindingNames(p.name) : [],
            sf,
            text,
            tsx,
          }),
          binding: p
            ? ts.isIdentifier(p.name)
              ? "identifier"
              : "destructured"
            : "none",
          bindingName: p && ts.isIdentifier(p.name) ? p.name.text : null,
          blockStart: h.body.getStart(sf),
          form: ts.isBlock(h.body) ? "block" : "expression",
          paramStart: p ? p.getStart(sf) : null,
        });
      } else {
        const t = h.getText(sf).replaceAll(/\s+/gu, " ").slice(0, 80);
        const nullish =
          h.kind === ts.SyntaxKind.NullKeyword || t === "undefined";
        if (!(via === "then" && nullish)) {
          const noop = NOOP_NAME.test(t);
          const isLog = LOG_CALL.test(t) && !REPORT_CALL.test(t);
          handlers.push({
            ...base,
            binding: "none",
            category: noop ? "silent-fallback" : isLog ? "logged" : "passed",
            comments: [],
            commentKind: "none",
            completion: "return",
            errorUsed: !noop,
            form:
              ts.isIdentifier(h) || ts.isPropertyAccessExpression(h)
                ? "reference"
                : "value",
            looksNormal: noop,
            lostCauses: 0,
            reference: t,
            returnShape: noop ? "undefined" : "reference",
            signals: [],
            silent: noop,
            sinks: [t],
            statements: 0,
            throws: [],
            uses: {},
          });
        }
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return { handlers, parseErrors: sf.parseDiagnostics?.length ?? 0, sf };
};
// Zod's `.catch(value)` sets a schema's fallback; it isn't a promise method. Found by reading every
// `.catch(` whose receiver isn't a call that returns a promise. `zodItself` is for Zod's own code,
// where nearly every receiver is a schema.
const SCHEMA_CATCH =
  /(?:^|\W)z\d?\.\w|\bschema\b|\.(?:optional|nullable|default|nullish|coerce|enum|literal)\(/iu;
const isSchemaCatch = (h, text, zodItself = false) => {
  if (h.kind !== ".catch" || h.tryAwaits !== 0) {
    return false;
  }
  const receiver = text.slice(h.tryStart, h.start);
  return (
    (zodItself || SCHEMA_CATCH.test(receiver)) &&
    !/\b(?:fetch|import|Promise|async|await)\b/u.test(receiver)
  );
};
const countLines = (text) => {
  if (text.length === 0) {
    return 0;
  }
  const n = text.split("\n").length;
  return text.endsWith("\n") ? n - 1 : n;
};

// ── Ultracite's settings for the focus rules, from its own files ───────
const importDefault = async (file) =>
  (await import(pathToFileURL(file).href)).default;
const FOCUS = {
  empty: {
    biome: "noEmptyBlockStatements",
    eslint: "no-empty",
    oxlint: "no-empty",
  },
  cause: {
    biome: "useErrorCause",
    eslint: "preserve-caught-error",
    oxlint: "preserve-caught-error",
  },
  useless: {
    biome: "noUselessCatch",
    eslint: "no-useless-catch",
    oxlint: "no-useless-catch",
  },
  binding: {
    biome: "noUselessCatchBinding",
    eslint: "unicorn/prefer-optional-catch-binding",
    oxlint: "unicorn/prefer-optional-catch-binding",
  },
  unused: {
    biome: "noUnusedVariables",
    eslint: "@typescript-eslint/no-unused-vars",
    oxlint: "no-unused-vars",
  },
  emptyFn: {
    biome: "noEmptyBlockStatements",
    eslint: "@typescript-eslint/no-empty-function",
    oxlint: "no-empty-function",
  },
};
const FOCUS_KEYS = Object.keys(FOCUS);
let settingsCache = null;
const ultraciteSettings = async () => {
  if (settingsCache) {
    return settingsCache;
  }
  const cfg = join(CLI, "config");
  const ox = await importDefault(join(cfg, "oxlint/core/index.mjs"));
  const esRules = join(cfg, "eslint/core/rules");
  const esBase = await importDefault(join(esRules, "eslint.mjs"));
  const esUnicorn = await importDefault(join(esRules, "unicorn.mjs"));
  const esTs = await importDefault(join(esRules, "typescript.mjs"));
  const esTsBase = await importDefault(join(esRules, "eslint-typescript.mjs"));
  const biomeText = readFileSync(join(cfg, "biome/core/biome.jsonc"), "utf8");
  const biome = ts.parseConfigFileTextToJson("biome.jsonc", biomeText).config;
  // the rules as they apply to a TypeScript file, with only the three plugins this topic runs, and
  // without the ones that need types, which Ultracite keeps in `eslint/type-aware`
  const { rules: tsRules } = fromCli("@typescript-eslint/eslint-plugin");
  const typed = new Set(
    Object.keys(tsRules).filter(
      (k) => tsRules[k].meta?.docs?.requiresTypeChecking
    )
  );
  const eslint = Object.fromEntries(
    Object.entries({ ...esBase, ...esUnicorn, ...esTs, ...esTsBase }).filter(
      ([k]) =>
        !k.includes("/") ||
        k.startsWith("unicorn/") ||
        (k.startsWith("@typescript-eslint/") && !typed.has(k.slice(19)))
    )
  );
  const biomeRule = (rule) => {
    for (const [group, rules] of Object.entries(biome.linter.rules)) {
      if (rules && typeof rules === "object" && rule in rules) {
        return { group, setting: rules[rule] };
      }
    }
    return null;
  };
  settingsCache = { biome, biomeRule, eslint, oxlint: ox };
  return settingsCache;
};

// ── Oxlint ─────────────────────────────────────────────────────────────
const OX_CATEGORIES_OFF = {
  correctness: "off",
  nursery: "off",
  pedantic: "off",
  perf: "off",
  restriction: "off",
  style: "off",
  suspicious: "off",
};
const mkdirp = (d) => {
  mkdirSync(d, { recursive: true });
  return d;
};
const writeOxlintRuleConfig = (dir, rules, extra = {}) => {
  const file = join(mkdirp(dir), "swe.oxlintrc.json");
  writeFileSync(
    file,
    `${JSON.stringify(
      {
        categories: OX_CATEGORIES_OFF,
        plugins: ["typescript", "unicorn"],
        rules,
        ...extra,
      },
      null,
      2
    )}\n`
  );
  return file;
};
// Ultracite's own presets (core and react), unchanged, optionally with one rule changed.
const writeOxlintPresetConfig = (
  dir,
  { presets = ["core", "react"], rules = null } = {}
) => {
  const file = join(mkdirp(dir), "swe.oxlint.config.mjs");
  const imports = presets.map(
    (p, i) =>
      `import p${i} from ${JSON.stringify(pathToFileURL(join(CLI, "config/oxlint", p, "index.mjs")).href)};`
  );
  writeFileSync(
    file,
    `${imports.join("\n")}\nexport default { extends: [${presets.map((_, i) => `p${i}`).join(", ")}]${rules ? `, rules: ${JSON.stringify(rules)}` : ""} };\n`
  );
  return file;
};
const oxRule = (code) => {
  const m = /^([a-z0-9_-]+)\((.+)\)$/u.exec(code ?? "");
  if (!m) {
    return code ?? "parse";
  }
  const scope = m[1].replace(/^eslint-plugin-/u, "").replaceAll("_", "-");
  return scope === "eslint" ? m[2] : `${scope}/${m[2]}`;
};
// Oxlint reports UTF-8 byte offsets; the inventory uses UTF-16.
const utf16 = (buf, offset) => buf.subarray(0, offset).toString("utf8").length;
const runOxlint = ({ configFile, cwd, extra = [], files }) => {
  const out = [];
  let linted = 0;
  const buffers = new Map();
  for (let i = 0; i < files.length; i += 400) {
    const r = run(
      process.execPath,
      [
        oxlintBin,
        "-c",
        configFile,
        "--disable-nested-config",
        "--format",
        "json",
        ...extra,
        ...files.slice(i, i + 400),
      ],
      { cwd }
    );
    const start = r.stdout.indexOf("{");
    if (start === -1) {
      throw new Error(
        `oxlint printed no JSON: ${r.stderr.slice(0, 800)} ${r.stdout.slice(0, 400)}`
      );
    }
    const report = JSON.parse(r.stdout.slice(start));
    linted += report.number_of_files ?? 0;
    for (const d of report.diagnostics) {
      const file = d.filename.replace(/^\.\//u, "");
      const span = d.labels?.[0]?.span ?? {};
      if (!buffers.has(file)) {
        buffers.set(file, readFileSync(join(cwd, file)));
      }
      out.push({
        at:
          span.offset === undefined
            ? null
            : utf16(buffers.get(file), span.offset),
        file,
        help: d.help ?? null,
        line: span.line ?? null,
        message: d.message,
        rule: oxRule(d.code),
      });
    }
  }
  return { diagnostics: out, linted };
};
const oxlintFix = ({ configFile, cwd, files, mode = "--fix" }) => {
  for (let i = 0; i < files.length; i += 400) {
    run(
      process.execPath,
      [
        oxlintBin,
        "-c",
        configFile,
        "--disable-nested-config",
        ...(Array.isArray(mode) ? mode : [mode]),
        "--format",
        "json",
        ...files.slice(i, i + 400),
      ],
      { cwd }
    );
  }
};

// ── Biome ──────────────────────────────────────────────────────────────
const writeBiomeConfig = (dir, rulesByGroup, { formatter = false } = {}) => {
  mkdirp(dir);
  writeFileSync(
    join(dir, "biome.json"),
    `${JSON.stringify(
      {
        assist: { enabled: false },
        files: { ignoreUnknown: true, maxSize: 10_000_000 },
        formatter: { enabled: formatter },
        linter: { rules: { preset: "none", ...rulesByGroup } },
        root: true,
        vcs: { enabled: false },
      },
      null,
      2
    )}\n`
  );
  return dir;
};
const writeBiomePresetConfig = (dir, presets = ["core", "react"]) => {
  mkdirp(dir);
  writeFileSync(
    join(dir, "biome.json"),
    `${JSON.stringify(
      {
        assist: { enabled: false },
        extends: presets.map((p) =>
          join(CLI, "config/biome", p, "biome.jsonc")
        ),
        files: { ignoreUnknown: true, maxSize: 10_000_000 },
        formatter: { enabled: false },
        root: true,
        vcs: { enabled: false },
      },
      null,
      2
    )}\n`
  );
  return dir;
};
// Biome counts columns in characters, from 1.
const offsetOfChars = (sf, text, line, column) => {
  const starts = sf.getLineStarts();
  const from = starts[line - 1] ?? 0;
  const lineText = text.slice(from, starts[line] ?? text.length);
  return from + [...lineText].slice(0, column - 1).join("").length;
};
const biomeArgs = (configDir, write) => [
  biomeBin,
  "lint",
  `--config-path=${configDir}`,
  "--colors=off",
  "--max-diagnostics=none",
  "--diagnostic-level=info",
  ...(write === "unsafe"
    ? ["--write", "--unsafe"]
    : write === "safe"
      ? ["--write"]
      : []),
];
const runBiome = ({ configDir, cwd, files, sources = null }) => {
  const out = [];
  for (let i = 0; i < files.length; i += 300) {
    const r = run(
      process.execPath,
      [...biomeArgs(configDir), "--reporter=json", ...files.slice(i, i + 300)],
      { cwd }
    );
    const start = r.stdout.indexOf("{");
    if (start === -1) {
      throw new Error(`biome printed no JSON: ${r.stderr.slice(0, 800)}`);
    }
    const report = JSON.parse(r.stdout.slice(start));
    for (const d of report.diagnostics) {
      const file = d.location?.path?.replace(/^\.\//u, "") ?? null;
      const rule = d.category?.split("/").at(-1) ?? "other";
      const row = {
        file,
        line: d.location?.start?.line ?? null,
        message:
          typeof d.message === "string" ? d.message : JSON.stringify(d.message),
        rule,
      };
      if (file && row.line) {
        const src = sources?.get(file) ?? readFileSync(join(cwd, file), "utf8");
        row.at = offsetOfChars(
          ts.createSourceFile(file, src, ts.ScriptTarget.Latest, false),
          src,
          row.line,
          d.location.start.column
        );
      }
      out.push(row);
    }
  }
  return out;
};
const biomeFix = ({ configDir, cwd, files, unsafe = false }) => {
  for (let i = 0; i < files.length; i += 300) {
    run(
      process.execPath,
      [
        ...biomeArgs(configDir, unsafe ? "unsafe" : "safe"),
        ...files.slice(i, i + 300),
      ],
      { cwd }
    );
  }
};
const BIOME_HEADER =
  /^(\S.*?):(\d+):(\d+) lint\/([a-zA-Z]+)\/([a-zA-Z]+)(\s+FIXABLE)?\s+━+$/u;
// Biome's terminal text, for the notes and the fix kind its JSON leaves out.
const biomeText = ({ configDir, cwd, files }) => {
  const r = run(process.execPath, [...biomeArgs(configDir), ...files], { cwd });
  const out = [];
  let cur = null;
  const text = `${r.stdout}\n${r.stderr}`.replaceAll(/\x1b\[[0-9;]*m/gu, "");
  for (const line of text.split("\n")) {
    const m = BIOME_HEADER.exec(line);
    if (m) {
      cur = {
        fix: "none",
        file: m[1].replace(/^\.\//u, ""),
        line: Number(m[2]),
        notes: [],
        rule: m[5],
      };
      out.push(cur);
      continue;
    }
    const x = cur && /^ {2}([×!i]) (.*)$/u.exec(line);
    if (x) {
      if (cur.message) {
        cur.notes.push(x[2]);
      } else {
        cur.message = x[2];
      }
      if (/^Safe fix:/u.test(x[2])) {
        cur.fix = "safe";
      } else if (/^Unsafe fix:/u.test(x[2])) {
        cur.fix = "unsafe";
      }
    }
  }
  return out;
};

// ── ESLint: core, unicorn and typescript-eslint rules only ─────────────
let eslintCache = null;
const eslintParts = () => {
  if (!eslintCache) {
    const { Linter } = fromCli("eslint");
    const unicorn = fromCli("eslint-plugin-unicorn");
    eslintCache = {
      linter: new Linter({ configType: "flat" }),
      parser: fromCli("@typescript-eslint/parser"),
      tsPlugin: fromCli("@typescript-eslint/eslint-plugin"),
      unicorn: unicorn.default ?? unicorn,
    };
  }
  return eslintCache;
};
const eslintConfig = (rules, { noInlineConfig = false } = {}) => {
  const { parser, tsPlugin, unicorn } = eslintParts();
  return [
    {
      files: ["**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}"],
      languageOptions: {
        parser,
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
      linterOptions: { noInlineConfig, reportUnusedDisableDirectives: "off" },
      plugins: { "@typescript-eslint": tsPlugin, unicorn },
      rules,
    },
  ];
};
// ESLint's own message text for a disable comment that names a plugin not loaded here.
const MISSING_RULE = /Definition for rule .* not found/u;
const eslintVerify = (rel, text, rules, opts) =>
  eslintParts()
    .linter.verify(text, eslintConfig(rules, opts), { filename: rel })
    .filter((m) => !MISSING_RULE.test(m.message));
const eslintFix = (rel, text, rules, opts) =>
  eslintParts().linter.verifyAndFix(text, eslintConfig(rules, opts), {
    filename: rel,
  });
const eslintOffset = (sf, m) =>
  m.line ? sf.getPositionOfLineAndCharacter(m.line - 1, m.column - 1) : null;

// ── mirrors ────────────────────────────────────────────────────────────
// Same length, so every position stays where it was.
const DIRECTIVE = /\b(eslint|oxlint)-(disable|enable)|\bbiome-ignore/gu;
const neutralise = (text) =>
  text.replaceAll(DIRECTIVE, (_, tool, verb) =>
    tool ? `${"x".repeat(tool.length)}-${verb}` : "biomx-ignore"
  );
const writeMirror = (name, files, dest, { raw = false } = {}) => {
  rmSync(dest, { force: true, recursive: true });
  const root = rootOf(name);
  for (const rel of files) {
    const text = readFileSync(join(root, rel), "utf8");
    const to = join(dest, rel);
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, raw ? neutralise(text) : text);
  }
  return dest;
};

// ── joining a diagnostic to a handler ──────────────────────────────────
// The innermost handler the position falls in: its clause, or its `try` for a rule that reports the
// statement (`no-useless-catch`).
const joinTo = (handlers, at, { wholeTry = false } = {}) => {
  let best = null;
  for (const h of handlers) {
    const from = wholeTry ? h.tryStart : h.start;
    if (from <= at && at < h.end && (!best || h.end - from < best.size)) {
      best = { h, size: h.end - from };
    }
  }
  return best?.h ?? null;
};

// The focus rules alone, at the settings Ultracite gives them, for each linter.
const focusSettings = async () => {
  const s = await ultraciteSettings();
  const oxlint = {};
  const eslint = {};
  const biome = {};
  for (const k of FOCUS_KEYS) {
    oxlint[FOCUS[k].oxlint] = s.oxlint.rules[FOCUS[k].oxlint];
    eslint[FOCUS[k].eslint] = s.eslint[FOCUS[k].eslint];
    const b = s.biomeRule(FOCUS[k].biome);
    biome[b.group] ??= {};
    biome[b.group][FOCUS[k].biome] = b.setting;
  }
  return { biome, eslint, oxlint };
};

// The handler a report is about, given where each rule points.
const joinReport = (key, handlers, at) => {
  if (key === "empty" || key === "emptyFn") {
    return (
      handlers.find((h) =>
        h.kind === "catch"
          ? h.blockStart === at
          : h.blockStart !== undefined &&
            h.form === "block" &&
            at >= h.start &&
            at <= h.blockStart
      ) ?? null
    );
  }
  if (key === "binding" || key === "unused") {
    return (
      handlers.find(
        (h) =>
          h.paramStart !== null &&
          h.paramStart !== undefined &&
          at >= h.paramStart - 1 &&
          at <= h.paramStart + (h.bindingName?.length ?? 0) &&
          (key === "unused" || h.kind === "catch")
      ) ?? null
    );
  }
  const catches = handlers.filter((h) => h.kind === "catch");
  return joinTo(catches, at, { wholeTry: key === "useless" });
};

// The focus rules over a handful of files in one folder: `texts` maps a path to its source. One row
// per report, with the handler it's about (from `inventoryFile`), or null.
const lintFocus = async ({ configDir, cwd, texts }) => {
  const settings = await focusSettings();
  const files = [...texts.keys()];
  const handlers = new Map(
    files.map((f) => [f, inventoryFile(f, texts.get(f)).handlers])
  );
  const rows = [];
  const push = (linter, d) => {
    for (const key of FOCUS_KEYS.filter((k) => FOCUS[k][linter] === d.rule)) {
      const h =
        d.at === null || d.at === undefined
          ? null
          : joinReport(key, handlers.get(d.file) ?? [], d.at);
      const forCatch = h?.kind === "catch";
      if (
        (key === "empty" && h && !forCatch) ||
        (key === "emptyFn" && (forCatch || (linter === "biome" && !h)))
      ) {
        continue;
      }
      rows.push({ ...d, handler: h, key, linter });
    }
  };
  const ox = writeOxlintRuleConfig(join(configDir, "ox"), settings.oxlint);
  for (const d of runOxlint({ configFile: ox, cwd, files }).diagnostics) {
    push("oxlint", d);
  }
  const bi = writeBiomeConfig(join(configDir, "biome"), settings.biome);
  for (const d of runBiome({ configDir: bi, cwd, files })) {
    push("biome", d);
  }
  for (const f of files) {
    const sf = parse(f, texts.get(f));
    for (const m of eslintVerify(f, texts.get(f), settings.eslint)) {
      push("eslint", {
        at: eslintOffset(sf, m),
        file: f,
        fix: Boolean(m.fix),
        line: m.line,
        message: m.message,
        rule: m.ruleId,
        suggestions: m.suggestions?.map((s) => s.desc) ?? null,
      });
    }
  }
  return { handlers, rows };
};

// ── git on the history clones ──────────────────────────────────────────
const git = (repoDir, gitArgs, opts = {}) =>
  execFileSync("git", ["-C", repoDir, ...gitArgs], {
    encoding: "utf8",
    env: { ...process.env, GIT_NO_LAZY_FETCH: "1", GIT_TERMINAL_PROMPT: "0" },
    maxBuffer: 1 << 30,
    stdio: ["ignore", "pipe", "ignore"],
    ...opts,
  });

// ── output ─────────────────────────────────────────────────────────────
const scrub = (s) => {
  let out = s.replaceAll(/\x1b\[[0-9;]*m/gu, "");
  const temps = [TMP, tmpdir(), "/private/tmp", "/tmp"];
  for (const p of temps.flatMap((t) =>
    existsSync(t) ? [realpathSync(t), t] : [t]
  )) {
    out = out.split(p).join("<tmp>");
  }
  return out.split(ULTRACITE).join("<repo>").split(homedir()).join("<home>");
};
const scrubDeep = (v) =>
  typeof v === "string"
    ? scrub(v)
    : Array.isArray(v)
      ? v.map(scrubDeep)
      : v && typeof v === "object"
        ? Object.fromEntries(
            Object.entries(v).map(([k, x]) => [k, scrubDeep(x)])
          )
        : v;
const writeJson = (file, data) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(scrubDeep(data), null, 2)}\n`);
};
const readJson = (file, fallback = null) =>
  existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : fallback;
const writeJsonl = (file, rows) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(
    file,
    rows.map((r) => JSON.stringify(r)).join("\n") + (rows.length ? "\n" : "")
  );
};
const readJsonl = (file) =>
  existsSync(file)
    ? readFileSync(file, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l))
    : [];
const sum = (xs, f = (x) => x) => xs.reduce((s, x) => s + f(x), 0);
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
const countBy = (xs, f) => {
  const m = {};
  for (const x of xs) {
    const k = f(x);
    if (k !== undefined) {
      m[k] = (m[k] ?? 0) + 1;
    }
  }
  return Object.fromEntries(Object.entries(m).sort((a, b) => b[1] - a[1]));
};
const quantile = (xs, q) => {
  if (xs.length === 0) {
    return null;
  }
  const s = [...xs].sort((a, b) => a - b);
  const i = (s.length - 1) * q;
  const lo = Math.floor(i);
  return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo);
};
// A seeded shuffle (mulberry32), so every sample can be drawn again.
const rng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d_2b_79_f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};
const shuffle = (xs, seed) => {
  const out = [...xs];
  const next = rng(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

module.exports = {
  ALL,
  CALIBRATION_DIR,
  CATEGORIES,
  CLI,
  CORE,
  DOGFOOD,
  EXAMPLES_DIR,
  EXTERNAL,
  FOCUS,
  FOCUS_KEYS,
  GROUPS,
  HERE,
  HISTORY_DIR,
  LOOKS_NORMAL,
  OUT_DIR,
  REACT,
  RESULTS_DIR,
  SILENT,
  SOURCE_EXT,
  TMP,
  TOPIC,
  ULTRACITE,
  arg,
  biomeFix,
  biomeText,
  classifyHandler,
  commentKind,
  commentText,
  countBy,
  countLines,
  eslintConfig,
  eslintFix,
  eslintOffset,
  eslintVerify,
  filesOf,
  flag,
  focusSettings,
  fromCli,
  git,
  gitHead,
  githubOf,
  inventoryFile,
  isSchemaCatch,
  isFn,
  joinReport,
  joinTo,
  lintFocus,
  mkdirp,
  neutralise,
  offsetOfChars,
  oxlintBin,
  oxlintFix,
  parse,
  passedTo,
  pct,
  permalink,
  pkgJson,
  quantile,
  readJson,
  readJsonl,
  rng,
  rootOf,
  run,
  runBiome,
  runOxlint,
  scrub,
  scrubDeep,
  selectedRepos,
  setOf,
  shaOf,
  shuffle,
  strip,
  sum,
  toolVersions,
  ts,
  tscBin,
  ultraciteSettings,
  writeBiomeConfig,
  writeBiomePresetConfig,
  writeJson,
  writeJsonl,
  writeMirror,
  writeOxlintPresetConfig,
  writeOxlintRuleConfig,
};
