// Item 2: what each rule reports, alone, at Ultracite's settings and at the options people set
// instead, joined to the comparison each report is about. Every file is linted twice: as it is, and
// with disable comments neutralised at the same length (`raw`), which is what the counts use.
//
// Usage: LEQ_TMP=<scratch> node research/corpus/scripts/leq-linters.cjs [--repos zod]
// Writes results/loose-equality/linters.json and out/loose-equality/reports.jsonl
"use strict";

const { readFileSync, rmSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./leq-lib.cjs");

const NULL_IGNORE = ["error", "always", { null: "ignore" }];
const NULL_NEVER = ["error", "always", { null: "never" }];
const CONTROL = "leq-control.ts";
const CONTROL_TEXT =
  "declare const a: string | null | undefined;\ndeclare const b: string;\nexport const one = a == null;\nexport const two = a == b;\nexport const three = a === null;\n";

const variants = (s) => ({
  oxlint: {
    eqeqeq: { eqeqeq: s.oxlint.eqeqeq },
    "no-eq-null": { "no-eq-null": s.oxlint["no-eq-null"] },
    "eqeqeq smart": { eqeqeq: ["error", "smart"] },
    "eqeqeq null:ignore": { eqeqeq: NULL_IGNORE },
    "eqeqeq null:never": { eqeqeq: NULL_NEVER },
  },
  eslint: {
    eqeqeq: { eqeqeq: s.eslint.eqeqeq },
    "no-eq-null": { "no-eq-null": s.eslint["no-eq-null"] },
    "eqeqeq smart": { eqeqeq: ["error", "smart"] },
    "eqeqeq null:ignore": { eqeqeq: NULL_IGNORE },
    "eqeqeq null:never": { eqeqeq: NULL_NEVER },
  },
  biome: {
    noDoubleEquals: l.biomeRules(s, ["noDoubleEquals"]),
    noEqualsToNull: l.biomeRules(s, ["noEqualsToNull"]),
    "noDoubleEquals ignoreNull:false": l.biomeRules(s, ["noDoubleEquals"], {
      noDoubleEquals: { ignoreNull: false },
    }),
    noUnnecessaryConditions: l.biomeRules(s, ["noUnnecessaryConditions"]),
  },
});
const joinTo = (comparisons, at) =>
  comparisons.find((c) => c.opAt === at) ??
  comparisons
    .filter((c) => c.start <= at && at < c.end)
    .sort((a, b) => a.end - a.start - (b.end - b.start))[0] ??
  null;
const key = (c) => `${c.repo}|${c.file}|${c.opAt}`;

const main = async () => {
  const s = await l.settings();
  const v = variants(s);
  const rows = [];
  const unjoined = [];
  const controls = {};
  const messages = {};
  const otherBiome = {};
  const comparisons = [];
  for (const name of l.selectedRepos()) {
    const files = l.filesOf(name);
    const rels = files.map((f) => f.rel);
    const groupOf = new Map(files.map((f) => [f.rel, f.group]));
    const inv = new Map();
    for (const rel of rels) {
      const text = readFileSync(join(l.rootOf(name), rel), "utf8");
      inv.set(rel, l.inventoryText(rel, text));
      for (const c of inv.get(rel).comparisons) {
        comparisons.push({
          repo: name,
          group: groupOf.get(rel),
          file: rel,
          ...c,
        });
      }
    }
    for (const mode of ["raw", "reported"]) {
      const dir = l.writeMirror(name, rels, join(l.TMP, "lint", name, mode), {
        raw: mode === "raw",
      });
      writeFileSync(join(dir, CONTROL), CONTROL_TEXT);
      const all = [...rels, CONTROL];
      const add = (linter, variant, d, extra = {}) => {
        if (d.file === CONTROL) {
          const k = `${linter} ${variant}`;
          controls[k] ??= {};
          controls[k][`${name} ${mode}`] = [
            ...(controls[k][`${name} ${mode}`] ?? []),
            d.line,
          ];
          return;
        }
        const c =
          d.at === null || d.at === undefined
            ? null
            : joinTo(inv.get(d.file)?.comparisons ?? [], d.at);
        const row = {
          linter,
          variant,
          mode,
          repo: name,
          group: groupOf.get(d.file),
          file: d.file,
          line: d.line,
          rule: d.rule,
          message: d.message,
          help: d.help ?? null,
          at: d.at,
          opAt: c?.opAt ?? null,
          cls: c?.cls ?? null,
          op: c?.op ?? null,
          ...extra,
        };
        rows.push(row);
        if (!c && variant !== "noUnnecessaryConditions") {
          unjoined.push(row);
        }
        if (mode === "raw" && l.EXTERNAL.includes(name)) {
          const m = `${d.message}${d.help ? ` — help: ${d.help}` : ""}`;
          const at = ((messages[linter] ??= {})[variant] ??= {});
          at[m] = (at[m] ?? 0) + 1;
        }
      };
      for (const [variant, rules] of Object.entries(v.oxlint)) {
        const cfg = l.writeOxlintRuleConfig(
          join(
            l.TMP,
            "lint",
            "cfg",
            `ox-${name}-${mode}-${variant.replaceAll(/\W+/gu, "-")}`
          ),
          rules
        );
        const { diagnostics, linted } = l.runOxlint({
          configFile: cfg,
          cwd: dir,
          files: all,
        });
        if (linted !== all.length) {
          throw new Error(`${name}: oxlint linted ${linted} of ${all.length}`);
        }
        for (const d of diagnostics) {
          add("oxlint", variant, d);
        }
      }
      for (const [variant, rules] of Object.entries(v.eslint)) {
        for (const rel of all) {
          const text = readFileSync(join(dir, rel), "utf8");
          if (!/[=!]=/u.test(text)) {
            continue;
          }
          const sf = l.parse(rel, text);
          for (const m of l
            .eslintVerify(rel, text, rules)
            .filter((x) => x.ruleId in rules)) {
            add(
              "eslint",
              variant,
              {
                at: l.eslintOffset(sf, m),
                file: rel,
                line: m.line,
                message: m.message,
                rule: m.ruleId,
              },
              {
                fix: Boolean(m.fix),
                suggestions: m.suggestions?.map((x) => x.fix.text) ?? [],
              }
            );
          }
        }
      }
      for (const [variant, rules] of Object.entries(v.biome)) {
        const cfg = l.writeBiomeConfig(
          join(
            l.TMP,
            "lint",
            "cfg",
            `bi-${name}-${mode}-${variant.replaceAll(/\W+/gu, "-")}`
          ),
          rules
        );
        for (const d of l.runBiome({ configDir: cfg, cwd: dir, files: all })) {
          // the rest are syntax errors and unused suppression comments
          if (d.file && d.rule === variant.split(" ")[0]) {
            add("biome", variant, d);
          } else if (mode === "raw" && l.EXTERNAL.includes(name)) {
            otherBiome[d.message] = (otherBiome[d.message] ?? 0) + 1;
          }
        }
      }
      rmSync(dir, { force: true, recursive: true });
    }
    console.log(name, rels.length);
  }
  // every run must have reported its control file, and only the lines it should
  const want = {
    eqeqeq: [3, 4],
    "no-eq-null": [3],
    "eqeqeq smart": [4],
    "eqeqeq null:ignore": [4],
    "eqeqeq null:never": [4, 5],
    noDoubleEquals: [4],
    noEqualsToNull: [3],
    "noDoubleEquals ignoreNull:false": [3, 4],
  };
  const wrong = [];
  for (const linter of ["oxlint", "eslint", "biome"]) {
    for (const variant of Object.keys(v[linter])) {
      if (!want[variant]) {
        continue;
      }
      for (const name of l.selectedRepos()) {
        for (const mode of ["raw", "reported"]) {
          const got = [
            ...new Set(
              controls[`${linter} ${variant}`]?.[`${name} ${mode}`] ?? []
            ),
          ].sort((a, b) => a - b);
          if (JSON.stringify(got) !== JSON.stringify(want[variant])) {
            wrong.push(`${linter} ${variant} ${name} ${mode}: ${got}`);
          }
        }
      }
    }
  }
  const ext = (r) => l.EXTERNAL.includes(r.repo);
  const counts = {};
  for (const linter of ["oxlint", "eslint", "biome"]) {
    counts[linter] = {};
    for (const variant of Object.keys(v[linter])) {
      const mine = rows.filter(
        (r) => r.linter === linter && r.variant === variant && ext(r)
      );
      counts[linter][variant] = Object.fromEntries(
        l.GROUPS.map((g) => {
          const raw = mine.filter((r) => r.mode === "raw" && r.group === g);
          return [
            g,
            {
              raw: raw.length,
              reported: mine.filter(
                (r) => r.mode === "reported" && r.group === g
              ).length,
              byClass: l.countBy(raw, (r) => r.cls ?? "none"),
              byRepo: l.countBy(raw, (r) => r.repo),
            },
          ];
        })
      );
    }
  }
  const setOf = (linter, variant) =>
    new Set(
      rows
        .filter(
          (r) =>
            r.linter === linter &&
            r.variant === variant &&
            r.mode === "raw" &&
            r.opAt !== null
        )
        .map(key)
    );
  const sets = {};
  for (const linter of ["oxlint", "eslint", "biome"]) {
    for (const variant of Object.keys(v[linter])) {
      sets[`${linter} ${variant}`] = setOf(linter, variant);
    }
  }
  const loose = comparisons.filter((c) => l.isLoose(c.op));
  const source = loose.filter((c) => c.group === "source" && ext(c));
  const pairs = {
    oxlint: ["oxlint eqeqeq", "oxlint no-eq-null"],
    eslint: ["eslint eqeqeq", "eslint no-eq-null"],
    biome: ["biome noDoubleEquals", "biome noEqualsToNull"],
  };
  const reportsPerPlace = Object.fromEntries(
    Object.entries(pairs).map(([linter, [a, b]]) => [
      linter,
      Object.fromEntries(
        ["null", "other"].map((k) => {
          const mine = source.filter(
            (c) => (c.cls === "null") === (k === "null")
          );
          const n = (c) =>
            Number(sets[a].has(key(c))) + Number(sets[b].has(key(c)));
          return [
            k,
            {
              places: mine.length,
              none: mine.filter((c) => n(c) === 0).length,
              one: mine.filter((c) => n(c) === 1).length,
              two: mine.filter((c) => n(c) === 2).length,
            },
          ];
        })
      ),
    ])
  );
  const disagreements = [];
  for (const [x, y] of [
    ["oxlint eqeqeq", "eslint eqeqeq"],
    ["oxlint no-eq-null", "eslint no-eq-null"],
    ["oxlint no-eq-null", "biome noEqualsToNull"],
    ["oxlint eqeqeq", "biome noDoubleEquals ignoreNull:false"],
  ]) {
    for (const c of loose) {
      const a = sets[x].has(key(c));
      const b = sets[y].has(key(c));
      if (a !== b) {
        disagreements.push({
          between: `${x} / ${y}`,
          only: a ? x : y,
          repo: c.repo,
          group: c.group,
          file: c.file,
          line: c.line,
          code: `${c.left} ${c.op} ${c.right}`.slice(0, 160),
          cls: c.cls,
        });
      }
    }
  }
  const missed = source.filter(
    (c) =>
      !sets["oxlint eqeqeq"].has(key(c)) || !sets["eslint eqeqeq"].has(key(c))
  );
  const es = rows.filter(
    (r) =>
      r.linter === "eslint" &&
      r.mode === "raw" &&
      ext(r) &&
      r.group === "source"
  );
  l.writeJson(join(l.RESULTS_DIR, "linters.json"), {
    generated: l.GENERATED,
    tools: l.toolVersions(),
    ultraciteSha: l.gitHead(l.ULTRACITE),
    settings: s,
    controlFile: { text: CONTROL_TEXT, wrong },
    counts,
    reportsPerPlace,
    looseInSource: source.length,
    notReported: missed.map(({ repo, file, line, left, op, right }) => ({
      repo,
      file,
      line,
      code: `${left} ${op} ${right}`,
    })),
    disagreements,
    otherBiomeDiagnostics: otherBiome,
    unjoined: unjoined.map(
      ({ linter, variant, repo, file, line, message }) => ({
        linter,
        variant,
        repo,
        file,
        line,
        message,
      })
    ),
    eslintFixes: Object.fromEntries(
      ["eqeqeq", "no-eq-null"].map((k) => {
        const mine = es.filter((r) => r.variant === k);
        return [
          k,
          {
            reports: mine.length,
            autofix: mine.filter((r) => r.fix).length,
            suggestions: l.countBy(mine, (r) => String(r.suggestions.length)),
            twoSided: mine.filter((r) =>
              r.suggestions.some((x) => /undefined/u.test(x) && /null/u.test(x))
            ).length,
          },
        ];
      })
    ),
    messages: Object.fromEntries(
      Object.entries(messages).map(([k, m]) => [
        k,
        Object.fromEntries(
          Object.entries(m).map(([a, b]) => [
            a,
            Object.fromEntries(
              Object.entries(b)
                .sort((p, q) => q[1] - p[1])
                .slice(0, 12)
            ),
          ])
        ),
      ])
    ),
  });
  l.writeJsonl(join(l.OUT_DIR, "reports.jsonl"), rows);
  console.log(
    JSON.stringify(
      {
        wrong,
        reportsPerPlace,
        disagreements: disagreements.length,
        unjoined: unjoined.length,
      },
      null,
      1
    )
  );
  for (const [linter, x] of Object.entries(counts)) {
    for (const [k, d] of Object.entries(x)) {
      console.log(
        linter,
        k,
        d.source.raw,
        d.source.reported,
        d.test.raw,
        d.script.raw
      );
    }
  }
};
main();
