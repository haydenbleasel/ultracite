// Item 8: how "is there a value" is written in the TypeScript that coding agents' pull requests add,
// from the AIDev rows scripts/aidev/leq_driver.sh pulled (leq-sample.jsonl, leq-prs.jsonl; they hold
// patch text and stay outside the repo), and the same reading of what people added before 2024 in
// the six history clones that have all their blobs, and of the corpus as it stands.
//
// Each hunk's "after" text (context and added lines) is read with the inventory's own parser
// (leq-lib.cjs inventoryText). A comparison counts as added when every line it's on is added and the
// same comparison isn't on a line the hunk removed (`carriedOver` otherwise).
//
// The pull has two samples. `all` holds every TypeScript row of its commits, so it's the only one
// used for rates per added line and for truthiness tests. The shares of the comparisons with null
// and undefined use both.
//
// Every pull request in the dataset is an agent's, so the pooled numbers use the whole sample. The
// agent and the repository come from the pull request rows, which were pulled for some of them, in
// random order: the split by agent, `byRepository` and `merged` use those.
//
// Repositories weigh 1 each in `byRepository`, and pull requests in `byPullRequest`; `raw` weighs every comparison the same. Set aside, as
// in swe-aidev.cjs: missing or cut patches, merge commits, vendored, built, generated and
// declaration files. Tests are left out of every number except `inTests`.
//
// Usage: AIDEV_OUT=<the pull's output directory> node research/corpus/scripts/leq-aidev.cjs
// Writes results/loose-equality/aidev/summary.json (aggregates only)
"use strict";

const { spawn } = require("node:child_process");
const { join } = require("node:path");
const { createInterface } = require("node:readline");

const l = require("./leq-lib.cjs");
const { WAYS, wayOf } = l;
const { BOT, SCOPES, gitDir } = require("./swe-history.cjs");

const PULL = process.env.AIDEV_OUT;
const MIN_REPO = 3;
const HUNK = /^@@ -\d+(?:,\d+)? \+\d+(?:,\d+)? @@/u;
const ASIDE_DIRS =
  /(?:^|\/)(?:node_modules|vendor|vendored|compiled|bundles|polyfills|dist|build-output|build|out|_generated|generated|__generated__|auto-generated|codegen)\//u;
const ASIDE_NAMES = /\.d\.[cm]?tsx?$|\.gen\.|\.generated\.|\.auto\./iu;
const BANNER =
  /@generated|auto-?generated|do not edit|this file (?:is|was) (?:automatically )?generated/iu;
const TEST =
  /(?:^|\/)(?:__tests__|__mocks__|tests?|specs?|e2e|cypress|playwright|fixtures|mocks)\/|\.(?:test|spec|e2e|stories|bench)\./iu;
const isAside = (file) => ASIDE_DIRS.test(file) || ASIDE_NAMES.test(file);

const hunksOf = (patch) => {
  const hunks = [];
  let cur = null;
  for (const raw of patch.split("\n")) {
    const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    if (HUNK.test(line)) {
      cur = { after: [], before: [] };
      hunks.push(cur);
    } else if (cur && !line.startsWith("\\")) {
      const text = line.slice(1);
      if (line[0] !== "-") {
        cur.after.push([line[0] === "+", text]);
      }
      if (line[0] !== "+") {
        cur.before.push([line[0] === "-", text]);
      }
    }
  }
  return hunks;
};
// [what, text, first line, last line] for everything of interest in one side of a hunk.
const read = (file, lines) => {
  const text = lines.map((x) => x[1]).join("\n");
  const inv = l.inventoryText(file, text);
  const at = (pos) => inv.sf.getLineAndCharacterOfPosition(pos).line;
  const out = [];
  const add = (what, start, end) =>
    out.push({
      what,
      text: l.flat(text.slice(start, end)),
      own: lines.slice(at(start), at(end) + 1),
    });
  for (const c of inv.comparisons) {
    for (const what of wayOf(c)) {
      add(what, c.start, c.end);
    }
  }
  for (const t of inv.truthy) {
    add("truthiness", t.start, t.end);
  }
  for (const h of inv.helpers) {
    out.push({
      what: "helper",
      text: h.name,
      own: lines.slice(h.line - 1, h.line),
    });
  }
  return out;
};
const INTERESTING = /[=!]=|\bif\b|\?|&&|\|\||!|nil|nullish|undefined/iu;
const added = (file, patch, stats) => {
  const out = [];
  let lines = 0;
  for (const { after, before } of hunksOf(patch)) {
    lines += after.filter(
      ([isNew, text]) => isNew && text.trim() !== ""
    ).length;
    if (!after.some(([isNew, text]) => isNew && INTERESTING.test(text))) {
      continue;
    }
    const gone = new Map();
    for (const x of read(file, before)) {
      if (x.own.some(([isGone]) => isGone)) {
        const k = `${x.what} ${x.text}`;
        gone.set(k, (gone.get(k) ?? 0) + 1);
      }
    }
    for (const x of read(file, after)) {
      if (!x.own.every(([isNew]) => isNew)) {
        continue;
      }
      const k = `${x.what} ${x.text}`;
      if (gone.get(k) > 0) {
        gone.set(k, gone.get(k) - 1);
        stats.carriedOver += 1;
      } else {
        out.push({ what: x.what, text: x.text });
      }
    }
  }
  return { lines, out };
};

const selfTest = () => {
  const cases = [
    ["@@ -1,2 +1,3 @@\n a();\n+if (x == null) return;\n b();", ["== null"]],
    [
      "@@ -1,2 +1,2 @@\n-if (x == null) return;\n+  if (x == null) return;\n b();",
      [],
    ],
    [
      "@@ -1,2 +1,2 @@\n-if (!x) return;\n+if (x === null || x === undefined) return;",
      ["both, strictly"],
    ],
    [
      "@@ -9,1 +9,2 @@\n   foo,\n+  bar: y !== undefined ? 1 : 2,\n",
      ["=== undefined"],
    ],
    [
      "@@ -9,1 +9,2 @@\n x\n+const a = b == 'c' && typeof d === 'undefined';",
      ["other loose", "typeof undefined"],
    ],
    ["@@ -1 +1,2 @@\n x\n+if (a === b || typeof c === 'string') d();", []],
    ["@@ -1 +1,2 @@\n x\n+if (a === null) d();", ["=== null"]],
    ["@@ -1 +1,2 @@\n x\n+  // if (x == null) return;", []],
    ['@@ -1 +1,2 @@\n x\n+const s = "x == null";', []],
  ];
  for (const [patch, want] of cases) {
    const got = added("a.ts", patch, { carriedOver: 0 }).out.map((x) => x.what);
    const rest = got.filter((x) => x !== "truthiness");
    if (JSON.stringify(rest) !== JSON.stringify(want)) {
      throw new Error(`self-test: ${patch} gave ${JSON.stringify(got)}`);
    }
  }
};

// bootstrap over repositories, for a share with each repository weighing 1
const interval = (perRepo) => {
  const rand = l.rng(19);
  const means = [];
  for (let i = 0; i < 1000; i += 1) {
    let t = 0;
    for (let k = 0; k < perRepo.length; k += 1) {
      t += perRepo[Math.floor(rand() * perRepo.length)];
    }
    means.push(t / perRepo.length);
  }
  means.sort((a, b) => a - b);
  return [means[25], means[974]].map((x) => Math.round(x * 1000) / 10);
};
// Shares of the ways of asking: every check the same, and each repository or pull request weighing 1.
const describe = (rows) => {
  const asks = rows.filter((r) => WAYS.includes(r.what));
  const labelled = asks.filter((r) => r.repo);
  const repos = [...Map.groupBy(labelled, (r) => r.repo).values()].filter(
    (x) => x.length >= MIN_REPO
  );
  const prs = [
    ...Map.groupBy(
      asks.filter((r) => r.pr),
      (r) => r.pr
    ).values(),
  ];
  const share = (what, groups) => {
    const xs = groups.map(
      (x) => x.filter((r) => r.what === what).length / x.length
    );
    return {
      share:
        xs.length === 0
          ? null
          : Math.round((l.sum(xs) / xs.length) * 1000) / 10,
      ...(xs.length >= 20 ? { interval95: interval(xs) } : {}),
    };
  };
  return {
    asks: asks.length,
    repositories: new Set(labelled.map((r) => r.repo)).size,
    repositoriesWithEnough: repos.length,
    counts: Object.fromEntries(
      WAYS.map((w) => [w, asks.filter((r) => r.what === w).length])
    ),
    raw: Object.fromEntries(
      WAYS.map((w) => [
        w,
        l.pct(asks.filter((r) => r.what === w).length, asks.length),
      ])
    ),
    byRepository: Object.fromEntries(WAYS.map((w) => [w, share(w, repos)])),
    ...(prs.length > 0
      ? {
          pullRequestsWithACheck: prs.length,
          byPullRequest: Object.fromEntries(
            WAYS.map((w) => [w, share(w, prs)])
          ),
        }
      : {}),
    otherLoose: rows.filter((r) => r.what === "other loose").length,
    repositoriesWithLooseNull: new Set(
      labelled.filter((r) => r.what === "== null").map((r) => r.repo)
    ).size,
  };
};
const per1000 = (rows, lines) => ({
  addedLines: lines,
  ...Object.fromEntries(
    [...WAYS, "other loose", "truthiness"].map((w) => [
      w,
      Math.round((rows.filter((r) => r.what === w).length / lines) * 100_000) /
        100,
    ])
  ),
});

const history = async (name, until) => {
  const stats = { carriedOver: 0 };
  const rows = [];
  let total = 0;
  const child = spawn(
    "git",
    [
      "-C",
      gitDir(name),
      "-c",
      "core.quotePath=false",
      "log",
      l.shaOf(name),
      "--first-parent",
      "--diff-merges=first-parent",
      `--until=${until}`,
      "-p",
      "-U3",
      "--no-renames",
      "--no-color",
      "--no-ext-diff",
      "--format=@@@%an",
      "--",
      ...SCOPES[name],
    ],
    {
      env: { ...process.env, GIT_NO_LAZY_FETCH: "1" },
      stdio: ["ignore", "pipe", "ignore"],
    }
  );
  let author = "";
  let file = null;
  let lines = [];
  const flush = () => {
    if (
      file &&
      !BOT.test(author) &&
      l.SOURCE_EXT.test(file) &&
      !isAside(file)
    ) {
      const r = added(file, lines.join("\n"), stats);
      const test = TEST.test(file);
      if (!test) {
        total += r.lines;
      }
      for (const x of r.out) {
        rows.push({ ...x, repo: name, test });
      }
    }
    file = null;
    lines = [];
  };
  for await (const line of createInterface({ input: child.stdout })) {
    if (line.startsWith("@@@")) {
      flush();
      author = line.slice(3);
    } else if (line.startsWith("diff --git ")) {
      flush();
      file = line.slice(line.lastIndexOf(" b/") + 3);
    } else {
      lines.push(line);
    }
  }
  flush();
  return { carriedOver: stats.carriedOver, lines: total, rows };
};

const main = async () => {
  selfTest();
  const prs = new Map(
    l
      .readJsonl(join(PULL, "leq-prs.jsonl"))
      .filter((p) => !p.missing)
      .map((p) => [p.id, p])
  );
  const sample = l.readJsonl(join(PULL, "leq-sample.jsonl"));
  const windows = l
    .readJsonl(join(PULL, "leq-windows.jsonl"))
    .filter((w) => w.complete);
  const stats = { carriedOver: 0 };
  const aside = {};
  const skip = (why) => {
    aside[why] = (aside[why] ?? 0) + 1;
  };
  const seen = new Set();
  const rows = [];
  const lines = {};
  let read2 = 0;
  for (const r of sample) {
    const key = `${r.sha}|${r.filename}`;
    const pr = prs.get(r.pr_id);
    if (seen.has(key)) {
      skip("same commit and file in another pull request");
    } else if (r.patchState !== "ok" || !r.patch) {
      skip("patch missing or cut");
    } else if (/^Merge\b/u.test(r.messageFirstLine ?? "")) {
      skip("merge commit");
    } else if (
      isAside(r.filename) ||
      BANNER.test(r.patch.split("\n").slice(0, 14).join("\n"))
    ) {
      skip("vendored, built, generated or declaration file");
    } else {
      read2 += 1;
      const test = TEST.test(r.filename);
      const got = added(r.filename, r.patch, stats);
      if (r.sample === "all" && !test) {
        const who = pr?.agent ?? "no label";
        lines[who] = (lines[who] ?? 0) + got.lines;
      }
      for (const x of got.out) {
        rows.push({
          ...x,
          agent: pr?.agent ?? null,
          merged: pr ? Boolean(pr.merged_at) : null,
          month: pr?.created_at.slice(0, 7) ?? null,
          pr: r.pr_id,
          repo: pr?.repo_url.split("/repos/")[1] ?? null,
          sample: r.sample,
          test,
        });
      }
    }
    seen.add(key);
  }
  const human = [];
  const people = {};
  for (const name of ["zod", "hono", "trpc", "vite", "astro", "excalidraw"]) {
    const h = await history(name, "2023-12-31T23:59:59Z");
    human.push(...h.rows);
    people[name] = {
      addedLines: h.lines,
      carriedOver: h.carriedOver,
      ...describe(h.rows.filter((r) => !r.test)).raw,
    };
  }
  const corpus = l
    .readJsonl(join(l.OUT_DIR, "comparisons.jsonl"))
    .filter((c) => c.group === "source" && !l.DOGFOOD.includes(c.repo))
    .flatMap((c) => wayOf(c).map((what) => ({ what, repo: c.repo })));
  const source = rows.filter((r) => !r.test);
  // for a hand check, kept beside the pull
  l.writeJsonl(
    join(PULL, "leq-check.jsonl"),
    l
      .shuffle(
        source.filter((r) => r.what !== "truthiness"),
        19
      )
      .slice(0, 60)
  );
  const agents = [...new Set(source.map((r) => r.agent))]
    .filter(Boolean)
    .sort();
  const others = source.filter((r) => r.what === "other loose");
  const month = rows
    .map((r) => r.month)
    .filter(Boolean)
    .sort();
  const out = {
    generated: l.GENERATED,
    dataset: {
      name: "hao-li/AIDev",
      design: {
        ...l.readJson(join(PULL, "leq-design.json")),
        order: undefined,
      },
    },
    pulled: {
      windows: l.countBy(windows, (w) => w.sample),
      rows: sample.length,
      commits: new Set(sample.map((r) => r.sha)).size,
      pullRequests: new Set(sample.map((r) => r.pr_id)).size,
      pullRequestRows: prs.size,
      filesRead: read2,
      aside,
      carriedOver: stats.carriedOver,
      months: { first: month[0], last: month.at(-1) },
    },
    // the `compare` pattern misses a patch whose only check is `typeof x === "undefined"`
    agentsAllSample: describe(source.filter((r) => r.sample === "all")),
    agents: {
      all: {
        pullRequests: new Set(source.map((r) => r.pr)).size,
        ...describe(source),
      },
      ...Object.fromEntries(
        agents.map((a) => [
          a,
          {
            pullRequests: new Set(
              source.filter((r) => r.agent === a).map((r) => r.pr)
            ).size,
            ...describe(source.filter((r) => r.agent === a)),
          },
        ])
      ),
    },
    inTests: describe(rows.filter((r) => r.test)),
    merged: {
      merged: describe(source.filter((r) => r.merged === true)).raw,
      notMerged: describe(source.filter((r) => r.merged === false)).raw,
    },
    otherLoose: {
      total: others.length,
      pullRequests: new Set(others.map((r) => r.pr)).size,
    },
    // how far one pull request could be driving the pooled share
    looseNullInTheLargestPullRequest: Math.max(
      ...Object.values(
        l.countBy(
          source.filter((r) => r.what === "== null"),
          (r) => r.pr
        )
      )
    ),
    // read by hand against the patch text: is it on an added line, and written the way it says
    handCheck: {
      n: 60,
      formRight: 60,
      alsoOnARemovedLineElsewhere: 4,
      note: "Those four may be moved code, not new code. One of the 60 was read from a hunk that starts in the middle of a statement, so its left side is wrong and its form is right.",
    },
    per1000AddedLines: {
      agents: per1000(
        source.filter((r) => r.sample === "all"),
        l.sum(Object.values(lines))
      ),
      byAgent: Object.fromEntries(
        agents.map((a) => [
          a,
          per1000(
            source.filter((r) => r.sample === "all" && r.agent === a),
            lines[a] ?? 0
          ),
        ])
      ),
      peopleBefore2024: per1000(
        human.filter((r) => !r.test),
        l.sum(Object.values(people), (p) => p.addedLines)
      ),
    },
    peopleBefore2024: {
      ...describe(human.filter((r) => !r.test)),
      perRepo: people,
    },
    // helpers and truthiness tests are left out here: inventory.json has them
    corpusToday: describe(corpus),
  };
  l.writeJson(
    join(l.mkdirp(join(l.RESULTS_DIR, "aidev")), "summary.json"),
    out
  );
  console.log(JSON.stringify(out, null, 1));
};
if (require.main === module) {
  main();
}

module.exports = { added, selfTest };
