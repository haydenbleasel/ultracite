// Item 5: which of the two caused bugs, giving a parameter a new value or changing the object it
// points at? The protocol, with the search terms and the number of candidates per kind, was written
// before the search ran: results/param-reassign/history-protocol.json.
//
//   --scan        reads every mainline commit in the six clones that hold their blobs, and the message
//                 of every mainline commit in all eight. For a fix, each changed file is parsed before
//                 and after, and what every function does to its parameters is compared. Writes
//                 out/param-reassign/history-hits.jsonl and results/param-reassign/history-scan.json
//   --candidates  draws the reading list; writes out/param-reassign/history-candidates.jsonl
//   (default)     pr-history-report.cjs: joins the labels, dates each bug and runs the rule on it
//
// Git runs with GIT_NO_LAZY_FETCH=1: nothing is fetched.
// Usage: node research/corpus/scripts/pr-history.cjs --scan | --candidates | (nothing)
"use strict";

const { spawn, spawnSync } = require("node:child_process");
const { join } = require("node:path");
const readline = require("node:readline");

const l = require("./pr-lib.cjs");
const { SCOPES } = require("./swe-history.cjs");

const DIFF_REPOS = ["zod", "hono", "trpc", "vite", "astro", "excalidraw"];
const MESSAGE_ONLY = ["next.js", "vscode"];
const REPOS = [...DIFF_REPOS, ...MESSAGE_ONLY];
const SEED = 20_261_229;
const gitDir = (name) => join(l.HISTORY_DIR, `${name}.git`);
const env = {
  ...process.env,
  GIT_NO_LAZY_FETCH: "1",
  GIT_TERMINAL_PROMPT: "0",
};
const CODE = /\.(?:[cm]?[jt]sx?)$/u;
const SKIP =
  /(?:^|\/)(?:__tests__|tests?|e2e|fixtures?|__fixtures__|playground|examples?|benchmarks?|bench|dist|compiled|vendor|docs?|locales?|mocks?|__mocks__)\/|\.(?:test|spec|stories|bench)\.|\.min\.|\.d\.ts$/u;
const FIX =
  /\b(?:fix(?:es|ed|ing)?|bugs?|regress\w*|revert\w*|crash\w*|incorrect\w*|wrong\w*|broken|handl\w+|prevent\w*|avoid\w*|ensur\w+|should|allow\w*|respect\w*|do(?:es)? not|do(?:es)?n['’]?t)\b/iu;
const TERMS = {
  a: /reassign|no-param-reassign|noParameterAssign|overwrit(?:e|es|ing|ten)\b|overrid(?:e|es|ing|den)\b.{0,40}\b(?:param\w*|argument|variable|value)\b|clobber|shadow(?:ed|ing|s)\b|original (?:value|argument|input|url|path|name|options|request|error)\b|wrong (?:variable|value|argument)\b|stale (?:value|variable|argument)\b|\b(?:param|parameter|argument)s? (?:is|was|were|being|gets?) (?:changed|modified|replaced|lost)\b/iu,
  b: /mutat|\bin[- ]place\b|side[- ]effects?\b|shared (?:object|reference|state|array|options|config|instance)|same (?:object|reference|array|instance)\b|\bclon(?:e|es|ed|ing)\b|(?:shallow|deep|defensive) cop(?:y|ies)|\bcopy (?:of|the)\b|frozen|\bfreez|readonly|read-only|immutab|modif(?:y|ies|ied|ying) (?:the )?(?:input|original|argument|options|config|user|passed)|leak(?:s|ed|ing)? (?:between|across|into)\b/iu,
};
const MARK = "\u0001commit\u0001";
const streamGit = (name, args, onLine) =>
  new Promise((done, fail) => {
    const p = spawn("git", ["-C", gitDir(name), ...args], {
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let err = "";
    p.stderr.on("data", (d) => {
      err += d;
    });
    const rl = readline.createInterface({
      crlfDelay: Number.POSITIVE_INFINITY,
      input: p.stdout,
    });
    rl.on("line", onLine);
    rl.on("close", () => {});
    p.on("close", (code) =>
      code === 0 ? done() : fail(new Error(`${name}: ${err.slice(0, 400)}`))
    );
  });
const readBlobs = (name, oids) => {
  const out = new Map();
  for (let i = 0; i < oids.length; i += 400) {
    const r = spawnSync("git", ["-C", gitDir(name), "cat-file", "--batch"], {
      env,
      input: Buffer.from(`${oids.slice(i, i + 400).join("\n")}\n`),
      maxBuffer: 1 << 30,
      timeout: 120_000,
    });
    let at = 0;
    const buf = r.stdout;
    while (at < buf.length) {
      const nl = buf.indexOf(10, at);
      const head = buf.subarray(at, nl).toString();
      const m = /^(\w+) blob (\d+)$/u.exec(head);
      at = nl + 1;
      if (m) {
        const size = Number(m[2]);
        out.set(m[1], buf.subarray(at, at + size).toString("utf8"));
        at += size + 1;
      }
    }
  }
  return out;
};

// ── what each function does to its parameters, without types ───────────
// A mutating method counts by its name alone here (`.push()`, `.sort()`, `.set()`), whatever it's
// called on.
const summaryOf = (rel, text) => {
  const { checker, sf } = l.namesOnly(rel, text);
  const inv = l.inventoryFile(checker, sf, { types: false });
  const rows = [];
  for (const e of inv.events) {
    if (e.kind === "change" && e.fresh) {
      continue;
    }
    rows.push({
      kind: e.kind === "reassign" ? "a" : "b",
      fn: e.param.fn.name,
      name: e.param.name,
      form: e.kind === "reassign" ? e.why : e.form,
      via: e.via ?? null,
      line: e.line,
      code: l.flat(text.slice(e.start, e.end)).slice(0, 200),
    });
  }
  for (const u of inv.unresolved) {
    rows.push({
      kind: "b",
      fn: u.param.fn.name,
      name: u.param.name,
      form: `.${u.method}()`,
      via: u.via,
      line: u.line,
      code: u.text,
    });
  }
  return rows;
};
const countOf = (rows) => {
  const m = new Map();
  for (const r of rows) {
    const k = `${r.kind}|${r.fn}|${r.name}`;
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
};

// ── a copy where there was none ────────────────────────────────────────
const X = String.raw`[A-Za-z_$][\w$]*(?:(?:\?\.|\.)[A-Za-z_$#][\w$]*)*`;
const COPIES = [
  new RegExp(String.raw`\[\s*\.\.\.\s*(${X})\s*\]`, "gu"),
  new RegExp(String.raw`\{\s*\.\.\.\s*(${X})`, "gu"),
  new RegExp(String.raw`(${X})\.slice\(\s*(?:0\s*)?\)`, "gu"),
  new RegExp(
    String.raw`\b(?:structuredClone|cloneDeep|clone|deepClone|deepCopy|Array\.from|new (?:Map|Set|Headers|URL|URLSearchParams))\(\s*(${X})\s*[,)]`,
    "gu"
  ),
  new RegExp(String.raw`Object\.assign\(\s*\{\s*\}\s*,\s*(${X})`, "gu"),
  new RegExp(
    String.raw`(${X})\.(?:toSorted|toReversed|toSpliced|with)\(`,
    "gu"
  ),
];
const copiesIn = (lines) => {
  const out = new Set();
  for (const line of lines) {
    for (const re of COPIES) {
      for (const m of line.matchAll(re)) {
        out.add(m[1]);
      }
    }
  }
  return out;
};
const escape = (s) => s.replaceAll(/[$.*+?^{}()|[\]\\]/gu, "\\$&");
const copyHits = (removed, added) => {
  const now = copiesIn(added);
  if (now.size === 0) {
    return [];
  }
  const was = copiesIn(removed);
  return [...now].filter(
    (x) =>
      !was.has(x) &&
      removed.some((r) =>
        new RegExp(String.raw`(?<![\w$.])${escape(x)}(?![\w$])`, "u").test(r)
      )
  );
};

const partOf = (name) => join(l.OUT_DIR, "history-parts", `${name}.json`);
const scanRepo = async (name) => {
  const mine = { codeCommits: 0, commits: 0, fixes: 0, unread: 0 };
  const hits = [];
  const messages = new Map();
  let current = null;
  await streamGit(
    name,
    ["log", "--first-parent", `--format=${MARK}%H\u0001%cI\u0001%s%n%b`],
    (line) => {
      if (line.startsWith(MARK)) {
        const [sha, date, subject] = line.slice(MARK.length).split("\u0001");
        current = { body: "", date, repo: name, sha, subject };
        messages.set(sha, current);
        mine.commits += 1;
      } else if (current) {
        current.body += `${line}\n`;
      }
    }
  );
  for (const c of messages.values()) {
    const text = `${c.subject}\n${c.body}`;
    for (const [kind, re] of Object.entries(TERMS)) {
      if (re.test(text) && FIX.test(c.subject)) {
        hits.push({
          ...c,
          body: c.body.slice(0, 1500),
          from: "message",
          kind,
          list: "message",
          term: re.exec(text)[0],
        });
      }
    }
  }
  if (DIFF_REPOS.includes(name)) {
    const files = [];
    let commit = null;
    let raws = new Map();
    let file = null;
    let hunk = null;
    const startFile = (path) => {
      const r = raws.get(path);
      file =
        r && CODE.test(path) && !SKIP.test(path)
          ? { ...r, hunks: [], path, sha: commit }
          : null;
      if (file) {
        files.push(file);
      }
      hunk = null;
    };
    await streamGit(
      name,
      [
        "log",
        "--first-parent",
        "--diff-merges=first-parent",
        "--raw",
        "--no-abbrev",
        "-p",
        "-U0",
        "--no-color",
        "--no-ext-diff",
        "-M",
        `--format=${MARK}%H`,
        "--",
        ...SCOPES[name],
      ],
      (line) => {
        if (line.startsWith(MARK)) {
          commit = line.slice(MARK.length);
          raws = new Map();
          file = null;
          mine.codeCommits += 1;
          if (FIX.test(messages.get(commit)?.subject ?? "")) {
            mine.fixes += 1;
          } else {
            commit = null;
          }
        } else if (!commit) {
          // not a fix
        } else if (line.startsWith(":")) {
          const m =
            /^:\d+ \d+ (\w+) (\w+) ([A-Z])\d*\t([^\t]+)(?:\t([^\t]+))?$/u.exec(
              line
            );
          if (m && !/^0+$/u.test(m[1]) && !/^0+$/u.test(m[2])) {
            raws.set(m[5] ?? m[4], { after: m[2], before: m[1] });
          }
        } else if (line.startsWith("+++ b/")) {
          startFile(line.slice(6));
        } else if (line.startsWith("diff --git")) {
          file = null;
          hunk = null;
        } else if (file && line.startsWith("@@")) {
          const m = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))?/u.exec(line);
          hunk = {
            added: [],
            newFrom: Number(m[3]),
            oldFrom: Number(m[1]),
            oldLines: Number(m[2] ?? 1),
            removed: [],
          };
          file.hunks.push(hunk);
        } else if (hunk && line.startsWith("-")) {
          hunk.removed.push(line.slice(1));
        } else if (hunk && line.startsWith("+")) {
          hunk.added.push(line.slice(1));
        }
      }
    );
    const want = files.filter((f) => f.hunks.some((h) => h.removed.length > 0));
    mine.filesRead = want.length;
    for (let i = 0; i < want.length; i += 200) {
      const slice = want.slice(i, i + 200);
      const blobs = readBlobs(name, [
        ...new Set(slice.flatMap((f) => [f.before, f.after])),
      ]);
      for (const f of slice) {
        const before = blobs.get(f.before);
        const after = blobs.get(f.after);
        if (before === undefined || after === undefined) {
          mine.unread += 1;
          continue;
        }
        if (before.length > 1_500_000) {
          continue;
        }
        const c = messages.get(f.sha);
        const head = {
          body: c.body.slice(0, 1500),
          date: c.date,
          file: f.path,
          from: "diff",
          repo: name,
          sha: f.sha,
          subject: c.subject,
        };
        const was = summaryOf(f.path, before);
        if (was.length > 0) {
          const counts = countOf(was);
          const now = countOf(summaryOf(f.path, after));
          const touched = (line) =>
            f.hunks.some(
              (h) =>
                h.oldLines > 0 &&
                line >= h.oldFrom &&
                line < h.oldFrom + h.oldLines
            );
          const gone = was.filter((r) => {
            const k = `${r.kind}|${r.fn}|${r.name}`;
            return touched(r.line) && (now.get(k) ?? 0) < counts.get(k);
          });
          for (const kind of ["a", "b"]) {
            const rows = gone.filter((r) => r.kind === kind);
            if (rows.length > 0) {
              hits.push({
                ...head,
                hunks: f.hunks
                  .filter((h) =>
                    rows.some(
                      (r) =>
                        r.line >= h.oldFrom && r.line < h.oldFrom + h.oldLines
                    )
                  )
                  .slice(0, 3)
                  .map((h) => ({
                    added: h.added.slice(0, 16),
                    line: h.oldFrom,
                    removed: h.removed.slice(0, 16),
                  })),
                kind,
                list: `${kind}1`,
                rows: rows.slice(0, 5),
              });
            }
          }
        }
        for (const h of f.hunks) {
          if (h.removed.length > 60 || h.added.length > 80) {
            continue;
          }
          const xs = copyHits(h.removed, h.added);
          if (xs.length > 0) {
            hits.push({
              ...head,
              hunks: [
                {
                  added: h.added.slice(0, 16),
                  line: h.oldFrom,
                  removed: h.removed.slice(0, 16),
                },
              ],
              kind: "b",
              list: "b2",
              rows: xs.slice(0, 4).map((x) => ({ code: x, copied: true })),
            });
          }
        }
      }
    }
  }
  l.writeJson(partOf(name), { hits, head: l.gitHead(gitDir(name)), mine });
  console.log(name, JSON.stringify(mine), hits.length);
};
const scan = async () => {
  const queue = [...REPOS].sort((a, b) => (b === "astro") - (a === "astro"));
  const next = () =>
    new Promise((done, fail) => {
      const name = queue.shift();
      if (!name) {
        done();
        return;
      }
      const p = spawn(
        process.execPath,
        ["--max-old-space-size=6144", __filename, "--one", name],
        { stdio: ["ignore", "inherit", "inherit"] }
      );
      p.on("close", (code) =>
        code === 0 ? next().then(done, fail) : fail(new Error(name))
      );
    });
  await Promise.all(Array.from({ length: 4 }, next));
  const parts = REPOS.map((n) => l.readJson(partOf(n)));
  const hits = parts.flatMap((p) => p.hits);
  const commitsOf = (list, kind, repos) =>
    new Set(
      hits
        .filter(
          (h) => h.list === list && h.kind === kind && repos.includes(h.repo)
        )
        .map((h) => `${h.repo}|${h.sha}`)
    ).size;
  const pools = {
    a: {
      "a reassignment gone (a1), six repos": commitsOf("a1", "a", DIFF_REPOS),
      "messages, six repos": commitsOf("message", "a", DIFF_REPOS),
      "messages, Next.js and VS Code": commitsOf("message", "a", MESSAGE_ONLY),
    },
    b: {
      "a change gone (b1), six repos": commitsOf("b1", "b", DIFF_REPOS),
      "a copy added (b2), six repos": commitsOf("b2", "b", DIFF_REPOS),
      "messages, six repos": commitsOf("message", "b", DIFF_REPOS),
      "messages, Next.js and VS Code": commitsOf("message", "b", MESSAGE_ONLY),
    },
  };
  l.writeJsonl(join(l.OUT_DIR, "history-hits.jsonl"), hits);
  l.writeJson(join(l.RESULTS_DIR, "history-scan.json"), {
    generated: l.GENERATED,
    clones: Object.fromEntries(REPOS.map((n, i) => [n, parts[i].head])),
    note: "Commits per list after the fix filter, before any was read.",
    pools,
    perRepo: Object.fromEntries(REPOS.map((n, i) => [n, parts[i].mine])),
  });
  console.log(JSON.stringify(pools, null, 1));
};

// ── the reading list ───────────────────────────────────────────────────
const candidates = () => {
  const hits = l.readJsonl(join(l.OUT_DIR, "history-hits.jsonl"));
  const out = [];
  for (const [kind, lists] of [
    [
      "a",
      [
        ["a1", DIFF_REPOS, 40],
        ["message", DIFF_REPOS, 20],
        ["message", MESSAGE_ONLY, 10],
      ],
    ],
    [
      "b",
      [
        ["b1", DIFF_REPOS, 20],
        ["b2", DIFF_REPOS, 20],
        ["message", DIFF_REPOS, 20],
        ["message", MESSAGE_ONLY, 10],
      ],
    ],
  ]) {
    const taken = new Set();
    for (const [list, repos, quota] of lists) {
      const queues = repos.map((repo) => {
        const mine = hits.filter(
          (h) =>
            h.kind === kind &&
            h.list === list &&
            h.repo === repo &&
            !taken.has(`${repo}|${h.sha}`)
        );
        return l.shuffle(
          [...Map.groupBy(mine, (h) => h.sha).values()].sort((x, y) =>
            x[0].sha.localeCompare(y[0].sha)
          ),
          SEED
        );
      });
      let n = 0;
      while (n < quota && queues.some((q) => q.length > 0)) {
        for (const q of queues) {
          if (n < quota && q.length > 0) {
            const group = q.shift();
            taken.add(`${group[0].repo}|${group[0].sha}`);
            n += 1;
            out.push({
              id: `${kind}-${String(out.filter((x) => x.kind === kind).length + 1).padStart(2, "0")}`,
              kind,
              list:
                list === "message"
                  ? repos === MESSAGE_ONLY
                    ? "messages, blobless"
                    : "messages"
                  : list,
              repo: group[0].repo,
              sha: group[0].sha,
              date: group[0].date,
              subject: group[0].subject,
              body: group[0].body,
              term: group[0].term ?? null,
              hits: group.slice(0, 4).map(({ file, hunks, rows }) => ({
                file,
                hunks,
                rows,
              })),
            });
          }
        }
      }
    }
  }
  l.writeJsonl(join(l.OUT_DIR, "history-candidates.jsonl"), out);
  console.log(l.countBy(out, (c) => `${c.kind} ${c.list}`));
};

module.exports = { DIFF_REPOS, FIX, REPOS, SKIP, gitDir, summaryOf };
if (require.main === module) {
  if (l.arg("one", null)) {
    scanRepo(l.arg("one"));
  } else if (l.flag("scan")) {
    scan();
  } else if (l.flag("candidates")) {
    candidates();
  } else {
    require("./pr-history-report.cjs");
  }
}
