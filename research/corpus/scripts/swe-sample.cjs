// Item 4: are the silent catches wrong? Draws a stratified random sample of silent handlers in
// source and writes the worksheet both raters read.
//
// Strata: silent-empty, silent-comment and silent-fallback, SAMPLE / 3 from each, at most
// CAP handlers per repo and MAX_PER_FILE per file inside a stratum, seeded. A silent handler
// neither uses the error, nor throws, nor reports anything (swe-lib.cjs).
//
// CODEBOOK (written before any label). Labels go in results/swallowed-errors/classifications.json,
// one per id, with these fields:
//
//   verdict     First list what in the `try` (or the promise) can realistically fail. Count a
//               failure only if you can name the call and the way it fails; "any code might have a
//               bug" isn't one. Then:
//     narrow    expected and narrow. Every failure you named is the thing being asked about
//               (feature detection, a probe, a parse used as validation), or an optional step whose
//               failure costs nobody anything they'd want to know (cleanup of something already
//               gone, telemetry, a warm-up whose real request fails loudly later), or it's
//               reported by another path you can point to.
//     broad     expected but too broad. At least one failure is expected and rightly dropped, but
//               the same handler also takes another you can name that would be a real problem (a
//               file that exists but can't be read or parsed, a permission error, a failed write,
//               a bug-prone call into other code), and nobody would hear about it.
//     hidden    hidden from someone who needed it. The main failure that arrives here is itself
//               one a user or developer should hear about: something they asked for didn't happen,
//               or their own file or config is wrong, and the code carries on as if all were well.
//     unclear   the code and its callers don't settle it.
//   says        whether the code says why the error is dropped
//     reason    a comment at the handler or the try gives a reason someone could check
//     word      a comment only names the act ("ignore", "noop", "do nothing")
//     name      no comment, but a name says it (tryParse, isValidUrl, safeX, noopCatch)
//     no        nothing does
//   tellable    whether the caller can tell a failure from a normal empty result
//     yes       the failure value is distinct, or the caller is told another way
//     no        the failure looks the same as a normal result (nothing found, off, empty, done)
//     n/a       there's no result to read: a side effect nobody waits for
//   fails       the failures named in step one, in a few words
//
// Rules added after a first read of the worksheet, before any label was written down:
//   - One stat, access or read of a file in the user's own project is a question about whether it's
//     there; a permission error on it isn't "realistic" by itself. Parsing, writing, the network
//     and running someone else's code are separate failures.
//   - A tool's own cache that's rebuilt when it can't be read costs nobody anything (narrow).
//   - `reason` needs the expected failure named, or why dropping it is fine. A doc comment that
//     states the contract ("returns null if invalid") counts. "Ignore if parsing fails" restates
//     the code: `word`.
//   - Where the throw is itself the answer (a validator, a feature or existence probe), `tellable`
//     is `n/a`. Otherwise judge it by the main failure.
//   notes       anything else
//
// Usage: node research/corpus/scripts/swe-sample.cjs [--sample 120] [--seed 18]
//        node research/corpus/scripts/swe-sample.cjs --blind   the second rater's worksheet:
//          SECOND per stratum, in a new seeded order, with none of the first rater's labels
//        node research/corpus/scripts/swe-sample.cjs --score   shares, weighted shares and kappa
// Reads out/swallowed-errors/handlers.jsonl. Writes results/swallowed-errors/sample.json,
// out/swallowed-errors/worksheet.txt and worksheet-blind.txt, and with --score fills `summary` and
// `agreement` in classifications.json.
"use strict";

const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./swe-lib.cjs");

const SAMPLE = Number(l.arg("sample", "120"));
const SEED = Number(l.arg("seed", "18"));
const CAP = 10;
const MAX_PER_FILE = 1;
const SECOND = 16;
const STRATA = ["silent-empty", "silent-comment", "silent-fallback"];
const SAMPLE_FILE = join(l.RESULTS_DIR, "sample.json");
const LABEL_FILE = join(l.RESULTS_DIR, "classifications.json");

const textCache = new Map();
const linesOf = (repo, file) => {
  const key = `${repo}|${file}`;
  if (!textCache.has(key)) {
    textCache.set(
      key,
      readFileSync(join(l.rootOf(repo), file), "utf8").split("\n")
    );
  }
  return textCache.get(key);
};
// Lines elsewhere in the repo's measured files that name the enclosing function.
const callersOf = (h) => {
  if (!h.fn || h.fn === "constructor" || h.fn.length < 4) {
    return [];
  }
  const call = new RegExp(`\\b${h.fn.replaceAll("$", "\\$")}\\b`, "u");
  const out = [];
  for (const f of l.filesOf(h.repo)) {
    if (f.group !== "source") {
      continue;
    }
    for (const [i, line] of linesOf(h.repo, f.rel).entries()) {
      if (
        call.test(line) &&
        !/^\s*(?:import|export \{|\/\/|\*)/u.test(line) &&
        !(f.rel === h.file && i + 1 >= h.tryLine - 60 && i + 1 <= h.endLine)
      ) {
        out.push(`${f.rel}:${i + 1}  ${line.trim().slice(0, 150)}`);
        if (out.length >= 5) {
          return out;
        }
      }
    }
  }
  return out;
};
const excerpt = (h) => {
  const lines = linesOf(h.repo, h.file);
  const from = Math.max(1, h.tryLine - 14);
  const to = Math.min(lines.length, h.endLine + 9);
  const num = (n) =>
    `${String(n).padStart(5)}${n === h.line ? ">" : " "} ${lines[n - 1].slice(0, 170)}`;
  const span = h.line - h.tryLine;
  const out = [];
  for (let n = from; n <= to; n++) {
    // a long try block keeps its first 45 and last 12 lines, and every line with a call it skips
    if (span > 62 && n > h.tryLine + 45 && n < h.line - 12) {
      if (n === h.tryLine + 46) {
        out.push(`      … ${h.line - 12 - n} lines …`);
      }
      continue;
    }
    out.push(num(n));
  }
  return out.join("\n");
};
const block = (id, h) =>
  [
    `### ${id} ${h.repo} ${h.file}:${h.line} (${h.kind}, in ${h.fn ?? "no named function"})`,
    excerpt(h),
    ...callersOf(h).map((c) => `  caller: ${c}`),
    "",
  ].join("\n");

const draw = () => {
  const all = l
    .readJsonl(join(l.OUT_DIR, "handlers.jsonl"))
    .filter((h) => l.EXTERNAL.includes(h.repo) && h.group === "source");
  const picked = [];
  const strata = {};
  for (const [i, stratum] of STRATA.entries()) {
    const pool = all.filter((h) => h.category === stratum);
    const perRepo = {};
    const perFile = {};
    const mine = [];
    for (const h of l.shuffle(pool, SEED + i)) {
      const f = `${h.repo}|${h.file}`;
      if (
        mine.length < SAMPLE / 3 &&
        (perRepo[h.repo] ?? 0) < CAP &&
        (perFile[f] ?? 0) < MAX_PER_FILE
      ) {
        mine.push(h);
        perRepo[h.repo] = (perRepo[h.repo] ?? 0) + 1;
        perFile[f] = (perFile[f] ?? 0) + 1;
      }
    }
    strata[stratum] = { drawn: mine.length, perRepo, population: pool.length };
    picked.push(...mine);
  }
  const rows = l
    .shuffle(picked, SEED + 99)
    .map((h, i) => ({ id: `s${String(i + 1).padStart(3, "0")}`, ...h }));
  l.writeJson(SAMPLE_FILE, {
    generated: new Date().toLocaleDateString("en-CA"),
    ultraciteSha: l.gitHead(l.ULTRACITE),
    cap: CAP,
    maxPerFile: MAX_PER_FILE,
    seed: SEED,
    strata,
    sites: rows.map((h) => ({
      id: h.id,
      category: h.category,
      commentKind: h.commentKind,
      comments: h.comments,
      completion: h.completion,
      file: h.file,
      fn: h.fn,
      kind: h.kind,
      line: h.line,
      endLine: h.endLine,
      looksNormal: h.looksNormal,
      repo: h.repo,
      returnShape: h.returnShape,
      tryCalls: h.tryCalls ?? null,
      tryStatements: h.tryStatements ?? null,
      url: l.permalink(h.repo, h.file, h.tryLine, h.endLine),
    })),
  });
  writeFileSync(
    join(l.OUT_DIR, "worksheet.txt"),
    rows.map((h) => block(h.id, h)).join("\n")
  );
  console.log(JSON.stringify(strata));
};

const blind = () => {
  const { sites } = l.readJson(SAMPLE_FILE);
  const all = l.readJsonl(join(l.OUT_DIR, "handlers.jsonl"));
  const picked = STRATA.flatMap((s, i) =>
    l
      .shuffle(
        sites.filter((x) => x.category === s),
        SEED + 200 + i
      )
      .slice(0, SECOND)
  );
  const rows = l.shuffle(picked, SEED + 300);
  writeFileSync(
    join(l.OUT_DIR, "worksheet-blind.txt"),
    rows
      .map((s) =>
        block(
          s.id,
          all.find(
            (h) =>
              h.repo === s.repo &&
              h.file === s.file &&
              h.line === s.line &&
              h.kind === s.kind
          )
        )
      )
      .join("\n")
  );
  console.log(rows.length, rows.map((r) => r.id).join(" "));
};

const kappa = (pairs) => {
  const n = pairs.length;
  const cats = [...new Set(pairs.flat())];
  const agree = pairs.filter(([a, b]) => a === b).length / n;
  const chance = l.sum(
    cats,
    (c) =>
      (pairs.filter(([a]) => a === c).length / n) *
      (pairs.filter(([, b]) => b === c).length / n)
  );
  return {
    n,
    percentAgreement: l.pct(pairs.filter(([a, b]) => a === b).length, n),
    kappa: Math.round(((agree - chance) / (1 - chance)) * 100) / 100,
  };
};
const score = () => {
  const { sites, strata } = l.readJson(SAMPLE_FILE);
  const data = l.readJson(LABEL_FILE);
  const labels = data.labels;
  const missing = sites.filter((s) => !labels[s.id]);
  if (missing.length > 0) {
    throw new Error(`no label for ${missing.map((s) => s.id).join(" ")}`);
  }
  const rows = sites.map((s) => ({ ...s, ...labels[s.id] }));
  const FIELDS = ["verdict", "says", "tellable"];
  const summary = { n: rows.length };
  const total = l.sum(STRATA, (s) => strata[s].population);
  for (const f of FIELDS) {
    const values = [...new Set(rows.map((r) => r[f]))];
    summary[f] = {
      counts: l.countBy(rows, (r) => r[f]),
      perStratum: Object.fromEntries(
        STRATA.map((s) => [
          s,
          l.countBy(
            rows.filter((r) => r.category === s),
            (r) => r[f]
          ),
        ])
      ),
      // each stratum counted at its size in the corpus; the per-repo cap still shifts the mix
      weightedShare: Object.fromEntries(
        values.map((v) => [
          v,
          Math.round(
            l.sum(STRATA, (s) => {
              const xs = rows.filter((r) => r.category === s);
              return (
                (strata[s].population / total) *
                (xs.filter((r) => r[f] === v).length / xs.length)
              );
            }) * 1000
          ) / 10,
        ])
      ),
    };
  }
  const cross = (a, b) =>
    Object.fromEntries(
      Object.entries(Object.groupBy(rows, (r) => r[a])).map(([k, v]) => [
        k,
        l.countBy(v, (r) => r[b]),
      ])
    );
  summary.verdictBySays = cross("says", "verdict");
  summary.verdictByTellable = cross("tellable", "verdict");
  summary.verdictByRepo = cross("repo", "verdict");
  summary.verdictByKind = cross("kind", "verdict");
  const tryCalls = (v) =>
    rows
      .filter((r) => r.verdict === v && r.tryCalls !== null)
      .map((r) => r.tryCalls);
  summary.medianCallsInTry = Object.fromEntries(
    ["narrow", "broad", "hidden"].map((v) => [v, l.quantile(tryCalls(v), 0.5)])
  );
  data.summary = summary;
  if (data.secondRater) {
    const ids = Object.keys(data.secondRater);
    data.agreement = Object.fromEntries(
      FIELDS.map((f) => [
        f,
        kappa(ids.map((id) => [labels[id][f], data.secondRater[id][f]])),
      ])
    );
    data.agreement.wrongOrNot = kappa(
      ids.map((id) =>
        [labels[id], data.secondRater[id]].map((x) =>
          x.verdict === "broad" || x.verdict === "hidden" ? "yes" : "no"
        )
      )
    );
    data.agreement.disagreements = ids
      .filter((id) => labels[id].verdict !== data.secondRater[id].verdict)
      .map((id) => ({
        id,
        first: labels[id].verdict,
        second: data.secondRater[id].verdict,
      }));
  }
  l.writeJson(LABEL_FILE, data);
  console.log(JSON.stringify({ agreement: data.agreement, summary }, null, 1));
};
if (l.flag("blind")) {
  blind();
} else if (l.flag("score")) {
  score();
} else {
  draw();
}
