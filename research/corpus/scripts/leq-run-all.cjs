// Runs the loose-equality topic's scripts in order. The hand inputs (codebook.json, the labels-*.json
// files, history-protocol.json, history-labels.json, history-second-rater.json, the calibration
// cases and the subjects) are read, never rewritten. The AIDev pull (scripts/aidev/leq_driver.sh)
// downloads from Hugging Face and isn't run here; with AIDEV_OUT set to its output directory,
// leq-aidev.cjs rewrites the aggregates from it.
//
// Usage: LEQ_TMP=<scratch> [AIDEV_OUT=<pull dir>] node research/corpus/scripts/leq-run-all.cjs
//          [--skip-history] [--skip-census] [--skip-types]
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

run("leq-inventory.cjs");
run("leq-linters.cjs");
if (!flag("skip-census")) {
  run(
    "rule-census.cjs",
    [
      "--topic",
      "loose-equality",
      "--presets",
      "core,react",
      "--focus",
      "eqeqeq,no-eq-null,unicorn/no-negated-condition,unicorn/no-typeof-undefined,no-void,valid-typeof",
    ],
    { CORPUS_REPO_LISTS: "repos-accessibility.json" }
  );
  // the shared census leaves its Oxlint config in out/
  rmSync(
    join(__dirname, "../out/rule-census/loose-equality/oxlint.config.mjs"),
    { force: true }
  );
}
if (!flag("skip-types")) {
  run("leq-types.cjs");
  run("leq-typed-rules.cjs");
}
run("leq-fixes.cjs");
run("leq-read.cjs", ["--draw"]);
run("leq-read.cjs");
if (!flag("skip-history")) {
  run("leq-history.cjs", ["--scan"]);
  run("leq-history.cjs", ["--candidates"]);
}
run("leq-history.cjs");
run("leq-markers.cjs");
run("leq-agent-runs.cjs");
if (process.env.AIDEV_OUT) {
  run("leq-aidev.cjs");
}
run("leq-calibration.cjs");
run("leq-runtime.cjs");
run("leq-tsc-demo.cjs");
run("leq-upstream.cjs");
run("leq-examples.cjs");
run("leq-tables.cjs");
