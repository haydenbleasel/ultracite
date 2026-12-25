// Item 7, our own data: the catch clauses and rejection handlers in every committed
// agent-experiment run (research/agent-experiment/results/<topic>/runs and superseded-runs, and the
// prompt-revision study's runs). For each edit an agent made (attempt<k>/agent.*, against what that
// attempt started from), the handlers in it that weren't there before, by what happens to the
// error; and, over a whole run, the silent handlers gone and arrived.
//
// The filenames and type-vs-interface runs keep no copy of what the agent started from, and are left
// out. None of those subjects is about swallowed errors, so this only shows what agents write in passing.
//
// Usage: node research/corpus/scripts/swe-agent-runs.cjs
// Writes results/swallowed-errors/agent-runs.json
"use strict";

const { existsSync, readdirSync, readFileSync, statSync } = require("node:fs");
const { join, relative } = require("node:path");

const l = require("./swe-lib.cjs");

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
const handlersOf = (files) =>
  Object.entries(files).flatMap(([f, text]) =>
    l.inventoryFile(f, text).handlers.map((h) => ({
      category: h.category,
      file: f,
      kind: h.kind === "catch" ? "catch" : "rejection",
      silent: h.silent,
      text: text.slice(h.start, h.end).replaceAll(/\s+/gu, " ").trim(),
    }))
  );
const minus = (a, b) => {
  const left = l.countBy(b, (h) => h.text);
  return a.filter((h) => {
    if (left[h.text] > 0) {
      left[h.text] -= 1;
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
  const skipped = {};
  for (const r of runDirs()) {
    const meta = l.readJson(join(r.dir, "meta.json")) ?? {};
    const agent =
      meta.agent ??
      (/claude/u.test(r.id)
        ? "claude"
        : /codex/u.test(r.id)
          ? "codex"
          : "unknown");
    const before = version(r.dir, "before");
    const last = version(r.dir, "after");
    if (Object.keys(before).length === 0) {
      skipped[r.topic] = (skipped[r.topic] ?? 0) + 1;
      continue;
    }
    let input = before;
    let edits = 0;
    const steps = numbered(r.dir);
    // the first topics gave each agent one go, and kept only what it was given and what it left
    if (steps.length === 0) {
      edits = 1;
      for (const h of minus(handlersOf(last), handlersOf(before))) {
        added.push({
          agent,
          attempt: "only",
          group: r.group,
          run: r.id,
          topic: r.topic,
          ...h,
        });
      }
    }
    for (const d of steps) {
      const step = d.startsWith("step");
      const edit = version(join(r.dir, d), step ? "after" : "agent");
      if (Object.keys(edit).length === 0) {
        continue;
      }
      edits += 1;
      const from = Object.fromEntries(
        Object.keys(edit).map((f) => [f, input[f] ?? ""])
      );
      for (const h of minus(handlersOf(edit), handlersOf(from))) {
        added.push({
          agent,
          attempt: d,
          group: r.group,
          run: r.id,
          topic: r.topic,
          ...h,
        });
      }
      const verified = step ? edit : version(join(r.dir, d), "verified");
      input = { ...input, ...edit, ...verified };
    }
    const a = handlersOf(before);
    const b = handlersOf(last);
    runs.push({
      agent,
      edits,
      group: r.group,
      handlersBefore: a.length,
      silentArrived: minus(b, a).filter((h) => h.silent).length,
      silentGone: minus(a, b).filter((h) => h.silent).length,
      topic: r.topic,
    });
  }
  const describe = (rows) => ({
    handlers: rows.length,
    silent: rows.filter((h) => h.silent).length,
    byCategory: l.countBy(rows, (h) => h.category),
    runs: new Set(rows.map((h) => `${h.group}|${h.topic}|${h.run}`)).size,
  });
  const out = {
    generated: "2026-12-24",
    runs: {
      read: runs.length,
      withoutTheStartingCode: skipped,
      withEdits: runs.filter((r) => r.edits).length,
      edits: l.sum(runs.map((r) => r.edits)),
      byGroup: l.countBy(runs, (r) => r.group),
      subjectHasHandlers: runs.filter((r) => r.handlersBefore).length,
      silentGone: l.sum(runs.map((r) => r.silentGone)),
      silentArrived: l.sum(runs.map((r) => r.silentArrived)),
    },
    added: {
      all: describe(added),
      byAgent: Object.fromEntries(
        Object.entries(Object.groupBy(added, (h) => h.agent)).map(([k, v]) => [
          k,
          describe(v),
        ])
      ),
      byTopic: Object.fromEntries(
        Object.entries(Object.groupBy(added, (h) => h.topic)).map(([k, v]) => [
          k,
          describe(v),
        ])
      ),
    },
    silentAdded: added
      .filter((h) => h.silent)
      .map((h) => ({ ...h, text: h.text.slice(0, 240) })),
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
    l.countBy(
      added.filter((h) => h.silent),
      (h) => `${h.topic} ${h.text.slice(0, 110)}`
    )
  );
};
main();
