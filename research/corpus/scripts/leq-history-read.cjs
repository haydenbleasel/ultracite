// Prints the reading list for the history labels (leq-history.cjs --candidates) with each commit's
// diff, for a person or an agent to label. For Next.js and VS Code, whose clones hold no blobs, the
// diff comes from GitHub's API through `gh`, read-only.
// Usage: node research/corpus/scripts/leq-history-read.cjs --ids i-01,i-02 [--lines 60]
"use strict";

const { join } = require("node:path");

const l = require("./leq-lib.cjs");

const SLUG = { "next.js": "vercel/next.js", vscode: "microsoft/vscode" };
const TEST =
  /(?:^|\/)(?:__tests__|tests?|e2e|fixtures?|playground)\/|\.(?:test|spec)\./u;
const CODE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/u;
const ids = new Set((l.arg("ids", "") || "").split(","));
const kind = l.arg("kind", null);
const from = Number(l.arg("from", "0"));
const count = Number(l.arg("count", "20"));
const max = Number(l.arg("lines", "44"));
const list = l
  .readJsonl(join(l.OUT_DIR, "history-candidates.jsonl"))
  .filter((c) => (kind ? `${c.kind} ${c.list}` === kind : ids.has(c.id)))
  .slice(from, from + count);
const LOOK =
  /[!=]=|\?\?|\|\||&&|\?|if ?\(|![\w(]|null|undefined|Number\(|String\(|parse|length/u;
const show = (file, patch) => {
  const lines = patch
    .split("\n")
    .filter(
      (x) => /^[+-]/u.test(x) && !/^(?:\+\+\+|---)/u.test(x) && LOOK.test(x)
    );
  if (lines.length > 0) {
    console.log(`  @ ${file}`);
    for (const x of lines.slice(0, max)) {
      console.log(
        `    ${x
          .replaceAll("\t", " ")
          .replace(/^([+-])\s+/u, "$1 ")
          .slice(0, 190)}`
      );
    }
  }
};
for (const c of list) {
  console.log(
    `\n### ${c.id} ${c.repo} ${c.sha.slice(0, 10)} ${c.date.slice(0, 10)} — ${c.subject}`
  );
  const body = c.body
    .replaceAll(/\s+/gu, " ")
    .replaceAll(/Co-authored-by:.*?>/giu, "")
    .slice(0, 420);
  if (body.trim()) {
    console.log(`  ${body}`);
  }
  if (c.term) {
    console.log(`  (term: ${c.term})`);
  }
  if (c.list === "diffs") {
    for (const h of c.hits) {
      console.log(
        `  @ ${h.file}:${h.line} [${h.x}${h.to ? ` -> ${h.to}` : ""}${h.y ? ` vs ${h.y}` : ""}]`
      );
      if (h.madeStrictIn) {
        console.log(
          `    made strict in ${h.madeStrictIn.sha.slice(0, 10)} ${h.madeStrictIn.date.slice(0, 10)} ${h.madeStrictIn.subject}`
        );
      }
      for (const x of [
        ...h.removed.map((y) => `-${y}`),
        ...h.added.map((y) => `+${y}`),
      ].slice(0, 14)) {
        console.log(`    ${x.replace(/^([+-])\s+/u, "$1 ").slice(0, 190)}`);
      }
    }
    continue;
  }
  if (SLUG[c.repo]) {
    const r = l.run(
      "gh",
      [
        "api",
        `repos/${SLUG[c.repo]}/commits/${c.sha}`,
        "--jq",
        "[.files[] | {f: .filename, p: .patch}]",
      ],
      { timeout: 60_000 }
    );
    if (r.status !== 0) {
      console.log("  no diff:", r.stderr.slice(0, 200));
      continue;
    }
    const files = JSON.parse(r.stdout).filter((f) => f.p && CODE.test(f.f));
    for (const f of [
      ...files.filter((x) => !TEST.test(x.f)),
      ...files.filter((x) => TEST.test(x.f)),
    ].slice(0, 5)) {
      show(f.f, f.p);
    }
    continue;
  }
  const patch = l.git(join(l.HISTORY_DIR, `${c.repo}.git`), [
    "show",
    "--diff-merges=first-parent",
    "-U0",
    "--format=",
    "-M",
    c.sha,
  ]);
  const files = patch
    .split(/^diff --git /mu)
    .slice(1)
    .map((p) => ({ f: /b\/(\S+)$/mu.exec(p.split("\n")[0])?.[1] ?? "?", p }))
    .filter((f) => CODE.test(f.f));
  for (const f of [
    ...files.filter((x) => !TEST.test(x.f)),
    ...files.filter((x) => TEST.test(x.f)),
  ].slice(0, 5)) {
    show(f.f, f.p);
  }
}
