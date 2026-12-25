// Item 2: what the focus rules report, in Oxlint, ESLint and Biome at Ultracite's settings, joined
// to the handler inventory. Rules don't affect each other's reports without a fix pass, so each
// linter runs its focus rules in one pass over a raw mirror (disable directives neutralised at the
// same length) and `reported` counts come from a second pass over the files as they are.
//
// Usage: SWE_TMP=<scratch> node research/corpus/scripts/swe-linters.cjs [--repos zod]
// Reads out/swallowed-errors/handlers.jsonl (swe-inventory.cjs). Writes
// results/swallowed-errors/linters.json and out/swallowed-errors/reports.jsonl.
"use strict";

const { readFileSync, rmSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./swe-lib.cjs");

const { FOCUS, FOCUS_KEYS } = l;
const LINTERS = ["oxlint", "eslint", "biome"];
const REQUIRE = ["error", { requireCatchParameter: true }];
const hkey = (r) => `${r.repo}|${r.file}|${r.kind}|${r.start}`;

const lintRepo = (name, settings, handlers) => {
  const files = l.filesOf(name);
  const groupOf = new Map(files.map((f) => [f.rel, f.group]));
  const rels = files.map((f) => f.rel);
  const byFile = Map.groupBy(handlers, (h) => h.file);
  const dir = join(l.TMP, "linters", name);
  const raw = l.writeMirror(name, rels, join(dir, "raw"), { raw: true });
  const asIs = l.writeMirror(name, rels, join(dir, "as-is"));
  const cfgDir = join(dir, "config");
  const oxCfg = l.writeOxlintRuleConfig(join(cfgDir, "ox"), settings.oxlint);
  const oxReq = l.writeOxlintRuleConfig(join(cfgDir, "ox-req"), {
    "preserve-caught-error": REQUIRE,
  });
  const biCfg = l.writeBiomeConfig(join(cfgDir, "biome"), settings.biome);
  const keyOf = (linter, rule) =>
    FOCUS_KEYS.filter((k) => FOCUS[k][linter] === rule);

  const rows = [];
  const push = (linter, mode, d) => {
    const hs = byFile.get(d.file) ?? [];
    for (const key of keyOf(linter, d.rule)) {
      const h = d.at === null ? null : l.joinReport(key, hs, d.at);
      // Biome has one rule for both: a handler function's body is `emptyFn`, a catch block `empty`
      if (linter === "biome" && key === "emptyFn" && h?.kind === "catch") {
        continue;
      }
      if (linter === "biome" && key === "empty" && h && h.kind !== "catch") {
        continue;
      }
      if (linter === "biome" && key === "emptyFn" && !h) {
        continue;
      }
      if (key === "empty" && h && h.kind !== "catch") {
        continue;
      }
      if (key === "emptyFn" && h?.kind === "catch") {
        continue;
      }
      rows.push({
        file: d.file,
        fix: d.fix ?? null,
        group: groupOf.get(d.file),
        handler: h ? hkey(h) : null,
        help: d.help ?? null,
        key,
        line: d.line,
        linter,
        message: d.message,
        mode,
        repo: name,
        suggestions: d.suggestions ?? null,
      });
    }
  };
  for (const [mode, cwd] of [
    ["raw", raw],
    ["reported", asIs],
  ]) {
    const ox = l.runOxlint({ configFile: oxCfg, cwd, files: rels });
    if (ox.linted !== rels.length) {
      throw new Error(`${name}: oxlint linted ${ox.linted} of ${rels.length}`);
    }
    for (const d of ox.diagnostics) {
      push("oxlint", mode, d);
    }
    for (const d of l.runBiome({ configDir: biCfg, cwd, files: rels })) {
      if (d.file) {
        push("biome", mode, d);
      }
    }
    for (const rel of rels) {
      const text = readFileSync(join(cwd, rel), "utf8");
      const sf = l.parse(rel, text);
      for (const m of l.eslintVerify(rel, text, settings.eslint)) {
        push("eslint", mode, {
          at: l.eslintOffset(sf, m),
          file: rel,
          fix: Boolean(m.fix),
          line: m.line,
          message: m.message,
          rule: m.ruleId,
          suggestions: m.suggestions?.map((s) => s.desc) ?? null,
        });
      }
    }
  }
  // the option Ultracite leaves off
  for (const d of l.runOxlint({ configFile: oxReq, cwd: raw, files: rels })
    .diagnostics) {
    const h = l.joinReport("cause", byFile.get(d.file) ?? [], d.at);
    rows.push({
      file: d.file,
      group: groupOf.get(d.file),
      handler: h ? hkey(h) : null,
      key: "cause",
      line: d.line,
      linter: "oxlint",
      message: d.message,
      mode: "requireCatchParameter",
      repo: name,
    });
  }
  for (const rel of rels) {
    const text = readFileSync(join(raw, rel), "utf8");
    if (!/\bcatch\b/u.test(text)) {
      continue;
    }
    const sf = l.parse(rel, text);
    for (const m of l
      .eslintVerify(rel, text, {
        "preserve-caught-error": REQUIRE,
      })
      .filter((x) => x.ruleId)) {
      const h = l.joinReport(
        "cause",
        byFile.get(rel) ?? [],
        l.eslintOffset(sf, m)
      );
      rows.push({
        file: rel,
        group: groupOf.get(rel),
        handler: h ? hkey(h) : null,
        key: "cause",
        line: m.line,
        linter: "eslint",
        message: m.message,
        mode: "requireCatchParameter",
        repo: name,
      });
    }
  }
  rmSync(dir, { force: true, recursive: true });
  return rows;
};

const main = async () => {
  const settings = await l.focusSettings();
  const handlers = l.readJsonl(join(l.OUT_DIR, "handlers.jsonl"));
  const repos = l.selectedRepos();
  const rows = [];
  for (const name of repos) {
    const mine = lintRepo(
      name,
      settings,
      handlers.filter((h) => h.repo === name)
    );
    rows.push(...mine);
    console.log(name, mine.length);
  }
  l.writeJsonl(join(l.OUT_DIR, "reports.jsonl"), rows);

  const byHandler = new Map(handlers.map((h) => [hkey(h), h]));
  const external = (r) => l.EXTERNAL.includes(r.repo);
  const count = (xs, f) => xs.filter(f).length;
  const counts = {};
  for (const key of FOCUS_KEYS) {
    counts[key] = {};
    for (const linter of LINTERS) {
      counts[key][linter] = {};
      for (const g of l.GROUPS) {
        const raw = rows.filter(
          (r) =>
            r.key === key &&
            r.linter === linter &&
            r.mode === "raw" &&
            r.group === g &&
            external(r)
        );
        counts[key][linter][g] = {
          all: raw.length,
          onHandlers: count(raw, (r) => r.handler),
          reported: count(
            rows,
            (r) =>
              r.key === key &&
              r.linter === linter &&
              r.mode === "reported" &&
              r.group === g &&
              external(r)
          ),
        };
      }
    }
  }
  // which rules see which handlers (source, external)
  const seen = new Map();
  for (const r of rows) {
    if (r.mode === "raw" && r.handler) {
      const s = seen.get(r.handler) ?? new Set();
      s.add(`${r.linter}:${r.key}`);
      seen.set(r.handler, s);
    }
  }
  const src = handlers.filter((h) => external(h) && h.group === "source");
  const sees = (h, linter, keys) =>
    keys.some((k) => seen.get(hkey(h))?.has(`${linter}:${k}`));
  const coverage = {};
  for (const linter of LINTERS) {
    const rate = (xs, keys) => {
      const n = count(xs, (h) => sees(h, linter, keys));
      return { of: xs.length, reported: n, share: l.pct(n, xs.length) };
    };
    const silent = src.filter((h) => h.silent);
    const catches = silent.filter((h) => h.kind === "catch");
    const rejections = silent.filter((h) => h.kind !== "catch");
    const swallow = ["empty", "emptyFn"];
    coverage[linter] = {
      silentCatchByEmptyRule: rate(catches, ["empty"]),
      silentCatchByAnyFocusRule: rate(catches, FOCUS_KEYS),
      silentRejectionByEmptyRule: rate(rejections, swallow),
      silentAllByEmptyRule: rate(silent, swallow),
      byCategory: Object.fromEntries(
        ["silent-empty", "silent-comment", "silent-fallback"].map((c) => [
          c,
          {
            catch: rate(
              catches.filter((h) => h.category === c),
              ["empty"]
            ),
            catchAnyFocusRule: rate(
              catches.filter((h) => h.category === c),
              FOCUS_KEYS
            ),
            rejection: rate(
              rejections.filter((h) => h.category === c),
              swallow
            ),
          },
        ])
      ),
      // a parameter-only report (`prefer-optional-catch-binding`, unused variable) on a silent catch:
      // what it asks for is deleting the parameter
      silentCatchParameterOnly: count(
        catches,
        (h) =>
          sees(h, linter, ["binding", "unused"]) && !sees(h, linter, ["empty"])
      ),
      lostCause: rate(
        src.filter((h) => h.kind === "catch" && h.lostCauses > 0),
        ["cause"]
      ),
      lostCauseWithParameter: rate(
        src.filter(
          (h) => h.kind === "catch" && h.lostCauses > 0 && h.binding !== "none"
        ),
        ["cause"]
      ),
      lostCauseWithoutParameter: rate(
        src.filter(
          (h) => h.kind === "catch" && h.lostCauses > 0 && h.binding === "none"
        ),
        ["cause"]
      ),
    };
  }
  // disagreements, one row per handler or line that not all three report
  const disagreements = {};
  const sample = {};
  for (const key of FOCUS_KEYS) {
    const sites = new Map();
    for (const r of rows.filter(
      (x) => x.key === key && x.mode === "raw" && external(x)
    )) {
      const id = r.handler ?? `${r.repo}|${r.file}|line|${r.line}`;
      const s = sites.get(id) ?? { linters: new Set(), r };
      s.linters.add(r.linter);
      sites.set(id, s);
    }
    const partial = [...sites.entries()].filter(([, s]) => s.linters.size < 3);
    disagreements[key] = {
      sites: sites.size,
      allThree: sites.size - partial.length,
      partial: l.countBy(partial, ([, s]) => [...s.linters].sort().join("+")),
      partialOnHandlers: l.countBy(
        partial.filter(([, s]) => s.r.handler),
        ([, s]) => [...s.linters].sort().join("+")
      ),
    };
    sample[key] = partial
      .filter(([, s]) => s.r.handler)
      .map(([id, s]) => {
        const h = byHandler.get(id);
        return {
          category: h.category,
          file: h.file,
          group: h.group,
          kind: h.kind,
          line: h.line,
          linters: [...s.linters].sort(),
          repo: h.repo,
          throws: h.throws.map((t) => ({ carries: t.carries, expr: t.expr })),
        };
      });
  }
  const messages = {};
  for (const linter of LINTERS) {
    for (const key of FOCUS_KEYS) {
      const m = rows.filter((r) => r.linter === linter && r.key === key);
      messages[`${linter} ${FOCUS[key][linter]}`] = {
        messages: l.countBy(m, (r) => r.message.replaceAll(/'[^']+'/gu, "'…'")),
        help: [...new Set(m.map((r) => r.help).filter(Boolean))].slice(0, 4),
        suggestions: [...new Set(m.flatMap((r) => r.suggestions ?? []))].slice(
          0,
          4
        ),
      };
    }
  }
  // requireCatchParameter: what it adds
  const req = rows.filter(
    (r) => r.mode === "requireCatchParameter" && external(r)
  );
  const base = new Set(
    rows
      .filter((r) => r.mode === "raw" && r.key === "cause")
      .map((r) => `${r.linter}|${r.repo}|${r.file}|${r.line}`)
  );
  const added = req.filter(
    (r) => !base.has(`${r.linter}|${r.repo}|${r.file}|${r.line}`)
  );
  l.writeJson(join(l.RESULTS_DIR, "linters.json"), {
    generated: new Date().toLocaleDateString("en-CA"),
    tools: l.toolVersions(),
    ultraciteSha: l.gitHead(l.ULTRACITE),
    settings,
    note: "Raw counts neutralise disable directives; `reported` honours them. Pooled over the twelve external repos.",
    counts,
    coverage,
    disagreements,
    disagreementRows: sample,
    messages,
    requireCatchParameter: {
      perLinter: Object.fromEntries(
        ["oxlint", "eslint"].map((lt) => [
          lt,
          Object.fromEntries(
            l.GROUPS.map((g) => [
              g,
              {
                total: count(req, (r) => r.linter === lt && r.group === g),
                added: count(added, (r) => r.linter === lt && r.group === g),
              },
            ])
          ),
        ])
      ),
      addedRows: added
        .filter((r) => r.linter === "oxlint")
        .map((r) => ({
          file: r.file,
          group: r.group,
          line: r.line,
          message: r.message,
          repo: r.repo,
        })),
    },
  });
  console.log(JSON.stringify({ counts, coverage, disagreements }, null, 1));
};
main();
