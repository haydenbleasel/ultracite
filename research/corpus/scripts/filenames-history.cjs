// History of file names in the eight corpus repos with history clones (the clones
// length-history.cjs reads, under repos/history/). Only `git log`, `git ls-tree` and `git cat-file` run, with
// GIT_NO_LAZY_FETCH=1, so a missing blob is counted as unreadable and never fetched. Nothing from
// a clone runs.
//
// Scope: each repo's measured source directories in every layout its history had
// (length-history.cjs SCOPES), mainline commits only (--first-parent, merges diffed against their
// first parent), up to and including the pinned commit. Next.js and VS Code are read over the
// three years before the pinned commit (length-history.cjs WINDOW_DAYS), the other six over all
// the history the clone has.
//
//   renames     read from `git log --raw --no-renames` (blob ids, no blob contents). A deletion and
//               an addition in the same commit are paired when (a) their paths are equal ignoring
//               case (a case-only rename), (b) the same directory (ignoring case) holds both and
//               their names are equal ignoring case, `-`, `_` and `.`, with the same extension or
//               two JS/TS extensions (`UserCard.tsx` -> `user-card.tsx`, `foo.js` -> `foo.ts`), or
//               (c) their blob ids are equal (an exact rename or move; the empty blob is never
//               paired this way). A move to another directory that also edits the file matches
//               none of these and counts as a deletion and an addition (Zod 4 moving src/ into
//               packages/zod/src is one). Each rename's old and new names get filenames-lib.cjs's case
//               class, and a convention change is recorded when the two classes are incompatible
//               (a single lowercase word fits kebab, camel and snake case).
//   dances      a path deleted in one commit and added back with different case one to three
//               scope commits later (within 7 days), by way of an intermediate path that the first
//               commit added and a later one, up to the re-adding commit, deleted (`git mv Foo tmp`,
//               then `git mv tmp foo`, or the same over three commits). A squash-merged PR shows as
//               one commit on the mainline, so a dance inside a PR is invisible here and shows as a
//               one-commit case-only rename, or not at all if the PR also added the file. A merge
//               commit's own branch is checked locally.
//   migrations  commits with at least 10 renames whose case class changes towards the same
//               convention (a rename to a single lowercase word counts for the commit's main
//               lowercase target, kebab by default), and commits with at least 10 files whose
//               directory changes only in case.
//   follow-ups  for each case-only rename commit: the next 20 mainline commits that touch the same
//               paths (any case, `:(icase,literal)` pathspecs) or whose message names one of the
//               renamed files, reverts of it, and every mainline commit within 14 days whose
//               message mentions casing, case sensitivity, renaming or Module not found.
//   keywords    scope commits whose message (subject and body) matches KEYWORDS, with the paths
//               they renamed and touched in scope.
//   candidates  every case-only rename commit, migration and dance commit, and the keyword commits
//               that renamed a file in scope or mention case sensitivity, Module not found or a
//               casing fix; over 150, all of the first three groups and a seeded sample (seed
//               20261206) of the rest. Written as a worksheet to out/filenames/history-worksheet.md
//               for the hand labels in results/filenames/history-labels.json (one rater).
//   adoption    every mainline commit that changed a lint config or package.json (a path naming
//               eslint, biome.json, oxlint, vite.config or package.json in the repo root, in a
//               measured directory in any layout, in one of their parents, or in an eslint-config
//               package, outside fixtures, examples, tests and playgrounds), the before and after
//               blobs read with `git cat-file --batch`, and each term's lines compared (what
//               `git log -S` finds, without stopping at the first missing blob). Next.js's and VS
//               Code's clones have no blobs except those fetched earlier, so they are read as far
//               as their blobs go, over their whole mainline rather than the window.
//
// Usage: node research/corpus/scripts/filenames-history.cjs [--repos zod,hono] [--labels-only]
// Writes out/filenames/history/<repo>.json (the rows), out/filenames/history-worksheet.md and
// results/filenames/history.json. --labels-only rebuilds history.json from the saved rows and
// results/filenames/history-labels.json without reading git.
"use strict";

const { spawnSync } = require("node:child_process");
const { existsSync, mkdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const L = require("./filenames-lib.cjs");
const lh = require("./length-history.cjs");

const REPOS = [
  "zod",
  "hono",
  "trpc",
  "vite",
  "astro",
  "excalidraw",
  "next.js",
  "vscode",
];
const WINDOW_ONLY = new Set(["next.js", "vscode"]);
const ROWS_DIR = join(L.OUT_DIR, "history");
const WORKSHEET = join(L.OUT_DIR, "history-worksheet.md");
const HISTORY_FILE = join(L.RESULTS_DIR, "history.json");
const LABELS_FILE = join(L.RESULTS_DIR, "history-labels.json");
const MIGRATION_MIN = 10;
const DANCE_MAX_GAP_COMMITS = 3;
const DANCE_MAX_DAYS = 7;
const FOLLOW_UP_COMMITS = 20;
const FOLLOW_UP_DAYS = 14;
const CANDIDATE_TARGET = 150;
const SEED = 20_261_206;
const EMPTY_BLOB = "e69de29bb2d1d6434b8b29ae775ad8c2e48c5391";
const NULL_OID = "0".repeat(40);

const KEYWORDS =
  /casing|case-sensitiv|case sensitiv|case-insensitiv|case insensitiv|lowercase|lower-case|kebab|PascalCase|camelCase|snake_case|filename|file name|rename|Module not found|Cannot find module|forceConsistentCasing/gi;
// The keywords that make a commit a candidate without a rename: case sensitivity, Module not
// found, and a casing fix.
const STRONG =
  /casing|case[- ]?sensitiv|case[- ]?insensitiv|module not found|cannot find module|forceConsistentCasing|\b(?:fix|correct)\w*\s+(?:the\s+)?(?:file\s*name\s+|filename\s+|import\s+)?case\b/i;
const FOLLOW_RE =
  /casing|case[- ]?sensitiv|case[- ]?insensitiv|\brenam(?:e|es|ed|ing)\b|module not found|cannot find module/gi;

const env = { ...process.env, GIT_NO_LAZY_FETCH: "1" };
const gitDir = (name) => join(L.HISTORY_DIR, `${name}.git`);
// git that may fail (a missing blob); returns the spawnSync result
const gitTry = (name, argv, opts = {}) =>
  spawnSync(
    "git",
    ["-C", gitDir(name), "-c", "core.quotePath=false", ...argv],
    { encoding: "utf8", env, maxBuffer: 1 << 30, ...opts }
  );
const git = (name, argv) => {
  const r = gitTry(name, argv);
  if (r.status !== 0) {
    throw new Error(
      `git ${argv.slice(0, 3).join(" ")} failed in ${name}: ${(r.stderr ?? "").trim().split("\n").pop()}`
    );
  }
  return r.stdout;
};
const commitLink = (name, sha) =>
  `https://github.com/${L.githubOf(name)}/commit/${sha}`;
const day = (t) => new Date(t * 1000).toISOString().slice(0, 10);
const prOf = (subject) => /\(#(\d+)\)\s*$/.exec(subject)?.[1] ?? null;

// ── names ──────────────────────────────────────────────────────────────
const lower = (s) => s.toLowerCase();
const dirOf = (p) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
const baseOf = (p) => p.slice(p.lastIndexOf("/") + 1);
const extOf = (base) => {
  const i = base.lastIndexOf(".");
  return i > 0 ? base.slice(i) : "";
};
const stemOf = (base) => {
  const e = extOf(base);
  return e ? base.slice(0, -e.length) : base;
};
const normKey = (base) => lower(stemOf(base)).replace(/[-_.\s]/g, "");
const JS_EXT = /^\.[cm]?[jt]sx?$/i;
const sameExtFamily = (a, b) =>
  lower(extOf(a)) === lower(extOf(b)) ||
  (JS_EXT.test(extOf(a)) && JS_EXT.test(extOf(b)));

// The naming convention a name is in, from filenames-lib.cjs's case class. A single lowercase
// word is "lower" (it fits kebab, camel and snake case); a single capitalised word is "pascal".
const CONV = {
  camel: "camel",
  empty: null,
  kebab: "kebab",
  mixed: "mixed",
  numeric: null,
  pascal: "pascal",
  screaming: "screaming",
  "single-cap": "pascal",
  "single-lower": "lower",
  snake: "snake",
};
const convOf = (a) => {
  if (a.class === "route-grammar") {
    return a.wordClass === "kebab-words"
      ? "kebab"
      : (CONV[a.wordClass] ?? null);
  }
  return CONV[a.class] ?? null;
};
const compatible = (x, y) =>
  x === y ||
  (x === "lower" && ["kebab", "camel", "snake"].includes(y)) ||
  (y === "lower" && ["kebab", "camel", "snake"].includes(x));
const passesKebab = (c) => c === null || c === "kebab" || c === "lower";

const describeRename = (d, a, matchedBy) => {
  const oldP = d.path;
  const newP = a.path;
  const oldBase = baseOf(oldP);
  const newBase = baseOf(newP);
  const dirSame = dirOf(oldP) === dirOf(newP);
  const dirCi = lower(dirOf(oldP)) === lower(dirOf(newP));
  let kind;
  let segment = null;
  let nameChange;
  if (oldBase === newBase) {
    nameChange = "none";
  } else if (lower(oldBase) === lower(newBase)) {
    nameChange = "case";
  } else if (normKey(oldBase) === normKey(newBase)) {
    nameChange =
      lower(stemOf(oldBase)) === lower(stemOf(newBase))
        ? "extension"
        : "separators";
  } else {
    nameChange = "other";
  }
  if (lower(oldP) === lower(newP)) {
    kind = "case-only";
    segment =
      !dirSame && oldBase !== newBase ? "both" : dirSame ? "base" : "dir";
  } else if (!dirCi) {
    kind = "move";
  } else if (nameChange === "separators" || nameChange === "extension") {
    kind = nameChange;
  } else {
    kind = "rename";
  }
  const out = {
    checked: L.CHECKED_EXT.test(oldP) || L.CHECKED_EXT.test(newP),
    dirCaseChanged: !dirSame && dirCi,
    kind,
    matchedBy,
    nameChange,
    new: newP,
    old: oldP,
    sameBlob: d.oldBlob === a.newBlob,
    ...(segment ? { segment } : {}),
  };
  if (oldBase !== newBase) {
    const oa = L.analyseName(oldP);
    const na = L.analyseName(newP);
    const from = convOf(oa);
    const to = convOf(na);
    out.oldClass = oa.class;
    out.newClass = na.class;
    out.convention = {
      change: from && to && !compatible(from, to) ? `${from}->${to}` : null,
      from,
      kebab:
        passesKebab(to) && !passesKebab(from)
          ? "to-kebab"
          : passesKebab(from) && !passesKebab(to)
            ? "from-kebab"
            : null,
      to,
    };
  }
  return out;
};

// Pairs a commit's deletions and additions (see the header).
const pairRenames = (entries) => {
  const dels = entries.filter((e) => e.status === "D");
  const adds = entries.filter((e) => e.status === "A");
  const usedD = new Set();
  const usedA = new Set();
  const renames = [];
  const take = (d, a, by) => {
    usedD.add(d);
    usedA.add(a);
    renames.push(describeRename(d, a, by));
  };
  const addsByLower = new Map();
  for (const a of adds) {
    const k = lower(a.path);
    addsByLower.set(k, [...(addsByLower.get(k) ?? []), a]);
  }
  for (const d of dels) {
    const a = (addsByLower.get(lower(d.path)) ?? []).find(
      (x) => !usedA.has(x) && x.path !== d.path
    );
    if (a) {
      take(d, a, "path ignoring case");
    }
  }
  for (const d of dels) {
    if (usedD.has(d)) {
      continue;
    }
    const key = normKey(baseOf(d.path));
    const a = adds.find(
      (x) =>
        !usedA.has(x) &&
        lower(dirOf(x.path)) === lower(dirOf(d.path)) &&
        baseOf(x.path) !== baseOf(d.path) &&
        key !== "" &&
        normKey(baseOf(x.path)) === key &&
        sameExtFamily(baseOf(x.path), baseOf(d.path))
    );
    if (a) {
      take(d, a, "name ignoring case, separators and extension");
    }
  }
  const addsByBlob = new Map();
  for (const a of adds) {
    addsByBlob.set(a.newBlob, [...(addsByBlob.get(a.newBlob) ?? []), a]);
  }
  for (const d of dels) {
    if (usedD.has(d) || d.oldBlob === EMPTY_BLOB) {
      continue;
    }
    const cands = (addsByBlob.get(d.oldBlob) ?? []).filter(
      (x) => !usedA.has(x)
    );
    if (cands.length === 0) {
      continue;
    }
    const base = baseOf(d.path);
    const a =
      cands.find((x) => baseOf(x.path) === base) ??
      cands.find((x) => lower(baseOf(x.path)) === lower(base)) ??
      cands.find((x) => normKey(baseOf(x.path)) === normKey(base)) ??
      cands.find((x) => dirOf(x.path) === dirOf(d.path)) ??
      cands[0];
    take(d, a, "same blob");
  }
  return renames;
};

// ── reading the log ────────────────────────────────────────────────────
const RAW_FORMAT = "--format=@@@%H%x1f%ct%x1f%P%x1f%an%x1f%s";
const parseRaw = (out) => {
  const commits = [];
  let cur = null;
  const tokens = out.split("\0");
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i].replace(/^\n+/, "");
    if (t.startsWith("@@@")) {
      const [sha, ct, parents, author, subject] = t.slice(3).split("\x1f");
      cur = {
        author,
        entries: [],
        parents: parents.split(" ").filter(Boolean).length,
        sha,
        subject: (subject ?? "").replace(/\n+$/, ""),
        time: Number(ct),
      };
      commits.push(cur);
      continue;
    }
    if (t.startsWith(":") && cur) {
      const [oldMode, newMode, oldBlob, newBlob, status] = t
        .slice(1)
        .split(" ");
      const path = tokens[++i];
      cur.entries.push({
        newBlob,
        newMode,
        oldBlob,
        oldMode,
        path,
        status: status[0],
      });
    }
  }
  return commits;
};
const scopeLog = (name, sha, since) =>
  parseRaw(
    git(name, [
      "log",
      sha,
      "--first-parent",
      "--diff-merges=first-parent",
      "--raw",
      "--no-renames",
      "--no-abbrev",
      "-z",
      RAW_FORMAT,
      ...(since ? [`--since=${since}`] : []),
      "--",
      ...lh.SCOPES[name],
    ])
  ).reverse();
// Every mainline commit's full message (whole mainline, not only the scope), oldest first.
const mainlineLog = (name, sha, since) => {
  const out = git(name, [
    "log",
    sha,
    "--first-parent",
    "--format=%H%x1f%ct%x1f%P%x1f%B%x1e",
    ...(since ? [`--since=${since}`] : []),
  ]);
  const list = [];
  for (const block of out.split("\x1e")) {
    const b = block.replace(/^\n+/, "");
    if (!b) {
      continue;
    }
    const [sha2, ct, parents, ...rest] = b.split("\x1f");
    const body = rest.join("\x1f").trim();
    list.push({
      body,
      parents: parents.split(" ").filter(Boolean).length,
      sha: sha2,
      subject: body.split("\n")[0],
      time: Number(ct),
    });
  }
  return list.reverse();
};

// ── dances ─────────────────────────────────────────────────────────────
// Commit i deletes X and adds an intermediate path T; a later scope commit (up to
// DANCE_MAX_GAP_COMMITS later, within DANCE_MAX_DAYS) deletes T, and the same or a later one in that
// range adds Y, equal to X ignoring case but not equal to it. T must be tied to the file: the same
// blob as X or Y, or a name containing X's.
const findDances = (commits) => {
  const out = [];
  for (let i = 0; i < commits.length; i++) {
    const ci = commits[i];
    const delsI = ci.entries.filter((e) => e.status === "D");
    if (delsI.length === 0) {
      continue;
    }
    const addsI = new Map(
      ci.entries.filter((e) => e.status === "A").map((e) => [e.path, e])
    );
    if (addsI.size === 0) {
      continue;
    }
    const deletedVia = new Map();
    const steps = new Set();
    for (
      let j = i + 1;
      j < commits.length && j <= i + DANCE_MAX_GAP_COMMITS;
      j++
    ) {
      const cj = commits[j];
      if (cj.time - ci.time > DANCE_MAX_DAYS * 86_400) {
        break;
      }
      for (const e of cj.entries) {
        if (e.status === "D" && addsI.has(e.path) && !deletedVia.has(e.path)) {
          deletedVia.set(e.path, { commit: cj, entry: e });
          steps.add(cj.sha);
        }
      }
      if (deletedVia.size === 0) {
        continue;
      }
      const addsJ = cj.entries.filter((e) => e.status === "A");
      const files = [];
      for (const x of delsI) {
        const y = addsJ.find(
          (a) => lower(a.path) === lower(x.path) && a.path !== x.path
        );
        if (!y) {
          continue;
        }
        const vias = [...deletedVia.keys()];
        const via =
          vias.find((p) => addsI.get(p).newBlob === x.oldBlob) ??
          vias.find((p) => deletedVia.get(p).entry.oldBlob === y.newBlob) ??
          vias.find((p) =>
            normKey(baseOf(p)).includes(normKey(baseOf(x.path)))
          );
        if (via) {
          files.push({
            from: x.path,
            sameBlob: x.oldBlob === y.newBlob,
            to: y.path,
            via,
            viaDeletedIn: deletedVia.get(via).commit.sha,
          });
        }
      }
      if (files.length > 0) {
        const between = commits.slice(i + 1, j);
        out.push({
          date: day(ci.time),
          files,
          first: { sha: ci.sha, subject: ci.subject },
          gapCommits: j - i - 1,
          gapDays: Math.round(((cj.time - ci.time) / 86_400) * 10) / 10,
          middle: between
            .filter((c) => steps.has(c.sha))
            .map((c) => ({ sha: c.sha, subject: c.subject })),
          second: { sha: cj.sha, subject: cj.subject },
        });
        break;
      }
    }
  }
  return out;
};

// ── migrations ─────────────────────────────────────────────────────────
const findMigrations = (commits) => {
  const out = [];
  for (const c of commits) {
    const changed = c.renames.filter((r) => r.convention?.change);
    if (changed.length >= MIGRATION_MIN) {
      const lowerTargets = L.countBy(
        changed.filter((r) =>
          ["kebab", "camel", "snake"].includes(r.convention.to)
        ),
        (r) => r.convention.to
      );
      const mainLower = Object.keys(lowerTargets)[0] ?? "kebab";
      const byTarget = L.countBy(changed, (r) =>
        r.convention.to === "lower" ? mainLower : r.convention.to
      );
      for (const [target, n] of Object.entries(byTarget)) {
        if (n < MIGRATION_MIN) {
          continue;
        }
        const these = changed.filter(
          (r) =>
            (r.convention.to === "lower" ? mainLower : r.convention.to) ===
            target
        );
        out.push({
          byChange: L.countBy(these, (r) => r.convention.change),
          checked: these.filter((r) => r.checked).length,
          count: n,
          date: day(c.time),
          examples: these.slice(0, 6).map((r) => `${r.old} -> ${r.new}`),
          kind: "file names",
          renamesInCommit: c.renames.length,
          sha: c.sha,
          subject: c.subject,
          target,
        });
      }
    }
    const dirCase = c.renames.filter((r) => r.dirCaseChanged);
    if (dirCase.length >= MIGRATION_MIN) {
      const dirs = L.countBy(
        dirCase,
        (r) => `${dirOf(r.old)} -> ${dirOf(r.new)}`
      );
      out.push({
        count: dirCase.length,
        date: day(c.time),
        directories: Object.keys(dirs).slice(0, 10),
        directoryPairs: Object.keys(dirs).length,
        kind: "directory case",
        renamesInCommit: c.renames.length,
        sha: c.sha,
        subject: c.subject,
      });
    }
  }
  return out;
};

// ── follow-ups ─────────────────────────────────────────────────────────
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const followUps = (name, c, mainline, pinned) => {
  const paths = [
    ...new Set(c.caseOnly.flatMap((r) => [r.new, r.old]).map(lower)),
  ].slice(0, 40);
  // commits that touch the same paths in any case
  const touching = parseRaw(
    git(name, [
      "log",
      `${c.sha}..${pinned}`,
      "--first-parent",
      "--diff-merges=first-parent",
      "--raw",
      "--no-renames",
      "--no-abbrev",
      "-z",
      RAW_FORMAT,
      "--",
      ...paths.map((p) => `:(icase,literal)${p}`),
    ])
  )
    .reverse()
    .slice(0, FOLLOW_UP_COMMITS)
    .map((x) => ({
      date: day(x.time),
      entries: x.entries
        .filter((e) => paths.includes(lower(e.path)))
        .map((e) => `${e.status} ${e.path}`)
        .slice(0, 8),
      sha: x.sha,
      subject: x.subject,
    }));
  const names = [
    ...new Set(
      c.caseOnly
        .flatMap((r) => [baseOf(r.new), baseOf(r.old)])
        .filter((b) => b.length >= 6)
    ),
  ];
  const nameRe = names.length
    ? new RegExp(
        `(?:^|[^\\w.-])(?:${names.map(escapeRe).join("|")})(?![\\w-])`,
        "i"
      )
    : null;
  const startIdx = mainline.findIndex((m) => m.sha === c.sha);
  const later =
    startIdx === -1
      ? mainline.filter((m) => m.time > c.time)
      : mainline.slice(startIdx + 1);
  const mentioning = nameRe
    ? later
        .filter((m) => nameRe.test(m.body))
        .slice(0, FOLLOW_UP_COMMITS)
        .map((m) => ({
          date: day(m.time),
          matched: nameRe.exec(m.body)[0].trim(),
          sha: m.sha,
          subject: m.subject,
        }))
    : [];
  const short = c.sha.slice(0, 7);
  const reverts = later
    .filter(
      (m) =>
        /^revert/i.test(m.subject) &&
        (m.body.includes(short) || m.body.includes(c.subject))
    )
    .map((m) => ({ date: day(m.time), sha: m.sha, subject: m.subject }));
  const within = later
    .filter((m) => m.time - c.time <= FOLLOW_UP_DAYS * 86_400)
    .map((m) => ({
      m,
      matched: [
        ...new Set([...m.body.matchAll(FOLLOW_RE)].map((x) => lower(x[0]))),
      ],
    }))
    .filter((x) => x.matched.length > 0)
    .slice(0, 30)
    .map(({ m, matched }) => ({
      date: day(m.time),
      matched,
      sha: m.sha,
      subject: m.subject,
    }));
  return {
    mentioning,
    reverts,
    touching,
    within14Days: within,
  };
};

// For a merge commit on the mainline: the branch's own commits that delete or add the renamed
// paths (any case), to see whether the rename was made in one step or two.
const branchSteps = (name, c) => {
  if (c.parents < 2) {
    return null;
  }
  const paths = [
    ...new Set(c.caseOnly.flatMap((r) => [r.new, r.old]).map(lower)),
  ].slice(0, 40);
  const r = gitTry(name, [
    "log",
    `${c.sha}^1..${c.sha}^2`,
    "--raw",
    "--no-renames",
    "--no-abbrev",
    "-z",
    RAW_FORMAT,
    "--",
    ...paths.map((p) => `:(icase,literal)${p}`),
  ]);
  if (r.status !== 0) {
    return { error: (r.stderr ?? "").trim().split("\n").pop() };
  }
  return parseRaw(r.stdout)
    .reverse()
    .map((x) => ({
      date: day(x.time),
      entries: x.entries
        .filter((e) => e.status === "A" || e.status === "D")
        .map((e) => `${e.status} ${e.path}`)
        .slice(0, 10),
      sha: x.sha,
      subject: x.subject,
    }));
};

// ── adoption ───────────────────────────────────────────────────────────
const TERMS = {
  "check-file/*": /["'`]check-file\/[\w-]+/,
  "eslint-plugin-check-file": /eslint-plugin-check-file/,
  "eslint-plugin-filenames": /eslint-plugin-filenames/,
  "eslint-plugin-github": /eslint-plugin-github/,
  "eslint-plugin-unicorn": /eslint-plugin-unicorn/,
  "filenames/*": /["'`]filenames\/[\w-]+/,
  "github preset":
    /plugin:github\/(?:recommended|browser|typescript|react|internal)|github\.getFlatConfigs|\bgithub\.configs\b/,
  "github/filenames-match-regex": /filenames-match-regex/,
  // any other rule whose name says filename (a repo's own rule, say), with at most a plugin prefix
  "other file-name rule":
    /["'`](?:@[\w-]+\/)?(?:[\w-]+\/)?(?![\w-]*filename-case)(?![\w-]*filenames-match-regex)[\w-]*(?<!_)filenam(?:e|es|ing)(?!Convention)[\w-]*["'`]/,
  // the `style` key of Oxlint's categories (not a rule name ending in -style)
  "oxlint style category":
    /(?:^|[\s{,])["']?style["']?\s*:\s*["'](?:error|warn|deny)/,
  "unicorn preset":
    /plugin:unicorn\/(?:recommended|all)|unicorn\w*\.configs(?:\.(?:recommended|all)\b|\[\s*["'](?:flat\/)?(?:recommended|all)["']\s*\])|["']unicorn\/(?:recommended|all)["']/i,
  "unicorn/filename-case": /filename-case/,
  useFilenamingConvention: /useFilenamingConvention/,
};
// The terms that configure a rule (in a config file); the rest are dependencies or plugins.
const RULE_TERMS = new Set([
  "check-file/*",
  "other file-name rule",
  "filenames/*",
  "github preset",
  "github/filenames-match-regex",
  "oxlint style category",
  "unicorn preset",
  "unicorn/filename-case",
  "useFilenamingConvention",
]);
const CONFIG_FILE =
  /(?:^|\/)(?:\.eslintrc(?:\.(?:js|cjs|mjs|json|ya?ml))?|[^/]*eslint[^/]*\.(?:js|cjs|mjs|ts|mts|cts|json|jsonc)|biome\.jsonc?|\.oxlintrc\.jsonc?|oxlint\.config\.(?:ts|mts|js|mjs|json)|vite\.config\.(?:ts|mts|js|mjs)|package\.json)$/;
const SKIP_RE =
  /(?:^|\/)(?:node_modules|test|tests|__tests__|__testfixtures__|fixtures?|examples?|e2e|playground|bench(?:mark)?s?|templates?|test-fixtures|runtime-tests|perf-measures|compiled|vendor(?:ed)?|dist)(?:\/|$)/;
// A config in the repo root, in a measured directory (any layout) or in one of their parents.
const aboveScope = (name, path) => {
  const dir = dirOf(path);
  return lh.SCOPES[name].some(
    (inc) =>
      dir === "" ||
      inc === dir ||
      inc.startsWith(`${dir}/`) ||
      dir.startsWith(`${inc}/`)
  );
};
const CONFIG_PATHSPECS = [
  "*eslint*",
  "*biome.json*",
  "*oxlint*",
  "*vite.config.*",
  "*package.json",
];

// Reads blobs with one `git cat-file --batch`; a missing one comes back as null.
const readBlobs = (name, oids) => {
  const list = [...new Set(oids)].filter((o) => o && o !== NULL_OID);
  const out = new Map();
  const CHUNK = 2000;
  for (let i = 0; i < list.length; i += CHUNK) {
    const chunk = list.slice(i, i + CHUNK);
    const r = spawnSync("git", ["-C", gitDir(name), "cat-file", "--batch"], {
      env,
      input: `${chunk.join("\n")}\n`,
      maxBuffer: 1 << 30,
    });
    const buf = r.stdout;
    let pos = 0;
    while (pos < buf.length) {
      const nl = buf.indexOf(10, pos);
      if (nl === -1) {
        break;
      }
      const header = buf.slice(pos, nl).toString("utf8");
      const [oid, type, size] = header.split(" ");
      if (type === "missing" || type === undefined) {
        out.set(oid, null);
        pos = nl + 1;
        continue;
      }
      const n = Number(size);
      out.set(oid, buf.slice(nl + 1, nl + 1 + n).toString("utf8"));
      pos = nl + 1 + n + 1;
    }
  }
  return out;
};
const termLines = (text, re) =>
  text
    .split("\n")
    .map((l, i) => ({ line: i + 1, text: l.trim() }))
    .filter((l) => re.test(l.text));

const adoption = (name, sha) => {
  const commits = parseRaw(
    git(name, [
      "log",
      sha,
      "--first-parent",
      "--diff-merges=first-parent",
      "--raw",
      "--no-renames",
      "--no-abbrev",
      "-z",
      RAW_FORMAT,
      "--",
      ...CONFIG_PATHSPECS,
    ])
  )
    .map((c) => ({
      ...c,
      entries: c.entries.filter(
        (e) =>
          CONFIG_FILE.test(e.path) &&
          !SKIP_RE.test(e.path) &&
          (aboveScope(name, e.path) ||
            (/eslint-config/.test(e.path) && !/package\.json$/.test(e.path)))
      ),
    }))
    .filter((c) => c.entries.length > 0)
    .reverse();
  const blobs = readBlobs(
    name,
    commits.flatMap((c) => c.entries.flatMap((e) => [e.oldBlob, e.newBlob]))
  );
  let readable = 0;
  let missing = 0;
  for (const v of blobs.values()) {
    if (v === null) {
      missing++;
    } else {
      readable++;
    }
  }
  const events = [];
  const unreadable = [];
  for (const c of commits) {
    for (const e of c.entries) {
      const before = e.oldBlob === NULL_OID ? "" : blobs.get(e.oldBlob);
      const after = e.newBlob === NULL_OID ? "" : blobs.get(e.newBlob);
      if (before === null || after === null) {
        unreadable.push({ path: e.path, sha: c.sha });
        continue;
      }
      const isPkg = /package\.json$/.test(e.path);
      const isOx = /oxlint|vite\.config/.test(e.path);
      for (const [term, re] of Object.entries(TERMS)) {
        if (term === "oxlint style category" && !isOx) {
          continue;
        }
        const b = termLines(before, re);
        const a = termLines(after, re);
        if (b.length === a.length && b.every((x, k) => x.text === a[k].text)) {
          continue;
        }
        const bSet = new Set(b.map((x) => x.text));
        const aSet = new Set(a.map((x) => x.text));
        const added = a.filter((x) => !bSet.has(x.text));
        const removed = b.filter((x) => !aSet.has(x.text));
        if (added.length === 0 && removed.length === 0) {
          continue;
        }
        const kind = isPkg && !RULE_TERMS.has(term) ? "dependency" : "config";
        // a dependency's version bump is not an adoption
        if (kind === "dependency" && a.length === b.length) {
          continue;
        }
        events.push({
          added: added.slice(0, 6).map((x) => ({
            line: x.line,
            permalink: `https://github.com/${L.githubOf(name)}/blob/${c.sha}/${e.path}#L${x.line}`,
            text: x.text.slice(0, 240),
          })),
          date: day(c.time),
          file: e.path,
          kind,
          occurrences: { after: a.length, before: b.length },
          removed: removed.slice(0, 6).map((x) => ({
            line: x.line,
            text: x.text.slice(0, 240),
          })),
          sha: c.sha,
          subject: c.subject,
          term,
        });
      }
    }
  }
  // the first commit that added each term to a config (or dependency list), and whether it is
  // still there at the pinned commit
  const first = {};
  for (const ev of events) {
    if (ev.occurrences.before === 0 && ev.occurrences.after > 0) {
      first[ev.term] ??= {
        date: ev.date,
        file: ev.file,
        line: ev.added[0] ?? null,
        link: commitLink(name, ev.sha),
        sha: ev.sha,
        subject: ev.subject,
      };
    }
  }
  // the commit that first added each term outside the mainline view (a merged branch's own
  // commit): `git log -S` over the whole history of that file, oldest first; it needs blobs, so a
  // missing one is recorded as unreadable
  for (const [term, f] of Object.entries(first)) {
    const needle = f.line ? (TERMS[term].exec(f.line.text)?.[0] ?? null) : null;
    if (!needle) {
      continue;
    }
    const r = gitTry(name, [
      "log",
      f.sha,
      "--reverse",
      "--format=%H%x1f%cs%x1f%s",
      "-S",
      needle,
      "--",
      f.file,
    ]);
    if (r.status !== 0) {
      f.original = {
        unreadable: (r.stderr ?? "").trim().split("\n").pop().slice(0, 200),
      };
      continue;
    }
    const [osha, odate, osubject] = (r.stdout.split("\n")[0] ?? "").split(
      "\x1f"
    );
    if (osha && osha !== f.sha) {
      f.original = {
        date: odate,
        link: commitLink(name, osha),
        sha: osha,
        subject: osubject,
      };
    }
  }
  return {
    blobs: { missing, readable },
    commitsChangingConfigs: commits.length,
    earliestCommitRead: commits[0] ? day(commits[0].time) : null,
    events,
    firstAdded: first,
    unreadable: {
      commits: new Set(unreadable.map((u) => u.sha)).size,
      examples: unreadable.slice(-5),
      files: unreadable.length,
      newestUnreadable: unreadable.length
        ? day(commits.find((c) => c.sha === unreadable.at(-1).sha)?.time ?? 0)
        : null,
    },
  };
};

// ── seeded sample ──────────────────────────────────────────────────────
const mulberry32 = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d_2b_79_f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};
const shuffle = (xs, seed) => {
  const rand = mulberry32(seed);
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ── one repo ───────────────────────────────────────────────────────────
const readRepo = (name) => {
  const started = Date.now();
  const sha = L.PINNED[name];
  const pinnedTime = Number(
    git(name, ["log", "-1", "--format=%ct", sha]).trim()
  );
  const since = WINDOW_ONLY.has(name)
    ? pinnedTime - lh.WINDOW_DAYS * 86_400
    : null;
  const commits = scopeLog(name, sha, since);
  const mainline = mainlineLog(name, sha, since);
  const bodies = new Map(mainline.map((m) => [m.sha, m]));
  for (const c of commits) {
    c.renames = pairRenames(c.entries);
    c.caseOnly = c.renames.filter((r) => r.kind === "case-only");
    c.body = bodies.get(c.sha)?.body ?? c.subject;
  }
  const renames = commits.flatMap((c) =>
    c.renames.map((r) => ({ ...r, date: day(c.time), sha: c.sha }))
  );
  const dances = findDances(commits);
  const migrations = findMigrations(commits);
  // case-only renames, by commit, with their follow-ups
  const caseOnly = commits
    .filter((c) => c.caseOnly.length > 0)
    .map((c) => ({
      branch: branchSteps(name, c),
      date: day(c.time),
      files: c.caseOnly.map((r) => ({
        checked: r.checked,
        convention: r.convention ?? null,
        new: r.new,
        newClass: r.newClass ?? null,
        old: r.old,
        oldClass: r.oldClass ?? null,
        sameBlob: r.sameBlob,
        segment: r.segment,
      })),
      followUps: followUps(name, c, mainline, sha),
      link: commitLink(name, c.sha),
      merge: c.parents > 1,
      pr: prOf(c.subject),
      renamesInCommit: c.renames.length,
      sha: c.sha,
      subject: c.subject,
    }));
  // keyword commits
  const keywordCommits = [];
  for (const c of commits) {
    const matched = [
      ...new Set([...c.body.matchAll(KEYWORDS)].map((m) => lower(m[0]))),
    ];
    if (matched.length === 0) {
      continue;
    }
    keywordCommits.push({
      date: day(c.time),
      matched,
      renamed: c.renames.map((r) => ({
        kind: r.kind,
        new: r.new,
        old: r.old,
        ...(r.convention?.change ? { change: r.convention.change } : {}),
      })),
      sha: c.sha,
      strong: STRONG.test(c.body),
      subject: c.subject,
      touched: c.entries.length,
    });
  }
  // candidates
  const groups = new Map();
  const add = (sha2, source) => {
    const s = groups.get(sha2) ?? new Set();
    s.add(source);
    groups.set(sha2, s);
  };
  for (const c of caseOnly) {
    add(c.sha, "case-only rename");
  }
  for (const m of migrations) {
    add(m.sha, `migration (${m.kind}${m.target ? `, to ${m.target}` : ""})`);
  }
  for (const d of dances) {
    add(d.first.sha, "dance (first step)");
    for (const m of d.middle) {
      add(m.sha, "dance (middle step)");
    }
    add(d.second.sha, "dance (last step)");
  }
  const rest = [];
  for (const k of keywordCommits) {
    if (groups.has(k.sha)) {
      add(k.sha, "keyword");
      continue;
    }
    if (k.renamed.length > 0 || k.strong) {
      rest.push({
        sha: k.sha,
        source:
          k.renamed.length > 0
            ? "keyword + rename"
            : "keyword (case sensitivity)",
      });
    }
  }
  const countsByKind = L.countBy(renames, (r) => r.kind);
  const result = {
    adoption: adoption(name, sha),
    caseOnly,
    commits: commits
      .map((c) => ({
        body: c.body,
        date: day(c.time),
        entries: c.entries.map((e) => `${e.status} ${e.path}`),
        parents: c.parents,
        renames: c.renames,
        sha: c.sha,
        subject: c.subject,
      }))
      .filter((c) => groups.has(c.sha) || rest.some((r) => r.sha === c.sha)),
    counts: {
      caseOnlyCommits: caseOnly.length,
      caseOnlyRenames: renames.filter((r) => r.kind === "case-only").length,
      caseOnlyRenamesChecked: renames.filter(
        (r) => r.kind === "case-only" && r.checked
      ).length,
      commitsRead: commits.length,
      conventionChanges: L.countBy(
        renames.filter((r) => r.convention?.change),
        (r) => r.convention.change
      ),
      dances: dances.length,
      filesAdded: commits.reduce(
        (s, c) => s + c.entries.filter((e) => e.status === "A").length,
        0
      ),
      filesDeleted: commits.reduce(
        (s, c) => s + c.entries.filter((e) => e.status === "D").length,
        0
      ),
      kebab: L.countBy(
        renames.filter((r) => r.convention?.kebab),
        (r) => r.convention.kebab
      ),
      keywordCommits: keywordCommits.length,
      keywordCommitsWithRenames: keywordCommits.filter((k) => k.renamed.length)
        .length,
      keywordCommitsStrong: keywordCommits.filter((k) => k.strong).length,
      mainlineCommits: mainline.length,
      migrations: migrations.length,
      renames: renames.length,
      renamesByKind: countsByKind,
      renamesChecked: renames.filter((r) => r.checked).length,
    },
    dances,
    groups: Object.fromEntries([...groups].map(([k, v]) => [k, [...v]])),
    keywordCommits,
    migrations,
    rest,
    shas: {
      firstCommitRead: commits[0] ? day(commits[0].time) : null,
      partialCloneFilter:
        gitTry(name, [
          "config",
          "--get",
          "remote.origin.partialclonefilter",
        ]).stdout.trim() || null,
      pinned: sha,
      pinnedDate: day(pinnedTime),
      scope: lh.SCOPES[name],
      since: since ? day(since) : null,
      window: since
        ? `the ${lh.WINDOW_DAYS} days before the pinned commit`
        : "all the history the clone has",
    },
  };
  // the renames themselves, compact, for later tables
  result.renames = renames.map((r) => ({
    change: r.convention?.change ?? null,
    checked: r.checked,
    date: r.date,
    kebab: r.convention?.kebab ?? null,
    kind: r.kind,
    matchedBy: r.matchedBy,
    nameChange: r.nameChange,
    new: r.new,
    newClass: r.newClass ?? null,
    old: r.old,
    oldClass: r.oldClass ?? null,
    sha: r.sha,
  }));
  console.log(
    `${name}: ${commits.length} scope commits, ${renames.length} renames (${JSON.stringify(countsByKind)}), ${caseOnly.length} case-only commits, ${dances.length} dances, ${migrations.length} migrations, ${keywordCommits.length} keyword commits, ${groups.size} + ${rest.length} candidates, adoption ${result.adoption.events.length} events (${result.adoption.blobs.missing} blobs missing), in ${Math.round((Date.now() - started) / 1000)} s`
  );
  return result;
};

// ── candidates, worksheet and summary ──────────────────────────────────
const selectCandidates = (rows) => {
  const fixed = [];
  const rest = [];
  for (const [name, row] of Object.entries(rows)) {
    for (const [sha, sources] of Object.entries(row.groups)) {
      fixed.push({ repo: name, sha, sources });
    }
    for (const r of row.rest) {
      rest.push({ repo: name, sha: r.sha, sources: [r.source] });
    }
  }
  const total = fixed.length + rest.length;
  const keep =
    total <= CANDIDATE_TARGET
      ? rest
      : shuffle(rest, SEED).slice(
          0,
          Math.max(0, CANDIDATE_TARGET - fixed.length)
        );
  return {
    candidates: [...fixed, ...keep].sort((a, b) =>
      a.repo === b.repo ? 0 : REPOS.indexOf(a.repo) - REPOS.indexOf(b.repo)
    ),
    sampled: total > CANDIDATE_TARGET,
    sizes: {
      fixedGroups: fixed.length,
      rest: rest.length,
      restKept: keep.length,
      total,
    },
  };
};

const writeWorksheet = (rows, selection) => {
  const lines = [
    "# File-name history worksheet",
    "",
    'Candidates from filenames-history.cjs. Label each in results/filenames/history-labels.json under `labels[repo][sha]`: `kind` (case-only-rename, convention-migration, case-mismatch-fix, rename-other, unrelated), `how` for renames (one-commit, two-step, git-mv-unknown), `trigger` (verbatim where short, else paraphrased and marked so; "not stated" when the message doesn\'t say), `followUp` (a later commit that fixed fallout, with sha, or null) and a one-line `note`.',
    "",
    `Selection: ${JSON.stringify(selection.sizes)}${selection.sampled ? ` (seeded sample of the rest, seed ${SEED})` : ""}.`,
    "",
  ];
  let i = 0;
  for (const cand of selection.candidates) {
    const row = rows[cand.repo];
    const c = row.commits.find((x) => x.sha === cand.sha);
    if (!c) {
      continue;
    }
    i++;
    const co = row.caseOnly.find((x) => x.sha === cand.sha);
    const kw = row.keywordCommits.find((x) => x.sha === cand.sha);
    const body = c.body
      .split("\n")
      .slice(1)
      .join("\n")
      .trim()
      .split("\n")
      .slice(0, 15);
    lines.push(
      `## ${i}. ${cand.repo} ${c.sha.slice(0, 10)} (${c.date})`,
      "",
      `- Subject: ${c.subject}`,
      `- Link: ${commitLink(cand.repo, c.sha)}`,
      `- Sources: ${cand.sources.join("; ")}${kw ? `; matched: ${kw.matched.join(", ")}` : ""}`,
      `- Parents: ${c.parents}${prOf(c.subject) ? `, PR #${prOf(c.subject)}` : ""}`,
      `- Renames in scope (${c.renames.length}): ${
        c.renames
          .slice(0, 12)
          .map(
            (r) =>
              `${r.old} -> ${r.new} [${r.kind}${r.convention?.change ? `, ${r.convention.change}` : ""}]`
          )
          .join("; ") || "none"
      }${c.renames.length > 12 ? " ..." : ""}`,
      `- Touched in scope (${c.entries.length}): ${c.entries.slice(0, 10).join("; ")}${c.entries.length > 10 ? " ..." : ""}`
    );
    if (body.length && body.some(Boolean)) {
      lines.push("", "```", ...body.map((l) => l.slice(0, 200)), "```");
    }
    if (co) {
      const f = co.followUps;
      const fmt = (xs) =>
        xs
          .slice(0, 8)
          .map(
            (x) => `${x.sha.slice(0, 10)} ${x.date} ${x.subject.slice(0, 110)}`
          )
          .join("\n  - ");
      lines.push(
        "",
        `- Follow-ups touching: ${f.touching.length ? `\n  - ${fmt(f.touching)}` : "none"}`,
        `- Follow-ups mentioning: ${f.mentioning.length ? `\n  - ${fmt(f.mentioning)}` : "none"}`,
        `- Reverts: ${f.reverts.length ? `\n  - ${fmt(f.reverts)}` : "none"}`,
        `- Within 14 days (casing/rename words): ${f.within14Days.length ? `\n  - ${fmt(f.within14Days)}` : "none"}`
      );
      if (co.branch) {
        lines.push(
          `- Merged branch's own commits touching these paths: ${
            Array.isArray(co.branch)
              ? co.branch
                  .map(
                    (b) =>
                      `${b.sha.slice(0, 10)} ${b.subject.slice(0, 80)} [${b.entries.join(", ")}]`
                  )
                  .join(" | ") || "none"
              : co.branch.error
          }`
        );
      }
    }
    const dance = row.dances.filter(
      (d) =>
        d.first.sha === c.sha ||
        d.second.sha === c.sha ||
        d.middle.some((m) => m.sha === c.sha)
    );
    for (const d of dance) {
      lines.push(
        `- Dance: ${d.first.sha.slice(0, 10)} -> ${d.second.sha.slice(0, 10)} (${d.gapCommits} commits, ${d.gapDays} days between): ${d.files
          .slice(0, 5)
          .map((x) => `${x.from} -> ${x.via} -> ${x.to}`)
          .join("; ")}`
      );
    }
    lines.push("");
  }
  mkdirSync(L.OUT_DIR, { recursive: true });
  writeFileSync(WORKSHEET, lines.join("\n"));
  console.log(`worksheet: ${i} candidates -> ${L.scrub(WORKSHEET)}`);
};

const LABEL_KINDS = [
  "case-only-rename",
  "convention-migration",
  "case-mismatch-fix",
  "rename-other",
  "unrelated",
];
const summarise = (rows, selection) => {
  const labelsFile = L.readJson(LABELS_FILE, null);
  const labels = labelsFile?.labels ?? {};
  const out = {
    generated: new Date().toISOString(),
    method: {
      adoptionTerms: Object.fromEntries(
        Object.entries(TERMS).map(([k, v]) => [k, v.source])
      ),
      candidates: `every case-only rename commit, migration and dance commit, and keyword commits that renamed a file in scope or match the strong pattern; over ${CANDIDATE_TARGET}, all of the first three groups and a seeded sample (seed ${SEED}) of the rest`,
      conventions:
        "a rename's old and new names get filenames-lib.cjs's case class (route-grammar names their word class); a single lowercase word is compatible with kebab, camel and snake case; `kebab` says whether the rename makes the name pass a kebab-case check (to-kebab) or stop passing it (from-kebab)",
      dances: `a path deleted in one scope commit and added back with different case 1 to ${DANCE_MAX_GAP_COMMITS} scope commits later, within ${DANCE_MAX_DAYS} days, by way of an intermediate path that the first commit added and a later one, up to the re-adding commit, deleted. A squash-merged PR is one mainline commit, so a dance inside a PR is invisible here; for merge commits the merged branch's own commits are listed (caseOnly[].branch), and the hand labels record PR commits read with 'gh api' (labels[].prCommits)`,
      followUps: `the next ${FOLLOW_UP_COMMITS} mainline commits touching the renamed paths in any case or naming a renamed file (base names of 6+ characters), reverts naming the commit, and mainline commits within ${FOLLOW_UP_DAYS} days whose message matches ${FOLLOW_RE.source}`,
      keywords: KEYWORDS.source,
      migrations: `commits with at least ${MIGRATION_MIN} renames changing case class towards the same convention, or at least ${MIGRATION_MIN} files whose directory changed only in case`,
      pairing:
        "a deletion and an addition in the same commit: (a) paths equal ignoring case; (b) same directory ignoring case, names equal ignoring case, -, _ and ., same extension or two JS/TS extensions; (c) equal blob ids (not the empty blob). From `git log --raw --no-renames`; no blob is read. A move to another directory that also edits the file matches none of these and counts as a deletion and an addition",
      scope:
        "length-history.cjs SCOPES; mainline (--first-parent, --diff-merges=first-parent) up to and including the pinned commit; Next.js and VS Code over the three years before it",
      strong: STRONG.source,
    },
    note: "No blob is read for renames, dances, migrations, follow-ups or keywords. Adoption reads config blobs with `git cat-file --batch` and GIT_NO_LAZY_FETCH=1; a missing blob is counted under adoption.unreadable and never fetched.",
    repos: {},
    shas: {},
    tools: L.toolVersions(),
  };
  const candidateSet = new Set(
    selection.candidates.map((c) => `${c.repo} ${c.sha}`)
  );
  const pooledLabels = [];
  for (const name of REPOS) {
    const row = rows[name];
    if (!row) {
      continue;
    }
    out.shas[name] = row.shas;
    const repoLabels = labels[name] ?? {};
    const candidates = selection.candidates.filter((c) => c.repo === name);
    const labelled = candidates
      .map((c) => ({ ...c, label: repoLabels[c.sha] ?? null }))
      .filter((c) => c.label);
    pooledLabels.push(
      ...labelled.map((c) => {
        const commit = row.commits.find((x) => x.sha === c.sha);
        return {
          ...c.label,
          date: commit?.date ?? null,
          link: commitLink(name, c.sha),
          repo: name,
          sha: c.sha,
          subject: commit?.subject ?? null,
        };
      })
    );
    const withLabel = (sha) => repoLabels[sha] ?? null;
    out.repos[name] = {
      adoption: {
        blobs: row.adoption.blobs,
        commitsChangingConfigs: row.adoption.commitsChangingConfigs,
        earliestCommitRead: row.adoption.earliestCommitRead,
        events: row.adoption.events,
        firstAdded: row.adoption.firstAdded,
        unreadable: row.adoption.unreadable,
      },
      candidates: {
        labelled: labelled.length,
        selected: candidates.length,
        shas: candidates.map((c) => ({
          label: withLabel(c.sha)?.kind ?? null,
          sha: c.sha,
          sources: c.sources,
        })),
      },
      caseOnly: row.caseOnly.map((c) => ({
        ...c,
        label: withLabel(c.sha),
      })),
      counts: { ...row.counts, candidates: candidates.length },
      dances: row.dances.map((d) => ({
        ...d,
        label: withLabel(d.first.sha) ?? withLabel(d.second.sha),
        labels: [d.first.sha, ...d.middle.map((m) => m.sha), d.second.sha].map(
          (sha2) => withLabel(sha2)?.kind ?? null
        ),
      })),
      keywordCommits: row.keywordCommits.map((k) => ({
        candidate: candidateSet.has(`${name} ${k.sha}`),
        date: k.date,
        matched: k.matched,
        renamed: k.renamed.length,
        sha: k.sha,
        strong: k.strong,
        subject: k.subject,
        touched: k.touched,
      })),
      labels: {
        byHow: L.countBy(labelled, (c) => c.label.how ?? undefined),
        byKind: L.countBy(labelled, (c) => c.label.kind),
        withFollowUp: labelled.filter((c) => c.label.followUp).length,
      },
      migrations: row.migrations.map((m) => ({
        ...m,
        label: withLabel(m.sha),
      })),
    };
  }
  out.selection = selection.sizes;
  out.labels = {
    byHow: L.countBy(pooledLabels, (l) => l.how ?? undefined),
    byKind: Object.fromEntries(
      LABEL_KINDS.map((k) => [
        k,
        pooledLabels.filter((l) => l.kind === k).length,
      ])
    ),
    labelled: pooledLabels.length,
    missing: selection.candidates
      .filter((c) => !labels[c.repo]?.[c.sha])
      .map((c) => `${c.repo} ${c.sha}`),
    // Every labelled candidate except the unrelated ones, with its label, in worksheet order.
    notable: pooledLabels.filter((l) => l.kind !== "unrelated"),
    rater: labelsFile?.rater ?? null,
    unknownKinds: pooledLabels
      .filter((l) => !LABEL_KINDS.includes(l.kind))
      .map((l) => `${l.repo} ${l.sha} ${l.kind}`),
    withFollowUp: pooledLabels.filter((l) => l.followUp).length,
  };
  out.pooled = {};
  for (const key of [
    "commitsRead",
    "renames",
    "renamesChecked",
    "caseOnlyRenames",
    "caseOnlyRenamesChecked",
    "caseOnlyCommits",
    "dances",
    "migrations",
    "keywordCommits",
    "filesAdded",
    "filesDeleted",
  ]) {
    out.pooled[key] = Object.values(out.repos).reduce(
      (s, r) => s + (r.counts[key] ?? 0),
      0
    );
  }
  out.pooled.renamesByKind = {};
  out.pooled.conventionChanges = {};
  out.pooled.kebab = {};
  for (const r of Object.values(out.repos)) {
    for (const k of ["renamesByKind", "conventionChanges", "kebab"]) {
      for (const [x, n] of Object.entries(r.counts[k] ?? {})) {
        out.pooled[k][x] = (out.pooled[k][x] ?? 0) + n;
      }
    }
  }
  L.writeJson(HISTORY_FILE, out);
  console.log(
    `history.json: ${out.labels.labelled} of ${selection.candidates.length} candidates labelled ${JSON.stringify(out.labels.byKind)}`
  );
};

const main = () => {
  const names = L.selectedRepos(REPOS).filter((n) => REPOS.includes(n));
  mkdirSync(ROWS_DIR, { recursive: true });
  if (!L.flag("labels-only")) {
    for (const name of names) {
      if (!existsSync(gitDir(name))) {
        console.log(`${name}: no history clone, skipped`);
        continue;
      }
      L.writeJson(join(ROWS_DIR, `${name}.json`), readRepo(name));
    }
  }
  const rows = {};
  for (const name of REPOS) {
    const file = join(ROWS_DIR, `${name}.json`);
    if (existsSync(file)) {
      rows[name] = L.readJson(file);
    }
  }
  const selection = selectCandidates(rows);
  if (!L.flag("labels-only")) {
    writeWorksheet(rows, selection);
  }
  summarise(rows, selection);
};

main();
