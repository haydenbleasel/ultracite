// Item 7: the catch clauses and rejection handlers coding agents add in the wild, from the AIDev
// rows scripts/aidev/swe_driver.sh pulled (swe-sample.jsonl, swe-prs.jsonl; they hold patch text
// and stay outside the repo), and the same reading of commits people made before 2024 in the
// history clones.
//
// Each hunk's "after" text (context and added lines) and "before" text (context and removed
// lines) is rebuilt and read with the inventory's own classifier (swe-lib.cjs inventoryFile;
// TypeScript's parser accepts a `catch` whose `try` is above the hunk). A handler is new when every
// one of its lines is added, it closes inside the hunk, and neither the same handler text nor
// another handler on the lines the hunk removed was there before. A handler that's cut off by the
// hunk's edge is counted and left out.
//
// The baseline is read the same way, from `git log -p -U3`, for the six clones that have all their
// blobs; Next.js and VS Code (blobless) are in history.json's whole-file counts.
//
// Repositories weigh 1 each in `byRepository`, because a few large ones add most of the handlers;
// `raw` weighs every handler the same. Set aside, as in tvi-aidev.cjs: missing or truncated
// patches, merge commits, vendored, built, generated and declaration files.
//
// Usage: AIDEV_OUT=<the pull's output directory> node research/corpus/scripts/swe-aidev.cjs
// Writes results/swallowed-errors/aidev/summary.json (aggregates only)
"use strict";

const { spawn } = require("node:child_process");
const { join } = require("node:path");
const { createInterface } = require("node:readline");

const l = require("./swe-lib.cjs");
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
const SCRIPT =
  /(?:^|\/)(?:scripts?|tools?|bin|ci|\.github)\/|(?:^|\/)[\w.-]+\.config\.[cm]?tsx?$/iu;
const groupOf = (f) =>
  TEST.test(f) ? "test" : SCRIPT.test(f) ? "script" : "source";
const flat = (s) => s.replaceAll(/\s+/gu, " ").trim();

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
      if (line[0] === "+") {
        cur.after.push([true, text]);
      } else if (line[0] === "-") {
        cur.before.push([true, text]);
      } else {
        cur.after.push([false, text]);
        cur.before.push([false, text]);
      }
    }
  }
  return hunks;
};
const read = (file, lines, zodItself) => {
  const text = lines.map((x) => x[1]).join("\n");
  if (!/\bcatch\b|\.then\(/u.test(text)) {
    return [];
  }
  const starts = [0];
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === "\n") {
      starts.push(i + 1);
    }
  }
  const lineAt = (at) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (starts[mid] <= at) {
        lo = mid;
      } else {
        hi = mid - 1;
      }
    }
    return lo;
  };
  const found = l
    .inventoryFile(file, text)
    .handlers.filter((h) => !l.isSchemaCatch(h, text, zodItself));
  return found.map((h) => {
    const from = lineAt(h.start);
    const to = lineAt(h.end - 1);
    const own = lines.slice(from, to + 1);
    const body = text.slice(h.start, h.end);
    return {
      all: own.every((x) => x[0]),
      any: own.some((x) => x[0]),
      closed:
        h.kind === "catch" || h.form === "block"
          ? body.trimEnd().endsWith("}")
          : to < lines.length - 1,
      h,
      text: flat(body),
    };
  });
};
const newHandlers = (file, patch, stats, zodItself = false) => {
  const out = [];
  for (const { after, before } of hunksOf(patch)) {
    const b = read(file, before, zodItself);
    const gone = b.filter((x) => x.any);
    const texts = new Set(b.map((x) => x.text));
    for (const x of read(file, after, zodItself)) {
      if (!x.any) {
        continue;
      }
      if (!x.closed) {
        stats.cutOff += 1;
      } else if (!x.all) {
        stats.edited += 1;
      } else if (texts.has(x.text) || gone.length > 0) {
        stats.movedOrRewritten += 1;
      } else {
        stats.new += 1;
        out.push({
          binding: x.h.binding,
          category: x.h.category,
          commentKind: x.h.commentKind,
          comment: x.h.comments.length > 0,
          kind: x.h.kind === "catch" ? "catch" : "rejection",
          lost: x.h.lostCauses > 0,
          silent: x.h.silent,
          text: x.text,
          unused: x.h.binding !== "none" && Object.keys(x.h.uses).length === 0,
        });
      }
    }
  }
  return out;
};

const selfTest = () => {
  const cases = [
    [
      "@@ -1,3 +1,7 @@\n a();\n+try {\n+  b();\n+} catch {\n+}\n c();",
      1,
      "silent-empty",
    ],
    [
      "@@ -9,3 +9,4 @@\n   b();\n+} catch (e) {\n+  console.error(e);\n+}\n c();",
      1,
      "logged",
    ],
    [
      "@@ -1,5 +1,5 @@\n try {\n   b();\n } catch (e) {\n-  log(e);\n+  throw new Error('x', { cause: e });\n }",
      0,
      null,
    ],
    ["@@ -1,2 +1,4 @@\n+try { b(); } catch (e) {\n+  // ignore", 0, null],
    ["@@ -1,1 +1,2 @@\n+load().catch(() => {});\n c();", 1, "silent-empty"],
  ];
  for (const [patch, n, category] of cases) {
    const got = newHandlers("x.ts", patch, {
      cutOff: 0,
      edited: 0,
      movedOrRewritten: 0,
      new: 0,
    });
    if (got.length !== n || (n && got[0].category !== category)) {
      throw new Error(`self-test: ${patch} gave ${JSON.stringify(got)}`);
    }
  }
};

const GROUPS = {
  silent: (r) => r.silent,
  "silent-empty": (r) => r.category === "silent-empty",
  "silent-comment": (r) => r.category === "silent-comment",
  "silent-fallback": (r) => r.category === "silent-fallback",
  "only logged": (r) => r.category === "logged",
  "reported without the error": (r) => r.category === "reported-without-error",
  "passed on or returned": (r) => r.category === "passed",
  inspected: (r) => r.category === "inspected",
  rethrown: (r) => r.category === "rethrown",
  "wrapped with the cause": (r) =>
    r.category === "wrapped-cause" || r.category === "wrapped-arg",
  "wrapped without it": (r) =>
    ["wrapped-message", "wrapped-nothing"].includes(r.category),
  "a lost cause in it": (r) => r.lost,
  "no parameter": (r) => r.binding === "none",
  "unused parameter": (r) => r.unused,
  "with a comment": (r) => r.comment,
};
// bootstrap over repositories, for the share with each repository weighing 1
const interval = (perRepo) => {
  const rand = l.rng(18);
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
const describe = (rows) => {
  const repos = [...Map.groupBy(rows, (r) => r.repo).values()].filter(
    (x) => x.length >= MIN_REPO
  );
  return {
    handlers: rows.length,
    repositories: new Set(rows.map((r) => r.repo)).size,
    repositoriesWithEnough: repos.length,
    raw: Object.fromEntries(
      Object.entries(GROUPS).map(([k, f]) => [
        k,
        l.pct(rows.filter(f).length, rows.length),
      ])
    ),
    byRepository: Object.fromEntries(
      Object.entries(GROUPS).map(([k, f]) => {
        const shares = repos.map((x) => x.filter(f).length / x.length);
        return [
          k,
          {
            share: Math.round((l.sum(shares) / shares.length) * 1000) / 10,
            ...(shares.length >= 20 ? { interval95: interval(shares) } : {}),
          },
        ];
      })
    ),
  };
};

const history = async (name, until) => {
  const stats = { cutOff: 0, edited: 0, movedOrRewritten: 0, new: 0 };
  const rows = [];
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
      !ASIDE_DIRS.test(file) &&
      !ASIDE_NAMES.test(file)
    ) {
      for (const h of newHandlers(
        file,
        lines.join("\n"),
        stats,
        name === "zod"
      )) {
        rows.push({ ...h, group: groupOf(file), repo: name });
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
  return { rows, stats };
};

// Of the silent handlers, how many are an empty block or function, which is all the empty rules see.
const emptyOfSilent = (rows) => {
  const src = rows.filter((r) => r.group === "source");
  const one = (xs) => {
    const silent = xs.filter((r) => r.silent).length;
    const empty = xs.filter((r) => r.category === "silent-empty").length;
    return {
      handlers: xs.length,
      silent,
      silentShare: l.pct(silent, xs.length),
      empty,
      emptyShareOfSilent: l.pct(empty, silent),
    };
  };
  return {
    both: one(src),
    catch: one(src.filter((r) => r.kind === "catch")),
    rejection: one(src.filter((r) => r.kind === "rejection")),
  };
};
// swe-check.jsonl, read by hand on 2026-12-24 (a Claude model). An earlier draw of 60 from the same
// rows had one mistake, a Zod schema's `.catch(value)`, which isSchemaCatch now leaves out.
const HAND_CHECK = {
  any: {
    read: 60,
    categoryRight: 56,
    silentOrNotRight: 60,
    note: "four calls to a function named error, debugLog or warning, put under logged for passed on or the other way round; one silent handler only counts the failure, which is debatable",
  },
  rejection: { read: 40, categoryRight: 40, silentOrNotRight: 40 },
};

const main = async () => {
  selfTest();
  const prs = new Map(
    l.readJsonl(join(PULL, "swe-prs.jsonl")).map((p) => [p.id, p])
  );
  const stats = { cutOff: 0, edited: 0, movedOrRewritten: 0, new: 0 };
  const aside = {};
  const skip = (why) => {
    aside[why] = (aside[why] ?? 0) + 1;
  };
  const seen = new Set();
  const rows = [];
  const sample = l.readJsonl(join(PULL, "swe-sample.jsonl"));
  for (const r of sample) {
    const key = `${r.sha}|${r.filename}`;
    const pr = prs.get(r.pr_id);
    if (seen.has(key)) {
      skip("same commit and file in another pull request");
    } else if (r.patchState !== "ok" || !r.patch) {
      skip("patch missing or cut");
    } else if (/^Merge\b/u.test(r.messageFirstLine ?? "")) {
      skip("merge commit");
    } else if (ASIDE_DIRS.test(r.filename)) {
      skip("vendored, built or generated folder");
    } else if (
      ASIDE_NAMES.test(r.filename) ||
      BANNER.test(r.patch.split("\n").slice(0, 14).join("\n"))
    ) {
      skip("generated or declaration file");
    } else if (!pr) {
      skip("pull request row not pulled");
    } else {
      const repo = pr.repo_url.split("/repos/")[1];
      for (const h of newHandlers(r.filename, r.patch, stats)) {
        rows.push({
          ...h,
          agent: pr.agent,
          group: groupOf(r.filename),
          merged: Boolean(pr.merged_at),
          pr: r.pr_id,
          repo,
          year: pr.created_at.slice(0, 7),
        });
      }
    }
    seen.add(key);
  }
  const past = {};
  const human = [];
  for (const name of ["zod", "hono", "trpc", "vite", "astro", "excalidraw"]) {
    const { rows: mine, stats: st } = await history(
      name,
      "2023-12-31T23:59:59Z"
    );
    past[name] = st;
    human.push(...mine);
  }
  const corpus = l
    .readJsonl(join(l.OUT_DIR, "handlers.jsonl"))
    .filter((h) => !l.DOGFOOD.includes(h.repo))
    .map((h) => ({
      binding: h.binding,
      category: h.category,
      comment: h.comments.length > 0,
      group: h.group,
      kind: h.kind === "catch" ? "catch" : "rejection",
      lost: h.lostCauses > 0,
      repo: h.repo,
      silent: h.silent,
      unused: h.binding !== "none" && Object.keys(h.uses).length === 0,
    }));
  // for the hand check: seeded samples of what was read as new, kept beside the pull
  const source = rows.filter((r) => r.group === "source");
  l.writeJsonl(join(PULL, "swe-check.jsonl"), [
    ...l.shuffle(source, 18).slice(0, 60),
    ...l
      .shuffle(
        source.filter((r) => r.kind === "rejection"),
        19
      )
      .slice(0, 40),
  ]);
  const cut = (xs, kind, group = "source") =>
    describe(xs.filter((r) => r.kind === kind && r.group === group));
  const agents = [...new Set(rows.map((r) => r.agent))].sort();
  const src = rows.filter((r) => r.group === "source" && r.kind === "catch");
  const out = {
    generated: "2026-12-24",
    dataset: {
      name: "hao-li/AIDev",
      ...l.readJson(join(PULL, "swe-counts.json")),
      design: l.readJson(join(PULL, "swe-design.json")),
    },
    pulled: {
      rows: sample.length,
      commits: new Set(sample.map((r) => r.sha)).size,
      pullRequests: new Set(sample.map((r) => r.pr_id)).size,
      pullRequestRows: prs.size,
      aside,
      handlers: stats,
    },
    agents: {
      all: {
        catch: cut(rows, "catch"),
        rejection: cut(rows, "rejection"),
        catchInTests: cut(rows, "catch", "test"),
      },
      ...Object.fromEntries(
        agents.map((a) => {
          const mine = rows.filter((r) => r.agent === a);
          return [
            a,
            {
              pullRequests: new Set(mine.map((r) => r.pr)).size,
              catch: cut(mine, "catch"),
              rejection: cut(mine, "rejection"),
            },
          ];
        })
      ),
    },
    emptyOfSilent: {
      agents: emptyOfSilent(rows),
      peopleBefore2024: emptyOfSilent(human),
      corpusToday: emptyOfSilent(corpus),
    },
    handCheck: HAND_CHECK,
    merged: {
      merged: describe(src.filter((r) => r.merged)),
      notMerged: describe(src.filter((r) => !r.merged)),
    },
    months: {
      first: rows.map((r) => r.year).sort()[0],
      last: rows
        .map((r) => r.year)
        .sort()
        .at(-1),
    },
    topRepositories: Object.entries(l.countBy(src, (r) => r.repo))
      .slice(0, 5)
      .map(([, n]) => ({ share: l.pct(n, src.length) })),
    peopleBefore2024: {
      handlers: past,
      catch: cut(human, "catch"),
      rejection: cut(human, "rejection"),
      perRepo: Object.fromEntries(
        Object.entries(
          Object.groupBy(
            human.filter((r) => r.group === "source" && r.kind === "catch"),
            (r) => r.repo
          )
        ).map(([k, v]) => [k, describe(v).raw])
      ),
    },
    corpusToday: {
      catch: cut(corpus, "catch"),
      rejection: cut(corpus, "rejection"),
    },
  };
  l.writeJson(
    join(l.mkdirp(join(l.RESULTS_DIR, "aidev")), "summary.json"),
    l.scrubDeep(out)
  );
  const show = (name, d) =>
    console.log(
      name.padEnd(18),
      d.handlers,
      d.repositories,
      ...[
        "silent",
        "silent-empty",
        "silent-comment",
        "silent-fallback",
        "only logged",
        "wrapped with the cause",
        "wrapped without it",
        "with a comment",
      ].map((k) => `${k} ${d.raw[k]}/${d.byRepository[k].share}`)
    );
  for (const [a, d] of Object.entries(out.agents)) {
    show(a, d.catch);
  }
  show("people <2024", out.peopleBefore2024.catch);
  show("corpus", out.corpusToday.catch);
  console.log(out.pulled);
};
main();
