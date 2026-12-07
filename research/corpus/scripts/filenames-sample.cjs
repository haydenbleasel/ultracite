// The hand classification of reported file names.
//
//   --worksheet  draws the seeded sample (frozen in results/filenames/sample.json; --resample draws
//                again): 80 source files of the twelve external repos that Ultracite's settings
//                report (any of oxlint-unicorn, oxlint-github, eslint-github, biome), stratified,
//                repos taken round-robin inside each stratum:
//                  PC 16  PascalCase or single capitalised word, the file holds a component
//                  PO 10  PascalCase or single capitalised word, no component
//                  CM 14  camelCase
//                  AC 12  an acronym or a digit in the name (the suggested name may split it wrongly)
//                  RT  8  route grammar, or a file under a pages/, routes/ or app/ directory
//                  EN  8  a package entry point or a file a wildcard export publishes
//                  OT 12  anything else (snake, screaming, mixed, extra dotted segments, names only
//                         github's regex rejects)
//                A file goes in the first stratum it fits, in the order RT, EN, AC, PC, PO, CM, OT.
//                Writes out/filenames/worksheet.md (with the automatic facts: importers, mocks,
//                globs, text mentions, route, package entry, the directory's case classes, the
//                repo's share of each class) and worksheet-blind.md (the path, the reports and
//                their suggested names, the directory listing and the file's first lines).
//   --print      the blind subset for the second rater (36, seeded, every stratum)
//   --compute    reads out/filenames/labels-rater1.json and labels-rater2.json and writes
//                results/filenames/classifications.json: both raters, shares weighted by each
//                stratum's population, agreement and Cohen's kappa
//
// Codebook (both raters):
//   worth        rename (the name breaks the convention its directory or repo follows, or there is
//                no convention there, so the suggested name makes it consistent) | convention (the
//                name follows a convention its directory or repo keeps consistently, such as
//                PascalCase component files; renaming switches conventions, worth it only as a
//                repo-wide decision) | public (the name is part of an interface others depend on:
//                a URL, a published import path, a standard identifier such as a locale code, a
//                name a tool looks up) | unclear
//   publicName   none | url | package-path | standard-name | tool-lookup | unclear
//   suggestion   right (the suggested kebab-case name is what a careful person would choose) |
//                wrong-acronym (it splits or mangles an acronym: i-os) | wrong-digits (it splits a
//                digit from its word: h-3) | wrong-route (it breaks route grammar or changes a URL
//                parameter) | wrong-other | none (no linter suggests a name)
//   notes        one line
//
// Usage: node research/corpus/scripts/filenames-sample.cjs --worksheet | --print | --compute
"use strict";

const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const L = require("./filenames-lib.cjs");

const SEED = 20_261_206;
const QUOTAS = { AC: 12, CM: 14, EN: 8, OT: 12, PC: 16, PO: 10, RT: 8 };
const ORDER = ["RT", "EN", "AC", "PC", "PO", "CM", "OT"];
const FIELDS = ["worth", "publicName", "suggestion"];
const SAMPLE_JSON = join(L.RESULTS_DIR, "sample.json");
const EXTERNAL = [...L.CORE, ...L.REACT];

const rng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d_2b_79_f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};
const shuffle = (xs, rand) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const stratumOf = (x, inv) => {
  const n = inv.name;
  const isComponent = Boolean(
    inv.exports?.component ||
    inv.exports?.components?.length ||
    inv.exports?.hasJsx
  );
  if (x.route || n.class === "route-grammar" || n.routeDir) {
    return "RT";
  }
  if (x.entry?.hits?.length) {
    return "EN";
  }
  if (
    n.acronym ||
    (n.digits && !["kebab", "single-lower", "numeric"].includes(n.class))
  ) {
    return "AC";
  }
  if (n.class === "pascal" || n.class === "single-cap") {
    return isComponent ? "PC" : "PO";
  }
  if (n.class === "camel") {
    return "CM";
  }
  return "OT";
};

const population = () => {
  const items = [];
  for (const repo of EXTERNAL) {
    const inv = new Map(
      L.readJsonl(join(L.OUT_DIR, "inventory", `${repo}.jsonl`)).map((r) => [
        r.rel,
        r,
      ])
    );
    for (const x of L.readJsonl(join(L.OUT_DIR, "renames", `${repo}.jsonl`))) {
      if (x.category !== "source") {
        continue;
      }
      const i = inv.get(x.rel);
      items.push({ id: `${repo}:${x.rel}`, repo, stratum: stratumOf(x, i) });
    }
  }
  return items;
};

const draw = () => {
  const items = population();
  const rand = rng(SEED);
  const strata = L.countBy(items, (x) => x.stratum);
  const sample = [];
  for (const s of ORDER) {
    const byRepo = new Map();
    for (const x of shuffle(
      items.filter((y) => y.stratum === s),
      rand
    )) {
      byRepo.set(x.repo, [...(byRepo.get(x.repo) ?? []), x]);
    }
    const repos = shuffle([...byRepo.keys()].sort(), rand);
    let taken = 0;
    while (
      taken < QUOTAS[s] &&
      [...byRepo.values()].some((v) => v.length > 0)
    ) {
      for (const r of repos) {
        const list = byRepo.get(r);
        if (list.length > 0 && taken < QUOTAS[s]) {
          sample.push(list.shift());
          taken++;
        }
      }
    }
  }
  return { sample, strata };
};

const worksheet = (sample) => {
  const full = [];
  const blind = [];
  const invCache = new Map();
  const renCache = new Map();
  const lintCache = new Map();
  const load = (cache, dir, repo) => {
    if (!cache.has(repo)) {
      cache.set(
        repo,
        new Map(
          L.readJsonl(join(L.OUT_DIR, dir, `${repo}.jsonl`)).map((r) => [
            r.rel,
            r,
          ])
        )
      );
    }
    return cache.get(repo);
  };
  const invSummary = L.readJson(join(L.RESULTS_DIR, "inventory.json"));
  for (const s of sample) {
    const rel = s.id.slice(s.repo.length + 1);
    const inv = load(invCache, "inventory", s.repo).get(rel);
    const ren = load(renCache, "renames", s.repo).get(rel);
    const lint = load(lintCache, "linters", s.repo).get(rel);
    const root = L.getRepo(s.repo).root;
    const text = readFileSync(join(root, rel), "utf8")
      .split("\n")
      .slice(0, 25)
      .join("\n");
    const siblings = (L.listing(join(root, inv.name.dir)) ?? []).slice(0, 40);
    const reports = ["oxlint-unicorn", "biome", "oxlint-github"]
      .filter((v) => lint.views[v])
      .map(
        (v) =>
          `- ${v}: ${lint.views[v].message}${lint.views[v].help ? ` (${lint.views[v].help})` : ""}${lint.views[v].suggestions?.length ? ` -> ${lint.views[v].suggestions.join(", ")}` : ""}`
      );
    const head = [
      `## ${s.id}`,
      "",
      `Stratum ${s.stratum}. ${L.permalink(s.repo, rel)}`,
      "",
      "Reports:",
      ...reports,
      "",
      `Directory \`${inv.name.dir}\`: ${siblings.join(", ")}`,
      "",
      "```",
      text,
      "```",
      "",
    ];
    const facts = [
      "Facts:",
      `- case class ${inv.name.class}; exports ${JSON.stringify(inv.exports ? { components: inv.exports.components, main: inv.exports.main } : null)}`,
      `- importers ${ren.importers}; fan-in ${JSON.stringify(ren.fanIn)}; mocks ${ren.nonImport.mocks}; globs/scans ${JSON.stringify(ren.nonImport.scans)}; text mentions ${JSON.stringify(ren.nonImport.text)} in ${ren.nonImport.textFiles.join(", ") || "none"}`,
      `- route ${JSON.stringify(ren.route)}; package entry ${JSON.stringify(ren.entry)}; case-only rename ${ren.caseOnly}; suggested ${ren.newName}`,
      `- repo source case classes (share %): ${JSON.stringify(Object.fromEntries(Object.entries(invSummary.byRepo[s.repo].byCategory.source.share).filter(([, v]) => v > 0)))}`,
      "",
    ];
    const question = [
      "Labels: worth (rename | convention | public | unclear), publicName (none | url | package-path | standard-name | tool-lookup | unclear), suggestion (right | wrong-acronym | wrong-digits | wrong-route | wrong-other | none), notes",
      "",
    ];
    full.push([...head, ...facts, ...question].join("\n"));
    blind.push([...head, ...question].join("\n"));
  }
  const intro = (blindMode) =>
    [
      `# Reported file names: hand classification worksheet${blindMode ? " (blind)" : ""}`,
      "",
      "Codebook: see the header of research/corpus/scripts/filenames-sample.cjs. Each item is a source file Ultracite's settings report. The clones are under research/corpus/repos/<repo> (read them; never run anything in them).",
      "",
    ].join("\n");
  L.mkdirp(L.OUT_DIR);
  writeFileSync(
    join(L.OUT_DIR, "worksheet.md"),
    L.scrub(intro(false) + full.join("\n"))
  );
  writeFileSync(
    join(L.OUT_DIR, "worksheet-blind.md"),
    L.scrub(intro(true) + blind.join("\n"))
  );
};

const blindSubset = (sample) => {
  const rand = rng(SEED + 1);
  const out = [];
  for (const s of ORDER) {
    const xs = shuffle(
      sample.filter((x) => x.stratum === s),
      rand
    );
    out.push(
      ...xs
        .slice(0, Math.max(3, Math.round((QUOTAS[s] * 36) / 80)))
        .map((x) => x.id)
    );
  }
  return out.slice(0, 40);
};

const kappa = (pairs) => {
  const n = pairs.length;
  if (n === 0) {
    return null;
  }
  const cats = [...new Set(pairs.flat())];
  const observed = pairs.filter(([a, b]) => a === b).length / n;
  const expected = cats.reduce(
    (sum, c) =>
      sum +
      (pairs.filter(([a]) => a === c).length / n) *
        (pairs.filter(([, b]) => b === c).length / n),
    0
  );
  return expected === 1
    ? 1
    : Math.round(((observed - expected) / (1 - expected)) * 100) / 100;
};

const main = () => {
  if (L.flag("worksheet")) {
    let frozen = L.readJson(SAMPLE_JSON);
    if (!frozen || L.flag("resample")) {
      const { sample, strata } = draw();
      frozen = {
        blind: blindSubset(sample),
        generated: new Date().toISOString(),
        quotas: QUOTAS,
        sample,
        seed: SEED,
        strata,
      };
      L.writeJson(SAMPLE_JSON, frozen);
    }
    worksheet(frozen.sample);
    console.log(
      `sample of ${frozen.sample.length}; strata ${JSON.stringify(frozen.strata)}; blind ${frozen.blind.length}; worksheets in out/filenames/`
    );
    return;
  }
  const frozen = L.readJson(SAMPLE_JSON);
  if (L.flag("print")) {
    const sheet = readFileSync(join(L.OUT_DIR, "worksheet-blind.md"), "utf8");
    const blocks = sheet.split(/\n(?=## )/u);
    const want = new Set(frozen.blind);
    const out = [
      blocks[0],
      ...blocks.filter((b) => want.has(b.slice(3, b.indexOf("\n")))),
    ];
    writeFileSync(join(L.OUT_DIR, "worksheet-blind-subset.md"), out.join("\n"));
    console.log(
      `${want.size} items in out/filenames/worksheet-blind-subset.md`
    );
    return;
  }
  if (L.flag("compute")) {
    const r1 = L.readJson(join(L.OUT_DIR, "labels-rater1.json"));
    const r2 = L.readJson(join(L.OUT_DIR, "labels-rater2.json"), {});
    const out = {
      agreement: {},
      codebook: "filenames-sample.cjs header",
      generated: new Date().toISOString(),
      labels: frozen.sample.map((s) => ({
        ...s,
        rater1: r1[s.id] ?? null,
        rater2: r2[s.id] ?? null,
      })),
      note: "Rater 1, a separate subagent, labelled all items from the worksheet with the automatic facts (importers, mocks, globs, text mentions, route, package entry, the repo's case classes). Rater 2, another subagent working blind (the path, the reports, the directory listing and the file's first lines; both could read the clone), labelled the subset. Shares are rater 1's, weighted by each stratum's population (sample.json).",
      shares: {},
      strata: frozen.strata,
    };
    for (const f of FIELDS) {
      const pairs = out.labels
        .filter((l) => l.rater1 && l.rater2)
        .map((l) => [l.rater1[f], l.rater2[f]]);
      out.agreement[f] = {
        agree: pairs.filter(([a, b]) => a === b).length,
        kappa: kappa(pairs),
        n: pairs.length,
      };
      const byStratum = {};
      for (const l of out.labels) {
        if (!l.rater1) {
          continue;
        }
        (byStratum[l.stratum] ??= {})[l.rater1[f]] =
          (byStratum[l.stratum]?.[l.rater1[f]] ?? 0) + 1;
      }
      const weighted = {};
      let total = 0;
      for (const [s, counts] of Object.entries(byStratum)) {
        const n = Object.values(counts).reduce((a, b) => a + b, 0);
        total += frozen.strata[s];
        for (const [k, v] of Object.entries(counts)) {
          weighted[k] = (weighted[k] ?? 0) + (v / n) * frozen.strata[s];
        }
      }
      out.shares[f] = {
        byStratum,
        unweighted: L.countBy(
          out.labels.filter((l) => l.rater1),
          (l) => l.rater1[f]
        ),
        weighted: Object.fromEntries(
          Object.entries(weighted).map(([k, v]) => [
            k,
            Math.round((v / total) * 1000) / 10,
          ])
        ),
      };
    }
    L.writeJson(join(L.RESULTS_DIR, "classifications.json"), out);
    console.log(
      JSON.stringify(
        {
          agreement: out.agreement,
          shares: Object.fromEntries(
            FIELDS.map((f) => [f, out.shares[f].weighted])
          ),
        },
        null,
        1
      )
    );
  }
};

main();
