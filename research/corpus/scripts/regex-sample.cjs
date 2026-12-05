// The hand classification of regex reports.
//
//   --worksheet  draws the seeded sample (frozen in results/regex/sample.json; --resample draws
//                again): 82 reports in source files of the twelve external repos, from the census's
//                ESLint pass (the same reports Oxlint and Biome make for these rules), stratified, with
//                repos taken round-robin inside each stratum:
//                  U0 14  require-unicode-regexp, the regex unchanged by `u` on every input tested
//                  UX 12  require-unicode-regexp, the regex changes with `u` only on Unicode edge cases
//                  US  8  require-unicode-regexp, the pattern is a SyntaxError with `u`
//                  UD  8  require-unicode-regexp on a RegExp call whose pattern isn't fully static
//                  GI 12  prefer-named-capture-group, the regex's groups are read by index
//                  GN 10  prefer-named-capture-group, no group is ever read
//                  GO  6  prefer-named-capture-group, groups consumed by split or by code this
//                         analysis can't follow
//                  RS 12  sonarjs/super-linear-regex
//                and writes out/regex/worksheet.md (with the automatic facts, for rater 1) and
//                worksheet-blind.md (the code, the regex and the report only)
//   --print      the blind subset for the second rater (36, seeded)
//   --compute    reads out/regex/labels-rater1.json and labels-rater2.json and writes
//                results/regex/classifications.json: both raters, shares weighted by each stratum's
//                population, agreement and Cohen's kappa
//
// Codebook (both raters; a field that doesn't apply to the item's rule is "n/a"):
//   uSafe        safe (adding `u` changes nothing for any string this code can get) | exotic-only
//                (it changes matches only for strings this code is very unlikely to get: lone
//                surrogates, the Kelvin sign, the long s) | plausible-change (it changes matches for
//                strings this code can plausibly get, such as user text with emoji or accented
//                capitals) | breaks (the module fails to load or the call throws) | needs-escape-fix
//                (it breaks as written, and removing useless escapes first makes `u` safe) | unknown
//                (the pattern or its inputs come from elsewhere)
//   groups       name-helps (a group is read by index and a name would tell a reader what it holds)
//                | non-capturing (nothing reads the group; `(?:…)` is the right edit) | either (read,
//                but its meaning is obvious where it's read) | keep-capturing (the capture is
//                needed as is: split output, a replacement or a consumer elsewhere; naming adds
//                nothing) | unknown
//   redos        real (super-linear on input an attacker or user controls, of unbounded length) |
//                bounded (super-linear in principle, but the input is trusted, short or bounded
//                where it's read) | not-super-linear (the regex runs in linear time on any input) |
//                unknown
//   notes        one line
//
// Usage: REGEX_TMP=<scratch> node research/corpus/scripts/regex-sample.cjs --worksheet | --print | --compute
"use strict";

const { join } = require("node:path");

const lib = require("./regex-lib.cjs");

const SEED = 20_261_129;
const QUOTAS = { GI: 12, GN: 10, GO: 6, RS: 12, U0: 14, UD: 8, US: 8, UX: 12 };
const BLIND_SEED = 29;
const BLIND_N = 36;
const FIELDS = ["uSafe", "groups", "redos"];
const REPOS = [...lib.CORE, ...lib.REACT];
const SAMPLE_JSON = join(lib.RESULTS_DIR, "sample.json");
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
const shuffle = (xs, random) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// every source report, with its stratum
const population = () => {
  const flags = new Map();
  const redos = new Map(
    lib.readJsonl(join(lib.OUT_DIR, "redos.jsonl")).map((r) => [r.id, r])
  );
  for (const n of REPOS) {
    for (const r of lib.readJsonl(join(lib.OUT_DIR, "flags", `${n}.jsonl`))) {
      flags.set(r.id, r);
    }
  }
  const items = [];
  for (const n of REPOS) {
    for (const r of lib.censusRows(n)) {
      if (r.test) {
        continue;
      }
      const fl = flags.get(r.id);
      const rules = new Set(r.eslint.map((m) => m.rule));
      if (rules.has("require-unicode-regexp")) {
        let s = null;
        if (fl?.status === "resolved") {
          s =
            fl.classU === "unchanged"
              ? "U0"
              : fl.classU === "changes only on exotic input"
                ? "UX"
                : fl.classU === "SyntaxError"
                  ? "US"
                  : null;
        } else if (fl && ["partial", "unresolved"].includes(fl.status)) {
          s = "UD";
        }
        if (s) {
          items.push({
            id: `${r.id}|${s}`,
            regex: r.id,
            repo: n,
            rule: "require-unicode-regexp",
            stratum: s,
          });
        }
      }
      if (rules.has("prefer-named-capture-group")) {
        const reads = {
          idx: new Set(),
          names: new Set(),
          split: false,
          unknown: false,
        };
        for (const u of r.uses) {
          if (u.kind === "split") {
            reads.split = true;
          }
          for (const i of u.reads?.indices ?? []) {
            reads.idx.add(i);
          }
          if (
            u.reads?.unknown?.length ||
            ["argument", "returned", "exported"].includes(u.kind) ||
            u.replacement?.kind === "dynamic"
          ) {
            reads.unknown = true;
          }
          for (const t of u.replacement?.tokens ?? []) {
            if (t.kind === "index") {
              reads.idx.add(Number(t.raw));
            }
          }
          if (
            u.replacement?.kind === "callback" &&
            u.replacement.params.some((p) => p.used && p.index >= 1)
          ) {
            reads.idx.add("cb");
          }
        }
        if (
          r.binding.exported ||
          ["object property", "array element", "member assigned"].includes(
            r.binding.kind
          )
        ) {
          reads.unknown = true;
        }
        const s =
          reads.split || reads.unknown ? "GO" : reads.idx.size ? "GI" : "GN";
        items.push({
          id: `${r.id}|${s}`,
          regex: r.id,
          repo: n,
          rule: "prefer-named-capture-group",
          stratum: s,
        });
      }
      if (rules.has("sonarjs/super-linear-regex") && redos.has(r.id)) {
        items.push({
          id: `${r.id}|RS`,
          regex: r.id,
          repo: n,
          rule: "sonarjs/super-linear-regex",
          stratum: "RS",
        });
      }
    }
  }
  return items;
};

const draw = () => {
  const items = population();
  const random = rng(SEED);
  const sample = [];
  const strata = {};
  for (const [s, quota] of Object.entries(QUOTAS)) {
    const pool = items.filter((x) => x.stratum === s);
    strata[s] = pool.length;
    const byRepo = new Map();
    for (const x of shuffle(pool, random)) {
      const l = byRepo.get(x.repo) ?? [];
      l.push(x);
      byRepo.set(x.repo, l);
    }
    const order = shuffle([...byRepo.keys()], random);
    const picked = [];
    while (
      picked.length < quota &&
      [...byRepo.values()].some((l) => l.length)
    ) {
      for (const repo of order) {
        const l = byRepo.get(repo);
        if (l.length && picked.length < quota) {
          picked.push(l.shift());
        }
      }
    }
    sample.push(...picked);
  }
  return { sample, strata };
};

const context = (r) => {
  const text = lib
    .readFileSync(join(lib.getRepo(r.repo).root, r.rel), "utf8")
    .split("\n");
  const from = Math.max(0, r.line - 7);
  const to = Math.min(text.length, (r.endLine ?? r.line) + 6);
  const useLines = r.uses
    .map((u) => u.line)
    .filter((l) => l < from + 1 || l > to);
  const extra = [...new Set(useLines)]
    .slice(0, 4)
    .map((l) => `${String(l).padStart(5)} | ${text[l - 1]}`);
  return [
    ...text
      .slice(from, to)
      .map((l, i) => `${String(from + i + 1).padStart(5)} | ${l}`),
    ...(extra.length ? ["  ... uses elsewhere:", ...extra] : []),
  ].join("\n");
};

const worksheet = (sample) => {
  const rows = new Map();
  for (const n of REPOS) {
    for (const r of lib.censusRows(n)) {
      rows.set(r.id, r);
    }
  }
  const flags = new Map();
  for (const n of REPOS) {
    for (const r of lib.readJsonl(join(lib.OUT_DIR, "flags", `${n}.jsonl`))) {
      flags.set(r.id, r);
    }
  }
  const redos = new Map(
    lib.readJsonl(join(lib.OUT_DIR, "redos.jsonl")).map((r) => [r.id, r])
  );
  const full = [];
  const blind = [];
  for (const item of sample) {
    const r = rows.get(item.regex);
    const fl = flags.get(item.regex);
    const rd = redos.get(item.regex);
    const reports = r.eslint
      .filter((m) => m.rule === item.rule)
      .map((m) => `${m.line}:${m.column + 1} ${m.message}`);
    const head = [
      `## ${item.id}`,
      "",
      `- Rule: \`${item.rule}\` (${reports.length} report${reports.length === 1 ? "" : "s"}: ${reports.slice(0, 3).join("; ")})`,
      `- Where: ${lib.permalink(r.repo, r.rel, r.line)}`,
      `- Regex: \`${r.raw.replace(/`/g, "\\`").slice(0, 300)}\``,
      "",
      "```ts",
      context(r),
      "```",
    ];
    const facts = [
      "",
      `- Stratum: ${item.stratum}`,
      `- Pattern ${r.patternStatus}, flags ${JSON.stringify(r.flags)}; scope ${r.location.scope}${r.location.inLoop ? ", in a loop" : ""}; binding ${r.binding.kind}`,
      `- Uses: ${r.uses.map((u) => `${u.kind}${u.subjectText ? `(${u.subjectText})` : ""}${u.reads ? ` reads idx [${u.reads.indices}] names [${u.reads.names}]${u.reads.unknown.length ? ` unknown ${u.reads.unknown}` : ""}` : ""}${u.replacement ? ` replacement ${u.replacement.kind}${u.replacement.text ? ` "${u.replacement.text}"` : ""}` : ""}`).join("; ") || "none in file"}`,
      `- Groups: ${(r.features?.groups ?? []).map((g) => `${g.index}${g.name ? `<${g.name}>` : ""} ${g.raw}`).join(", ") || "none"}`,
    ];
    if (fl?.status === "resolved") {
      facts.push(
        `- With u: ${fl.classU}${fl.nodeU ? ` (${fl.nodeU})` : ""}; static features: ${fl.uChange.join(", ") || "none"}; with v: ${fl.classV}${fl.nodeV ? ` (${fl.nodeV})` : ""}`,
        fl["diff:u"]?.examples?.[0]
          ? `- First difference with u: input ${JSON.stringify(fl["diff:u"].examples[0].input)}`
          : "- No difference found with u",
        fl.escapeFix
          ? `- After no-useless-escape's fix: ${fl.escapeFix.raw} → ${fl.classEscapeU ?? "?"} with u`
          : ""
      );
    } else if (fl) {
      facts.push(
        `- Pattern not resolved (${fl.status}${fl.patternSource ? `, ${fl.patternSource}` : ""})${fl.placeholderU !== undefined ? `; static parts with u: ${fl.placeholderU ?? "parse"}` : ""}`
      );
    }
    if (rd) {
      facts.push(
        `- scslre: ${rd.reports.map((x) => `${x.type}${x.exponential ? " (exponential)" : ""} pump ${JSON.stringify(x.pick)} at ${x.quant}`).join("; ")}`,
        `- Pump test: ${rd.verdict}${rd.pump?.series ? `, ${rd.pump.series.at(-1).ms} ms at n=${rd.pump.series.at(-1).n}, exponent ${rd.pump.exponent}` : ""}`
      );
    }
    const question = [
      "",
      `Label: uSafe ${item.rule === "require-unicode-regexp" ? "(required)" : "(n/a)"}, groups ${item.rule === "prefer-named-capture-group" ? "(required)" : "(n/a)"}, redos ${item.rule === "sonarjs/super-linear-regex" ? "(required)" : "(n/a)"}, notes`,
      "",
    ];
    full.push([...head, ...facts.filter(Boolean), ...question].join("\n"));
    blind.push([...head, ...question].join("\n"));
  }
  const intro = (blindMode) =>
    [
      `# Regex reports: hand classification worksheet${blindMode ? " (blind)" : ""}`,
      "",
      'Codebook: see the header of research/corpus/scripts/regex-sample.cjs. For each item, give `uSafe`, `groups` and `redos` ("n/a" where the rule isn\'t the item\'s) and a one-line note. Labels go in a JSON object keyed by item id: { "<id>": { "uSafe": …, "groups": …, "redos": …, "notes": … } }.',
      "",
    ].join("\n");
  lib.writeFileSync(
    join(lib.OUT_DIR, "worksheet.md"),
    lib.scrub(intro(false) + full.join("\n"))
  );
  lib.writeFileSync(
    join(lib.OUT_DIR, "worksheet-blind.md"),
    lib.scrub(intro(true) + blind.join("\n"))
  );
  return { blind, full };
};

const blindSubset = (sample) => {
  const random = rng(BLIND_SEED);
  // at least a few from each stratum, the rest at random
  const byStratum = {};
  for (const s of sample) {
    (byStratum[s.stratum] ??= []).push(s);
  }
  const picked = new Set();
  for (const xs of Object.values(byStratum)) {
    for (const x of shuffle(xs, random).slice(0, 4)) {
      picked.add(x.id);
    }
  }
  for (const x of shuffle(sample, random)) {
    if (picked.size >= BLIND_N) {
      break;
    }
    picked.add(x.id);
  }
  return [...picked].sort();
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
  if (lib.flag("worksheet")) {
    let frozen = lib.readJson(SAMPLE_JSON);
    if (!frozen || lib.flag("resample")) {
      const { sample, strata } = draw();
      frozen = {
        blind: blindSubset(sample),
        generated: new Date().toISOString(),
        quotas: QUOTAS,
        sample,
        seed: SEED,
        strata,
      };
      lib.writeJson(SAMPLE_JSON, frozen);
    }
    worksheet(frozen.sample);
    console.log(
      `sample of ${frozen.sample.length}; strata ${JSON.stringify(frozen.strata)}; worksheets in out/regex/`
    );
    return;
  }
  const frozen = lib.readJson(SAMPLE_JSON);
  if (lib.flag("print")) {
    const sheet = lib.readFileSync(
      join(lib.OUT_DIR, "worksheet-blind.md"),
      "utf8"
    );
    const blocks = sheet.split(/\n(?=## )/);
    const want = new Set(frozen.blind);
    const out = [
      blocks[0],
      ...blocks.filter((b) => want.has(b.slice(3, b.indexOf("\n")))),
    ];
    lib.writeFileSync(
      join(lib.OUT_DIR, "worksheet-blind-subset.md"),
      out.join("\n")
    );
    console.log(`${want.size} items in out/regex/worksheet-blind-subset.md`);
    return;
  }
  if (lib.flag("compute")) {
    const r1 = lib.readJson(join(lib.OUT_DIR, "labels-rater1.json"));
    const r2 = lib.readJson(join(lib.OUT_DIR, "labels-rater2.json"), {});
    const out = {
      agreement: {},
      codebook: "regex-sample.cjs header",
      generated: new Date().toISOString(),
      labels: frozen.sample.map((s) => ({
        ...s,
        rater1: r1[s.id] ?? null,
        rater2: r2[s.id] ?? null,
      })),
      note: "Rater 1, a fork of the measuring session, labelled all items from the worksheet with the automatic facts (what `u` and `v` do, the differential test's first difference, the escape fix, the group reads, scslre's report and the pump test). Rater 2, a separate subagent working blind (the code, the regex and the report only), labelled the subset. Shares are rater 1's, weighted by each stratum's population (sample.json).",
      shares: {},
      strata: frozen.strata,
    };
    for (const f of FIELDS) {
      const pairs = out.labels
        .filter(
          (l) =>
            l.rater1 &&
            l.rater2 &&
            l.rater1[f] !== "n/a" &&
            l.rater2[f] !== "n/a"
        )
        .map((l) => [l.rater1[f], l.rater2[f]]);
      out.agreement[f] = {
        agree: pairs.filter(([a, b]) => a === b).length,
        kappa: kappa(pairs),
        n: pairs.length,
      };
      // shares by stratum, weighted by population
      const byStratum = {};
      for (const l of out.labels) {
        if (!l.rater1 || l.rater1[f] === "n/a") {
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
        weighted: Object.fromEntries(
          Object.entries(weighted).map(([k, v]) => [
            k,
            Math.round((v / total) * 1000) / 10,
          ])
        ),
      };
    }
    lib.writeJson(
      join(lib.RESULTS_DIR, "classifications.json"),
      lib.scrubDeep(out)
    );
    console.log(
      JSON.stringify(
        {
          agreement: out.agreement,
          shares: Object.fromEntries(
            Object.entries(out.shares).map(([k, v]) => [k, v.weighted])
          ),
        },
        null,
        1
      )
    );
    return;
  }
  console.log("use --worksheet, --print or --compute");
};

main();
