// What the rules report (item 2 of the type-definitions topic): each rule alone in Oxlint, ESLint
// and Biome at Ultracite's settings, on every TypeScript file of every repo, on a mirror with every
// disable directive neutralised (raw) and as written (reported). Every diagnostic is joined to the
// inventory (an object-literal alias or a method signature), every message, help text and note is
// kept, and every declaration one implementation reports and another doesn't gets a reason.
//
// Writes results/type-vs-interface/linters.json and out/type-vs-interface/linters/<repo>.jsonl
// (one row per inventory item a rule is about, with who reports it; gitignored).
//
// Usage: TVI_TMP=<scratch> node research/corpus/scripts/tvi-linters.cjs [--repos zod,hono]
"use strict";

const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const lib = require("./tvi-lib.cjs");

const MODES = ["raw", "reported"];

// Why an item is reported by some implementations and not others, from what the inventory knows.
const reasonFor = (kind, item, who) => {
  const tags = [];
  if (kind === "ctd") {
    if (item.parenthesized) {
      tags.push("parenthesized body");
    }
    if (item.shape === "empty") {
      tags.push("empty object type");
    }
    if (item.context === "declare-global") {
      tags.push("in declare global");
    }
    if (
      item.context === "module-augmentation" ||
      item.context === "ambient-module"
    ) {
      tags.push("in declare module");
    }
    if (item.context === "local") {
      tags.push("inside a function");
    }
    if (item.context === "namespace") {
      tags.push("in a namespace");
    }
  } else {
    if (item.overloads > 1) {
      tags.push("overloaded");
    }
    if (item.nameKind === "computed") {
      tags.push("computed key");
    }
    if (item.nameKind === "string") {
      tags.push("string key");
    }
    if (item.context === "module-augmentation") {
      tags.push("in a module augmentation");
    }
    if (item.context === "declare-global") {
      tags.push("in declare global");
    }
    if (item.container !== "interface") {
      tags.push(`in a ${item.container}`);
    }
  }
  return `${Object.entries(who)
    .map(([k, v]) => `${k}:${v ? "y" : "n"}`)
    .join(" ")} | ${tags.join(", ") || "no distinguishing feature"}`;
};

const analyseRepo = (name, store) => {
  const root = lib.rootOf(name);
  const files = lib.filesOf(name);
  const rels = files.map((f) => f.rel);
  const groupOf = new Map(files.map((f) => [f.rel, f.group]));
  const result = { files: rels.length, modes: {} };
  const invByFile = new Map();
  for (const rel of rels) {
    const text = readFileSync(join(root, rel), "utf8");
    const inv = lib.inventoryFile(rel, text);
    invByFile.set(rel, {
      aliases: inv.aliases.filter((a) => a.class === "object"),
      allAliases: inv.aliases,
      members: inv.members.filter((m) => m.kind === "method"),
      sf: inv.sf,
      text,
    });
  }
  const itemRows = new Map();
  const itemKey = (rel, it, kind) => `${kind}|${rel}|${it.line}|${it.col}`;
  const rowFor = (rel, it, kind) => {
    const k = itemKey(rel, it, kind);
    if (!itemRows.has(k)) {
      itemRows.set(k, {
        container: it.container ?? null,
        context: it.context,
        file: rel,
        group: groupOf.get(rel),
        key: it.key ?? it.name,
        kind,
        line: it.line,
        nameKind: it.nameKind ?? null,
        generic: it.generic ?? null,
        optional: it.optional ?? null,
        overloads: it.overloads ?? null,
        parenthesized: it.parenthesized ?? null,
        returnsThis: it.returnsThis ?? null,
        thisParam: it.thisParam ?? null,
        reportedBy: {},
        shape: it.shape ?? null,
      });
    }
    return itemRows.get(k);
  };
  for (const [rel, inv] of invByFile) {
    for (const a of inv.aliases) {
      rowFor(rel, a, "ctd");
    }
    for (const m of inv.members) {
      rowFor(rel, m, "mss");
    }
  }
  for (const mode of MODES) {
    const mirror = join(lib.TMP, "mirror", mode, name);
    const { directives } = lib.writeMirror(name, rels, mirror, {
      raw: mode === "raw",
    });
    const m = { directives, unjoined: [] };
    // ── Oxlint, each rule alone
    for (const k of ["ctd", "mss"]) {
      const cfg = lib.writeOxlintRuleConfig(
        join(lib.TMP, "configs", `oxlint-${k}`),
        [lib.RULES[k].oxlint]
      );
      const { diagnostics, linted } = lib.runOxlint({
        configFile: cfg,
        cwd: mirror,
        files: rels,
      });
      m[`oxlint-${k}`] = { diagnostics: diagnostics.length, linted };
      for (const d of diagnostics) {
        store.messages.add(`oxlint|${d.rule}|${d.message}|${d.help}`);
        const inv = invByFile.get(d.file);
        const items = k === "ctd" ? inv.aliases : inv.members;
        const it = inv ? lib.joinTo(inv.sf, items, d.line, d.col) : null;
        if (!it || d.rule !== lib.RULES[k].oxlint) {
          m.unjoined.push({
            col: d.col,
            file: d.file,
            line: d.line,
            linter: "oxlint",
            rule: d.rule,
          });
          continue;
        }
        rowFor(d.file, it, k).reportedBy[`oxlint-${mode}`] = true;
      }
    }
    // ── ESLint, in process (the two rules in one pass; their reports don't interact)
    let eslintCount = { ctd: 0, mss: 0 };
    for (const rel of rels) {
      const inv = invByFile.get(rel);
      const text = mode === "raw" ? lib.neutralise(inv.text) : inv.text;
      const msgs = lib.eslintVerify(
        rel,
        text,
        lib.ESLINT_RULES(["ctd", "mss"])
      );
      for (const d of msgs) {
        if (
          !d.ruleId ||
          !Object.values(lib.RULES).some((r) => r.eslint === d.ruleId)
        ) {
          // a directive naming a rule this run doesn't load ("Definition for rule … was not found")
          m.eslintOther = (m.eslintOther ?? 0) + 1;
          continue;
        }
        const k = d.ruleId === lib.RULES.ctd.eslint ? "ctd" : "mss";
        eslintCount[k] += 1;
        store.messages.add(
          `eslint|${d.ruleId}|${d.message}|fix:${Boolean(d.fix)}`
        );
        const items = k === "ctd" ? inv.aliases : inv.members;
        const it = lib.joinTo(inv.sf, items, d.line, d.column);
        if (!it) {
          m.unjoined.push({
            col: d.column,
            file: rel,
            line: d.line,
            linter: "eslint",
            rule: d.ruleId,
          });
          continue;
        }
        const row = rowFor(rel, it, k);
        row.reportedBy[`eslint-${mode}`] = true;
        row.eslintFix = Boolean(d.fix);
      }
    }
    m.eslint = eslintCount;
    // ── Biome, each rule alone
    for (const k of ["ctd", "mss"]) {
      const dir = lib.writeBiomeRuleConfig(
        join(lib.TMP, "configs", `biome-${k}`),
        [k]
      );
      const diags = lib.runBiome({ configDir: dir, cwd: mirror, files: rels });
      m[`biome-${k}`] = { diagnostics: diags.length };
      for (const d of diags) {
        store.messages.add(
          `biome|${d.rule}|${d.message}|${d.notes.join(" / ")}`
        );
        const inv = invByFile.get(d.file);
        if (!inv || d.rule !== lib.RULES[k].biome) {
          m.unjoined.push({
            col: d.col,
            file: d.file,
            line: d.line,
            linter: "biome",
            rule: d.rule,
          });
          continue;
        }
        const items = k === "ctd" ? inv.aliases : inv.members;
        const it = lib.joinTo(inv.sf, items, d.line, d.col);
        if (!it) {
          m.unjoined.push({
            col: d.col,
            file: d.file,
            line: d.line,
            linter: "biome",
            rule: d.rule,
          });
          continue;
        }
        const row = rowFor(d.file, it, k);
        row.reportedBy[`biome-${mode}`] = true;
        row.biomeFixable = d.fixable;
      }
    }
    result.modes[mode] = m;
  }
  const rows = [...itemRows.values()];
  // per group and rule: counts by implementation and the agreement
  const summary = {};
  for (const k of ["ctd", "mss"]) {
    for (const group of [
      "source",
      "test",
      "declaration",
      "generated",
      "config",
      "other",
    ]) {
      const rs = rows.filter((r) => r.kind === k && r.group === group);
      if (rs.length === 0) {
        continue;
      }
      const s = { items: rs.length };
      for (const mode of MODES) {
        for (const linter of ["oxlint", "eslint", "biome"]) {
          s[`${linter}-${mode}`] = rs.filter(
            (r) => r.reportedBy[`${linter}-${mode}`]
          ).length;
        }
      }
      const pattern = {};
      const reasons = {};
      for (const r of rs) {
        const who = {
          biome: Boolean(r.reportedBy["biome-raw"]),
          eslint: Boolean(r.reportedBy["eslint-raw"]),
          oxlint: Boolean(r.reportedBy["oxlint-raw"]),
        };
        const p =
          Object.entries(who)
            .filter(([, v]) => v)
            .map(([n]) => n)
            .join("+") || "none";
        pattern[p] = (pattern[p] ?? 0) + 1;
        if (p !== "oxlint+eslint+biome" && p !== "biome+eslint+oxlint") {
          const reason = reasonFor(k, r, who);
          if (!(who.biome && who.eslint && who.oxlint)) {
            reasons[reason] ??= { count: 0, examples: [] };
            reasons[reason].count += 1;
            if (reasons[reason].examples.length < 3) {
              reasons[reason].examples.push({
                file: r.file,
                line: r.line,
                permalink: lib.permalink(name, r.file, r.line),
              });
            }
          }
        }
      }
      s.pattern = pattern;
      s.disagreements = reasons;
      s.eslintFixable = rs.filter(
        (r) => r.reportedBy["eslint-raw"] && r.eslintFix
      ).length;
      s.biomeFixable = rs.filter(
        (r) => r.reportedBy["biome-raw"] && r.biomeFixable
      ).length;
      // why a report has no fix
      const noFix = (r, linter) => {
        const tags = [];
        if (
          r.context === "namespace" ||
          r.context === "declare-global" ||
          r.context === "module-augmentation" ||
          r.context === "ambient-module"
        ) {
          tags.push("inside a namespace or declare block");
        }
        if (r.returnsThis) {
          tags.push("returns this");
        }
        if (r.overloads > 1) {
          tags.push("overloaded");
        }
        return `${linter}: ${tags.join(", ") || "other"}`;
      };
      s.noFixReasons = lib.countBy(
        rs.flatMap((r) => [
          ...(r.reportedBy["eslint-raw"] && !r.eslintFix
            ? [noFix(r, "eslint")]
            : []),
          ...(r.reportedBy["biome-raw"] && !r.biomeFixable
            ? [noFix(r, "biome")]
            : []),
        ]),
        (x) => x
      );
      summary[`${k}:${group}`] = s;
    }
  }
  result.summary = summary;
  return { result, rows };
};

const main = () => {
  const repos = lib.selectedRepos();
  const store = { messages: new Set() };
  const out = {
    generatedAt: new Date().toISOString().slice(0, 10),
    repos: {},
    settings: {
      biome: {
        useConsistentMethodSignatures: lib.RULES.mss.biomeSetting,
        useConsistentTypeDefinitions: lib.RULES.ctd.biomeSetting,
      },
      eslint: {
        [lib.RULES.ctd.eslint]: 'error (default: "interface")',
        [lib.RULES.mss.eslint]: 'error (default: "property")',
      },
      oxlint: {
        [lib.RULES.ctd.oxlint]: 'error (default: "interface")',
        [lib.RULES.mss.oxlint]: 'error (default: "property")',
      },
    },
    tools: lib.toolVersions(),
  };
  for (const name of repos) {
    const t0 = Date.now();
    const { result, rows } = analyseRepo(name, store);
    lib.writeJsonl(join(lib.OUT_DIR, "linters", `${name}.jsonl`), rows);
    out.repos[name] = { ...result, set: lib.setOf(name), sha: lib.shaOf(name) };
    const s = result.summary;
    console.log(
      `${name}: ctd src ox ${s["ctd:source"]?.["oxlint-raw"] ?? 0} es ${s["ctd:source"]?.["eslint-raw"] ?? 0} bi ${s["ctd:source"]?.["biome-raw"] ?? 0}; mss src ox ${s["mss:source"]?.["oxlint-raw"] ?? 0} es ${s["mss:source"]?.["eslint-raw"] ?? 0} bi ${s["mss:source"]?.["biome-raw"] ?? 0}; unjoined raw ${result.modes.raw.unjoined.length} (${Math.round((Date.now() - t0) / 1000)} s)`
    );
  }
  out.messages = [...store.messages].sort();
  if (repos.length === lib.ALL.length) {
    lib.writeJson(join(lib.RESULTS_DIR, "linters.json"), out);
  } else {
    lib.writeJson(join(lib.OUT_DIR, "linters-partial.json"), out);
  }
};

main();
