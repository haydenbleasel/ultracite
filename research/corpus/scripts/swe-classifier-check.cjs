// The classifier's accuracy: a seeded random sample of handlers in external source, read by hand.
//
//   --print N  writes round N's worksheet (code, no label) to out/swallowed-errors/classifier-check-N.txt
//   (default)  compares results/swallowed-errors/classifier-check.json (the hand labels) with the
//              inventory and writes the agreement back into it
//
// Two rounds. Round 1 (90 handlers) found one systematic mistake (Rollup's `this.error()` throws
// and was read as logging), which was fixed. Round 2 (70 fresh handlers) was drawn and labelled
// after that and changed nothing, so its agreement is the one to quote. Both are drawn from the
// inventory's rows, so they cover catch clauses and rejection handlers in proportion.
"use strict";

const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./swe-lib.cjs");

const ROUNDS = {
  1: { seed: 20_261_224, size: 90 },
  2: { seed: 20_261_225, size: 70 },
};
const FILE = join(l.RESULTS_DIR, "classifier-check.json");
const key = (r) => `${r.repo}:${r.file}:${r.line}:${r.kind}`;

const rows = l
  .readJsonl(join(l.OUT_DIR, "handlers.jsonl"))
  .filter((r) => l.EXTERNAL.includes(r.repo) && r.group === "source");
const byKey = new Map(rows.map((r) => [key(r), r]));

const round = l.arg("print", null);
if (round) {
  const hand = l.readJson(FILE, { rounds: {} });
  const seen = new Set(
    Object.entries(hand.rounds)
      .filter(([k]) => k < round)
      .flatMap(([, x]) => Object.keys(x.labels))
  );
  const { seed, size } = ROUNDS[round];
  const text = l
    .shuffle(
      rows.filter((r) => !seen.has(key(r))),
      seed
    )
    .slice(0, size)
    .map((r, i) => {
      const t = readFileSync(join(l.rootOf(r.repo), r.file), "utf8");
      const code = t.slice(r.kind === "catch" ? r.start : r.tryStart, r.end);
      return `### ${i + 1} ${key(r)}\n${code}`;
    })
    .join("\n\n");
  writeFileSync(
    join(l.mkdirp(l.OUT_DIR), `classifier-check-${round}.txt`),
    `${text}\n`
  );
} else {
  const hand = l.readJson(FILE);
  for (const [n, r] of Object.entries(hand.rounds)) {
    const wrong = [];
    let sameSilent = 0;
    const labels = Object.entries(r.labels);
    for (const [k, category] of labels) {
      const row = byKey.get(k);
      if (!row) {
        throw new Error(`not in the inventory: ${k}`);
      }
      if (row.category !== category) {
        wrong.push({ classifier: row.category, hand: category, key: k });
      }
      if (row.silent === l.SILENT.has(category)) {
        sameSilent += 1;
      }
    }
    const total = labels.length;
    const same = total - wrong.length;
    r.result = {
      categoryAgreement: `${same} of ${total} (${l.pct(same, total)}%)`,
      silentAgreement: `${sameSilent} of ${total} (${l.pct(sameSilent, total)}%)`,
      disagreements: wrong,
    };
    console.log(`round ${n}`, r.result);
  }
  l.writeJson(FILE, hand);
}
