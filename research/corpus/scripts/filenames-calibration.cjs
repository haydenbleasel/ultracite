// Calibration: what each linter says about a list of file names, in every place a preset treats
// differently, through Ultracite's real presets.
//
// Names: calibration/filenames/cases.json (the brief's list plus oddities the inventory found).
// Each name is written into four areas, src/, src/routes/, src/pages/ and src/app/, each case in
// its own folder (src/c07/Button.tsx), so names that differ only in case never share a directory
// on a case-insensitive file system. Every file holds a little valid code (a component file a
// script block), exporting a name built from the file name, so Biome's `export` case can be seen.
//
// Configs (filtered to the three rules; the presets are loaded from packages/cli/config):
//   Oxlint  the config `ultracite init` writes, extending core; core + js-plugins; and core +
//           js-plugins + each framework preset that touches file names or component files
//           (tanstack, remix, next, astro, svelte, vue, react)
//   ESLint  core; core + each framework preset (tanstack, remix, next, astro, svelte, vue, react),
//           every file linted with its own text; a configuration error is recorded per file
//   Biome   core; core + each framework preset (tanstack, remix, next, astro, svelte, vue, react)
//   and, for reference, the rules at their own defaults: unicorn/filename-case in ESLint (which
//   Ultracite's ESLint preset leaves out) and useFilenamingConvention with Biome's default cases.
//
// Then suppression comments: one reported name (UserCard.tsx), once per comment form at the top
// of the file (eslint-disable and oxlint-disable for the two rules, eslint-disable for everything,
// eslint-disable-next-line, Biome's biome-ignore-all and biome-ignore), through Oxlint core +
// js-plugins, ESLint core, unicorn's rule at its defaults in ESLint, and Biome core: which
// linters let a comment hide a file-name report.
//
// Then a scratch git repository: what `mv` and `git mv` record for a case-only rename
// (Button.tsx -> button.tsx), with the default core.ignorecase and with core.ignorecase=false, and
// the two-step `git mv` through a temporary name. Commits use a generic identity.
//
// node filenames-calibration.cjs  -> results/filenames/calibration.json,
//   calibration/filenames/configs/*.txt (the configs used, paths replaced by <repo> and <tmp>)
"use strict";

const { execFileSync } = require("node:child_process");
const { readFileSync, rmSync, writeFileSync } = require("node:fs");
const { dirname, join } = require("node:path");

const L = require("./filenames-lib.cjs");

const AREAS = ["src", "src/routes", "src/pages", "src/app"];
const OX_SETS = [
  ["core"],
  ["core", "js-plugins"],
  ["core", "js-plugins", "tanstack"],
  ["core", "js-plugins", "remix"],
  ["core", "js-plugins", "next"],
  ["core", "js-plugins", "astro"],
  ["core", "js-plugins", "svelte"],
  ["core", "js-plugins", "vue"],
  ["core", "js-plugins", "react"],
];
const FRAMEWORKS = [
  "tanstack",
  "remix",
  "next",
  "astro",
  "svelte",
  "vue",
  "react",
];
const ES_SETS = [["core"], ...FRAMEWORKS.map((f) => ["core", f])];
const BIOME_SETS = [["core"], ...FRAMEWORKS.map((f) => ["core", f])];

const identifierFor = (stem) => {
  const w = L.words(stem.replace(/[^A-Za-z0-9]+/gu, " "));
  if (w.length === 0 || /^[0-9]/u.test(w[0])) {
    return "value";
  }
  // keep the stem itself when it is an identifier, so `UserCard` exports `UserCard`
  return /^[A-Za-z_$][\w$]*$/u.test(stem)
    ? stem
    : w.map((x, i) => (i ? x[0].toUpperCase() + x.slice(1) : x)).join("");
};
const contentFor = (name) => {
  const n = L.analyseName(name);
  const id = identifierFor(n.stem);
  if (/\.vue$/iu.test(name)) {
    return '<script setup lang="ts">\nconst count = 1;\n</script>\n\n<template>\n  <p>{{ count }}</p>\n</template>\n';
  }
  if (/\.svelte$/iu.test(name)) {
    return '<script lang="ts">\n  const count = 1;\n</script>\n\n<p>{count}</p>\n';
  }
  if (/\.astro$/iu.test(name)) {
    return "---\nconst count = 1;\n---\n\n<p>{count}</p>\n";
  }
  if (/\.d\.[cm]?ts$/iu.test(name)) {
    return `export declare const ${id}: number;\n`;
  }
  if (/\.cjs$/iu.test(name)) {
    return `module.exports = { ${id}: 1 };\n`;
  }
  if (/\.[jt]sx$/iu.test(name)) {
    return `export const ${id} = () => null;\n`;
  }
  return `export const ${id} = 1;\n`;
};

const writeTree = (dir, cases) => {
  const files = [];
  for (const area of AREAS) {
    cases.forEach((c, i) => {
      const rel = `${area}/c${String(i + 1).padStart(2, "0")}/${c.name}`;
      L.mkdirp(dirname(join(dir, rel)));
      writeFileSync(join(dir, rel), contentFor(c.name));
      files.push({ area, case: i, name: c.name, rel });
    });
  }
  return files;
};

const keepFocus = (rule) =>
  /filename-case|filenames-match-regex|useFilenamingConvention/u.test(rule);

const runEslintSet = async (dir, files, presets, extra = []) => {
  const eslint = await L.eslintInstance({ cwd: dir, extra, presets });
  const out = [];
  for (const f of files) {
    try {
      const msgs = await L.runEslintPaths(eslint, dir, [f.rel], {
        text: (rel) => readFileSync(join(dir, rel), "utf8"),
      });
      out.push(...msgs);
    } catch (error) {
      out.push({
        error: String(error.message).split("\n")[0],
        file: f.rel,
        rule: "config-error",
      });
    }
  }
  return out;
};

const gitExperiment = (base) => {
  const results = {};
  const run = (dir, args) => {
    try {
      return execFileSync("git", args, {
        cwd: dir,
        encoding: "utf8",
        env: {
          ...process.env,
          GIT_AUTHOR_EMAIL: "calibration@example.invalid",
          GIT_AUTHOR_NAME: "calibration",
          GIT_COMMITTER_EMAIL: "calibration@example.invalid",
          GIT_COMMITTER_NAME: "calibration",
          GIT_CONFIG_GLOBAL: "/dev/null",
          GIT_CONFIG_NOSYSTEM: "1",
        },
        stdio: ["ignore", "pipe", "pipe"],
      }).trim();
    } catch (error) {
      return `ERROR: ${
        String(error.stderr ?? error.message)
          .trim()
          .split("\n")[0]
      }`;
    }
  };
  const scenario = (key, { ignorecase, steps }) => {
    const dir = join(base, key);
    rmSync(dir, { force: true, recursive: true });
    L.mkdirp(dir);
    run(dir, ["init", "-q", "-b", "main"]);
    if (ignorecase !== null) {
      run(dir, ["config", "core.ignorecase", String(ignorecase)]);
    }
    writeFileSync(
      join(dir, "Button.tsx"),
      "export const Button = () => null;\n"
    );
    writeFileSync(join(dir, "app.ts"), 'export { Button } from "./Button";\n');
    run(dir, ["add", "-A"]);
    run(dir, ["commit", "-q", "-m", "add Button"]);
    const log = [];
    for (const s of steps) {
      if (s.sh) {
        execFileSync(s.sh[0], s.sh.slice(1), { cwd: dir });
        log.push(s.sh.join(" "));
      } else if (s.edit) {
        writeFileSync(
          join(dir, "app.ts"),
          'export { Button } from "./button";\n'
        );
        log.push("edit app.ts to import ./button");
      } else {
        const out = run(dir, s.git);
        log.push(`git ${s.git.join(" ")}${out ? ` -> ${out}` : ""}`);
      }
    }
    run(dir, ["commit", "-q", "-m", "rename"]);
    results[key] = {
      coreIgnorecase: run(dir, ["config", "--get", "core.ignorecase"]),
      diskNames: execFileSync("ls", [dir], { encoding: "utf8" })
        .trim()
        .split("\n"),
      headTree: run(dir, ["ls-tree", "-r", "--name-only", "HEAD"]).split("\n"),
      index: run(dir, ["ls-files"]).split("\n"),
      lastCommit: run(dir, ["show", "--name-status", "--format=", "HEAD"])
        .split("\n")
        .filter(Boolean),
      statusAfterCommit: run(dir, ["status", "--porcelain"]),
      steps: log,
    };
  };
  const mvAdd = [
    { sh: ["mv", "Button.tsx", "button.tsx"] },
    { edit: true },
    { git: ["add", "-A"] },
  ];
  scenario("mv-add-default", { ignorecase: null, steps: mvAdd });
  scenario("mv-add-ignorecase-false", { ignorecase: false, steps: mvAdd });
  scenario("git-mv-default", {
    ignorecase: null,
    steps: [
      { git: ["mv", "Button.tsx", "button.tsx"] },
      { edit: true },
      { git: ["add", "-A"] },
    ],
  });
  scenario("git-mv-two-step", {
    ignorecase: null,
    steps: [
      { git: ["mv", "Button.tsx", "button.tsx.tmp"] },
      { git: ["mv", "button.tsx.tmp", "button.tsx"] },
      { edit: true },
      { git: ["add", "-A"] },
    ],
  });
  return results;
};

const RULES_BOTH = "unicorn/filename-case, github/filenames-match-regex";
const SUPPRESSIONS = [
  ["none", ""],
  ["eslint-disable-rules", `/* eslint-disable ${RULES_BOTH} */\n`],
  [
    "eslint-disable-rules-reason",
    `/* eslint-disable ${RULES_BOTH} -- the name is kept on purpose */\n`,
  ],
  ["oxlint-disable-rules", `/* oxlint-disable ${RULES_BOTH} */\n`],
  ["eslint-disable-all", "/* eslint-disable */\n"],
  ["eslint-disable-next-line", `// eslint-disable-next-line ${RULES_BOTH}\n`],
  [
    "biome-ignore-all",
    "// biome-ignore-all lint/style/useFilenamingConvention: the name is kept on purpose\n",
  ],
  [
    "biome-ignore",
    "// biome-ignore lint/style/useFilenamingConvention: the name is kept on purpose\n",
  ],
];
const suppressionExperiment = async (base) => {
  const dir = L.mkdirp(base);
  const rels = SUPPRESSIONS.map(([id, comment]) => {
    const rel = `src/${id}/UserCard.tsx`;
    L.mkdirp(dirname(join(dir, rel)));
    writeFileSync(
      join(dir, rel),
      `${comment}export const UserCard = (): null => null;\n`
    );
    return rel;
  });
  const views = {};
  const cfg = await L.writeOxlintPresetConfig(
    join(L.OUT_DIR, "calibration-oxlint", "suppress"),
    ["core", "js-plugins"]
  );
  views["oxlint:core+js-plugins"] = L.runOxlint({
    configFile: cfg,
    cwd: dir,
    files: rels,
    keep: keepFocus,
  }).diagnostics;
  const files = rels.map((rel) => ({ rel }));
  views["eslint:core"] = await runEslintSet(dir, files, ["core"]);
  const unicorn = L.fromCli("eslint-plugin-unicorn");
  views["eslint:unicorn-defaults"] = await runEslintSet(
    dir,
    files,
    ["core"],
    [
      {
        files: ["**/*.tsx"],
        plugins: { unicorn: unicorn.default ?? unicorn },
        rules: {
          "github/filenames-match-regex": "off",
          "unicorn/filename-case": "error",
        },
      },
    ]
  );
  const cdir = L.writeBiomeConfig(join(base, "..", "biome-suppress"), {
    extendsPresets: ["core"],
  });
  views["biome:core"] = L.runBiome({
    configDir: cdir,
    cwd: dir,
    files: rels,
    keep: keepFocus,
  });
  return SUPPRESSIONS.map(([id, comment], i) => ({
    comment: comment.trim(),
    id,
    reported: Object.fromEntries(
      Object.entries(views).map(([k, ds]) => [
        k,
        ds
          .filter((d) => d.file.replace(/^\.\//u, "") === rels[i])
          .map((d) => d.rule)
          .sort(),
      ])
    ),
  }));
};

const main = async () => {
  const cases = L.readJson(join(L.CALIBRATION_DIR, "cases.json")).cases;
  const base = join(L.TMP, "calibration");
  rmSync(base, { force: true, recursive: true });
  const project = L.mkdirp(join(base, "project"));
  const files = writeTree(project, cases);
  const rels = files.map((f) => f.rel);
  const configsDir = L.mkdirp(join(L.CALIBRATION_DIR, "configs"));
  const views = {};
  const linted = {};

  // ── Oxlint ──
  for (const presets of OX_SETS) {
    const key = `oxlint:${presets.join("+")}`;
    // inside the worktree (out/, gitignored), so the preset's jsPlugins resolve from its
    // node_modules as they do in rule-census.cjs; removed after the run
    const cfg = await L.writeOxlintPresetConfig(
      join(L.OUT_DIR, "calibration-oxlint", presets.join("-")),
      presets
    );
    writeFileSync(
      join(configsDir, `${presets.join("-")}.oxlint.config.mjs.txt`),
      L.scrub(readFileSync(cfg, "utf8"))
    );
    const r = L.runOxlint({
      configFile: cfg,
      cwd: project,
      files: rels,
      keep: keepFocus,
    });
    views[key] = r.diagnostics;
    linted[key] = r.linted;
  }
  // ── ESLint ──
  for (const presets of ES_SETS) {
    views[`eslint:${presets.join("+")}`] = await runEslintSet(
      project,
      files,
      presets
    );
  }
  // unicorn's rule at its defaults (not in Ultracite's ESLint preset), on core's parser setup
  const unicorn = L.fromCli("eslint-plugin-unicorn");
  views["eslint:unicorn-defaults"] = await runEslintSet(
    project,
    files.filter((f) => !/\.(?:vue|svelte|astro)$/iu.test(f.rel)),
    ["core"],
    [
      {
        files: ["**/*.{js,jsx,ts,tsx,mjs,cjs,mts,cts,TSX}"],
        plugins: { unicorn: unicorn.default ?? unicorn },
        rules: {
          "github/filenames-match-regex": "off",
          "unicorn/filename-case": "error",
        },
      },
    ]
  );
  // ── Biome ──
  for (const presets of BIOME_SETS) {
    const cdir = L.writeBiomeConfig(join(base, "biome", presets.join("-")), {
      extendsPresets: presets,
    });
    writeFileSync(
      join(configsDir, `${presets.join("-")}.biome.json.txt`),
      L.scrub(readFileSync(join(cdir, "biome.json"), "utf8"))
    );
    views[`biome:${presets.join("+")}`] = L.runBiome({
      configDir: cdir,
      cwd: project,
      files: rels,
      keep: keepFocus,
    });
  }
  const bdef = L.writeBiomeConfig(join(base, "biome", "defaults"), {
    setting: { level: "error", options: {} },
  });
  views["biome:defaults"] = L.runBiome({
    configDir: bdef,
    cwd: project,
    files: rels,
    keep: keepFocus,
  });

  // ── join ──
  const norm = (f) => f.replace(/^\.\//u, "");
  const table = files.map((f) => {
    const row = { area: f.area, name: f.name, rel: f.rel, views: {} };
    for (const [key, diags] of Object.entries(views)) {
      const mine = diags.filter((d) => norm(d.file) === f.rel);
      row.views[key] = mine.map((d) => ({
        error: d.error ?? undefined,
        help: d.help ?? undefined,
        message: d.message ?? d.error,
        rule: d.rule,
        suggestions: d.suggestions?.length
          ? d.suggestions
          : L.suggestedNames(d),
      }));
    }
    return row;
  });
  const unjoined = Object.entries(views).flatMap(([k, ds]) =>
    ds.filter((d) => !rels.includes(norm(d.file))).map((d) => `${k}: ${d.file}`)
  );
  if (unjoined.length > 0) {
    throw new Error(
      `diagnostics on files outside the tree: ${unjoined.slice(0, 5).join("; ")}`
    );
  }
  const git = gitExperiment(join(base, "git"));
  const suppressions = await suppressionExperiment(join(base, "suppress"));
  const out = {
    areas: AREAS,
    cases,
    generated: new Date().toISOString(),
    git,
    linted,
    rows: table,
    suppressions,
    tools: L.toolVersions(),
    views: Object.keys(views),
  };
  L.writeJson(join(L.RESULTS_DIR, "calibration.json"), out);
  rmSync(base, { force: true, recursive: true });
  rmSync(join(L.OUT_DIR, "calibration-oxlint"), {
    force: true,
    recursive: true,
  });
  // a compact summary: flagged or not, per view, for src/
  for (const r of table.filter((x) => x.area === "src")) {
    const flags = Object.entries(r.views)
      .map(
        ([k, v]) =>
          `${k.replace(/^(oxlint|eslint|biome):/u, (m, p) => p[0])}${v.length ? (v.some((x) => x.rule === "config-error") ? "!" : "x") : "."}`
      )
      .join(" ");
    console.log(r.name.padEnd(28), flags);
  }
  console.log(JSON.stringify(git, null, 1).slice(0, 3000));
  for (const x of suppressions) {
    console.log(x.id.padEnd(28), JSON.stringify(x.reported));
  }
};

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
