// Skips in the code now, and every .only that was ever committed, for item 7.
//
// A skip site is one call that skips: a test with its own skip or todo, or a suite with one. Counts
// cover the twelve pinned codebases. Ages cover the six whose history clone holds its blobs: the older
// of the commit `git blame --first-parent -w -M` gives for the line at the pinned commit and the first
// mainline commit in which the call's text appears in a file of that name (`git log -S`), counted to
// the date of the pinned commit. A comment is one on the call's line, on the lines right above it or
// on the first line of its body, or the text of a skip or todo option. For the sites with an age each
// one was read, and those that don't say why the test is skipped are in history-labels.json. A link is
// an http address or a #number in that text or in the title.
//
// .only comes from history-only.jsonl, every line with one that a mainline commit in those six clones
// added to or removed from a test file (ta-history.cjs --scan).
//
// Writes results/test-assertions/skips.json and out/test-assertions/skip-sites.jsonl.
// Usage: node research/corpus/scripts/ta-history-skips.cjs
"use strict";

const { readFileSync } = require("node:fs");
const { basename, join } = require("node:path");

const l = require("./ta-lib.cjs");
const { DIFF_REPOS, gitDir } = require("./ta-history.cjs");

const DAY = 86_400_000;
const LINK = /https?:\/\/\S+|(?:^|[\s(])#\d{2,}/u;
const isComment = (x) => /^\s*(?:\/\/|\/\*|\*)/u.test(x);

const sitesOf = (repo) => {
  const { files } = l.readJson(join(l.OUT_DIR, `files.${repo}.json`));
  const out = [];
  for (const f of files) {
    const text = readFileSync(join(l.rootOf(repo), f.file), "utf8");
    if (!/skip|todo|fixme|xit|xdescribe|xtest/iu.test(text)) {
      continue;
    }
    const inv = l.inventoryFile(repo, f.file, text);
    const lines = text.split("\n");
    const add = (x, on) => {
      const above = [];
      for (let i = x.line - 2; i >= 0 && isComment(lines[i]); i--) {
        above.unshift(lines[i].trim());
      }
      const own = lines[x.line - 1];
      const trailing = /\s\/\/.*$/u.exec(own)?.[0].trim() ?? "";
      const inside = isComment(lines[x.line] ?? "") ? lines[x.line].trim() : "";
      const comment = [...above, trailing, inside].filter(Boolean).join(" ");
      // node:test and Vitest take the reason as an option: { skip: "why" }, { todo: "why" }
      const option =
        /\b(?:skip|todo):\s*(["'`])(.+?)\1/u.exec(
          lines.slice(x.line - 1, x.line + 5).join(" ")
        )?.[2] ?? "";
      out.push({
        comment,
        option,
        file: f.file,
        line: x.line,
        link: LINK.test(`${comment} ${option} ${own}`),
        on,
        repo,
        runner: inv.runner,
        skip: x.skip,
        text: own.trim(),
      });
    };
    for (const t of inv.tests) {
      if (t.skipFrom === "test") {
        add(t, "test");
      }
    }
    for (const s of inv.suites) {
      if (s.skip) {
        add(s, "suite");
      }
    }
  }
  return out;
};

const dateOf = (repo, sha) =>
  l.git(gitDir(repo), ["log", "-1", "--no-patch", "--format=%cI", sha]).trim();
const ageOfSite = (s, pinned) => {
  const at = l
    .git(gitDir(s.repo), [
      "blame",
      "--first-parent",
      "-w",
      "-M",
      "-l",
      "--porcelain",
      "-L",
      `${s.line},${s.line}`,
      pinned,
      "--",
      s.file,
    ])
    .slice(0, 40);
  const stem = basename(s.file).replace(/\.[cm]?[jt]sx?$/u, "");
  const first = l
    .git(gitDir(s.repo), [
      "log",
      "--first-parent",
      "--diff-merges=first-parent",
      "--reverse",
      "--format=%H",
      "-s",
      `-S${s.text}`,
      pinned,
      "--",
      `*${stem}.*`,
    ])
    .trim()
    .split("\n")
    .filter(Boolean)[0];
  const dates = [at, first]
    .filter(Boolean)
    .map((sha) => ({ date: dateOf(s.repo, sha), sha: sha.slice(0, 10) }));
  dates.sort((a, b) => new Date(a.date) - new Date(b.date));
  return dates[0];
};

const NOT_WHY = new Set(
  l.readJson(join(l.RESULTS_DIR, "history-labels.json")).skipsNotSayingWhy.sites
);
const SAYS_SO = new Set(
  l.readJson(join(l.RESULTS_DIR, "history-labels.json")).skipsNotSayingWhy
    .titlesThatDo
);
const saysWhy = (s) =>
  SAYS_SO.has(`${s.repo} ${s.file}:${s.line}`) ||
  (Boolean(s.comment || s.option) &&
    !NOT_WHY.has(`${s.repo} ${s.file}:${s.line}`));

const main = () => {
  const sites = l.EXTERNAL.flatMap(sitesOf);
  for (const repo of DIFF_REPOS) {
    const pinned = l.shaOf(repo);
    const now = new Date(dateOf(repo, pinned));
    for (const s of sites.filter(
      (x) => x.repo === repo && x.skip !== "conditional"
    )) {
      const { date, sha } = ageOfSite(s, pinned);
      Object.assign(s, {
        arrived: date.slice(0, 10),
        arrivedIn: sha,
        days: Math.round((now - new Date(date)) / DAY),
      });
    }
  }
  l.writeJsonl(join(l.OUT_DIR, "skip-sites.jsonl"), sites);
  const flatSkips = sites.filter((s) => s.skip !== "conditional");
  const aged = flatSkips.filter((s) => s.days !== undefined);
  const summary = (xs) => ({
    sites: xs.length,
    skip: xs.filter((s) => s.skip === "skip").length,
    todo: xs.filter((s) => s.skip === "todo").length,
    withComment: xs.filter((s) => s.comment || s.option).length,
    withLink: xs.filter((s) => s.link).length,
    withNeither: xs.filter((s) => !s.comment && !s.option && !s.link).length,
  });
  const ages = (xs) => ({
    sites: xs.length,
    medianDays: l.quantile(
      xs.map((s) => s.days),
      0.5
    ),
    overAMonth: xs.filter((s) => s.days > 30).length,
    overAYear: xs.filter((s) => s.days > 365).length,
    overTwoYears: xs.filter((s) => s.days > 730).length,
    sayingWhy: xs.filter(saysWhy).length,
    overAYearSayingWhy: xs.filter((s) => s.days > 365 && saysWhy(s)).length,
  });
  const rows = l
    .readJsonl(join(l.OUT_DIR, "history-only.jsonl"))
    .filter((r) => !r.file.startsWith("deno/lib/"));
  const only = rows
    .filter((r) => r.sign === "+")
    .map((a) => {
      const gone = rows
        .filter(
          (r) =>
            r.sign === "-" &&
            r.repo === a.repo &&
            r.file === a.file &&
            r.line === a.line &&
            new Date(r.date) >= new Date(a.date)
        )
        .sort((x, y) => new Date(x.date) - new Date(y.date))[0];
      return {
        repo: a.repo,
        file: a.file,
        line: a.line,
        arrived: a.date.slice(0, 10),
        arrivedIn: a.sha.slice(0, 10),
        arrivedWith: a.subject,
        removed: gone?.date.slice(0, 10) ?? null,
        removedIn: gone?.sha.slice(0, 10) ?? null,
        removedWith: gone?.subject ?? null,
        hours: gone
          ? Math.round(
              ((new Date(gone.date) - new Date(a.date)) / 3_600_000) * 10
            ) / 10
          : null,
        mainlineCommitsInBetween: gone
          ? Number(
              l
                .git(gitDir(a.repo), [
                  "rev-list",
                  "--first-parent",
                  "--count",
                  `${a.sha}..${gone.sha}^1`,
                ])
                .trim()
            )
          : null,
      };
    })
    .sort((x, y) => y.hours - x.hours);
  l.writeJson(join(l.RESULTS_DIR, "skips.json"), {
    generated: l.GENERATED,
    note: "Sites, not tests: one skipped suite is one site however many tests it holds. No age for Next.js and VS Code, whose clones hold no blobs, or for the four codebases with no history clone.",
    unconditional: {
      all: summary(flatSkips),
      byRepo: Object.fromEntries(
        l.EXTERNAL.map((r) => [
          r,
          summary(flatSkips.filter((s) => s.repo === r)),
        ])
      ),
    },
    conditional: {
      all: sites.length - flatSkips.length,
      byRepo: l.countBy(
        sites.filter((s) => s.skip === "conditional"),
        (s) => s.repo
      ),
    },
    age: {
      all: ages(aged),
      byRepo: Object.fromEntries(
        DIFF_REPOS.map((r) => [r, ages(aged.filter((s) => s.repo === r))])
      ),
      oldest: aged
        .toSorted((a, b) => b.days - a.days)
        .slice(0, 15)
        .map(
          ({
            arrived,
            arrivedIn,
            comment,
            option,
            days,
            file,
            line,
            link,
            repo,
            text,
          }) => ({
            repo,
            days,
            arrived,
            arrivedIn,
            text,
            comment: (comment || option).slice(0, 200),
            link,
            at: l.permalink(repo, file, line),
          })
        ),
    },
    only: {
      everCommitted: only.length,
      stillThere: only.filter((o) => o.removed === null).length,
      medianHours: l.quantile(
        only.map((o) => o.hours),
        0.5
      ),
      rows: only,
    },
  });
  const r = l.readJson(join(l.RESULTS_DIR, "skips.json"));
  console.log(
    JSON.stringify(
      {
        u: r.unconditional.all,
        c: r.conditional,
        age: r.age.all,
        by: r.age.byRepo,
        only: { ...r.only, rows: undefined },
      },
      null,
      1
    )
  );
  console.table(
    Object.entries(r.unconditional.byRepo).map(([repo, x]) => ({ repo, ...x }))
  );
  for (const o of r.age.oldest) {
    console.log(
      o.days,
      o.arrived,
      o.repo,
      o.text.slice(0, 90),
      "|",
      o.comment.slice(0, 80),
      o.link
    );
  }
};
main();
