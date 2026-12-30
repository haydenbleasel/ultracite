// Prints the reading list for the history labels (pr-history.cjs --candidates) with each commit's
// diff, for a person or an agent to label. For Next.js and VS Code, whose clones hold no blobs, the
// diff comes from GitHub's API through `gh`, read-only.
// Usage: node research/corpus/scripts/pr-history-read.cjs --ids a-01,a-02 | --kind a --from 0 --count 20
//          [--lines 40] [--full] [--named]
"use strict";

const { join } = require("node:path");

const l = require("./pr-lib.cjs");

const SLUG = { "next.js": "vercel/next.js", vscode: "microsoft/vscode" };
const TEST =
  /(?:^|\/)(?:__tests__|tests?|e2e|fixtures?|playground|integration)\/|\.(?:test|spec)\./u;
const CODE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro|rs)$/u;
const ids = new Set((l.arg("ids", "") || "").split(",").filter(Boolean));
const kind = l.arg("kind", null);
const from = Number(l.arg("from", "0"));
const count = Number(l.arg("count", "20"));
const max = Number(l.arg("lines", "36"));
const context = Number(l.arg("context", "0"));
const list = l
  .readJsonl(
    join(
      l.OUT_DIR,
      l.flag("named") ? "history-named.jsonl" : "history-candidates.jsonl"
    )
  )
  .filter((c) => (ids.size > 0 ? ids.has(c.id) : c.kind === kind))
  .slice(ids.size > 0 ? 0 : from, ids.size > 0 ? undefined : from + count);
const line = (x) =>
  x
    .replaceAll("\t", " ")
    .replace(/^([+-])\s+/u, "$1 ")
    .slice(0, 170);
const show = (file, patch, budget) => {
  const lines = patch
    .split("\n")
    .filter(
      (x) =>
        (context > 0 ? /^[ +@-]/u : /^[+-]/u).test(x) &&
        !/^(?:\+\+\+|---)/u.test(x) &&
        x.slice(1).trim() !== "" &&
        !/^[+-]\s*(?:import\b|\*|\/\/\s*$)/u.test(x)
    );
  if (lines.length === 0) {
    return 0;
  }
  console.log(`  @ ${file}`);
  for (const x of lines.slice(0, budget)) {
    console.log(`    ${line(x)}`);
  }
  if (lines.length > budget) {
    console.log(`    … ${lines.length - budget} more`);
  }
  return Math.min(lines.length, budget);
};
for (const c of list) {
  const body = c.body
    .replaceAll(/Co-authored-by:[^\n]*/giu, "")
    .replaceAll(/\s+/gu, " ")
    .slice(0, l.flag("full") ? 1500 : 330);
  console.log(
    `\n### ${c.id} [${c.list}] ${c.repo} ${c.sha.slice(0, 10)} ${c.date.slice(0, 10)} — ${c.subject.slice(0, 160)}`
  );
  if (body.trim()) {
    console.log(`  ${body}`);
  }
  if (c.term) {
    console.log(`  (term: ${c.term})`);
  }
  if (/^[ab][12]$/u.test(c.list) && !l.flag("full")) {
    let budget = max;
    for (const h of c.hits) {
      if (budget <= 0) {
        break;
      }
      console.log(
        `  @ ${h.file} ${h.rows
          .map((r) =>
            r.copied
              ? `copied ${r.code}`
              : `${r.line} ${r.fn}(${r.name}) ${r.form}${r.via ? ` via ${r.via}` : ""}: ${r.code}`
          )
          .join(" ¦ ")
          .slice(0, 420)}`
      );
      for (const k of h.hunks) {
        for (const x of [
          ...k.removed.map((y) => `-${y}`),
          ...k.added.map((y) => `+${y}`),
        ].slice(0, 18)) {
          if (x.slice(1).trim()) {
            console.log(`    ${line(x)}`);
            budget -= 1;
          }
        }
      }
    }
    continue;
  }
  let files = [];
  if (SLUG[c.repo]) {
    const r = l.run(
      "gh",
      [
        "api",
        "--method",
        "GET",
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
    files = JSON.parse(r.stdout).filter((f) => f.p && CODE.test(f.f));
  } else {
    files = l
      .git(join(l.HISTORY_DIR, `${c.repo}.git`), [
        "show",
        "--diff-merges=first-parent",
        l.flag("full") ? "-U4" : "-U0",
        "--format=",
        "-M",
        c.sha,
      ])
      .split(/^diff --git /mu)
      .slice(1)
      .map((p) => ({ f: /b\/(\S+)$/mu.exec(p.split("\n")[0])?.[1] ?? "?", p }))
      .filter((f) => CODE.test(f.f));
  }
  let budget = max;
  for (const f of [
    ...files.filter((x) => !TEST.test(x.f)),
    ...files.filter((x) => TEST.test(x.f)),
  ].slice(0, 7)) {
    if (budget > 0) {
      budget -= show(f.f, f.p, budget);
    }
  }
}
