// What following the rules would cost: for every file Ultracite's settings report
// (filenames-linters.cjs, views oxlint-unicorn, oxlint-github, eslint-github and biome), the
// suggested name, whether the rename only changes case, whether the new name collides with a file
// already there, and every reference that would have to change with it:
//   fan-in from code (filenames-refs.cjs: import, import type, export … from, require, dynamic
//     import, import('x') types, test mocks, new URL(…, import.meta.url), relative path strings),
//     resolved with TypeScript's resolver and the nearest tsconfig.json;
//   globs and directory scans that match the file today (import.meta.glob patterns, require.context
//     with its regex, template-literal imports), and whether they still match after the rename;
//   mentions of the file name (with its extension) in text files (Markdown, JSON, YAML, snapshots,
//     CODEOWNERS, HTML) and in code outside import specifiers;
//   public names: a URL (the file is a page or route of a file-based router found by its config
//     file), a package entry point (package.json main/module/types/bin/exports, wildcards too),
//     a generated file.
// What search can't see is listed in the report: names built at runtime from data, other
// repositories that deep-import the file, links from outside (bookmarks, search engines), tooling
// configured outside the repo.
//
// Reads out/filenames/linters/<repo>.jsonl and out/filenames/refs/<repo>.jsonl.
// Writes out/filenames/renames/<repo>.jsonl and results/filenames/renames.json.
// node filenames-renames.cjs [--repos a,b]
"use strict";

const {
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
} = require("node:fs");
const { dirname, join, posix, relative, resolve, sep } = require("node:path");

const L = require("./filenames-lib.cjs");
const { ULTRACITE_VIEWS } = require("./filenames-linters.cjs");
const { walk } = require("./filenames-refs.cjs");

const micromatch = require(
  require.resolve("micromatch", {
    paths: [
      dirname(realpathSync(require.resolve("fast-glob", { paths: [L.CLI] }))),
    ],
  })
);

const TEXT =
  /(?:\.(?:md|mdx|json|jsonc|ya?ml|snap|html|txt|toml)|^CODEOWNERS|^\.gitattributes)$/iu;
const CODE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/iu;
const FILE_TOKEN = /[\w$.[\]{}()+@-]+\.(?:[cm]?[jt]sx?|vue|svelte|astro)\b/gu;
const IMPORT_KINDS = new Set([
  "import",
  "import-type",
  "side-effect",
  "export-from",
  "export-type-from",
  "import-require",
  "type-import",
  "require",
  "require-resolve",
  "dynamic-import",
]);

// ── suggested names ────────────────────────────────────────────────────
const kebab = (stem) => L.words(stem.replace(/^[_+$@]+/u, "")).join("-");
const suggestedFor = (row) => {
  for (const v of ["oxlint-unicorn", "biome", "eslint-unicorn"]) {
    const s = row.views[v]?.suggestions?.find((x) => !/^Directory/u.test(x));
    if (s && row.views[v] && !/^Directory/u.test(row.views[v].message)) {
      return { from: v, name: s };
    }
  }
  const n = row.name;
  const rest = n.base.slice(n.base.indexOf(n.stem) + n.stem.length);
  return {
    from: "words",
    name: `${n.dotfile ? "." : ""}${kebab(n.stem)}${rest.toLowerCase()}`,
  };
};

// ── framework roots: where a file name is a URL ────────────────────────
const CONFIGS = {
  astro: /^astro\.config\.[cm]?[jt]s$/u,
  next: /^next\.config\.[cm]?[jt]s$/u,
  "react-router": /^(?:react-router|remix)\.config\.[cm]?[jt]s$/u,
  sveltekit: /^svelte\.config\.[cm]?js$/u,
  tanstack: /^tsr\.config\.json$/u,
};
const frameworkRoots = (root) => {
  const out = [];
  const visit = (dir, depth) => {
    if (depth > 8) {
      return;
    }
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    const names = entries.map((e) => e.name);
    for (const [fw, re] of Object.entries(CONFIGS)) {
      if (names.some((n) => re.test(n))) {
        out.push({
          dir: relative(root, dir).split(sep).join("/"),
          framework: fw,
        });
      }
    }
    // an Astro project without a config file still routes src/pages
    if (
      names.includes("package.json") &&
      !names.some((n) => CONFIGS.astro.test(n)) &&
      names.includes("src") &&
      existsSync(join(dir, "src", "pages"))
    ) {
      try {
        const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
        if (pkg.dependencies?.astro || pkg.devDependencies?.astro) {
          out.push({
            dir: relative(root, dir).split(sep).join("/"),
            framework: "astro",
          });
        }
      } catch {
        // unreadable package.json
      }
    }
    for (const e of entries) {
      if (
        e.isDirectory() &&
        !["node_modules", ".git", "dist", ".next"].includes(e.name)
      ) {
        visit(join(dir, e.name), depth + 1);
      }
    }
  };
  visit(root, 0);
  return out;
};
const ROUTE_DIRS = {
  astro: ["src/pages"],
  next: ["pages", "src/pages"],
  "react-router": ["app/routes"],
  sveltekit: ["src/routes"],
  tanstack: ["src/routes", "app/routes"],
};
const NEXT_APP_FILES =
  /^(?:page|layout|route|loading|error|not-found|template|default|global-error|middleware|opengraph-image|twitter-image|icon|apple-icon|sitemap|robots|manifest)\.[cm]?[jt]sx?$/u;
const routeOf = (rel, roots) => {
  for (const { dir, framework } of roots) {
    const prefix = dir ? `${dir}/` : "";
    if (!rel.startsWith(prefix)) {
      continue;
    }
    const inner = rel.slice(prefix.length);
    for (const rd of ROUTE_DIRS[framework]) {
      if (inner.startsWith(`${rd}/`)) {
        const path = inner.slice(rd.length + 1);
        // files and folders starting with `_` are private in Astro and Next (except _app,
        // _document, _error, which are special pages with fixed names)
        if (
          framework === "astro" &&
          path.split("/").some((s) => s.startsWith("_"))
        ) {
          return null;
        }
        if (framework === "next" && path.startsWith("api/")) {
          return { framework, kind: "api-route", root: dir };
        }
        return { framework, kind: "page", root: dir };
      }
    }
    if (framework === "next") {
      for (const ad of ["app", "src/app"]) {
        if (
          inner.startsWith(`${ad}/`) &&
          NEXT_APP_FILES.test(inner.split("/").at(-1))
        ) {
          return { framework, kind: "app-router-file", root: dir };
        }
      }
    }
  }
  return null;
};

// ── package entry points ───────────────────────────────────────────────
const stripExt = (p) =>
  p
    .replace(/\.d\.[cm]?ts$/u, "")
    .replace(/\.(?:[cm]?[jt]sx?|vue|svelte|astro|json)$/u, "");
const normTarget = (p) =>
  stripExt(p.replace(/^\.\//u, "")).replace(
    /^(?:dist|lib|build|esm|cjs|es|out|src)\//u,
    ""
  );
const targetsOf = (v, out = []) => {
  if (typeof v === "string") {
    out.push(v);
  } else if (Array.isArray(v)) {
    for (const x of v) {
      targetsOf(x, out);
    }
  } else if (v && typeof v === "object") {
    for (const x of Object.values(v)) {
      targetsOf(x, out);
    }
  }
  return out;
};
const packagesOf = (root) => {
  const out = [];
  for (const rel of walk(root, root, [], (n) => n === "package.json")) {
    try {
      const json = JSON.parse(readFileSync(join(root, rel), "utf8"));
      const fields = {};
      for (const f of [
        "main",
        "module",
        "types",
        "typings",
        "browser",
        "source",
        "bin",
        "exports",
      ]) {
        if (json[f] !== undefined) {
          fields[f] = targetsOf(json[f]);
        }
      }
      out.push({
        dir: posix.dirname(rel) === "." ? "" : posix.dirname(rel),
        fields,
        name: json.name ?? null,
        private: Boolean(json.private),
        scripts: json.scripts ?? {},
      });
    } catch {
      // unreadable package.json
    }
  }
  return out;
};
const entryOf = (rel, packages) => {
  // nearest package
  const owners = packages
    .filter((p) => (p.dir ? rel.startsWith(`${p.dir}/`) : true))
    .sort((a, b) => b.dir.length - a.dir.length);
  const pkg = owners[0];
  if (!pkg) {
    return null;
  }
  const inner = pkg.dir ? rel.slice(pkg.dir.length + 1) : rel;
  const me = normTarget(inner);
  const hits = [];
  for (const [field, targets] of Object.entries(pkg.fields)) {
    for (const t of targets) {
      const nt = normTarget(t);
      if (nt === me) {
        hits.push({ field, target: t, wildcard: false });
      } else if (
        t.includes("*") &&
        micromatch.isMatch(me, nt.replaceAll("*", "**"))
      ) {
        hits.push({ field, target: t, wildcard: true });
      }
    }
  }
  const scripts = Object.entries(pkg.scripts)
    .filter(
      ([, cmd]) => typeof cmd === "string" && cmd.includes(posix.basename(rel))
    )
    .map(([k]) => k);
  return hits.length || scripts.length
    ? { hits, package: pkg.name, private: pkg.private, scripts }
    : null;
};

// ── globs, require.context, template imports ──────────────────────────
const packageRootOf = (root, relDir) => {
  let d = relDir;
  while (true) {
    if (existsSync(join(root, d, "package.json"))) {
      return d;
    }
    if (d === "" || d === ".") {
      return "";
    }
    d = posix.dirname(d) === "." ? "" : posix.dirname(d);
  }
};
const scanners = (root, refs) => {
  const out = [];
  for (const r of refs) {
    const fromDir = posix.dirname(r.from) === "." ? "" : posix.dirname(r.from);
    if (r.kind === "glob") {
      for (const p of r.patterns ?? []) {
        let base;
        let pat = p.replace(/^!/u, "");
        if (pat.startsWith("./") || pat.startsWith("../")) {
          base = fromDir;
        } else if (pat.startsWith("/")) {
          base = packageRootOf(root, fromDir);
          pat = `.${pat}`;
        } else {
          out.push({
            from: r.from,
            kind: "glob",
            line: r.line,
            pattern: p,
            unresolved: true,
          });
          continue;
        }
        out.push({
          from: r.from,
          glob: posix.normalize(posix.join(base || ".", pat)),
          kind: "glob",
          line: r.line,
          negated: p.startsWith("!"),
          pattern: p,
        });
      }
    } else if (r.kind === "require-context" && r.spec) {
      const dir = posix.normalize(posix.join(fromDir || ".", r.spec));
      let re = null;
      try {
        const m = /^\/(.*)\/([a-z]*)$/u.exec(r.regex ?? "/^\\.\\/.*$/");
        re = new RegExp(m[1], m[2]);
      } catch {
        re = null;
      }
      out.push({
        dir,
        from: r.from,
        kind: "require-context",
        line: r.line,
        re,
        recursive: r.recursive,
        regex: r.regex,
      });
    } else if (
      (r.kind === "dynamic-import-computed" ||
        r.kind === "new-url-computed" ||
        r.kind === "require-computed") &&
      r.pattern &&
      /^\.\.?\//u.test(r.pattern)
    ) {
      out.push({
        from: r.from,
        glob: posix.normalize(posix.join(fromDir || ".", r.pattern)),
        kind: "template",
        line: r.line,
        pattern: r.pattern,
      });
    }
  }
  return out;
};
const matches = (s, rel) => {
  if (s.unresolved) {
    return false;
  }
  if (s.kind === "require-context") {
    if (!s.re || !rel.startsWith(`${s.dir}/`)) {
      return false;
    }
    const inner = `./${rel.slice(s.dir.length + 1)}`;
    if (!s.recursive && inner.slice(2).includes("/")) {
      return false;
    }
    return s.re.test(inner);
  }
  const g = s.glob;
  if (s.kind === "template") {
    // `./locales/*.ts`: the stars stand for the interpolated parts; a template without an
    // extension matches any extension the resolver would try
    return (
      micromatch.isMatch(rel, g) ||
      micromatch.isMatch(stripExt(rel), stripExt(g)) ||
      micromatch.isMatch(rel, `${g}.*`)
    );
  }
  return micromatch.isMatch(rel, g, { dot: true });
};

// ── text mentions ──────────────────────────────────────────────────────
const mentionsIndex = (root, name) => {
  const texts =
    name === "ultracite"
      ? walk(root, root, [], (n) => TEXT.test(n) || CODE.test(n)).filter(
          (r) =>
            !r.startsWith("research/") &&
            !r.startsWith("apps/") &&
            !r.startsWith(".claude/")
        )
      : walk(root, root, [], (n) => TEXT.test(n) || CODE.test(n));
  const index = new Map();
  for (const rel of texts) {
    if (
      /(?:^|\/)(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lock)$/u.test(
        rel
      )
    ) {
      continue;
    }
    let text;
    try {
      text = readFileSync(join(root, rel), "utf8");
    } catch {
      continue;
    }
    if (text.length > 5_000_000) {
      continue;
    }
    const lines = text.split("\n");
    lines.forEach((line, i) => {
      for (const m of line.matchAll(FILE_TOKEN)) {
        const base = m[0].split("/").at(-1);
        const list = index.get(base) ?? [];
        list.push({ code: CODE.test(rel), file: rel, line: i + 1 });
        index.set(base, list);
      }
    });
  }
  return index;
};

const fileKind = (rel) =>
  /\.snap$/u.test(rel)
    ? "snapshot"
    : /\.mdx?$/iu.test(rel)
      ? "docs"
      : /CODEOWNERS$/u.test(rel)
        ? "codeowners"
        : /package\.json$/u.test(rel)
          ? "package.json"
          : /tsconfig[^/]*\.json$/u.test(rel)
            ? "tsconfig"
            : /\.ya?ml$/u.test(rel)
              ? "yaml"
              : /\.json$/u.test(rel)
                ? "json"
                : CODE.test(rel)
                  ? "code"
                  : "other-text";

const main = () => {
  const repos = L.selectedRepos();
  const outDir = L.mkdirp(join(L.OUT_DIR, "renames"));
  const result = L.readJson(join(L.RESULTS_DIR, "renames.json"), { repos: {} });
  for (const name of repos) {
    const t = Date.now();
    const repo = L.getRepo(name);
    const root = resolve(repo.root);
    const lint = L.readJsonl(join(L.OUT_DIR, "linters", `${name}.jsonl`));
    const refs = L.readJsonl(join(L.OUT_DIR, "refs", `${name}.jsonl`));
    const byTarget = new Map();
    for (const r of refs) {
      if (r.target) {
        const list = byTarget.get(r.target) ?? [];
        list.push(r);
        byTarget.set(r.target, list);
      }
    }
    const refLines = new Set(
      refs.filter((r) => r.spec).map((r) => `${r.from}:${r.line}`)
    );
    const scans = scanners(root, refs);
    const roots = frameworkRoots(root);
    const packages = packagesOf(root);
    const mentions = mentionsIndex(root, name);
    const reported = lint.filter((r) =>
      ULTRACITE_VIEWS.some((v) => r.views[v])
    );
    // suggested names, then collisions among them
    const planned = new Map();
    const rows = reported.map((r) => {
      const s = suggestedFor(r);
      const dir = r.name.dir;
      const newRel = dir ? `${dir}/${s.name}` : s.name;
      const key = newRel.toLowerCase();
      planned.set(key, [...(planned.get(key) ?? []), r.rel]);
      return { r, s, newRel };
    });
    const out = [];
    for (const { r, s, newRel } of rows) {
      const dirAbs = join(root, r.name.dir);
      const siblings = L.listing(dirAbs) ?? [];
      const clash = siblings.filter(
        (x) => x.toLowerCase() === s.name.toLowerCase() && x !== r.name.base
      );
      const sameTarget = (planned.get(newRel.toLowerCase()) ?? []).filter(
        (x) => x !== r.rel
      );
      const inbound = byTarget.get(r.rel) ?? [];
      const fanIn = L.countBy(inbound, (x) => x.kind);
      const importers = new Set(
        inbound.filter((x) => IMPORT_KINDS.has(x.kind)).map((x) => x.from)
      );
      const scanHits = scans
        .filter((sc) => matches(sc, r.rel))
        .map((sc) => ({
          from: sc.from,
          kind: sc.kind,
          line: sc.line,
          pattern: sc.pattern ?? sc.regex ?? null,
          stillMatches: matches(sc, newRel),
        }));
      const textHits = (mentions.get(r.name.base) ?? []).filter(
        (m) => m.file !== r.rel && !refLines.has(`${m.file}:${m.line}`)
      );
      const route = routeOf(r.rel, roots);
      const entry = entryOf(r.rel, packages);
      out.push({
        caseOnly:
          s.name !== r.name.base &&
          s.name.toLowerCase() === r.name.base.toLowerCase(),
        category: r.category,
        class: r.name.class,
        collision: clash.length > 0 ? clash : null,
        collisionPlanned: sameTarget.length > 0 ? sameTarget : null,
        entry,
        fanIn,
        generated: r.category === "generated",
        importers: importers.size,
        newName: s.name,
        nonImport: {
          mocks: inbound.filter((x) => x.kind === "mock").length,
          newUrl: inbound.filter((x) => x.kind === "new-url").length,
          pathLiterals: inbound.filter((x) => x.kind === "path-literal").length,
          scans: scanHits,
          text: L.countBy(textHits, (m) => fileKind(m.file)),
          textFiles: [...new Set(textHits.map((m) => m.file))].slice(0, 20),
        },
        rel: r.rel,
        route,
        suggestedBy: s.from,
        views: ULTRACITE_VIEWS.filter((v) => r.views[v]),
      });
    }
    L.writeJsonl(join(outDir, `${name}.jsonl`), out);
    result.repos[name] = {
      frameworkRoots: roots,
      scanners: scans.map((s) => ({ ...s, re: undefined })),
      sha: L.shaOf(name),
    };
    console.log(
      `${name}: ${out.length} reported files, ${out.filter((x) => x.importers > 0).length} imported, ${out.filter((x) => x.route).length} routes, ${out.filter((x) => x.entry).length} entries, ${Date.now() - t} ms`
    );
  }
  // ── aggregate ──
  const summarise = (rows) => {
    const n = rows.length;
    const brokenScan = rows.filter((x) =>
      x.nonImport.scans.some((s) => !s.stillMatches)
    );
    return {
      caseOnly: rows.filter((x) => x.caseOnly).length,
      collision: rows.filter((x) => x.collision).length,
      collisionPlanned: rows.filter((x) => x.collisionPlanned).length,
      entry: rows.filter((x) => x.entry?.hits.length).length,
      entryScripts: rows.filter((x) => x.entry?.scripts.length).length,
      entryWildcard: rows.filter((x) => x.entry?.hits.some((h) => h.wildcard))
        .length,
      files: n,
      generated: rows.filter((x) => x.generated).length,
      importEdits: L.sum(rows, (x) =>
        L.sum(Object.entries(x.fanIn), ([k, v]) =>
          IMPORT_KINDS.has(k) ? v : 0
        )
      ),
      imported: rows.filter((x) => x.importers > 0).length,
      importersMax: Math.max(0, ...rows.map((x) => x.importers)),
      importersMedian: (() => {
        const xs = rows.map((x) => x.importers).sort((a, b) => a - b);
        return xs.length ? xs[Math.floor(xs.length / 2)] : null;
      })(),
      mocks: L.sum(rows, (x) => x.nonImport.mocks),
      mocked: rows.filter((x) => x.nonImport.mocks > 0).length,
      newUrl: rows.filter((x) => x.nonImport.newUrl > 0).length,
      pathLiterals: rows.filter((x) => x.nonImport.pathLiterals > 0).length,
      route: L.countBy(
        rows.filter((x) => x.route),
        (x) => `${x.route.framework}:${x.route.kind}`
      ),
      routeFiles: rows.filter((x) => x.route).length,
      scanBroken: brokenScan.length,
      scanMatched: rows.filter((x) => x.nonImport.scans.length > 0).length,
      text: rows.reduce((acc, x) => {
        for (const [k, v] of Object.entries(x.nonImport.text)) {
          acc[k] = (acc[k] ?? 0) + v;
        }
        return acc;
      }, {}),
      textFilesMentioning: rows.filter(
        (x) => Object.keys(x.nonImport.text).length > 0
      ).length,
      unreferenced: rows.filter(
        (x) =>
          x.importers === 0 &&
          x.nonImport.mocks === 0 &&
          x.nonImport.scans.length === 0 &&
          x.nonImport.pathLiterals === 0 &&
          x.nonImport.newUrl === 0 &&
          Object.keys(x.nonImport.text).length === 0 &&
          !x.route &&
          !x.entry
      ).length,
    };
  };
  const rowsOf = Object.fromEntries(
    L.ALL.map((n) => [n, L.readJsonl(join(outDir, `${n}.jsonl`))])
  );
  result.byRepo = {};
  result.byRepoView = {};
  for (const n of L.ALL) {
    result.byRepo[n] = {
      all: summarise(rowsOf[n]),
      source: summarise(rowsOf[n].filter((x) => x.category === "source")),
    };
    result.byRepoView[n] = Object.fromEntries(
      ULTRACITE_VIEWS.map((v) => [
        v,
        summarise(
          rowsOf[n].filter(
            (x) => x.category === "source" && x.views.includes(v)
          )
        ),
      ])
    );
  }
  const pools = {
    corpus: L.CORE,
    external: [...L.CORE, ...L.REACT],
    react: L.REACT,
    ultracite: L.DOGFOOD,
  };
  result.pooled = {};
  for (const [pool, names] of Object.entries(pools)) {
    const rows = names.flatMap((n) => rowsOf[n]);
    result.pooled[pool] = {
      all: summarise(rows),
      byView: Object.fromEntries(
        ULTRACITE_VIEWS.map((v) => [
          v,
          summarise(
            rows.filter((x) => x.category === "source" && x.views.includes(v))
          ),
        ])
      ),
      source: summarise(rows.filter((x) => x.category === "source")),
    };
  }
  // the files with the most importers, and every scan a rename would break
  const everything = L.ALL.flatMap((n) =>
    rowsOf[n].map((x) => ({ ...x, repo: n }))
  );
  result.topFanIn = everything
    .filter((x) => x.category === "source")
    .sort((a, b) => b.importers - a.importers)
    .slice(0, 25)
    .map((x) => ({
      importers: x.importers,
      newName: x.newName,
      rel: x.rel,
      repo: x.repo,
    }));
  result.brokenScans = everything
    .filter((x) => x.nonImport.scans.some((s) => !s.stillMatches))
    .map((x) => ({
      newName: x.newName,
      rel: x.rel,
      repo: x.repo,
      scans: x.nonImport.scans,
    }));
  result.collisions = everything
    .filter((x) => x.collision || x.collisionPlanned)
    .map((x) => ({
      collision: x.collision,
      collisionPlanned: x.collisionPlanned,
      newName: x.newName,
      rel: x.rel,
      repo: x.repo,
    }));
  result.generatedAt = new Date().toISOString();
  result.tools = L.toolVersions();
  L.writeJson(join(L.RESULTS_DIR, "renames.json"), result);
  console.log("external source", JSON.stringify(result.pooled.external.source));
};

if (require.main === module) {
  main();
}

module.exports = { kebab, routeOf, suggestedFor };
