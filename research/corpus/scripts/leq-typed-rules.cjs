// Item 4: the type-aware rules as Oxlint and Biome run them, on the code as it is and with every
// loose comparison with null in source made strict.
//
//   - Oxlint `--type-aware` (tsgolint) with `typescript/no-unnecessary-condition`, which Ultracite
//     doesn't turn on (its category in Oxlint 1.99.0 is nursery), and
//     `typescript/strict-boolean-expressions`, which it does;
//   - Biome's `noUnnecessaryConditions`, which Ultracite's preset turns on.
// typescript-eslint's version of both is in leq-types.cjs, one comparison at a time.
//
// Oxlint finds each file's own tsconfig.json, so it needs the repo's folders: each clone is copied
// (without .git) into the scratch folder, once as it is and once with the edits. Its type-aware
// engine refuses a tsconfig that names type packages which aren't installed, or an option
// TypeScript 7 dropped, and nothing is installed in the clones. So the copy's own tsconfig files are
// replaced by one at its root, holding the compiler options leq-types.cjs uses, without `types` and
// `baseUrl`. Workspace packages that only leq-types.cjs's resolver finds stay unresolved here. No fix
// runs.
//
// Usage: LEQ_TMP=<scratch> node research/corpus/scripts/leq-typed-rules.cjs [--repos hono]
// Writes results/loose-equality/typed-rules.json and out/loose-equality/typed-rule-rows.jsonl
"use strict";

const { execFileSync } = require("node:child_process");
const {
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const { dirname, join, relative, resolve } = require("node:path");

const l = require("./leq-lib.cjs");
const types = require("./swe-types.cjs");

process.env.OXLINT_TSGOLINT_PATH ??= join(l.CLI, "node_modules/.bin/tsgolint");
const DROPPED = new Set([
  "baseUrl",
  "configFilePath",
  "declaration",
  "declarationMap",
  "incremental",
  "composite",
  "emitDeclarationOnly",
  "outDir",
  "rootDir",
  "tsBuildInfoFile",
  "types",
  "typeRoots",
  "plugins",
  "isolatedDeclarations",
  "downlevelIteration",
  "stripInternal",
]);
const { ts } = l;
// the resolved options as JSON, with the clone's own paths made relative
const optionsJson = (name) => {
  const { configPath, options } = types.tsconfigOptions(name);
  const kept = Object.fromEntries(
    Object.entries(options).filter(([k]) => !DROPPED.has(k))
  );
  const { compilerOptions } = ts.convertToTSConfig(
    { errors: [], fileNames: [], options: kept, raw: {} },
    configPath,
    {
      ...ts.sys,
      getCurrentDirectory: () => dirname(configPath),
      useCaseSensitiveFileNames: true,
    }
  );
  if (options.paths) {
    const base =
      options.baseUrl ?? options.pathsBasePath ?? dirname(configPath);
    compilerOptions.paths = Object.fromEntries(
      Object.entries(options.paths).map(([k, v]) => [
        k,
        v.map((p) => `./${relative(l.rootOf(name), resolve(base, p))}`),
      ])
    );
  }
  return { ...compilerOptions, noEmit: true, types: [] };
};
const NAMES = ["no-unnecessary-condition", "strict-boolean-expressions"];

const main = async () => {
  const s = await l.settings();
  const typeRows = l.readJsonl(join(l.OUT_DIR, "type-rows.jsonl"));
  const cfgDir = join(l.TMP, "typed", "cfg");
  mkdirSync(cfgDir, { recursive: true });
  const oxConfig = join(cfgDir, "oxlint.json");
  writeFileSync(
    oxConfig,
    JSON.stringify({
      categories: { correctness: "off" },
      ignorePatterns: ["**/node_modules"],
      options: { typeAware: true },
      plugins: ["typescript"],
      rules: Object.fromEntries(NAMES.map((n) => [`typescript/${n}`, "error"])),
    })
  );
  const biomeConfig = l.writeBiomeConfig(
    join(cfgDir, "biome"),
    l.biomeRules(s, ["noUnnecessaryConditions"])
  );
  const perRepo = {};
  const rows = [];
  for (const name of l.selectedRepos()) {
    const root = l.rootOf(name);
    const files = l
      .filesOf(name)
      .filter((f) => f.group === "source" && /\.[cm]?tsx?$/u.test(f.rel))
      .map((f) => f.rel);
    const mine = typeRows.filter((r) => r.repo === name);
    const byState = {};
    for (const state of ["before", "after"]) {
      const dir = join(l.TMP, "typed", name, state);
      rmSync(dir, { force: true, recursive: true });
      mkdirSync(dir, { recursive: true });
      if (name === "ultracite") {
        execFileSync("cp", ["-cR", join(root, "packages"), dir]);
        // the copy keeps no installed package: links would point back at the real ones
        rmSync(join(dir, "packages/cli/node_modules"), {
          force: true,
          recursive: true,
        });
      } else {
        const entries = readdirSync(root).filter(
          (e) => e !== ".git" && e !== "node_modules"
        );
        execFileSync("cp", ["-cR", ...entries.map((e) => join(root, e)), dir]);
      }
      for (const e of readdirSync(dir, { recursive: true })) {
        if (/(?:^|[\\/])[jt]sconfig[^\\/]*\.json$/u.test(e)) {
          rmSync(join(dir, e));
        }
      }
      writeFileSync(
        join(dir, "tsconfig.json"),
        JSON.stringify(
          { compilerOptions: optionsJson(name), files, include: ["**/*.d.ts"] },
          null,
          1
        )
      );
      if (state === "after") {
        for (const [file, sites] of Map.groupBy(mine, (r) => r.file)) {
          let text = readFileSync(join(root, file), "utf8");
          for (const r of [...sites].sort((a, b) => b.opAt - a.opAt)) {
            text = `${text.slice(0, r.opAt)}${r.op}=${text.slice(r.opAt + 2)}`;
          }
          writeFileSync(join(dir, file), text);
        }
      }
      const ox = l.runOxlint({
        configFile: oxConfig,
        cwd: dir,
        extra: ["--type-aware"],
        files,
      });
      const biome = l.runBiome({ configDir: biomeConfig, cwd: dir, files });
      byState[state] = {
        biome: biome.filter((d) => d.rule === "noUnnecessaryConditions"),
        linted: ox.linted,
        problems: ox.diagnostics
          .filter((d) => d.rule.includes("tsconfig"))
          .map((d) => d.help?.slice(0, 200)),
        other: l.countBy(
          ox.diagnostics.filter(
            (d) => !NAMES.some((n) => d.rule === `typescript/${n}`)
          ),
          (d) => `${d.rule}: ${d.message.slice(0, 120)}`
        ),
        ox: ox.diagnostics.filter((d) =>
          NAMES.some((n) => d.rule === `typescript/${n}`)
        ),
      };
      rmSync(dir, { force: true, recursive: true });
    }
    const count = (xs, rule) => xs.filter((d) => d.rule.endsWith(rule)).length;
    const newAt = (kind, rule, r) => {
      const at = (st) =>
        byState[st][kind].filter(
          (d) => d.rule.endsWith(rule) && d.file === r.file && d.line === r.line
        ).length;
      return at("after") > at("before");
    };
    for (const r of mine) {
      rows.push({
        changes: r.changes,
        cls: r.cls,
        file: r.file,
        line: r.line,
        opAt: r.opAt,
        repo: name,
        tsc: r.tsc,
        tseslint: r.rule,
        oxlint: newAt("ox", "no-unnecessary-condition", r),
        oxlintStrictBoolean: newAt("ox", "strict-boolean-expressions", r),
        biome: newAt("biome", "noUnnecessaryConditions", r),
      });
    }
    perRepo[name] = {
      sha: l.shaOf(name),
      files: files.length,
      linted: byState.before.linted,
      other: byState.before.other,
      problems: byState.before.problems,
      ...Object.fromEntries(
        NAMES.map((n) => [
          `oxlint ${n}`,
          {
            asItIs: count(byState.before.ox, n),
            nullMadeStrict: count(byState.after.ox, n),
          },
        ])
      ),
      noUnnecessaryConditionMessages: l.countBy(
        byState.before.ox.filter((d) => d.rule.endsWith(NAMES[0])),
        (d) => d.message
      ),
      "biome noUnnecessaryConditions": {
        asItIs: byState.before.biome.length,
        nullMadeStrict: byState.after.biome.length,
      },
    };
    console.log(name, JSON.stringify(perRepo[name]).slice(0, 700));
  }
  const external = rows.filter((r) => l.EXTERNAL.includes(r.repo));
  const accepted = external.filter((r) => r.changes && !r.tsc);
  const total = (key, state) =>
    l.sum(
      l.EXTERNAL.filter((n) => perRepo[n]),
      (n) => perRepo[n][key][state]
    );
  const keys = [
    ...NAMES.map((n) => `oxlint ${n}`),
    "biome noUnnecessaryConditions",
  ];
  l.writeJson(join(l.RESULTS_DIR, "typed-rules.json"), {
    generated: l.GENERATED,
    tools: l.toolVersions(),
    ultraciteSha: l.gitHead(l.ULTRACITE),
    note: "Source files in TypeScript. `accepted` holds the rewrites that change the result by declared type and that TypeScript accepts (types.json); a rule catches one when it says something new on that line after the edit.",
    totals: Object.fromEntries(
      keys.map((k) => [
        k,
        {
          asItIs: total(k, "asItIs"),
          nullMadeStrict: total(k, "nullMadeStrict"),
        },
      ])
    ),
    accepted: {
      sites: accepted.length,
      typescriptEslint: accepted.filter((r) => r.tseslint).length,
      oxlint: accepted.filter((r) => r.oxlint).length,
      oxlintStrictBoolean: accepted.filter((r) => r.oxlintStrictBoolean).length,
      biome: accepted.filter((r) => r.biome).length,
      none: accepted.filter(
        (r) => !r.tseslint && !r.oxlint && !r.oxlintStrictBoolean && !r.biome
      ).length,
    },
    allChanging: {
      sites: external.filter((r) => r.changes).length,
      oxlint: external.filter((r) => r.changes && r.oxlint).length,
      biome: external.filter((r) => r.changes && r.biome).length,
    },
    linterDisagreements: external
      .filter((r) => r.tseslint !== r.oxlint)
      .map(({ repo, file, line, cls, tseslint, oxlint }) => ({
        repo,
        file,
        line,
        cls,
        tseslint,
        oxlint,
      })),
    perRepo,
  });
  l.writeJsonl(join(l.OUT_DIR, "typed-rule-rows.jsonl"), rows);
};
main();
