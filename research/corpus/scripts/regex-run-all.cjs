// Runs the regex topic's scripts in order: the rules, the inventory, what `u` and `v` do, the linters,
// the fix paths, ReDoS and hoisting, the calibration, the policy and history, the agent runs, the
// subjects, the shared rule census, and the tables. The hand classification's worksheet is
// rewritten from the frozen sample (results/regex/sample.json); its labels are hand inputs.
//
// Usage: REGEX_TMP=<scratch> node research/corpus/scripts/regex-run-all.cjs
//          [--skip-fixes] [--skip-history] [--skip-census] [--skip-bench]
// About 90 minutes, most of it ESLint's fix pass and the history.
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
      env: { ...process.env, ...env },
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

const FOCUS = [
  "require-unicode-regexp",
  "prefer-named-capture-group",
  "no-useless-escape",
  "no-misleading-character-class",
  "no-control-regex",
  "no-invalid-regexp",
  "no-empty-character-class",
  "no-regex-spaces",
  "no-useless-backreference",
  "no-div-regex",
  "prefer-regex-literals",
  "unicorn/prefer-regexp-test",
  "unicorn/prefer-string-replace-all",
  "unicorn/prefer-string-starts-ends-with",
  "sonarjs/slow-regex",
  "sonarjs/super-linear-regex",
  "sonarjs/regex-complexity",
  "sonarjs/concise-regex",
  "sonarjs/unicode-aware-regex",
  "sonarjs/stateful-regex",
  "sonarjs/single-char-in-character-classes",
  "sonarjs/single-character-alternation",
  "sonarjs/duplicates-in-character-class",
  "sonarjs/anchor-precedence",
  "sonarjs/empty-string-repetition",
  "sonarjs/no-empty-after-reluctant",
  "react-doctor/js-hoist-regexp",
  "react-doctor/no-unescaped-dynamic-string-in-regexp",
].join(",");

run("regex-rules.cjs");
run("regex-census.cjs");
run("regex-flags.cjs");
run("regex-linters.cjs");
if (!flag("skip-fixes")) {
  // eslint-plugin-promise's no-multiple-resolved doesn't finish on one Next.js file; it has no fix
  run("regex-fixes.cjs", ["--eslint-off", "promise/no-multiple-resolved"]);
}
run("regex-redos.cjs", flag("skip-bench") ? ["--skip-bench"] : []);
run("regex-calibration.cjs");
run("regex-markers.cjs");
if (!flag("skip-history")) {
  run("regex-history.cjs", ["--churn", "--adoption", "--keywords", "--bugs"]);
}
run("regex-agent-runs.cjs");
run("regex-sample.cjs", ["--worksheet"]);
run("regex-sample.cjs", ["--compute"]);
run("regex-examples.cjs");
if (!flag("skip-census")) {
  run(
    "rule-census.cjs",
    [
      "--topic",
      "regex",
      "--presets",
      "core,react,js-plugins",
      "--focus",
      FOCUS,
    ],
    {
      CORPUS_REPO_LISTS: "repos-accessibility.json",
    }
  );
  // the shared census writes its Oxlint config into out/; don't leave it there
  const cfg = join(
    here,
    "..",
    "out",
    "rule-census",
    "regex",
    "oxlint.config.mjs"
  );
  if (existsSync(cfg)) {
    rmSync(cfg);
  }
}
run("regex-tables.cjs");
