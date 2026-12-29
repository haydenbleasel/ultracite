// Item 7: tests that couldn't fail, and the commits that repaired them. The protocol, with the kinds,
// the search terms, the number of candidates per kind and the codebook, was written before the search
// ran: results/test-assertions/history-protocol.json.
//
//   --scan        reads every hunk of every mainline commit in the six clones that hold their blobs,
//                 and the message and file list of every mainline commit in all eight; writes
//                 out/test-assertions/history-hits.jsonl, out/test-assertions/history-only.jsonl
//                 (every line with a .only ever added or removed) and
//                 results/test-assertions/history-scan.json (pool sizes)
//   --candidates  draws the reading list; writes out/test-assertions/history-candidates.jsonl
//   (default)     hands over to ta-history-report.cjs
//
// Git runs with GIT_NO_LAZY_FETCH=1: nothing is fetched.
// Usage: node research/corpus/scripts/ta-history.cjs --scan | --candidates | (nothing)
"use strict";

const { spawn } = require("node:child_process");
const { join } = require("node:path");
const readline = require("node:readline");

const l = require("./ta-lib.cjs");

const PROTOCOL = l.readJson(join(l.RESULTS_DIR, "history-protocol.json"));
const DIFF_REPOS = PROTOCOL.diffSearch.repos;
const MESSAGE_ONLY = ["next.js", "vscode"];
const REPOS = [...DIFF_REPOS, ...MESSAGE_ONLY];
const KINDS = Object.keys(PROTOCOL.kinds);
const { seed: SEED } = PROTOCOL.candidatesPerKind;
const gitDir = (name) => join(l.HISTORY_DIR, `${name}.git`);

const CODE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/u;
const isTest = (f) =>
  CODE.test(f) &&
  /(?:^|\/)(?:__tests__|tests?|e2e|specs?)\/|\.(?:test|spec)\./u.test(f);
const NAMED = /\.(?:test|spec)\.[cm]?[jt]sx?$/u;
const isConfig = (f) =>
  /(?:^|\/)(?:package\.json|[\w.-]*(?:vitest|jest|playwright)[\w.-]*\.(?:[cm]?[jt]s|json))$/u.test(
    f
  );

// ── what the two sides of a hunk say ────────────────────────────────────
const flat = (x) => x.trim().replaceAll(/\s+/gu, " ");
const MATCHER = String.raw`(?:to[A-Z]\w*|resolves|rejects|not)`;
const ASSERT_START = /^(?:expect\b|assert\b|t\.assert|.*\bexpect\()/u;
const ONLY =
  /\b(?:(?:it|test|describe|suite|context|bench)(?:\.\w+(?:\([^)]*\))?)*\.only\b|fit\(|fdescribe\()/u;
const SKIPPED =
  /\b(?:it|test|describe|suite|context)(?:\.\w+(?:\([^)]*\))?)*\.(?:skip|todo)\s*\(|\bx(?:it|test|describe)\s*\(/u;
const titleOf = (x) =>
  /\(\s*(["'`])((?:(?!\1).)+)\1/u.exec(x)?.[2]?.trim() ?? null;
const GUARD =
  /expect\.(?:assertions|hasAssertions)\(|(?:expect|assert)\.(?:fail|unreachable)\(|(?<![\w.])fail\(|throw new Error\([^)]*(?:should|expected|unreachable)/iu;
const MOCK =
  /\b(?:vi|jest)\.(?:mock|doMock)\(|\.mock(?:Implementation|ReturnValue|ResolvedValue)(?:Once)?\(|\bsinon\.stub\(/u;
const LITERAL = String.raw`(?:true|false|null|undefined|-?\d+|"[^"]*"|'[^']*')`;
const constantAssertion = (x) => {
  if (
    new RegExp(
      String.raw`\bexpect\(\s*${LITERAL}\s*\)\s*\.|\bassert(?:\.ok)?\(\s*(?:true|"[^"]*"|'[^']*'|1)\s*[,)]`,
      "u"
    ).test(x)
  ) {
    return true;
  }
  const same =
    /\bexpect\((.+)\)\.(?:toBe|toEqual|toStrictEqual)\((.+)\)/u.exec(x) ??
    /\bassert\.\w*[eE]qual\(([^,]+),\s*([^,)]+)\)/u.exec(x);
  return Boolean(same) && flat(same[1]) === flat(same[2]);
};

const compareHunk = (removed, added) => {
  const was = removed.map(flat).filter(Boolean);
  const now = added.map(flat).filter(Boolean);
  const hits = [];
  const add = (kind, how, line) => hits.push({ how, kind, line });
  const nowSet = new Set(now);
  for (const x of was) {
    if (
      ASSERT_START.test(x) &&
      !/^(?:await|return)\b/u.test(x) &&
      (nowSet.has(`await ${x}`) || nowSet.has(`return ${x}`))
    ) {
      add("await", "await or return put in front", x);
    }
    // chai's `expect(x).to.be.true` is a finished assertion, and a matcher can be on the next line
    if (
      /^expect\(.*\);?$/u.test(x) &&
      !new RegExp(String.raw`\)\s*\.(?:${MATCHER}|to|and|be|have)\b`, "u").test(
        x
      ) &&
      !was[was.indexOf(x) + 1]?.startsWith(".")
    ) {
      add("never-asserted", "expect() with no matcher", x);
    }
    if (
      new RegExp(
        String.raw`^(?:await )?expect\(.*\)(?:\.(?:not|resolves|rejects))*\.to[A-Z]\w*;?$`,
        "u"
      ).test(x)
    ) {
      add("never-asserted", "matcher not called", x);
    }
    if (constantAssertion(x)) {
      add("always-true", "a constant or itself", x);
    }
    const promise =
      /\bexpect\((?!await\b)(.+)\)\.(not\.\w+|toBeTruthy|toBeDefined)\(/u.exec(
        x
      ) ?? /\bassert(?:\.ok)?\((?!await\b)(.+)\)/u.exec(x);
    if (
      promise &&
      now.some(
        (y) =>
          y.includes(`(await ${promise[1]}`) ||
          y.includes(`((await ${promise[1]}`)
      )
    ) {
      add("always-true", "await put inside", x);
    }
    if (ONLY.test(x)) {
      add("only", ".only removed", x);
    }
    if (SKIPPED.test(x)) {
      const title = titleOf(x);
      if (title && now.some((y) => y.includes(title) && !SKIPPED.test(y))) {
        add("skip", "skip lifted", x);
      }
    }
  }
  if (was.length > 0) {
    const guard = now.find((y) => GUARD.test(y));
    if (guard && !was.some((x) => GUARD.test(x))) {
      add("never-asserted", "a guard added", guard);
    }
  }
  if (
    was.some((x) => /^(?:\} else )?if \(/u.test(x)) &&
    !now.some((x) => /^(?:\} else )?if \(/u.test(x))
  ) {
    const same = was.find(
      (x) => /\b(?:expect|assert)\b/u.test(x) && nowSet.has(x)
    );
    if (same) {
      add("never-asserted", "taken out of an if", same);
    }
  }
  return hits;
};
const GLOB =
  /\b(?:include|exclude|testMatch|testRegex|testPathIgnorePatterns|testDir)\b|\*[^\s"']*\.?(?:test|spec)|\.(?:test|spec)\./u;

// ── what the messages say ───────────────────────────────────────────────
const TERMS = {
  await:
    /missing await|add(?:s|ed|ing)? (?:a |the )?(?:missing )?`?await|un-?awaited|not awaited|forg[eo]t(?:ten)? (?:to )?`?await|await (?:expect|assert)|floating promise|missing return/iu,
  "never-asserted":
    /assertions? [^\n.]{0,30}(?:never|\bnot\b|n't\b)|never assert|(?:\bnot|n't) (?:actually )?(?:assert|check|verify|test)ing|silently pass|pass\w* [^\n.]{0,20}(?:silently|vacuously|regardless|without)|vacuous|expect\.assertions|hasAssertions|false[- ]positive[^\n]*tests?\b|tests?\b[^\n]*false[- ]positive|missing (?:assertion|expect\b)/iu,
  "never-ran":
    /tests? [^\n.]{0,20}(?:\bnot|never|n't) (?:being |actually )?(?:run|ran|running|executed|picked up|included)\b|never ran\b|not running [^\n.]{0,20}tests?\b|actually run [^\n.]{0,20}tests?\b|missing \.(?:test|spec)/iu,
  only: /(?:\b(?:it|test|describe|suite))?\.only\b|(?:stray|leftover|left[- ]over|accidental\w*|forgotten)[^\n]{0,20}\bonly\b|remove `?only`?\b[^\n]*test|test[^\n]*remove `?only`?\b/iu,
  skip: /\bun-?skip|re-?enabl\w+ [^\n]{0,40}\btests?\b|enabl\w+ [^\n]{0,20}skipped|remove [^\n]{0,20}\bskip\b[^\n]*tests?\b|tests?\b[^\n]*remove [^\n]{0,20}\bskip\b|(?:stale|forgotten) skip/iu,
  "always-true":
    /always (?:pass|passes|passed|passing|true|succeed\w*)\b|tautolog|(?:can't|cannot|never) fail\b|wrong reason|trivially|no-?op tests?\b|meaningless|useless (?:assertion|test)/iu,
  mock: /mock(?:s|ed|ing)? itself|testing (?:the |its own )?mock|over-?mock|instead of (?:mocking|(?:a |the )?mocks?\b)|\breal\b[^\n]{0,40}instead of [^\n]{0,20}mock|mock[^\n]{0,30}\b(?:hid|hides|hiding|mask\w*)\b|(?:wrong|incorrect) mock|remov\w+ [^\n]{0,20}mock[^\n]*tests?\b/iu,
};

// ── the scan ────────────────────────────────────────────────────────────
const MARK = "\u0001commit\u0001";
// The six clones were made with blob:limit=1m, so a file over a megabyte has no contents here. Only
// code and package.json are read, less the bundles that are that large.
const PATHS = [
  ...[
    "ts",
    "tsx",
    "js",
    "jsx",
    "mts",
    "mjs",
    "cts",
    "cjs",
    "vue",
    "svelte",
    "astro",
  ].map((x) => `*.${x}`),
  "*package.json",
];
const TOO_BIG = {};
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
    readline
      .createInterface({ crlfDelay: Number.POSITIVE_INFINITY, input: p.stdout })
      .on("line", onLine);
    p.on("close", (code) =>
      code === 0 ? done() : fail(new Error(`${name}: ${err.slice(0, 400)}`))
    );
  });

const readMessages = async (name) => {
  const messages = new Map();
  let c = null;
  await streamLog(name, [`--format=${MARK}%H\u0001%cI\u0001%s%n%b`], (line) => {
    if (line.startsWith(MARK)) {
      const [sha, date, subject] = line.slice(MARK.length).split("\u0001");
      c = { body: "", date, files: [], repo: name, sha, subject };
      messages.set(sha, c);
    } else if (c) {
      c.body += `${line}\n`;
    }
  });
  await streamLog(
    name,
    [
      "--diff-merges=first-parent",
      "--name-only",
      "--no-renames",
      `--format=${MARK}%H`,
    ],
    (line) => {
      if (line.startsWith(MARK)) {
        c = messages.get(line.slice(MARK.length));
      } else if (line) {
        c.files.push(line);
      }
    }
  );
  return messages;
};

const readDiffs = async (name) => {
  const found = [];
  const only = [];
  let commit = null;
  let file = null; // { from, to, test, config, isNew, hunks, lost, gained, asserts }
  let removed = [];
  let added = [];
  let at = 0;
  const flush = () => {
    if (!file || removed.length + added.length === 0) {
      removed = [];
      added = [];
      return;
    }
    if (file.test) {
      for (const [sign, lines] of [
        ["-", removed],
        ["+", added],
      ]) {
        for (const x of lines) {
          if (ONLY.test(x) && !/^\s*(?:\/\/|\*)/u.test(x)) {
            only.push({
              file: file.to ?? file.from,
              line: flat(x),
              repo: name,
              sha: commit,
              sign,
            });
          }
        }
      }
      if (!file.isNew && file.to) {
        for (const h of compareHunk(removed, added)) {
          found.push({
            ...h,
            added: added.slice(0, 14),
            at,
            file: file.to,
            from: file.from,
            removed: removed.slice(0, 14),
            sha: commit,
          });
        }
        for (const x of removed) {
          file.lost += MOCK.test(x) ? 1 : 0;
          file.asserts += /\b(?:expect|assert)\b/u.test(x) ? 1 : 0;
          if (MOCK.test(x)) {
            file.mock.push(flat(x));
          }
        }
        for (const x of added) {
          file.gained += MOCK.test(x) ? 1 : 0;
        }
      }
    } else if (file.config && file.to && !file.isNew && removed.length > 0) {
      const line = [...removed, ...added].find((x) => GLOB.test(x));
      if (line) {
        found.push({
          added: added.slice(0, 14),
          at,
          file: file.to,
          from: file.from,
          how: "runner config",
          kind: "never-ran",
          line: flat(line),
          removed: removed.slice(0, 14),
          sha: commit,
        });
      }
    }
    removed = [];
    added = [];
  };
  const closeFile = () => {
    flush();
    if (file?.test && file.lost > 0 && file.gained === 0 && file.asserts > 0) {
      found.push({
        added: [],
        at: 0,
        file: file.to,
        from: file.from,
        how: "mock lines lost",
        kind: "mock",
        line: file.mock[0],
        removed: file.mock.slice(0, 14),
        sha: commit,
      });
    }
    file = null;
  };
  let commits = 0;
  let from = null;
  await streamLog(
    name,
    [
      "--diff-merges=first-parent",
      "-p",
      "-U0",
      "--no-color",
      "--no-ext-diff",
      "-M",
      `--format=${MARK}%H`,
      "--",
      ...PATHS,
      ...(TOO_BIG[name] ?? []),
    ],
    (line) => {
      if (line.startsWith(MARK)) {
        closeFile();
        commit = line.slice(MARK.length);
        commits += 1;
      } else if (line.startsWith("diff --git ")) {
        closeFile();
        from = null;
      } else if (line.startsWith("rename from ") && !file) {
        from = line.slice(12);
      } else if (line.startsWith("rename to ") && !file) {
        const to = line.slice(10);
        if (!NAMED.test(from) && NAMED.test(to)) {
          found.push({
            added: [],
            at: 0,
            file: to,
            from,
            how: "renamed",
            kind: "never-ran",
            line: `${from} -> ${to}`,
            removed: [],
            sha: commit,
          });
        }
      } else if (line.startsWith("--- ") && !file) {
        from = line === "--- /dev/null" ? null : line.slice(6);
      } else if (line.startsWith("+++ ") && !file) {
        const to = line === "+++ /dev/null" ? null : line.slice(6);
        const path = to ?? from;
        file = {
          asserts: 0,
          config: isConfig(path),
          from,
          gained: 0,
          isNew: from === null,
          lost: 0,
          mock: [],
          test: isTest(path),
          to,
        };
      } else if (line.startsWith("@@") && file) {
        flush();
        at = Number(/^@@ -(\d+)/u.exec(line)?.[1] ?? 0);
      } else if (file && line.startsWith("-")) {
        removed.push(line.slice(1));
      } else if (file && line.startsWith("+")) {
        added.push(line.slice(1));
      }
    }
  );
  closeFile();
  return { commits, found, only };
};

const scan = async () => {
  const hits = [];
  const onlyRows = [];
  const summary = {};
  const queue = [...REPOS];
  const worker = async () => {
    for (let name = queue.shift(); name; name = queue.shift()) {
      const messages = await readMessages(name);
      const mine = {
        commits: messages.size,
        touchingTests: [...messages.values()].filter((c) =>
          c.files.some(isTest)
        ).length,
      };
      const seen = new Set();
      const base = (c) => ({
        body: c.body.slice(0, 1800),
        date: c.date,
        repo: name,
        sha: c.sha,
        subject: c.subject,
        tests: c.files.filter(isTest).length,
        others: c.files.filter((f) => CODE.test(f) && !isTest(f)).length,
      });
      if (DIFF_REPOS.includes(name)) {
        const { found, only } = await readDiffs(name);
        for (const h of found) {
          seen.add(`${h.kind}|${h.sha}`);
          hits.push({ ...base(messages.get(h.sha)), ...h, list: "diffs" });
        }
        for (const o of only) {
          const c = messages.get(o.sha);
          onlyRows.push({ ...o, date: c.date, subject: c.subject });
        }
      }
      for (const c of messages.values()) {
        const text = `${c.subject}\n${c.body}`;
        for (const [kind, re] of Object.entries(TERMS)) {
          const term = re.exec(text)?.[0];
          if (
            term &&
            !seen.has(`${kind}|${c.sha}`) &&
            (c.files.some(isTest) ||
              (kind === "never-ran" && c.files.some(isConfig)))
          ) {
            hits.push({
              ...base(c),
              kind,
              list: DIFF_REPOS.includes(name)
                ? "messages"
                : "messages, blobless",
              term: flat(term),
            });
          }
        }
      }
      summary[name] = mine;
      console.log(name, JSON.stringify(mine));
    }
  };
  await Promise.all([worker(), worker()]);
  const lists = ["diffs", "messages", "messages, blobless"];
  const pools = Object.fromEntries(
    KINDS.map((k) => [
      k,
      Object.fromEntries(
        lists.map((x) => [
          x,
          new Set(
            hits
              .filter((h) => h.kind === k && h.list === x)
              .map((h) => `${h.repo}|${h.sha}`)
          ).size,
        ])
      ),
    ])
  );
  const how = Object.fromEntries(
    [
      ...Map.groupBy(
        hits.filter((h) => h.list === "diffs"),
        (h) => `${h.kind}: ${h.how}`
      ),
    ]
      .map(([k, v]) => [k, new Set(v.map((h) => `${h.repo}|${h.sha}`)).size])
      .sort()
  );
  l.writeJsonl(join(l.OUT_DIR, "history-hits.jsonl"), hits);
  l.writeJsonl(join(l.OUT_DIR, "history-only.jsonl"), onlyRows);
  l.writeJson(join(l.RESULTS_DIR, "history-scan.json"), {
    generated: l.GENERATED,
    clones: Object.fromEntries(
      REPOS.map((n) => [n, l.git(gitDir(n), ["rev-parse", "HEAD"]).trim()])
    ),
    note: "Commits per kind and list, before any was read. A commit can be in the pool of more than one kind.",
    pools,
    diffHitsByForm: how,
    perRepo: Object.fromEntries(REPOS.map((n) => [n, summary[n]])),
  });
  console.log(JSON.stringify({ how, pools }, null, 1));
};

// ── the reading list ────────────────────────────────────────────────────
const candidates = () => {
  const hits = l.readJsonl(join(l.OUT_DIR, "history-hits.jsonl"));
  const quota = PROTOCOL.candidatesPerKind;
  const list = [];
  for (const kind of KINDS) {
    let n = 0;
    for (const [name, repos, most] of [
      ["diffs", DIFF_REPOS, quota["diffs, six repos"]],
      ["messages", DIFF_REPOS, quota["messages, six repos"]],
      [
        "messages, blobless",
        MESSAGE_ONLY,
        quota[
          "messages, Next.js and VS Code (diff read through the GitHub API, read-only)"
        ],
      ],
    ]) {
      const queues = repos.map((repo) =>
        l.shuffle(
          [
            ...Map.groupBy(
              hits.filter(
                (h) => h.kind === kind && h.list === name && h.repo === repo
              ),
              (h) => h.sha
            ).values(),
          ].sort((a, b) => a[0].sha.localeCompare(b[0].sha)),
          SEED
        )
      );
      let taken = 0;
      while (taken < most && queues.some((q) => q.length > 0)) {
        for (const q of queues) {
          if (taken < most && q.length > 0) {
            const group = q.shift();
            const [g] = group;
            taken += 1;
            n += 1;
            list.push({
              body: g.body,
              date: g.date,
              hits:
                name === "diffs"
                  ? group.map(
                      ({ added, at, file, from, how, line, removed }) => ({
                        added,
                        at,
                        file,
                        from,
                        how,
                        line,
                        removed,
                      })
                    )
                  : [],
              id: `${kind}-${String(n).padStart(2, "0")}`,
              kind,
              list: name,
              others: g.others,
              repo: g.repo,
              sha: g.sha,
              subject: g.subject,
              term: g.term,
              tests: g.tests,
            });
          }
        }
      }
    }
  }
  l.writeJsonl(join(l.OUT_DIR, "history-candidates.jsonl"), list);
  console.log(l.countBy(list, (c) => `${c.kind} | ${c.list}`));
};

module.exports = {
  DIFF_REPOS,
  compareHunk,
  gitDir,
  isTest,
  ONLY,
  SKIPPED,
  TERMS,
  titleOf,
};
if (require.main === module) {
  if (l.flag("scan")) {
    scan();
  } else if (l.flag("candidates")) {
    candidates();
  } else {
    require("./ta-history-report.cjs");
  }
}
