// Items 5 and 7: catches in the history clones, read version by version.
//
//   --scan       every mainline commit (--first-parent) that changes a measured file: the handlers
//                in each changed file before and after, matched, and one row for every handler that
//                was added, or changed in what it does with the error (silent to reported, a cause
//                gained, and the other way round), and for every silent one that went. A handler whose text moved within the commit
//                isn't counted as added. Blobs come from the clone only (GIT_NO_LAZY_FETCH=1);
//                Next.js and VS Code are blobless clones, so versions they lack are counted and
//                skipped.
//   --candidates the reading list for the hand labels: commits that made a silent handler speak or
//                attached a lost cause and whose subject reads like a fix, plus commits whose
//                message mentions swallowing, silencing, masking or hiding an error
//   (default)    results/swallowed-errors/history.json: counts by year, and the labelled fixes from
//                history-labels.json with how long each handler had been silent
//
// Usage: node research/corpus/scripts/swe-history.cjs --scan [--repo zod]
//        node research/corpus/scripts/swe-history.cjs --candidates
//        node research/corpus/scripts/swe-history.cjs
"use strict";

const { spawn } = require("node:child_process");
const { createHash } = require("node:crypto");
const { createWriteStream, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./swe-lib.cjs");

const SCAN_DIR = join(l.OUT_DIR, "history-scan");
const NEXT_DIRS = [
  "bin",
  "build",
  "cli",
  "client",
  "export",
  "lib",
  "pages",
  "server",
  "shared",
  "telemetry",
  "trace",
  "next-server",
  "types",
];
// Where each repo kept the code it ships, over its whole history (length-history.cjs's scopes,
// copied because that file loads SonarJS).
const SCOPES = {
  astro: ["packages/astro/src", "src"],
  excalidraw: [
    "packages/excalidraw",
    "packages/element/src",
    "packages/common/src",
    "packages/math/src",
    "packages/utils/src",
    "src",
  ],
  hono: ["src"],
  "next.js": [
    "packages/next/src",
    ...NEXT_DIRS.map((d) => `packages/next/${d}`),
  ],
  trpc: [
    "client",
    "next",
    "openapi",
    "react",
    "react-query",
    "server",
    "tanstack-react-query",
    "upgrade",
  ].map((p) => `packages/${p}/src`),
  vite: ["packages/vite/src", "src"],
  vscode: ["src/vs/editor/common"],
  zod: ["packages/zod/src", "src"],
};
const NOT_SOURCE =
  /(?:^|\/)(?:__tests__|__mocks__|tests?|fixtures|benchmarks?|e2e|compiled|vendor|third-party|locales)\/|\.(?:test|spec|bench)\.|\.d\.[cm]?ts$|\.stories\./u;
const KEYWORDS =
  /swallow|silent(?:ly)?\b.{0,40}(?:error|fail|exception|catch|ignor|drop)|(?:error|fail\w*|exception)s?.{0,40}silent|mask(?:s|ed|ing)?\b.{0,30}(?:error|fail|exception|cause)|hid(?:e|es|den|ing)\b.{0,30}(?:error|fail|exception|cause)|(?:error|exception)s?\b.{0,30}(?:hidden|masked|swallowed|lost|ignored|dropped|discarded)|\b(?:error|preserve|original|include|add|attach|set|forward|pass)\b.{0,30}\bcause\b|\bcause\b.{0,30}\berror|ignor(?:e|es|ed|ing) (?:the |an |any |all )?(?:errors?|failures?|exceptions?)|empty catch|original error|underlying error|surface (?:the |an )?(?:error|fail)|don't catch|unhandled/iu;
const FIXISH =
  /\bfix|bug|swallow|silent|mask|hid(?:e|ing|den)|surface|report|propagat|rethrow|re-throw|throw|error|cause|crash|broken|correct|warn/iu;

const gitDir = (name) => join(l.HISTORY_DIR, `${name}.git`);
const env = {
  ...process.env,
  GIT_NO_LAZY_FETCH: "1",
  GIT_TERMINAL_PROMPT: "0",
};
const sha1 = (s) => createHash("sha1").update(s).digest("hex").slice(0, 12);
const flat = (s) => s.replaceAll(/\s+/gu, " ").trim();

// one `git cat-file --batch` per repo; a request answers with the blob's text or null
const blobReader = (name) => {
  const child = spawn("git", ["-C", gitDir(name), "cat-file", "--batch"], {
    env,
    stdio: ["pipe", "pipe", "ignore"],
  });
  let buf = Buffer.alloc(0);
  let need = null;
  const waiting = [];
  const pump = () => {
    for (;;) {
      if (need === null) {
        const nl = buf.indexOf(10);
        if (nl === -1) {
          return;
        }
        const head = buf.subarray(0, nl).toString();
        buf = buf.subarray(nl + 1);
        const m = / blob (\d+)$/u.exec(head);
        if (!m) {
          waiting.shift()(null);
          continue;
        }
        need = Number(m[1]);
      }
      if (buf.length < need + 1) {
        return;
      }
      const text = buf.subarray(0, need).toString("utf8");
      buf = buf.subarray(need + 1);
      need = null;
      waiting.shift()(text);
    }
  };
  const chunks = [];
  let size = 0;
  child.stdout.on("data", (d) => {
    chunks.push(d);
    size += d.length;
    // join only when there may be enough, so a large blob isn't copied once per chunk
    if (need === null || buf.length + size >= need + 1) {
      buf = Buffer.concat([buf, ...chunks]);
      chunks.length = 0;
      size = 0;
      pump();
    }
  });
  return {
    close: () => child.stdin.end(),
    read: (oid) =>
      /^0+$/u.test(oid)
        ? Promise.resolve("")
        : new Promise((done) => {
            waiting.push(done);
            child.stdin.write(`${oid}\n`);
          }),
  };
};

const summary = (h, text) => ({
  binding: h.binding,
  category: h.category,
  commentKind: h.commentKind,
  fn: h.fn,
  hasComment: h.comments.length > 0,
  kind: h.kind,
  line: h.line,
  lost: h.lostCauses,
  silent: h.silent,
  text: text.slice(h.start, h.end).slice(0, 900),
  // the statement this handler guards, for matching it across versions
  tried: sha1(flat(text.slice(h.tryStart, h.start))),
  callees: (h.tryCallees ?? []).join(","),
});
// Cheap test for "nothing near a catch changed", so most versions are never parsed.
const nearCatches = (text) => {
  const out = [];
  for (const m of text.matchAll(/\bcatch\b|\.then\(/gu)) {
    out.push(text.slice(Math.max(0, m.index - 400), m.index + 900));
  }
  return sha1(out.join("\u0000"));
};
const matchUp = (before, after) => {
  const left = new Set(before.keys());
  const pairs = new Map();
  const tries = [
    (a, b) =>
      a.tried === b.tried && flat(a.text) === flat(b.text) && a.fn === b.fn,
    (a, b) => a.tried === b.tried && a.fn === b.fn,
    (a, b) => a.tried === b.tried,
    (a, b) => a.fn === b.fn && a.callees === b.callees && a.kind === b.kind,
    (a, b) =>
      a.fn !== null &&
      a.fn === b.fn &&
      a.kind === b.kind &&
      flat(a.text) === flat(b.text),
    (a, b) => a.fn !== null && a.fn === b.fn && a.kind === b.kind,
  ];
  for (const same of tries) {
    for (const [i, b] of after.entries()) {
      if (pairs.has(i)) {
        continue;
      }
      for (const j of left) {
        if (same(before[j], b)) {
          pairs.set(i, j);
          left.delete(j);
          break;
        }
      }
    }
  }
  return { gone: [...left], pairs };
};

const scan = async (name) => {
  const sha = l.shaOf(name);
  const reader = blobReader(name);
  const child = spawn(
    "git",
    [
      "-C",
      gitDir(name),
      "-c",
      "core.quotePath=false",
      "log",
      sha,
      "--first-parent",
      "--diff-merges=first-parent",
      "--raw",
      "--no-abbrev",
      "--no-renames",
      "--format=@@@%H%x09%ct%x09%an%x09%s",
      "--",
      ...SCOPES[name],
    ],
    { env, stdio: ["ignore", "pipe", "ignore"] }
  );
  let log = "";
  for await (const d of child.stdout.setEncoding("utf8")) {
    log += d;
  }
  const commits = [];
  for (const line of log.split("\n")) {
    if (line.startsWith("@@@")) {
      const [h, ct, author, ...s] = line.slice(3).split("\t");
      commits.push({
        author,
        date: new Date(Number(ct) * 1000).toISOString().slice(0, 10),
        files: [],
        sha: h,
        subject: s.join("\t"),
      });
    } else if (line.startsWith(":")) {
      const m = /^:\d+ (\d+) ([0-9a-f]+) ([0-9a-f]+) ([AMDT])\t(.*)$/u.exec(
        line
      );
      if (
        m &&
        l.SOURCE_EXT.test(m[5]) &&
        !NOT_SOURCE.test(m[5]) &&
        m[1] !== "120000"
      ) {
        commits.at(-1).files.push({ after: m[3], before: m[2], file: m[5] });
      }
    }
  }
  const cache = new Map();
  const inventory = (oid, file, text) => {
    const key = `${oid}|${file.split(".").at(-1)}`;
    if (!cache.has(key)) {
      if (cache.size > 4000) {
        cache.clear();
      }
      let rows = [];
      try {
        rows = l
          .inventoryFile(file, text)
          .handlers.map((h) => summary(h, text));
      } catch (error) {
        console.error(`${name} ${file} ${oid}: ${error.message}`);
      }
      cache.set(key, rows);
    }
    return cache.get(key);
  };
  const out = createWriteStream(
    join(l.OUT_DIR, "history-scan", `${name}.jsonl`)
  );
  const stats = {
    commits: commits.length,
    commitsWithFiles: 0,
    filePairs: 0,
    missingBlobs: 0,
    parsedPairs: 0,
  };
  for (const c of commits) {
    if (c.files.length === 0) {
      continue;
    }
    stats.commitsWithFiles += 1;
    const added = [];
    const removed = [];
    const removedTexts = new Map();
    const rows = [];
    for (const f of c.files) {
      stats.filePairs += 1;
      const [a, b] = await Promise.all([
        reader.read(f.before),
        reader.read(f.after),
      ]);
      if (a === null || b === null) {
        stats.missingBlobs += 1;
        continue;
      }
      if (nearCatches(a) === nearCatches(b)) {
        continue;
      }
      stats.parsedPairs += 1;
      const before = a ? inventory(f.before, f.file, a) : [];
      const after = b ? inventory(f.after, f.file, b) : [];
      const { gone, pairs } = matchUp(before, after);
      for (const j of gone) {
        const k = `${before[j].tried}`;
        removedTexts.set(k, (removedTexts.get(k) ?? 0) + 1);
        if (before[j].silent) {
          removed.push({ file: f.file, g: before[j] });
        }
      }
      for (const [i, h] of after.entries()) {
        if (!pairs.has(i)) {
          added.push({ file: f.file, h });
          continue;
        }
        const g = before[pairs.get(i)];
        const change =
          g.silent && !h.silent
            ? "spoke-up"
            : !g.silent && h.silent
              ? "went-silent"
              : /\bcause\b/iu.test(h.text) && !/\bcause\b/iu.test(g.text)
                ? "cause-added"
                : g.lost === 0 && h.lost > 0
                  ? "cause-lost"
                  : null;
        if (change) {
          rows.push({ after: h, before: g, change, file: f.file });
        }
      }
    }
    for (const { file, h } of added) {
      const n = removedTexts.get(h.tried) ?? 0;
      if (n > 0) {
        removedTexts.set(h.tried, n - 1);
        continue;
      }
      rows.push({ after: h, change: "added", file });
    }
    // a silent handler that's gone and wasn't moved: either its code went, or the error now gets out
    for (const { file, g } of removed) {
      if ((removedTexts.get(g.tried) ?? 0) > 0) {
        rows.push({ before: g, change: "silent-removed", file });
      }
    }
    for (const r of rows) {
      out.write(
        `${JSON.stringify({ author: c.author, date: c.date, repo: name, sha: c.sha, subject: c.subject, ...r })}\n`
      );
    }
  }
  reader.close();
  await new Promise((done) => {
    out.end(done);
  });
  l.writeJson(join(SCAN_DIR, `${name}.stats.json`), stats);
  console.log(name, JSON.stringify(stats));
};

const keywordCommits = (name) =>
  l
    .git(gitDir(name), [
      "log",
      l.shaOf(name),
      "--first-parent",
      "--format=%H%x09%cs%x09%an%x09%s%x01%b%x02",
    ])
    .split("\u0002")
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      const [head, body = ""] = x.split("\u0001");
      const [sha, date, author, ...s] = head.split("\t");
      return { author, body, date, repo: name, sha, subject: s.join("\t") };
    })
    .filter(
      (c) => KEYWORDS.test(c.subject) || KEYWORDS.test(c.body.slice(0, 1500))
    );

const BOT =
  /\[bot\]|^Houston \(Bot\)$|^renovate|^dependabot|^Copilot$|^copilot-swe-agent/iu;
const RESULTS = join(l.RESULTS_DIR, "history.json");
const median = (xs) =>
  l.quantile(
    [...xs].sort((a, b) => a - b),
    0.5
  );

// The focus rules on the version just before the fix, joined to the handler that was at fault.
const lintBefore = async (items) => {
  const cwd = l.mkdirp(join(l.TMP, `history-${process.pid}`));
  const texts = new Map();
  for (const [i, x] of items.entries()) {
    x.rel = `f${i}/${x.file.split("/").at(-1)}`;
    l.mkdirp(join(cwd, `f${i}`));
    writeFileSync(join(cwd, x.rel), x.text);
    texts.set(x.rel, x.text);
  }
  const { rows } = await l.lintFocus({
    configDir: l.mkdirp(join(l.TMP, `history-cfg-${process.pid}`)),
    cwd,
    texts,
  });
  for (const x of items) {
    x.rules = { biome: [], eslint: [], oxlint: [] };
    for (const r of rows) {
      if (
        r.file === x.rel &&
        r.handler?.start === x.handler.start &&
        r.handler.kind === x.handler.kind &&
        !x.rules[r.linter].includes(r.key)
      ) {
        x.rules[r.linter].push(r.key);
      }
    }
  }
};

const summarize = async () => {
  const labels = l.readJson(join(l.RESULTS_DIR, "history-labels.json"));
  const scans = Object.fromEntries(
    l.CORE.map((name) => [name, l.readJsonl(join(SCAN_DIR, `${name}.jsonl`))])
  );
  const candidates = l.readJsonl(join(l.OUT_DIR, "history-candidates.jsonl"));
  const items = [];
  const confirmed = [];
  for (const c of labels.confirmed) {
    const [sha, date, author] = l
      .git(gitDir(c.repo), ["log", "-1", "--format=%H%x09%cs%x09%an", c.sha])
      .trim()
      .split("\t");
    const row = {
      ...c,
      author,
      category: null,
      date,
      heldFor: null,
      line: null,
      reportedBy: null,
      sha,
      since: null,
    };
    confirmed.push(row);
    if (c.find === null) {
      continue;
    }
    const text = l.git(gitDir(c.repo), ["cat-file", "-p", `${sha}^:${c.file}`]);
    const all = l.inventoryFile(c.file, text).handlers;
    const changed = scans[c.repo].filter(
      (r) => r.sha === sha && r.file === c.file && r.before
    );
    const fits = all.filter((h) => text.slice(h.start, h.end).includes(c.find));
    const handler =
      fits.find((h) => changed.some((r) => r.before.line === h.line)) ??
      (fits.length === 1 ? fits[0] : null);
    if (!handler) {
      throw new Error(
        `${c.repo} ${c.sha}: ${fits.length} handlers match ${c.find}`
      );
    }
    row.line = handler.line;
    row.category = handler.category;
    items.push({ all, file: c.file, handler, row, text });
    // first seen: the earliest commit that added this handler, by text, or by function and call
    const mine = summary(handler, text);
    const same = scans[c.repo]
      .filter((r) => r.after && r.date <= date && r.sha !== sha)
      .filter(
        (r) =>
          (flat(r.after.text) === flat(mine.text) &&
            (r.after.tried === mine.tried ||
              (mine.fn && r.after.fn === mine.fn))) ||
          (mine.fn &&
            r.after.fn === mine.fn &&
            r.after.callees === mine.callees &&
            mine.callees)
      )
      .sort((a, b) => a.date.localeCompare(b.date));
    if (same.length > 0) {
      row.since = same[0].date;
      row.sinceSha = same[0].sha;
      row.heldFor = Math.round(
        (Date.parse(date) - Date.parse(same[0].date)) / 86_400_000
      );
    }
  }
  await lintBefore(items);
  for (const x of items) {
    x.row.reportedBy = x.rules;
  }
  // a rule that names the loss: an empty block, or a throw without its cause. A report about the
  // unused parameter doesn't, and its fix deletes the parameter.
  const NAMES_IT = new Set(["cause", "empty", "emptyFn"]);
  const inHandler = confirmed.filter((r) => r.reportedBy);
  const count = (linter, test) =>
    inHandler.filter((r) => r.reportedBy[linter].some(test)).length;
  const years = {};
  const wentSilent = [];
  for (const [repo, rows] of Object.entries(scans)) {
    for (const r of rows) {
      if (r.change === "went-silent" || r.change === "cause-lost") {
        wentSilent.push({
          change: r.change,
          date: r.date,
          file: r.file,
          line: r.after.line,
          repo,
          sha: r.sha,
          subject: r.subject,
        });
      }
      if (r.change === "added" && !BOT.test(r.author)) {
        const y = r.date.slice(0, 4);
        years[y] ??= {};
        years[y][repo] ??= {};
        const k = `${r.after.kind === "catch" ? "catch" : "rejection"}|${r.after.category}`;
        years[y][repo][k] = (years[y][repo][k] ?? 0) + 1;
      }
    }
  }
  const causeAdded = Object.entries(scans).flatMap(([repo, rows]) =>
    rows
      .filter(
        (r) =>
          r.change === "cause-added" ||
          (r.change === "added" && r.after.category === "wrapped-cause")
      )
      .map((r) => ({
        author: r.author,
        change: r.change,
        date: r.date,
        file: r.file,
        line: r.after.line,
        repo,
        sha: r.sha,
        subject: r.subject,
      }))
  );
  const held = confirmed.map((r) => r.heldFor).filter((d) => d !== null);
  const out = {
    generated: "2026-12-24",
    tools: l.toolVersions(),
    clones: Object.fromEntries(
      l.CORE.map((n) => [
        n,
        { sha: l.shaOf(n), ...l.readJson(join(SCAN_DIR, `${n}.stats.json`)) },
      ])
    ),
    note: "Mainline commits only. heldFor is in days, from the first commit in the scan that has the same handler (by its text and what it guards) to the fix: a lower bound, because a handler that was rewritten on the way counts from the rewrite.",
    candidates: {
      byMessage: candidates.filter((c) => c.keyword).length,
      byDiffOnly: candidates.filter((c) => !c.keyword).length,
      total: candidates.length,
      diffRead: labels.confirmed.length + labels.rejected.length,
      unreadable: labels.unreadable.length,
      rest: "read by subject line and, where the scan had one, the before and after of the handler",
    },
    summary: {
      confirmed: confirmed.length,
      byRepo: l.countBy(confirmed, (r) => r.repo),
      how: l.countBy(confirmed, (r) => r.how),
      fix: l.countBy(confirmed, (r) => r.fix),
      inHandler: inHandler.length,
      category: l.countBy(inHandler, (r) => r.category),
      heldFor: {
        n: held.length,
        medianDays: median(held),
        overAYear: held.filter((d) => d > 365).length,
        maxDays: Math.max(...held),
      },
      rulesBefore: Object.fromEntries(
        ["oxlint", "eslint", "biome"].map((k) => [
          k,
          {
            any: count(k, () => true),
            namesTheLoss: count(k, (key) => NAMES_IT.has(key)),
            byKey: Object.fromEntries(
              l.FOCUS_KEYS.map((key) => [key, count(k, (x) => x === key)])
            ),
          },
        ])
      ),
    },
    confirmed,
    causeAdded: {
      n: causeAdded.length,
      toExisting: causeAdded.filter((r) => r.change === "cause-added"),
      readByHand: {
        ...l.countBy(
          Object.entries(labels.causeAdded)
            .filter(([, v]) => Array.isArray(v))
            .flatMap(([k, v]) => v.map(() => k)),
          (k) => k
        ),
        note: labels.causeAdded.note,
      },
      newByYear: l.countBy(
        causeAdded.filter((r) => r.change === "added"),
        (r) => r.date.slice(0, 4)
      ),
      firstByRepo: Object.fromEntries(
        l.CORE.map((n) => [
          n,
          causeAdded
            .filter((r) => r.repo === n)
            .sort((a, b) => a.date.localeCompare(b.date))[0] ?? null,
        ])
      ),
    },
    otherWayRound: wentSilent,
    addedByYear: years,
  };
  l.writeJson(RESULTS, l.scrubDeep(out));
  console.log(JSON.stringify(out.summary, null, 1));
};

module.exports = {
  BOT,
  FIXISH,
  KEYWORDS,
  SCAN_DIR,
  SCOPES,
  gitDir,
  keywordCommits,
};

const main = async () => {
  l.mkdirp(SCAN_DIR);
  if (l.flag("scan")) {
    await scan(l.arg("repo", "zod"));
    return;
  }
  if (l.flag("candidates")) {
    const out = [];
    for (const name of l.CORE) {
      const rows = l.readJsonl(join(SCAN_DIR, `${name}.jsonl`));
      const bySha = Map.groupBy(
        rows.filter((r) =>
          ["cause-added", "silent-removed", "spoke-up"].includes(r.change)
        ),
        (r) => r.sha
      );
      const kw = new Map(keywordCommits(name).map((c) => [c.sha, c]));
      for (const sha of new Set([...bySha.keys(), ...kw.keys()])) {
        const rs = bySha.get(sha) ?? [];
        const c = kw.get(sha) ?? rs[0];
        const keyword = kw.has(sha);
        if (
          keyword ||
          (rs.some((r) => r.change !== "silent-removed")
            ? FIXISH
            : /swallow|silent|mask|hid(?:e|ing|den)|surface|propagat|rethrow|throw|error/iu
          ).test(c.subject)
        ) {
          out.push({
            changes: rs.map(({ after, before, change, file }) => ({
              after,
              before,
              change,
              file,
            })),
            date: c.date,
            keyword,
            repo: name,
            sha,
            subject: c.subject,
          });
        }
      }
    }
    l.writeJsonl(join(l.OUT_DIR, "history-candidates.jsonl"), out);
    console.log(
      out.length,
      l.countBy(
        out,
        (c) =>
          `${c.repo} ${c.keyword ? "keyword" : "diff"}${c.changes.length ? "+change" : ""}`
      )
    );
    return;
  }
  await summarize();
};
if (require.main === module) {
  main();
}
