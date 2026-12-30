// Runs the parameter topic's scripts in order. The hand inputs (the codebooks, the labels-*.json files,
// history-protocol.json, history-labels.json, the statements in pr-markers.cjs, the calibration cases and
// edits, and the subjects) are read, never rewritten. pr-perf.cjs needs the machine to itself, so it
// only runs with --perf.
//
// Usage: PR_TMP=<scratch> node research/corpus/scripts/pr-run-all.cjs
//          [--skip-history] [--skip-census] [--skip-types] [--perf]
"use strict";

const { spawnSync } = require("node:child_process");
const { rmSync } = require("node:fs");
const { join } = require("node:path");

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const run = (script, extra = [], env = {}) => {
  const started = Date.now();
  console.log(`\n▶ ${script} ${extra.join(" ")}`);
  const r = spawnSync(
    process.execPath,
    ["--max-old-space-size=8192", join(__dirname, script), ...extra],
    {
      env: { GIT_NO_LAZY_FETCH: "1", ...process.env, ...env },
      stdio: ["ignore", "inherit", "inherit"],
    }
  );
  console.log(
    `  ${script}: exit ${r.status} in ${Math.round((Date.now() - started) / 1000)} s`
  );
  if (r.status !== 0) {
    process.exit(r.status ?? 1);
  }
};

run("pr-inventory.cjs");
run("pr-linters.cjs");
if (!flag("skip-census")) {
  run(
    "rule-census.cjs",
    [
      "--topic",
      "param-reassign",
      "--presets",
      "core,react",
      "--focus",
      "no-param-reassign,prefer-const,unicorn/no-array-sort,unicorn/no-array-reverse,unicorn/no-array-reduce,oxc/no-accumulating-spread,react/immutability,no-ex-assign,no-plusplus,typescript/no-dynamic-delete,no-shadow,no-var",
    ],
    { CORPUS_REPO_LISTS: "repos-accessibility.json" }
  );
  // the shared census leaves its Oxlint config in out/
  rmSync(
    join(__dirname, "../out/rule-census/param-reassign/oxlint.config.mjs"),
    { force: true }
  );
}
run("pr-calibration.cjs");
run("pr-silence.cjs");
run("pr-upstream.cjs");
if (!flag("skip-types")) {
  run("pr-types.cjs");
}
run("pr-sample.cjs");
run("pr-markers.cjs");
if (!flag("skip-history")) {
  run("pr-history.cjs", ["--scan"]);
  run("pr-history.cjs", ["--candidates"]);
  run("pr-history-named.cjs");
  run("pr-history-report.cjs");
}
run("pr-examples.cjs");
if (flag("perf")) {
  run("pr-perf.cjs");
}
run("pr-tables.cjs");
