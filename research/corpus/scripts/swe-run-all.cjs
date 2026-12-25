// Runs the swallowed-errors topic's scripts in order. The hand inputs (classifications.json's
// labels, classifier-check.json's, history-labels.json, the calibration cases and the subjects) are
// read, never rewritten. The AIDev pull (scripts/aidev/swe_driver.sh) downloads from Hugging Face
// and isn't run here; with AIDEV_OUT set to its output directory, swe-aidev.cjs rewrites the
// aggregates from it.
//
// No script here loads eslint-plugin-sonarjs: swe-lib.cjs throws if anything tries to.
//
// Usage: SWE_TMP=<scratch> [AIDEV_OUT=<pull dir>] node research/corpus/scripts/swe-run-all.cjs
//          [--skip-history] [--skip-census] [--skip-fixes]
// About eight minutes: the fixes take four and the history scan just over one.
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

run("swe-inventory.cjs");
run("swe-classifier-check.cjs");
run("swe-linters.cjs");
if (!flag("skip-census")) {
  run(
    "rule-census.cjs",
    [
      "--topic",
      "swallowed-errors",
      "--presets",
      "core,react",
      "--focus",
      [
        "no-empty",
        "preserve-caught-error",
        "no-useless-catch",
        "unicorn/prefer-optional-catch-binding",
        "no-unused-vars",
        "no-empty-function",
        "unicorn/catch-error-name",
        "no-throw-literal",
        "no-unsafe-finally",
        "no-ex-assign",
        "unicorn/error-message",
        "typescript/no-floating-promises",
        "typescript/only-throw-error",
      ].join(","),
    ],
    { CORPUS_REPO_LISTS: "repos-accessibility.json" }
  );
  // the shared census leaves its Oxlint config in out/
  rmSync(
    join(__dirname, "../out/rule-census/swallowed-errors/oxlint.config.mjs"),
    { force: true }
  );
}
if (!flag("skip-fixes")) {
  run("swe-fixes.cjs");
}
run("swe-sample.cjs", ["--score"]);
if (!flag("skip-history")) {
  for (const repo of [
    "zod",
    "hono",
    "trpc",
    "vite",
    "astro",
    "excalidraw",
    "next.js",
    "vscode",
  ]) {
    run("swe-history.cjs", ["--scan", "--repo", repo]);
  }
  run("swe-history.cjs", ["--candidates"]);
}
run("swe-history.cjs");
run("swe-markers.cjs");
run("swe-agent-runs.cjs");
if (process.env.AIDEV_OUT) {
  run("swe-aidev.cjs");
}
run("swe-cause-demo.cjs");
run("swe-calibration.cjs");
run("swe-examples.cjs");
run("swe-tables.cjs");
