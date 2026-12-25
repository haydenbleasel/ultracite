// The first post's topic. Its measurement, aggregation, tables, subject preparation and
// behavior self-test predate topic modules and still live in the shared scripts (measure.cjs,
// aggregate.cjs, report-tables.cjs, prepare-subjects.cjs, test-behavior-harness.cjs and
// behavior.ts), which run them when a topic module doesn't provide those hooks. This module
// only supplies what run-one.mjs needs. See scripts/topics.cjs for the interface.
"use strict";

const { existsSync } = require("node:fs");
const { join } = require("node:path");
const lib = require("../lib.cjs");

const CORPUS = join(lib.REPO_ROOT, "research/corpus");

module.exports = {
  subjectsDir: join(lib.HERE, "subjects"),
  // Biome's noExcessiveCognitiveComplexity at 15, nothing else, in the shape Ultracite's Biome
  // adapter gives it (with the rule's help text and URL).
  lint: lib.lintCognitive,
  toDiagnostics: ({ diagnostics }) => diagnostics,
  expectedDiagnostics: () => 1,
  runFiles: () => [],
  // Files that name the subjects' fixes or scores, locked while an agent runs.
  lockPaths: [
    join(CORPUS, "calibration"),
    join(CORPUS, "examples"),
    join(CORPUS, "results/cognitive-complexity"),
    join(lib.REPO_ROOT, "research/README.md"),
    join(lib.REPO_ROOT, "research/bibliography"),
    join(lib.REPO_ROOT, "apps/docs/blog"),
    join(lib.HERE, "lint-configs"),
  ].filter((p) => existsSync(p)),
};
