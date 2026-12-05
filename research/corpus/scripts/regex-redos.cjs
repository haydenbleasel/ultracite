// ReDoS and performance: what sonarjs's slow-regex and super-linear-regex report, whether each
// reported regex really runs in super-linear time, and what hoisting regexes (Biome's
// useTopLevelRegex, react-doctor's js-hoist-regexp) would change.
//
//   reports     every slow-regex and super-linear-regex report, from the census's ESLint pass and
//               the Oxlint js-plugins run (regex-linters.cjs), joined to its regex. Both rules call
//               scslre's analyse(): slow-regex reports a regex with an exponential report,
//               super-linear-regex one with only polynomial reports. This script calls analyse()
//               on the same regex for the report's type and the character to repeat.
//   pump        a dynamic check on a copy of each reported regex, in a worker thread with a hard
//               timeout: the character scslre picks, repeated n times, after a few candidate
//               prefixes (generic ones, and strings generated from the pattern) and before a few candidate
//               rejecting suffixes. The slowest candidate is timed at doubling n until one run
//               takes over a second, and the growth exponent is fitted from the last two sizes.
//               A regex is "confirmed super-linear" when that exponent is at least 1.5 and the
//               slowest run took at least 50 ms. Not finding a slow input doesn't prove a regex is
//               linear: the candidates are heuristics.
//   hoisting    every useTopLevelRegex and js-hoist-regexp report joined to its regex: in a loop or
//               an iteration callback, and whether hoisting it as a module constant would create a
//               reused `g`/`y` regex used with `test` or `exec` (lastIndex then carries over
//               between calls)
//   bench       a microbenchmark of a regex literal written inside a function against the same
//               literal hoisted to a module constant (method below), for three patterns
//
// Usage: REGEX_TMP=<scratch> node research/corpus/scripts/regex-redos.cjs [--skip-bench | --bench-only]
// Writes out/regex/redos.jsonl and results/regex/redos.json.
"use strict";

const { cpus } = require("node:os");
const { join } = require("node:path");
const { isMainThread, parentPort, Worker } = require("node:worker_threads");

// ── the worker: time one regex on pumped strings ──────────────────────
const timeOnce = (re, s) => {
  const t0 = process.hrtime.bigint();
  re.lastIndex = 0;
  re.exec(s);
  return Number(process.hrtime.bigint() - t0) / 1e6;
};
const pumpJob = (job) => {
  const re = new RegExp(job.pattern, job.flags.replace(/[gy]/g, ""));
  const candidates = [];
  for (const prefix of job.prefixes) {
    for (const suffix of job.suffixes) {
      for (const pump of job.pumps) {
        candidates.push({ prefix, pump, suffix });
      }
    }
  }
  const probeN = job.exponential ? 22 : 2000;
  const scored = candidates
    .map((c) => ({
      ...c,
      t: timeOnce(re, c.prefix + c.pump.repeat(probeN) + c.suffix),
    }))
    .sort((a, b) => b.t - a.t);
  const best = scored[0];
  const sizes = job.exponential
    ? [10, 14, 18, 22, 26, 30, 34]
    : [1000, 2000, 4000, 8000, 16000, 32000, 64000];
  const series = [];
  for (const n of sizes) {
    const s = best.prefix + best.pump.repeat(n) + best.suffix;
    const runs = [timeOnce(re, s), timeOnce(re, s), timeOnce(re, s)].sort(
      (a, b) => a - b
    );
    series.push({ ms: Math.round(runs[1] * 1000) / 1000, n });
    if (runs[1] > 1000) {
      break;
    }
  }
  const pts = series.filter((p) => p.ms >= 1);
  let exponent = null;
  if (pts.length >= 2) {
    const a = pts.at(-2);
    const b = pts.at(-1);
    exponent = job.exponential
      ? Math.round((Math.log2(b.ms / a.ms) / (b.n - a.n)) * 1000) / 1000
      : Math.round((Math.log(b.ms / a.ms) / Math.log(b.n / a.n)) * 100) / 100;
  }
  return {
    best: {
      pump: best.pump,
      prefix: best.prefix.slice(0, 60),
      suffix: best.suffix,
    },
    candidates: candidates.length,
    exponent,
    maxMs: Math.max(...series.map((p) => p.ms)),
    series,
  };
};
if (!isMainThread) {
  parentPort.on("message", (job) => {
    let result;
    try {
      result = pumpJob(job);
    } catch (error) {
      result = { error: String(error?.message ?? error) };
    }
    parentPort.postMessage({ id: job.id, result });
  });
  return;
}

const lib = require("./regex-lib.cjs");
const diff = require("./regex-diff.cjs");

const runPumps = (jobs, { timeoutMs = 30_000, workers = 4 } = {}) =>
  new Promise((resolveAll) => {
    const results = new Map();
    let next = 0;
    let done = 0;
    if (jobs.length === 0) {
      resolveAll(results);
      return;
    }
    const start = () => {
      if (next >= jobs.length) {
        return;
      }
      const w = new Worker(__filename);
      let current = null;
      let timer = null;
      const finish = () => {
        done++;
        if (done === jobs.length) {
          resolveAll(results);
        }
      };
      const feed = () => {
        if (next >= jobs.length) {
          w.terminate();
          return;
        }
        current = jobs[next++];
        timer = setTimeout(() => {
          results.set(current.id, { timeout: true });
          w.terminate();
          finish();
          start();
        }, timeoutMs);
        w.postMessage(current);
      };
      w.on("message", (msg) => {
        clearTimeout(timer);
        results.set(msg.id, msg.result);
        finish();
        feed();
      });
      w.on("error", (error) => {
        clearTimeout(timer);
        results.set(current.id, { error: String(error?.message ?? error) });
        finish();
        start();
      });
      feed();
    };
    for (let i = 0; i < Math.min(workers, jobs.length); i++) {
      start();
    }
  });

const SUFFIXES = ["", "!", "\n", "\u0000", "x", " ", "￿", "\u{1F600}"];
const verdictOf = (r) => {
  if (!r) {
    return "not run";
  }
  if (r.timeout) {
    return "timeout (super-linear or worse)";
  }
  if (r.error) {
    return "error";
  }
  if (r.exponent !== null && r.exponent >= 1.5 && r.maxMs >= 50) {
    return "confirmed super-linear";
  }
  if (r.maxMs >= 50) {
    return "slow but about linear";
  }
  return "no slow input found";
};

// ── microbenchmark ─────────────────────────────────────────────────────
// Each variant is a function compiled once, called N times on the same strings, after a warmup
// of N calls; seven timed runs per variant, alternating, and the median reported. The literal
// variant creates a new RegExp object per call from the literal (V8 compiles the pattern once and
// clones a boilerplate); the hoisted variant reuses one object.
const bench = () => {
  const patterns = [
    {
      flags: "",
      name: "short anchored",
      pattern: "^\\d+$",
      subject: "1234567890",
    },
    {
      flags: "",
      name: "two groups",
      pattern: "(\\w+)=(\\w+)",
      subject: "key=value; other=thing",
    },
    {
      flags: "i",
      name: "long alternation",
      pattern:
        "^\\s*(?:text\\/(?!event-stream(?:[;\\s]|$))[^;\\s]+|application\\/(?:javascript|json|xml|xml-dtd|ecmascript|dart|postscript|rtf|tar|toml|vnd\\.dart|x-sh|x-tar|xhtml\\+xml|x-www-form-urlencoded))(?:[;\\s]|$)",
      subject: "application/json; charset=utf-8",
    },
  ];
  const N = 1_000_000;
  const out = [];
  for (const p of patterns) {
    const lit = String(new RegExp(p.pattern, p.flags));
    // eslint-disable-next-line no-new-func -- this script's own benchmark code, not repo code
    const inside = new Function("s", `return ${lit}.test(s);`);
    // the same, with the new object kept (stored where V8 can't prove it dies), so the allocation
    // can't be optimised away
    // eslint-disable-next-line no-new-func
    const insideKept = new Function(
      "s",
      `const r = ${lit}; globalThis.__regexBenchSink = r; return r.test(s);`
    );
    // eslint-disable-next-line no-new-func
    const hoisted = new Function("s", `return this.test(s);`).bind(
      new RegExp(p.pattern, p.flags)
    );
    const run = (f) => {
      let k = 0;
      const t0 = process.hrtime.bigint();
      for (let i = 0; i < N; i++) {
        if (f(p.subject)) {
          k++;
        }
      }
      return { k, ms: Number(process.hrtime.bigint() - t0) / 1e6 };
    };
    run(inside);
    run(hoisted);
    run(insideKept);
    const a = [];
    const b = [];
    const c = [];
    for (let i = 0; i < 7; i++) {
      a.push(run(inside).ms);
      b.push(run(hoisted).ms);
      c.push(run(insideKept).ms);
    }
    a.sort((x, y) => x - y);
    b.sort((x, y) => x - y);
    c.sort((x, y) => x - y);
    out.push({
      hoistedMs: Math.round(b[3] * 10) / 10,
      insideMs: Math.round(a[3] * 10) / 10,
      name: p.name,
      nsPerCallHoisted: Math.round((b[3] * 1e6) / N),
      nsPerCallInside: Math.round((a[3] * 1e6) / N),
      nsPerCallInsideKept: Math.round((c[3] * 1e6) / N),
      pattern: p.pattern,
      ratio: Math.round((a[3] / b[3]) * 100) / 100,
      spreadHoisted: [Math.round(b[0]), Math.round(b[6])],
      spreadInside: [Math.round(a[0]), Math.round(a[6])],
    });
  }
  return {
    arch: process.arch,
    calls: N,
    cpu: cpus()[0]?.model ?? null,
    method:
      "7 timed runs of N calls per variant after one warmup run each, alternating; median and min/max reported",
    node: process.version,
    results: out,
  };
};

// ── main ───────────────────────────────────────────────────────────────
const main = async () => {
  // --bench-only: rerun the microbenchmark (on an idle machine) and keep the rest of redos.json
  if (lib.flag("bench-only")) {
    const prev = lib.readJson(join(lib.RESULTS_DIR, "redos.json"));
    prev.bench = bench();
    lib.writeJson(join(lib.RESULTS_DIR, "redos.json"), lib.scrubDeep(prev));
    console.log(JSON.stringify(prev.bench, null, 1));
    return;
  }
  const rowsById = new Map();
  for (const name of lib.ALL) {
    for (const r of lib.censusRows(name)) {
      rowsById.set(r.id, r);
    }
  }
  const linterRows = lib.ALL.flatMap((name) =>
    lib.readJsonl(join(lib.OUT_DIR, "linters", `${name}.jsonl`))
  );
  const rules = ["sonarjs/slow-regex", "sonarjs/super-linear-regex"];
  const reported = new Map();
  for (const r of rowsById.values()) {
    for (const m of r.eslint) {
      if (rules.includes(m.rule)) {
        const e = reported.get(r.id) ?? { eslint: [], oxlint: [] };
        e.eslint.push(m.rule);
        reported.set(r.id, e);
      }
    }
  }
  for (const d of linterRows) {
    if (
      d.linter === "oxlint js" &&
      d.mode === "raw" &&
      rules.includes(d.rule) &&
      d.regex
    ) {
      const e = reported.get(d.regex) ?? { eslint: [], oxlint: [] };
      e.oxlint.push(d.rule);
      reported.set(d.regex, e);
    }
  }
  const jobs = [];
  const recs = [];
  for (const [id, who] of reported) {
    const r = rowsById.get(id);
    if (!r || r.pattern === null || r.flags === null) {
      recs.push({ id, unresolved: true, who });
      continue;
    }
    let analysis;
    try {
      analysis = lib.scslre.analyse({ flags: r.flags, source: r.pattern });
    } catch (error) {
      recs.push({ error: String(error.message), id, who });
      continue;
    }
    const reports = analysis.reports.map((x) => ({
      exponential: x.exponential,
      pick: x.character.pick,
      quant: (x.quant ?? x.startQuant)?.raw?.slice(0, 60) ?? null,
      type: x.type,
    }));
    const exponential = reports.some((x) => x.exponential);
    const parsed = lib.parse(r.pattern, r.flags);
    const samples = parsed.ast
      ? diff.generate(parsed.ast, r.flags, diff.rng(diff.hash(r.pattern)), 6)
      : [];
    const pumps = [...new Set(reports.map((x) => x.pick))].slice(0, 3);
    // generic prefixes that don't start a match (so an anchored first alternative fails), then the
    // part of a generated matching string before the pump character
    const prefixes = new Set(["", "x", "a", " ", "!", "0"]);
    for (const s of samples.slice(0, 4)) {
      for (const p of pumps) {
        const k = s.indexOf(p);
        if (k > 0) {
          prefixes.add(s.slice(0, k));
        }
      }
    }
    const rec = {
      exponential,
      flags: r.flags,
      id,
      kind: r.kind,
      line: r.line,
      pattern:
        r.pattern.length > 200 ? `${r.pattern.slice(0, 197)}...` : r.pattern,
      permalink: lib.permalink(r.repo, r.rel, r.line),
      rel: r.rel,
      repo: r.repo,
      reports,
      test: r.test,
      uses: r.uses.map((u) => ({
        fn: u.fnNames?.[0] ?? null,
        kind: u.kind,
        subject: u.subjectText ?? null,
      })),
      who,
    };
    if (pumps.length) {
      jobs.push({
        exponential,
        flags: r.flags,
        id,
        pattern: r.pattern,
        prefixes: [...prefixes].slice(0, 9),
        pumps,
        suffixes: SUFFIXES,
      });
    }
    recs.push(rec);
  }
  console.log(`pumping ${jobs.length} regexes`);
  const results = await runPumps(jobs, {
    timeoutMs: 60_000,
    workers: Math.max(2, Math.min(6, cpus().length - 4)),
  });
  for (const rec of recs) {
    const res = results.get(rec.id);
    if (res) {
      rec.pump = res;
      rec.verdict = verdictOf(res);
    } else if (!rec.unresolved && !rec.error) {
      rec.verdict = "no pump character";
    }
  }
  // hoisting
  const hoist = [];
  for (const d of linterRows) {
    if (d.mode !== "raw" || !d.regex) {
      continue;
    }
    if (
      d.rule === "performance/useTopLevelRegex" ||
      d.rule === "react-doctor/js-hoist-regexp"
    ) {
      const r = rowsById.get(d.regex);
      if (!r) {
        continue;
      }
      const gy = typeof r.flags === "string" && /[gy]/.test(r.flags);
      const stateful = r.uses.some(
        (u) => u.kind === "test" || u.kind === "exec"
      );
      hoist.push({
        gy,
        id: r.id,
        inIterationCallback: Boolean(r.location.iterationCallback),
        inLoop: r.location.inLoop,
        linter: d.linter,
        repo: r.repo,
        rule: d.rule,
        statefulIfHoisted: gy && stateful,
        test: r.test,
        uses: r.uses.map((u) => u.kind).join(","),
      });
    }
  }
  // the census's own view: regexes created in a loop or a per-element callback
  const loops = { inIterationCallback: 0, inLoop: 0, inLoopGY: 0, regexes: 0 };
  for (const r of rowsById.values()) {
    if (r.test || lib.setOf(r.repo) === "dogfood") {
      continue;
    }
    loops.regexes++;
    if (r.location.inLoop) {
      loops.inLoop++;
      if (typeof r.flags === "string" && /[gy]/.test(r.flags)) {
        loops.inLoopGY++;
      }
    }
    if (r.location.iterationCallback) {
      loops.inIterationCallback++;
    }
  }
  const ext = (x) => lib.setOf(x.repo) !== "dogfood";
  const summary = {
    bench: lib.flag("skip-bench") ? null : bench(),
    generated: new Date().toISOString(),
    hoisting: {
      byRule: lib.countBy(
        hoist.filter((h) => ext(h) && !h.test),
        (h) => `${h.linter}:${h.rule}`
      ),
      inIterationCallback: hoist.filter(
        (h) => ext(h) && !h.test && h.inIterationCallback
      ).length,
      inLoop: hoist.filter((h) => ext(h) && !h.test && h.inLoop).length,
      loopsInCensus: loops,
      reports: hoist.filter((h) => ext(h) && !h.test).length,
      statefulIfHoisted: hoist
        .filter((h) => ext(h) && !h.test && h.statefulIfHoisted)
        .map((h) => ({ id: h.id, uses: h.uses })),
      withGY: hoist.filter((h) => ext(h) && !h.test && h.gy).length,
    },
    reports: {
      agreement: lib.countBy(
        recs.filter(ext),
        (r) =>
          `eslint ${r.who.eslint.join("+") || "-"} | oxlint ${r.who.oxlint.join("+") || "-"}`
      ),
      byRepo: lib.countBy(
        recs.filter((r) => ext(r) && !r.test),
        (r) => r.repo
      ),
      exponential: recs.filter((r) => ext(r) && r.exponential).length,
      regexes: recs.filter(ext).length,
      source: recs.filter((r) => ext(r) && !r.test).length,
      tests: recs.filter((r) => ext(r) && r.test).length,
      types: lib.countBy(
        recs.filter((r) => ext(r) && !r.test).flatMap((r) => r.reports ?? []),
        (x) => x.type
      ),
      verdicts: lib.countBy(
        recs.filter((r) => ext(r) && !r.test),
        (r) => r.verdict
      ),
      verdictsTests: lib.countBy(
        recs.filter((r) => ext(r) && r.test),
        (r) => r.verdict
      ),
    },
    tools: lib.toolVersions(),
  };
  summary.examples = {
    confirmed: recs
      .filter(
        (r) => ext(r) && !r.test && r.verdict === "confirmed super-linear"
      )
      .sort((a, b) => (b.pump?.maxMs ?? 0) - (a.pump?.maxMs ?? 0))
      .slice(0, 25)
      .map((r) => ({
        best: r.pump.best,
        exponent: r.pump.exponent,
        maxMs: r.pump.maxMs,
        n: r.pump.series.at(-1).n,
        pattern: r.pattern,
        permalink: r.permalink,
        uses: r.uses,
      })),
    notFound: recs
      .filter((r) => ext(r) && !r.test && r.verdict === "no slow input found")
      .slice(0, 15)
      .map((r) => ({
        pattern: r.pattern,
        permalink: r.permalink,
        reports: r.reports,
      })),
  };
  lib.writeJsonl(join(lib.OUT_DIR, "redos.jsonl"), lib.scrubDeep(recs));
  lib.writeJson(join(lib.RESULTS_DIR, "redos.json"), lib.scrubDeep(summary));
  console.log(JSON.stringify(summary.reports, null, 1));
  console.log(
    JSON.stringify(
      {
        ...summary.hoisting,
        statefulIfHoisted: summary.hoisting.statefulIfHoisted.length,
      },
      null,
      1
    )
  );
  console.log(JSON.stringify(summary.bench, null, 1));
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
