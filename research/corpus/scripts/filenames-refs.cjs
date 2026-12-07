// Every reference from code to a file in each clone, resolved, and checked for case: the input to
// the rename cost (filenames-renames.cjs) and the census of case mismatches that work on macOS and
// Windows and fail on Linux.
//
// For every JS/TS/component file in each clone (node_modules and .git skipped), parsed with
// TypeScript (syntax only), it records each:
//   import / import type / side-effect import / export … from / import x = require()
//   require(), require.resolve(), dynamic import() (literal, or a template: computed)
//   vi.mock / vi.doMock / vi.importActual / jest.mock / jest.requireActual / jest.doMock and friends
//   import.meta.glob (patterns), require.context (directory, recursion, regex)
//   new URL('./x', import.meta.url) (workers, assets, files read at runtime)
//   import('x') type nodes
//   other string literals that look like relative paths to code ('./x.js', '../y')
// Static specifiers are resolved with TypeScript's module resolution and the nearest tsconfig.json
// of the importing file (import-cycles-lib.cjs's resolver: bundler resolution, then workspace
// package names and dist/ paths mapped back to source). A relative specifier TypeScript doesn't
// resolve (a .css or .svg import) is checked as a plain path. Every resolved path is then checked
// for case against directory listings (`caseExact`): on this machine's case-insensitive file
// system TypeScript resolves `./button` to `Button.tsx`, so `exact: false` is a reference that
// fails on Linux.
//
// Also: paths in each tree that collide when case is ignored (`git ls-tree` at the pinned commit;
// history clones for the eight corpus repos, the shallow clones for the rest).
//
// Outputs: out/filenames/refs/<repo>.jsonl (one row per reference), results/filenames/case.json.
// node filenames-refs.cjs [--repos a,b]
"use strict";

const { existsSync, readdirSync, readFileSync, statSync } = require("node:fs");
const { dirname, join, relative, resolve, sep } = require("node:path");

const L = require("./filenames-lib.cjs");
const ic = require("./import-cycles-lib.cjs");

const ts = L.loadTs();
const SKIP = new Set(["node_modules", ".git", ".next", ".turbo", ".astro"]);
const CODE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/iu;
const MOCK_CALLEES = new Set([
  "vi.mock",
  "vi.doMock",
  "vi.unmock",
  "vi.importActual",
  "vi.importMock",
  "jest.mock",
  "jest.doMock",
  "jest.unmock",
  "jest.requireActual",
  "jest.requireMock",
  "jest.createMockFromModule",
  "mock.module",
]);

const walk = (root, dir, out, test) => {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    if (e.isSymbolicLink() || SKIP.has(e.name)) {
      continue;
    }
    const abs = join(dir, e.name);
    if (e.isDirectory()) {
      walk(root, abs, out, test);
    } else if (test(e.name)) {
      out.push(relative(root, abs).split(sep).join("/"));
    }
  }
  return out;
};

// Script blocks of component files, padded so line numbers stay right.
const scriptText = (rel, text) => {
  if (!/\.(?:vue|svelte|astro)$/iu.test(rel)) {
    return text;
  }
  const out = text.replace(/[^\n]/gu, " ").split("");
  const put = (start, end) => {
    for (let i = start; i < end; i++) {
      out[i] = text[i];
    }
  };
  if (/\.astro$/iu.test(rel)) {
    const m = /^(\s*---)([\s\S]*?)\n---/u.exec(text);
    if (m) {
      put(m.index + m[1].length, m.index + m[1].length + m[2].length);
    }
  }
  for (const m of text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gu)) {
    const start = m.index + m[0].indexOf(">") + 1;
    put(start, start + m[1].length);
  }
  return out.join("");
};

const calleeText = (sf, e) => {
  if (ts.isIdentifier(e)) {
    return e.text;
  }
  if (ts.isPropertyAccessExpression(e)) {
    const left = calleeText(sf, e.expression);
    return left ? `${left}.${e.name.text}` : null;
  }
  if (ts.isMetaProperty(e)) {
    return `${ts.tokenToString(e.keywordToken)}.${e.name.text}`;
  }
  return null;
};
const literal = (n) =>
  n && (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n))
    ? n.text
    : null;
const templateParts = (n) => {
  if (!n || !ts.isTemplateExpression(n)) {
    return null;
  }
  const parts = [n.head.text];
  for (const s of n.templateSpans) {
    parts.push("*", s.literal.text);
  }
  return parts.join("");
};

const extractRefs = (rel, text) => {
  const sf = ts.createSourceFile(
    rel,
    scriptText(rel, text),
    ts.ScriptTarget.Latest,
    true,
    /\.(?:vue|svelte|astro)$/iu.test(rel) ? ts.ScriptKind.TS : undefined
  );
  const refs = [];
  const add = (node, kind, spec, extra = {}) => {
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
    refs.push({ kind, line: line + 1, spec, ...extra });
  };
  const handled = new Set();
  const visit = (node) => {
    if (
      ts.isImportDeclaration(node) &&
      literal(node.moduleSpecifier) !== null
    ) {
      const c = node.importClause;
      const kind = !c ? "side-effect" : c.isTypeOnly ? "import-type" : "import";
      add(node, kind, literal(node.moduleSpecifier));
      handled.add(node.moduleSpecifier);
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      add(
        node,
        node.isTypeOnly ? "export-type-from" : "export-from",
        literal(node.moduleSpecifier)
      );
      handled.add(node.moduleSpecifier);
    } else if (
      ts.isImportEqualsDeclaration(node) &&
      ts.isExternalModuleReference(node.moduleReference)
    ) {
      add(node, "import-require", literal(node.moduleReference.expression));
      handled.add(node.moduleReference.expression);
    } else if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument)
    ) {
      const s = literal(node.argument.literal);
      if (s !== null) {
        add(node, "type-import", s);
        handled.add(node.argument.literal);
      }
    } else if (ts.isCallExpression(node)) {
      const arg = node.arguments[0];
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        const s = literal(arg);
        if (s !== null) {
          add(node, "dynamic-import", s);
        } else {
          add(node, "dynamic-import-computed", null, {
            pattern: templateParts(arg),
          });
        }
        if (arg) {
          handled.add(arg);
        }
      } else {
        const callee = calleeText(sf, node.expression);
        if (callee === "require" && literal(arg) !== null) {
          add(node, "require", literal(arg));
          handled.add(arg);
        } else if (callee === "require" && arg) {
          add(node, "require-computed", null, { pattern: templateParts(arg) });
          handled.add(arg);
        } else if (callee === "require.resolve" && literal(arg) !== null) {
          add(node, "require-resolve", literal(arg));
          handled.add(arg);
        } else if (
          callee &&
          MOCK_CALLEES.has(callee) &&
          literal(arg) !== null
        ) {
          add(node, "mock", literal(arg), { callee });
          handled.add(arg);
        } else if (
          callee === "import.meta.glob" ||
          callee === "import.meta.globEager"
        ) {
          const patterns =
            arg && ts.isArrayLiteralExpression(arg)
              ? arg.elements.map(literal).filter((x) => x !== null)
              : [literal(arg)].filter((x) => x !== null);
          add(node, "glob", null, { patterns });
          if (arg) {
            handled.add(arg);
          }
        } else if (callee === "require.context") {
          const re = node.arguments[2];
          add(node, "require-context", literal(arg), {
            recursive: node.arguments[1]?.kind === ts.SyntaxKind.TrueKeyword,
            regex: re && ts.isRegularExpressionLiteral(re) ? re.text : null,
          });
          if (arg) {
            handled.add(arg);
          }
        }
      }
    } else if (
      ts.isNewExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "URL" &&
      node.arguments?.length === 2 &&
      calleeText(sf, node.arguments[1]) === "import.meta.url"
    ) {
      const s = literal(node.arguments[0]);
      if (s !== null) {
        add(node, "new-url", s);
      } else {
        add(node, "new-url-computed", null, {
          pattern: templateParts(node.arguments[0]),
        });
      }
      handled.add(node.arguments[0]);
    } else if (
      (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) &&
      !handled.has(node) &&
      /^\.\.?\/[^\s'"`]*$/u.test(node.text) &&
      node.text.length < 200
    ) {
      // a relative path in a string (path.join(__dirname, './x.js'), config objects, fixtures)
      add(node, "path-literal", node.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return refs;
};

// ── resolution with the nearest tsconfig ───────────────────────────────
const makeRepoResolver = (root) => {
  const byConfig = new Map();
  const nearest = new Map();
  const tsconfigFor = (dir) => {
    if (nearest.has(dir)) {
      return nearest.get(dir);
    }
    let found = null;
    const p = join(dir, "tsconfig.json");
    if (existsSync(p)) {
      found = p;
    } else if (dir !== root && dir.startsWith(root)) {
      found = tsconfigFor(dirname(dir));
    }
    nearest.set(dir, found);
    return found;
  };
  const resolverFor = (tsconfig) => {
    const key = tsconfig ?? "<none>";
    let r = byConfig.get(key);
    if (!r) {
      let options;
      try {
        options = tsconfig
          ? ic.compilerOptionsFor(root, relative(root, tsconfig)).options
          : null;
      } catch {
        options = null;
      }
      options ??= {
        allowJs: true,
        allowImportingTsExtensions: true,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
        noEmit: true,
        resolveJsonModule: true,
      };
      options = { ...options, traceResolution: false };
      const host = ts.createCompilerHost(options, true);
      r = ic.makeResolver(root, options, host);
      byConfig.set(key, r);
    }
    return r;
  };
  return (spec, fromAbs) => {
    const tsconfig = tsconfigFor(dirname(fromAbs));
    let res;
    try {
      res = resolverFor(tsconfig).resolveSpec(spec, fromAbs);
    } catch {
      res = { file: null, how: "error" };
    }
    if (!res.file && spec.startsWith(".")) {
      // a path TypeScript doesn't resolve as a module (.css, .svg, .json without the flag)
      const abs = resolve(dirname(fromAbs), spec.split("?")[0]);
      if (existsSync(abs) && statSync(abs).isFile()) {
        res = { file: abs, how: "path" };
      }
    }
    return {
      ...res,
      tsconfig: tsconfig ? relative(root, tsconfig).split(sep).join("/") : null,
    };
  };
};

// Paths that collide when case is ignored, in the whole tree at the pinned commit.
const collisions = (name) => {
  const repo = L.getRepo(name);
  const sha = L.shaOf(name);
  const history = join(L.HISTORY_DIR, `${name}.git`);
  let listing = null;
  let source = null;
  for (const [dir, label] of [
    [history, "history clone"],
    [repo.root, "clone"],
  ]) {
    if (!existsSync(dir)) {
      continue;
    }
    try {
      listing = L.git(dir, ["ls-tree", "-r", "--name-only", "-z", sha])
        .split("\0")
        .filter(Boolean);
      source = label;
      break;
    } catch {
      // the commit isn't in this clone
    }
  }
  if (!listing) {
    return { error: "tree unreadable", pairs: [] };
  }
  const byLower = new Map();
  for (const p of listing) {
    const k = p.toLowerCase();
    byLower.set(k, [...(byLower.get(k) ?? []), p]);
  }
  // directories too: two directory names that differ only in case
  const dirs = new Map();
  for (const p of listing) {
    const parts = p.split("/");
    for (let i = 1; i < parts.length; i++) {
      const d = parts.slice(0, i).join("/");
      const k = d.toLowerCase();
      const set = dirs.get(k) ?? new Set();
      set.add(d);
      dirs.set(k, set);
    }
  }
  return {
    dirPairs: [...dirs.values()].filter((s) => s.size > 1).map((s) => [...s]),
    pairs: [...byLower.values()].filter((v) => v.length > 1),
    paths: listing.length,
    source,
  };
};

const main = async () => {
  const repos = L.selectedRepos();
  const outDir = L.mkdirp(join(L.OUT_DIR, "refs"));
  const result = L.readJson(join(L.RESULTS_DIR, "case.json"), { repos: {} });
  for (const name of repos) {
    const t = Date.now();
    const repo = L.getRepo(name);
    const root = resolve(repo.root);
    const files =
      name === "ultracite"
        ? walk(root, join(root, "packages/cli"), [], (n) => CODE.test(n))
        : walk(root, root, [], (n) => CODE.test(n));
    const resolveSpec = makeRepoResolver(root);
    const rows = [];
    let parseErrors = 0;
    for (const rel of files) {
      const abs = join(root, rel);
      let text;
      try {
        text = readFileSync(abs, "utf8");
      } catch {
        continue;
      }
      if (text.length > 3_000_000) {
        continue;
      }
      let refs;
      try {
        refs = extractRefs(rel, text);
      } catch {
        parseErrors++;
        continue;
      }
      for (const r of refs) {
        const row = { from: rel, ...r };
        if (
          r.spec !== null &&
          r.spec !== undefined &&
          !/^(?:https?|data|node|bun):/u.test(r.spec)
        ) {
          const isPath = r.kind === "path-literal" || r.kind === "new-url";
          const res = isPath
            ? (() => {
                const target = resolve(dirname(abs), r.spec.split("?")[0]);
                if (existsSync(target) && statSync(target).isFile()) {
                  return { file: target, how: "path" };
                }
                const viaTs = resolveSpec(r.spec, abs);
                return viaTs.file ? viaTs : { file: null, how: "unresolved" };
              })()
            : resolveSpec(r.spec, abs);
          row.how = res.how;
          if (res.file) {
            const ce = L.caseExact(root, res.file);
            row.target = relative(root, res.file).split(sep).join("/");
            row.exact = ce.exact;
            row.real = ce.real;
          }
        }
        rows.push(row);
      }
    }
    L.writeJsonl(join(outDir, `${name}.jsonl`), rows);
    const mismatches = rows.filter((r) => r.exact === false);
    const kinds = L.countBy(rows, (r) => r.kind);
    result.repos[name] = {
      collisions: collisions(name),
      files: files.length,
      howResolved: L.countBy(
        rows.filter((r) => r.spec),
        (r) => r.how ?? "skipped"
      ),
      kinds,
      mismatches: mismatches.map((r) => ({
        from: r.from,
        kind: r.kind,
        line: r.line,
        link: name === "ultracite" ? null : L.permalink(name, r.from, r.line),
        real: r.real,
        spec: r.spec,
        target: r.target,
      })),
      parseErrors,
      refs: rows.length,
      resolvedRelative: rows.filter((r) => r.spec?.startsWith(".") && r.target)
        .length,
      relative: rows.filter((r) => r.spec?.startsWith(".")).length,
      sha: L.shaOf(name),
    };
    console.log(
      `${name}: ${files.length} files, ${rows.length} refs, ${mismatches.length} case mismatches, ${result.repos[name].collisions.pairs.length} colliding paths, ${Date.now() - t} ms`
    );
  }
  result.generatedAt = new Date().toISOString();
  result.tools = L.toolVersions();
  L.writeJson(join(L.RESULTS_DIR, "case.json"), result);
};

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

module.exports = { extractRefs, makeRepoResolver, scriptText, walk };
