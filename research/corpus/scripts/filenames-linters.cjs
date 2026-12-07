// Runs the three file-naming rules alone, at Ultracite's settings and the option variants that
// matter, on every file in the inventory (every repo, every category), and joins each diagnostic to
// its file. Writes out/filenames/linters/<repo>.jsonl (one row per file, every view's verdict,
// message, help and suggested names) and results/filenames/linters.json (counts per view, repo and
// category, the messages, and every disagreement between implementations with its reason).
//
// Views (the `ultracite` ones are Ultracite as configured; the rest are variants):
//   oxlint-unicorn            unicorn/filename-case "error" (Oxlint core)
//   oxlint-unicorn-tanstack   + the tanstack preset's overrides (off in routes/, routeTree.gen.ts)
//   oxlint-unicorn-kp         cases { kebabCase, pascalCase }
//   oxlint-unicorn-kcp        cases { kebabCase, camelCase, pascalCase }
//   oxlint-unicorn-nomulti    multipleFileExtensions: false
//   oxlint-unicorn-ignore     ignore: ["^[A-Z][A-Za-z0-9]+\\.[jt]sx$"] (PascalCase JSX files)
//   oxlint-github             github/filenames-match-regex with the js-plugins preset's overrides
//   eslint-preset-unicorn     unicorn/filename-case from ESLint core as shipped: the preset leaves it
//                             out (its rule filter drops rules whose meta.languages is ["*"]), so
//                             this view is empty
//   eslint-unicorn            unicorn/filename-case added at its defaults, as Oxlint core sets it
//   eslint-unicorn-nodirs     checkDirectories: false
//   eslint-unicorn-kp, -kcp, -nomulti, -ignore   as for Oxlint
//   eslint-github             github/filenames-match-regex with core's routeFileConfigs
//   eslint-github-plain       the default regex everywhere (no route or page overrides)
//   eslint-github-escaped     the default regex with its dot escaped: ^[a-z0-9-]+(\.[a-z0-9-]+)?$
//   biome                     useFilenamingConvention { requireAscii, filenameCases: [kebab-case] }
//   biome-tanstack            + the tanstack/remix override (off in routes/)
//   biome-default             no options (camelCase, kebab-case, snake_case, export), on copies
//   biome-default-loose       no options but strictCase: false, on copies
//   biome-kebab-export        filenameCases [kebab-case, export], on copies
//   biome-kebab-pascal        filenameCases [kebab-case, PascalCase]
//
// ESLint lints paths with empty text in-process, with cwd at the root of the mirror (the repo
// root's place, which unicorn's directory check is relative to), so no config or ignore file
// from a clone is read. Oxlint and Biome lint mirrors of empty files under $FILENAMES_TMP; the
// Biome views that use the `export` case lint copies. Nothing from a clone runs.
//
// node filenames-linters.cjs [--repos a,b] [--analyse]
"use strict";

const { readFileSync, rmSync } = require("node:fs");
const { join } = require("node:path");

const L = require("./filenames-lib.cjs");

const { FOCUS } = L;
const PASCAL_JSX = "^[A-Z][A-Za-z0-9]+\\.[jt]sx$";
const UNICORN_VARIANTS = {
  "": null,
  "-ignore": { ignore: [PASCAL_JSX] },
  "-kcp": { cases: { camelCase: true, kebabCase: true, pascalCase: true } },
  "-kp": { cases: { kebabCase: true, pascalCase: true } },
  "-nomulti": { multipleFileExtensions: false },
};
// Ultracite as shipped. ESLint has no unicorn/filename-case (eslint-preset-unicorn is empty), so
// `eslint-unicorn` is the rule at its defaults, the counterfactual the comparisons use.
const ULTRACITE_VIEWS = [
  "oxlint-unicorn",
  "oxlint-github",
  "eslint-github",
  "biome",
];

const ruleValue = (options) => (options ? ["error", options] : "error");

const runRepo = async (name, settings) => {
  const repo = L.getRepo(name);
  const files = L.inventoryFiles(name);
  const rels = files.map((f) => f.rel);
  const base = join(L.TMP, "linters", name);
  const mirror = L.writeMirror(join(base, "empty"), repo.root, rels);
  const views = {};
  const record = (view, rows) => {
    views[view] = new Map();
    for (const d of rows) {
      const prev = views[view].get(d.file);
      if (prev) {
        prev.extra = (prev.extra ?? 0) + 1;
        continue;
      }
      views[view].set(d.file, d);
    }
  };

  // ── Oxlint ──
  const jsPluginOverrides = settings.oxlint["js-plugins"].overrides;
  const tanstackOverrides = settings.oxlint.tanstack.overrides;
  for (const [suffix, options] of Object.entries(UNICORN_VARIANTS)) {
    const cfgDir = join(base, `ox-unicorn${suffix}`);
    rmSync(cfgDir, { force: true, recursive: true });
    const configFile = L.writeOxlintConfig(mirror, {
      rules: { [FOCUS.unicorn]: ruleValue(options) },
    });
    const r = L.runOxlint({
      configFile,
      cwd: mirror,
      files: rels,
      keep: (rule) => rule === FOCUS.unicorn || rule === "parse",
    });
    record(`oxlint-unicorn${suffix}`, r.diagnostics);
    views[`oxlint-unicorn${suffix}`].linted = r.linted;
  }
  {
    const configFile = L.writeOxlintConfig(mirror, {
      overrides: tanstackOverrides,
      rules: { [FOCUS.unicorn]: "error" },
    });
    const r = L.runOxlint({
      configFile,
      cwd: mirror,
      files: rels,
      keep: (rule) => rule === FOCUS.unicorn,
    });
    record("oxlint-unicorn-tanstack", r.diagnostics);
  }
  {
    const configFile = L.writeOxlintConfig(mirror, {
      github: true,
      overrides: jsPluginOverrides,
      rules: { [FOCUS.github]: "error" },
    });
    const r = L.runOxlint({
      configFile,
      cwd: mirror,
      files: rels,
      keep: (rule) => rule === FOCUS.github,
    });
    record("oxlint-github", r.diagnostics);
    views["oxlint-github"].linted = r.linted;
  }
  rmSync(join(mirror, ".oxlintrc.json"), { force: true });

  // ── ESLint (paths, empty text) ──
  const eslintViews = {
    "eslint-github-escaped": {
      extra: [
        {
          rules: {
            [FOCUS.github]: ["error", "^[a-z0-9-]+(\\.[a-z0-9-]+)?$"],
          },
        },
      ],
      keep: FOCUS.github,
    },
    "eslint-github-plain": {
      extra: [{ rules: { [FOCUS.github]: "error" } }],
      keep: FOCUS.github,
    },
    "eslint-unicorn-nodirs": {
      extra: [
        { rules: { [FOCUS.unicorn]: ["error", { checkDirectories: false }] } },
      ],
      keep: FOCUS.unicorn,
    },
  };
  for (const [suffix, options] of Object.entries(UNICORN_VARIANTS)) {
    eslintViews[`eslint-unicorn${suffix}`] = {
      extra: [{ rules: { [FOCUS.unicorn]: ruleValue(options) } }],
      keep: FOCUS.unicorn,
    };
  }
  // JS/TS files with core; .astro, .vue and .svelte files with core and their framework preset,
  // which registers the parser and core's rules for the component's scripts.
  const eslintGroups = {
    astro: rels.filter((r) => /\.astro$/iu.test(r)),
    core: rels.filter((r) => !/\.(?:astro|vue|svelte)$/iu.test(r)),
    svelte: rels.filter((r) => /\.svelte$/iu.test(r)),
    vue: rels.filter((r) => /\.vue$/iu.test(r)),
  };
  const runEslintGroups = async (extra) => {
    const out = [];
    for (const [group, groupRels] of Object.entries(eslintGroups)) {
      if (groupRels.length === 0) {
        continue;
      }
      const presets = group === "core" ? ["core"] : ["core", group];
      const eslint = await L.eslintInstance({ cwd: mirror, extra, presets });
      out.push(...(await L.runEslintPaths(eslint, mirror, groupRels)));
    }
    return out;
  };
  {
    const rows = await runEslintGroups([]);
    // Ultracite's ESLint core doesn't enable unicorn/filename-case (see rules.json), so this
    // view should stay empty; `eslint-unicorn` below adds the rule at its defaults.
    record(
      "eslint-preset-unicorn",
      rows.filter((d) => d.rule === FOCUS.unicorn)
    );
    record(
      "eslint-github",
      rows.filter((d) => d.rule === FOCUS.github)
    );
    record(
      "eslint-parse",
      rows.filter((d) => d.rule === "parse")
    );
  }
  for (const [view, { extra, keep }] of Object.entries(eslintViews)) {
    const rows = await runEslintGroups(extra);
    record(
      view,
      rows.filter((d) => d.rule === keep)
    );
  }

  // ── Biome ──
  const core = settings.biome.core.top;
  const tanstack = settings.biome.tanstack.overrides;
  const biomeViews = {
    biome: { setting: core },
    "biome-default": { copy: true, setting: { level: "error" } },
    "biome-default-loose": {
      copy: true,
      setting: { level: "error", options: { strictCase: false } },
    },
    "biome-kebab-export": {
      copy: true,
      setting: {
        level: "error",
        options: {
          filenameCases: ["kebab-case", "export"],
          requireAscii: true,
        },
      },
    },
    "biome-kebab-pascal": {
      setting: {
        level: "error",
        options: {
          filenameCases: ["kebab-case", "PascalCase"],
          requireAscii: true,
        },
      },
    },
    "biome-tanstack": {
      overrides: tanstack.map((o) => ({
        includes: o.includes,
        linter: { rules: { style: { useFilenamingConvention: o.setting } } },
      })),
      setting: core,
    },
  };
  let copyMirror = null;
  for (const [
    view,
    { setting, overrides = [], copy = false },
  ] of Object.entries(biomeViews)) {
    if (copy && !copyMirror) {
      copyMirror = L.writeMirror(join(base, "copy"), repo.root, rels, {
        copy: true,
      });
    }
    const root = copy ? copyMirror : mirror;
    L.writeBiomeConfig(root, { overrides, setting });
    const rows = L.runBiome({
      configDir: root,
      cwd: root,
      files: rels,
      keep: (rule) => rule === FOCUS.biome,
    });
    record(view, rows);
    rmSync(join(root, "biome.json"), { force: true });
  }

  // ── join ──
  const viewNames = Object.keys(views);
  const out = files.map((f) => {
    const row = {
      category: f.category,
      name: L.analyseName(f.rel),
      rel: f.rel,
      repo: name,
      views: {},
    };
    if (/\.(?:vue|svelte|astro)$/iu.test(f.rel)) {
      // Oxlint lints a component's script blocks (an .astro file's frontmatter, <script> tags);
      // a component with none gives it nothing to run a rule on.
      const text = readFileSync(join(repo.root, f.rel), "utf8");
      row.componentScript = /\.astro$/iu.test(f.rel)
        ? /^\s*---/u.test(text) || /<script\b/u.test(text)
        : /<script\b/u.test(text);
    }
    for (const v of viewNames) {
      const d = views[v].get(f.rel);
      if (d) {
        row.views[v] = {
          help: d.help ?? null,
          message: d.message,
          notes: d.notes ?? undefined,
          suggestions: L.suggestedNames(d),
        };
      }
    }
    return row;
  });
  // every diagnostic joins to an inventory file
  const known = new Set(rels);
  const unjoined = [];
  for (const v of viewNames) {
    for (const file of views[v].keys()) {
      if (!known.has(file)) {
        unjoined.push({ file, view: v });
      }
    }
  }
  rmSync(base, { force: true, recursive: true });
  return {
    linted: {
      oxlintGithub: views["oxlint-github"].linted,
      oxlintUnicorn: views["oxlint-unicorn"].linted,
    },
    rows: out,
    unjoined,
  };
};

// ── disagreement reasons ───────────────────────────────────────────────
// Why one implementation reports a file and another doesn't, from the name alone.
const reasonFor = (row, pair) => {
  const n = row.name;
  const v = row.views;
  const reasons = [];
  if (row.componentScript === false) {
    reasons.push("component-without-script");
  }
  const eslintMsg = v["eslint-unicorn"]?.message ?? "";
  if (/^Directory name/u.test(eslintMsg) && pair === "unicorn") {
    reasons.push("eslint-checks-directories");
  }
  if (/\.min\.js$/u.test(row.rel)) {
    reasons.push("oxlint-skips-min-js");
  }
  if (pair === "unicorn") {
    if (n.extUpper) {
      reasons.push("upper-case-extension");
    }
    if (n.route.includes("dollar") && /^\$/u.test(n.stem)) {
      reasons.push("leading-dollar");
    }
    if (/^File extension/u.test(eslintMsg)) {
      reasons.push("eslint-extension-message");
    }
    if (/--|^-|-$/u.test(n.stem)) {
      reasons.push("stray-hyphens");
    }
    if (/(?:^|[^\w-])-(?:[^\w-]|$)/u.test(n.stem)) {
      // `[cheese]-[topping]`: unicorn's ESLint rule sees a word "-" between ignored characters
      reasons.push("lone-hyphen");
    }
    if (/\s/u.test(n.stem)) {
      reasons.push("spaces");
    }
  }
  if (pair.startsWith("kebab")) {
    // unicorn against Biome
    if (pair === "kebab-eslint" && /^Directory name/u.test(eslintMsg)) {
      reasons.push("eslint-checks-directories");
    }
    if (n.route.includes("brackets") && n.wordClass !== "kebab-words") {
      reasons.push("camel-param-in-brackets");
    }
    if (n.nonAscii) {
      reasons.push("non-ascii");
    }
    if (
      n.extraCase.includes("upper") ||
      n.extra.some((s) => /[^a-z0-9-]/u.test(s))
    ) {
      reasons.push("extra-segment-case");
    }
    if (n.route.length > 0) {
      reasons.push(`route:${n.route.join("+")}`);
    }
    if (n.index && n.class !== "single-lower") {
      reasons.push("index");
    }
    if (n.dotfile) {
      reasons.push("dotfile");
    }
    if (n.extUpper) {
      reasons.push("upper-case-extension");
    }
    if (/_$/u.test(n.stem) || /^_/u.test(n.stem)) {
      reasons.push("underscore-affix");
    }
    if (n.class === "screaming" || n.class === "mixed") {
      reasons.push(`class:${n.class}`);
    }
  }
  if (pair === "github") {
    if (/(?:^|\/)routes\//u.test(row.rel)) {
      reasons.push("routes-glob");
    }
    if (/(?:^|\/)pages\//u.test(row.rel)) {
      reasons.push("pages-glob");
    }
  }
  return reasons.length ? reasons.join(",") : "unexplained";
};

const analyse = (all, versions) => {
  const views = [...new Set(all.flatMap((r) => Object.keys(r.views)))].sort();
  const byRepo = {};
  for (const name of L.ALL) {
    const rows = all.filter((r) => r.repo === name);
    if (rows.length === 0) {
      continue;
    }
    byRepo[name] = { files: rows.length, views: {} };
    for (const v of views) {
      byRepo[name].views[v] = L.countBy(
        rows.filter((r) => r.views[v]),
        (r) => r.category
      );
    }
  }
  const pooled = (set) => {
    const rows = all.filter((r) => set.includes(r.repo));
    const out = { files: L.countBy(rows, (r) => r.category), views: {} };
    for (const v of views) {
      out.views[v] = L.countBy(
        rows.filter((r) => r.views[v]),
        (r) => r.category
      );
    }
    return out;
  };
  // messages and help text, as printed
  const messages = {};
  for (const v of views) {
    const forms = new Map();
    for (const r of all) {
      const d = r.views[v];
      if (!d) {
        continue;
      }
      const form = `${d.message
        .replace(/`[^`]+`/gu, "`…`")
        .replace(
          /'[^']+'/gu,
          "'…'"
        )} | ${(d.help ?? "").replace(/'[^']+'/gu, "'…'")} | ${(d.notes ?? []).map((x) => x.replace(/'[^']+'/gu, "'…'")).join(" / ")}`;
      const e = forms.get(form) ?? {
        count: 0,
        example: {
          help: d.help,
          message: d.message,
          notes: d.notes,
          rel: r.rel,
          repo: r.repo,
          suggestions: d.suggestions,
        },
      };
      e.count++;
      forms.set(form, e);
    }
    messages[v] = [...forms.entries()]
      .map(([form, e]) => ({ form, ...e }))
      .sort((a, b) => b.count - a.count);
  }
  // disagreements between implementations (Ultracite's settings), every one with a reason
  const pairs = {
    github: ["oxlint-github", "eslint-github"],
    kebab: ["oxlint-unicorn", "biome"],
    "kebab-eslint": ["eslint-unicorn", "biome"],
    unicorn: ["oxlint-unicorn", "eslint-unicorn"],
  };
  const disagreements = {};
  for (const [pair, [a, b]] of Object.entries(pairs)) {
    const items = all.filter(
      (r) => Boolean(r.views[a]) !== Boolean(r.views[b])
    );
    const kind = pair;
    disagreements[pair] = {
      a,
      b,
      both: all.filter((r) => r.views[a] && r.views[b]).length,
      byReason: L.countBy(
        items,
        (r) =>
          `${r.views[a] ? `${a} only` : `${b} only`}: ${reasonFor(r, kind)}`
      ),
      examples: Object.values(
        Object.fromEntries(
          items.map((r) => [
            `${r.views[a] ? a : b}:${reasonFor(r, kind)}`,
            {
              category: r.category,
              only: r.views[a] ? a : b,
              reason: reasonFor(r, kind),
              rel: r.rel,
              repo: r.repo,
              [a]: r.views[a] ?? null,
              [b]: r.views[b] ?? null,
            },
          ])
        )
      ),
      onlyA: items.filter((r) => r.views[a]).length,
      onlyB: items.filter((r) => r.views[b]).length,
      unexplained: items.filter((r) => reasonFor(r, kind) === "unexplained")
        .length,
    };
  }
  // what each Ultracite view reports, by name class (source files, external repos)
  const ext = all.filter((r) => r.repo !== "ultracite");
  const byClass = {};
  for (const v of [
    ...ULTRACITE_VIEWS,
    ...views.filter((x) => !ULTRACITE_VIEWS.includes(x)),
  ]) {
    byClass[v] = {};
    for (const cat of ["source", "test"]) {
      const rows = ext.filter((r) => r.category === cat);
      const cls = L.countBy(rows, (r) => r.name.class);
      byClass[v][cat] = Object.fromEntries(
        Object.entries(cls).map(([c, n]) => [
          c,
          {
            files: n,
            reported: rows.filter((r) => r.name.class === c && r.views[v])
              .length,
          },
        ])
      );
    }
  }
  return {
    byClass,
    byRepo,
    disagreements,
    generatedAt: new Date().toISOString(),
    messages,
    pooled: {
      corpus: pooled(L.CORE),
      external: pooled([...L.CORE, ...L.REACT]),
      react: pooled(L.REACT),
      ultracite: pooled(L.DOGFOOD),
    },
    shas: Object.fromEntries(L.ALL.map((n) => [n, L.shaOf(n)])),
    tools: versions,
    views,
  };
};

const main = async () => {
  const outDir = L.mkdirp(join(L.OUT_DIR, "linters"));
  const repos = L.selectedRepos();
  if (!L.flag("analyse")) {
    L.ll.checkPinned(repos.filter((n) => L.PINNED[n]));
    const settings = {
      biome: L.biomeSettings(),
      oxlint: await L.oxlintSettings(),
    };
    for (const name of repos) {
      const t = Date.now();
      const { rows, unjoined, linted } = await runRepo(name, settings);
      if (unjoined.length > 0) {
        throw new Error(
          `${name}: diagnostics on files not in the inventory: ${JSON.stringify(unjoined.slice(0, 5))}`
        );
      }
      const nChecked = rows.length;
      L.writeJsonl(join(outDir, `${name}.jsonl`), rows);
      console.log(
        `${name}: ${rows.length} files, oxlint linted ${linted.oxlintUnicorn}/${nChecked}, ${Date.now() - t} ms`
      );
    }
  }
  const all = L.ALL.flatMap((n) => L.readJsonl(join(outDir, `${n}.jsonl`)));
  const result = analyse(all, L.toolVersions());
  L.writeJson(join(L.RESULTS_DIR, "linters.json"), result);
  for (const [pair, d] of Object.entries(result.disagreements)) {
    console.log(
      pair,
      `both ${d.both}, only ${d.a} ${d.onlyA}, only ${d.b} ${d.onlyB}, unexplained ${d.unexplained}`
    );
    console.log("  ", JSON.stringify(d.byReason));
  }
};

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

module.exports = { ULTRACITE_VIEWS, reasonFor };
