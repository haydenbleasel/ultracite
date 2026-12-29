// Prints the reading list for the history labels (ta-history.cjs --candidates) with each commit's
// diff, for a person or an agent to label. For Next.js and VS Code, whose clones hold no blobs, the
// diff comes from GitHub's API through `gh`, read-only, and is kept in out/test-assertions/api/.
// Usage: node research/corpus/scripts/ta-history-read.cjs --kind await [--from 0] [--count 10]
//        node research/corpus/scripts/ta-history-read.cjs --ids await-01,only-03 [--lines 60] [--grep x]
"use strict";

const {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} = require("node:fs");
const { join } = require("node:path");

const l = require("./ta-lib.cjs");
const { gitDir, isTest } = require("./ta-history.cjs");

const SLUG = { "next.js": "vercel/next.js", vscode: "microsoft/vscode" };
const CODE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$|(?:^|\/)package\.json$/u;

// One GET, kept on disk so a second reading asks for nothing.
const api = (path, jq) => {
  const dir = join(l.OUT_DIR, "api");
  mkdirSync(dir, { recursive: true });
  const at = join(
    dir,
    `${path.replaceAll(/[^\w.-]+/gu, "_").slice(0, 200)}.json`
  );
  if (existsSync(at)) {
    return JSON.parse(readFileSync(at, "utf8"));
  }
  const r = l.run("gh", ["api", path, ...(jq ? ["--jq", jq] : [])], {
    timeout: 60_000,
  });
  if (r.status !== 0) {
    throw new Error(`${path}: ${r.stderr.slice(0, 200)}`);
  }
  const value = JSON.parse(r.stdout);
  writeFileSync(at, JSON.stringify(value));
  return value;
};
const patchesOf = (repo, sha) => {
  if (SLUG[repo]) {
    return api(
      `repos/${SLUG[repo]}/commits/${sha}`,
      "[.files[] | {f: .filename, from: .previous_filename, status: .status, p: .patch}]"
    ).map((x) => ({ ...x, p: x.p ?? "" }));
  }
  return l
    .git(gitDir(repo), [
      "show",
      "--diff-merges=first-parent",
      "-U3",
      "--format=",
      "-M",
      sha,
      "--",
      "*.ts",
      "*.tsx",
      "*.js",
      "*.jsx",
      "*.mts",
      "*.mjs",
      "*.cjs",
      "*.vue",
      "*.svelte",
      "*.astro",
      "*package.json",
    ])
    .split(/^diff --git /mu)
    .slice(1)
    .map((p) => ({
      f: /b\/(\S+)$/mu.exec(p.split("\n")[0])?.[1] ?? "?",
      from: /^rename from (.+)$/mu.exec(p)?.[1],
      p: p.slice(p.indexOf("\n@@") + 1),
      status: /^new file/mu.test(p)
        ? "added"
        : /^deleted file/mu.test(p)
          ? "removed"
          : "modified",
    }));
};
const printOne = (
  c,
  { body = 500, lines = 40, files = 4, grep = null } = {}
) => {
  console.log(
    `\n### ${c.id} ${c.repo} ${c.sha.slice(0, 10)} ${c.date.slice(0, 10)} — ${c.subject}`
  );
  const text = c.body
    .replaceAll(/\s+/gu, " ")
    .replaceAll(/Co-authored-by:.*?>/giu, "")
    .trim();
  if (text) {
    console.log(`  ${text.slice(0, body)}`);
  }
  console.log(
    `  [${c.tests} test files, ${c.others} other code files${c.term ? `; term: ${c.term}` : ""}]`
  );
  const all = patchesOf(c.repo, c.sha).filter((x) => CODE.test(x.f));
  const hit = new Set(c.hits.map((h) => h.file));
  const order = [
    ...all.filter((x) => hit.has(x.f)),
    ...all.filter((x) => !hit.has(x.f) && isTest(x.f)),
    ...all.filter((x) => !hit.has(x.f) && !isTest(x.f)),
  ];
  for (const h of c.hits.slice(0, 5)) {
    console.log(`  * ${h.how}: ${h.line.slice(0, 150)}`);
  }
  for (const x of order.slice(0, files)) {
    console.log(`  @ ${x.f}${x.from ? ` (from ${x.from})` : ""} ${x.status}`);
    let shown = x.p
      .split("\n")
      .filter((y) => y && !/^(?:index|similarity|---|\+\+\+)/u.test(y));
    const wanted = c.hits.filter((h) => h.file === x.f).map((h) => h.line);
    if (wanted.length > 0 && shown.length > lines) {
      const near = new Set();
      shown.forEach((y, i) => {
        if (
          wanted.some((w) => y.slice(1).trim().replaceAll(/\s+/gu, " ") === w)
        ) {
          for (let k = i - 12; k < i + 14; k += 1) {
            near.add(k);
          }
        }
      });
      shown = shown.filter((_, i) => near.size === 0 || near.has(i));
    }
    if (grep) {
      shown = shown.filter((y) => new RegExp(grep, "iu").test(y));
    }
    for (const y of shown.slice(0, lines)) {
      console.log(
        `    ${y
          .replaceAll("\t", " ")
          .replace(
            /^([+-]?)(\s*)/u,
            (_, s, w) => `${s || " "}${" ".repeat(Math.min(w.length, 6))}`
          )
          .slice(0, 150)}`
      );
    }
    if (shown.length > lines) {
      console.log(`    … ${shown.length - lines} more lines`);
    }
  }
  if (order.length > files) {
    console.log(
      `  … and ${order.length - files} more: ${order
        .slice(files, files + 6)
        .map((x) => x.f)
        .join(", ")}`
    );
  }
};

module.exports = { api, patchesOf, printOne, SLUG };
if (require.main === module) {
  const ids = new Set((l.arg("ids", "") || "").split(",").filter(Boolean));
  const kind = l.arg("kind", null);
  const from = Number(l.arg("from", "0"));
  const count = Number(l.arg("count", "40"));
  const list = l
    .readJsonl(join(l.OUT_DIR, "history-candidates.jsonl"))
    .filter((c) => (kind ? c.kind === kind : ids.has(c.id)))
    .slice(from, from + count);
  for (const c of list) {
    try {
      printOne(c, {
        body: Number(l.arg("body", "500")),
        files: Number(l.arg("files", "4")),
        grep: l.arg("grep", null),
        lines: Number(l.arg("lines", "40")),
      });
    } catch (error) {
      console.log(`  no diff: ${error.message.slice(0, 200)}`);
    }
  }
}
