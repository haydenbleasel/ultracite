// The second pass over the history: every fix in the eight clones whose message names the thing
// itself, on both sides, rather than a sample. Decided after the first 140 were read, because they
// held too few argument bugs to say what form the changes take. It feeds the table of forms, never
// the comparison between the two kinds, which stays with the sample drawn in advance.
// Usage: node research/corpus/scripts/pr-history-named.cjs   → out/param-reassign/history-named.jsonl
"use strict";

const { join } = require("node:path");

const l = require("./pr-lib.cjs");

const NAMED = {
  a: /reassign|overwr[io]t\w* [^.\n]{0,30}(?:param|argument|variable)|clobber/iu,
  b: /\b(?:avoid|don.?t|do not|not|stop|prevent|without|never|accidental\w*|incorrectly|directly)\b[^.\n]{0,60}\bmutat(?:e|es|ed|ing|ion|ions)\b|\bmutat(?:es|ed|ing)\b|\bmutate the\b|\bin[- ]place\b|shared (?:object|reference|array|options|config|instance)|same (?:object|reference|array) |(?:shallow|deep|defensive)[- ](?:copy|copies|clone)/iu,
};
const read = new Set(
  l
    .readJsonl(join(l.OUT_DIR, "history-candidates.jsonl"))
    .map((c) => `${c.kind} ${c.sha}`)
);
const found = new Map();
for (const h of l.readJsonl(join(l.OUT_DIR, "history-hits.jsonl"))) {
  const key = `${h.kind} ${h.sha}`;
  const text = `${h.subject}\n${h.body ?? ""}`;
  if (h.list !== "message" || read.has(key) || found.has(key)) {
    continue;
  }
  const m = NAMED[h.kind].exec(text);
  if (m) {
    found.set(key, {
      around: text
        .slice(Math.max(0, m.index - 160), m.index + m[0].length + 160)
        .replaceAll(/\s+/gu, " "),
      body: h.body ?? "",
      date: h.date,
      kind: h.kind,
      list: "named",
      repo: h.repo,
      sha: h.sha,
      subject: h.subject,
      term: m[0].replaceAll(/\s+/gu, " "),
    });
  }
}
const n = { a: 0, b: 0 };
const rows = [...found.values()].map((r) => {
  n[r.kind] += 1;
  return { id: `n${r.kind}-${String(n[r.kind]).padStart(2, "0")}`, ...r };
});
l.writeJsonl(join(l.OUT_DIR, "history-named.jsonl"), rows);
module.exports = { NAMED, counts: n };
if (l.flag("print")) {
  for (const r of rows) {
    console.log(
      `${r.id} ${r.repo} ${r.sha.slice(0, 9)} ${r.subject.slice(0, 90)}\n    ${r.around}`
    );
  }
}
console.log(n);
