// Runs the type definitions topic's scripts in order: the inventory, what each linter reports, the
// shared rule census, the fixes and the type checker, the calibration, the projects' own settings
// and history, the agent runs, the hand classification (worksheets rewritten from the corpus; the
// labels in classifications.json are hand inputs, and the agreement is recomputed from them), the
// subjects, the type-check timing, and the tables. The AIDev pull (scripts/aidev/tvi_*.py) downloads
// from Hugging Face and isn't run here (see scripts/aidev/tvi_driver.sh); with AIDEV_OUT set to its
// output directory, tvi-aidev.cjs rewrites the aggregates from it.
//
// Usage: TVI_TMP=<scratch> [AIDEV_OUT=<pull dir>] node research/corpus/scripts/tvi-run-all.cjs
//          [--skip-history] [--skip-census] [--skip-perf]
// The timing (tvi-perf.cjs) wants a quiet machine: run it last, with nothing else running.
"use strict";

const { spawnSync } = require("node:child_process");
const { existsSync, rmSync } = require("node:fs");
const { join } = require("node:path");

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const here = __dirname;

const run = (script, extra = [], env = {}) => {
  const started = Date.now();
  console.log(`\n▶ ${script} ${extra.join(" ")}`);
  const r = spawnSync(
    process.execPath,
    ["--max-old-space-size=12288", join(here, script), ...extra],
    {
      env: { GIT_NO_LAZY_FETCH: "1", ...process.env, ...env },
      stdio: "inherit",
    }
  );
  console.log(
    `  ${script}: exit ${r.status} in ${Math.round((Date.now() - started) / 1000)} s`
  );
  if (r.status !== 0) {
    process.exit(r.status ?? 1);
  }
};

run("tvi-inventory.cjs");
run("tvi-linters.cjs");
if (!flag("skip-census")) {
  run(
    "rule-census.cjs",
    [
      "--topic",
      "type-vs-interface",
      "--presets",
      "core,react,js-plugins",
      "--focus",
      [
        "typescript/consistent-type-definitions",
        "typescript/method-signature-style",
        "typescript/consistent-indexed-object-style",
        "typescript/prefer-function-type",
        "typescript/no-empty-interface",
        "typescript/no-unsafe-declaration-merging",
        "no-redeclare",
      ].join(","),
    ],
    { CORPUS_REPO_LISTS: "repos-accessibility.json" }
  );
  // the shared census writes its Oxlint config into out/; don't leave it there
  const cfg = join(
    here,
    "..",
    "out",
    "rule-census",
    "type-vs-interface",
    "oxlint.config.mjs"
  );
  if (existsSync(cfg)) {
    rmSync(cfg);
  }
}
run("tvi-fixes.cjs");
run("tvi-calibration.cjs");
run("tvi-markers.cjs");
if (!flag("skip-history")) {
  run("tvi-history.cjs");
}
run("tvi-agent-runs.cjs");
// the AIDev aggregates need the pull's output directory (scripts/aidev/tvi_driver.sh)
if (process.env.AIDEV_OUT) {
  run("tvi-aidev.cjs");
}
run("tvi-sample.cjs");
run("classification-agreement.cjs", [
  "--compute",
  "--topic",
  "type-vs-interface",
  "--per-kind",
  "20",
]);
run("tvi-examples.cjs", ["--build"]);
if (!flag("skip-perf")) {
  run("tvi-perf.cjs");
}
run("tvi-tables.cjs");
