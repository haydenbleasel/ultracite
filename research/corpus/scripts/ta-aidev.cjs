// Item 9: the tests that coding agents' pull requests add and change, from the AIDev rows
// scripts/aidev/ta_driver.sh pulled (they hold patch text and stay outside the repo), next to the
// same reading of what people added before 2024 in the six history clones that have all their blobs,
// and of the corpus as it stands.
//
// Each hunk's "after" text (context and added lines) is read with the inventory's own parser. A test
// counts as added when every line it's on is added and no removed line in the hunk starts a test with
// the same title. A hunk shows no imports, so nothing is resolved outside it: a test without an
// assertion of its own may call a helper this can't see. The corpus and the people are read the same
// way, a whole file being one hunk of added lines, so the three can be set side by side; the corpus
// numbers here are therefore not inventory.json's.
//
// Assertions changed in place: one on a removed line and one on an added line of the same hunk with
// the same received value. `loosened` went from an exact matcher to a loose one.
//
// Every pull request in the dataset is an agent's, so the pooled numbers use the whole sample. The
// agent and the repository come from the pull request rows. `byRepository` weighs each repository
// with at least MIN_REPO added tests the same.
//
// Usage: AIDEV_OUT=<the pull's output directory> node research/corpus/scripts/ta-aidev.cjs
// Writes results/test-assertions/aidev/summary.json (aggregates only)
"use strict";

const { spawn } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { createInterface } = require("node:readline");

const ts = require("typescript");
const l = require("./ta-lib.cjs");
const { BOT, gitDir } = require("./swe-history.cjs");

const PULL = process.env.AIDEV_OUT;
const NOWHERE = l.mkdirp(join(l.TMP, "nowhere"));
const MIN_REPO = 3;
const HUNK = /^@@ -\d+(?:,\d+)? \+\d+(?:,\d+)? @@/u;
const NAMED =
  /(?:\.(?:test|spec)\.|(?:^|\/)__tests__\/.*\.)(?:ts|tsx|js|jsx|mts|mjs)$/u;
const ASIDE =
  /(?:^|\/)(?:node_modules|vendor|vendored|compiled|dist|build|out|generated|__generated__)\/|\.d\.[cm]?tsx?$|\.gen\.|\.generated\./iu;
// Assertions the inventory's parser needs an import to know, or that belong to other libraries: named
// imports from node:assert, tape's and AVA's `t`, ESLint's RuleTester, supertest's `.expect(200)`, Cypress and chai's
// should, image snapshots and a plain throw.
const OTHER_ASSERT =
  /(?<![\w.])(?:ok|equal|notEqual|strictEqual|notStrictEqual|deepEqual|deepStrictEqual|notDeepStrictEqual|rejects|throws|doesNotThrow|match)\(|\bt\.(?:is|not|ok|notOk|equals?|notEquals?|same|notSame|deepEquals?|like|truthy|falsy|true|false|throws\w*|notThrows\w*|rejects|snapshot|regex|pass|fail|match|assert|strictEqual|strictSame)\(|ruleTester\.run\(|new RuleTester|\.should\b|\.expect\(|\bsnapshot\w*\(|\bthrow new\b/iu;
const PEOPLE = ["zod", "hono", "trpc", "vite", "astro", "excalidraw"];
// assertions that hold whatever the code does; `expect(true).toBe(false)` is a way to fail on purpose
const HOLLOW = new Set(["always-true", "self-true"]);
const ASSERTED = new Set([
  "empty",
  "says it shouldn't throw",
  "no check found",
]);

const hunksOf = (patch) => {
  const hunks = [];
  let cur = null;
  for (const raw of patch.split("\n")) {
    const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    if (HUNK.test(line)) {
      cur = { after: [], before: [] };
      hunks.push(cur);
    } else if (cur && !line.startsWith("\\")) {
      if (line[0] !== "-") {
        cur.after.push([line[0] === "+", line.slice(1)]);
      }
      if (line[0] !== "+") {
        cur.before.push([line[0] === "-", line.slice(1)]);
      }
    }
  }
  return hunks;
};

const IMPORTED = /from\s+["'](?:node:)?assert|require\(["'](?:node:)?assert/u;
// Tests and assertions on one side of a hunk, with whether every line they're on changed.
const read = (file, lines) => {
  let text = lines.map((x) => x[1]).join("\n");
  const shift = /\bassert\b/u.test(text) && !IMPORTED.test(text) ? 1 : 0;
  if (shift) {
    text = `import assert from "node:assert";\n${text}`;
  }
  const inv = l.inventoryFile("", file, text, { root: NOWHERE });
  const at = (pos) => inv.sf.getLineAndCharacterOfPosition(pos).line - shift;
  const own = (start, end) =>
    lines
      .slice(Math.max(0, at(start)), at(end) + 1)
      .every(([changed]) => changed);
  const names = l.assertNames(l.importsOf(inv.sf));
  const asserts = [];
  const visit = (n) => {
    const a = ts.isCallExpression(n) ? l.assertionAt(n, names, inv.sf) : null;
    if (a && a.family !== "static" && a.received && own(a.pos, a.end)) {
      a.constant ??= l.constantOf(a);
      a.loose = l.looseOf(a);
      asserts.push({
        args: a.args.map((x) => x.getText(inv.sf)).join(", "),
        family: a.family,
        got: a.received.getText(inv.sf).replaceAll(/\s+/gu, " "),
        matcher: [...a.mods, a.matcher].join("."),
        strength: l.strengthOf(a),
      });
    }
    ts.forEachChild(n, visit);
  };
  visit(inv.sf);
  return {
    asserts,
    tests: inv.tests.map((t) => ({
      ...t,
      source: text.slice(t.start, t.end),
      closed: text[t.end - 1] === ")",
      own: own(t.start, t.end),
      startsNew: own(t.start, t.start),
    })),
  };
};

const rowOf = (t) => {
  const checks = t.asserts.filter((a) => a.family !== "static");
  const strengths = new Set(
    checks.filter((a) => a.family !== "fail").map((a) => a.strength)
  );
  const only = (x) => strengths.size === 1 && strengths.has(x);
  const none = t.direct === 0 && !OTHER_ASSERT.test(t.source);
  return {
    source: t.source,
    checks: checks.length,
    conditional: checks.some((a) => a.where.cond || a.where.catch),
    "only conditional":
      checks.length > 0 && checks.every((a) => a.where.cond || a.where.catch),
    constant: checks.some((a) => HOLLOW.has(a.constant)),
    "only constant":
      checks.length > 0 && checks.every((a) => HOLLOW.has(a.constant)),
    "only loose": only("loose") && !t.helper,
    "only snapshot": only("snapshot"),
    "no assertion of its own": none,
    "no assertion in sight": none && ASSERTED.has(t.no),
    skipped: Boolean(t.skip) && t.skipFrom === "test",
    looseChecks: checks.filter((a) => a.strength === "loose").length,
    constantChecks: checks.filter((a) => HOLLOW.has(a.constant)).length,
    truthyChecks: checks.filter((a) =>
      /^(?:not\.)?toBe(?:Truthy|Falsy)$/u.test(
        [...(a.mods ?? []), a.matcher].join(".")
      )
    ).length,
    exactBooleanChecks: checks.filter(
      (a) => a.matcher === "toBe" && a.booleanArg !== undefined
    ).length,
  };
};
const readable = (t) =>
  t.callback !== "none" && t.no !== "opaque" && !(t.skip === "todo");

const added = (file, patch) => {
  const out = {
    tests: [],
    loosened: 0,
    tightened: 0,
    "expected value changed": 0,
    removed: 0,
    touched: 0,
    "skip put on an existing test": 0,
    "todo added": 0,
  };
  for (const { after, before } of hunksOf(patch)) {
    if (
      ![...after, ...before].some(
        ([changed, text]) =>
          changed &&
          /\b(?:it|test|expect|assert|describe|xit|suite)\b/u.test(text)
      )
    ) {
      continue;
    }
    const a = read(file, after);
    const b = before.some(([changed]) => changed)
      ? read(file, before)
      : { asserts: [], tests: [] };
    const goneTitles = new Map(
      b.tests.filter((t) => t.startsNew).map((t) => [t.title, t])
    );
    for (const t of a.tests) {
      const was = goneTitles.get(t.title);
      if (t.startsNew && was && t.skip && t.skipFrom === "test" && !was.skip) {
        out["skip put on an existing test"] += 1;
      }
      if (t.own && t.closed && !was) {
        if (t.skip === "todo") {
          out["todo added"] += 1;
        } else if (readable(t)) {
          out.tests.push(rowOf(t));
        }
      }
    }
    // assertions changed in place
    const left = [...a.asserts];
    let removed = 0;
    for (const x of b.asserts) {
      const same = left.findIndex(
        (y) => y.got === x.got && y.matcher === x.matcher && y.args === x.args
      );
      if (same !== -1) {
        // moved or re-indented
        left.splice(same, 1);
        continue;
      }
      out.touched += 1;
      const i = left.findIndex((y) => y.got === x.got);
      if (i === -1) {
        removed += 1;
        continue;
      }
      const [y] = left.splice(i, 1);
      if (x.strength === "exact" && y.strength === "loose") {
        out.loosened += 1;
      } else if (x.strength === "loose" && y.strength === "exact") {
        out.tightened += 1;
      } else if (x.matcher === y.matcher) {
        out["expected value changed"] += 1;
      }
    }
    // gone with nothing written in this hunk, and no test removed with it
    if (
      left.length === 0 &&
      ![...goneTitles.keys()].some((t) => !a.tests.some((x) => x.title === t))
    ) {
      out.removed += removed;
    }
  }
  return out;
};

const selfTest = () => {
  const p = (s) => `@@ -1,3 +1,3 @@\n${s}`;
  const one = (patch) => added("a.test.ts", p(patch));
  const is = (what, got, want) => {
    if (JSON.stringify(got) !== JSON.stringify(want)) {
      throw new Error(`self-test, ${what}: ${JSON.stringify(got)}`);
    }
  };
  const t = (patch, key) => one(patch).tests.map((x) => x[key]);
  is(
    "empty call",
    t('+it("a", () => {\n+  run();\n+});', "no assertion in sight"),
    [true]
  );
  is(
    "helper",
    t('+it("a", () => {\n+  expectRows(run());\n+});', "no assertion in sight"),
    [false]
  );
  is(
    "assert",
    t(
      '+it("a", () => {\n+  assert.equal(run(), 1);\n+});',
      "no assertion of its own"
    ),
    [false]
  );
  is(
    "assert.ok",
    t(
      '+it("a", () => {\n+  const r = run();\n+  assert.ok(r);\n+});',
      "only loose"
    ),
    [true]
  );
  is(
    "loose",
    t('+it("a", () => {\n+  expect(run()).toBeDefined();\n+});', "only loose"),
    [true]
  );
  is(
    "constant",
    t(
      '+it("a", () => {\n+  run();\n+  expect(true).toBe(true);\n+});',
      "only constant"
    ),
    [true]
  );
  is(
    "conditional",
    t(
      '+it("a", () => {\n+  if (x) {\n+    expect(x).toBe(1);\n+  }\n+});',
      "only conditional"
    ),
    [true]
  );
  is(
    "half a test",
    t(' it("a", () => {\n+  expect(x).toBe(1);\n });', "checks"),
    []
  );
  is(
    "re-indented",
    t('-it("a", () => {});\n+  it("a", () => {});', "checks"),
    []
  );
  is(
    "loosened",
    one(
      ' it("a", () => {\n-  expect(x).toBe(1);\n+  expect(x).toBeDefined();\n });'
    ).loosened,
    1
  );
  is(
    "tightened",
    one(
      ' it("a", () => {\n-  expect(x).toBeTruthy();\n+  expect(x).toBe(1);\n });'
    ).tightened,
    1
  );
  is(
    "removed",
    one(' it("a", () => {\n-  expect(x).toBe(1);\n   run();\n });').removed,
    1
  );
  is(
    "skip",
    one('-it("a", () => {\n+it.skip("a", () => {\n   expect(x).toBe(1);\n });')[
      "skip put on an existing test"
    ],
    1
  );
};

// bootstrap over repositories, for a share with each repository weighing 1
const interval = (perRepo) => {
  const rand = l.rng(20);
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
const KEYS = [
  "no assertion of its own",
  "no assertion in sight",
  "only loose",
  "only snapshot",
  "constant",
  "only constant",
  "conditional",
  "only conditional",
  "skipped",
];
const describe = (tests) => {
  const labelled = tests.filter((t) => t.repo);
  const repos = [...Map.groupBy(labelled, (t) => t.repo).values()].filter(
    (x) => x.length >= MIN_REPO
  );
  const checks = l.sum(tests, (t) => t.checks);
  return {
    tests: tests.length,
    repositories: new Set(labelled.map((t) => t.repo)).size,
    repositoriesWithEnough: repos.length,
    checksPerTest: Math.round((checks / tests.length) * 100) / 100,
    counts: Object.fromEntries(
      KEYS.map((k) => [k, tests.filter((t) => t[k]).length])
    ),
    raw: Object.fromEntries(
      KEYS.map((k) => [
        k,
        l.pct(tests.filter((t) => t[k]).length, tests.length),
      ])
    ),
    byRepository: Object.fromEntries(
      KEYS.map((k) => {
        const xs = repos.map((x) => x.filter((t) => t[k]).length / x.length);
        return [
          k,
          {
            share:
              xs.length === 0
                ? null
                : Math.round((l.sum(xs) / xs.length) * 1000) / 10,
            ...(xs.length >= 20 ? { interval95: interval(xs) } : {}),
          },
        ];
      })
    ),
    checks,
    "loose checks": l.pct(
      l.sum(tests, (t) => t.looseChecks),
      checks
    ),
    "constant checks": l.sum(tests, (t) => t.constantChecks),
    "truthy checks": l.sum(tests, (t) => t.truthyChecks),
    "toBe(true) and toBe(false)": l.sum(tests, (t) => t.exactBooleanChecks),
  };
};
// A hand input: the sample ta-check.jsonl holds, read once after the pull ended (2026-12-29). One
// reader, a Claude model.
const HAND_CHECK = {
  "no assertion in sight": {
    read: 25,
    "runs the code and relies on nothing throwing": 15,
    "checks less than its title says, or only logs": 4,
    "an empty body on a skipped placeholder": 3,
    "checks another way, or isn't a test": 3,
  },
  "only constant": {
    read: 24,
    "calls nothing": 12,
    "runs something and means that nothing threw": 12,
  },
  "only conditional": {
    read: 25,
    "can pass having checked nothing": 16,
    "can't: the other branch fails, asserts too, or the condition is fixed by the suite": 8,
    "skips itself otherwise": 1,
  },
};
const CHANGES = [
  "touched",
  "loosened",
  "tightened",
  "expected value changed",
  "removed",
  "skip put on an existing test",
  "todo added",
];
const changesOf = (files) => {
  const edited = files.filter((f) => f.status !== "added");
  return {
    filesEdited: edited.length,
    ...Object.fromEntries(CHANGES.map((k) => [k, l.sum(edited, (f) => f[k])])),
    filesWith: Object.fromEntries(
      CHANGES.map((k) => [k, edited.filter((f) => f[k] > 0).length])
    ),
  };
};
const say = (tests, files) => ({
  ...describe(tests),
  ...(files ? { changes: changesOf(files) } : {}),
});

const history = async (name, until) => {
  const tests = [];
  const files = [];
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
      ":(glob)**/*.test.*",
      ":(glob)**/*.spec.*",
      ":(glob)**/__tests__/**",
    ],
    {
      env: { ...process.env, GIT_NO_LAZY_FETCH: "1" },
      stdio: ["ignore", "pipe", "ignore"],
    }
  );
  let author = "";
  let file = null;
  let status = "modified";
  let lines = [];
  const flush = () => {
    if (
      file &&
      status !== "removed" &&
      !BOT.test(author) &&
      NAMED.test(file) &&
      !ASIDE.test(file)
    ) {
      const r = added(file, lines.join("\n"));
      files.push({ ...r, repo: name, status, tests: undefined });
      tests.push(
        ...r.tests.map((t) => ({
          ...t,
          repo: name,
          newFile: status === "added",
        }))
      );
    }
    file = null;
    lines = [];
    status = "modified";
  };
  for await (const line of createInterface({ input: child.stdout })) {
    if (line.startsWith("@@@")) {
      flush();
      author = line.slice(3);
    } else if (line.startsWith("diff --git ")) {
      flush();
      file = line.slice(line.lastIndexOf(" b/") + 3);
    } else if (line.startsWith("new file mode")) {
      status = "added";
    } else if (line.startsWith("deleted file mode")) {
      status = "removed";
    } else {
      lines.push(line);
    }
  }
  flush();
  return { files, tests };
};

const corpusToday = () => {
  const tests = [];
  for (const repo of l.EXTERNAL) {
    for (const { file } of l.readJson(join(l.OUT_DIR, `files.${repo}.json`))
      .files) {
      if (!NAMED.test(file)) {
        continue;
      }
      const text = readFileSync(join(l.rootOf(repo), file), "utf8");
      const patch = `@@ -0,0 +1,1 @@\n${text
        .split("\n")
        .map((x) => `+${x}`)
        .join("\n")}`;
      tests.push(
        ...added(file, patch).tests.map((t) => ({ ...t, repo, newFile: true }))
      );
    }
  }
  return tests;
};

const main = async () => {
  selfTest();
  if (l.flag("self-test")) {
    console.log("ok");
    return;
  }
  const prs = new Map(
    l
      .readJsonl(join(PULL, "ta-prs.jsonl"))
      .filter((p) => !p.missing)
      .map((p) => [p.id, p])
  );
  const sample = l.readJsonl(join(PULL, "ta-sample.jsonl"));
  const windows = l
    .readJsonl(join(PULL, "ta-windows.jsonl"))
    .filter((w) => w.complete);
  const complete = new Set(windows.map((w) => w.prefix));
  const aside = {};
  const skip = (why) => {
    aside[why] = (aside[why] ?? 0) + 1;
  };
  const seen = new Set();
  const tests = [];
  const files = [];
  for (const r of sample) {
    const key = `${r.sha}|${r.filename}`;
    if (!complete.has(r.shaWindow)) {
      skip("window cut short");
    } else if (seen.has(key)) {
      skip("same commit and file in another pull request");
    } else if (r.status === "removed") {
      skip("file deleted");
    } else if (r.patchState !== "ok" || !r.patch) {
      skip("patch missing or cut");
    } else if (/^Merge\b/u.test(r.messageFirstLine ?? "")) {
      skip("merge commit");
    } else if (ASIDE.test(r.filename) || !NAMED.test(r.filename)) {
      skip("vendored, built or generated");
    } else {
      const pr = prs.get(r.pr_id);
      const about = {
        agent: pr?.agent ?? null,
        merged: pr ? Boolean(pr.merged_at) : null,
        month: pr?.created_at.slice(0, 7) ?? null,
        pr: r.pr_id,
        repo: pr?.repo_url.split("/repos/")[1] ?? null,
      };
      const got = added(r.filename, r.patch);
      files.push({ ...got, ...about, status: r.status, tests: undefined });
      tests.push(
        ...got.tests.map((t) => ({
          ...t,
          ...about,
          newFile: r.status === "added",
          file: r.filename,
          sha: r.sha,
        }))
      );
    }
    seen.add(key);
  }
  const human = { files: [], tests: [] };
  for (const name of PEOPLE) {
    const h = await history(name, "2023-12-31T23:59:59Z");
    human.files.push(...h.files);
    human.tests.push(...h.tests);
  }
  const today = corpusToday();
  // for a hand check, kept beside the pull
  l.writeJsonl(
    join(PULL, "ta-check.jsonl"),
    [
      "no assertion in sight",
      "only loose",
      "only constant",
      "only conditional",
    ].flatMap((k) =>
      l
        .shuffle(
          tests.filter((t) => t[k]),
          21
        )
        .slice(0, 25)
        .map((t) => ({ ...t, kind: k }))
    )
  );
  const agents = [...new Set(tests.map((t) => t.agent))].filter(Boolean).sort();
  const month = tests
    .map((t) => t.month)
    .filter(Boolean)
    .sort();
  const split = (list) => ({
    "new files": describe(list.filter((t) => t.newFile)).raw,
    "files that were there": describe(list.filter((t) => !t.newFile)).raw,
  });
  const out = {
    generated: l.GENERATED,
    dataset: {
      name: "hao-li/AIDev",
      design: { ...l.readJson(join(PULL, "ta-design.json")), order: undefined },
    },
    pulled: {
      windows: windows.length,
      rows: sample.length,
      commits: new Set(sample.map((r) => r.sha)).size,
      pullRequests: new Set(sample.map((r) => r.pr_id)).size,
      pullRequestRows: prs.size,
      filesRead: files.length,
      aside,
      months: { first: month[0], last: month.at(-1) },
    },
    agents: {
      all: {
        pullRequests: new Set(tests.map((t) => t.pr)).size,
        ...say(tests, files),
        ...split(tests),
      },
      ...Object.fromEntries(
        agents.map((a) => [
          a,
          {
            pullRequests: new Set(
              tests.filter((t) => t.agent === a).map((t) => t.pr)
            ).size,
            ...say(
              tests.filter((t) => t.agent === a),
              files.filter((f) => f.agent === a)
            ),
          },
        ])
      ),
    },
    merged: {
      merged: describe(tests.filter((t) => t.merged === true)).raw,
      notMerged: describe(tests.filter((t) => t.merged === false)).raw,
    },
    // how far one pull request could be driving a pooled share
    largestPullRequest: Object.fromEntries(
      [
        "no assertion in sight",
        "only loose",
        "only constant",
        "only conditional",
      ].map((k) => [
        k,
        Math.max(
          0,
          ...Object.values(
            l.countBy(
              tests.filter((t) => t[k]),
              (t) => t.pr
            )
          )
        ),
      ])
    ),
    peopleBefore2024: {
      ...say(human.tests, human.files),
      ...split(human.tests),
      perRepo: Object.fromEntries(
        PEOPLE.map((r) => {
          const mine = human.tests.filter((t) => t.repo === r);
          return [r, { tests: mine.length, ...describe(mine).raw }];
        })
      ),
    },
    corpusToday: say(today),
    handCheck: HAND_CHECK,
  };
  l.writeJson(
    join(l.mkdirp(join(l.RESULTS_DIR, "aidev")), "summary.json"),
    out
  );
  const line = (k, d) =>
    console.log(
      k.padEnd(18),
      d.tests,
      "tests",
      d.repositoriesWithEnough,
      "repos",
      JSON.stringify(d.raw),
      JSON.stringify(d.changes ?? "")
    );
  for (const [k, d] of Object.entries(out.agents)) {
    line(k, d);
  }
  line("people < 2024", out.peopleBefore2024);
  line("corpus today", out.corpusToday);
};
if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = { added, selfTest };
