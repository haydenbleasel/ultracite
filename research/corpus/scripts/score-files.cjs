// Scores every function in a set of files and joins the scores per function:
//   - core `complexity` at max 0, variant "classic" (every function reports; the lowest score is 1)
//   - Biome's noExcessiveCognitiveComplexity at maxAllowedComplexity 1, the lowest it allows, so a
//     function it doesn't report scored 0 or 1. Those have `cognitive: null`.
//   - census/functions (local rule: records every function node; never reports)
//
// Safety: no config, plugin or code is loaded from the analysed files' repo. overrideConfigFile:
// true disables ESLint's config lookup, and Biome lints a copy without config files (run-biome.cjs).
"use strict";

const { readFileSync } = require("node:fs");
const { join, relative, resolve } = require("node:path");
const { load } = require("./tools.cjs");
const { plugin: census, collector } = require("./census-plugin.cjs");
const { runBiome } = require("./run-biome.cjs");

const { ESLint, tsParser } = load();
const HERE = resolve(__dirname, "..");

const CYCLO_RE = /^(.*) has a complexity of (\d+)\. Maximum allowed is 0\.$/;
const COGNITIVE_RULE = "lint/complexity/noExcessiveCognitiveComplexity";
const COGNITIVE_RE = /complexity of (\d+)/;

const keyOfMsg = (m) => `${m.line}:${m.column}:${m.endLine}:${m.endColumn}`;
const cmp = (a, b) => a.line - b.line || a.column - b.column;
const posix = (path) => path.split("\\").join("/");

/** ESLint: the census of functions, each with its cyclomatic score. */
async function scoreCyclomatic(root, files) {
  const eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    ignore: false,
    errorOnUnmatchedPattern: true,
    overrideConfig: [
      {
        files: ["**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}"],
        languageOptions: {
          parser: tsParser,
          ecmaVersion: "latest",
          sourceType: "module",
          parserOptions: { ecmaFeatures: { jsx: true } },
        },
        linterOptions: {
          // Ignore in-file `eslint-disable` comments so suppressed functions are still measured,
          // and don't report unused ones.
          noInlineConfig: true,
          reportUnusedDisableDirectives: "off",
        },
        plugins: { census },
        rules: {
          complexity: ["error", { max: 0, variant: "classic" }],
          "census/functions": "error",
        },
      },
    ],
  });
  const results = await eslint.lintFiles(files.map((f) => join(root, f)));

  const out = {
    classFieldInitializerReports: 0,
    classFieldInitializers: 0,
    duplicateKeys: [],
    functions: [],
    linesOfCode: 0,
    otherMessageKinds: {},
    otherMessages: 0,
    parseFailures: [],
    staticBlockReports: 0,
    staticBlocks: 0,
    unmatched: [],
  };
  for (const res of results) {
    const file = posix(relative(root, res.filePath));
    const fatal = res.messages.find((m) => m.fatal);
    if (fatal) {
      out.parseFailures.push({
        file,
        line: fatal.line,
        message: fatal.message,
      });
      continue;
    }
    out.linesOfCode += readFileSync(res.filePath, "utf8").split("\n").length;
    const entry = collector.get(res.filePath);
    if (!entry) throw new Error(`census missing for ${res.filePath}`);
    out.classFieldInitializers += entry.classFieldInitializers;
    out.staticBlocks += entry.staticBlocks;

    const byKey = new Map();
    for (const fn of entry.functions) {
      if (fn.eslintKey) {
        if (byKey.has(fn.eslintKey))
          out.duplicateKeys.push({
            a: byKey.get(fn.eslintKey).name,
            b: fn.name,
            file,
            key: fn.eslintKey,
          });
        byKey.set(fn.eslintKey, fn);
      }
      fn.cyclomatic = null;
    }
    for (const m of res.messages) {
      if (m.ruleId !== "complexity") {
        out.otherMessages++;
        const kind = `${m.ruleId}: ${m.message.replace(/'[^']*'/g, "'…'")}`;
        out.otherMessageKinds[kind] = (out.otherMessageKinds[kind] ?? 0) + 1;
        continue;
      }
      const match = CYCLO_RE.exec(m.message);
      if (match?.[1] === "Class field initializer") {
        out.classFieldInitializerReports++;
        continue;
      }
      if (match?.[1] === "Class static block") {
        out.staticBlockReports++;
        continue;
      }
      const fn = byKey.get(keyOfMsg(m));
      if (!fn || !match)
        out.unmatched.push({ file, line: m.line, message: m.message });
      else fn.cyclomatic = Number(match[2]);
    }
    for (const { eslintKey, ...fn } of entry.functions)
      out.functions.push({ file, ...fn });
  }
  out.filesLinted = results.length - out.parseFailures.length;
  return out;
}

/** Biome: `cognitive` on every function, joined by the span of the function's head. */
function scoreCognitive(name, root, functions) {
  const byFile = Map.groupBy(functions, (f) => f.file);
  const { report, mirrorRoot, suppressions } = runBiome(name, root, [
    ...byFile.keys(),
  ]);
  const relOf = (d) =>
    posix(relative(mirrorRoot, resolve(HERE, d.location.path)));

  // Biome's range for a function on a new line begins at the end of the previous line (it includes
  // leading trivia). Move such positions to the next non-blank character.
  const linesCache = new Map();
  const normalize = (file, pos) => {
    if (!linesCache.has(file))
      linesCache.set(
        file,
        readFileSync(join(mirrorRoot, file), "utf8").split("\n")
      );
    const lines = linesCache.get(file);
    let { line, column } = pos;
    while (
      line <= lines.length &&
      column - 1 >= lines[line - 1].trimEnd().length
    ) {
      line++;
      // A blank line has no first character: keep going.
      column =
        (lines[line - 1]?.search(/\S/) ?? 0) + 1 || Number.POSITIVE_INFINITY;
    }
    if (line <= lines.length)
      column = Math.max(column, lines[line - 1].search(/\S/) + 1);
    return { column, line };
  };

  for (const fn of functions) fn.cognitive = null;
  const unparsed = new Set();
  const unmatched = [];
  const other = [];
  let reports = 0;
  for (const d of report.diagnostics) {
    if (d.category !== COGNITIVE_RULE) {
      other.push({
        category: d.category,
        message: d.message,
        path: d.location?.path,
      });
      if (d.category === "parse" && d.location?.path) unparsed.add(relOf(d));
      continue;
    }
    reports++;
    const score = Number(COGNITIVE_RE.exec(d.message)?.[1]);
    const file = relOf(d);
    const pos = normalize(file, d.location.start);
    // The innermost function whose head, [headStart, bodyStart), contains Biome's start position.
    const [fn] = (byFile.get(file) ?? [])
      .filter((f) => cmp(f.headStart, pos) <= 0 && cmp(pos, f.bodyStart) < 0)
      .sort((x, y) => cmp(y.headStart, x.headStart));
    if (!fn || Number.isNaN(score) || fn.cognitive !== null)
      unmatched.push({ file, message: d.message, pos });
    else fn.cognitive = score;
  }
  return {
    other,
    reports,
    summary: report.summary,
    suppressions,
    unmatched,
    unparsed: [...unparsed],
  };
}

async function scoreFiles({ name, root, files }) {
  const cyclomatic = await scoreCyclomatic(root, files);
  const cognitive = scoreCognitive(name, root, cyclomatic.functions);
  return { cognitive, cyclomatic, functions: cyclomatic.functions };
}

module.exports = { scoreFiles };
