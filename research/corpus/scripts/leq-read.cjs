// Items 3, 4 and 5, the reading: draws the samples, prints them for a reader, and scores the labels.
//
//   --draw        writes out/loose-equality/read-*.jsonl: every loose comparison in source that isn't
//                 with null; a sample of 100 with null, stratified by repo; and 40 of the rewrites
//                 that change the result by declared type and that TypeScript accepts
//   --show others|nulls|accepted [--from 0 --count 20] [--context 6] [--blind]
//   (default)     joins results/loose-equality/labels-*.json and writes reading.json
//
// The codebook is results/loose-equality/codebook.json, written before anything was labelled.
"use strict";

const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./leq-lib.cjs");

const SEED = 20_261_226;
const SAMPLE = { accepted: 40, nulls: 100 };
const file = (name) => join(l.OUT_DIR, `read-${name}.jsonl`);

const draw = () => {
  const loose = l
    .readJsonl(join(l.OUT_DIR, "comparisons.jsonl"))
    .filter(
      (c) =>
        l.EXTERNAL.includes(c.repo) && c.group === "source" && l.isLoose(c.op)
    );
  const typed = new Map(
    l
      .readJsonl(join(l.OUT_DIR, "type-rows.jsonl"))
      .map((r) => [`${r.repo}|${r.file}|${r.opAt}`, r])
  );
  const row = (prefix) => (c, i) => {
    const t = typed.get(`${c.repo}|${c.file}|${c.opAt}`);
    return {
      id: `${prefix}${String(i + 1).padStart(3, "0")}`,
      repo: c.repo,
      file: c.file,
      line: c.line,
      opAt: c.opAt,
      code: `${c.left} ${c.op} ${c.right}`,
      cls: c.cls,
      form: c.form,
      type: t?.type ?? null,
      typeCls: t?.cls ?? null,
    };
  };
  const order = (xs) =>
    [...xs].sort(
      (a, b) =>
        `${a.repo}|${a.file}`.localeCompare(`${b.repo}|${b.file}`) ||
        a.opAt - b.opAt
    );
  l.writeJsonl(
    file("others"),
    order(loose.filter((c) => c.cls !== "null")).map(row("o"))
  );
  // at least five from each repo that has five, the rest in proportion
  const nulls = Map.groupBy(
    order(loose.filter((c) => c.cls === "null")),
    (c) => c.repo
  );
  const total = l.sum([...nulls.values()], (x) => x.length);
  const quota = new Map([...nulls].map(([r, x]) => [r, Math.min(5, x.length)]));
  let left = SAMPLE.nulls - l.sum([...quota.values()]);
  for (const [r, x] of [...nulls].sort((a, b) => b[1].length - a[1].length)) {
    const more = Math.min(
      x.length - quota.get(r),
      Math.round(
        (x.length / total) *
          (SAMPLE.nulls -
            l.sum([...nulls.values()], (y) => Math.min(5, y.length)))
      ),
      left
    );
    quota.set(r, quota.get(r) + more);
    left -= more;
  }
  for (const [r, x] of [...nulls].sort((a, b) => b[1].length - a[1].length)) {
    if (left > 0 && x.length > quota.get(r)) {
      quota.set(r, quota.get(r) + 1);
      left -= 1;
    }
  }
  l.writeJsonl(
    file("nulls"),
    order(
      [...nulls].flatMap(([r, x]) => l.shuffle(x, SEED).slice(0, quota.get(r)))
    ).map(row("n"))
  );
  const accepted = [...typed.values()].filter(
    (r) => l.EXTERNAL.includes(r.repo) && r.changes && !r.tsc
  );
  l.writeJsonl(
    file("accepted"),
    order(l.shuffle(order(accepted), SEED).slice(0, SAMPLE.accepted)).map(
      (r, i) => ({ ...row("a")(r, i), cls: "null", rule: r.rule })
    )
  );
  console.log(
    Object.fromEntries(quota),
    l.readJsonl(file("others")).length,
    l.readJsonl(file("nulls")).length,
    l.readJsonl(file("accepted")).length
  );
};

const show = () => {
  const from = Number(l.arg("from", "0"));
  const n = Number(l.arg("count", "20"));
  const context = Number(l.arg("context", "6"));
  const only = new Set((l.arg("ids", "") || "").split(",").filter(Boolean));
  const rows = l
    .readJsonl(file(l.arg("show")))
    .filter((r) => only.size === 0 || only.has(r.id));
  for (const r of rows.slice(from, from + n)) {
    const lines = readFileSync(join(l.rootOf(r.repo), r.file), "utf8").split(
      "\n"
    );
    console.log(
      `\n### ${r.id} ${r.repo} ${r.file}:${r.line}  [${r.form}] ${l.flag("blind") ? "" : `type: ${r.type ?? "-"}`}`
    );
    for (
      let i = Math.max(0, r.line - 1 - context);
      i < Math.min(lines.length, r.line + context);
      i += 1
    ) {
      const x = lines[i].replaceAll("\t", "  ");
      if (x.trim()) {
        console.log(
          `${i + 1 === r.line ? ">" : " "}${i + 1} ${x.slice(0, 150)}`
        );
      }
    }
  }
};

if (l.flag("draw")) {
  draw();
} else if (l.arg("show", null)) {
  show();
} else {
  require("./leq-read-report.cjs");
}
