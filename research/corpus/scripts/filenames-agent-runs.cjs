// Agents and file names in our own data: every committed agent-experiment run
// (research/agent-experiment/results/**/meta.json: runs/, superseded-runs/ and the prompt-revision
// study's runs), read for
//   file changes   what the harness recorded about the run directory (run-one.mjs snapshots it
//                  before and after the agent and records every file created, deleted or modified
//                  other than the subject, and whether the subject was deleted): any create, delete
//                  or rename the agent made, including a case-only rename of the subject (on the
//                  case-insensitive file system the runs used, that shows as the subject deleted and
//                  a new name created)
//   filename rules every mention of unicorn/filename-case, github/filenames-match-regex or
//                  useFilenamingConvention in a run's committed files, by where it is: a prompt the
//                  agent was sent (prompt.txt, attempt<k>/prompt.txt, step<k>/prompt.txt), the
//                  handoff's diagnostics left out by the run's filter (pre-existing diagnostics the
//                  agent was never shown), the topic's measurement (measure.json), the verify pass
//   subject names  each subject's file name, classified as in filenames-inventory.cjs, and whether
//                  Ultracite's settings would report it
//
// node filenames-agent-runs.cjs   -> results/filenames/agent-runs.json
"use strict";

const { existsSync, readdirSync, readFileSync, statSync } = require("node:fs");
const { join, relative, sep } = require("node:path");

const L = require("./filenames-lib.cjs");

const RESULTS = join(L.ULTRACITE, "research", "agent-experiment", "results");
const FOCUS =
  /unicorn\/filename-case|filenames-match-regex|useFilenamingConvention|filename-case|Filename should be in|does not match the regex naming convention/gu;

const filesUnder = (dir) =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? filesUnder(join(dir, e.name)) : [join(dir, e.name)]
      )
    : [];

const whereOf = (rel) => {
  const base = rel.split("/").at(-1);
  if (base === "prompt.txt") {
    return "prompt";
  }
  if (base === "handoff.json") {
    return "handoff";
  }
  if (base === "measure.json") {
    return "measure";
  }
  if (/^verify/u.test(base)) {
    return "verify";
  }
  if (base === "meta.json") {
    return "meta";
  }
  if (/\.json$/u.test(base)) {
    return "diagnostics-json";
  }
  return "other";
};

const main = () => {
  const metas = filesUnder(RESULTS).filter((f) =>
    f.endsWith(`${sep}meta.json`)
  );
  const runs = [];
  for (const metaFile of metas) {
    const dir = metaFile.slice(0, -"/meta.json".length);
    const rel = relative(RESULTS, dir).split(sep).join("/");
    let meta;
    try {
      meta = JSON.parse(readFileSync(metaFile, "utf8"));
    } catch {
      continue;
    }
    const group = rel.startsWith("prompt-revision/")
      ? "prompt-revision"
      : rel.includes("/superseded-runs/")
        ? "superseded"
        : "runs";
    const fc = meta.fileChecks ?? null;
    // mentions of the focus rules, by where they are
    const mentions = {};
    for (const f of filesUnder(dir)) {
      const r = relative(dir, f).split(sep).join("/");
      if (!/\.(?:txt|json|patch)$/u.test(r) || statSync(f).size > 20_000_000) {
        continue;
      }
      const text = readFileSync(f, "utf8");
      const n = [...text.matchAll(FOCUS)].length;
      if (n > 0) {
        const w = whereOf(r);
        mentions[w] = (mentions[w] ?? 0) + n;
      }
    }
    // what the handoff's filter left out
    let leftOut = {};
    const handoffFile = join(dir, "handoff.json");
    if (existsSync(handoffFile)) {
      try {
        const h = JSON.parse(readFileSync(handoffFile, "utf8"));
        leftOut = Object.fromEntries(
          Object.entries(h.leftOutByFilter ?? {}).filter(([k]) =>
            /filename|filenaming/iu.test(k)
          )
        );
      } catch {
        leftOut = {};
      }
    }
    // the subject's file name: the diagnostics json beside the attempts is <basename>.<hash>.json
    const subjectNames = new Set();
    for (const f of filesUnder(dir)) {
      const m = /^(.+\.[cm]?[jt]sx?)\.[0-9a-f]{8}\.json$/u.exec(
        f.split(sep).at(-1)
      );
      if (m) {
        subjectNames.add(m[1]);
      }
    }
    runs.push({
      agent: meta.agent ?? null,
      configFilesNearRun: fc?.configFilesNearRun ?? null,
      group,
      leftOut,
      mentions,
      otherFileChanges: fc?.otherFileChanges ?? null,
      run: rel,
      subjectDeleted: fc?.subjectDeleted ?? null,
      subjectNames: [...subjectNames].sort(),
      topic: meta.topic ?? rel.split("/")[0],
    });
  }
  // subject names, classified, and whether Ultracite's settings report them
  const names = [...new Set(runs.flatMap((r) => r.subjectNames))].sort();
  const classified = names.map((n) => {
    const a = L.analyseName(n);
    const kebabOk = ["kebab", "single-lower", "numeric"].includes(a.class);
    return { class: a.class, name: n, rejectedByKebab: !kebabOk };
  });
  const sumBy = (rows, f) =>
    rows.reduce((acc, r) => {
      for (const [k, v] of Object.entries(f(r) ?? {})) {
        acc[k] = (acc[k] ?? 0) + v;
      }
      return acc;
    }, {});
  const out = {
    generated: new Date().toISOString(),
    groups: L.countBy(runs, (r) => r.group),
    runs: runs.length,
    runsWithFileChecks: runs.filter((r) => r.subjectDeleted !== null).length,
    subjectDeleted: runs
      .filter((r) => r.subjectDeleted === true)
      .map((r) => r.run),
    otherFileChanges: runs
      .filter((r) => (r.otherFileChanges ?? []).length > 0)
      .map((r) => ({ changes: r.otherFileChanges, run: r.run })),
    configFilesNearRun: runs
      .filter((r) => (r.configFilesNearRun ?? []).length > 0)
      .map((r) => ({ files: r.configFilesNearRun, run: r.run })),
    mentionsByWhere: sumBy(runs, (r) => r.mentions),
    runsWithMentions: runs.filter((r) => Object.keys(r.mentions).length > 0)
      .length,
    runsHandedFilenameRule: runs
      .filter((r) => r.mentions.prompt)
      .map((r) => r.run),
    leftOutByFilter: sumBy(runs, (r) => r.leftOut),
    runsWithLeftOut: runs
      .filter((r) => Object.keys(r.leftOut).length > 0)
      .map((r) => ({
        leftOut: r.leftOut,
        run: r.run,
        subjects: r.subjectNames,
      })),
    byTopic: Object.fromEntries(
      [...new Set(runs.map((r) => r.topic))].sort().map((t) => {
        const rs = runs.filter((r) => r.topic === t);
        return [
          t,
          {
            leftOut: sumBy(rs, (r) => r.leftOut),
            mentions: sumBy(rs, (r) => r.mentions),
            runs: rs.length,
          },
        ];
      })
    ),
    subjectNames: classified,
    subjectNamesRejected: classified.filter((c) => c.rejectedByKebab).length,
  };
  L.writeJson(join(L.RESULTS_DIR, "agent-runs.json"), out);
  console.log(
    JSON.stringify(
      {
        configFilesNearRun: out.configFilesNearRun.length,
        groups: out.groups,
        leftOutByFilter: out.leftOutByFilter,
        mentionsByWhere: out.mentionsByWhere,
        otherFileChanges: out.otherFileChanges.length,
        runs: out.runs,
        runsHandedFilenameRule: out.runsHandedFilenameRule.length,
        runsWithFileChecks: out.runsWithFileChecks,
        runsWithLeftOut: out.runsWithLeftOut.length,
        subjectDeleted: out.subjectDeleted.length,
        subjectNames: `${out.subjectNamesRejected}/${classified.length}`,
      },
      null,
      1
    )
  );
};

main();
