// History of regular expressions in the eight corpus repos (the TODO post's history clones; only
// `git log`, `git show` and `git diff-tree`, with GIT_NO_LAZY_FETCH=1 so a missing blob is never
// fetched). Nothing from a clone runs.
//
//   --churn     every mainline commit (--first-parent, merges diffed against their first parent)
//               that changes a measured source file (length-history.cjs SCOPES): the added and
//               removed lines that hold a regex literal or a `RegExp(` call, found by a small
//               tokenizer and parsed with regexpp. Removed and added regexes in the same hunk are
//               paired by similarity, and each pair is labelled: `u`/`v` (or other) flags added or
//               removed, groups named, groups de-captured, escapes removed or added, rewritten.
//               Unpaired ones are added or deleted. Commits with 20+ regex edits or 10+ files with
//               regex edits are mass commits. Next.js and VS Code are read over the three-year
//               window before the pinned commit, the other six over all the history the clone has.
//   --adoption  each change to a lint config or package.json naming one of the topic's rules or
//               plugins (one `git log -G` pass over the repo's own config files, then each term's
//               occurrences before and after in the changed files), with the lines before and after
//               and the regex edits in that commit and the 30 days after
//   --keywords  mainline commits in scope whose message mentions regexes, ReDoS, backtracking,
//               Unicode, emoji, surrogates, code points, lastIndex, escapes, capture groups or the
//               `u` flag and whose diff touches a regex line (for the broader words, Unicode, emoji,
//               escape and case-insensitive, whose diff edits a regex); also every bug-fix commit
//               (length-history.cjs's subject heuristic) that edits a regex, and the ReDoS
//               advisories' fix commits from the security-rules post, as a worksheet
//               (out/regex/history-worksheet.md) for the hand reading in
//               results/regex/history-labels.json
//   --bugs      for each commit labelled a regex bug, the regexes the fix removed, read from the
//               parent commit's file (`git show <sha>^:<path>`) and run through regexpp, V8 and the
//               census's ESLint pass (regex-lib.cjs inventory, which only parses), to see which of
//               the topic's rules would have reported the buggy regex
//
// Usage: node research/corpus/scripts/regex-history.cjs --churn --adoption --keywords --bugs [--repos zod]
// Writes results/regex/history.json and out/regex/history-worksheet.md.
"use strict";

const { spawn } = require("node:child_process");
const { existsSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { createInterface } = require("node:readline");

const lib = require("./regex-lib.cjs");
const lh = require("./length-history.cjs");

const CORE = [
  "zod",
  "hono",
  "trpc",
  "vite",
  "astro",
  "excalidraw",
  "next.js",
  "vscode",
];
const env = { ...process.env, GIT_NO_LAZY_FETCH: "1" };
const gitDir = (name) => join(lib.HISTORY_DIR, `${name}.git`);
const git = (name, argv) =>
  lib.ti.spawnSync(
    "git",
    ["-C", gitDir(name), "-c", "core.quotePath=false", ...argv],
    {
      encoding: "utf8",
      env,
      maxBuffer: 1 << 30,
    }
  );
const WINDOW_ONLY = new Set(["next.js", "vscode"]);
const MASS = { edits: 20, files: 10 };
const LABELS_FILE = join(lib.RESULTS_DIR, "history-labels.json");
const HISTORY_FILE = join(lib.RESULTS_DIR, "history.json");
const SOURCE_FILE = /\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;
const permalinkCommit = (name, sha) =>
  `https://github.com/${lib.repoMeta(name).github}/commit/${sha}`;

// ── finding regexes in one line ────────────────────────────────────────
const KEYWORD_BEFORE = new Set([
  "return",
  "typeof",
  "case",
  "do",
  "else",
  "in",
  "of",
  "new",
  "delete",
  "void",
  "throw",
  "yield",
  "await",
  "instanceof",
  "export",
  "default",
]);
// A JavaScript string literal's value (the quotes included in `raw`), without evaluating anything.
const decodeString = (raw) => {
  const body = raw.slice(1, -1);
  let out = "";
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c !== "\\") {
      out += c;
      continue;
    }
    const d = body[++i];
    if (d === undefined) {
      break;
    }
    const simple = {
      0: "\0",
      b: "\b",
      f: "\f",
      n: "\n",
      r: "\r",
      t: "\t",
      v: "\v",
    };
    if (d in simple && !(d === "0" && /\d/.test(body[i + 1] ?? ""))) {
      out += simple[d];
    } else if (d === "x" && /^[0-9a-f]{2}$/i.test(body.slice(i + 1, i + 3))) {
      out += String.fromCharCode(Number.parseInt(body.slice(i + 1, i + 3), 16));
      i += 2;
    } else if (d === "u" && body[i + 1] === "{") {
      const end = body.indexOf("}", i);
      out += String.fromCodePoint(Number.parseInt(body.slice(i + 2, end), 16));
      i = end;
    } else if (d === "u" && /^[0-9a-f]{4}$/i.test(body.slice(i + 1, i + 5))) {
      out += String.fromCharCode(Number.parseInt(body.slice(i + 1, i + 5), 16));
      i += 4;
    } else if (d === "\n") {
      // line continuation
    } else {
      out += d;
    }
  }
  return out;
};
const regexesInLine = (line) => {
  const trimmed = line.trim();
  if (/^(?:\/\/|\*|\/\*)/.test(trimmed)) {
    return [];
  }
  const out = [];
  const n = line.length;
  let i = 0;
  let prev = null;
  while (i < n) {
    const c = line[i];
    if (c === " " || c === "\t") {
      i++;
      continue;
    }
    if (c === "/" && line[i + 1] === "/") {
      break;
    }
    if (c === "/" && line[i + 1] === "*") {
      const e = line.indexOf("*/", i + 2);
      if (e === -1) {
        break;
      }
      i = e + 2;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < n && line[j] !== c) {
        if (line[j] === "\\") {
          j++;
        }
        j++;
      }
      prev = { type: "str" };
      i = j + 1;
      continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i;
      while (j < n && /[\w$]/.test(line[j])) {
        j++;
      }
      prev = { type: "ident", value: line.slice(i, j) };
      i = j;
      continue;
    }
    if (/\d/.test(c)) {
      let j = i;
      while (j < n && /[\w.]/.test(line[j])) {
        j++;
      }
      prev = { type: "num" };
      i = j;
      continue;
    }
    if (c === "/") {
      const allowed =
        !prev ||
        (prev.type === "punct" && !/^[)\]}]$/.test(prev.value)) ||
        (prev.type === "ident" && KEYWORD_BEFORE.has(prev.value));
      if (allowed) {
        let j = i + 1;
        let inClass = false;
        let closed = false;
        while (j < n) {
          const d = line[j];
          if (d === "\\") {
            j += 2;
            continue;
          }
          if (d === "[") {
            inClass = true;
          } else if (d === "]") {
            inClass = false;
          } else if (d === "/" && !inClass) {
            closed = true;
            break;
          }
          j++;
        }
        if (closed && j > i + 1) {
          let k = j + 1;
          while (k < n && /[a-z]/i.test(line[k])) {
            k++;
          }
          const raw = line.slice(i, k);
          const m = /^\/(.*)\/([a-z]*)$/s.exec(raw);
          if (m && /^[dgimsuvy]*$/.test(m[2])) {
            let parsed = true;
            try {
              lib.regexpp.parseRegExpLiteral(raw, { ecmaVersion: 2025 });
            } catch {
              parsed = false;
            }
            // an unparsable "regex" right after a value is most likely division
            out.push({
              flags: m[2],
              kind: "literal",
              parsed,
              pattern: m[1],
              raw,
            });
            prev = { type: "regex" };
            i = k;
            continue;
          }
        }
      }
      prev = { type: "punct", value: "/" };
      i++;
      continue;
    }
    prev = { type: "punct", value: c };
    i++;
  }
  // RegExp(...) calls: a string-literal pattern (and flags) on the same line, or a dynamic one
  for (const m of line.matchAll(/\b(new\s+)?RegExp\s*\(\s*/g)) {
    const rest = line.slice(m.index + m[0].length);
    // a whole string-literal argument: the literal ends the argument (a `,` or `)` follows)
    const s =
      /^(["'])((?:\\.|(?!\1).)*)\1(?:\s*,\s*(["'])([a-z]*)\3)?(?=\s*[,)])/.exec(
        rest
      );
    if (s) {
      out.push({
        flags: s[4] ?? "",
        kind: m[1] ? "new" : "call",
        parsed: true,
        pattern: decodeString(`${s[1]}${s[2]}${s[1]}`),
        raw: `${m[0]}${s[0]})`.slice(0, 300),
      });
    } else {
      const f = /^[^,()]*(?:\([^()]*\))?[^,()]*,\s*(["'])([a-z]*)\1/.exec(rest);
      out.push({
        flags: f ? f[2] : null,
        kind: m[1] ? "new" : "call",
        parsed: false,
        pattern: null,
        raw: `${m[0]}${rest.slice(0, 80)}`,
      });
    }
  }
  return out;
};

// ── pairing and labelling edits ────────────────────────────────────────
const decodeEscapes = (p) =>
  p
    .replace(/\\x([0-9a-fA-F]{2})/g, (_, h) =>
      String.fromCharCode(Number.parseInt(h, 16))
    )
    .replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, h) =>
      String.fromCodePoint(Number.parseInt(h, 16))
    )
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) =>
      String.fromCharCode(Number.parseInt(h, 16))
    );
const bare = (p) =>
  decodeEscapes(p ?? "")
    .replace(/\\/g, "")
    .replace(/\(\?(?:<[A-Za-z_$][\w$]*>|:)/g, "(")
    .toLowerCase();
const editRatio = (a, b) => {
  if (a === b) {
    return 1;
  }
  if (a.length > 300 || b.length > 300) {
    return a.slice(0, 150) === b.slice(0, 150) ? 0.9 : 0;
  }
  const dp = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(
        dp[j] + 1,
        dp[j - 1] + 1,
        prev + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
      prev = tmp;
    }
  }
  return 1 - dp[b.length] / Math.max(a.length, b.length, 1);
};
const similar = (x, y) => {
  if (x.pattern === null || y.pattern === null) {
    return x.kind === y.kind && x.pattern === y.pattern;
  }
  return (
    bare(x.pattern) === bare(y.pattern) ||
    editRatio(x.pattern, y.pattern) >= 0.6
  );
};
const featuresSafe = (r) => {
  if (r.pattern === null || r.flags === null) {
    return null;
  }
  const f = lib.featuresOf(r.pattern, r.flags);
  return f.parseError ? null : f;
};
// Labels for one removed → added pair (an empty list when nothing changed).
const labelPair = (a, b) => {
  const labels = [];
  if (a.pattern === b.pattern && a.flags === b.flags && a.kind === b.kind) {
    return labels;
  }
  if (a.kind !== b.kind) {
    labels.push(`${a.kind} → ${b.kind}`);
  }
  const fa = a.flags ?? "";
  const fb = b.flags ?? "";
  if (a.flags !== null && b.flags !== null && fa !== fb) {
    for (const c of fb) {
      if (!fa.includes(c)) {
        labels.push(`flag +${c}`);
      }
    }
    for (const c of fa) {
      if (!fb.includes(c)) {
        labels.push(`flag -${c}`);
      }
    }
  }
  if (a.pattern !== null && b.pattern !== null && a.pattern !== b.pattern) {
    const xa = featuresSafe(a);
    const xb = featuresSafe(b);
    if (xa && xb && xb.named > xa.named && xb.capturing === xa.capturing) {
      labels.push("groups named");
    } else if (
      xa &&
      xb &&
      xb.capturing < xa.capturing &&
      xb.nonCapturing > xa.nonCapturing
    ) {
      labels.push("groups de-captured");
    } else if (
      bare(a.pattern) === bare(b.pattern) &&
      b.pattern.length < a.pattern.length
    ) {
      labels.push("escapes removed");
    } else if (
      bare(a.pattern) === bare(b.pattern) &&
      b.pattern.length > a.pattern.length
    ) {
      labels.push("escapes added");
    } else {
      labels.push("rewritten");
    }
  }
  return labels;
};
const pairHunk = (removed, added) => {
  const pairs = [];
  const used = new Set();
  for (const r of removed) {
    let best = -1;
    let bestScore = 0;
    added.forEach((a, k) => {
      if (used.has(k) || !similar(r, a)) {
        return;
      }
      const score =
        r.pattern !== null && a.pattern !== null
          ? editRatio(bare(r.pattern), bare(a.pattern))
          : 0.7;
      if (score > bestScore || best === -1) {
        best = k;
        bestScore = score;
      }
    });
    if (best === -1) {
      pairs.push([r, null]);
    } else {
      used.add(best);
      pairs.push([r, added[best]]);
    }
  }
  added.forEach((a, k) => {
    if (!used.has(k)) {
      pairs.push([null, a]);
    }
  });
  return pairs;
};

// ── one pass over `git log -p -U0` ─────────────────────────────────────
const emptyCounts = () => ({
  added: 0,
  deleted: 0,
  edited: 0,
  labels: {},
  regexLinesAdded: 0,
  regexLinesRemoved: 0,
});
const churn = (name) =>
  new Promise((resolveChurn, reject) => {
    const sha = lib.PINNED[name];
    const pinnedTime = Number(
      git(name, ["log", "-1", "--format=%ct", sha]).stdout.trim()
    );
    const since = pinnedTime - lh.WINDOW_DAYS * 86_400;
    const child = spawn(
      "git",
      [
        "-C",
        gitDir(name),
        "-c",
        "core.quotePath=false",
        "log",
        sha,
        "--first-parent",
        "--diff-merges=first-parent",
        "-p",
        "-U0",
        "-M",
        "--no-color",
        "--no-ext-diff",
        "--format=@@@COMMIT %H %ct %an%x1f%s",
        ...(WINDOW_ONLY.has(name) ? [`--since=${since}`] : []),
        "--",
        ...lh.SCOPES[name],
      ],
      { env }
    );
    const commits = [];
    let commit = null;
    let file = null;
    let hunk = null;
    let stderr = "";
    child.stderr.on("data", (d) => {
      stderr += d;
    });
    const finishHunk = () => {
      if (!commit || !file || !hunk) {
        hunk = null;
        return;
      }
      const c = commit.counts;
      for (const [a, b] of pairHunk(hunk.removed, hunk.added)) {
        if (a && b) {
          const labels = labelPair(a, b);
          if (labels.length) {
            c.edited++;
            file.edits++;
            for (const l of labels) {
              c.labels[l] = (c.labels[l] ?? 0) + 1;
            }
            if (commit.examples.length < 8) {
              commit.examples.push({
                after: b.raw.slice(0, 200),
                before: a.raw.slice(0, 200),
                file: file.path,
                labels,
              });
            }
          }
        } else if (a) {
          c.deleted++;
        } else {
          c.added++;
        }
      }
      hunk = null;
    };
    const finishFile = () => {
      finishHunk();
      if (commit && file && (file.regexLines > 0 || file.edits > 0)) {
        commit.files.push({
          edits: file.edits,
          path: file.path,
          regexLines: file.regexLines,
        });
      }
      file = null;
    };
    const finishCommit = () => {
      finishFile();
      if (commit) {
        commit.regexLines =
          commit.counts.regexLinesAdded + commit.counts.regexLinesRemoved;
        commits.push(commit);
      }
    };
    const rl = createInterface({ input: child.stdout });
    rl.on("line", (line) => {
      if (line.startsWith("@@@COMMIT ")) {
        finishCommit();
        const m = /^@@@COMMIT (\S+) (\d+) ([^\x1f]*)\x1f(.*)$/.exec(line);
        commit = {
          author: m[3],
          counts: emptyCounts(),
          examples: [],
          files: [],
          sha: m[1],
          subject: m[4],
          time: Number(m[2]),
          window: Number(m[2]) >= since,
        };
        return;
      }
      if (line.startsWith("diff --git ")) {
        finishFile();
        const m = / b\/(.*)$/.exec(line);
        const path = m?.[1] ?? null;
        file =
          path && SOURCE_FILE.test(path) && !/\.d\.[cm]?ts$/.test(path)
            ? { edits: 0, path, regexLines: 0 }
            : null;
        return;
      }
      if (!file) {
        return;
      }
      if (line.startsWith("@@")) {
        finishHunk();
        hunk = { added: [], removed: [] };
        return;
      }
      if (!hunk || line.startsWith("+++") || line.startsWith("---")) {
        return;
      }
      if (line.startsWith("+") || line.startsWith("-")) {
        const text = line.slice(1);
        if (!/[/]|RegExp/.test(text) || text.length > 2000) {
          return;
        }
        const found = regexesInLine(text).filter(
          (r) => r.parsed || r.kind !== "literal"
        );
        if (found.length === 0) {
          return;
        }
        file.regexLines++;
        if (line.startsWith("+")) {
          commit.counts.regexLinesAdded++;
          hunk.added.push(...found);
        } else {
          commit.counts.regexLinesRemoved++;
          hunk.removed.push(...found);
        }
      }
    });
    rl.on("close", () => {
      finishCommit();
      child.on("close", (code) => {
        if (code !== 0) {
          reject(
            new Error(`git log failed for ${name}: ${stderr.slice(0, 300)}`)
          );
          return;
        }
        resolveChurn({ commits, pinnedTime, since });
      });
    });
  });

const isMass = (c) =>
  c.counts.edited >= MASS.edits ||
  c.files.filter((f) => f.edits > 0).length >= MASS.files;
const summarise = (commits) => {
  const labels = {};
  for (const c of commits) {
    for (const [k, v] of Object.entries(c.counts.labels)) {
      labels[k] = (labels[k] ?? 0) + v;
    }
  }
  const touching = commits.filter((c) => c.regexLines > 0);
  const mass = commits.filter(isMass);
  const edited = commits.reduce((s, c) => s + c.counts.edited, 0);
  return {
    added: commits.reduce((s, c) => s + c.counts.added, 0),
    commits: commits.length,
    commitsEditingRegexes: commits.filter((c) => c.counts.edited > 0).length,
    commitsTouchingRegexLines: touching.length,
    deleted: commits.reduce((s, c) => s + c.counts.deleted, 0),
    edited,
    labels: Object.fromEntries(
      Object.entries(labels).sort((a, b) => b[1] - a[1])
    ),
    massCommits: mass.length,
    massShareOfEdits: lib.pct(
      mass.reduce((s, c) => s + c.counts.edited, 0),
      edited
    ),
    regexLinesAdded: commits.reduce((s, c) => s + c.counts.regexLinesAdded, 0),
    regexLinesRemoved: commits.reduce(
      (s, c) => s + c.counts.regexLinesRemoved,
      0
    ),
  };
};

// ── adoption ───────────────────────────────────────────────────────────
const ADOPTION_TERMS = [
  "require-unicode-regexp",
  "prefer-named-capture-group",
  "useUnicodeRegex",
  "useNamedCaptureGroup",
  "no-useless-escape",
  "noUselessEscapeInRegex",
  "eslint-plugin-regexp",
  "regexp/",
  "slow-regex",
  "super-linear",
  "better-regex",
  "no-unsafe-regex",
  "prefer-regexp-test",
  "prefer-regex-literals",
  "useTopLevelRegex",
  "no-control-regex",
  "no-misleading-character-class",
];
const CONFIG_PATHS = [
  "*eslint*",
  "**/*eslint*",
  "biome.json",
  "biome.jsonc",
  "**/biome.json*",
  ".oxlintrc.json",
  "**/.oxlintrc.json",
  "oxlint.config.*",
  "**/oxlint.config.*",
  "package.json",
  "**/package.json",
];
// One `git log -G` pass over the config files for all the terms at once (a commit whose diff adds
// or removes a line naming one), then, per commit and term, the term's lines in each changed config
// file before and after; a term counts for a commit when its occurrences differ (what `-S` finds).
const escapeTerm = (t) => t.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const adoption = (name, commits, since) => {
  const sha = lib.PINNED[name];
  const out = [];
  const errors = [];
  const r = git(name, [
    "log",
    sha,
    "--format=%H %cs %an%x1f%s",
    ...(WINDOW_ONLY.has(name) ? [`--since=${since}`] : []),
    "-G",
    ADOPTION_TERMS.map(escapeTerm).join("|"),
    "--",
    ...CONFIG_PATHS,
  ]);
  // a blob:none clone lacks older config blobs; the pickaxe stops at the first missing one, so
  // what it printed before that is all there is
  if (r.status !== 0) {
    errors.push({
      error: (r.stderr ?? "").trim().split("\n").pop().slice(0, 200),
    });
  }
  for (const line of r.stdout.split("\n").filter(Boolean)) {
    const m = /^(\S+) (\S+) ([^\x1f]*)\x1f(.*)$/.exec(line);
    if (!m) {
      continue;
    }
    const [, h, date, author, subject] = m;
    const files = git(name, [
      "diff-tree",
      "--no-commit-id",
      "--name-only",
      "-r",
      "-m",
      "--first-parent",
      h,
    ])
      .stdout.split("\n")
      .filter((f) => f && /eslint|biome|oxlint|package\.json/.test(f));
    const texts = files.slice(0, 8).map((f) => ({
      after: git(name, ["show", `${h}:${f}`]),
      before: git(name, ["show", `${h}^:${f}`]),
      f,
    }));
    const t = Number(git(name, ["log", "-1", "--format=%ct", h]).stdout.trim());
    const same = commits.find((c) => c.sha === h);
    const after30 = commits.filter(
      (c) => c.time > t && c.time <= t + 30 * 86_400
    );
    for (const term of ADOPTION_TERMS) {
      const lines = [];
      let before = 0;
      let after = 0;
      for (const { f, before: b, after: a } of texts) {
        for (const [side, res] of [
          ["before", b],
          ["after", a],
        ]) {
          if (res.status !== 0) {
            continue;
          }
          res.stdout.split("\n").forEach((l, i) => {
            if (l.includes(term)) {
              if (side === "before") {
                before++;
              } else {
                after++;
              }
              lines.push({
                file: f,
                line: i + 1,
                side,
                text: l.trim().slice(0, 200),
              });
            }
          });
        }
      }
      if (before === after) {
        continue;
      }
      out.push({
        author,
        date,
        files,
        lines,
        occurrences: { after, before },
        permalink: permalinkCommit(name, h),
        regexEditsAfter30Days: after30.reduce(
          (s2, c) => s2 + c.counts.edited,
          0
        ),
        regexEditsInCommit: same?.counts.edited ?? 0,
        regexLabelsInCommit: same?.counts.labels ?? {},
        sha: h,
        subject,
        term,
      });
    }
  }
  return { errors, events: out };
};

// ── keywords ───────────────────────────────────────────────────────────
const KEYWORDS =
  /\bregexp?(?:es|s)?\b|regular expressions?|\bredos\b|catastrophic|backtrack|\bunicode\b|\bemojis?\b|surrogate|astral|code ?points?|lastIndex|capture groups?|capturing groups?|named groups?|named capture|\bu flag|`u` flag|'u' flag|"u" flag|\bescap(?:e|ed|es|ing)\b|case[- ]insensitive/i;
const STRONG =
  /regex|regular expression|redos|catastrophic|backtrack|lastindex|capture group|capturing group|named group|named capture|u.? flag/;
const regexDiffLines = (name, sha, { full = false } = {}) => {
  const r = git(name, [
    "show",
    sha,
    "--first-parent",
    "--diff-merges=first-parent",
    "-U0",
    "-M",
    "--no-color",
    "--format=",
    "--",
    ...lh.SCOPES[name],
  ]);
  const out = [];
  let path = null;
  for (const line of r.stdout.split("\n")) {
    if (line.startsWith("diff --git ")) {
      path = / b\/(.*)$/.exec(line)?.[1] ?? null;
      continue;
    }
    if (
      line.startsWith("+++") ||
      line.startsWith("---") ||
      !path ||
      !SOURCE_FILE.test(path)
    ) {
      continue;
    }
    if ((line.startsWith("+") || line.startsWith("-")) && line.length < 2000) {
      const found = regexesInLine(line.slice(1)).filter(
        (x) => x.parsed || x.kind !== "literal"
      );
      if (found.length) {
        out.push({ line: full ? line : line.slice(0, 260), path });
      }
    }
  }
  return out;
};
// The ReDoS advisories' fix commits the security-rules post found (results/security-rules/
// advisory-fixes.json), whose messages name no keyword.
const knownFixes = () => {
  const file = join(
    lib.HERE,
    "results",
    "security-rules",
    "advisory-fixes.json"
  );
  const j = lib.readJson(file, { sample: [] });
  return (j.sample ?? [])
    .filter((f) => /redos/i.test(JSON.stringify(f)))
    .map((f) => ({ ghsa: f.ghsa, github: f.repo, sha: f.sha }));
};
const candidateOf = (name, c, body, matched, source) => ({
  author: c.author,
  date: new Date(c.time * 1000).toISOString().slice(0, 10),
  edits: c.counts.edited,
  labels: c.counts.labels,
  matched,
  message: body.slice(0, 1500),
  permalink: permalinkCommit(name, c.sha),
  regexLines: regexDiffLines(name, c.sha).slice(0, 40),
  repo: name,
  sha: c.sha,
  source,
  subject: c.subject,
  window: c.window,
});
// Every mainline commit message in scope, in one pass.
const bodiesOf = (name, since) => {
  const r = git(name, [
    "log",
    lib.PINNED[name],
    "--first-parent",
    "--format=%H%x1f%B%x1e",
    ...(WINDOW_ONLY.has(name) ? [`--since=${since}`] : []),
    "--",
    ...lh.SCOPES[name],
  ]);
  const map = new Map();
  for (const block of r.stdout.split("\x1e")) {
    const i = block.indexOf("\x1f");
    if (i !== -1) {
      map.set(block.slice(0, i).trim(), block.slice(i + 1).trim());
    }
  }
  return map;
};
const keywords = (name, commits, since) => {
  const out = [];
  let keywordCommits = 0;
  let fixCommitsEditingRegexes = 0;
  const known = new Map(
    knownFixes()
      .filter((k) => k.github === lib.repoMeta(name).github)
      .map((k) => [k.sha, k.ghsa])
  );
  const bodies = bodiesOf(name, since);
  for (const c of commits) {
    const body =
      bodies.get(c.sha) ??
      git(name, ["log", "-1", "--format=%B", c.sha]).stdout.trim();
    if (!KEYWORDS.test(body)) {
      // a bug-fix commit (length-history.cjs's subject heuristic) that edits a regex, or a known
      // advisory fix
      if (known.has(c.sha)) {
        out.push(
          candidateOf(name, c, body, [], `advisory fix (${known.get(c.sha)})`)
        );
      } else if (c.counts.edited > 0 && lh.isBugFix(c.subject)) {
        fixCommitsEditingRegexes++;
        out.push(
          candidateOf(name, c, body, [], "bug-fix commit editing a regex")
        );
      }
      continue;
    }
    keywordCommits++;
    // a keyword about regexes themselves needs the diff to touch a regex line; a broader one
    // (Unicode, emoji, escape, case-insensitive) needs it to edit a regex
    const matched = [
      ...new Set(
        [...body.matchAll(new RegExp(KEYWORDS.source, "gi"))].map((m) =>
          m[0].toLowerCase()
        )
      ),
    ];
    const strong = matched.some((m) => STRONG.test(m));
    if (c.regexLines === 0 || (!strong && c.counts.edited === 0)) {
      continue;
    }
    if (lh.isBugFix(c.subject) && c.counts.edited > 0) {
      fixCommitsEditingRegexes++;
    }
    out.push(
      candidateOf(
        name,
        c,
        body,
        matched,
        known.has(c.sha) ? `advisory fix (${known.get(c.sha)})` : "keyword"
      )
    );
  }
  const fixCommits = commits.filter((c) => lh.isBugFix(c.subject)).length;
  return {
    candidates: out,
    fixCommits,
    fixCommitsEditingRegexes,
    keywordCommits,
  };
};

// ── confirmed bugs against the rules ───────────────────────────────────
const TOPIC_RULES =
  /require-unicode-regexp|prefer-named-capture-group|no-useless-escape|no-misleading-character-class|no-control-regex|no-invalid-regexp|no-empty-character-class|no-regex-spaces|no-useless-backreference|no-div-regex|prefer-regex-literals|unicorn\/prefer-regexp-|unicorn\/prefer-string-|sonarjs\/|react-doctor\/(?:js-hoist-regexp|no-unescaped-dynamic-string-in-regexp)/;
const bugCheck = (label) => {
  const name = label.repo;
  const files = git(name, [
    "diff-tree",
    "--no-commit-id",
    "--name-only",
    "-r",
    "-m",
    "--first-parent",
    label.sha,
  ])
    .stdout.split("\n")
    .filter((f) => f && SOURCE_FILE.test(f));
  const diffLines = regexDiffLines(name, label.sha, { full: true });
  const removedRaw = new Set(
    diffLines
      .filter((l) => l.line.startsWith("-"))
      .flatMap((l) => regexesInLine(l.line.slice(1)).map((r) => r.raw))
  );
  const out = { files: [], regexes: [] };
  for (const path of files) {
    if (!diffLines.some((l) => l.path === path)) {
      continue;
    }
    const parent = git(name, ["show", `${label.sha}^:${path}`]);
    if (parent.status !== 0) {
      out.files.push({
        error: lib.scrub((parent.stderr ?? "").trim().split("\n").pop()),
        path,
      });
      continue;
    }
    const inv = lib.inventory(parent.stdout, path);
    if (inv.error) {
      out.files.push({ error: lib.scrub(inv.error), path });
      continue;
    }
    // every other regex in the same file, as the base rate for each rule
    const others = { regexes: 0, rules: {} };
    out.files.push({ others, path, regexes: inv.regexes.length });
    const pathRemoved = new Set(
      diffLines
        .filter((l) => l.path === path && l.line.startsWith("-"))
        .flatMap((l) =>
          regexesInLine(l.line.slice(1)).map((r) =>
            r.pattern === null ? null : `${r.pattern}/${r.flags}`
          )
        )
        .filter(Boolean)
    );
    inv.regexes.forEach((r, i) => {
      const key = r.pattern === null ? null : `${r.pattern}/${r.flags}`;
      const lineText = parent.stdout.split("\n")[r.line - 1] ?? "";
      const removedHere =
        (key && pathRemoved.has(key)) ||
        [...removedRaw].some((raw) => lineText.includes(raw));
      if (!removedHere) {
        others.regexes++;
        for (const rule of new Set(
          inv.eslint
            .filter(
              (m) =>
                m.regex === i &&
                TOPIC_RULES.test(m.rule) &&
                !m.rule.startsWith("variant/")
            )
            .map((m) => m.rule)
        )) {
          others.rules[rule] = (others.rules[rule] ?? 0) + 1;
        }
        return;
      }
      const reports = inv.eslint.filter(
        (m) =>
          m.regex === i &&
          TOPIC_RULES.test(m.rule) &&
          !m.rule.startsWith("variant/")
      );
      const known = r.pattern !== null && r.flags !== null;
      out.regexes.push({
        flags: r.flags,
        line: r.line,
        path,
        pattern:
          r.pattern && r.pattern.length > 200
            ? `${r.pattern.slice(0, 197)}...`
            : r.pattern,
        reports: [...new Set(reports.map((m) => m.rule))].sort(),
        uChange:
          known && !/[uv]/.test(r.flags)
            ? lib.uChangeFeatures(r.pattern, r.flags)
            : null,
        validWithU:
          known && !/[uv]/.test(r.flags)
            ? !lib.nodeCompile(r.pattern, `${r.flags}u`).error
            : null,
      });
    });
  }
  return out;
};

const main = async () => {
  const names = lib.selectedRepos(CORE).filter((n) => CORE.includes(n));
  const out = existsSync(HISTORY_FILE)
    ? lib.readJson(HISTORY_FILE)
    : { repos: {} };
  out.generated = new Date().toISOString();
  out.mass = MASS;
  out.windowDays = lh.WINDOW_DAYS;
  out.tools = {
    git: lib.ti
      .spawnSync("git", ["--version"], { encoding: "utf8" })
      .stdout.trim(),
    regexpp: lib.toolVersions()["@eslint-community/regexpp"],
  };
  out.method = {
    adoptionTerms: ADOPTION_TERMS,
    detector:
      "regex literals found by a tokenizer that treats `/` as a regex start after an operator, an opening bracket, a keyword such as `return`, or the start of a line, then checked with regexpp's literal parser (unparsable literals are dropped as likely division); RegExp(...) calls with a string-literal pattern on the same line are decoded without evaluation, other calls count as dynamic. Comment lines are skipped. Template literals that span lines can hide or fake a literal, so the counts are approximate.",
    keywordPattern: KEYWORDS.source,
    pairing:
      "removed and added regexes in the same -U0 hunk are paired when their patterns agree once escapes, backslashes and group syntax are stripped, or when the edit ratio of the patterns is at least 0.6",
  };
  for (const name of names) {
    const started = Date.now();
    const r = (out.repos[name] ??= {});
    const needCommits =
      lib.flag("churn") || lib.flag("adoption") || lib.flag("keywords");
    let commits = null;
    let since = null;
    if (needCommits) {
      const c = await churn(name);
      commits = c.commits;
      since = c.since;
      r.scope = WINDOW_ONLY.has(name)
        ? "the three-year window"
        : "all the history the clone has";
      r.firstCommit = new Date(Math.min(...commits.map((x) => x.time)) * 1000)
        .toISOString()
        .slice(0, 10);
      r.pinnedDate = new Date(c.pinnedTime * 1000).toISOString().slice(0, 10);
      r.windowStart = new Date(c.since * 1000).toISOString().slice(0, 10);
      r.partialCloneFilter =
        git(name, [
          "config",
          "--get",
          "remote.origin.partialclonefilter",
        ]).stdout.trim() || null;
    }
    if (lib.flag("churn")) {
      r.all = summarise(commits);
      r.window = summarise(commits.filter((c) => c.window));
      r.massCommits = commits.filter(isMass).map((c) => ({
        date: new Date(c.time * 1000).toISOString().slice(0, 10),
        edits: c.counts.edited,
        examples: c.examples.slice(0, 3),
        filesWithEdits: c.files.filter((f) => f.edits > 0).length,
        labels: c.counts.labels,
        permalink: permalinkCommit(name, c.sha),
        sha: c.sha,
        subject: c.subject,
        window: c.window,
      }));
      // the commits that added `u` or `v`, named groups, or de-captured groups
      r.notable = commits
        .filter((c) =>
          [
            "flag +u",
            "flag +v",
            "flag -u",
            "flag -v",
            "groups named",
            "groups de-captured",
          ].some((l) => c.counts.labels[l])
        )
        .map((c) => ({
          date: new Date(c.time * 1000).toISOString().slice(0, 10),
          examples: c.examples
            .filter((e) => e.labels.some((l) => /flag [+-][uv]|groups/.test(l)))
            .slice(0, 4),
          labels: c.counts.labels,
          permalink: permalinkCommit(name, c.sha),
          sha: c.sha,
          subject: c.subject,
        }));
      r.byYear = {};
      for (const c of commits) {
        const y = new Date(c.time * 1000).getUTCFullYear();
        r.byYear[y] ??= { commits: 0, edited: 0, regexLines: 0, touching: 0 };
        r.byYear[y].commits++;
        r.byYear[y].edited += c.counts.edited;
        r.byYear[y].regexLines += c.regexLines;
        if (c.regexLines) {
          r.byYear[y].touching++;
        }
      }
    }
    if (lib.flag("adoption")) {
      const a = adoption(name, commits, since);
      r.adoption = a.events;
      r.adoptionErrors = a.errors;
    }
    if (lib.flag("keywords")) {
      const k = keywords(name, commits, since);
      r.keywordCommits = k.keywordCommits;
      r.fixCommits = k.fixCommits;
      r.fixCommitsEditingRegexes = k.fixCommitsEditingRegexes;
      r.keywordCandidates = k.candidates;
    }
    lib.writeJson(HISTORY_FILE, lib.scrubDeep(out));
    console.log(
      `${name}: ${r.all?.commits ?? "?"} commits (${r.all?.commitsTouchingRegexLines ?? "?"} touch a regex line), ${r.all?.edited ?? "?"} regex edits, ${r.massCommits?.length ?? "?"} mass, ${r.adoption?.length ?? "?"} adoption events, ${r.keywordCandidates?.length ?? "?"} keyword candidates of ${r.keywordCommits ?? "?"} keyword commits, in ${Math.round((Date.now() - started) / 1000)} s`
    );
  }
  if (lib.flag("keywords")) {
    const worksheet = CORE.flatMap(
      (n) => out.repos[n]?.keywordCandidates ?? []
    );
    const md = [
      "# Regex history worksheet",
      "",
      "Each mainline commit in a measured scope whose message matches the keyword list in regex-history.cjs and whose diff touches a regex line. Label each in results/regex/history-labels.json: `bug` with a kind (redos, unicode, case-folding, escaping, lastindex, groups, matching), `not a bug` (refactor, lint, feature, other) or `unclear`, with one sentence of evidence from the message and diff.",
      "",
      ...worksheet.map((k, i) =>
        [
          `## ${i + 1}. ${k.repo} ${k.sha.slice(0, 10)} (${k.date}, ${k.author})`,
          "",
          `- Link: ${k.permalink}`,
          `- Source: ${k.source}`,
          `- Matched: ${k.matched.join(", ")}`,
          `- Regex edits: ${k.edits} ${JSON.stringify(k.labels)}`,
          "",
          "```",
          k.message.slice(0, 900),
          "```",
          "",
          "```diff",
          ...k.regexLines.map((l) => `${l.path}: ${l.line}`),
          "```",
          "",
        ].join("\n")
      ),
    ].join("\n");
    lib.mkdirSync(lib.OUT_DIR, { recursive: true });
    writeFileSync(join(lib.OUT_DIR, "history-worksheet.md"), md);
    console.log(`worksheet: ${worksheet.length} candidates`);
  }
  if (lib.flag("bugs")) {
    const labels = lib.readJson(LABELS_FILE, { labels: [] });
    out.bugs = [];
    for (const l of labels.labels.filter((x) => x.verdict === "bug")) {
      out.bugs.push({
        ...l,
        check: bugCheck(l),
        permalink: permalinkCommit(l.repo, l.sha),
      });
    }
    // per kind: how many buggy regexes each rule reports, against the other regexes in the same files
    const summary = {};
    const pooled = {
      buggy: { regexes: 0, rules: {} },
      others: { regexes: 0, rules: {} },
    };
    for (const b of out.bugs) {
      const k = (summary[b.kind] ??= {
        bugs: 0,
        bugsWithRegexFound: 0,
        regexes: 0,
        rules: {},
      });
      k.bugs++;
      if (b.check.regexes.length) {
        k.bugsWithRegexFound++;
      }
      const flaggedBy = new Set(b.check.regexes.flatMap((r) => r.reports));
      for (const rule of flaggedBy) {
        k.rules[rule] = (k.rules[rule] ?? 0) + 1;
      }
      for (const r of b.check.regexes) {
        k.regexes++;
        pooled.buggy.regexes++;
        for (const rule of r.reports) {
          pooled.buggy.rules[rule] = (pooled.buggy.rules[rule] ?? 0) + 1;
        }
      }
      for (const f of b.check.files) {
        if (!f.others) {
          continue;
        }
        pooled.others.regexes += f.others.regexes;
        for (const [rule, n] of Object.entries(f.others.rules)) {
          pooled.others.rules[rule] = (pooled.others.rules[rule] ?? 0) + n;
        }
      }
    }
    out.bugSummary = {
      byKind: summary,
      note: "rules: the bugs (commits) whose removed regexes at least one rule reports; pooled: regexes, the fixes' removed regexes against every other regex in the same parent files",
      pooled,
    };
    out.labelCounts = lib.countBy(labels.labels, (x) =>
      x.verdict === "bug"
        ? `bug: ${x.kind}`
        : x.verdict === "not a bug"
          ? `not a bug: ${x.kind ?? "other"}`
          : x.verdict
    );
    lib.writeJson(HISTORY_FILE, lib.scrubDeep(out));
    for (const b of out.bugs) {
      console.log(
        `${b.repo} ${b.sha.slice(0, 10)} ${b.kind}: ${b.check.regexes.map((r) => `/${r.pattern?.slice(0, 40)}/${r.flags} [${r.reports.join(", ") || "none"}]`).join("; ") || "no regex found in parent"}`
      );
    }
  }
  // pooled
  const pool = { all: {}, window: {} };
  for (const span of ["all", "window"]) {
    for (const n of CORE) {
      const s = out.repos[n]?.[span];
      if (!s) {
        continue;
      }
      for (const [k, v] of Object.entries(s)) {
        if (typeof v === "number") {
          pool[span][k] = (pool[span][k] ?? 0) + v;
        } else if (k === "labels") {
          pool[span].labels ??= {};
          for (const [l, x] of Object.entries(v)) {
            pool[span].labels[l] = (pool[span].labels[l] ?? 0) + x;
          }
        }
      }
    }
    delete pool[span].massShareOfEdits;
  }
  out.pooled = pool;
  lib.writeJson(HISTORY_FILE, lib.scrubDeep(out));
};

module.exports = { bugCheck, labelPair, pairHunk, regexesInLine };

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
}
