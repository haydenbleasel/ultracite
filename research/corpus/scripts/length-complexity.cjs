// Length and cognitive complexity, function by function (source files only; tests apart): the rank
// correlations between lines, statements and cognitive complexity (Biome's score, as the
// cognitive-complexity topic measures it), the overlap between "over a length limit" and "over
// Ultracite's cognitive complexity threshold" (read from Biome's core preset), how many long
// functions are flat and how many complex functions are short, and the clearest examples of each,
// with permalinks at the pinned commits.
//
// Biome reports scores of 2 and up, so `biomeCognitive` is null for a function that scores 0 or 1.
// In the correlations those count as 1. In the subtree sums, which add the scores of the functions
// nested in one, they count as 0, so a sum is a lower bound.
//
// Usage: node research/corpus/scripts/length-complexity.cjs
// Needs out/length-limits/census. Writes results/length-limits/complexity.json.
"use strict";

const { join } = require("node:path");

const lib = require("./length-lib.cjs");

const CENSUS = join(lib.OUT_DIR, "census");

// Ultracite's threshold, from Biome's core preset.
const threshold = () => {
  const text = lib.readFileSync(
    join(lib.CLI, "config/biome/core/biome.jsonc"),
    "utf8"
  );
  const m =
    /"noExcessiveCognitiveComplexity":\s*\{[^}]*"maxAllowedComplexity":\s*(\d+)/s.exec(
      text
    );
  if (!m) {
    throw new Error("no cognitive complexity threshold in biome/core");
  }
  return Number(m[1]);
};

const pick = (f) => ({
  biomeCognitive: f.biomeCognitive,
  subtreeBiomeCognitive: f.subtreeBiomeCognitive,
  cyclomatic: f.cyclomatic,
  file: f.file,
  jsxLines: f.jsxLines,
  kind: f.kind,
  lines: f.lines,
  name: f.name,
  nestedLines: f.nestedLines,
  permalink: lib.permalink(f.repo, f.file, f.startLine, f.endLine),
  repo: f.repo,
  statements: f.statements,
  switchCasesMax: f.own.switchCasesMax,
  dataLines: f.dataLines,
});

// Biome scores every function on its own (a callback's score never counts for its parent), but
// the line limits count a nested function's lines in every function around it. `subtree` is a
// function's own score plus all its nested functions' scores.
const addSubtree = (fns) => {
  const byFile = new Map();
  for (const f of fns) {
    if (!byFile.has(f.file)) {
      byFile.set(f.file, []);
    }
    byFile.get(f.file).push(f);
  }
  for (const list of byFile.values()) {
    const byIndex = new Map(list.map((f) => [f.index, f]));
    for (const f of list) {
      f.subtreeBiomeCognitive = f.biomeCognitive ?? 0;
    }
    // children come after their parent in document order: add from the end
    for (const f of [...list].sort((a, b) => b.index - a.index)) {
      if (f.parentIndex !== null && byIndex.has(f.parentIndex)) {
        byIndex.get(f.parentIndex).subtreeBiomeCognitive +=
          f.subtreeBiomeCognitive;
      }
    }
  }
  return fns;
};

const analyse = (fns, limit) => {
  const notIife = fns.filter((f) => !f.iife);
  const long = notIife.filter((f) => f.lines > 50);
  const complex = fns.filter((f) => f.biomeCognitive > limit);
  const lines = fns.map((f) => f.lines);
  const statements = fns.map((f) => f.statements);
  const cognitive = fns.map((f) => f.biomeCognitive ?? 1);
  const scored = fns.filter((f) => f.biomeCognitive !== null);
  return {
    complex: {
      atMost25Lines: complex.filter((f) => f.lines <= 25).length,
      atMost50Lines: complex.filter((f) => f.lines <= 50).length,
      n: complex.length,
      overLines50: complex.filter((f) => !f.iife && f.lines > 50).length,
      overLines100: complex.filter((f) => !f.iife && f.lines > 100).length,
      overStatements10: complex.filter((f) => f.statements > 10).length,
    },
    long: {
      // including nested functions
      subtreeAtMostLimit: long.filter((f) => f.subtreeBiomeCognitive <= limit)
        .length,
      // under the limit on its own score, over it once its callbacks are counted
      hiddenInNested: long.filter(
        (f) =>
          (f.biomeCognitive ?? 0) <= limit && f.subtreeBiomeCognitive > limit
      ).length,
      // 0 or 1: Biome doesn't report them
      under2: long.filter((f) => f.biomeCognitive === null).length,
      atMost5: long.filter((f) => (f.biomeCognitive ?? 0) <= 5).length,
      atMostLimit: long.filter((f) => (f.biomeCognitive ?? 0) <= limit).length,
      n: long.length,
      overLimit: long.filter((f) => f.biomeCognitive > limit).length,
    },
    n: fns.length,
    spearman: {
      linesCognitive: lib.spearman(lines, cognitive),
      linesCognitiveScored: lib.spearman(
        scored.map((f) => f.lines),
        scored.map((f) => f.biomeCognitive)
      ),
      linesStatements: lib.spearman(lines, statements),
      statementsCognitive: lib.spearman(statements, cognitive),
    },
  };
};

const main = () => {
  const limit = threshold();
  const result = {
    generated: new Date().toISOString(),
    note: "Source functions only (tests in `tests`). `long` is max-lines-per-function's default (over 50 physical lines, IIFEs skipped); `complex` is over Ultracite's cognitive complexity threshold. Cognitive complexity is Biome's noExcessiveCognitiveComplexity, which reports scores of 2 and up: `under2` counts the functions it doesn't report, which score 0 or 1. Spearman's rho with average ranks and those functions at 1; `linesCognitiveScored` leaves them out. Subtree sums count them as 0.",
    pooled: {},
    repos: {},
    threshold: limit,
    tools: lib.toolVersions(),
  };
  const all = { core: [], external: [], react: [] };
  const tests = { core: [], external: [], react: [] };
  for (const name of lib.ALL) {
    const fns = addSubtree(
      lib.readJsonl(join(CENSUS, `${name}.functions.jsonl`))
    );
    const src = fns.filter((f) => !f.test);
    result.repos[name] = analyse(src, limit);
    const set = lib.setOf(name);
    if (set !== "dogfood") {
      all[set].push(...src);
      all.external.push(...src);
      tests[set].push(...fns.filter((f) => f.test));
      tests.external.push(...fns.filter((f) => f.test));
    }
  }
  for (const [k, v] of Object.entries(all)) {
    result.pooled[`${k}:source`] = analyse(v, limit);
  }
  for (const [k, v] of Object.entries(tests)) {
    result.pooled[`${k}:tests`] = analyse(v, limit);
  }
  // examples (source, both sets): long and flat; short and complex
  const src = all.external;
  // flat all the way down: neither the function nor any function nested in it scores 2
  const longFlat = src
    .filter((f) => !f.iife && f.lines > 50 && f.subtreeBiomeCognitive === 0)
    .sort((a, b) => b.lines - a.lines);
  // the longest flat functions by kind of shape, so the examples aren't all one kind
  const byShape = {};
  for (const f of longFlat) {
    const own = Math.max(1, f.lines - f.nestedLines);
    const shape = f.component
      ? "component"
      : f.dataLines / own >= 0.5
        ? "data"
        : f.own.switchCasesMax >= 8
          ? "switch"
          : f.nestedLines / f.lines >= 0.5
            ? "mostly nested"
            : "sequence";
    byShape[shape] ??= [];
    if (byShape[shape].length < 5) {
      byShape[shape].push(pick(f));
    }
  }
  const shortComplex = src
    .filter((f) => f.biomeCognitive > limit)
    .sort((a, b) => a.lines - b.lines || b.biomeCognitive - a.biomeCognitive)
    .slice(0, 12)
    .map(pick);
  result.examples = {
    longFlatByShape: byShape,
    longFlatCount: longFlat.length,
    shortComplex,
  };
  lib.writeJson(join(lib.RESULTS_DIR, "complexity.json"), result);
  const p = result.pooled["external:source"];
  console.log(JSON.stringify({ limit, ...p }, null, 1));
};

main();
