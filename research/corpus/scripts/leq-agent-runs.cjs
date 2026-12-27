// Item 8, our own data: how "is there a value" is written in the code agents added in every
// committed agent-experiment run (research/agent-experiment/results/<topic>/runs and
// superseded-runs, and the prompt-revision study's runs). For each edit an agent made
// (attempt<k>/agent.*, against what that attempt started from), the comparisons with null and
// undefined that weren't there before, by the way they're written.
//
// The filenames, swallowed-errors and type-vs-interface runs keep no copy of what the agent started
// from. For those, the run's own diff.patch is read hunk by hunk, as leq-aidev.cjs reads a pull
// request's. No subject is about null checks, the agents were answering lint reports, and any new
// `== null` would have been reported, so this only shows what agents write in passing.
//
// Usage: node research/corpus/scripts/leq-agent-runs.cjs
// Writes results/loose-equality/agent-runs.json
"use strict";

const { existsSync, readdirSync, readFileSync, statSync } = require("node:fs");
const { join, relative } = require("node:path");

const { added: addedIn, selfTest } = require("./leq-aidev.cjs");
const l = require("./leq-lib.cjs");

const RESULTS = join(l.ULTRACITE, "research/agent-experiment/results");
const SOURCE = /\.(?:[cm]?tsx?|jsx?)$/u;
const STUB =
  /(?:^|\/)stubs?\.[jt]sx?$|-stubs\.[jt]sx?$|\.d\.ts$|(?:^|\/)stubs\//u;
const isDir = (p) => existsSync(p) && statSync(p).isDirectory();
const filesUnder = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? filesUnder(join(dir, e.name)) : [join(dir, e.name)]
  );
// a version is one file (`agent.tsx`) or a folder of them (`agent/`)
const version = (dir, base) => {
  const out = {};
  for (const ext of ["ts", "tsx", "mts", "cts", "js", "jsx"]) {
    const f = join(dir, `${base}.${ext}`);
    if (existsSync(f)) {
      out[`subject.${ext}`] = readFileSync(f, "utf8");
    }
  }
  if (isDir(join(dir, base))) {
    for (const f of filesUnder(join(dir, base)).filter((x) => SOURCE.test(x))) {
      out[relative(join(dir, base), f)] = readFileSync(f, "utf8");
    }
  }
  return Object.fromEntries(Object.entries(out).filter(([f]) => !STUB.test(f)));
};
const asksOf = (files) =>
  Object.entries(files).flatMap(([f, text]) => {
    const inv = l.inventoryText(f, text);
    return [
      ...inv.comparisons.flatMap((c) =>
        l
          .wayOf(c)
          .map((what) => ({ what, text: l.flat(text.slice(c.start, c.end)) }))
      ),
      ...inv.helpers.map((h) => ({ what: "helper", text: h.name })),
    ];
  });
const minus = (a, b) => {
  const left = l.countBy(b, (h) => `${h.what} ${h.text}`);
  return a.filter((h) => {
    const k = `${h.what} ${h.text}`;
    if (left[k] > 0) {
      left[k] -= 1;
      return false;
    }
    return true;
  });
};
const numbered = (dir) =>
  readdirSync(dir)
    .filter((d) => /^(?:attempt|step)\d+$/u.test(d))
    .sort(
      (x, y) => Number(x.replace(/\D/gu, "")) - Number(y.replace(/\D/gu, ""))
    );

const runDirs = () => {
  const out = [];
  const add = (group, topic, dir) => {
    for (const id of isDir(dir) ? readdirSync(dir).sort() : []) {
      if (isDir(join(dir, id))) {
        out.push({ dir: join(dir, id), group, id, topic });
      }
    }
  };
  for (const topic of readdirSync(RESULTS)
    .sort()
    .filter((t) => isDir(join(RESULTS, t)))) {
    if (topic === "prompt-revision") {
      for (const t of readdirSync(join(RESULTS, topic))
        .sort()
        .filter((x) => isDir(join(RESULTS, topic, x)))) {
        if (t === "round-2") {
          for (const u of readdirSync(join(RESULTS, topic, t)).sort()) {
            add("prompt-revision", u, join(RESULTS, topic, t, u, "runs"));
          }
        } else {
          add("prompt-revision", t, join(RESULTS, topic, t, "runs"));
        }
      }
    } else {
      add("experiment", topic, join(RESULTS, topic, "runs"));
      add("superseded", topic, join(RESULTS, topic, "superseded-runs"));
    }
  }
  return out;
};

const main = () => {
  const runs = [];
  const added = [];
  const fromDiffs = {};
  const nothing = {};
  selfTest();
  for (const r of runDirs()) {
    const meta = l.readJson(join(r.dir, "meta.json")) ?? {};
    const agent = meta.agent ?? /claude|codex/u.exec(r.id)?.[0] ?? "unknown";
    const before = version(r.dir, "before");
    if (Object.keys(before).length === 0) {
      const patch = join(r.dir, "diff.patch");
      const from = existsSync(patch) ? fromDiffs : nothing;
      from[r.topic] = (from[r.topic] ?? 0) + 1;
      for (const part of existsSync(patch)
        ? readFileSync(patch, "utf8").split(/^(?=--- )/mu)
        : []) {
        const file = /^\+\+\+ b\/(\S+)/mu.exec(part)?.[1];
        if (file && SOURCE.test(file) && !STUB.test(file)) {
          for (const x of addedIn(file, part, { carriedOver: 0 }).out) {
            added.push({
              agent,
              run: `${r.group}|${r.topic}|${r.id}`,
              topic: r.topic,
              ...x,
            });
          }
        }
      }
      continue;
    }
    const collect = (now, from) => {
      for (const a of minus(asksOf(now), asksOf(from))) {
        added.push({
          agent,
          run: `${r.group}|${r.topic}|${r.id}`,
          topic: r.topic,
          ...a,
        });
      }
    };
    let input = before;
    const steps = numbered(r.dir);
    // the first topics gave each agent one go, and kept only what it was given and what it left
    if (steps.length === 0) {
      collect(version(r.dir, "after"), before);
    }
    for (const d of steps) {
      const step = d.startsWith("step");
      const edit = version(join(r.dir, d), step ? "after" : "agent");
      if (Object.keys(edit).length > 0) {
        collect(
          edit,
          Object.fromEntries(Object.keys(edit).map((f) => [f, input[f] ?? ""]))
        );
        input = {
          ...input,
          ...edit,
          ...(step ? {} : version(join(r.dir, d), "verified")),
        };
      }
    }
    runs.push({
      group: r.group,
      looseNull: asksOf(before).filter((a) => a.what === "== null").length,
    });
  }
  const describe = (rows) => {
    // truthiness tests come only from the diffs, so they aren't counted
    const asks = rows.filter((a) => l.WAYS.includes(a.what));
    return {
      asks: asks.length,
      runs: new Set(asks.map((a) => a.run)).size,
      counts: Object.fromEntries(
        l.WAYS.map((w) => [w, asks.filter((a) => a.what === w).length])
      ),
      share: Object.fromEntries(
        l.WAYS.map((w) => [
          w,
          l.pct(asks.filter((a) => a.what === w).length, asks.length),
        ])
      ),
      otherLoose: rows.filter((a) => a.what === "other loose").length,
    };
  };
  const by = (key) =>
    Object.fromEntries(
      Object.entries(Object.groupBy(added, (a) => a[key])).map(([k, v]) => [
        k,
        describe(v),
      ])
    );
  const out = {
    generated: l.GENERATED,
    runs: {
      all: runs.length + l.sum(Object.values(fromDiffs)),
      comparedWithTheirStart: runs.length,
      byGroup: l.countBy(runs, (r) => r.group),
      readFromTheirDiffs: fromDiffs,
      notRead: nothing,
      startedWithLooseNull: runs.filter((r) => r.looseNull > 0).length,
    },
    added: { all: describe(added), byAgent: by("agent"), byTopic: by("topic") },
    looseAdded: added
      .filter((a) => a.what.startsWith("==") && !a.what.startsWith("==="))
      .concat(added.filter((a) => a.what === "other loose")),
  };
  l.writeJson(join(l.RESULTS_DIR, "agent-runs.json"), out);
  console.log(
    JSON.stringify(
      { runs: out.runs, all: out.added.all, byAgent: out.added.byAgent },
      null,
      1
    )
  );
  console.log(
    l.countBy(out.looseAdded, (a) => `${a.topic} ${a.agent} ${a.text}`)
  );
};
main();
