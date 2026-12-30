// One process of item 8's benchmark. Prints a JSON line per case. pr-perf.cjs starts it.
// Usage: node bench.cjs parameters|accumulator <order seed>
"use strict";

const [, , group, seed = "1"] = process.argv;
let s = Number(seed);
const random = () => {
  s = (s * 1_103_515_245 + 12_345) % 2_147_483_648;
  return s / 2_147_483_648;
};
const shuffled = (xs) => xs.map((x) => [random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
const now = () => Number(process.hrtime.bigint());
let sink = 0;

// ── a parameter given a new value, against a const ─────────────────────
const BODIES = {
  "no arguments object": {
    reassigned: "p = p + 1; if (o === undefined) { o = 3; } return p * o;",
    "new const": "const q = p + 1; const r = o === undefined ? 3 : o; return q * r;",
  },
  "reads arguments.length": {
    reassigned: "p = p + 1; if (arguments.length < 2) { o = 3; } return p * o;",
    "new const": "const q = p + 1; const r = arguments.length < 2 ? 3 : o; return q * r;",
  },
  "reads arguments[0] after": {
    reassigned: "p = p + 1; if (o === undefined) { o = 3; } return p * o + arguments[0];",
    "new const": "const q = p + 1; const r = o === undefined ? 3 : o; return q * r + arguments[0];",
  },
};
const parameters = () => {
  const cases = [];
  for (const mode of ["strict", "sloppy"]) {
    for (const [uses, bodies] of Object.entries(BODIES)) {
      for (const [how, body] of Object.entries(bodies)) {
        const head = mode === "strict" ? '"use strict";' : "";
        // each case gets its own loop, so that no two share feedback
        const loop = new Function(
          "n",
          `${head} function f(p, o) { ${body} } let t = 0; for (let i = 0; i < n; i += 1) { t = (t + f(i & 1023, i & 1 ? 2 : undefined)) | 0; } return t;`
        );
        cases.push({ how, loop, mode, uses });
      }
    }
  }
  const N = 20_000_000;
  for (const c of shuffled(cases)) {
    sink += c.loop(2_000_000);
    sink += c.loop(2_000_000);
    const times = [];
    for (let i = 0; i < 5; i += 1) {
      const start = now();
      sink += c.loop(N);
      times.push((now() - start) / N);
    }
    times.sort((a, b) => a - b);
    console.log(JSON.stringify({ how: c.how, mode: c.mode, nanoseconds: times[2], uses: c.uses }));
  }
};

// ── an accumulator changed in place, against one copied every time ─────
const FORMS = {
  "acc[k] = v": (keys) => keys.reduce((acc, k) => { acc[k] = 1; return acc; }, {}),
  "{ ...acc, [k]: v }": (keys) => keys.reduce((acc, k) => ({ ...acc, [k]: 1 }), {}),
  "Object.fromEntries": (keys) => Object.fromEntries(keys.map((k) => [k, 1])),
  "for…of into a const": (keys) => { const out = {}; for (const k of keys) { out[k] = 1; } return out; },
};
const accumulator = () => {
  const cases = [];
  for (const size of [100, 1000, 10_000]) {
    const keys = Array.from({ length: size }, (_, i) => `key${i}`);
    for (const [how, run] of Object.entries(FORMS)) {
      cases.push({ how, keys, run, size });
    }
  }
  for (const c of shuffled(cases)) {
    const slow = c.how.startsWith("{");
    const reps = slow ? { 100: 400, 1000: 6, 10_000: 1 }[c.size] : { 100: 4000, 1000: 400, 10_000: 30 }[c.size];
    const once = () => {
      const start = now();
      for (let i = 0; i < reps; i += 1) {
        sink += Object.keys(c.run(c.keys)).length;
      }
      return (now() - start) / reps / 1000;
    };
    once();
    if (!(slow && c.size === 10_000)) {
      once();
    }
    const times = Array.from({ length: slow && c.size === 10_000 ? 1 : 5 }, once).sort((a, b) => a - b);
    console.log(JSON.stringify({ how: c.how, microseconds: times[Math.floor(times.length / 2)], size: c.size }));
  }
};
(group === "parameters" ? parameters : accumulator)();
if (sink === 0.5) {
  console.log("never");
}
