// File names in agent pull requests: the AIDev rows that scripts/aidev/filenames_*.py pulled
// (AIDev, hao-li/AIDev on Hugging Face, the AIDev-pop tables), read from the pull's output
// directory, which isn't committed. Writes results/filenames/aidev/summary.json: aggregates only,
// no dataset rows.
//
//   added     the seeded sha-window sample of files added in agent PR commits (added-sample.jsonl):
//             deduplicated on (sha, filename) (a commit can sit in several PRs), with vendored and
//             build output, node_modules, declarations and generated files set aside; then each
//             file checked against its PR's final diff from GitHub (pr-files-gh.jsonl): added
//             there (the main set), not there (a base-branch commit merged into the PR branch, or
//             a file removed again), or unknown (no list, or a list capped at 300 files that
//             doesn't name it). Each name is classed (filenames-lib.cjs analyseName) and linted
//             with Ultracite's settings on a mirror of empty files (component files get a script
//             block): Oxlint unicorn/filename-case, Oxlint github/filenames-match-regex with the
//             js-plugins preset's route and page overrides, Biome useFilenamingConvention. Shares
//             are given per file, per commit (each commit weighs 1) and per repository (each weighs
//             1), because files cluster by commit. ESLint's github rule isn't run separately: on
//             files with a script it reports what Oxlint's does (linters.json).
//   dirs      the 284 added files whose directory held no other file in the PR (dir-listings.jsonl):
//             for the 114 whose directory existed in the parent commit, the convention of the
//             JS/TS files already there (the family most of them use, ignoring one-word lowercase
//             names, which fit every convention) against the new file's; for the 170 in a new
//             directory, the new name alone.
//   renames   the renamed-file commits fetched from GitHub (renames.jsonl): case-only rename pairs
//             (equal ignoring case), by how the commit was found (commit message search or the
//             random sample of renamed rows), the case classes before and after, the agents.
//
// Usage: AIDEV_OUT=<the pull's output directory> node research/corpus/scripts/filenames-aidev.cjs
//        (or --aidev <dir>)
"use strict";

const { existsSync, mkdirSync, rmSync, writeFileSync } = require("node:fs");
const { join, dirname } = require("node:path");

const L = require("./filenames-lib.cjs");

const { FOCUS } = L;
const AIDEV = L.arg("aidev") ?? process.env.AIDEV_OUT;
if (!AIDEV || !existsSync(join(AIDEV, "added-sample.jsonl"))) {
  throw new Error(
    "give the AIDev pull's output directory with --aidev <dir> or AIDEV_OUT"
  );
}
const OUT = join(L.RESULTS_DIR, "aidev");
const WORK = join(L.TMP, "aidev");

const read = (name) => L.readJsonl(join(AIDEV, name));
const segments = (rel) => rel.split("/");
const VENDOR = new Set([...L.VENDOR_DIRS, "node_modules", "build", "out"]);

const setAside = (rel) => {
  const parts = segments(rel);
  const base = parts.at(-1);
  const dirs = parts.slice(0, -1);
  if (dirs.includes("node_modules")) {
    return "node_modules";
  }
  if (dirs.some((d) => VENDOR.has(d))) {
    return "vendored or build output";
  }
  if (L.DECLARATION.test(base)) {
    return "declaration";
  }
  if (
    L.GENERATED_NAME.test(base) ||
    dirs.some((d) => L.GENERATED_DIRS.has(d))
  ) {
    return "generated";
  }
  return null;
};

const category = (rel) => {
  const parts = segments(rel);
  const base = parts.at(-1);
  const dirs = parts.slice(0, -1);
  if (L.STORY.test(base)) {
    return "story";
  }
  if (L.CONFIG_NAME.test(base)) {
    return "config";
  }
  if (L.TEST_NAME.test(base) || dirs.some((d) => L.TEST_DIR_NAMES.has(d))) {
    return "test";
  }
  if (dirs.some((d) => L.FIXTURE_DIRS.has(d))) {
    return "fixture or example";
  }
  return "source";
};

// ── load ───────────────────────────────────────────────────────────────
const pullLog = L.readJson(join(AIDEV, "pull-log.json"));
const prs = new Map(read("prs.jsonl").map((p) => [p.id, p]));
const renamePrs = new Map(read("rename-prs.jsonl").map((p) => [p.id, p]));
const repoOf = (prId) => {
  const p = prs.get(prId) ?? renamePrs.get(prId);
  return p?.repo_url?.replace("https://api.github.com/repos/", "") ?? null;
};

// GitHub's final-diff file lists; a list of 300 or more entries may be cut short
const ghLists = new Map();
for (const r of read("pr-files-gh.jsonl")) {
  if (!ghLists.has(r.pr_id)) {
    ghLists.set(r.pr_id, new Map());
  }
  ghLists.get(r.pr_id).set(r.filename, r.status);
}
const CAP = 300;

// ── added files ────────────────────────────────────────────────────────
const raw = read("added-sample.jsonl");
const byKey = new Map();
for (const r of raw) {
  const key = `${r.sha}\u0000${r.filename}`;
  const prev = byKey.get(key);
  if (prev) {
    prev.prIds.add(r.pr_id);
    continue;
  }
  byKey.set(key, { ...r, prIds: new Set([r.pr_id]) });
}
const unique = [...byKey.values()];
const asideCounts = {};
const invalid = [];
const kept = [];
for (const r of unique) {
  if (r.filename.startsWith("/") || segments(r.filename).includes("..")) {
    invalid.push(r.filename);
    continue;
  }
  const why = setAside(r.filename);
  if (why) {
    asideCounts[why] = (asideCounts[why] ?? 0) + 1;
    continue;
  }
  kept.push(r);
}

const finalStatus = (r) => {
  let sawList = false;
  let capped = false;
  for (const id of r.prIds) {
    const list = ghLists.get(id);
    if (!list) {
      continue;
    }
    sawList = true;
    const status = list.get(r.filename);
    if (status === "added") {
      return "added in the final diff";
    }
    if (status) {
      return `${status} in the final diff`;
    }
    if (list.size >= CAP) {
      capped = true;
    }
  }
  if (!sawList) {
    return "no final-diff list";
  }
  return capped ? "not in a capped list" : "not in the final diff";
};

// ── lint a mirror of the names ─────────────────────────────────────────
const COMPONENT_TEXT = {
  astro: "---\nconst value = 1;\n---\n<p>{value}</p>\n",
  svelte:
    '<script lang="ts">\n  const value = 1;\n</script>\n\n<p>{value}</p>\n',
  vue: '<script setup lang="ts">\nconst value = 1;\n</script>\n\n<template><p>{{ value }}</p></template>\n',
};
const mirrorRel = (i, r) => `r${i}/${r.filename}`;
const lintAll = async (rows) => {
  rmSync(WORK, { force: true, recursive: true });
  const mirror = join(WORK, "mirror");
  const rels = rows.map((r, i) => mirrorRel(i, r));
  for (const rel of rels) {
    const to = join(mirror, rel);
    mkdirSync(dirname(to), { recursive: true });
    const ext = rel.split(".").at(-1).toLowerCase();
    writeFileSync(to, COMPONENT_TEXT[ext] ?? "");
  }
  const settings = {
    biome: L.biomeSettings(),
    oxlint: await L.oxlintSettings(),
  };
  const views = {};
  const record = (view, diags) => {
    views[view] = new Set(diags.map((d) => d.file));
  };
  {
    const configFile = L.writeOxlintConfig(join(WORK, "ox-unicorn"), {
      rules: { [FOCUS.unicorn]: "error" },
    });
    const r = L.runOxlint({
      configFile,
      cwd: mirror,
      files: rels,
      keep: (rule) => rule === FOCUS.unicorn,
    });
    record("oxlint-unicorn", r.diagnostics);
    views.linted = r.linted;
  }
  {
    const configFile = L.writeOxlintConfig(join(WORK, "ox-github"), {
      github: true,
      overrides: settings.oxlint["js-plugins"].overrides,
      rules: { [FOCUS.github]: "error" },
    });
    const r = L.runOxlint({
      configFile,
      cwd: mirror,
      files: rels,
      keep: (rule) => rule === FOCUS.github,
    });
    record("oxlint-github", r.diagnostics);
  }
  {
    const cfg = join(WORK, "biome");
    L.writeBiomeConfig(cfg, { setting: settings.biome.core.top });
    record(
      "biome",
      L.runBiome({
        configDir: cfg,
        cwd: mirror,
        files: rels,
        keep: (rule) => rule === FOCUS.biome,
      })
    );
  }
  const linted = views.linted;
  rmSync(WORK, { force: true, recursive: true });
  return {
    linted,
    verdicts: rels.map((rel) => ({
      biome: views.biome.has(rel),
      "oxlint-github": views["oxlint-github"].has(rel),
      "oxlint-unicorn": views["oxlint-unicorn"].has(rel),
    })),
  };
};

const VIEWS = ["oxlint-unicorn", "oxlint-github", "biome"];
const share = (n, d) => (d ? Math.round((1000 * n) / d) / 10 : null);

// per file, per commit (each commit 1) and per repository (each 1)
const weighted = (rows, pred) => {
  const groups = (keyOf) => {
    const g = new Map();
    for (const r of rows) {
      const k = keyOf(r);
      if (!g.has(k)) {
        g.set(k, []);
      }
      g.get(k).push(r);
    }
    let total = 0;
    for (const members of g.values()) {
      total += members.filter(pred).length / members.length;
    }
    return share(total, g.size);
  };
  return {
    files: share(rows.filter(pred).length, rows.length),
    perCommit: groups((r) => r.sha),
    perRepo: groups((r) => r.repo ?? r.sha),
  };
};

const describe = (rows) => {
  const out = {
    commits: new Set(rows.map((r) => r.sha)).size,
    files: rows.length,
    prs: new Set(rows.map((r) => r.pr)).size,
    repos: new Set(rows.map((r) => r.repo)).size,
  };
  out.classes = L.countBy(rows, (r) => r.name.class);
  out.categories = L.countBy(rows, (r) => r.category);
  out.reported = Object.fromEntries(
    VIEWS.map((v) => [
      v,
      {
        n: rows.filter((r) => r.v[v]).length,
        ...weighted(rows, (r) => r.v[v]),
      },
    ])
  );
  out.reportedByAny = rows.filter((r) => VIEWS.some((v) => r.v[v])).length;
  out.classShares = Object.fromEntries(
    [
      "kebab",
      "single-lower",
      "pascal",
      "single-cap",
      "camel",
      "snake",
      "screaming",
      "mixed",
      "route-grammar",
    ].map((c) => [c, weighted(rows, (r) => r.name.class === c)])
  );
  out.byAgent = {};
  for (const agent of [...new Set(rows.map((r) => r.agent))].sort()) {
    const a = rows.filter((r) => r.agent === agent);
    out.byAgent[agent] = {
      classes: L.countBy(a, (r) => r.name.class),
      commits: new Set(a.map((r) => r.sha)).size,
      files: a.length,
      reportedUnicorn: {
        n: a.filter((r) => r.v["oxlint-unicorn"]).length,
        ...weighted(a, (r) => r.v["oxlint-unicorn"]),
      },
      repos: new Set(a.map((r) => r.repo)).size,
    };
  }
  out.byExtension = {};
  for (const ext of [...new Set(rows.map((r) => r.ext))].sort()) {
    const e = rows.filter((r) => r.ext === ext);
    out.byExtension[ext] = {
      classes: L.countBy(e, (r) => r.name.class),
      files: e.length,
      reportedUnicorn: e.filter((r) => r.v["oxlint-unicorn"]).length,
    };
  }
  out.byCategory = {};
  for (const cat of Object.keys(out.categories).sort()) {
    const c = rows.filter((r) => r.category === cat);
    out.byCategory[cat] = {
      files: c.length,
      reportedUnicorn: {
        n: c.filter((r) => r.v["oxlint-unicorn"]).length,
        ...weighted(c, (r) => r.v["oxlint-unicorn"]),
      },
    };
  }
  return out;
};

// ── directories the new files went into ───────────────────────────────
const familyOf = (rel) => L.FAMILY[L.analyseName(rel).class] ?? null;
const dirConvention = (entries) => {
  const fams = entries
    .filter(
      (e) =>
        e.type === "file" &&
        L.CHECKED_EXT.test(e.name) &&
        !L.DECLARATION.test(e.name)
    )
    .map((e) => familyOf(e.name))
    .filter(Boolean);
  if (fams.length === 0) {
    return { family: "no case signal", siblings: 0 };
  }
  const counts = L.countBy(fams, (f) => f);
  const [top, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return {
    family: n / fams.length > 0.5 ? top : "mixed (no majority)",
    siblings: fams.length,
  };
};

const main = async () => {
  const rows = kept.map((r) => {
    const pr = [...r.prIds][0];
    const name = L.analyseName(r.filename);
    return {
      agent: prs.get(pr)?.agent ?? "unknown",
      category: category(r.filename),
      ext: name.ext.toLowerCase(),
      final: finalStatus(r),
      merged: Boolean(prs.get(pr)?.merged_at),
      name,
      pr,
      repo: repoOf(pr),
      sha: r.sha,
      v: {},
      filename: r.filename,
    };
  });
  const { verdicts, linted } = await lintAll(rows);
  rows.forEach((r, i) => {
    r.v = verdicts[i];
  });

  const finalRows = rows.filter((r) => r.final === "added in the final diff");
  const summary = {
    added: {
      design: L.readJson(join(AIDEV, "added-design.json")).method,
      setAside: asideCounts,
      invalidPaths: invalid.length,
      linted,
      rowsPulled: raw.length,
      uniqueFiles: unique.length,
      duplicateRows: raw.length - unique.length,
      kept: rows.length,
      finalDiff: L.countBy(rows, (r) => r.final),
      prsWithFinalDiffList: ghLists.size,
      prsWithCappedList: [...ghLists.values()].filter((l) => l.size >= CAP)
        .length,
      windows: pullLog.partial,
      all: describe(rows),
      inFinalDiff: describe(finalRows),
      inFinalDiffMerged: describe(finalRows.filter((r) => r.merged)),
      notInFinalDiff: describe(
        rows.filter((r) => r.final === "not in the final diff")
      ),
    },
  };

  // dirs
  const dirRows = read("dir-listings.jsonl");
  const dirOut = { files: dirRows.length, existing: [], newDirectory: [] };
  for (const d of dirRows) {
    const fam = familyOf(d.filename);
    const name = L.analyseName(d.filename);
    if (d.entries) {
      const conv = dirConvention(
        d.entries.filter((e) => e.name !== d.filename.split("/").at(-1))
      );
      dirOut.existing.push({ conv, fam, cls: name.class });
    } else if (d.dirMissingInParent) {
      dirOut.newDirectory.push({ cls: name.class });
    }
  }
  const matrix = {};
  for (const e of dirOut.existing) {
    const k = e.conv.family;
    matrix[k] ??= { files: 0, newFileFamily: {} };
    matrix[k].files++;
    const f = e.fam ?? `fits any (${e.cls})`;
    matrix[k].newFileFamily[f] = (matrix[k].newFileFamily[f] ?? 0) + 1;
  }
  const withConvention = dirOut.existing.filter((e) =>
    ["kebab", "camel", "pascal", "snake"].includes(e.conv.family)
  );
  summary.dirs = {
    design: L.readJson(join(AIDEV, "dirs-design.json")),
    files: dirOut.files,
    existingDirectory: dirOut.existing.length,
    newDirectory: dirOut.newDirectory.length,
    listingErrors:
      dirOut.files - dirOut.existing.length - dirOut.newDirectory.length,
    byDirectoryConvention: matrix,
    withConvention: {
      files: withConvention.length,
      newFileFollows: withConvention.filter((e) => e.fam === e.conv.family)
        .length,
      newFileFitsAny: withConvention.filter((e) => e.fam === null).length,
      newFileDiffers: withConvention.filter(
        (e) => e.fam !== null && e.fam !== e.conv.family
      ).length,
    },
    newDirectoryClasses: L.countBy(dirOut.newDirectory, (e) => e.cls),
  };

  // renames
  const renames = read("renames.jsonl");
  const pairs = [];
  for (const c of renames) {
    for (const p of c.caseOnly ?? []) {
      pairs.push({
        ...p,
        agent:
          renamePrs.get(c.pr_id)?.agent ?? prs.get(c.pr_id)?.agent ?? "unknown",
        cls: c.class,
        pr: c.pr_id,
        repo: c.repo,
        sha: c.sha,
      });
    }
  }
  const transition = (p) => {
    const a = L.analyseName(p.from);
    const b = L.analyseName(p.to);
    const what = a.base === b.base ? "directory" : "file";
    return {
      what,
      from: what === "file" ? a.class : "directory",
      to: what === "file" ? b.class : "directory",
    };
  };
  const tr = pairs.map((p) => ({ ...p, ...transition(p) }));
  const allRenamedPairs = renames.flatMap((c) =>
    (c.files ?? []).filter((f) => f.status === "renamed" && f.previous_filename)
  );
  summary.renames = {
    commitsFetched: renames.length,
    commitsByClass: L.countBy(renames, (c) => c.class),
    fetchErrors: pullLog.renames.errors,
    renamedPairsInFetchedCommits: allRenamedPairs.length,
    caseOnly: {
      commits: new Set(tr.map((p) => p.sha)).size,
      commitsByClass: L.countBy(
        [...new Map(tr.map((p) => [p.sha, p])).values()],
        (p) => p.cls
      ),
      pairs: tr.length,
      prs: new Set(tr.map((p) => p.pr)).size,
      repos: new Set(tr.map((p) => p.repo)).size,
      agentsByCommit: L.countBy(
        [...new Map(tr.map((p) => [p.sha, p])).values()],
        (p) => p.agent
      ),
      fileOrDirectory: L.countBy(tr, (p) => p.what),
      fileTransitions: L.countBy(
        tr.filter((p) => p.what === "file"),
        (p) => `${p.from} -> ${p.to}`
      ),
      toKebabOrLower: tr.filter(
        (p) => p.what === "file" && ["kebab", "single-lower"].includes(p.to)
      ).length,
      awayFromKebabOrLower: tr.filter(
        (p) => p.what === "file" && ["kebab", "single-lower"].includes(p.from)
      ).length,
      largestCommit: Math.max(0, ...Object.values(L.countBy(tr, (p) => p.sha))),
    },
    randomSample: {
      commits: renames.filter((c) => c.class === "random-renamed").length,
      withCaseOnly: renames.filter(
        (c) => c.class === "random-renamed" && (c.caseOnly ?? []).length
      ).length,
    },
  };

  summary.dataset = {
    addedRowsTotal: Object.fromEntries(
      Object.entries(pullLog.added.countsPerStratum).map(([k, v]) => [
        k,
        v.num_rows_total,
      ])
    ),
    addedRowsWithUpperCaseExtension: Object.fromEntries(
      Object.entries(pullLog.added.countsPerStratum).map(([k, v]) => [
        k,
        v.num_rows_total - v.num_rows_total_lowercase_only,
      ])
    ),
    endpoint: pullLog.endpoint,
    name: pullLog.dataset,
    pulled: pullLog.notes.pullDate,
    revision: pullLog.revisions,
    prs: pullLog.prs,
  };
  summary.generated = new Date().toISOString().slice(0, 10);
  summary.tools = L.toolVersions();
  mkdirSync(OUT, { recursive: true });
  L.writeJson(join(OUT, "summary.json"), L.scrubDeep(summary));
  const a = summary.added.inFinalDiff;
  console.log(
    `added: ${raw.length} rows, ${unique.length} unique, ${rows.length} kept; final diff ${finalRows.length}; unicorn ${a.reported["oxlint-unicorn"].files}% (commit ${a.reported["oxlint-unicorn"].perCommit}%, repo ${a.reported["oxlint-unicorn"].perRepo}%)`
  );
  console.log(`dirs: ${JSON.stringify(summary.dirs.withConvention)}`);
  console.log(
    `renames: ${JSON.stringify(summary.renames.caseOnly.fileTransitions)}`
  );
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
