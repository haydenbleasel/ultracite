// What the corpus names its files: the case class of every file the three rules check, with
// route grammar, extra dotted segments, digits, acronyms and non-ASCII names; how often a
// directory mixes conventions; whether a file's name matches its main export (Biome's `export`
// case); and how often a PascalCase file holds a React component.
//
// Files: filenames-lib.cjs inventoryFiles() — every .js/.jsx/.ts/.tsx/.mjs/.cjs/.mts/.cts/.vue/
// .svelte/.astro file under each repo's measured roots, sorted into source, test, declaration,
// story, generated, config, vendored, fixture, test-other and other. Source is collect-files.cjs's
// list (the corpus definition every topic uses), so the source numbers line up with earlier posts.
//
// Classes (of the stem: the name before the first dot, without leading `_ + $ @`):
//   kebab (user-card), camel (userCard), pascal (UserCard), snake (user_card),
//   screaming (USER_CARD, also a single all-caps word like README), single-lower (button),
//   single-cap (Button), numeric (404), mixed (anything else: User_card, user-Card, café),
//   route-grammar (brackets, braces, parens or `$` in the stem: [slug], $postId, {-$slug}).
// A directory "mixes conventions" when its source files' stems need more than one of the kebab,
// camel, snake, pascal, screaming families (a single lowercase word fits every lowercase family;
// index files, route grammar and dotfiles are left out).
//
// Outputs: out/filenames/inventory/<repo>.jsonl (one row per file), results/filenames/inventory.json
// node filenames-inventory.cjs [--repos a,b]
"use strict";

const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const L = require("./filenames-lib.cjs");

const CLASSES = [
  "kebab",
  "camel",
  "pascal",
  "snake",
  "screaming",
  "single-lower",
  "single-cap",
  "numeric",
  "mixed",
  "route-grammar",
  "empty",
];
const ROUTE_FEATURES = [
  "brackets",
  "catch-all",
  "optional-catch-all",
  "leading-underscore",
  "dunder",
  "plus",
  "dollar",
  "braces",
  "parens",
  "at",
];
const CODE_EXT = /\.(?:[cm]?[jt]sx?)$/iu;
const COMPONENT_EXT = /\.(?:vue|svelte|astro)$/iu;

const rowFor = (repo, f) => {
  const abs = join(repo.root, f.rel);
  const text = readFileSync(abs, "utf8");
  const n = L.analyseName(f.rel);
  const row = {
    category: f.category,
    lines: L.countLines(text),
    name: n,
    rel: f.rel,
  };
  if (CODE_EXT.test(f.rel) && !/\.d\.[cm]?tsx?$/iu.test(f.rel)) {
    try {
      row.exports = L.exportsOf(f.rel, text);
    } catch {
      row.exports = null;
    }
  } else if (COMPONENT_EXT.test(f.rel)) {
    row.exports = { component: true };
  }
  return row;
};

// ── aggregation ────────────────────────────────────────────────────────
const blank = () => ({
  acronym: 0,
  classes: Object.fromEntries(CLASSES.map((c) => [c, 0])),
  digits: 0,
  dotfile: 0,
  extUpper: 0,
  extra: 0,
  extraUnknown: 0,
  extraUpper: 0,
  files: 0,
  index: 0,
  lines: 0,
  nonAscii: 0,
  route: Object.fromEntries(ROUTE_FEATURES.map((c) => [c, 0])),
  routeAny: 0,
  routeDir: { app: 0, pages: 0, routes: 0 },
  tsx: 0,
  tsxClasses: Object.fromEntries(CLASSES.map((c) => [c, 0])),
});
const addRow = (acc, r) => {
  const n = r.name;
  acc.files++;
  acc.lines += r.lines;
  acc.classes[n.class] = (acc.classes[n.class] ?? 0) + 1;
  if (/\.[jt]sx$/iu.test(r.rel)) {
    acc.tsx++;
    acc.tsxClasses[n.class] = (acc.tsxClasses[n.class] ?? 0) + 1;
  }
  for (const k of [
    "acronym",
    "digits",
    "dotfile",
    "extUpper",
    "index",
    "nonAscii",
  ]) {
    if (n[k]) {
      acc[k]++;
    }
  }
  if (n.extra.length > 0) {
    acc.extra++;
    if (!n.extraKnown) {
      acc.extraUnknown++;
    }
    if (n.extraCase.includes("upper")) {
      acc.extraUpper++;
    }
  }
  if (n.route.length > 0) {
    acc.routeAny++;
  }
  for (const f of n.route) {
    acc.route[f]++;
  }
  if (n.routeDir) {
    acc.routeDir[n.routeDir]++;
  }
};
const finish = (acc) => ({
  ...acc,
  per10k: Object.fromEntries(
    Object.entries(acc.classes).map(([k, v]) => [k, L.per10k(v, acc.lines)])
  ),
  share: Object.fromEntries(
    Object.entries(acc.classes).map(([k, v]) => [k, L.pct(v, acc.files)])
  ),
});

// Directory consistency over source files.
const FAMILY_OF = {
  camel: "camel",
  kebab: "kebab",
  pascal: "pascal",
  screaming: "screaming",
  "single-cap": "pascal",
  snake: "snake",
};
const directories = (rows) => {
  const byDir = new Map();
  for (const r of rows) {
    const n = r.name;
    if (n.index || n.dotfile || n.class === "route-grammar") {
      continue;
    }
    const list = byDir.get(n.dir) ?? [];
    list.push(r);
    byDir.set(n.dir, list);
  }
  const out = {
    dirs: 0,
    dirsMixed: 0,
    dirsMixedByRole: 0,
    examples: [],
    families: {},
    files: 0,
    filesInMixed: 0,
  };
  for (const [dir, list] of byDir) {
    if (list.length < 2) {
      continue;
    }
    out.dirs++;
    out.files += list.length;
    const families = new Set(
      list
        .map(
          (r) =>
            FAMILY_OF[r.name.class] ??
            (r.name.class === "mixed" ? "mixed" : null)
        )
        .filter(Boolean)
    );
    const key = [...families].sort().join("+") || "lowercase-words";
    out.families[key] = (out.families[key] ?? 0) + 1;
    if (families.size > 1) {
      out.dirsMixed++;
      out.filesInMixed += list.length;
      // React's convention: PascalCase files for components, camelCase for hooks and helpers
      const isComponent = (r) =>
        Boolean(
          r.exports?.component ||
          r.exports?.components?.length ||
          r.exports?.hasJsx
        );
      if (
        [...families].every((f) => f === "camel" || f === "pascal") &&
        list.every(
          (r) => FAMILY_OF[r.name.class] !== "pascal" || isComponent(r)
        ) &&
        list.every((r) => r.name.class !== "camel" || !isComponent(r))
      ) {
        out.dirsMixedByRole++;
      }
      if (out.examples.length < 400) {
        out.examples.push({
          dir,
          families: [...families].sort(),
          names: list.map((r) => r.name.base).slice(0, 12),
        });
      }
    }
  }
  return out;
};

// Name against main export, and components in PascalCase files.
const exportsSummary = (rows) => {
  const out = {
    componentFiles: 0,
    componentFilesByClass: {},
    filesByClass: {},
    jsxFilesByClass: {},
    mainMatch: {},
    mainMatchByClass: {},
    withMain: 0,
  };
  for (const r of rows) {
    const e = r.exports;
    if (!e || e.component) {
      continue;
    }
    const cls = r.name.class;
    out.filesByClass[cls] = (out.filesByClass[cls] ?? 0) + 1;
    if (e.hasJsx) {
      out.jsxFilesByClass[cls] = (out.jsxFilesByClass[cls] ?? 0) + 1;
    }
    if (e.components.length > 0) {
      out.componentFiles++;
      out.componentFilesByClass[cls] =
        (out.componentFilesByClass[cls] ?? 0) + 1;
    }
    if (e.main && !r.name.index) {
      out.withMain++;
      const m = L.nameMatch(r.name.stem, e.main);
      out.mainMatch[m] = (out.mainMatch[m] ?? 0) + 1;
      out.mainMatchByClass[cls] ??= {};
      out.mainMatchByClass[cls][m] = (out.mainMatchByClass[cls][m] ?? 0) + 1;
    }
  }
  return out;
};

const summarise = (rows) => {
  const byCategory = {};
  for (const r of rows) {
    byCategory[r.category] ??= blank();
    addRow(byCategory[r.category], r);
  }
  const all = blank();
  for (const r of rows) {
    addRow(all, r);
  }
  const source = rows.filter((r) => r.category === "source");
  return {
    all: finish(all),
    byCategory: Object.fromEntries(
      Object.entries(byCategory).map(([k, v]) => [k, finish(v)])
    ),
    directories: directories(source),
    exports: exportsSummary(source),
    exportsTests: exportsSummary(rows.filter((r) => r.category === "test")),
  };
};

const main = () => {
  const repos = L.selectedRepos();
  const outDir = L.mkdirp(join(L.OUT_DIR, "inventory"));
  for (const name of repos) {
    const repo = L.getRepo(name);
    const rows = L.inventoryFiles(name).map((f) => rowFor(repo, f));
    L.writeJsonl(join(outDir, `${name}.jsonl`), rows);
    console.log(`${name}: ${rows.length} files`);
  }
  const result = { byRepo: {}, pooled: {}, shas: {}, tools: L.toolVersions() };
  const rowsOf = {};
  for (const name of L.ALL) {
    rowsOf[name] = L.readJsonl(join(outDir, `${name}.jsonl`));
    result.byRepo[name] = summarise(rowsOf[name]);
    result.shas[name] = L.shaOf(name);
  }
  const pools = {
    corpus: L.CORE,
    external: [...L.CORE, ...L.REACT],
    react: L.REACT,
    ultracite: L.DOGFOOD,
  };
  for (const [pool, names] of Object.entries(pools)) {
    result.pooled[pool] = summarise(names.flatMap((n) => rowsOf[n]));
  }
  // the most common extra segments, the names with non-ASCII characters, upper-case extensions
  const ext = (names) => names.flatMap((n) => rowsOf[n]);
  const everything = ext(L.ALL);
  result.extraSegments = Object.entries(
    L.countBy(
      everything.filter((r) => r.name.extra.length > 0),
      (r) => r.name.extra.join(".")
    )
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 60);
  result.unknownExtraSegments = Object.entries(
    L.countBy(
      everything.filter((r) => r.name.extra.length > 0 && !r.name.extraKnown),
      (r) => r.name.extra.join(".")
    )
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 60);
  result.oddities = {
    extUpper: everything.filter((r) => r.name.extUpper).map((r) => r.rel),
    mixed: everything
      .filter((r) => r.name.class === "mixed" && r.category !== "fixture")
      .map((r) => r.rel)
      .slice(0, 200),
    nonAscii: everything.filter((r) => r.name.nonAscii).map((r) => r.rel),
    spaces: everything.filter((r) => /\s/u.test(r.name.base)).map((r) => r.rel),
  };
  L.writeJson(join(L.RESULTS_DIR, "inventory.json"), result);
  const p = result.pooled.external.byCategory.source;
  console.log("external source", p.files, JSON.stringify(p.share));
};

if (require.main === module) {
  main();
}

module.exports = { CLASSES, summarise };
