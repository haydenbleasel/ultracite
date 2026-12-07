// Runs the file naming topic's scripts in order: the inventory, what each linter reports, the
// references and what renaming would take, Ultracite's settings, the calibration, the projects'
// own settings and history, the agent runs, the hand classification (worksheet rewritten from the
// frozen sample; the labels are hand inputs), the subjects, the shared rule census, and the
// tables. The AIDev pull (scripts/aidev/filenames_*.py) downloads from Hugging Face and isn't run
// here (see scripts/aidev/filenames_driver.sh); with AIDEV_OUT set to its output directory,
// filenames-aidev.cjs rewrites the aggregates from it.
//
// Usage: FILENAMES_TMP=<scratch> [AIDEV_OUT=<pull dir>] node research/corpus/scripts/filenames-run-all.cjs
//          [--skip-history] [--skip-census]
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

run("filenames-inventory.cjs");
run("filenames-linters.cjs");
run("filenames-refs.cjs");
run("filenames-renames.cjs");
run("filenames-rules.cjs");
run("filenames-calibration.cjs");
run("filenames-markers.cjs");
if (!flag("skip-history")) {
  run("filenames-history.cjs");
}
run("filenames-agent-runs.cjs");
// the AIDev aggregates need the pull's output directory (scripts/aidev/filenames_driver.sh)
if (process.env.AIDEV_OUT) {
  run("filenames-aidev.cjs");
}
run("filenames-sample.cjs", ["--worksheet"]);
run("filenames-sample.cjs", ["--compute"]);
run("filenames-examples.cjs");
if (!flag("skip-census")) {
  run(
    "rule-census.cjs",
    [
      "--topic",
      "filenames",
      "--presets",
      "core,react,js-plugins",
      "--focus",
      "unicorn/filename-case,github/filenames-match-regex",
    ],
    { CORPUS_REPO_LISTS: "repos-accessibility.json" }
  );
  // the shared census writes its Oxlint config into out/; don't leave it there
  const cfg = join(
    here,
    "..",
    "out",
    "rule-census",
    "filenames",
    "oxlint.config.mjs"
  );
  if (existsSync(cfg)) {
    rmSync(cfg);
  }
}
run("filenames-tables.cjs");
