// Aggregates out/<repo>.functions.json into results/<topic>/results.json.
//
// Biome's lowest limit is 1, so a function it doesn't report scored 0 or 1. Those have
// `cognitive: null` in out/ and count as 1 here, except in attributionSensitivity's lower bound.
// Usage: node aggregate.cjs
"use strict";

const {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} = require("node:fs");
const { join, resolve } = require("node:path");
const config = require("./repos.json");
const { RESULTS_DIR, versions } = require("./tools.cjs");

const HERE = resolve(__dirname, "..");
const OUT = join(HERE, "out");
const EXTERNAL = config.repos
  .map((r) => r.name)
  .filter((n) => n !== "ultracite");

const BUCKETS = [
  ["0-1", 0, 1],
  ["2-5", 2, 5],
  ["6-10", 6, 10],
  ["11-15", 11, 15],
  ["16-20", 16, 20],
  ["21-30", 21, 30],
  ["31-50", 31, 50],
  ["51+", 51, Number.POSITIVE_INFINITY],
];
const THRESHOLDS = [10, 15, 20, 25, 30];
// Biome stops counting here.
const BIOME_CEILING = 255;
const ACCESSOR = /^(?:object-)?(?:get|set)$/;

const pct = (n, d) => (d ? Math.round((n / d) * 10000) / 100 : 0); // percentage, 2 dp
const round = (x, dp = 3) => Math.round(x * 10 ** dp) / 10 ** dp;

function quantile(sorted, q) {
  if (!sorted.length) return null;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

function describe(values) {
  const s = [...values].sort((a, b) => a - b);
  const sum = s.reduce((a, b) => a + b, 0);
  return {
    n: s.length,
    mean: round(sum / Math.max(1, s.length), 2),
    median: round(quantile(s, 0.5), 1),
    p75: round(quantile(s, 0.75), 1),
    p90: round(quantile(s, 0.9), 1),
    p95: round(quantile(s, 0.95), 1),
    p99: round(quantile(s, 0.99), 1),
    max: s.at(-1) ?? null,
  };
}

function ranks(values) {
  const idx = values.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const r = new Array(values.length);
  for (let i = 0; i < idx.length;) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) r[idx[k][1]] = avg;
    i = j + 1;
  }
  return r;
}

function pearson(x, y) {
  const n = x.length;
  const mx = x.reduce((a, b) => a + b, 0) / n;
  const my = y.reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  return sxy / Math.sqrt(sxx * syy);
}

const spearman = (x, y) => pearson(ranks(x), ranks(y));

function buckets(fns) {
  const out = {};
  for (const [label, lo, hi] of BUCKETS) {
    const count = fns.filter(
      (f) => f.cognitive >= lo && f.cognitive <= hi
    ).length;
    out[label] = { count, pct: pct(count, fns.length) };
  }
  return out;
}

function thresholdStats(fns, key) {
  const out = {};
  for (const t of THRESHOLDS) {
    const over = fns.filter((f) => f[key] > t);
    out[`over${t}`] = {
      count: over.length,
      pct: pct(over.length, fns.length),
      files: new Set(over.map((f) => `${f.repo}/${f.file}`)).size,
    };
  }
  return out;
}

function limitComparison(fns) {
  const over15 = fns.filter((f) => f.cognitive > 15).length;
  const over20 = fns.filter((f) => f.cognitive > 20).length;
  const over25 = fns.filter((f) => f.cognitive > 25).length;
  return {
    over15,
    over20,
    over25,
    extraFlaggedAt15vs20: over15 - over20, // functions scoring 16-20
    extraFlaggedAt20vs25: over20 - over25, // functions scoring 21-25
    ratio15to20: over20 ? round(over15 / over20, 3) : null,
    pctMoreAt15than20: over20
      ? round(((over15 - over20) / over20) * 100, 1)
      : null,
    filesWithOver15: new Set(
      fns.filter((f) => f.cognitive > 15).map((f) => `${f.repo}/${f.file}`)
    ).size,
    filesWithOver20: new Set(
      fns.filter((f) => f.cognitive > 20).map((f) => `${f.repo}/${f.file}`)
    ).size,
  };
}

function crossTab(fns, t) {
  const both = fns.filter((f) => f.cognitive > t && f.cyclomatic > t).length;
  const cogOnly = fns.filter(
    (f) => f.cognitive > t && f.cyclomatic <= t
  ).length;
  const cycOnly = fns.filter(
    (f) => f.cognitive <= t && f.cyclomatic > t
  ).length;
  return {
    threshold: t,
    both,
    cognitiveOnly: cogOnly,
    cyclomaticOnly: cycOnly,
    neither: fns.length - both - cogOnly - cycOnly,
  };
}

const meta = {};
const permalink = (f) => {
  const m = meta[f.repo];
  return `https://github.com/${m.github}/blob/${m.sha}/${f.file}#L${f.startLine}-L${f.endLine}`;
};
const brief = (f) => ({
  repo: f.repo,
  file: f.file,
  name: f.name,
  kind: f.kind,
  depth: f.depth,
  startLine: f.startLine,
  endLine: f.endLine,
  lines: f.lines,
  cognitive: f.reported ? f.cognitive : "<=1",
  cyclomatic: f.cyclomatic,
  permalink: permalink(f),
});

function correlation(fns) {
  const cog = fns.map((f) => f.cognitive);
  const cyc = fns.map((f) => f.cyclomatic);
  const reported = fns.filter((f) => f.reported);
  const top = fns.filter((f) => f.depth === 0);
  return {
    spearmanAll: round(spearman(cog, cyc)),
    pearsonAll: round(pearson(cog, cyc)),
    spearmanCognitiveReported: round(
      spearman(
        reported.map((f) => f.cognitive),
        reported.map((f) => f.cyclomatic)
      )
    ),
    spearmanTopLevelOnly: round(
      spearman(
        top.map((f) => f.cognitive),
        top.map((f) => f.cyclomatic)
      )
    ),
    n: fns.length,
    nCognitiveReported: reported.length,
    nTopLevel: top.length,
  };
}

// Attribution sensitivity: Biome scores each function on its own, so none of a callback's score
// counts toward the function around it. The white paper adds a nested function's increments to its
// enclosing function instead. `subtree` = own score + every descendant's own score, with a function
// Biome doesn't report counted as 0, so it's a LOWER BOUND, computed for top-level functions.
function attributionSensitivity(fns) {
  const byFile = new Map();
  for (const f of fns) {
    const k = `${f.repo}/${f.file}`;
    if (!byFile.has(k)) byFile.set(k, []);
    byFile.get(k)[f.index] = f;
  }
  const subtree = new Map();
  for (const list of byFile.values()) {
    // children appear after parents in pre-order, so walk backwards accumulating into parents
    const sums = list.map((f) => (f.reported ? f.cognitive : 0));
    for (let i = list.length - 1; i >= 0; i--) {
      const f = list[i];
      if (f.parentIndex !== null) sums[f.parentIndex] += sums[i];
    }
    for (const f of list) subtree.set(f, sums[f.index]);
  }
  const top = fns.filter((f) => f.depth === 0);
  const ownOver20 = top.filter((f) => f.cognitive > 20).length;
  const subtreeOver20 = top.filter((f) => subtree.get(f) > 20).length;
  return {
    topLevelFunctions: top.length,
    topLevelOwnOver20: ownOver20,
    topLevelSubtreeLowerBoundOver20: subtreeOver20,
    allFunctionsOwnOver20: fns.filter((f) => f.cognitive > 20).length,
  };
}

function summarise(fns) {
  return {
    attributionSensitivity: attributionSensitivity(fns),
    functions: fns.length,
    topLevelFunctions: fns.filter((f) => f.depth === 0).length,
    nestedFunctions: fns.filter((f) => f.depth > 0).length,
    cognitive: describe(fns.map((f) => f.cognitive)),
    cyclomatic: describe(fns.map((f) => f.cyclomatic)),
    buckets: buckets(fns),
    cognitiveThresholds: thresholdStats(fns, "cognitive"),
    cyclomaticThresholds: thresholdStats(fns, "cyclomatic"),
    limits: limitComparison(fns),
    correlation: correlation(fns),
    crossTab20: crossTab(fns, 20),
    crossTab15: crossTab(fns, 15),
    over20NestedShare: pct(
      fns.filter((f) => f.cognitive > 20 && f.depth > 0).length,
      fns.filter((f) => f.cognitive > 20).length
    ),
    atBiomeCeiling: fns.filter((f) => f.cognitive >= BIOME_CEILING).length,
    accessors: {
      functions: fns.filter((f) => ACCESSOR.test(f.kind)).length,
      reported: fns.filter((f) => ACCESSOR.test(f.kind) && f.reported).length,
    },
  };
}

// ---------------------------------------------------------------------------------------------
const perRepo = {};
const all = [];
for (const { name } of config.repos) {
  const d = JSON.parse(
    readFileSync(join(OUT, `${name}.functions.json`), "utf8")
  );
  meta[name] = { github: d.github, sha: d.sha };
  const fns = d.functions.map((f) => ({
    ...f,
    cognitive: f.cognitive ?? 1,
    repo: name,
    reported: f.cognitive !== null,
  }));
  all.push(...fns);
  perRepo[name] = {
    github: d.github,
    sha: d.sha,
    commitDate: d.commitDate,
    includedDirs: d.include,
    repoSpecificExclusions: d.repoSpecificExclude,
    excludedFileCounts: d.excludedCounts,
    excludedFilesDetail: d.excludedFiles,
    filesLinted: d.files.linted,
    parseFailures: d.files.parseFailures,
    physicalLines: d.linesOfCode,
    lintSeconds: d.seconds,
    join: {
      cognitiveReports: d.join.cognitiveReports,
      unmatchedCognitiveReports: d.join.unmatchedCognitiveReports.length,
      filesBiomeCouldNotParse: d.join.filesBiomeCouldNotParse,
      functionsInThoseFiles: d.join.functionsInThoseFiles,
      biomeSuppressionsNeutralised: d.join.biomeSuppressionsNeutralised,
      unmatchedCyclomaticReports: d.join.unmatchedCyclomaticReports.length,
      functionsWithoutCyclomatic: d.join.functionsWithoutCyclomatic,
      duplicateKeys: d.join.duplicateKeys.length,
      classFieldInitializers: d.join.classFieldInitializers,
      classFieldInitializerComplexityReports:
        d.join.classFieldInitializerReports,
      staticBlockComplexityReports: d.join.staticBlockReports,
    },
    ...summarise(fns),
    over20Per10kLines: round(
      (fns.filter((f) => f.cognitive > 20).length / d.linesOfCode) * 10000,
      2
    ),
  };
}

const external = all.filter((f) => EXTERNAL.includes(f.repo));
const medianAcrossRepos = (key) => {
  const vals = EXTERNAL.map((n) => key(perRepo[n])).sort((a, b) => a - b);
  return { median: quantile(vals, 0.5), min: vals[0], max: vals.at(-1) };
};

// Zod sensitivity: its 50+ near-identical locale files.
const zodNoLocales = all.filter(
  (f) => f.repo === "zod" && !f.file.includes("/locales/")
);

// Examples: candidate lists (final picks are documented in REPORT.md and in `examples` below).
const sortBy = (arr, fn) => [...arr].sort((a, b) => fn(b) - fn(a));
const candidates = {
  highCyclomaticLowCognitive: sortBy(
    external.filter((f) => f.cyclomatic > 20 && f.cognitive <= 5),
    (f) => f.cyclomatic - f.cognitive
  )
    .slice(0, 25)
    .map(brief),
  highCognitiveLowCyclomatic: sortBy(
    external.filter((f) => f.cognitive > 20 && f.cyclomatic <= 12),
    (f) => f.cognitive - f.cyclomatic
  )
    .slice(0, 25)
    .map(brief),
  cognitive21to30Small: [
    ...external.filter(
      (f) =>
        f.cognitive >= 21 && f.cognitive <= 30 && f.depth === 0 && f.lines <= 60
    ),
  ]
    .sort((a, b) => a.lines - b.lines)
    .map(brief),
};
const topCognitive = sortBy(all, (f) => f.cognitive)
  .slice(0, 25)
  .map(brief);
const extremeDisagreements = {
  cyclomaticMinusCognitive: sortBy(all, (f) => f.cyclomatic - f.cognitive)
    .slice(0, 15)
    .map(brief),
  cognitiveMinusCyclomatic: sortBy(all, (f) => f.cognitive - f.cyclomatic)
    .slice(0, 15)
    .map(brief),
  // Ratio-based, requiring the larger metric to exceed 20 so tiny functions don't dominate.
  cyclomaticOver20CognitiveRatio: sortBy(
    all.filter((f) => f.cyclomatic > 20),
    (f) => f.cyclomatic / Math.max(1, f.cognitive)
  )
    .slice(0, 15)
    .map(brief),
  cognitiveOver20CyclomaticRatio: sortBy(
    all.filter((f) => f.cognitive > 20),
    (f) => f.cognitive / Math.max(1, f.cyclomatic)
  )
    .slice(0, 15)
    .map(brief),
};

const examplesPath = join(HERE, "examples", "examples.json");
const calibrationPath = join(OUT, "calibration.functions.json");
const calibration = existsSync(calibrationPath)
  ? JSON.parse(readFileSync(calibrationPath, "utf8")).functions.map((f) => ({
      file: `calibration/${f.file}`,
      line: f.startLine,
      name: f.name,
      depth: f.depth,
      cognitive: f.cognitive ?? "<=1",
      cyclomatic: f.cyclomatic,
    }))
  : null;
const results = {
  generatedAt: new Date().toISOString(),
  tools: versions(),
  rules: {
    cognitive:
      "Biome `complexity/noExcessiveCognitiveComplexity` with maxAllowedComplexity 1 (the lowest it allows)",
    cyclomatic: "ESLint core `complexity` with { max: 0, variant: 'classic' }",
    unit: "ESLint `:function` = FunctionDeclaration | FunctionExpression | ArrowFunctionExpression (incl. methods, accessors, constructors, class-field arrows)",
  },
  buckets: BUCKETS.map(([label]) => label),
  repos: perRepo,
  aggregate: {
    external8: { repos: EXTERNAL, ...summarise(external) },
    all9: { repos: config.repos.map((r) => r.name), ...summarise(all) },
    medianAcrossExternalRepos: {
      pctOver15: medianAcrossRepos((r) => r.cognitiveThresholds.over15.pct),
      pctOver20: medianAcrossRepos((r) => r.cognitiveThresholds.over20.pct),
      pctOver25: medianAcrossRepos((r) => r.cognitiveThresholds.over25.pct),
      ratio15to20: medianAcrossRepos((r) => r.limits.ratio15to20),
      spearmanAll: medianAcrossRepos((r) => r.correlation.spearmanAll),
      pctCyclomaticOver20: medianAcrossRepos(
        (r) => r.cyclomaticThresholds.over20.pct
      ),
    },
    zodWithoutLocales: summarise(zodNoLocales),
  },
  topCognitive,
  extremeDisagreements,
  exampleCandidates: candidates,
  examples: existsSync(examplesPath)
    ? JSON.parse(readFileSync(examplesPath, "utf8"))
    : null,
  oxlintCyclomaticParity: {
    note: "Side check: oxlint `complexity` (max 0) vs ESLint core `complexity` (classic), joined on function start/end line. Residual mismatches are mostly join ambiguity (oxlint also reports class-field initializers spanning the same lines as a class-field arrow).",
    perRepo: Object.fromEntries(
      config.repos
        .map((r) => r.name)
        .filter((n) => existsSync(join(OUT, `${n}.oxlint-parity.json`)))
        .map((n) => {
          const { sampleDiffs, ...s } = JSON.parse(
            readFileSync(join(OUT, `${n}.oxlint-parity.json`), "utf8")
          );
          return [n, s];
        })
    ),
  },
  calibration: {
    note: "Hand-written cases (calibration/*.ts[x]) used to pin down what Biome counts. It reveals only scores >= 2 (maxAllowedComplexity minimum is 1).",
    cases: calibration,
  },
};
mkdirSync(RESULTS_DIR, { recursive: true });
writeFileSync(
  join(RESULTS_DIR, "results.json"),
  `${JSON.stringify(results, null, 2)}\n`
);
const e = results.aggregate.external8;
console.log(
  `external8: ${e.functions} functions; >15 ${e.limits.over15} (${e.cognitiveThresholds.over15.pct}%), >20 ${e.limits.over20} (${e.cognitiveThresholds.over20.pct}%), >25 ${e.limits.over25} (${e.cognitiveThresholds.over25.pct}%); ratio15/20 ${e.limits.ratio15to20}; spearman ${e.correlation.spearmanAll}`
);
