// Item 1: every `==`, `!=`, `===` and `!==` in the measured files, from the AST, with the class of
// its operands and what it's used for; the strict two-sided form; helpers; and the other ways of
// asking for a value (`??`, `?.`, truthiness).
//
// Usage: node research/corpus/scripts/leq-inventory.cjs [--repos zod,hono]
// Writes results/loose-equality/inventory.json and out/loose-equality/comparisons.jsonl
"use strict";

const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./leq-lib.cjs");

const cross = (rows, keys, f) =>
  Object.fromEntries(
    keys.map((k) => [k, rows.filter((r) => f(r) === k).length])
  );

const main = () => {
  const rows = [];
  const perRepo = {};
  const files = {};
  for (const name of l.selectedRepos()) {
    const root = l.rootOf(name);
    for (const { group, rel } of l.filesOf(name)) {
      const text = readFileSync(join(root, rel), "utf8");
      const inv = l.inventoryText(rel, text);
      const at = `${name}|${group}`;
      const t = (files[at] ??= {
        files: 0,
        lines: 0,
        parseErrors: 0,
        pairs: 0,
        pairForms: {},
        helpers: {},
        helpersBoth: 0,
        truthy: {},
        "??": 0,
        "??=": 0,
        "?.": 0,
      });
      t.files += 1;
      t.lines += l.countLines(text);
      t.parseErrors += inv.parseErrors;
      t.pairs += inv.pairs.length;
      for (const p of inv.pairs) {
        t.pairForms[p.form] = (t.pairForms[p.form] ?? 0) + 1;
      }
      for (const h of inv.helpers) {
        t.helpers[h.name] = (t.helpers[h.name] ?? 0) + 1;
        t.helpersBoth += h.asks === "both" ? 1 : 0;
      }
      for (const x of inv.truthy) {
        t.truthy[x.how] = (t.truthy[x.how] ?? 0) + 1;
      }
      for (const k of ["??", "??=", "?."]) {
        t[k] += inv.other[k];
      }
      for (const c of inv.comparisons) {
        rows.push({ repo: name, group, file: rel, ...c });
      }
    }
  }
  const describe = (mine, meta) => {
    const loose = mine.filter((r) => l.isLoose(r.op));
    const strict = mine.filter((r) => !l.isLoose(r.op));
    const looseNull = loose.filter((r) => r.cls === "null");
    const alone = (kind) =>
      strict.filter((r) => r.ask === kind && r.pair === undefined);
    const sumOf = (k) => l.sum(meta, (m) => m[k]);
    const merged = (k) => {
      const out = {};
      for (const m of meta) {
        for (const [a, b] of Object.entries(m[k])) {
          out[a] = (out[a] ?? 0) + b;
        }
      }
      return Object.fromEntries(
        Object.entries(out).sort((a, b) => b[1] - a[1])
      );
    };
    const pairs = sumOf("pairs");
    const ways = {
      "== null": looseNull.length,
      "== undefined": loose.filter((r) => r.cls === "undefined").length,
      "=== null || === undefined": pairs,
      "=== null alone": alone("null").length,
      "=== undefined alone": alone("undefined").length,
      'typeof x === "undefined"': alone("typeof undefined").length,
      helper: l.sum(Object.values(merged("helpers"))),
    };
    const asked = l.sum(Object.values(ways));
    return {
      files: sumOf("files"),
      lines: sumOf("lines"),
      parseErrors: sumOf("parseErrors"),
      operators: cross(mine, ["==", "!=", "===", "!=="], (r) => r.op),
      looseShare: l.pct(loose.length, mine.length),
      looseByClass: cross(loose, l.CLASSES, (r) => r.cls),
      looseNullShare: l.pct(looseNull.length, loose.length),
      looseNullByForm: cross(looseNull, l.FORMS, (r) => r.form),
      looseNullYoda: looseNull.filter((r) => r.yoda).length,
      strictNullByForm: cross(alone("null"), l.FORMS, (r) => r.form),
      strictUndefinedByForm: cross(alone("undefined"), l.FORMS, (r) => r.form),
      pairByForm: merged("pairForms"),
      ways,
      waysShare: Object.fromEntries(
        Object.entries(ways).map(([k, v]) => [k, l.pct(v, asked)])
      ),
      asked,
      helpers: merged("helpers"),
      nullishOperators: {
        "??": sumOf("??"),
        "??=": sumOf("??="),
        "?.": sumOf("?."),
      },
      truthinessTests: merged("truthy"),
    };
  };
  const cut = (names, group) =>
    describe(
      rows.filter((r) => names.includes(r.repo) && r.group === group),
      names.map((n) => files[`${n}|${group}`]).filter(Boolean)
    );
  const names = l.selectedRepos();
  const external = names.filter((n) => l.EXTERNAL.includes(n));
  for (const n of names) {
    perRepo[n] = {
      sha: l.shaOf(n),
      ...Object.fromEntries(
        l.GROUPS.filter((g) => files[`${n}|${g}`]).map((g) => [g, cut([n], g)])
      ),
    };
  }
  const pooled = Object.fromEntries(l.GROUPS.map((g) => [g, cut(external, g)]));
  l.writeJson(join(l.RESULTS_DIR, "inventory.json"), {
    generated: l.GENERATED,
    tools: l.toolVersions(),
    ultraciteSha: l.gitHead(l.ULTRACITE),
    note: "Pooled over the twelve external repos; Ultracite's CLI is apart. `ways` counts questions, so a two-sided strict check is one. Truthiness tests are counted by syntax here; leq-types.cjs says which could be missing.",
    pooled,
    withoutSupabase: cut(
      external.filter((n) => n !== "supabase"),
      "source"
    ),
    perRepo,
  });
  l.writeJsonl(join(l.OUT_DIR, "comparisons.jsonl"), rows);
  for (const [n, d] of [
    ["pooled", pooled.source],
    ...names.map((x) => [x, perRepo[x].source]),
  ]) {
    console.log(
      n.padEnd(11),
      d.lines,
      JSON.stringify(d.operators),
      JSON.stringify(Object.values(d.looseByClass)),
      JSON.stringify(Object.values(d.ways)),
      `helpers ${JSON.stringify(d.helpers)}`.slice(0, 120)
    );
  }
};
main();
