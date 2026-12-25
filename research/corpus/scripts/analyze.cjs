// Scores every function in one repo's included files (score-files.cjs): Biome's cognitive
// complexity and ESLint's cyclomatic `complexity`. Output: out/<repo>.functions.json
//
// Usage: node analyze.cjs <repoName>            (repo from repos.json)
//        node analyze.cjs --files <outName> <root> <file...>   (ad-hoc, e.g. calibration)
"use strict";

const { execFileSync } = require("node:child_process");
const { mkdirSync, writeFileSync } = require("node:fs");
const { join, resolve } = require("node:path");
const { collect } = require("./collect-files.cjs");
const { scoreFiles } = require("./score-files.cjs");
const { versions } = require("./tools.cjs");

const OUT = resolve(__dirname, "../out");

const git = (root, ...args) => {
  try {
    return execFileSync("git", ["-C", root, ...args], {
      encoding: "utf8",
    }).trim();
  } catch {
    return null;
  }
};

async function run({ name, root, files, meta }) {
  const t0 = Date.now();
  const { cognitive, cyclomatic, functions } = await scoreFiles({
    files,
    name,
    root,
  });
  const seconds = (Date.now() - t0) / 1000;
  const reported = functions.filter((f) => f.cognitive !== null).length;
  const join_ = {
    functions: functions.length,
    cognitiveReports: cognitive.reports,
    unmatchedCognitiveReports: cognitive.unmatched,
    filesBiomeCouldNotParse: cognitive.unparsed,
    functionsInThoseFiles: functions.filter((f) =>
      cognitive.unparsed.includes(f.file)
    ).length,
    otherBiomeDiagnostics: cognitive.other,
    biomeSuppressionsNeutralised: cognitive.suppressions,
    unmatchedCyclomaticReports: cyclomatic.unmatched,
    functionsWithoutCyclomatic: functions.filter((f) => f.cyclomatic === null)
      .length,
    duplicateKeys: cyclomatic.duplicateKeys,
    classFieldInitializers: cyclomatic.classFieldInitializers,
    classFieldInitializerReports: cyclomatic.classFieldInitializerReports,
    staticBlocks: cyclomatic.staticBlocks,
    staticBlockReports: cyclomatic.staticBlockReports,
    otherMessages: cyclomatic.otherMessages,
    otherMessageKinds: cyclomatic.otherMessageKinds,
  };
  mkdirSync(OUT, { recursive: true });
  writeFileSync(
    join(OUT, `${name}.functions.json`),
    JSON.stringify({
      name,
      ...meta,
      root,
      tools: versions(),
      files: {
        linted: cyclomatic.filesLinted,
        parseFailures: cyclomatic.parseFailures,
      },
      linesOfCode: cyclomatic.linesOfCode,
      seconds,
      join: join_,
      functions,
    })
  );
  console.log(
    `${name}: ${cyclomatic.filesLinted} files (${cyclomatic.parseFailures.length} parse failures), ${functions.length} functions, ` +
      `${reported} with cognitive>1, unmatched cognitive=${cognitive.unmatched.length} cyclo=${cyclomatic.unmatched.length}, ` +
      `missing cyclo=${join_.functionsWithoutCyclomatic}, dup keys=${cyclomatic.duplicateKeys.length}, ` +
      `unparsed by Biome=${cognitive.unparsed.length} files/${join_.functionsInThoseFiles} functions, ${seconds.toFixed(1)}s`
  );
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === "--files") {
    const [, name, root, ...files] = args;
    await run({ files, meta: { adhoc: true }, name, root: resolve(root) });
    return;
  }
  const { repo, files, excluded, excludedFiles } = collect(args[0]);
  await run({
    files,
    meta: {
      github: repo.github,
      sha: git(repo.root, "rev-parse", "HEAD"),
      commitDate: git(repo.root, "log", "-1", "--format=%cI"),
      include: repo.include,
      repoSpecificExclude: repo.exclude,
      excludedCounts: excluded,
      excludedFiles,
      includedFiles: files.length,
    },
    name: repo.name,
    root: repo.root,
  });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
