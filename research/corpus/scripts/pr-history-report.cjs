// The history's results: joins history-labels.json to the lists the candidates came from, runs the
// rule and Ultracite's presets on each file as it was before the fix, and dates the faulty line.
// Next.js and VS Code are blobless clones, so their files and blames come from GitHub's API through
// `gh`, read-only, and are kept in out/param-reassign/gh.
// Usage: PR_TMP=<scratch> node research/corpus/scripts/pr-history-report.cjs
// Writes results/param-reassign/history.json
"use strict";

const {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} = require("node:fs");
const { join } = require("node:path");

const l = require("./pr-lib.cjs");
const { NAME, lintAll } = require("./pr-presets.cjs");

const SLUG = { "next.js": "vercel/next.js", vscode: "microsoft/vscode" };
const CACHE = join(l.OUT_DIR, "gh");
const cached = (name, get) => {
  mkdirSync(CACHE, { recursive: true });
  const file = join(CACHE, name);
  if (!existsSync(file)) {
    writeFileSync(file, get());
  }
  return readFileSync(file, "utf8");
};
const gh = (...a) => {
  const r = l.run("gh", ["api", ...a], { timeout: 60_000 });
  if (r.status !== 0) {
    throw new Error(`gh ${a.join(" ")}: ${r.stderr.slice(0, 300)}`);
  }
  return r.stdout;
};
const dirOf = (repo) => join(l.HISTORY_DIR, `${repo}.git`);
const commitOf = (c) => {
  if (SLUG[c.repo]) {
    const x = JSON.parse(
      cached(`${c.repo}-${c.sha}.json`, () =>
        gh(
          "--method",
          "GET",
          `repos/${SLUG[c.repo]}/commits/${c.sha}`,
          "--jq",
          '{sha: .sha, parent: .parents[0].sha, date: .commit.committer.date, subject: (.commit.message | split("\\n")[0])}'
        )
      )
    );
    return x;
  }
  const [sha, parent, date, subject] = l
    .git(dirOf(c.repo), ["show", "-s", "--format=%H%x09%P%x09%cI%x09%s", c.sha])
    .trim()
    .split("\t");
  return { date, parent: parent.split(" ")[0], sha, subject };
};
const beforeOf = (c, commit) =>
  SLUG[c.repo]
    ? cached(
        `${c.repo}-${c.sha}-before${c.file.slice(c.file.lastIndexOf("."))}`,
        () =>
          gh(
            "--method",
            "GET",
            "-H",
            "Accept: application/vnd.github.raw",
            `repos/${SLUG[c.repo]}/contents/${c.file}?ref=${commit.parent}`
          )
      )
    : l.git(dirOf(c.repo), ["show", `${commit.parent}:${c.file}`]);
const bornOf = (c, commit, line) => {
  if (SLUG[c.repo]) {
    const [owner, name] = SLUG[c.repo].split("/");
    const ranges = JSON.parse(
      cached(`${c.repo}-${c.sha}-blame.json`, () =>
        gh(
          "graphql",
          "-f",
          `query={repository(owner:"${owner}",name:"${name}"){object(oid:"${commit.parent}"){... on Commit{blame(path:"${c.file}"){ranges{startingLine endingLine commit{oid committedDate}}}}}}}`
        )
      )
    ).data.repository.object.blame.ranges;
    const r = ranges.find(
      (x) => x.startingLine <= line && line <= x.endingLine
    );
    return { date: r.commit.committedDate, sha: r.commit.oid };
  }
  const out = l.git(dirOf(c.repo), [
    "blame",
    "-w",
    "-M",
    "--porcelain",
    "-L",
    `${line},${line}`,
    commit.parent,
    "--",
    c.file,
  ]);
  return {
    date: new Date(
      Number(/^committer-time (\d+)/mu.exec(out)[1]) * 1000
    ).toISOString(),
    sha: out.slice(0, 40),
  };
};
const linesOf = (text, code) => {
  const lines = text.split("\n");
  const hit = lines.flatMap((x, i) => (x.includes(code) ? [i + 1] : []));
  if (hit.length === 0) {
    throw new Error(`not in the file before the fix: ${code}`);
  }
  return hit;
};

(async () => {
  const labels = l.readJson(join(l.RESULTS_DIR, "history-labels.json"));
  const candidates = l.readJsonl(join(l.OUT_DIR, "history-candidates.jsonl"));
  const named = l.readJsonl(join(l.OUT_DIR, "history-named.jsonl"));
  const scan = l.readJson(join(l.RESULTS_DIR, "history-scan.json"));
  const rows = [];
  for (const c of labels.confirmed) {
    const commit = commitOf(c);
    const text = beforeOf(c, commit);
    const ext = c.file.slice(c.file.lastIndexOf("."));
    const rel = `before${ext}`;
    const reports = await lintAll(
      `history-${c.repo}-${c.sha}`,
      new Map([[rel, text]])
    );
    const lines = c.faulty.flatMap((code) => linesOf(text, code));
    const sees = {};
    for (const linter of ["oxlint", "eslint", "biome"]) {
      const on = (set) =>
        reports.filter((r) => r.linter === linter && r.set === set);
      if (on("presets").some((r) => r.rule === "parse")) {
        throw new Error(`${c.sha} ${linter} could not parse`);
      }
      const hit = (set) =>
        lines.filter((n) =>
          on(set).some((r) => r.line === n && r.rule === NAME[linter])
        ).length;
      sees[linter] = {
        default: hit("default"),
        presets: [
          ...new Set(
            on("presets")
              .filter((r) => lines.includes(r.line))
              .map((r) => r.rule)
          ),
        ].sort(),
        props: hit("props"),
      };
    }
    let extra = null;
    if (c.other) {
      const at = c.other.flatMap((code) => linesOf(text, code));
      extra = reports.some(
        (r) => r.linter === "oxlint" && r.set === "props" && at.includes(r.line)
      );
    }
    let faultyA = null;
    if (c.faultyA) {
      const at = c.faultyA.flatMap((code) => linesOf(text, code));
      faultyA = Object.fromEntries(
        ["oxlint", "eslint", "biome"].map((linter) => [
          linter,
          reports.some(
            (r) =>
              r.linter === linter && r.set === "default" && at.includes(r.line)
          ),
        ])
      );
    }
    const born = lines
      .map((n) => bornOf(c, commit, n))
      .sort((x, y) => (x.date < y.date ? -1 : 1))[0];
    const { faultyA: _f, other: _o, ...rest } = c;
    rows.push({
      ...rest,
      sha: commit.sha,
      subject: commit.subject,
      fixed: commit.date.slice(0, 10),
      born: { date: born.date.slice(0, 10), sha: born.sha },
      daysAtLeast: Math.round(
        (Date.parse(commit.date) - Date.parse(born.date)) / 86_400_000
      ),
      lines,
      pass: c.ids.some((i) => /^[ab]-/u.test(i)) ? "sample" : "named",
      sees,
      ...(extra === null ? {} : { propsSeesAnotherLineOfTheSameChange: extra }),
      ...(faultyA === null ? {} : { reassignmentSeenAtDefault: faultyA }),
    });
    console.log(
      c.repo,
      c.sha.slice(0, 8),
      c.kind,
      JSON.stringify(sees),
      rows.at(-1).daysAtLeast
    );
  }
  const listOf = new Map(candidates.map((c) => [c.id, `${c.kind} ${c.list}`]));
  const lists = {};
  for (const c of candidates) {
    const k = `${c.kind} ${c.list}`;
    lists[k] ??= { confirmed: 0, read: 0 };
    lists[k].read += 1;
  }
  for (const r of rows) {
    for (const id of r.ids) {
      // a-23 and b-08 are one commit drawn for both kinds
      if (listOf.has(id)) {
        lists[listOf.get(id)].confirmed += 1;
      }
    }
  }
  const b = rows.filter((r) => r.kind === "b");
  const a = rows.filter((r) => r.kind === "a" || r.alsoKind === "a");
  const seenBy = (list, set) =>
    Object.fromEntries(
      ["oxlint", "eslint", "biome"].map((x) => [
        x,
        list.filter((r) => r.sees[x][set] > 0).length,
      ])
    );
  const tally = (list) => ({
    bugs: list.length,
    default: seenBy(list, "default"),
    props: seenBy(list, "props"),
    presetsAnyRuleOnTheLine: Object.fromEntries(
      ["oxlint", "eslint", "biome"].map((x) => [
        x,
        list.filter((r) => r.sees[x].presets.length > 0).length,
      ])
    ),
    rulesOnTheLine: Object.fromEntries(
      ["oxlint", "eslint", "biome"].map((x) => [
        x,
        l.countBy(
          list.flatMap((r) => r.sees[x].presets),
          (k) => k
        ),
      ])
    ),
  });
  const days = (list) => {
    const d = list.map((r) => r.daysAtLeast).sort((x, y) => x - y);
    return { max: d.at(-1), median: l.quantile(d, 0.5), min: d[0] };
  };
  // Each list's rate, times how many commits the list held. Rough: a handful of bugs, and a commit can
  // be on more than one list.
  const POOL = {
    "a a1": ["a", "a reassignment gone (a1), six repos"],
    "a messages": ["a", "messages, six repos"],
    "a messages, blobless": ["a", "messages, Next.js and VS Code"],
    "b b1": ["b", "a change gone (b1), six repos"],
    "b b2": ["b", "a copy added (b2), six repos"],
    "b messages": ["b", "messages, six repos"],
    "b messages, blobless": ["b", "messages, Next.js and VS Code"],
  };
  const scaled = { a: { about: 0, of: 0 }, b: { about: 0, of: 0 } };
  for (const [name, [kind, pool]] of Object.entries(POOL)) {
    const size = scan.pools[kind][pool];
    scaled[kind].of += size;
    scaled[kind].about += (lists[name].confirmed / lists[name].read) * size;
  }
  for (const s of Object.values(scaled)) {
    s.about = l.round(s.about, 0);
  }
  l.writeJson(join(l.RESULTS_DIR, "history.json"), {
    generated: l.GENERATED,
    tools: l.toolVersions(),
    pools: scan,
    sample: {
      a: {
        confirmed: rows.filter((r) => r.ids.some((i) => /^a-/u.test(i))).length,
        read: 70,
      },
      b: {
        confirmed: rows.filter((r) => r.ids.some((i) => /^b-/u.test(i))).length,
        read: 70,
      },
      lists,
      scaledToThePools: scaled,
    },
    named: {
      read: l.countBy(named, (n) => n.kind),
      confirmed: l.countBy(
        rows.filter((r) => r.pass === "named"),
        (r) => r.kind
      ),
    },
    argumentBugs: {
      all: tally(b),
      shownToHaveHurt: tally(b.filter((r) => r.shown)),
      sample: tally(b.filter((r) => r.pass === "sample")),
      byForm: l.countBy(b, (r) => r.form),
      byHolder: l.countBy(b, (r) => r.holder),
      changedAParameterDirectlyOrThroughAnAlias: tally(
        b.filter((r) => r.holder === "parameter")
      ),
      days: days(b),
    },
    reassignmentBugs: {
      all: {
        bugs: a.length,
        byHolder: l.countBy(a, (r) => (r.alsoKind ? "parameter" : r.holder)),
      },
      days: days(a),
    },
    confirmed: rows,
    near: labels.near,
    candidates: candidates.map((c) => ({
      date: c.date.slice(0, 10),
      id: c.id,
      list: c.list,
      repo: c.repo,
      sha: c.sha,
      subject: c.subject.slice(0, 120),
      verdict: rows.some((r) => r.ids.includes(c.id))
        ? "confirmed"
        : labels.near.some((n) => n.ids.includes(c.id))
          ? "near"
          : "another cause",
    })),
    namedRead: named.map((c) => ({
      id: c.id,
      repo: c.repo,
      sha: c.sha,
      subject: c.subject.slice(0, 120),
      verdict: rows.some((r) => r.ids.includes(c.id))
        ? "confirmed"
        : labels.near.some((n) => n.ids.includes(c.id))
          ? "near"
          : "another cause",
    })),
  });
})();
