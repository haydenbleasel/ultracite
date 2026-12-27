// Item 6: which mistake caused more bugs? The protocol, with the search terms and the number of
// candidates per kind, was written before the search ran: results/loose-equality/history-protocol.json.
//
//   --scan        reads the diff of every mainline commit in the six clones that hold their blobs, and
//                 the message of every mainline commit in all eight; writes out/loose-equality/
//                 history-hits.jsonl and results/loose-equality/history-scan.json (pool sizes)
//   --candidates  draws the reading list; writes out/loose-equality/history-candidates.jsonl
//   (default)     joins results/loose-equality/history-labels.json, adds how long each confirmed
//                 bug's line had been there, and writes results/loose-equality/history.json
//
// Git runs with GIT_NO_LAZY_FETCH=1: nothing is fetched.
// Usage: node research/corpus/scripts/leq-history.cjs --scan | --candidates | (nothing)
"use strict";

const { spawn } = require("node:child_process");
const { join } = require("node:path");
const readline = require("node:readline");

const l = require("./leq-lib.cjs");
const { SCOPES } = require("./swe-history.cjs");

const PROTOCOL = l.readJson(join(l.RESULTS_DIR, "history-protocol.json"));
const DIFF_REPOS = PROTOCOL.diffSearch.repos;
const MESSAGE_ONLY = ["next.js", "vscode"];
const REPOS = [...DIFF_REPOS, ...MESSAGE_ONLY];
const SEED = 20_261_226;
const gitDir = (name) => join(l.HISTORY_DIR, `${name}.git`);
const CODE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/u;
const SKIP =
  /(?:^|\/)(?:__tests__|tests?|e2e|fixtures?|__fixtures__|playground|examples?|benchmarks?|bench|dist|compiled|vendor|docs?|locales?|mocks?|__mocks__)\/|\.(?:test|spec|stories|bench)\.|\.min\.|\.d\.ts$/u;
const FIX =
  /\b(?:fix(?:es|ed|ing)?|bugs?|regress\w*|revert\w*|crash\w*|incorrect\w*|wrong\w*|broken|handl\w+|prevent\w*|avoid\w*|ensur\w+|should|allow\w*|respect\w*)\b/iu;

// ── how a line asks about an expression ─────────────────────────────────
const E = String.raw`[A-Za-z_$][\w$]*(?:(?:\?\.|!?\.)[A-Za-z_$#][\w$]*|(?:\?\.)?\[[^\][]*\]|\([^()]*\))*!?`;
const NOT_NAME = new Set(
  "if return while for else typeof void null undefined true false new await throw case in of instanceof const let var function async export default import from as".split(
    " "
  )
);
const norm = (x) => x.replaceAll(/\s|!(?=\.|$)|\?(?=\.)/gu, "");
const checksIn = (raw) => {
  const line = raw.replace(/\/\/.*$/u, "").replaceAll(/\/\*.*?\*\//gu, "");
  const out = [];
  const add = (x, form, y = null) => {
    const k = norm(x);
    if (k && !NOT_NAME.has(k)) {
      out.push({ form, x: k, y });
    }
  };
  const all = (re, f) => {
    for (const m of line.matchAll(re)) {
      f(m);
    }
  };
  all(
    new RegExp(
      String.raw`(${E})\s*([!=])=(=?)\s*(null|undefined|void 0)\b`,
      "gu"
    ),
    (m) => {
      add(
        m[1],
        m[3] === ""
          ? "loose empty"
          : m[4] === "null"
            ? "strict null"
            : "strict undefined"
      );
    }
  );
  all(
    new RegExp(String.raw`\b(null|undefined)\s*[!=]=(=?)\s*(${E})`, "gu"),
    (m) => {
      add(
        m[3],
        m[2] === ""
          ? "loose empty"
          : m[1] === "null"
            ? "strict null"
            : "strict undefined"
      );
    }
  );
  all(
    new RegExp(String.raw`typeof\s+(${E})\s*[!=]==?\s*["'](\w+)["']`, "gu"),
    (m) => {
      add(m[1], m[2] === "undefined" ? "strict undefined" : "typeof");
    }
  );
  all(new RegExp(String.raw`(${E})\s*\?\?`, "gu"), (m) => add(m[1], "nullish"));
  const V = String.raw`(?:${E}|-?\d[\w.]*|"[^"]*"|'[^']*'|\x60[^\x60]*\x60)`;
  all(new RegExp(String.raw`(${V})\s*([!=])=(=?)\s*(${V})`, "gu"), (m) => {
    const [, a, , strict, b] = m;
    if (
      /^(?:null|undefined|void)$/u.test(a) ||
      /^(?:null|undefined|void)$/u.test(b)
    ) {
      return;
    }
    if (/typeof\s+$/u.test(line.slice(0, m.index))) {
      return;
    }
    const literal = /^["'\x60\d-]/u;
    const x = literal.test(a) ? b : a;
    const y = literal.test(a) ? a : b;
    if (!literal.test(x)) {
      add(
        x,
        strict === ""
          ? "loose other"
          : /^(?:""|''|0|false)$/u.test(y)
            ? "explicit falsy"
            : "strict other",
        norm(y)
      );
    }
  });
  const end = String.raw`\s*(?:\)|&&|\|\||\?(?![.?])|$|\}|,|;)`;
  all(
    new RegExp(
      String.raw`(?:!!?|\bBoolean\()\s*(${E})(?!\s*(?:[=!]=|[<>]|instanceof|in\b))`,
      "gu"
    ),
    (m) => add(m[1], "truthy")
  );
  all(
    new RegExp(
      String.raw`(?:\bif\s*\(|\bwhile\s*\(|&&\s*|\|\|\s*|\()\s*(${E})(?=${end})`,
      "gu"
    ),
    (m) => {
      if (
        /^\s*(?:\)|&&|\|\||\?)/u.test(line.slice(m.index + m[0].length)) &&
        !/^\($/u.test(m[0].trim()[0])
      ) {
        add(m[1], "truthy");
      }
    }
  );
  all(new RegExp(String.raw`(${E})\s*(?:\|\||&&|\?(?![.?:]))`, "gu"), (m) => {
    if (
      !/(?:[=!]==?|<=?|(?<!=)>=?|\binstanceof|\bin|\btypeof)\s*$/u.test(
        line.slice(0, m.index)
      )
    ) {
      add(m[1], "truthy");
    }
  });
  return out;
};
const formsOf = (checks) => {
  const by = new Map();
  for (const c of checks) {
    if (!by.has(c.x)) {
      by.set(c.x, { forms: new Set(), loose: new Set() });
    }
    by.get(c.x).forms.add(c.form);
    if (c.form === "loose other") {
      by.get(c.x).loose.add(c.y);
    }
  }
  return by;
};
const WIDER = ["loose empty", "nullish", "truthy"];
const EXPLICIT = [
  "loose empty",
  "nullish",
  "strict null",
  "strict undefined",
  "explicit falsy",
  "typeof",
];
const compareHunk = (removed, added) => {
  const was = formsOf(removed.flatMap(checksIn));
  if (was.size === 0) {
    return [];
  }
  const now = formsOf(added.flatMap(checksIn));
  const text = norm(added.join(" "));
  const hits = [];
  for (const [x, w] of was) {
    const n = now.get(x);
    for (const y of w.loose) {
      if (!n?.loose.has(y) && (text.includes(x) || (y && text.includes(y)))) {
        hits.push({ kind: "i", x, y });
      }
    }
    if (!n) {
      continue;
    }
    const nul = w.forms.has("strict null");
    const und = w.forms.has("strict undefined");
    if (nul !== und && !WIDER.some((f) => w.forms.has(f))) {
      const other = nul ? "strict undefined" : "strict null";
      const to = [...WIDER, other].filter((f) => n.forms.has(f));
      if (to.length > 0) {
        hits.push({ kind: "ii", to, x });
      }
    }
    if (w.forms.has("truthy") && !EXPLICIT.some((f) => w.forms.has(f))) {
      const to = EXPLICIT.filter((f) => n.forms.has(f));
      if (to.length > 0) {
        hits.push({ kind: "iii", to, x });
      }
    }
    const looseGone =
      (w.forms.has("loose empty") && !n.forms.has("loose empty")) ||
      [...w.loose].some((y) => !n.loose.has(y));
    if (
      looseGone &&
      ["strict null", "strict undefined", "strict other"].some((f) =>
        n.forms.has(f)
      )
    ) {
      hits.push({ kind: "made strict", x });
    }
    if (
      ["strict null", "strict undefined", "strict other"].some((f) =>
        w.forms.has(f)
      ) &&
      [...w.forms].sort().join() !== [...n.forms].sort().join()
    ) {
      hits.push({ kind: "strict changed", x });
    }
  }
  return hits;
};

// ── the scan ───────────────────────────────────────────────────────────
const MARK = "\u0001commit\u0001";
const streamLog = (name, args, onLine) =>
  new Promise((done, fail) => {
    const p = spawn(
      "git",
      ["-C", gitDir(name), "log", "--first-parent", ...args],
      {
        env: {
          ...process.env,
          GIT_NO_LAZY_FETCH: "1",
          GIT_TERMINAL_PROMPT: "0",
        },
        stdio: ["ignore", "pipe", "pipe"],
      }
    );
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
const TERMS = {
  i: /eqeqeq|loose(?:ly)? (?:equal|compar)|double equals|coerci|coerced\b|coerces\b|strict(?:ly)? (?:equal|compar)|number vs\.? string|string vs\.? number/iu,
  ii: /[!=]==? ?(?:null|undefined)\b|\bnull (?:or|and|\/|&) ?undefined|undefined (?:or|and|\/|&) ?null|null\/undefined|undefined\/null|nullish(?! coalesc)|null checks?\b|undefined checks?\b|instead of (?:undefined|null)\b/iu,
  iii: /fals(?:e)?y\b|truthy|truthiness|empty string|\b(?:when|is|of|with|value) (?:it's |its )?`?0`?(?![\w.])|zero value|nullish coalesc|\?\?|`?\|\|`? operator|\bfalse value/iu,
  iv: /eqeqeq|strict(?:ly)? (?:equal|compar)|revert[^\n]*(?:lint|strict)|regress[^\n]*(?:lint|===)/iu,
};
const scan = async () => {
  const hits = [];
  // every diff hit for i, ii and iv's first half, fix or not: the second reading (--rest)
  const everything = [];
  const summary = {};
  await Promise.all(
    REPOS.map(async (name) => {
      const mine = { codeCommits: 0, commits: 0 };
      // messages
      let current = null;
      const messages = new Map();
      const close = () => {
        if (current) {
          messages.set(current.sha, current);
        }
      };
      await streamLog(
        name,
        [`--format=${MARK}%H\u0001%cI\u0001%s%n%b`],
        (line) => {
          if (line.startsWith(MARK)) {
            close();
            const [sha, date, subject] = line
              .slice(MARK.length)
              .split("\u0001");
            current = { body: "", date, repo: name, sha, subject };
            mine.commits += 1;
          } else if (current) {
            current.body += `${line}\n`;
          }
        }
      );
      close();
      for (const c of messages.values()) {
        for (const [kind, re] of Object.entries(TERMS)) {
          const text = `${c.subject}\n${c.body}`;
          if (re.test(text) && (kind === "iv" || FIX.test(c.subject))) {
            hits.push({
              ...c,
              body: c.body.slice(0, 1500),
              from: "message",
              kind,
              term: re.exec(text)[0],
            });
          }
        }
      }
      // diffs
      if (DIFF_REPOS.includes(name)) {
        let commit = null;
        let file = null;
        let removed = [];
        let added = [];
        let line0 = 0;
        const strictLater = new Map();
        const found = [];
        const flush = () => {
          if (
            commit &&
            file &&
            removed.length > 0 &&
            removed.length <= 200 &&
            added.length <= 200
          ) {
            for (const h of compareHunk(removed, added)) {
              found.push({
                ...h,
                added: added.slice(0, 12),
                file,
                line: line0,
                removed: removed.slice(0, 12),
                sha: commit,
              });
            }
          }
          removed = [];
          added = [];
        };
        await streamLog(
          name,
          [
            "--diff-merges=first-parent",
            "-p",
            "-U0",
            "--no-color",
            "--no-ext-diff",
            "-M",
            "--reverse",
            `--format=${MARK}%H`,
            "--",
            ...SCOPES[name],
          ],
          (line) => {
            if (line.startsWith(MARK)) {
              flush();
              commit = line.slice(MARK.length);
              file = null;
              mine.codeCommits += 1;
            } else if (line.startsWith("+++ ")) {
              flush();
              const f = line.slice(4).replace(/^b\//u, "");
              file = CODE.test(f) && !SKIP.test(f) ? f : null;
            } else if (line.startsWith("--- ")) {
              flush();
              file = null;
            } else if (line.startsWith("@@")) {
              flush();
              line0 = Number(/^@@ -(\d+)/u.exec(line)?.[1] ?? 0);
            } else if (file && line.startsWith("-")) {
              removed.push(line.slice(1));
            } else if (file && line.startsWith("+")) {
              added.push(line.slice(1));
            }
          }
        );
        flush();
        for (const h of found) {
          const c = messages.get(h.sha);
          const row = {
            ...h,
            body: c.body.slice(0, 1500),
            date: c.date,
            from: "diff",
            repo: name,
            subject: c.subject,
          };
          if (h.kind !== "iii" && h.kind !== "strict changed") {
            everything.push({ ...row, fix: FIX.test(c.subject) });
          }
          if (h.kind === "made strict") {
            strictLater.set(`${h.file}|${h.x}`, row);
            mine.madeStrict = (mine.madeStrict ?? 0) + 1;
          } else if (h.kind === "strict changed") {
            const first = strictLater.get(`${h.file}|${h.x}`);
            if (first && first.sha !== h.sha) {
              hits.push({
                ...row,
                kind: "iv",
                madeStrictIn: {
                  added: first.added,
                  date: first.date,
                  removed: first.removed,
                  sha: first.sha,
                  subject: first.subject,
                },
              });
            }
          } else {
            mine[`all ${h.kind}`] = (mine[`all ${h.kind}`] ?? 0) + 1;
            if (FIX.test(c.subject)) {
              hits.push(row);
            }
          }
        }
      }
      summary[name] = mine;
      console.log(name, JSON.stringify(mine));
    })
  );
  const commitsOf = (kind, from, repos) =>
    new Set(
      hits
        .filter(
          (h) => h.kind === kind && h.from === from && repos.includes(h.repo)
        )
        .map((h) => `${h.repo}|${h.sha}`)
    ).size;
  const pools = Object.fromEntries(
    ["i", "ii", "iii", "iv"].map((k) => [
      k,
      {
        "diffs, six repos": commitsOf(k, "diff", DIFF_REPOS),
        "messages, six repos": commitsOf(k, "message", DIFF_REPOS),
        "messages, Next.js and VS Code": commitsOf(k, "message", MESSAGE_ONLY),
      },
    ])
  );
  l.writeJsonl(join(l.OUT_DIR, "history-hits.jsonl"), hits);
  l.writeJsonl(join(l.OUT_DIR, "history-all.jsonl"), everything);
  l.writeJson(join(l.RESULTS_DIR, "history-scan.json"), {
    generated: l.GENERATED,
    clones: Object.fromEntries(REPOS.map((n) => [n, l.gitHead(gitDir(n))])),
    note: "Commits per kind after the fix filter, before any was read.",
    pools,
    diffHitsWithoutTheFixFilter: Object.fromEntries(
      ["i", "ii", "made strict"].map((k) => [
        k,
        new Set(everything.filter((h) => h.kind === k).map((h) => h.sha)).size,
      ])
    ),
    perRepo: Object.fromEntries(REPOS.map((n) => [n, summary[n]])),
  });
  console.log(JSON.stringify(pools, null, 1));
};

// ── the reading list ───────────────────────────────────────────────────
const QUOTA = { diff: 40, message: 20, api: 10 };
const candidates = () => {
  const hits = l.readJsonl(join(l.OUT_DIR, "history-hits.jsonl"));
  const list = [];
  for (const kind of ["i", "ii", "iii", "iv"]) {
    const taken = new Set();
    for (const [from, repos, quota] of [
      ["diff", DIFF_REPOS, QUOTA.diff],
      ["message", DIFF_REPOS, QUOTA.message],
      ["message", MESSAGE_ONLY, QUOTA.api],
    ]) {
      const queues = repos.map((repo) => {
        const mine = hits.filter(
          (h) =>
            h.kind === kind &&
            h.from === from &&
            h.repo === repo &&
            !taken.has(`${repo}|${h.sha}`)
        );
        const by = [...Map.groupBy(mine, (h) => h.sha).values()];
        return l.shuffle(
          by.sort((a, b) => a[0].sha.localeCompare(b[0].sha)),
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
            list.push({
              id: `${kind}-${String(list.filter((x) => x.kind === kind).length + 1).padStart(2, "0")}`,
              kind,
              list:
                from === "diff"
                  ? "diffs"
                  : repos === MESSAGE_ONLY
                    ? "messages, blobless"
                    : "messages",
              repo: group[0].repo,
              sha: group[0].sha,
              date: group[0].date,
              subject: group[0].subject,
              body: group[0].body,
              term: group[0].term,
              hits: group
                .slice(0, 4)
                .map(
                  ({ added, file, line, madeStrictIn, removed, to, x, y }) => ({
                    added,
                    file,
                    line,
                    madeStrictIn,
                    removed,
                    to,
                    x,
                    y,
                  })
                ),
            });
          }
        }
      }
    }
  }
  l.writeJsonl(join(l.OUT_DIR, "history-candidates.jsonl"), list);
  console.log(l.countBy(list, (c) => `${c.kind} ${c.list}`));
};

module.exports = { checksIn, compareHunk };
if (require.main === module) {
  if (l.flag("scan")) {
    scan();
  } else if (l.flag("candidates")) {
    candidates();
  } else {
    require("./leq-history-report.cjs");
  }
}
