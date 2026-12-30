// Item 8: Airbnb's style guide says reassigning a parameter "can also cause optimization issues,
// especially when accessing the arguments object in V8". Is a parameter given a new value slower than
// a new const, in strict and sloppy code, with and without the arguments object? And what does the
// rule's other half cost when an accumulator is copied so that it isn't changed?
//
// Nothing else may be running. The script refuses to start while the machine is busy, and keeps the
// load before and after.
// Usage: node research/corpus/scripts/pr-perf.cjs [--runs 9]
// Writes results/param-reassign/perf.json
"use strict";

const { spawnSync } = require("node:child_process");
const os = require("node:os");
const { join } = require("node:path");

const l = require("./pr-lib.cjs");

const RUNS = Number(l.arg("runs", "9"));
const BENCH = join(l.CALIBRATION_DIR, "perf", "bench.cjs");
const busy = () => {
  const cpus = () =>
    os.cpus().map((c) => ({
      idle: c.times.idle,
      total: Object.values(c.times).reduce((a, b) => a + b, 0),
    }));
  const a = cpus();
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 3000);
  const b = cpus();
  const idle = b.reduce((s, c, i) => s + c.idle - a[i].idle, 0);
  const total = b.reduce((s, c, i) => s + c.total - a[i].total, 0);
  return l.round(100 * (1 - idle / total), 1);
};
const before = busy();
if (before > 20 && !l.flag("force")) {
  console.error(`The machine is ${before}% busy. Not measuring.`);
  process.exit(1);
}
const rows = [];
for (let i = 1; i <= RUNS; i += 1) {
  for (const group of ["parameters", "accumulator"]) {
    const r = spawnSync(process.execPath, [BENCH, group, String(i * 7919)], {
      encoding: "utf8",
      timeout: 120_000,
    });
    if (r.status !== 0) {
      throw new Error(r.stderr);
    }
    rows.push(
      ...r.stdout
        .trim()
        .split("\n")
        .map((x) => ({ group, run: i, ...JSON.parse(x) }))
    );
  }
}
const after = busy();
const spread = (xs) => {
  const v = [...xs].sort((a, b) => a - b);
  return {
    median: l.round(l.quantile(v, 0.5), 3),
    low: l.round(v[0], 3),
    high: l.round(v.at(-1), 3),
  };
};
const parameters = {};
const accumulator = {};
for (const r of rows) {
  if (r.group === "parameters") {
    ((parameters[`${r.mode}, ${r.uses}`] ??= {})[r.how] ??= []).push(
      r.nanoseconds
    );
  } else {
    ((accumulator[r.size] ??= {})[r.how] ??= []).push(r.microseconds);
  }
}
const sum = (o) =>
  Object.fromEntries(
    Object.entries(o).map(([k, v]) => [
      k,
      Object.fromEntries(Object.entries(v).map(([a, b]) => [a, spread(b)])),
    ])
  );
l.writeJson(join(l.RESULTS_DIR, "perf.json"), {
  generated: l.GENERATED,
  machine: {
    cpu: os.cpus()[0].model,
    cores: os.cpus().length,
    node: process.version,
    v8: process.versions.v8,
  },
  how: `${RUNS} processes for each group, in a random order inside each. A parameter case is warmed up with 4 million calls, then timed over 20 million, five times; a process gives its median. The figures here are the median process, with the lowest and highest.`,
  busyBefore: `${before}%`,
  busyAfter: `${after}%`,
  parametersNanosecondsPerCall: sum(parameters),
  accumulatorMicroseconds: sum(accumulator),
});
console.log(
  JSON.stringify(
    {
      accumulator: sum(accumulator),
      after,
      before,
      parameters: sum(parameters),
    },
    null,
    1
  )
);
