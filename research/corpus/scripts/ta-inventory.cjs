// Item 1: every test in the twelve codebases and in Ultracite's CLI, from the AST: how many
// assertions it holds, which matchers, how strong they are, and what a test without one does.
//
// Usage: node research/corpus/scripts/ta-inventory.cjs [--repos zod,hono] [--summarize]
// Writes out/test-assertions/tests.<repo>.jsonl (one row per test, gitignored) and
// results/test-assertions/inventory.json. About a minute over six processes.
"use strict";

const { spawn } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./ta-lib.cjs");

const one = (name) => {
  const root = l.rootOf(name);
  const { files, left } = l.testFiles(name);
  const rows = [];
  const meta = [];
  for (const rel of files) {
    const text = readFileSync(join(root, rel), "utf8");
    const inv = l.inventoryFile(name, rel, text);
    meta.push({
      errors: inv.sf.parseDiagnostics.length,
      file: rel,
      from: inv.runnerFrom,
      lines: l.countLines(text),
      outside: inv.outside.length,
      runner: inv.runner,
      suites: inv.suites.length,
      suitesSkipped: inv.suites.filter((s) => s.skip).length,
      tests: inv.tests.length,
    });
    for (const t of inv.tests) {
      rows.push({ repo: name, ...t });
    }
  }
  l.writeJsonl(join(l.OUT_DIR, `tests.${name}.jsonl`), rows);
  l.writeJson(join(l.OUT_DIR, `files.${name}.json`), {
    files: meta,
    left: { example: left.example.length, fixture: left.fixture.length },
  });
  return rows.length;
};

const pool = async (jobs, width, start) => {
  const queue = [...jobs];
  const next = async () => {
    const job = queue.shift();
    if (job !== undefined) {
      await start(job);
      await next();
    }
  };
  await Promise.all(Array.from({ length: width }, next));
};

const LOOSE_KEYS = [
  "toBeTruthy",
  "toBeFalsy",
  "toBeDefined",
  "not.toBeNull",
  "not.toBeUndefined",
  "not.toThrow",
  "toThrow()",
  "toHaveBeenCalled()",
  "assert.ok(value)",
];

// The figures for one set of tests.
const describeTests = (tests, files) => {
  const live = tests.filter(
    (t) => !(t.skip === "todo" && t.callback === "none")
  );
  const readable = live.filter(
    (t) => t.callback !== "none" && t.no !== "opaque"
  );
  const without = readable.filter((t) => t.direct === 0);
  const checks = readable.flatMap((t) =>
    t.asserts.filter((a) => a.family !== "static")
  );
  const expects = checks.filter((a) => a.family === "expect");
  const withChecks = readable.filter((t) => t.direct > 0);
  const strengths = (t) =>
    new Set(
      t.asserts
        .filter((a) => a.family !== "static" && a.family !== "fail")
        .map((a) => a.strength)
    );
  const only = (t, allowed) => {
    const s = strengths(t);
    return s.size > 0 && [...s].every((x) => allowed.includes(x));
  };
  const looseOnly = withChecks.filter((t) => only(t, ["loose"]));
  const looseNoHelper = looseOnly.filter((t) => !t.helper);
  return {
    files,
    tests: tests.length,
    todo: tests.filter((t) => t.skip === "todo").length,
    skipped: tests.filter((t) => t.skip === "skip").length,
    skippedOnATest: tests.filter(
      (t) => t.skip === "skip" && t.skipFrom === "test"
    ).length,
    skippedByCondition: tests.filter((t) => t.skip === "conditional").length,
    focused: tests.filter((t) => t.only).length,
    noCallback: live.length - readable.length,
    readable: readable.length,
    without: without.length,
    withoutShare: l.pct(without.length, readable.length),
    withoutKinds: Object.fromEntries(
      l.NO_KINDS.map((k) => [k, without.filter((t) => t.no === k).length])
    ),
    withoutWhere: l.countBy(
      without.filter((t) => t.no === "helper"),
      (t) => t.helper?.where
    ),
    perTest: {
      median: l.quantile(
        readable.map((t) => t.direct),
        0.5
      ),
      p90: l.quantile(
        readable.map((t) => t.direct),
        0.9
      ),
      over5: readable.filter((t) => t.direct > 5).length,
    },
    checks: checks.length,
    strength: l.countBy(checks, (a) => a.strength),
    family: l.countBy(checks, (a) => a.family),
    matchers: l.countBy(expects, (a) =>
      a.mods?.includes("not") ? `not.${a.matcher}` : a.matcher
    ),
    assertMatchers: l.countBy(
      checks.filter((a) => a.family === "assert"),
      (a) => a.matcher
    ),
    loose: Object.fromEntries(
      LOOSE_KEYS.map((k) => [k, checks.filter((a) => a.loose === k).length])
    ),
    looseOther: l.countBy(
      checks.filter((a) => a.loose && !LOOSE_KEYS.includes(a.loose)),
      (a) => a.loose
    ),
    looseOnly: looseOnly.length,
    looseOnlyShare: l.pct(looseOnly.length, readable.length),
    looseOnlyNoHelper: looseNoHelper.length,
    looseOnlyBy: l.countBy(looseNoHelper, (t) =>
      [...new Set(t.asserts.filter((a) => a.loose).map((a) => a.loose))]
        .sort()
        .join(" + ")
    ),
    snapshotOnly: withChecks.filter((t) => only(t, ["snapshot"])).length,
    constantOnly: withChecks.filter((t) => only(t, ["constant"])).length,
    oneCheckOnly: withChecks.filter((t) => t.direct === 1).length,
  };
};

const booleans = (tests) => {
  const of = (value, m) =>
    tests
      .flatMap((t) => t.asserts)
      .filter(
        (a) =>
          a.family === "expect" && a.matcher === m && a.booleanArg === value
      ).length;
  return { "toBe(true)": of(true, "toBe"), "toBe(false)": of(false, "toBe") };
};

const summarize = () => {
  const rows = [];
  const meta = [];
  const perRepo = {};
  for (const name of l.ALL) {
    const mine = l.readJsonl(join(l.OUT_DIR, `tests.${name}.jsonl`));
    const f = l.readJson(join(l.OUT_DIR, `files.${name}.json`));
    const withTests = f.files.filter((x) => x.tests > 0);
    perRepo[name] = {
      sha: l.shaOf(name),
      covered: f.files.length,
      noTest: f.files.length - withTests.length,
      left: f.left,
      lines: l.sum(withTests, (x) => x.lines),
      runners: Object.fromEntries(
        Object.entries(l.countBy(withTests, (x) => x.runner)).map(([r, n]) => [
          r,
          { files: n, tests: mine.filter((t) => t.runner === r).length },
        ])
      ),
      parseErrors: withTests.filter((x) => x.errors > 0).length,
      outside: l.sum(f.files, (x) => x.outside),
      suitesSkipped: l.sum(f.files, (x) => x.suitesSkipped),
      ...describeTests(mine, withTests.length),
      ...booleans(mine),
    };
    if (name !== "ultracite") {
      for (const r of mine) {
        rows.push(r);
      }
      for (const x of withTests) {
        meta.push({ repo: name, ...x });
      }
    }
  }
  const groups = {
    all: () => true,
    "vitest and jest": (t) => t.runner === "vitest" || t.runner === "jest",
    vitest: (t) => t.runner === "vitest",
    jest: (t) => t.runner === "jest",
    playwright: (t) => t.runner === "playwright",
    node: (t) => t.runner === "node",
    mocha: (t) => t.runner === "mocha",
    "bun and deno": (t) => t.runner === "bun" || t.runner === "deno",
  };
  const pooled = {};
  for (const [k, f] of Object.entries(groups)) {
    pooled[k] = {
      ...describeTests(rows.filter(f), meta.filter(f).length),
      ...booleans(rows.filter(f)),
      repos: l.countBy(rows.filter(f), (t) => t.repo),
    };
  }
  l.writeJson(join(l.RESULTS_DIR, "inventory.json"), {
    generated: l.GENERATED,
    tools: l.toolVersions(),
    pooled,
    perRepo,
  });
  return pooled;
};

const main = async () => {
  const child = l.arg("one", "");
  if (child) {
    process.stdout.write(`${child} ${one(child)}\n`);
    return;
  }
  if (!l.flag("summarize")) {
    const big = ["vscode", "next.js", "supabase", "react-aria", "astro"];
    const names = l.selectedRepos();
    names.sort((a, b) => (big.indexOf(b) === -1) - (big.indexOf(a) === -1));
    await pool(
      names.reverse(),
      6,
      (name) =>
        new Promise((done, fail) => {
          const p = spawn(process.execPath, [__filename, "--one", name], {
            stdio: ["ignore", "inherit", "inherit"],
          });
          p.on("exit", (code) => (code === 0 ? done() : fail(new Error(name))));
        })
    );
  }
  const p = summarize();
  for (const [k, v] of Object.entries(p)) {
    console.log(
      k,
      v.files,
      v.tests,
      "without",
      v.without,
      `${v.withoutShare}%`,
      JSON.stringify(v.withoutKinds),
      "looseOnly",
      v.looseOnly
    );
  }
};
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
