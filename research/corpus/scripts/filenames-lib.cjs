// Shared code for the file-naming topic (sixteenth post): `unicorn/filename-case` (Oxlint core;
// ESLint core leaves it out), `github/filenames-match-regex` (Oxlint's opt-in js-plugins preset, ESLint core) and
// Biome's `useFilenamingConvention` (core, kebab-case with `requireAscii`), with the route and
// page overrides in `config/shared/route-filenames.mjs` and the tanstack, remix and astro presets.
//
// What's here:
//   - the topic's paths and repos (the eight corpus repos, the four React codebases from the
//     accessibility post, and Ultracite's CLI apart);
//   - the file inventory: every file a rule would check under each repo's measured directories
//     and its sibling test directories, each with a category (source, test, story, declaration,
//     config, generated, vendored, fixture, other) and the name analysed (case class, route
//     grammar, dotted segments, digits, acronyms, non-ASCII);
//   - the rules as Ultracite sets them, read from the preset modules themselves;
//   - runners for the real rules: ESLint in-process on paths (both rules read only the file
//     name, so the text is empty and nothing from a clone is parsed), Oxlint and Biome on
//     mirrors of empty files (contents copied only for Biome's `export` variant), each keeping
//     the exact message, help text and the names each one suggests;
//   - a case-exact path check (directory listings, not `fs.existsSync`, which is
//     case-insensitive on macOS and Windows).
//
// Nothing from a clone is run, built or installed. Clones are read; git runs on the history clones
// with GIT_NO_LAZY_FETCH=1 only.
"use strict";

process.env.CORPUS_REPO_LISTS ??= "repos-accessibility.json";

const { spawnSync, execFileSync } = require("node:child_process");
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
const {
  basename,
  dirname,
  join,
  relative,
  resolve,
  sep,
} = require("node:path");
const { pathToFileURL } = require("node:url");

const ll = require("./length-lib.cjs");
const {
  collect,
  getRepo,
  config: corpusConfig,
} = require("./collect-files.cjs");

const { dc, CLI, ULTRACITE, CORE, REACT, PINNED } = ll;
const HERE = resolve(__dirname, "..");
const TOPIC = "filenames";
const RESULTS_DIR = join(HERE, "results", TOPIC);
const OUT_DIR = join(HERE, "out", TOPIC);
const CALIBRATION_DIR = join(HERE, "calibration", TOPIC);
const EXAMPLES_DIR = join(HERE, "examples", TOPIC);
const HISTORY_DIR = join(HERE, "repos", "history");
const TMP =
  process.env.FILENAMES_TMP ?? join(tmpdir(), "ultracite-research-filenames");

const DOGFOOD = ["ultracite"];
const ALL = [...CORE, ...REACT, ...DOGFOOD];
const SETS = { core: CORE, dogfood: DOGFOOD, react: REACT };
const setOf = (name) =>
  CORE.includes(name) ? "core" : REACT.includes(name) ? "react" : "dogfood";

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
const shaOf = (name) => ll.shaOf(name);
const githubOf = (name) =>
  corpusConfig.repos.find((r) => r.name === name)?.github;
const permalink = (name, file, line = 1) =>
  dc.permalink(githubOf(name), shaOf(name), file, line);
const treeLink = (name, path) =>
  `https://github.com/${githubOf(name)}/tree/${shaOf(name)}/${path}`;

// ── tools ──────────────────────────────────────────────────────────────
const fromCli = (name) => require(require.resolve(name, { paths: [CLI] }));
const pkgVersion = (name, base) => {
  try {
    return require(require.resolve(`${name}/package.json`, { paths: [base] }))
      .version;
  } catch {
    // Some packages don't export package.json; walk up from the entry instead.
  }
  let dir = dirname(require.resolve(name, { paths: [base] }));
  for (let i = 0; i < 6; i++) {
    const p = join(dir, "package.json");
    if (existsSync(p)) {
      const j = JSON.parse(readFileSync(p, "utf8"));
      if (j.name === name) {
        return j.version;
      }
    }
    dir = dirname(dir);
  }
  return null;
};
const oxlintBin = ll.oxlintBin;
const biomeBin = join(
  dirname(require.resolve("@biomejs/biome/package.json", { paths: [CLI] })),
  "bin/biome"
);
const githubPluginEntry = require.resolve("eslint-plugin-github", {
  paths: [ULTRACITE],
});
const gitVersion = () =>
  execFileSync("git", ["--version"], { encoding: "utf8" }).trim();
const toolVersions = () => ({
  node: process.version,
  oxlint: pkgVersion("oxlint", ULTRACITE),
  eslint: pkgVersion("eslint", CLI),
  "eslint-plugin-unicorn": pkgVersion("eslint-plugin-unicorn", CLI),
  "eslint-plugin-github": pkgVersion("eslint-plugin-github", ULTRACITE),
  "@biomejs/biome": pkgVersion("@biomejs/biome", CLI),
  typescript: pkgVersion("typescript", CLI),
  "@typescript-eslint/parser": pkgVersion("@typescript-eslint/parser", CLI),
  git: gitVersion(),
});

// ── the inventory ──────────────────────────────────────────────────────
// Every file under the measured directories (and the sibling test directories length-lib.cjs
// lists) that one of the three rules would check: what Oxlint lints (JS/TS and the script blocks
// of .vue, .svelte and .astro files), what ESLint's presets match, and Biome's JS/TS files. The
// extension test is case-insensitive so `Foo.TSX` is seen (Oxlint doesn't lint it; see calibration).
const CHECKED_EXT = /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/i;
const SKIP_DIRS = new Set(["node_modules", ".git"]);
const VENDOR_DIRS = new Set([
  "vendor",
  "vendored",
  "compiled",
  "bundles",
  "polyfills",
  "dist",
  "build-output",
]);
const FIXTURE_DIRS = new Set([
  "fixtures",
  "fixture",
  "__fixtures__",
  "examples",
  "example",
  "benchmarks",
  "bench",
  "__mocks__",
  "__snapshots__",
]);
const GENERATED_NAME = /(?:\.gen\.|\.generated\.|\.auto\.|^routeTree\.gen\.)/;
const GENERATED_DIRS = new Set([
  "_generated",
  "generated",
  "__generated__",
  "auto-generated",
  "codegen",
]);
const CONFIG_NAME =
  /^(?:\.[\w-]+rc(?:\.[\w-]+)?\.[cm]?[jt]s|[\w.-]*\.config(?:\.[\w-]+)?\.[cm]?[jt]s|[\w-]+\.config\.[cm]?[jt]s)$/i;
const DECLARATION = /\.d\.[cm]?tsx?$|\.d\.[\w-]+\.ts$/i;
const STORY = /\.stories\.[cm]?[jt]sx?$/i;
const TEST_NAME = /\.(?:test|spec|test-d|spec-d)\.[cm]?[jt]sx?$/i;
const TEST_DIR_NAMES = new Set([
  "__tests__",
  "__test__",
  "__tests_dts__",
  "test",
  "tests",
]);
const LICENSE_RE =
  /(?:MIT License|The MIT License|Copyright \(c\)|@copyright|Permission is hereby granted|Licensed under the Apache)/i;
const GENERATED_HEADER =
  /(?:@generated|auto-?generated|generated (?:by|with|file)|do not edit)/i;

// The extra test roots length-lib.cjs reads (sibling test directories of the measured packages).
const EXTRA_ROOTS = {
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

const countLines = (text) => {
  if (text.length === 0) {
    return 0;
  }
  let n = 1;
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 10) {
      n++;
    }
  }
  return text.endsWith("\n") ? n - 1 : n;
};

const inventoryFiles = (name) => {
  const repo = getRepo(name);
  const source = new Set(collect(name).files);
  const tests = new Set(ll.collectTests(name));
  const excludedPaths = (repo.exclude ?? []).map((p) => p.replace(/\/$/, ""));
  const isRepoExcluded = (rel) =>
    excludedPaths.some((p) => rel === p || rel.startsWith(`${p}/`));
  const out = new Map();
  const visit = (dir, ctx) => {
    if (!existsSync(dir)) {
      return;
    }
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isSymbolicLink() || SKIP_DIRS.has(e.name)) {
        continue;
      }
      const abs = join(dir, e.name);
      const rel = relative(repo.root, abs).split(sep).join("/");
      if (e.isDirectory()) {
        visit(abs, {
          fixture: ctx.fixture || FIXTURE_DIRS.has(e.name),
          generated: ctx.generated || GENERATED_DIRS.has(e.name),
          test: ctx.test || TEST_DIR_NAMES.has(e.name),
          vendor: ctx.vendor || VENDOR_DIRS.has(e.name),
        });
        continue;
      }
      if (!CHECKED_EXT.test(e.name) || out.has(rel)) {
        continue;
      }
      let category;
      if (source.has(rel)) {
        category = "source";
      } else if (tests.has(rel)) {
        category = "test";
      } else if (DECLARATION.test(e.name)) {
        category = "declaration";
      } else if (STORY.test(e.name)) {
        category = "story";
      } else if (GENERATED_NAME.test(e.name) || ctx.generated) {
        category = "generated";
      } else if (CONFIG_NAME.test(e.name)) {
        category = "config";
      } else if (ctx.vendor) {
        category = "vendored";
      } else if (ctx.fixture) {
        category = "fixture";
      } else if (ctx.test || TEST_NAME.test(e.name)) {
        // a test-like file collect-tests leaves out (a fixture or vendored test helper)
        category = "test-other";
      } else if (isRepoExcluded(rel)) {
        const head = readFileSync(abs, "utf8").slice(0, 3000);
        category = GENERATED_HEADER.test(head) ? "generated" : "vendored";
      } else {
        const head = readFileSync(abs, "utf8")
          .split("\n")
          .slice(0, 40)
          .join("\n");
        if (
          LICENSE_RE.test(head) &&
          !(repo.ownCopyright && new RegExp(repo.ownCopyright).test(head))
        ) {
          category = "vendored";
        } else {
          category = "other";
        }
      }
      out.set(rel, { category, rel });
    }
  };
  const roots = [...repo.include, ...(EXTRA_ROOTS[name] ?? [])];
  for (const inc of roots) {
    visit(join(repo.root, inc), {
      fixture: false,
      generated: false,
      test: TEST_DIR_NAMES.has(inc.split("/").at(-1)),
      vendor: false,
    });
  }
  // every source and test file is in the walk (a check against collect-files.cjs's lists)
  for (const rel of source) {
    if (out.get(rel)?.category !== "source") {
      throw new Error(`${name}: source file missing from the walk: ${rel}`);
    }
  }
  return [...out.values()].sort((a, b) => (a.rel < b.rel ? -1 : 1));
};

// ── name analysis ──────────────────────────────────────────────────────
const NON_ASCII = /[^\x00-\x7f]/u;
// The case class of one token (a stem with its route punctuation removed).
const caseClass = (t) => {
  if (t === "") {
    return "empty";
  }
  if (NON_ASCII.test(t) || /[^A-Za-z0-9_-]/u.test(t)) {
    return "mixed";
  }
  if (/^[0-9]+$/u.test(t)) {
    return "numeric";
  }
  if (/^[a-z0-9]+$/u.test(t)) {
    return "single-lower";
  }
  if (/^[a-z0-9]+(?:-[a-z0-9]+)+$/u.test(t)) {
    return "kebab";
  }
  if (/^[a-z0-9]+(?:_[a-z0-9]+)+$/u.test(t)) {
    return "snake";
  }
  if (/^[A-Z0-9]*[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/u.test(t) && t.length > 1) {
    return "screaming";
  }
  if (/^[A-Z][a-z0-9]*$/u.test(t)) {
    return "single-cap";
  }
  if (/^[a-z][a-zA-Z0-9]*$/u.test(t)) {
    return "camel";
  }
  if (/^[A-Z][a-zA-Z0-9]*$/u.test(t)) {
    return "pascal";
  }
  return "mixed";
};
// Families of case classes for "does this directory mix conventions": single words fit every
// lowercase convention, a single capitalised word fits PascalCase.
const FAMILY = {
  camel: "camel",
  empty: null,
  kebab: "kebab",
  mixed: "mixed",
  numeric: null,
  pascal: "pascal",
  screaming: "screaming",
  "single-cap": "pascal",
  "single-lower": null,
  snake: "snake",
};

// Route grammar: the characters and shapes file-based routers give meaning to.
const routeFeatures = (stem, whole) => {
  const f = [];
  if (/\[\[\.\.\.[^\]]*\]\]/u.test(whole)) {
    f.push("optional-catch-all");
  } else if (/\[\.\.\.[^\]]*\]/u.test(whole)) {
    f.push("catch-all");
  }
  if (/\[(?!\.\.\.|\[)[^\]]*\]/u.test(whole)) {
    f.push("brackets");
  }
  if (/^__(?!_)/u.test(stem)) {
    f.push("dunder");
  } else if (/^_/u.test(stem)) {
    f.push("leading-underscore");
  }
  if (/^\+/u.test(stem)) {
    f.push("plus");
  }
  if (/\$/u.test(whole)) {
    f.push("dollar");
  }
  if (/[{}]/u.test(whole)) {
    f.push("braces");
  }
  if (/[()]/u.test(whole)) {
    f.push("parens");
  }
  if (/^@/u.test(stem)) {
    f.push("at");
  }
  return f;
};

// Well-known extra dotted segments (the part between the stem and the extension).
const KNOWN_SEGMENTS = new Set([
  "test",
  "spec",
  "test-d",
  "spec-d",
  "stories",
  "story",
  "config",
  "d",
  "types",
  "type",
  "mock",
  "mocks",
  "fixture",
  "bench",
  "browser",
  "node",
  "server",
  "client",
  "edge",
  "worker",
  "shared",
  "react-server",
  "development",
  "production",
  "dev",
  "prod",
  "native",
  "web",
  "ios",
  "android",
  "module",
  "esm",
  "cjs",
  "gen",
  "generated",
  "schema",
  "utils",
  "util",
  "e2e",
  "unit",
  "setup",
  "page",
  "layout",
  "route",
  "xml",
  "json",
  "txt",
]);

const analyseName = (rel) => {
  const base = rel.split("/").at(-1);
  const dir = rel.includes("/") ? rel.slice(0, rel.lastIndexOf("/")) : "";
  const dotfile = base.startsWith(".");
  const body = dotfile ? base.slice(1) : base;
  // dots inside [...], {...} and (...) belong to the route grammar, not to extra segments
  const parts = [];
  let depth = 0;
  let cur = "";
  for (const ch of body) {
    if (ch === "[" || ch === "{" || ch === "(") {
      depth++;
    } else if (ch === "]" || ch === "}" || ch === ")") {
      depth = Math.max(0, depth - 1);
    }
    if (ch === "." && depth === 0) {
      parts.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  parts.push(cur);
  const ext = parts.length > 1 ? parts.at(-1) : "";
  const stem = parts[0];
  const extra = parts.slice(1, -1);
  const whole = parts.slice(0, -1).join(".");
  const route = routeFeatures(stem, whole);
  // the stem without route punctuation and leading markers, for the case class
  const core = stem
    .replace(/^[_+$@]+/u, "")
    .replace(/_+$/u, "")
    .replace(/^\(|\)$/gu, "");
  const bracketed = /[[\]{}()$]/u.test(core);
  const words = bracketed
    ? core
        .split(/[[\]{}().$-]+/u)
        .filter(Boolean)
        .map((w) => w.replace(/^\.\.\./u, ""))
    : [core];
  const classes = words.map(caseClass);
  let cls;
  if (bracketed) {
    cls = "route-grammar";
  } else {
    cls = caseClass(core);
  }
  const wordClass = bracketed
    ? classes.every((c) => ["single-lower", "kebab", "numeric"].includes(c))
      ? "kebab-words"
      : classes.find((c) => !["single-lower", "kebab", "numeric"].includes(c))
    : cls;
  return {
    acronym: /[A-Z]{2,}/u.test(stem) && /[a-z]/u.test(stem),
    base,
    class: cls,
    core,
    digits: /[0-9]/u.test(stem),
    dir,
    dotfile,
    ext,
    extUpper: ext !== ext.toLowerCase(),
    extra,
    extraCase: extra.map((s) => (s === s.toLowerCase() ? "lower" : "upper")),
    extraKnown: extra.every((s) => KNOWN_SEGMENTS.has(s.toLowerCase())),
    family: FAMILY[cls] ?? (cls === "route-grammar" ? null : null),
    index: /^index$/iu.test(stem) && extra.length === 0,
    nonAscii: NON_ASCII.test(base),
    route,
    routeDir: /(?:^|\/)routes(?:\/|$)/u.test(dir)
      ? "routes"
      : /(?:^|\/)pages(?:\/|$)/u.test(dir)
        ? "pages"
        : /(?:^|\/)app(?:\/|$)/u.test(dir)
          ? "app"
          : null,
    stem,
    wordClass,
  };
};

// ── main export (Biome's `export` case) and React components ───────────
let ts = null;
const loadTs = () => {
  ts ??= fromCli("typescript");
  return ts;
};
const scriptKindOf = (rel) => {
  const t = loadTs();
  if (/\.tsx$/iu.test(rel)) {
    return t.ScriptKind.TSX;
  }
  if (/\.jsx$/iu.test(rel)) {
    return t.ScriptKind.JSX;
  }
  if (/\.[cm]?js$/iu.test(rel)) {
    return t.ScriptKind.JS;
  }
  return t.ScriptKind.TS;
};
// Exported value names (default export's own name too), whether the file has JSX, and which
// exported names are components (a PascalCase function, arrow or class whose body has JSX, or a
// PascalCase const from forwardRef/memo/styled).
const exportsOf = (rel, text) => {
  const t = loadTs();
  const sf = t.createSourceFile(
    rel,
    text,
    t.ScriptTarget.Latest,
    true,
    scriptKindOf(rel)
  );
  const named = [];
  const typeNames = [];
  let defaultName = null;
  let hasDefault = false;
  let hasJsx = false;
  const components = new Set();
  const localFns = new Map();
  const hasJsxIn = (node) => {
    let found = false;
    const walk = (n) => {
      if (found) {
        return;
      }
      if (
        n.kind === t.SyntaxKind.JsxElement ||
        n.kind === t.SyntaxKind.JsxSelfClosingElement ||
        n.kind === t.SyntaxKind.JsxFragment
      ) {
        found = true;
        return;
      }
      t.forEachChild(n, walk);
    };
    walk(node);
    return found;
  };
  hasJsx = hasJsxIn(sf);
  const isExported = (node) =>
    node.modifiers?.some((m) => m.kind === t.SyntaxKind.ExportKeyword);
  const isDefault = (node) =>
    node.modifiers?.some((m) => m.kind === t.SyntaxKind.DefaultKeyword);
  const componentLike = (name, node) =>
    /^[A-Z]/u.test(name) &&
    (hasJsxIn(node) ||
      (node.kind === t.SyntaxKind.CallExpression &&
        /(?:forwardRef|memo|styled|createComponent|component)$/iu.test(
          node.expression.getText(sf)
        )));
  for (const st of sf.statements) {
    if (
      t.isFunctionDeclaration(st) ||
      t.isClassDeclaration(st) ||
      t.isVariableStatement(st)
    ) {
      const decls = t.isVariableStatement(st)
        ? st.declarationList.declarations.map((d) => ({
            init: d.initializer ?? d,
            name: t.isIdentifier(d.name) ? d.name.text : null,
          }))
        : [{ init: st, name: st.name?.text ?? null }];
      for (const { name, init } of decls) {
        if (name) {
          localFns.set(name, init);
        }
        if (isExported(st)) {
          if (isDefault(st)) {
            hasDefault = true;
            defaultName = name;
          } else if (name) {
            named.push(name);
          }
          if (name && componentLike(name, init)) {
            components.add(name);
          }
        }
      }
    } else if (
      t.isInterfaceDeclaration(st) ||
      t.isTypeAliasDeclaration(st) ||
      t.isEnumDeclaration(st) ||
      t.isModuleDeclaration(st)
    ) {
      if (isExported(st) && st.name && t.isIdentifier(st.name)) {
        (t.isEnumDeclaration(st) ? named : typeNames).push(st.name.text);
      }
    } else if (t.isExportAssignment(st)) {
      hasDefault = true;
      if (t.isIdentifier(st.expression)) {
        defaultName = st.expression.text;
      }
    } else if (
      t.isExportDeclaration(st) &&
      st.exportClause &&
      t.isNamedExports(st.exportClause)
    ) {
      for (const el of st.exportClause.elements) {
        const exported = el.name.text;
        if (exported === "default") {
          hasDefault = true;
          defaultName = (el.propertyName ?? el.name).text;
          continue;
        }
        (st.isTypeOnly || el.isTypeOnly ? typeNames : named).push(exported);
      }
    }
  }
  // components exported by name later (`export { Button }` / `export default Button`)
  for (const n of [...named, defaultName].filter(Boolean)) {
    const init = localFns.get(n);
    if (init && componentLike(n, init)) {
      components.add(n);
    }
  }
  const values = [...new Set(named)];
  const main =
    defaultName ??
    (values.length === 1 ? values[0] : null) ??
    (values.length === 0 && typeNames.length === 1 ? typeNames[0] : null);
  return {
    components: [...components],
    defaultName,
    hasDefault,
    hasJsx,
    main,
    names: values,
    typeNames: [...new Set(typeNames)],
  };
};
// How a name relates to a file's stem: exact, the same words in another case, or neither.
const words = (s) =>
  s
    .replace(/([a-z0-9])([A-Z])/gu, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/gu, "$1 $2")
    .split(/[^A-Za-z0-9]+/u)
    .filter(Boolean)
    .map((w) => w.toLowerCase());
const nameMatch = (stem, name) => {
  if (!name) {
    return "none";
  }
  if (stem === name) {
    return "exact";
  }
  return words(stem).join("-") === words(name).join("-")
    ? "same-words"
    : "different";
};

// ── the rules as Ultracite sets them ───────────────────────────────────
const importDefault = async (file) => {
  const m = await import(pathToFileURL(file).href);
  return m.default ?? m;
};
const RULE_RE = /filename|filenaming/iu;
const FOCUS = {
  biome: "useFilenamingConvention",
  github: "github/filenames-match-regex",
  unicorn: "unicorn/filename-case",
};
// Every setting of the three rules in every Oxlint preset (top level and overrides).
const oxlintSettings = async () => {
  const dir = join(CLI, "config/oxlint");
  const out = {};
  for (const name of readdirSync(dir).sort()) {
    const file = join(dir, name, "index.mjs");
    if (!existsSync(file)) {
      continue;
    }
    const preset = await importDefault(file);
    const rules = Object.fromEntries(
      Object.entries(preset.rules ?? {}).filter(([k]) => RULE_RE.test(k))
    );
    const overrides = (preset.overrides ?? [])
      .map((o) => ({
        files: o.files,
        rules: Object.fromEntries(
          Object.entries(o.rules ?? {}).filter(([k]) => RULE_RE.test(k))
        ),
      }))
      .filter((o) => Object.keys(o.rules).length > 0);
    if (Object.keys(rules).length > 0 || overrides.length > 0) {
      out[name] = { overrides, rules };
    }
  }
  return out;
};
const stripJsonc = (text) =>
  text
    .replace(/("(?:[^"\\]|\\.)*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//gu, (m, s) =>
      s ? s : ""
    )
    .replace(/,(\s*[}\]])/gu, "$1");
const biomeSettings = () => {
  const dir = join(CLI, "config/biome");
  const out = {};
  for (const name of readdirSync(dir).sort()) {
    const file = join(dir, name, "biome.jsonc");
    if (!existsSync(file)) {
      continue;
    }
    const json = JSON.parse(stripJsonc(readFileSync(file, "utf8")));
    const find = (rules) => rules?.style?.useFilenamingConvention;
    const top = find(json.linter?.rules);
    const overrides = (json.overrides ?? [])
      .map((o) => ({
        includes: o.includes,
        setting: find(o.linter?.rules),
      }))
      .filter((o) => o.setting !== undefined);
    if (top !== undefined || overrides.length > 0) {
      out[name] = { overrides, top };
    }
  }
  return out;
};

// ── runners ────────────────────────────────────────────────────────────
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
// An Oxlint config with exactly the given rules and overrides, written at `dir` (the root of the
// linted files, so override globs match as they would in a project). The github plugin is given
// by absolute path.
const writeOxlintConfig = (dir, { rules, overrides = [], github = false }) => {
  const file = join(mkdirp(dir), ".oxlintrc.json");
  writeFileSync(
    file,
    `${JSON.stringify(
      {
        categories: OX_CATEGORIES_OFF,
        overrides,
        plugins: ["unicorn"],
        ...(github
          ? { jsPlugins: [{ name: "github", specifier: githubPluginEntry }] }
          : {}),
        rules,
      },
      null,
      2
    )}\n`
  );
  return file;
};
// The root config `ultracite init` writes, extending the presets by absolute URL, at `dir`.
// js-plugins is used for its GitHub and React Doctor plugins only, and
// jsPlugins are re-declared with absolute specifiers so they load from any directory. The
// shared ignore patterns are left out, as in every topic, because they ignore `**/build`
// (Next.js's packages/next/src/build) and `**/out`.
const JS_PLUGINS = ["github", "react-doctor"];
const writeOxlintPresetConfig = async (dir, presets) => {
  mkdirp(dir);
  const file = join(dir, "oxlint.config.mjs");
  const url = (name) =>
    JSON.stringify(
      pathToFileURL(join(CLI, "config/oxlint", name, "index.mjs")).href
    );
  const jsIndex = presets.indexOf("js-plugins");
  const hasJs = jsIndex !== -1;
  const lines = presets.map((p, i) =>
    i === jsIndex
      ? `import { selectJsPlugins } from ${url(p)};`
      : `import preset${i} from ${url(p)};`
  );
  let absPlugins = [];
  if (hasJs) {
    const { selectJsPlugins } = await import(
      pathToFileURL(join(CLI, "config/oxlint/js-plugins/index.mjs")).href
    );
    absPlugins = selectJsPlugins(JS_PLUGINS).jsPlugins.map((p) => ({
      name: p.name,
      specifier: require.resolve(p.specifier, { paths: [ULTRACITE] }),
    }));
  }
  lines.push(`import core from ${url("core")};`, "");
  if (hasJs) {
    lines.push(
      `const preset${jsIndex} = selectJsPlugins(${JSON.stringify(JS_PLUGINS)});`,
      ""
    );
  }
  lines.push(
    "// Generated by filenames-lib.cjs: Ultracite's presets, wired the way `ultracite init` does, without the shared ignore patterns.",
    `export default { env: core.env, extends: [${presets.map((_, i) => `preset${i}`).join(", ")}]${hasJs ? `, jsPlugins: ${JSON.stringify(absPlugins)}, settings: { "react-doctor": { portedRuleMode: "curated" } }` : ""} };`,
    ""
  );
  writeFileSync(file, lines.join("\n"));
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
// Runs Oxlint on `files` (relative to `cwd`) with `configFile`; returns every diagnostic.
const runOxlint = ({ cwd, files, configFile, keep = null }) => {
  const out = [];
  const CHUNK = 400;
  let linted = 0;
  for (let i = 0; i < files.length; i += CHUNK) {
    const chunk = files.slice(i, i + CHUNK);
    const r = spawnSync(
      process.execPath,
      [
        oxlintBin,
        "-c",
        configFile,
        "--disable-nested-config",
        "--format",
        "json",
        ...chunk,
      ],
      { cwd, encoding: "utf8", maxBuffer: 1 << 30 }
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
      const rule = oxRule(d.code);
      if (keep && !keep(rule)) {
        continue;
      }
      const span = d.labels?.[0]?.span ?? {};
      out.push({
        column: span.column ?? null,
        file: d.filename.replace(/^\.\//u, ""),
        help: d.help ?? null,
        line: span.line ?? null,
        message: d.message,
        rule,
        severity: d.severity,
      });
    }
  }
  return { diagnostics: out, linted };
};

// Biome: a config directory with exactly the given useFilenamingConvention setting (and
// overrides), or extending presets. Run with the text reporter, which keeps the suggested names.
const writeBiomeConfig = (
  dir,
  { setting, overrides = [], extendsPresets = null }
) => {
  mkdirp(dir);
  const body = extendsPresets
    ? {
        assist: { enabled: false },
        extends: extendsPresets.map((p) =>
          join(CLI, "config/biome", p, "biome.jsonc")
        ),
        files: { ignoreUnknown: true, maxSize: 10_000_000 },
        formatter: { enabled: false },
        root: true,
        vcs: { enabled: false },
      }
    : {
        assist: { enabled: false },
        files: { ignoreUnknown: true, maxSize: 10_000_000 },
        formatter: { enabled: false },
        html: { experimentalFullSupportEnabled: true },
        linter: {
          rules: {
            preset: "none",
            style: { useFilenamingConvention: setting },
          },
        },
        overrides,
        root: true,
        vcs: { enabled: false },
      };
  writeFileSync(join(dir, "biome.json"), `${JSON.stringify(body, null, 2)}\n`);
  return dir;
};
const BIOME_HEADER =
  /^(\S.*?) lint\/([a-zA-Z]+)\/([a-zA-Z]+)(?: FIXABLE)? ━+$/u;
const parseBiomeText = (text) => {
  const out = [];
  const lines = text.replace(/\x1b\[[0-9;]*m/gu, "").split("\n");
  let cur = null;
  const flush = () => {
    if (cur) {
      out.push(cur);
    }
    cur = null;
  };
  for (const line of lines) {
    const m = BIOME_HEADER.exec(line);
    if (m) {
      flush();
      cur = {
        file: m[1],
        group: m[2],
        notes: [],
        rule: m[3],
        suggestions: [],
      };
      continue;
    }
    if (!cur) {
      continue;
    }
    const x = /^ {2}[×!i] (.*)$/u.exec(line);
    if (x) {
      if (!cur.message) {
        cur.message = x[1];
      } else {
        cur.notes.push(x[1]);
      }
      continue;
    }
    const s = /^ {4}(\S.*)$/u.exec(line);
    if (s && /renamed to/u.test(cur.notes.at(-1) ?? "")) {
      cur.suggestions.push(s[1].trim());
      continue;
    }
    if (/^(?:Checked|lint ━|Found )/u.test(line)) {
      flush();
    }
  }
  flush();
  return out;
};
const runBiome = ({ cwd, files, configDir, keep = null }) => {
  const out = [];
  const CHUNK = 400;
  for (let i = 0; i < files.length; i += CHUNK) {
    const chunk = files.slice(i, i + CHUNK);
    const r = spawnSync(
      process.execPath,
      [
        biomeBin,
        "lint",
        `--config-path=${configDir}`,
        "--colors=off",
        "--max-diagnostics=none",
        "--diagnostic-level=info",
        ...chunk,
      ],
      { cwd, encoding: "utf8", maxBuffer: 1 << 30 }
    );
    for (const d of parseBiomeText(`${r.stdout}\n${r.stderr}`)) {
      if (keep && !keep(d.rule)) {
        continue;
      }
      out.push(d);
    }
  }
  return out;
};

// ESLint with Ultracite's preset modules, rules filtered to the topic's two, on paths with empty
// text (both rules read only the file name). `cwd` is the project root, which unicorn's
// directory check is relative to. The shared ignores block is dropped.
const ESLINT_FOCUS = new Set([FOCUS.unicorn, FOCUS.github]);
const eslintBlocks = async (presets) => {
  const blocks = [];
  for (const name of presets) {
    blocks.push(
      ...(await importDefault(
        join(CLI, "config/eslint", name, "eslint.config.mjs")
      ))
    );
  }
  return blocks
    .filter((b) => !(b.ignores && Object.keys(b).length === 1))
    .map((b) =>
      b.rules
        ? {
            ...b,
            rules: Object.fromEntries(
              Object.entries(b.rules).filter(([n]) => ESLINT_FOCUS.has(n))
            ),
          }
        : b
    );
};
const eslintInstance = async ({ cwd, presets = ["core"], extra = [] }) => {
  const { ESLint } = fromCli("eslint");
  return new ESLint({
    cwd,
    errorOnUnmatchedPattern: false,
    ignore: false,
    overrideConfig: [
      ...(await eslintBlocks(presets)),
      { linterOptions: { reportUnusedDisableDirectives: "off" } },
      ...extra,
    ],
    overrideConfigFile: true,
  });
};
// Lints each path (relative to cwd) with empty text; returns the focus rules' messages.
const runEslintPaths = async (eslint, cwd, rels, { text = () => "" } = {}) => {
  const out = [];
  for (const rel of rels) {
    const results = await eslint.lintText(text(rel), {
      filePath: join(cwd, rel),
      warnIgnored: false,
    });
    for (const r of results) {
      for (const m of r.messages) {
        if (m.ruleId === null) {
          out.push({
            fatal: true,
            file: rel,
            message: m.message,
            rule: "parse",
          });
          continue;
        }
        if (!ESLINT_FOCUS.has(m.ruleId)) {
          continue;
        }
        out.push({
          column: m.column,
          file: rel,
          line: m.line,
          message: m.message,
          messageId: m.messageId ?? null,
          rule: m.ruleId,
        });
      }
    }
  }
  return out;
};

// Names a diagnostic suggests: unicorn's message (`Rename it to \`a\` or \`b\``), Oxlint's help
// ("Rename the file to 'a'"), Biome's list. github suggests none.
const suggestedNames = (d) => {
  if (d.suggestions?.length) {
    return d.suggestions;
  }
  const out = [];
  for (const text of [d.message ?? "", d.help ?? ""]) {
    const i = text.search(/Rename (?:it|the file) to /u);
    if (i === -1) {
      continue;
    }
    for (const q of text.slice(i).matchAll(/`([^`]+)`|'([^']+)'/gu)) {
      out.push(q[1] ?? q[2]);
    }
  }
  return out;
};

// ── mirrors ────────────────────────────────────────────────────────────
// A tree of empty files (or copies) at the same relative paths, for Oxlint and Biome.
// Component files (.vue, .svelte, .astro) are always copied: Oxlint runs a rule only on a script
// block, so an empty component would hide whether its name is checked.
const COMPONENT = /\.(?:vue|svelte|astro)$/iu;
const writeMirror = (dir, root, rels, { copy = false } = {}) => {
  rmSync(dir, { force: true, recursive: true });
  for (const rel of rels) {
    const to = join(dir, rel);
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(
      to,
      copy || COMPONENT.test(rel) ? readFileSync(join(root, rel)) : ""
    );
  }
  return dir;
};

// ── case-exact paths ───────────────────────────────────────────────────
// Whether every component of `abs` under `root` exists with exactly this case, by directory
// listing. Returns { exact, real } where `real` is the path as it is on disk (or null).
const listingCache = new Map();
const listing = (dir) => {
  let l = listingCache.get(dir);
  if (!l) {
    try {
      l = readdirSync(dir);
    } catch {
      l = null;
    }
    listingCache.set(dir, l);
  }
  return l;
};
const caseExact = (root, abs) => {
  const rel = relative(root, abs);
  if (rel.startsWith("..")) {
    return { exact: null, real: null };
  }
  const parts = rel.split(sep).filter(Boolean);
  let cur = root;
  let exact = true;
  const real = [];
  for (const p of parts) {
    const l = listing(cur);
    if (!l) {
      return { exact: false, real: null };
    }
    if (l.includes(p)) {
      real.push(p);
      cur = join(cur, p);
      continue;
    }
    const ci = l.find((x) => x.toLowerCase() === p.toLowerCase());
    if (!ci) {
      return { exact: false, real: null };
    }
    exact = false;
    real.push(ci);
    cur = join(cur, ci);
  }
  return { exact, real: real.join("/") };
};

// ── misc ───────────────────────────────────────────────────────────────
const realTmp = (() => {
  try {
    return realpathSync(tmpdir());
  } catch {
    return tmpdir();
  }
})();
const scrub = (s) => {
  if (typeof s !== "string") {
    return s;
  }
  let out = s.replace(/\x1b\[[0-9;]*m/gu, "");
  for (const p of [TMP, existsSync(TMP) ? realpathSync(TMP) : null]) {
    if (p) {
      out = out.split(p).join("<tmp>");
    }
  }
  return out
    .split(realTmp)
    .join("<tmp>")
    .split(tmpdir())
    .join("<tmp>")
    .split(ULTRACITE)
    .join("<repo>")
    .split(homedir())
    .join("<home>");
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
    rows.map((r) => JSON.stringify(scrubDeep(r))).join("\n") +
      (rows.length ? "\n" : "")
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
const per10k = (n, lines) =>
  lines ? Math.round((n / lines) * 1e5) / 10 : null;
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
const countBy = (xs, f) => {
  const m = {};
  for (const x of xs) {
    const k = f(x);
    if (k === undefined) {
      continue;
    }
    m[k] = (m[k] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(m).sort((a, b) => b[1] - a[1]));
};
const git = (repoDir, gitArgs, opts = {}) =>
  execFileSync("git", ["-C", repoDir, ...gitArgs], {
    encoding: "utf8",
    env: { ...process.env, GIT_NO_LAZY_FETCH: "1" },
    maxBuffer: 1 << 30,
    stdio: ["ignore", "pipe", "pipe"],
    ...opts,
  });

module.exports = {
  ALL,
  CALIBRATION_DIR,
  CHECKED_EXT,
  CLI,
  CONFIG_NAME,
  CORE,
  DECLARATION,
  DOGFOOD,
  EXAMPLES_DIR,
  FAMILY,
  FIXTURE_DIRS,
  FOCUS,
  GENERATED_DIRS,
  GENERATED_NAME,
  HERE,
  HISTORY_DIR,
  OUT_DIR,
  PINNED,
  REACT,
  RESULTS_DIR,
  SETS,
  STORY,
  TEST_DIR_NAMES,
  TEST_NAME,
  TMP,
  TOPIC,
  ULTRACITE,
  VENDOR_DIRS,
  analyseName,
  arg,
  basename,
  biomeBin,
  biomeSettings,
  caseClass,
  caseExact,
  countBy,
  countLines,
  dc,
  eslintBlocks,
  eslintInstance,
  exportsOf,
  flag,
  fromCli,
  getRepo,
  git,
  githubOf,
  githubPluginEntry,
  importDefault,
  inventoryFiles,
  listing,
  listingCache,
  ll,
  loadTs,
  mkdirp,
  nameMatch,
  oxlintBin,
  oxlintSettings,
  parseBiomeText,
  pct,
  per10k,
  permalink,
  readJson,
  readJsonl,
  routeFeatures,
  runBiome,
  runEslintPaths,
  runOxlint,
  scrub,
  scrubDeep,
  selectedRepos,
  setOf,
  shaOf,
  stripJsonc,
  suggestedNames,
  sum,
  toolVersions,
  treeLink,
  words,
  writeBiomeConfig,
  writeJson,
  writeJsonl,
  writeMirror,
  writeOxlintConfig,
  writeOxlintPresetConfig,
};
