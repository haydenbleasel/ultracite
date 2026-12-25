// The differential test: does a regex match differently after an edit (adding `u` or `v`, removing
// an escape, naming or de-capturing a group)? Runs both versions on the same strings and compares
// what code can observe: the first match from position 0 (index, every capture, the groups object),
// every match a global scan finds, and `split`'s output.
//
// The strings come in three sets:
//   repo    taken from the repo itself: string literals the code tests the regex against, and string
//           arguments of calls to the function the regex sits in (regex-census.cjs collects them)
//   plain   generated from the pattern's own syntax tree (regexpp): characters, class members and
//           ranges, quantifier counts, alternatives, so most of them match
//   edge    the plain strings with Unicode edge cases put in: astral characters, an emoji ZWJ
//           sequence, a flag, a combining mark, lone surrogates, characters whose case folding
//           differs between `i` and `iu` (the Kelvin sign, the long s, …), and those on their own
//
// Only regexes copied out of the files run, on these generated strings, in worker threads with a
// hard timeout per regex (a pattern that backtracks badly on a generated string is recorded as a
// timeout, not waited for). Nothing from a clone is loaded.
"use strict";

const { isMainThread, parentPort, Worker } = require("node:worker_threads");

const EDGE = [
  ["astral", "\u{1F600}"],
  ["astral", "\u{1D400}"],
  ["astral", "\u{20BB7}"],
  ["astral", "\u{10400}"],
  ["astral", "\u{10428}"],
  ["emoji ZWJ", "\u{1F468}‍\u{1F469}‍\u{1F467}"],
  ["emoji flag", "\u{1F1EF}\u{1F1F5}"],
  ["combining mark", "é"],
  ["lone surrogate", "\uD83D"],
  ["lone surrogate", "\uDE00"],
  ["case fold", "K"],
  ["case fold", "ſ"],
  ["case fold", "Ω"],
  ["case fold", "Å"],
  ["case fold", "ẞ"],
  ["case fold", "ß"],
  ["case fold", "İ"],
  ["case fold", "ı"],
  ["case fold", "ς"],
  ["case fold", "ﬀ"],
  ["other", " "],
  ["other", " "],
  ["other", "﻿"],
];
// Characters to try for classes and sets (each tested against the class itself).
const POOL = [
  ..."abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789",
  ..." \t\n\r\f\v",
  ..."!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~",
  "é",
  "ü",
  "中",
  " ",
  "ж",
  "\u{1F600}",
];
const MAX_LEN = 60;

// A small deterministic PRNG (mulberry32), seeded per regex.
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
const hash = (s) => {
  let h = 2_166_136_261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16_777_619);
  }
  return h >>> 0;
};
const baseFlags = (flags) => flags.replace(/[gy]/g, "");

// Strings generated from a regexpp AST.
const generate = (ast, flags, random, count) => {
  const unicode = /[uv]/.test(flags);
  const classCache = new Map();
  const membersOf = (node) => {
    if (classCache.has(node)) {
      return classCache.get(node);
    }
    let members = [];
    try {
      const re = new RegExp(`^(?:${node.raw})$`, baseFlags(flags));
      members = POOL.filter((c) => re.test(c));
    } catch {
      members = [];
    }
    classCache.set(node, members);
    return members;
  };
  const pick = (xs) => xs[Math.floor(random() * xs.length)];
  const one = (node, groups) => {
    switch (node.type) {
      case "Pattern":
      case "Group":
      case "CapturingGroup": {
        if (node.alternatives.length === 0) {
          return "";
        }
        const text = one(pick(node.alternatives), groups);
        if (node.type === "CapturingGroup") {
          groups.set(node, text);
          if (node.name) {
            groups.set(node.name, text);
          }
        }
        return text;
      }
      case "Alternative":
        return node.elements.map((e) => one(e, groups)).join("");
      case "Character":
        return unicode
          ? String.fromCodePoint(node.value)
          : String.fromCharCode(node.value);
      case "CharacterSet":
      case "CharacterClass":
      case "ExpressionCharacterClass": {
        const members = membersOf(node);
        return members.length ? pick(members) : "";
      }
      case "Quantifier": {
        const max = Number.isFinite(node.max) ? node.max : node.min + 3;
        const n = Math.min(max, node.min + Math.floor(random() * 3));
        let s = "";
        for (let i = 0; i < Math.min(n, 12) && s.length < MAX_LEN; i++) {
          s += one(node.element, groups);
        }
        return s;
      }
      case "Backreference": {
        const ref = node.resolved;
        const r = Array.isArray(ref) ? ref[0] : ref;
        return groups.get(r) ?? "";
      }
      default:
        return "";
    }
  };
  const out = new Set();
  for (let i = 0; i < count * 3 && out.size < count; i++) {
    const s = one(ast, new Map());
    if (s.length <= MAX_LEN * 2) {
      out.add(s);
    }
  }
  return [...out];
};

// Case-fold siblings of the characters in a string (characters that match under `iu` but not `i`,
// or the other way round).
const SIBLING_CANDIDATES = [
  ..."kKsSKſΩωΩÅåÅẞßİıiIςσΣﬀµμΜṡẛ",
  "\u{10400}",
  "\u{10428}",
];
const siblingsOf = (c) => {
  const esc = c.replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&");
  let a;
  let b;
  try {
    a = new RegExp(`^${esc}$`, "i");
    b = new RegExp(`^${esc}$`, "iu");
  } catch {
    return [];
  }
  return SIBLING_CANDIDATES.filter((x) => x !== c && (a.test(x) || b.test(x)));
};

// Every input for one regex, by set.
const inputsFor = (parsedAst, pattern, flags, repo) => {
  const random = rng(hash(`${pattern}/${flags}`));
  const plain = parsedAst ? generate(parsedAst, flags, random, 24) : [];
  plain.push("", "a", "abc", "Hello, world!", "foo-bar_baz 123", "a/b/c?x=1#y");
  const edge = new Set();
  for (const [, e] of EDGE) {
    edge.add(e);
    edge.add(e + e);
    edge.add(`a${e}b`);
  }
  for (const s of plain.slice(0, 14)) {
    const chars = [...s];
    for (const [, e] of EDGE) {
      edge.add(s + e);
      edge.add(e + s);
      if (chars.length > 1) {
        const mid = Math.floor(chars.length / 2);
        edge.add([...chars.slice(0, mid), e, ...chars.slice(mid)].join(""));
      }
    }
    // each of the first characters replaced by an edge character or a case-fold sibling
    chars.slice(0, 8).forEach((c, i) => {
      for (const e of ["\u{1F600}", "\uD83D", "\uDE00", "K", "ſ"]) {
        edge.add([...chars.slice(0, i), e, ...chars.slice(i + 1)].join(""));
      }
      for (const sib of siblingsOf(c)) {
        edge.add([...chars.slice(0, i), sib, ...chars.slice(i + 1)].join(""));
      }
    });
  }
  return {
    edge: [...edge].filter((s) => !plain.includes(s)),
    plain: [...new Set(plain)],
    repo: [...new Set(repo ?? [])].slice(0, 300),
  };
};
// What code can observe from a regex on one string.
const observe = (re, s) => {
  re.lastIndex = 0;
  const m = re.exec(s);
  const first = m
    ? [
        m.index,
        ...m.map((x) => (x === undefined ? null : x)),
        m.groups ? JSON.stringify(m.groups) : null,
      ]
    : null;
  const all = [];
  const g = new RegExp(
    re.source,
    re.flags.includes("g") ? re.flags : `${re.flags}g`
  );
  let k = 0;
  for (const x of s.matchAll(g)) {
    all.push([x.index, x[0]]);
    if (++k >= 30) {
      break;
    }
  }
  re.lastIndex = 0;
  const parts = s.split(re).slice(0, 30);
  return JSON.stringify([first, all, parts]);
};
// What one use of the regex in the code observes: `test`'s boolean, a replacement with a static
// string, `split`'s parts, `search`'s index. Anything else (match/exec results, callbacks) is the
// full observation.
const observeUse = (re, s, use) => {
  re.lastIndex = 0;
  switch (use.kind) {
    case "test":
      return String(re.test(s));
    case "search":
      return String(s.search(re));
    case "split":
      return JSON.stringify(s.split(re).slice(0, 30));
    case "replace":
    case "replaceAll":
      if (typeof use.text === "string") {
        try {
          return s[use.kind](re, use.text);
        } catch (error) {
          return `throws ${error.message}`;
        }
      }
      return observe(re, s);
    default:
      return observe(re, s);
  }
};
const edgeKinds = (s) =>
  [...new Set(EDGE.filter(([, e]) => s.includes(e)).map(([k]) => k))].sort();
// Compare two versions of a regex on every input. Returns counts per set and a few examples.
const compare = (job) => {
  const out = {
    diffs: { edge: 0, plain: 0, repo: 0 },
    edgeKinds: {},
    examples: [],
    tested: {},
  };
  let a;
  let b;
  try {
    a = new RegExp(job.a.pattern, job.a.flags);
  } catch (error) {
    return { error: `a: ${error.message}` };
  }
  try {
    b = new RegExp(job.b.pattern, job.b.flags);
  } catch (error) {
    return { compileError: String(error.message) };
  }
  for (const set of ["repo", "plain", "edge"]) {
    const list = job.inputs[set] ?? [];
    out.tested[set] = list.length;
    for (const s of list) {
      const x = observe(a, s);
      const y = observe(b, s);
      if (job.consumers && x !== y) {
        out.consumerDiffs ??= { edge: 0, plain: 0, repo: 0 };
        if (
          job.consumers.some((u) => observeUse(a, s, u) !== observeUse(b, s, u))
        ) {
          out.consumerDiffs[set]++;
        }
      } else if (job.consumers) {
        out.consumerDiffs ??= { edge: 0, plain: 0, repo: 0 };
      }
      if (x !== y) {
        out.diffs[set]++;
        if (set === "edge") {
          for (const k of edgeKinds(s)) {
            out.edgeKinds[k] = (out.edgeKinds[k] ?? 0) + 1;
          }
        }
        if (out.examples.length < 4) {
          out.examples.push({
            a: x.length > 300 ? `${x.slice(0, 297)}...` : x,
            b: y.length > 300 ? `${y.slice(0, 297)}...` : y,
            input: s.length > 120 ? `${s.slice(0, 117)}...` : s,
            set,
          });
        }
      }
    }
  }
  return out;
};
// The class a comparison puts a regex in. With `consumer`, by what the code's own uses observe
// (only for regexes whose every use is known).
const classify = (r, { consumer = false } = {}) => {
  if (consumer && r && !r.timeout && !r.compileError && !r.error) {
    if (!r.consumerDiffs) {
      return "uses not known";
    }
    const d = r.consumerDiffs;
    return d.repo > 0
      ? "changes on realistic input"
      : d.plain > 0
        ? "changes on generated plain input"
        : d.edge > 0
          ? "changes only on exotic input"
          : "unchanged";
  }
  if (!r) {
    return "not run";
  }
  if (r.timeout) {
    return "timeout";
  }
  if (r.compileError) {
    return "SyntaxError";
  }
  if (r.error) {
    return "error";
  }
  if (r.diffs.repo > 0) {
    return "changes on realistic input";
  }
  if (r.diffs.plain > 0) {
    return "changes on generated plain input";
  }
  if (r.diffs.edge > 0) {
    return "changes only on exotic input";
  }
  return "unchanged";
};

// ── the worker pool ────────────────────────────────────────────────────
// jobs: [{ id, a: {pattern, flags}, b: {pattern, flags}, inputs: {repo, plain, edge} }]
const runAll = (
  jobs,
  { timeoutMs = 4000, workers = 6, onProgress = null } = {}
) =>
  new Promise((resolveAll) => {
    const results = new Map();
    let next = 0;
    let done = 0;
    if (jobs.length === 0) {
      resolveAll(results);
      return;
    }
    const startWorker = () => {
      if (next >= jobs.length) {
        return;
      }
      const w = new Worker(__filename);
      let current = null;
      let timer = null;
      const finish = () => {
        done++;
        if (onProgress && done % 500 === 0) {
          onProgress(done, jobs.length);
        }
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
          startWorker();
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
        if (current) {
          results.set(current.id, { error: String(error?.message ?? error) });
          finish();
        }
        startWorker();
      });
      feed();
    };
    for (let i = 0; i < Math.min(workers, jobs.length); i++) {
      startWorker();
    }
  });

if (!isMainThread) {
  parentPort.on("message", (job) => {
    let result;
    try {
      result = compare(job);
    } catch (error) {
      result = { error: String(error?.message ?? error) };
    }
    parentPort.postMessage({ id: job.id, result });
  });
}

module.exports = {
  EDGE,
  POOL,
  classify,
  compare,
  edgeKinds,
  generate,
  hash,
  inputsFor,
  observe,
  observeUse,
  rng,
  runAll,
  siblingsOf,
};
