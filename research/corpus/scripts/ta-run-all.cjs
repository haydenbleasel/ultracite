// Runs the test-assertions topic's scripts in order. The hand inputs (the codebooks, the labels-*.json
// files, history-protocol.json, history-labels.json, history-second-rater.json, the calibration cases
// and the subjects) are read, never rewritten. The AIDev pull (scripts/aidev/ta_driver.sh) downloads
// from Hugging Face and isn't run here; with AIDEV_OUT set to its output directory, ta-aidev.cjs
// rewrites the aggregates from it.
//
// The mutation study is left out unless --mutation is passed: it copies the repository into TA_TMP and
// takes most of an hour on six processes.
//
// Usage: TA_TMP=<scratch> [AIDEV_OUT=<pull dir>] node research/corpus/scripts/ta-run-all.cjs
//          [--mutation] [--skip-history] [--skip-census]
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

run("ta-inventory.cjs");
run("ta-linters.cjs");
if (!flag("skip-census")) {
  // The shared census lints source files, so the test rules are silent in it; ta-linters.cjs is the
  // census for tests.
  run(
    "rule-census.cjs",
    [
      "--topic",
      "test-assertions",
      "--presets",
      "core,react,vitest,jest",
      "--modes",
      "reported",
    ],
    { CORPUS_REPO_LISTS: "repos-accessibility.json" }
  );
  rmSync(
    join(__dirname, "../out/rule-census/test-assertions/oxlint.config.mjs"),
    { force: true }
  );
}
run("ta-types.cjs");
run("ta-fixes.cjs");
run("ta-sample.cjs", ["--draw"]);
run("ta-sample.cjs");
run("ta-past.cjs", ["--find"]);
run("ta-past.cjs");
if (flag("mutation")) {
  run("ta-mutate.cjs", ["--setup"]);
  for (const awaits of [[], ["--awaits"]]) {
    run("ta-mutate.cjs", ["--plan", ...awaits]);
  }
  run("ta-mutate.cjs", ["--suites"]);
  for (const awaits of [[], ["--awaits"]]) {
    run("ta-mutate.cjs", ["--run", ...awaits]);
  }
  run("ta-mutate.cjs", ["--report"]);
  run("ta-mutate.cjs", ["--preset-fixes"]);
}
if (!flag("skip-history")) {
  run("ta-history.cjs", ["--scan"]);
  run("ta-history.cjs", ["--candidates"]);
  run("ta-history.cjs");
  run("ta-history-skips.cjs");
  run("ta-history-blind.cjs", ["--compute"]);
}
run("ta-policy.cjs");
if (process.env.AIDEV_OUT) {
  run("ta-aidev.cjs");
}
run("ta-calibration.cjs");
run("ta-runner-check.cjs");
run("ta-upstream.cjs");
run("ta-examples.cjs");
run("ta-tables.cjs");
