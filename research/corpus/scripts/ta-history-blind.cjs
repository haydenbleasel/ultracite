// The second reading of item 7's candidates, by someone who hasn't seen the first reader's labels.
//
//   --packet   draws 30 candidates with the protocol's seed (15 labelled confirmed or probable, 15 not),
//              shuffles them and writes out/test-assertions/history-blind.md: the codebook, how to
//              answer, and each candidate as the first reader saw it, with no label. The file doesn't
//              say how many of each there are.
//   --compute  reads history-second-rater.json ({ by, labels: { id: { verdict, note } } }) and writes
//              percent agreement and Cohen's kappa into it, as classification-agreement.cjs computes them
//
// Usage: node research/corpus/scripts/ta-history-blind.cjs --packet | --compute
"use strict";

const { writeFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./ta-lib.cjs");

const PROTOCOL = l.readJson(join(l.RESULTS_DIR, "history-protocol.json"));
const SECOND = join(l.RESULTS_DIR, "history-second-rater.json");
const candidates = l.readJsonl(join(l.OUT_DIR, "history-candidates.jsonl"));
const labels = new Map(
  l
    .readJson(join(l.RESULTS_DIR, "history-labels.json"))
    .labels.map((x) => [x.id, x.first ?? x.verdict])
);
const first = (id) => labels.get(id) ?? "not";
const { seed } = PROTOCOL.candidatesPerKind;

const drawn = () => {
  const of = (yes) =>
    l
      .shuffle(
        candidates.filter((c) => (first(c.id) !== "not") === yes),
        seed
      )
      .slice(0, 15);
  return l.shuffle([...of(true), ...of(false)], seed + 1);
};

const packet = () => {
  const { printOne } = require("./ta-history-read.cjs");
  const out = [
    "# Tests that couldn't fail: candidates to label",
    "",
    "Each candidate is a commit. Decide whether it repaired a test that had been passing, or silently not running, for the wrong reason. Git clones are in research/corpus/repos/history (GIT_NO_LAZY_FETCH=1; next.js and vscode hold no blobs, so read those diffs with `gh api` GETs). Don't open history-labels.json, history.json or any other result of this topic.",
    "",
    "## Kinds",
    "",
    ...Object.entries(PROTOCOL.kinds).map(([k, v]) => `- \`${k}\`: ${v}`),
    "",
    "## Verdicts",
    "",
    ...Object.entries(PROTOCOL.codebook).map(([k, v]) => `- ${k}: ${v}`),
    `- Vitest: ${PROTOCOL.addedAfterTheSample.vitest}`,
    "",
    'Answer with JSON: { "by": "…", "labels": { "<id>": { "verdict": "confirmed | probable | not", "kind": "…", "note": "one sentence" } } }',
    "",
    "## Candidates",
  ];
  const log = console.log;
  console.log = (x) => out.push(x);
  for (const c of drawn()) {
    try {
      printOne(c, { body: 900, files: 5, lines: 60 });
    } catch (error) {
      out.push(`  no diff: ${error.message.slice(0, 200)}`);
    }
  }
  console.log = log;
  const at = join(l.OUT_DIR, "history-blind.md");
  writeFileSync(at, l.scrub(`${out.join("\n")}\n`));
  console.log(
    `${drawn().length} candidates, ${out.join("\n").length} characters`
  );
};

const kappa = (pairs) => {
  const n = pairs.length;
  const observed = pairs.filter(([a, b]) => a === b).length / n;
  const expected = [...new Set(pairs.flat())].reduce(
    (sum, c) =>
      sum +
      (pairs.filter(([a]) => a === c).length / n) *
        (pairs.filter(([, b]) => b === c).length / n),
    0
  );
  return (
    Math.round(
      (expected === 1 ? 1 : (observed - expected) / (1 - expected)) * 100
    ) / 100
  );
};
const compute = () => {
  const second = l.readJson(SECOND);
  if (!second) {
    throw new Error(
      "no history-second-rater.json: nobody has labelled the packet"
    );
  }
  const rows = drawn()
    .map((c) => [first(c.id), second.labels[c.id]?.verdict, c.id])
    .filter(([, b]) => b);
  const yes = (v) => (v === "not" ? "not" : "repaired one");
  const coarse = rows.map(([a, b]) => [yes(a), yes(b)]);
  second.agreement = {
    n: rows.length,
    same: rows.filter(([a, b]) => a === b).length,
    kappa: kappa(rows.map(([a, b]) => [a, b])),
    coarse: {
      split: "confirmed or probable against not",
      same: coarse.filter(([a, b]) => a === b).length,
      kappa: kappa(coarse),
    },
    disagreements: rows
      .filter(([a, b]) => a !== b)
      .map(([a, b, id]) => ({ id, first: a, second: b })),
  };
  l.writeJson(SECOND, second);
  console.log(second.agreement);
};

if (l.flag("packet")) {
  packet();
} else if (l.flag("compute")) {
  compute();
} else {
  console.error("Pass --packet or --compute.");
}
