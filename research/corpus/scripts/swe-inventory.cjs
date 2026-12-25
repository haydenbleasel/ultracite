// Item 1: every `catch` clause and promise rejection handler in the corpus, by what happens to the
// error. Syntax only (TypeScript's parser); the classifier is `classifyHandler` in swe-lib.cjs.
//
// Usage: node research/corpus/scripts/swe-inventory.cjs [--repos zod,hono]
// Writes results/swallowed-errors/inventory.json (counts) and out/swallowed-errors/handlers.jsonl
// (one row per handler, gitignored), which the linter join, the sample and the tables read.
"use strict";

const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./swe-lib.cjs");

const collectRows = (name) => {
  const root = l.rootOf(name);
  const rows = [];
  const files = {};
  const parseErrors = [];
  for (const { group, rel } of l.filesOf(name)) {
    const text = readFileSync(join(root, rel), "utf8");
    files[group] ??= { files: 0, filesWithHandler: 0, lines: 0 };
    files[group].files += 1;
    files[group].lines += l.countLines(text);
    if (!/\bcatch\b|\.then\(/u.test(text)) {
      continue;
    }
    const inv = l.inventoryFile(rel, text);
    if (inv.parseErrors > 0) {
      parseErrors.push(rel);
    }
    if (inv.handlers.length > 0) {
      files[group].filesWithHandler += 1;
    }
    for (const h of inv.handlers) {
      const schema = l.isSchemaCatch(h, text, name === "zod");
      rows.push({ file: rel, group, repo: name, schema, ...h });
    }
  }
  return { files, parseErrors, rows };
};

const summarise = (rows) => {
  const silent = rows.filter((r) => r.silent);
  const n = rows.length;
  const by = (xs, f) => l.countBy(xs, f);
  const q = (xs, f) => ({
    median: l.quantile(xs.map(f), 0.5),
    p90: l.quantile(xs.map(f), 0.9),
  });
  const categories = Object.fromEntries(
    l.CATEGORIES.map((c) => [c, rows.filter((r) => r.category === c).length])
  );
  const lost = rows.filter((r) => r.lostCauses > 0);
  return {
    total: n,
    categories,
    silent: silent.length,
    silentShare: l.pct(silent.length, n),
    errorUsed: rows.filter((r) => r.errorUsed).length,
    lostCauses: {
      handlers: lost.length,
      throws: l.sum(lost, (r) => r.lostCauses),
      noParameter: lost.filter((r) => r.binding === "none").length,
      messageOnly: lost.filter((r) =>
        r.throws.some((t) => t.carries === "derived")
      ).length,
      carriedCause: rows.filter((r) =>
        r.throws.some((t) => t.carries === "cause")
      ).length,
      carriedArg: rows.filter((r) => r.throws.some((t) => t.carries === "arg"))
        .length,
    },
    binding: by(rows, (r) => r.binding),
    // a parameter that's there and never used
    boundUnused: rows.filter((r) => r.binding !== "none" && !r.errorUsed)
      .length,
    silentBinding: by(silent, (r) => r.binding),
    silentComments: by(silent, (r) => r.commentKind),
    fallbackComments: by(
      silent.filter((r) => r.category === "silent-fallback"),
      (r) => r.commentKind
    ),
    silentCompletion: by(silent, (r) => r.completion),
    silentShape: by(
      silent.filter((r) => ["return", "assigns"].includes(r.completion)),
      (r) => r.returnShape
    ),
    silentLooksNormal: by(silent, (r) =>
      r.looksNormal === null ? "falls-through" : String(r.looksNormal)
    ),
    loggedCompletion: by(
      rows.filter((r) => r.category === "logged"),
      (r) => r.completion
    ),
    passedTo: by(
      rows.filter((r) => r.category === "passed"),
      (r) => l.passedTo(r)
    ),
    inspectedRethrow: rows.filter(
      (r) => r.category === "inspected" && r.throws.length > 0
    ).length,
    trySize: Object.fromEntries(
      [
        ["all", rows],
        ["silent", silent],
        ["notSilent", rows.filter((r) => !r.silent)],
      ].map(([k, xs]) => [
        k,
        {
          calls: q(xs, (r) => r.tryCalls),
          oneCallOrFewer: l.pct(
            xs.filter((r) => r.tryCalls <= 1).length,
            xs.length
          ),
          fiveCallsOrMore: l.pct(
            xs.filter((r) => r.tryCalls >= 5).length,
            xs.length
          ),
          ...(xs.some((r) => r.kind === "catch")
            ? {
                statements: q(
                  xs.filter((r) => r.kind === "catch"),
                  (r) => r.tryStatements
                ),
              }
            : {}),
        },
      ])
    ),
  };
};

const main = () => {
  const repos = l.selectedRepos();
  const all = [];
  const meta = {};
  for (const name of repos) {
    const { files, parseErrors, rows } = collectRows(name);
    all.push(...rows);
    meta[name] = {
      set: l.setOf(name),
      sha: l.shaOf(name),
      files,
      parseErrors,
    };
  }
  const schema = all.filter((r) => r.schema);
  const rows = all.filter((r) => !r.schema);
  l.writeJsonl(join(l.OUT_DIR, "handlers.jsonl"), rows);
  const kinds = {
    catch: (r) => r.kind === "catch",
    rejection: (r) => r.kind !== "catch",
    both: () => true,
  };
  const block = (xs) =>
    Object.fromEntries(
      Object.entries(kinds).map(([k, f]) => [k, summarise(xs.filter(f))])
    );
  const external = rows.filter((r) => l.EXTERNAL.includes(r.repo));
  const result = {
    generated: new Date().toLocaleDateString("en-CA"),
    tools: l.toolVersions(),
    ultraciteSha: l.gitHead(l.ULTRACITE),
    note: "Pooled figures cover the twelve external repos. `silent`: the error isn't used, nothing is thrown and nothing is reported. Zod's `.catch(value)` schema method isn't a promise handler and is left out.",
    repos: meta,
    schemaCatchLeftOut: l.countBy(schema, (r) => `${r.repo} ${r.group}`),
    pooled: Object.fromEntries(
      l.GROUPS.map((g) => [g, block(external.filter((r) => r.group === g))])
    ),
    sets: Object.fromEntries(
      ["core", "react"].map((s) => [
        s,
        block(
          external.filter((r) => r.group === "source" && l.setOf(r.repo) === s)
        ),
      ])
    ),
    byRepo: Object.fromEntries(
      repos.map((n) => [
        n,
        Object.fromEntries(
          l.GROUPS.map((g) => [
            g,
            block(rows.filter((r) => r.repo === n && r.group === g)),
          ])
        ),
      ])
    ),
  };
  l.writeJson(join(l.RESULTS_DIR, "inventory.json"), result);
  const s = result.pooled.source;
  console.log(
    JSON.stringify(
      {
        catch: { total: s.catch.total, ...s.catch.categories },
        rejection: { total: s.rejection.total, ...s.rejection.categories },
      },
      null,
      1
    )
  );
};
main();
