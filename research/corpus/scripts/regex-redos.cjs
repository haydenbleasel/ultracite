// ReDoS and performance: which of the corpus's regexes run in super-linear time on some string,
// and what hoisting regexes (Biome's useTopLevelRegex, react-doctor's js-hoist-regexp) would change.
//
//   pump        a dynamic check on a copy of every resolved regex with an unbounded quantifier (`*`,
//               `+`, `{n,}`; without one, the time is bounded by a constant factor), in a worker
//               thread with a hard timeout. No static analyser picks the regexes or the strings.
//               Each candidate string is a prefix, a pump repeated to a length n and a suffix that
//               tends to make the match fail. The pumps come from the pattern's syntax tree:
//               characters that the parts under an unbounded quantifier accept (one per set of
//               parts, the ones most parts share first), strings generated from each quantified
//               element, and the text in front of a quantifier, alone and with its element (so
//               `<!--` is repeated for `/<!--[^]*?-->/`). The prefixes are a few generic ones and
//               that same text; the suffixes are generic ones and characters the pattern's negated
//               classes leave out. Candidates are timed at growing n and dropped as others prove
//               slower; the slowest is timed (the fastest of three, so other work on the machine
//               counts for less) at doubling n from 125 until a run takes over a quarter of a
//               second, and the growth exponent is fitted over the last three sizes that take a
//               millisecond or more. "Super-linear" is an exponent of at least 1.5 and a slowest run
//               of at least 50 ms; from 2.5 it's "cubic or worse". "Exponential" is over 20 ms on 24
//               characters, or on 24 repeats of a longer pump, with a steeper slope there than a
//               polynomial can have (its degree is at most the number of unbounded quantifiers plus
//               one, for the start position). Not finding a slow input doesn't prove a regex is
//               linear: the candidates are heuristics. The script first runs the test on regexes
//               whose growth is known and stops if it gets one wrong.
//   sample      twelve of the source regexes the pump test calls super-linear, seeded, one repo at a
//               time, for reading by hand: can the string be long, and who controls it
//               (results/regex/redos-sample.json, frozen; the labels are a hand input there)
//   checks      the same test on the regexes the corpus's ReDoS fixes removed (history.json) and on
//               the ones under a `regexp/no-super-linear-*` disable comment (markers.json); and VS
//               Code's hsl() regex timed on a string its color computer passes to it
//   hoisting    every useTopLevelRegex and js-hoist-regexp report joined to its regex: in a loop or
//               an iteration callback, and whether hoisting it as a module constant would create a
//               reused `g`/`y` regex used with `test` or `exec` (lastIndex then carries over
//               between calls)
//   bench       a microbenchmark of a regex literal written inside a function against the same
//               literal hoisted to a module constant (method below), for three patterns
//
// Usage: REGEX_TMP=<scratch> node research/corpus/scripts/regex-redos.cjs
//          [--skip-bench | --bench-only | --pump-only | --checks-only | --sample]
// Writes out/regex/redos.jsonl and results/regex/redos.json. The --…-only flags measure one part and
// keep the rest of redos.json (--pump-only runs the checks too); --sample draws the sample if it isn't
// there and prints its code to out/regex/redos-worksheet.md.
"use strict";

const { cpus } = require("node:os");
const { join } = require("node:path");
const { isMainThread, parentPort, Worker } = require("node:worker_threads");

// ── the worker: time one regex on pumped strings ──────────────────────
const timeOnce = (re, s) => {
  const t0 = process.hrtime.bigint();
  re.lastIndex = 0;
  try {
    re.exec(s);
  } catch {
    // V8 throws a RangeError when the backtrack stack is full; the time up to there still counts
  }
  return Number(process.hrtime.bigint() - t0) / 1e6;
};
const pumpJob = (job) => {
  const re = new RegExp(job.pattern, job.flags.replace(/[gy]/g, ""));
  // n is the length of the pumped part, so a longer pump doesn't look slower for being longer
  const textOf = (c, n) =>
    c.prefix + c.pump.repeat(Math.ceil(n / c.pump.length)) + c.suffix;
  const fastest = (c, n) => {
    const s = textOf(c, n);
    return Math.min(timeOnce(re, s), timeOnce(re, s), timeOnce(re, s));
  };
  let pool = [];
  for (const prefix of job.prefixes) {
    for (const suffix of job.suffixes) {
      for (const pump of job.pumps) {
        pool.push({ prefix, pump, suffix });
      }
    }
  }
  const candidates = pool.length;
  // the slowest first; one that takes over half a second is slow enough to stop looking
  const rank = (sizeOf, time) => {
    const timed = [];
    for (const c of pool) {
      timed.push({ ...c, t: time(c, sizeOf(c)) });
      if (timed.at(-1).t > 500) {
        break;
      }
    }
    pool = timed.sort((a, b) => b.t - a.t);
    return pool[0].t;
  };
  const once = (c, n) => timeOnce(re, textOf(c, n));
  // V8 interprets a pattern on its first run and compiles it after
  once(pool[0], 1);
  const everything = pool;
  // slow at a length where a polynomial can't be: by characters, then by repeats of a longer pump
  const chars = (n) => () => n;
  const repeats = (n) => (c) => n * c.pump.length;
  const explodes = (steps) => {
    for (const [sizeOf, keep] of steps) {
      if (rank(sizeOf, once) > 20 && fastest(pool[0], sizeOf(pool[0])) > 20) {
        return sizeOf(pool[0]);
      }
      pool = pool.slice(0, keep);
    }
    return null;
  };
  let slowAt = explodes([
    [chars(12), 100],
    [chars(18), 10],
    [chars(24), 10],
  ]);
  if (!slowAt) {
    pool = everything.filter((c) => c.pump.length > 1);
    slowAt =
      pool.length > 0
        ? explodes([
            [repeats(8), 100],
            [repeats(12), 20],
            [repeats(16), 10],
            [repeats(20), 10],
            [repeats(24), 10],
          ])
        : null;
  }
  // the slope between two sizes on log-log axes: the degree of a polynomial
  const slope = (a, b) => Math.log(b.ms / a.ms) / Math.log(b.n / a.n);
  const timeSeries = (c, sizes) => {
    const series = [];
    for (const n of sizes) {
      const ms = fastest(c, n);
      series.push({ ms: Math.round(ms * 1000) / 1000, n });
      if (ms > 250) {
        break;
      }
    }
    return { pts: series.filter((x) => x.ms >= 1).slice(-3), series };
  };
  let exponential = false;
  let timed = null;
  if (slowAt) {
    const unit = pool[0].pump.length;
    const first = Math.max(unit, Math.ceil(slowAt / 3 / unit) * unit);
    const sizes = Array.from({ length: 40 }, (_, i) => first + i * unit);
    timed = timeSeries(pool[0], sizes);
    exponential =
      timed.pts.length >= 2 &&
      slope(timed.pts[0], timed.pts.at(-1)) > job.quantifiers + 1;
  }
  if (!timed) {
    pool = everything;
    if (rank(chars(200), fastest) < 5) {
      pool = pool.slice(0, 40);
      if (rank(chars(1500), fastest) < 100) {
        pool = pool.slice(0, 10);
        rank(chars(3000), fastest);
      }
    }
    timed = timeSeries(
      pool[0],
      [125, 250, 500, 1000, 2000, 4000, 8000, 16_000, 32_000, 64_000, 128_000]
    );
  }
  const [best] = pool;
  const { pts, series } = timed;
  let exponent = null;
  if (pts.length >= 2) {
    const [x] = pts;
    const y = pts.at(-1);
    exponent = exponential
      ? Math.round((Math.log2(y.ms / x.ms) / (y.n - x.n)) * 1000) / 1000
      : Math.round(slope(x, y) * 100) / 100;
  }
  return {
    best: {
      prefix: best.prefix.slice(0, 60),
      pump: best.pump,
      suffix: best.suffix,
    },
    candidates,
    exponent,
    exponential,
    maxMs: Math.max(...series.map((x) => x.ms)),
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
const PREFIXES = ["", "x", "a", " ", "!", "0", "\n"];
const LINEAR = "no slow input found";
const verdictOf = (r) => {
  if (!r) {
    return "not run";
  }
  if (r.timeout) {
    return "timeout";
  }
  if (r.error) {
    return "error";
  }
  if (r.exponential) {
    return "exponential";
  }
  if (r.exponent !== null && r.exponent >= 1.5 && r.maxMs >= 50) {
    return r.exponent >= 2.5 ? "cubic or worse" : "quadratic";
  }
  return LINEAR;
};
const SUPER_LINEAR = new Set(["quadratic", "cubic or worse", "exponential"]);

// The candidate strings for one regex, from its syntax tree; null without an unbounded quantifier.
const candidatesFor = (pattern, flags) => {
  const { ast } = lib.parse(pattern, flags);
  if (!ast) {
    return null;
  }
  const quantifiers = [];
  lib.regexpp.visitRegExpAST(ast, {
    onQuantifierEnter(n) {
      if (n.max === Number.POSITIVE_INFINITY) {
        quantifiers.push(n);
      }
    },
  });
  if (quantifiers.length === 0) {
    return null;
  }
  const random = diff.rng(diff.hash(`${pattern}/${flags}`));
  const generate = (node, count) => diff.generate(node, flags, random, count);
  // which characters each character, class and set under an unbounded quantifier accepts
  const accepts = [];
  const leaf = (n) => {
    const inClass = /Class(?:Range)?$/.test(n.parent.type);
    if (
      !inClass &&
      quantifiers.some((q) => q.start <= n.start && n.end <= q.end)
    ) {
      const re = new RegExp(`^(?:${n.raw})$`, flags.replace(/[gy]/g, ""));
      accepts.push(diff.POOL.filter((c) => re.test(c)));
    }
  };
  lib.regexpp.visitRegExpAST(ast, {
    onCharacterClassEnter: leaf,
    onCharacterEnter: leaf,
    onCharacterSetEnter: leaf,
  });
  const bySet = new Map();
  for (const c of diff.POOL) {
    const set = accepts.flatMap((xs, i) => (xs.includes(c) ? [i] : []));
    if (set.length > 0 && !bySet.has(set.join(","))) {
      bySet.set(set.join(","), { c, n: set.length });
    }
  }
  const shared = [...bySet.values()].sort((a, b) => b.n - a.n).map((x) => x.c);
  const pumps = new Set(shared.slice(0, 8));
  const prefixes = new Set(PREFIXES);
  for (const q of quantifiers.slice(0, 12)) {
    // what comes before the quantifier, in every alternative it's nested in
    const before = [];
    for (let n = q; n.parent; n = n.parent) {
      if (n.parent.type === "Alternative") {
        before.unshift(
          ...n.parent.elements.slice(0, n.parent.elements.indexOf(n))
        );
      }
    }
    const heads = generate({ elements: before, type: "Alternative" }, 2);
    for (const head of heads) {
      if (head && prefixes.size < 14) {
        prefixes.add(head);
      }
    }
    const alternatives = q.element.alternatives ?? [];
    const bodies = [
      ...generate(q.element, 2),
      ...(alternatives.length > 1
        ? alternatives.slice(0, 6).flatMap((a) => generate(a, 1))
        : []),
    ];
    for (const s of [...bodies, ...heads, `${heads[0]}${bodies[0]}`]) {
      if (s && pumps.size < 20) {
        pumps.add(s);
      }
    }
  }
  // a character that a negated class leaves out often ends a match (the quote in `"[^"]*$`)
  const excluded = new Set();
  lib.regexpp.visitRegExpAST(ast, {
    onCharacterEnter(n) {
      if (n.parent.type === "CharacterClass" && n.parent.negate) {
        excluded.add(String.fromCodePoint(n.value));
      }
    },
  });
  const suffixes = new Set([...SUFFIXES, ...[...excluded].slice(0, 3)]);
  return pumps.size === 0
    ? null
    : {
        prefixes: [...prefixes],
        pumps: [...pumps],
        quantifiers: quantifiers.length,
        suffixes: [...suffixes],
      };
};

// Regexes whose growth is known, run before the corpus.
const CONTROLS = [
  [String.raw`^(a+)+$`, "", "exponential"],
  [String.raw`^(?:\w|\d)+-$`, "", "exponential"],
  [String.raw`\s+$`, "", "quadratic"],
  [String.raw`\s*,\s*`, "", "quadratic"],
  [String.raw`(\d+)-(\d+)`, "g", "quadratic"],
  [String.raw`<!--[\s\S]*?-->`, "", "quadratic"],
  [String.raw`^\S*\w*\d*x$`, "", "cubic or worse"],
  [String.raw`;(?=(?:(?:[^"]*"){2})*[^"]*$)`, "", "quadratic"],
  [String.raw`^(?:a+;|"[^"]*"|\/\*[^]*?\*\/|\s)*$`, "", "exponential"],
  [String.raw`(.*)(.*)(.*)(.*)(.*)x`, "", "cubic or worse"],
  [String.raw`^\d+$`, "", LINEAR],
  [String.raw`^[^:]+:\s*\w+$`, "", LINEAR],
  [String.raw`"[^"\n]"`, "", null],
  [String.raw`[a-z]+`, "gi", LINEAR],
];
const WORKERS = 2;
const pumpAll = async (rows) => {
  const jobs = [];
  const untested = new Set();
  for (const r of rows) {
    const c = candidatesFor(r.pattern, r.flags);
    if (c) {
      jobs.push({ ...c, flags: r.flags, id: r.id, pattern: r.pattern });
    } else {
      untested.add(r.id);
    }
  }
  const results = await runPumps(jobs, { timeoutMs: 60_000, workers: WORKERS });
  return { results, untested };
};
const checkControls = async () => {
  const rows = CONTROLS.map(([pattern, flags], id) => ({ flags, id, pattern }));
  const { results, untested } = await pumpAll(rows);
  const wrong = CONTROLS.flatMap(([pattern, , want], id) => {
    const got = untested.has(id) ? null : verdictOf(results.get(id));
    return got === want ? [] : [`${pattern}: ${got}, expected ${want}`];
  });
  if (wrong.length > 0) {
    throw new Error(`the pump test is wrong about ${wrong.join("; ")}`);
  }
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

// ── the hand-read sample ───────────────────────────────────────────────
const SAMPLE_JSON = join(lib.RESULTS_DIR, "redos-sample.json");
const SAMPLE_N = 12;
const SAMPLE_SEED = 20_261_224;
const drawSample = (recs) => {
  const random = diff.rng(SAMPLE_SEED);
  const shuffle = (xs) => {
    const a = [...xs];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const pool = recs
    .filter((r) => isExternal(r) && !r.test && SUPER_LINEAR.has(r.verdict))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  const byRepo = new Map();
  for (const r of shuffle(pool)) {
    byRepo.set(r.repo, [...(byRepo.get(r.repo) ?? []), r]);
  }
  const order = shuffle([...byRepo.keys()].sort());
  const picked = [];
  while (picked.length < Math.min(SAMPLE_N, pool.length)) {
    for (const repo of order) {
      const next = byRepo.get(repo).shift();
      if (next && picked.length < SAMPLE_N) {
        picked.push(next);
      }
    }
  }
  return {
    codebook:
      "input: real (a string of any length that someone other than the developer controls) | bounded (the string is trusted, short, or its length is limited where it's read) | unknown",
    generated: new Date().toISOString(),
    items: picked.map((r) => ({
      id: r.id,
      input: null,
      notes: null,
      pattern: r.pattern,
      permalink: r.permalink,
      verdict: r.verdict,
    })),
    population: pool.length,
    seed: SAMPLE_SEED,
  };
};
const sampleWorksheet = (sample, rowsById) =>
  sample.items
    .map((item) => {
      const r = rowsById.get(item.id);
      const text = lib
        .readFileSync(join(lib.getRepo(r.repo).root, r.rel), "utf8")
        .split("\n");
      const from = Math.max(0, r.line - 16);
      return [
        `## ${item.id}`,
        "",
        `- ${item.permalink}`,
        `- ${item.verdict}; uses: ${r.uses.map((u) => `${u.kind}(${u.subjectText ?? ""}) at ${u.line}`).join(", ")}`,
        "",
        "```ts",
        ...text
          .slice(from, r.line + 14)
          .map((l, i) => `${String(from + i + 1).padStart(5)} | ${l}`),
        "```",
        "",
      ].join("\n");
    })
    .join("\n");

// ── main ───────────────────────────────────────────────────────────────
const isExternal = (x) => lib.setOf(x.repo) !== "dogfood";
const REDOS_JSON = join(lib.RESULTS_DIR, "redos.json");
const pumpCorpus = async (rowsById) => {
  await checkControls();
  const rows = [...rowsById.values()].filter(
    (r) => r.pattern !== null && r.flags !== null
  );
  const { results, untested } = await pumpAll(rows);
  const recs = rows
    .filter((r) => !untested.has(r.id))
    .map((r) => ({
      flags: r.flags,
      id: r.id,
      kind: r.kind,
      line: r.line,
      pattern:
        r.pattern.length > 200 ? `${r.pattern.slice(0, 197)}...` : r.pattern,
      permalink: lib.permalink(r.repo, r.rel, r.line),
      pump: results.get(r.id),
      rel: r.rel,
      repo: r.repo,
      test: r.test,
      uses: r.uses.map((u) => ({
        fn: u.fnNames?.[0] ?? null,
        kind: u.kind,
        subject: u.subjectText ?? null,
      })),
      verdict: verdictOf(results.get(r.id)),
    }));
  const part = (keep) => {
    const xs = recs.filter(keep);
    const slow = xs.filter((r) => SUPER_LINEAR.has(r.verdict));
    return {
      byRepo: lib.countBy(slow, (r) => r.repo),
      regexes: [...rowsById.values()].filter(keep).length,
      resolved: rows.filter(keep).length,
      superLinear: slow.length,
      verdicts: lib.countBy(xs, (r) => r.verdict),
      withUnboundedQuantifier: xs.length,
    };
  };
  const pump = {
    controls: CONTROLS.map(([pattern, flags, want]) => ({
      flags,
      pattern,
      verdict: want ?? "no unbounded quantifier",
    })),
    cpu: cpus()[0]?.model ?? null,
    generated: new Date().toISOString(),
    node: process.version,
    source: part((r) => isExternal(r) && !r.test),
    tests: part((r) => isExternal(r) && r.test),
    ultracite: part((r) => !isExternal(r)),
    v8: process.versions.v8,
  };
  const examples = recs
    .filter((r) => isExternal(r) && !r.test && SUPER_LINEAR.has(r.verdict))
    .sort((a, b) => b.pump.exponent - a.pump.exponent || (a.id < b.id ? -1 : 1))
    .map((r) => ({
      best: r.pump.best,
      exponent: r.pump.exponent,
      flags: r.flags,
      id: r.id,
      maxMs: r.pump.maxMs,
      n: r.pump.series.at(-1).n,
      pattern: r.pattern,
      permalink: r.permalink,
      uses: r.uses,
      verdict: r.verdict,
    }));
  lib.writeJsonl(join(lib.OUT_DIR, "redos.jsonl"), lib.scrubDeep(recs));
  return { examples, pump };
};
const HSL = {
  id: "vscode:src/vs/editor/common/languages/defaultDocumentColorsComputer.ts",
  line: 126,
};
const runChecks = async (rowsById) => {
  const { bugs } = lib.readJson(join(lib.RESULTS_DIR, "history.json"));
  const fixes = bugs.filter((b) => b.kind === "redos");
  const removed = fixes.flatMap((b, i) => {
    const seen = new Map(
      b.check.regexes
        .filter((r) => r.pattern !== null && r.flags !== null)
        .map((r) => [`${r.pattern}/${r.flags}`, r])
    );
    return [...seen.values()].map((r, j) => ({
      fix: i,
      flags: r.flags,
      id: `${i}:${j}`,
      pattern: r.pattern,
    }));
  });
  const { repos } = lib.readJson(join(lib.RESULTS_DIR, "markers.json"));
  const disabled = Object.values(repos)
    .flatMap((x) => x.directives ?? [])
    .filter((d) => d.rules.some((r) => r.startsWith("regexp/no-super-linear-")))
    .flatMap((d) => d.regexes.map((r) => rowsById.get(r.id)))
    .filter(Boolean);
  const { results, untested } = await pumpAll([...removed, ...disabled]);
  const verdict = (id) =>
    untested.has(id) ? "no unbounded quantifier" : verdictOf(results.get(id));
  const hsl = [...rowsById.values()].find(
    (r) => r.id.startsWith(HSL.id) && r.line === HSL.line
  );
  const text = (n) => `(1${" ".repeat(n)})`;
  const re = new RegExp(hsl.pattern, hsl.flags);
  return {
    disabled: disabled.map((r) => ({
      id: r.id,
      pattern: r.pattern,
      verdict: verdict(r.id),
    })),
    fixes: fixes.map((b, i) => {
      const own = removed.filter((r) => r.fix === i);
      return {
        date: b.date,
        regexes: own.length,
        repo: b.repo,
        sha: b.sha,
        superLinear: own
          .filter((r) => SUPER_LINEAR.has(verdict(r.id)))
          .map((r) => ({ pattern: r.pattern, verdict: verdict(r.id) })),
      };
    }),
    hsl: {
      input: 'the part in parentheses of "hsl(1" + n spaces + ")"',
      permalink: lib.permalink(hsl.repo, hsl.rel, hsl.line),
      series: [5000, 10_000, 20_000, 40_000].map((n) => ({
        ms:
          Math.round(
            Math.min(...[0, 0, 0].map(() => timeOnce(re, text(n)))) * 10
          ) / 10,
        n,
      })),
    },
  };
};
const main = async () => {
  // --bench-only: rerun the microbenchmark (on an idle machine) and keep the rest of redos.json
  if (lib.flag("bench-only")) {
    const prev = lib.readJson(REDOS_JSON);
    prev.bench = bench();
    lib.writeJson(REDOS_JSON, lib.scrubDeep(prev));
    console.log(JSON.stringify(prev.bench, null, 1));
    return;
  }
  const rowsById = new Map();
  for (const name of lib.ALL) {
    for (const r of lib.censusRows(name)) {
      rowsById.set(r.id, r);
    }
  }
  if (lib.flag("sample")) {
    let sample = lib.readJson(SAMPLE_JSON);
    if (!sample) {
      sample = drawSample(lib.readJsonl(join(lib.OUT_DIR, "redos.jsonl")));
      lib.writeJson(SAMPLE_JSON, lib.scrubDeep(sample));
    }
    lib.writeFileSync(
      join(lib.OUT_DIR, "redos-worksheet.md"),
      lib.scrub(sampleWorksheet(sample, rowsById))
    );
    console.log(`${sample.items.length} of ${sample.population} regexes`);
    return;
  }
  if (lib.flag("checks-only")) {
    await checkControls();
    const prev = lib.readJson(REDOS_JSON);
    prev.checks = await runChecks(rowsById);
    lib.writeJson(REDOS_JSON, lib.scrubDeep(prev));
    console.log(JSON.stringify(prev.checks, null, 1));
    return;
  }
  const slow = await pumpCorpus(rowsById);
  console.log(JSON.stringify(slow.pump, null, 1));
  const checks = await runChecks(rowsById);
  if (lib.flag("pump-only")) {
    const prev = lib.readJson(REDOS_JSON);
    lib.writeJson(
      REDOS_JSON,
      lib.scrubDeep({
        bench: prev.bench,
        checks,
        generated: prev.generated,
        hoisting: prev.hoisting,
        pump: slow.pump,
        superLinear: slow.examples,
        tools: prev.tools,
      })
    );
    return;
  }
  const linterRows = lib.ALL.flatMap((name) =>
    lib.readJsonl(join(lib.OUT_DIR, "linters", `${name}.jsonl`))
  );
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
  const inSource = (h) => isExternal(h) && !h.test;
  const summary = {
    bench: lib.flag("skip-bench") ? null : bench(),
    checks,
    generated: new Date().toISOString(),
    hoisting: {
      byRule: lib.countBy(
        hoist.filter(inSource),
        (h) => `${h.linter}:${h.rule}`
      ),
      inIterationCallback: hoist.filter(
        (h) => inSource(h) && h.inIterationCallback
      ).length,
      inLoop: hoist.filter((h) => inSource(h) && h.inLoop).length,
      loopsInCensus: loops,
      reports: hoist.filter(inSource).length,
      statefulIfHoisted: hoist
        .filter((h) => inSource(h) && h.statefulIfHoisted)
        .map((h) => ({ id: h.id, uses: h.uses })),
      withGY: hoist.filter((h) => inSource(h) && h.gy).length,
    },
    pump: slow.pump,
    superLinear: slow.examples,
    tools: lib.toolVersions(),
  };
  lib.writeJson(REDOS_JSON, lib.scrubDeep(summary));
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
