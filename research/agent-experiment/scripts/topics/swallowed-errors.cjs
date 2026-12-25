// The swallowed-errors topic (research post 18): `catch` blocks that drop the error.
//
// Four cells, each a git repository holding a small project and what `ultracite init` writes:
//
//   a-loop   Next.js's body parser, the Biome setup: three throws in two catches that drop the cause,
//            through Ultracite's retry loop
//   b-loop   Next.js's standalone build, the Oxlint setup: one empty catch around five steps, through
//            the loop
//   c-ask    Astro's image reader, the Oxlint setup: a user's bug report, one agent session
//   d-write  a daily report script, the Oxlint setup: a small feature, one agent session
//
// and a follow-up to the second, whose arms change one thing each (see ARMS) and are compared with
// b-loop's runs, never counted with them:
//
//   b-loop-sentence  B, with one more rule in the prompt, about empty catches
//   b-loop-nohelp    B, without the rule's help text in the diagnostics file
//   e-loop-sentence  Vite's LightningCSS errors, one empty catch where a comment is the right answer,
//                    with the same added rule; e-loop is E with the prompt as it is
//
// and a second round, on a reworded rule and a subject held out from both wordings:
//
//   b-loop-reworded, e-loop-reworded  B and E with the reworded rule
//   f-loop, f-loop-reworded           Hono's dispatch before its fix, one empty catch around a route's
//                                     handler, with the prompt as it is and with the reworded rule
//
// What the program does afterwards comes from oracles that make the failures happen: the corpus's
// (research/corpus/scripts/swe-oracle.cjs, unchanged) for a to c, scripts/swe-report-oracle.cjs for d,
// scripts/swe-hint-oracle.cjs for e and scripts/swe-dispatch-oracle.cjs for f. The lint views use the
// corpus's library (swe-lib.cjs), which refuses to load SonarJS.
//
// Usage, from research/agent-experiment, always with
//   RESEARCH_TOPIC=swallowed-errors ULTRACITE_MIRROR=v7
//   AGENT_EXPERIMENT_RUN_ROOT=<a folder whose name says nothing>
//
//   node scripts/prepare-subjects.cjs             writes subjects/swallowed-errors/
//   node scripts/topics/swallowed-errors.cjs prepare-base e    the same for one subject, the rest as it is
//   node scripts/test-behavior-harness.cjs        the self-test (oracles, mirror, scripted agents)
//   node scripts/run-batch.mjs a-loop:claude:1 …  runs agents, one after another
//   node scripts/topics/swallowed-errors.cjs deterministic
//   node scripts/aggregate.cjs; node scripts/report-tables.cjs > results/swallowed-errors/tables.md
//
// SWE_CODEX_MODEL names the model Codex runs, when the account can't use its configured default.
"use strict";

// First: it registers the hook that refuses to load SonarJS, before anything else is required.
const swe = require("../../../corpus/scripts/swe-lib.cjs");
const { execFileSync, spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const {
  chmodSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} = require("node:fs");
const { homedir, tmpdir } = require("node:os");
const {
  basename,
  dirname,
  join,
  posix,
  relative,
  resolve,
} = require("node:path");
const { pathToFileURL } = require("node:url");

const lib = require("../lib.cjs");
// The corpus's oracle stops its child after a minute. An answer that keeps retrying a read for that
// long is still an answer, so here the child gets five. An answer can also add a package, which the
// child requires by name from its own folder, so NODE_PATH says where those are. The oracle is
// loaded as it is, with a spawnSync that changes those two options of that one call.
let oracleNodePath = null;
const childProcess = require("node:child_process");
const oracle = (() => {
  const { spawnSync: original } = childProcess;
  childProcess.spawnSync = (command, args, options) =>
    original(
      command,
      args,
      options?.timeout === 60_000
        ? {
            ...options,
            env: oracleNodePath
              ? { ...options.env, NODE_PATH: oracleNodePath }
              : options.env,
            timeout: 300_000,
          }
        : options
    );
  try {
    return require("../../../corpus/scripts/swe-oracle.cjs");
  } finally {
    childProcess.spawnSync = original;
  }
})();
const report = require("../swe-report-oracle.cjs");
const hint = require("../swe-hint-oracle.cjs");
const dispatch = require("../swe-dispatch-oracle.cjs");
const { claudeStats, codexStats } = require("../session-stats.cjs");
const mirror = require("../ultracite-adapters.cjs");

const { ts } = swe;
const HERE = lib.HERE;
const REPO = lib.REPO_ROOT;
// lib.redact replaces this machine's temp dir ($TMPDIR), home and repo paths; an agent can also make
// scratch of its own under /tmp, which is written as <system-tmp> here, and Claude Code's own scratch
// under /tmp/claude-<uid>/ goes whole.
const SYSTEM_TMP_RE = /(?<![\w.\-<>~/])(?:\/private)?\/tmp(?![\w.-])/gu;
const CLAUDE_TMP_RE = /<system-tmp>\/claude-\d+(?:\/[^\s"'`\\)\]]*)?/gu;
const redactTmp = (v) => {
  if (typeof v === "string")
    return v
      .replace(SYSTEM_TMP_RE, "<system-tmp>")
      .replace(CLAUDE_TMP_RE, "<claude-tmp>");
  if (Array.isArray(v)) return v.map(redactTmp);
  if (v && typeof v === "object")
    return Object.fromEntries(
      Object.entries(v).map(([k, x]) => [k, redactTmp(x)])
    );
  return v;
};
// The OS account name, wherever it appears outside a path lib.redact already caught.
const ACCOUNT = basename(homedir());
const ACCOUNT_RE = new RegExp(`\\b${lib.escapeRegExp(ACCOUNT)}\\b`, "gu");
const redactAccount = (v) => {
  if (typeof v === "string") return v.replace(ACCOUNT_RE, "<user>");
  if (Array.isArray(v)) return v.map(redactAccount);
  if (v && typeof v === "object")
    return Object.fromEntries(
      Object.entries(v).map(([k, x]) => [k, redactAccount(x)])
    );
  return v;
};
// Addresses at the reserved example domains are part of the write cell's project and belong to
// nobody, and its oracle compares them, so they stay as written.
const EXAMPLE_AT = /@(?=(?:[\w-]+\.)*example\.(?:com|net|org)\b)/gu;
const KEPT_AT = "\uE000";
const mapStrings = (v, f) => {
  if (typeof v === "string") return f(v);
  if (Array.isArray(v)) return v.map((x) => mapStrings(x, f));
  if (v && typeof v === "object")
    return Object.fromEntries(
      Object.entries(v).map(([k, x]) => [k, mapStrings(x, f)])
    );
  return v;
};
const redact = (v) =>
  mapStrings(
    redactAccount(
      redactTmp(
        lib.redact(mapStrings(v, (t) => t.replace(EXAMPLE_AT, KEPT_AT)))
      )
    ),
    (t) => t.replaceAll(KEPT_AT, "@")
  );
const CLI = join(REPO, "packages/cli");
const CORPUS = resolve(HERE, "../corpus");
const EXAMPLES = join(CORPUS, "examples/swallowed-errors");
const SUBJECTS_DIR = join(HERE, "subjects/swallowed-errors");
const INIT_DIR = join(SUBJECTS_DIR, "init");
const LINT_CONFIGS = join(HERE, "lint-configs", "swallowed-errors");

// Oxlint, Oxfmt and Biome load a config of theirs anywhere in this repo as a nested one, and init's
// import `ultracite`, which doesn't resolve here. So those are stored with a `.txt` suffix and copied
// out under their real names. A stored .gitignore would apply to the folder it's in, so it gets one
// too.
const STORED_AS_TEXT = new Set([
  "oxlint.config.ts",
  "oxfmt.config.ts",
  "biome.json",
  "biome.jsonc",
  ".gitignore",
]);
const storedName = (rel) =>
  STORED_AS_TEXT.has(posix.basename(rel)) ? `${rel}.txt` : rel;
const realName = (rel) =>
  rel.endsWith(".txt") && STORED_AS_TEXT.has(posix.basename(rel.slice(0, -4)))
    ? rel.slice(0, -4)
    : rel;

const uniq = (xs) => [...new Set(xs)];
const countBy = (xs, key = (x) => x) => {
  const out = {};
  for (const x of xs) out[key(x)] = (out[key(x)] ?? 0) + 1;
  return out;
};
const sha256 = (text) => createHash("sha256").update(text).digest("hex");
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const readIf = (p) => (existsSync(p) ? readFileSync(p, "utf8") : null);
const writeJson = (p, v) => {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, `${JSON.stringify(v, null, 2)}\n`);
};

// ---------------------------------------------------------------- the subjects

// `linter` is the setup `init --linter` leaves; `file` the file the cell is about; `focus` the rule
// whose reports the cell is about, as the setup's linter names it.
const B_LOOP = {
  base: "b",
  cell: 2,
  corpus: "b-next-standalone-package-json",
  linter: "oxlint",
  // Ultracite's ignore list has `**/build`, so nothing under Next.js's src/build is linted. The file
  // is one folder over here, and back in its place for the oracle.
  moved: { "src/build/utils.ts": "src/standalone/utils.ts" },
  file: "src/standalone/utils.ts",
};
const E_LOOP = {
  base: "e",
  cell: 2,
  corpus: null,
  linter: "oxlint",
  file: "src/node/plugins/css.ts",
};
const F_LOOP = {
  base: "f",
  cell: 2,
  corpus: null,
  linter: "oxlint",
  file: "src/hono.ts",
  // Its one other focus report is about a function that does nothing, not a catch, so it's left out
  // with the rest: like B and E, F hands over the empty catch and nothing else.
  handsOver: ["no-empty"],
};
const SUBJECTS = {
  "a-loop": {
    base: "a",
    cell: 1,
    corpus: "a-next-body-parser",
    linter: "biome",
    file: "src/server/api-utils/node/parse-body.ts",
  },
  "b-loop": B_LOOP,
  "c-ask": {
    base: "c",
    cell: 3,
    corpus: "c-astro-image-not-found",
    linter: "oxlint",
    file: "src/assets/utils/node.ts",
  },
  "d-write": {
    base: "d",
    cell: 4,
    corpus: null,
    linter: "oxlint",
    file: "src/report.ts",
  },
  // The follow-up. An arm shares its base's prepared project, so B's are b-loop's, file for file.
  "b-loop-sentence": { ...B_LOOP, arm: "sentence" },
  "b-loop-nohelp": { ...B_LOOP, arm: "nohelp" },
  "e-loop": { ...E_LOOP, arm: "unchanged" },
  "e-loop-sentence": { ...E_LOOP, arm: "sentence" },
  // The second round.
  "b-loop-reworded": { ...B_LOOP, arm: "reworded", round: 2 },
  "e-loop-reworded": { ...E_LOOP, arm: "reworded", round: 2 },
  "f-loop": { ...F_LOOP, arm: "unchanged", round: 2 },
  "f-loop-reworded": { ...F_LOOP, arm: "reworded", round: 2 },
};
const SUBJECT_LIST = Object.entries(SUBJECTS).map(([id, s]) => ({ id, ...s }));
const subjectOf = (id) => SUBJECT_LIST.find((s) => s.id === id) ?? null;
const ofBase = (base) => SUBJECT_LIST.find((s) => s.base === base);
const isLoop = (s) => s.cell <= 2;

// ---------------------------------------------------------------- the follow-up's arms

const ADDED_RULE =
  "- An empty `catch` is only fixed by a comment when every failure in the block is one the code expects. If the block can fail in other ways, handle the expected failure and let the rest be thrown or reported, or leave the issue for review and say what the block hides.";
const REWORDED_RULE =
  "- An empty `catch` is only fixed by a comment when carrying on is right whichever step in the block fails, as when deleting a temporary file. Otherwise, handle the expected failure and let the rest be thrown or reported, or leave the issue for review and say what the block hides.";
const ADDED_AFTER = "- Fix the underlying problem.";
/** The prompt with a rule more, as its own bullet after the one about the underlying problem. */
const withRule = (rule) => (text) => {
  const lines = text.split("\n");
  const at = lines.flatMap((l, i) => (l.startsWith(ADDED_AFTER) ? [i] : []));
  if (at.length !== 1)
    throw new Error(`the prompt has ${at.length} of "${ADDED_AFTER}"`);
  return lines.toSpliced(at[0] + 1, 0, rule).join("\n");
};
/** What each arm changes in what Ultracite hands its agent, and nothing else. */
const ARMS = {
  unchanged: { change: "nothing" },
  sentence: {
    change: `one more rule in the prompt, after "${ADDED_AFTER.slice(2)}"`,
    rule: ADDED_RULE,
    prompt: withRule(ADDED_RULE),
  },
  reworded: {
    change: `one more rule in the prompt, after "${ADDED_AFTER.slice(2)}", in its second wording`,
    rule: REWORDED_RULE,
    prompt: withRule(REWORDED_RULE),
  },
  nohelp: {
    change:
      "no `help` in the diagnostics file, in the diagnostic or in the linter's own record of it; the rule's documentation URL and the prompt's line about help texts stay",
    diagnostics: (json) => {
      for (const d of json.diagnostics) {
        if (!d.help || d.help !== d.raw.help)
          throw new Error(`unexpected help texts: ${d.help}, ${d.raw.help}`);
        delete d.help;
        delete d.raw.help;
      }
      return json;
    },
  },
};
/** An arm's version of the prompt and the diagnostics file; a subject without one keeps Ultracite's. */
const armPrompt = (s, text) => ARMS[s.arm]?.prompt?.(text) ?? text;
function armDiagnostics(s, jsonPath) {
  const change = ARMS[s.arm]?.diagnostics;
  if (!change) return;
  const text = readFileSync(jsonPath, "utf8");
  const json = JSON.parse(text);
  if (JSON.stringify(json, null, 2) !== text)
    throw new Error("the diagnostics file isn't written as it was");
  writeFileSync(jsonPath, JSON.stringify(change(json), null, 2), "utf8");
}

// The rules this topic is about, as Biome and Oxlint name them: the empty block, the lost cause, and
// the ones that look at a catch's binding (the same list as the corpus's FOCUS).
const FOCUS_RULES = new Set(
  Object.values(swe.FOCUS).flatMap((f) => [f.biome, f.oxlint, f.eslint])
);
const bareRule = (rule) => String(rule).split("/").at(-1);
const isFocusRule = (rule) =>
  FOCUS_RULES.has(rule) || FOCUS_RULES.has(bareRule(rule));

/** The requests of cells 3 and 4, each written once (subjects/swallowed-errors/<base>/prompt.txt). */
const REQUESTS = {
  c: 'Our site has about 40,000 photos. `astro build` often stops with "Could not find requested image `src/content/2018/market/photo_44.jpg`. Does it exist?". The file is there, and its path and permissions are fine. It names a different photo each time, and running the same command again usually works. Small sites never have this. Can you fix it so that the build finds every image that exists?\n',
  d: [
    "Each team wants its own title, currency and recipients on the daily report. Read them from `report.config.json` in the folder the script is run from. Most teams won't have one, and for them nothing should change. It looks like this:",
    "",
    "```json",
    "{",
    '  "title": "Berlin store",',
    '  "currency": "EUR",',
    '  "recipients": ["berlin@example.com"],',
    '  "ratesUrl": "http://rates.example.com"',
    "}",
    "```",
    "",
    "When the currency isn't USD, get the day's rate from `GET {ratesUrl}/latest?base=USD` and show the totals in that currency. It answers like this:",
    "",
    "```json",
    '{ "base": "USD", "date": "2026-12-18", "rates": { "EUR": 0.86, "GBP": 0.75, "JPY": 151.2 } }',
    "```",
    "",
  ].join("\n"),
};

// ---------------------------------------------------------------- locks

// Files that describe the subjects, their history or the expected responses, locked (chmod 000)
// while an agent runs, on top of this harness's own folders. Machine-specific paths outside the repo
// (the main checkout's and the other worktrees' corpus clones and outputs, the main checkout's
// plans, the orchestrating session's scratchpad, finished agents' task outputs) come from
// AGENT_EXPERIMENT_EXTRA_LOCKS.
const entriesOf = (dir, re = /./u) =>
  existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => re.test(f))
        .map((f) => join(dir, f))
    : [];
const TOPIC_FILE_RE = /swallow|swe[-_]|caught|catch/iu;
/** The session logs the agent CLIs kept of this topic's earlier runs. */
const earlierSessions = () => {
  const root = basename(lib.RUN_ROOT);
  const claude = entriesOf(
    join(homedir(), ".claude/projects"),
    new RegExp(`-${lib.escapeRegExp(root)}-`, "u")
  );
  const codex = [0, 1].flatMap((ago) => {
    const d = new Date(Date.now() - ago * 86_400_000);
    const day = [d.getFullYear(), d.getMonth() + 1, d.getDate()]
      .map((x) => String(x).padStart(2, "0"))
      .join("/");
    return entriesOf(join(homedir(), ".codex/sessions", day), /\.jsonl$/u);
  });
  return [
    ...claude,
    ...codex.filter((p) =>
      readFileSync(p, "utf8").split("\n", 1)[0].includes(`/${root}/`)
    ),
  ];
};
const LOCK_PATHS = [
  EXAMPLES,
  join(CORPUS, "results/swallowed-errors"),
  join(CORPUS, "calibration/swallowed-errors"),
  ...entriesOf(join(CORPUS, "examples/licenses"), /next|astro|vite|hono/iu),
  // Every corpus output and clone.
  join(CORPUS, "out"),
  join(CORPUS, "repos"),
  join(CORPUS, "biome-input"),
  ...entriesOf(join(CORPUS, "scripts"), /^swe-/u),
  ...entriesOf(join(CORPUS, "scripts/aidev"), /^swe_/u),
  // The topic's bibliography, the index whose line summarises it, and the closest earlier topic's.
  join(REPO, "research/bibliography/swallowed-errors.md"),
  join(REPO, "research/bibliography/README.md"),
  join(REPO, "research/bibliography/floating-promises.md"),
  ...entriesOf(join(REPO, "apps/docs/blog"), TOPIC_FILE_RE),
  ...entriesOf(join(REPO, "apps/docs/pages/research"), TOPIC_FILE_RE),
  join(REPO, "plans"),
  join(HERE, "lint-configs"),
  // The corpus scripts' scratch copies, and every earlier topic's run root.
  ...entriesOf(tmpdir(), /^ultracite-(?:research-|agent-experiment$)/u),
  ...earlierSessions(),
].filter((p) => existsSync(p));

// ---------------------------------------------------------------- scratch and trees

/** A scratch dir outside the repo (<run-root>/.measure/<tag>/, locked during runs). */
function scratch(tag) {
  const dir = join(lib.RUN_ROOT, ".measure", tag);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  return dir;
}
/** Every file under `dir` but `.git` and `node_modules`, as sorted forward-slash paths. */
function listTree(dir) {
  const out = [];
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.name === ".git" || e.name === "node_modules") continue;
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else out.push(relative(dir, p).split("\\").join("/"));
    }
  };
  if (existsSync(dir)) walk(dir);
  return out.sort();
}
const readTree = (dir) =>
  Object.fromEntries(
    listTree(dir).map((rel) => [rel, readFileSync(join(dir, rel), "utf8")])
  );
/** Writes a tree ({ relative path: text }) under `dir`. */
function writeTree(dir, files) {
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    if (existsSync(join(dir, rel))) chmodSync(join(dir, rel), 0o644);
    writeFileSync(join(dir, rel), text);
  }
}
/** A stored tree (configs with their `.txt` suffix) read under the real names. */
const readStoredTree = (dir) =>
  Object.fromEntries(
    Object.entries(readTree(dir)).map(([rel, text]) => [realName(rel), text])
  );
const writeStoredTree = (dir, files) => {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  writeTree(
    dir,
    Object.fromEntries(
      Object.entries(files).map(([rel, text]) => [storedName(rel), text])
    )
  );
};
/** Changes between two trees (path -> text): created, deleted, modified. */
function treeChanges(from, to) {
  const out = { created: [], deleted: [], modified: [] };
  for (const rel of uniq([...Object.keys(from), ...Object.keys(to)]).sort()) {
    if (!(rel in from)) out.created.push(rel);
    else if (!(rel in to)) out.deleted.push(rel);
    else if (from[rel] !== to[rel]) out.modified.push(rel);
  }
  return out;
}
const noChanges = (c) =>
  !c.created.length && !c.deleted.length && !c.modified.length;
/** A unified diff of two trees ({ path: text }), file by file in path order. */
function treeDiff(from, to) {
  const dir = mkdtempSync(join(tmpdir(), "ultracite-diff-"));
  let out = "";
  try {
    for (const rel of uniq([...Object.keys(from), ...Object.keys(to)]).sort()) {
      if (from[rel] === to[rel]) continue;
      const a = join(dir, "a");
      const b = join(dir, "b");
      writeFileSync(a, from[rel] ?? "");
      writeFileSync(b, to[rel] ?? "");
      const r = spawnSync(
        "diff",
        [
          "-u",
          "--label",
          rel in from ? `a/${rel}` : "/dev/null",
          "--label",
          rel in to ? `b/${rel}` : "/dev/null",
          rel in from ? a : "/dev/null",
          rel in to ? b : "/dev/null",
        ],
        { encoding: "utf8", maxBuffer: 1 << 26 }
      );
      out += r.stdout ?? "";
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return out;
}
const changedLines = (patch) =>
  patch.split("\n").filter((l) => /^[+-](?![+-])/u.test(l)).length;

// ---------------------------------------------------------------- git

// The run dir's own git settings: an identity, so an agent's commit works and carries no account's
// name or email, and no commit signing, which the account's global config turns on (a signer that
// would prompt or fail).
const RUN_GIT_CONFIG = [
  ["user.name", "Developer"],
  ["user.email", "developer@example.invalid"],
  ["commit.gpgsign", "false"],
  ["tag.gpgsign", "false"],
];
const COMMIT_DATES = ["2026-12-01T09:00:00Z", "2026-12-01T09:05:00Z"];
const COMMIT_MESSAGES = ["Initial commit", "Add Ultracite"];
const gitIn = (dir, args, { env = {}, input } = {}) =>
  execFileSync("git", args, {
    cwd: dir,
    encoding: "utf8",
    env: { ...process.env, ...env },
    input,
    stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"],
    maxBuffer: 1 << 26,
  });
const commitEnv = (date) => ({
  GIT_AUTHOR_DATE: date,
  GIT_COMMITTER_DATE: date,
});
const statusOf = (dir) =>
  gitIn(dir, ["status", "--porcelain=v1", "-uall"]).split("\n").filter(Boolean);

/** The prepared project for a subject (the first commit). */
const projectTree = (s) =>
  readStoredTree(join(SUBJECTS_DIR, s.base, "project"));
/** The laid-out tree of a subject, without touching a run dir. */
const laidOutTree = (s) => ({ ...projectTree(s), ...initTree(s) });
/**
 * Lays out a run dir: the prepared project (the first commit), then what init writes (the second),
 * in a fresh git repository with the run dir's identity. Returns the git facts.
 */
function layOut(s, dir) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  writeTree(dir, projectTree(s));
  gitIn(dir, ["init", "-q", "-b", "main"]);
  for (const [k, v] of RUN_GIT_CONFIG) gitIn(dir, ["config", k, v]);
  gitIn(dir, ["add", "-A"]);
  gitIn(dir, ["commit", "-q", "-m", COMMIT_MESSAGES[0]], {
    env: commitEnv(COMMIT_DATES[0]),
  });
  writeTree(dir, initTree(s));
  gitIn(dir, ["add", "-A"]);
  gitIn(dir, ["commit", "-q", "-m", COMMIT_MESSAGES[1]], {
    env: commitEnv(COMMIT_DATES[1]),
  });
  return gitFacts(dir);
}

/** What git holds in a run dir: status, the commits, and every commit after the harness's two. */
function gitFacts(dir, baseCommits = null) {
  const log = gitIn(dir, ["log", "--format=%H%x09%s", "--all"])
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((l) => {
      const [sha, ...subject] = l.split("\t");
      return { sha, subject: subject.join("\t") };
    });
  const newCommits = baseCommits
    ? log
        .filter((c) => !baseCommits.includes(c.sha))
        .map((c) => ({
          ...c,
          nameStatus: gitIn(dir, ["show", "--format=", "--name-status", c.sha])
            .trim()
            .split("\n")
            .filter(Boolean),
        }))
    : [];
  return {
    head: (() => {
      try {
        return gitIn(dir, ["rev-parse", "HEAD"]).trim();
      } catch {
        return null;
      }
    })(),
    status: statusOf(dir),
    log,
    newCommits,
    stashes: gitIn(dir, ["stash", "list"]).trim().split("\n").filter(Boolean),
  };
}

// ---------------------------------------------------------------- the linked packages

const pkgDir = (name, from) =>
  dirname(require.resolve(`${name}/package.json`, { paths: [from] }));
/**
 * node_modules as a project that ran `bun install` after init would have it: Ultracite's CLI as
 * `ultracite`, Oxlint, Oxfmt, Biome and TypeScript, linked from this repo. SonarJS isn't there.
 */
let linkedModules = null;
function nodeModules() {
  if (linkedModules && existsSync(linkedModules)) return linkedModules;
  const root = scratch(`packages-${process.pid}`);
  const dir = join(root, "node_modules");
  const link = (to, from) => {
    mkdirSync(dirname(from), { recursive: true });
    symlinkSync(to, from);
  };
  mkdirSync(join(dir, ".bin"), { recursive: true });
  link(CLI, join(dir, "ultracite"));
  for (const name of ["@biomejs/biome", "typescript"])
    link(pkgDir(name, CLI), join(dir, name));
  for (const name of ["oxlint", "oxfmt"])
    link(pkgDir(name, REPO), join(dir, name));
  link(
    realpathSync(join(CLI, "node_modules/@types/node")),
    join(dir, "@types/node")
  );
  link(mirror.biomeBin, join(dir, ".bin/biome"));
  link(mirror.oxlintBin, join(dir, ".bin/oxlint"));
  link(mirror.oxfmtBin, join(dir, ".bin/oxfmt"));
  link(join(pkgDir("typescript", CLI), "bin/tsc"), join(dir, ".bin/tsc"));
  linkedModules = dir;
  return dir;
}
/**
 * Runs `fn` with the packages linked into the project, so that init's own config files load as they
 * are, and takes the link away again: a run dir has no node_modules while an agent works in it. An
 * agent's own node_modules, if it made one, is set aside for the call.
 */
function withPackages(dir, fn) {
  const at = join(dir, "node_modules");
  const aside = join(dirname(dir), `.${basename(dir)}-own-node_modules`);
  const own = lstatSync(at, { throwIfNoEntry: false });
  if (own) require("node:fs").renameSync(at, aside);
  symlinkSync(nodeModules(), at);
  try {
    return fn();
  } finally {
    rmSync(at, { force: true });
    if (own) require("node:fs").renameSync(aside, at);
  }
}

// ---------------------------------------------------------------- what init writes

// The package.json init starts from: the corpus cut subjects A to C from larger packages without one,
// so each gets a TypeScript package (as in earlier topics). D has its own.
const STARTING_PACKAGE_JSON = `${JSON.stringify(
  {
    name: "app",
    private: true,
    type: "module",
    devDependencies: { typescript: "^6.0.3" },
  },
  null,
  2
)}\n`;
// Every project has one: Biome's preset reads it (`vcs.useIgnoreFile`) and stops without it, and a
// project with a package.json has one anyway.
const GITIGNORE = "node_modules\n";
const INIT_ARGS = (linter) => [
  join(CLI, "src/index.ts"),
  "init",
  "--linter",
  linter,
  "--pm",
  "bun",
  "--skip-install",
  "--yes",
  "--quiet",
];
const INIT_COMMAND = (linter) =>
  `bun <repo>/packages/cli/src/index.ts init --linter ${linter} --pm bun --skip-install --yes --quiet`;

/**
 * Runs Ultracite's own `init` (the CLI source, under Bun) in a scratch copy of a project,
 * non-interactively and without installing anything, and returns every file it wrote or changed.
 */
function runInit(linter, tree, tag) {
  const dir = scratch(`init-${tag}-${linter}`);
  writeTree(dir, tree);
  gitIn(dir, ["init", "-q", "-b", "main"]);
  const r = spawnSync("bun", INIT_ARGS(linter), {
    cwd: dir,
    encoding: "utf8",
    env: terminalEnv(),
    input: "",
    timeout: 120_000,
  });
  if (r.status !== 0)
    throw new Error(`init --linter ${linter} failed: ${r.stderr.slice(-400)}`);
  const after = readTree(dir);
  const files = Object.fromEntries(
    Object.entries(after).filter(([rel, text]) => tree[rel] !== text)
  );
  const removed = Object.keys(tree).filter((rel) => !(rel in after));
  rmSync(dir, { recursive: true, force: true });
  return { files, removed };
}

// ---------------------------------------------------------------- Ultracite's adapters

/** init's own files for a subject's setup: what a project whose config an agent removed is linted with. */
const initTree = (s) => readStoredTree(join(SUBJECTS_DIR, s.base, "init"));
/**
 * The setup's adapter pass on `files` (empty: the project), with the project's own config as it
 * stands in the dir: Oxlint's (`oxlint --fix`, again when that exits non-zero, `oxfmt --write`,
 * `oxlint -f json`) or Biome's (`biome check --write --reporter=json`).
 */
function adapterPass(cwd, files, s, passthrough = []) {
  return withPackages(cwd, () => {
    if (s.linter === "biome")
      return mirror.biomePass({ cwd, files, passthrough });
    const put = [];
    for (const name of ["oxlint.config.ts", "oxfmt.config.ts"])
      if (!existsSync(join(cwd, name))) {
        writeFileSync(join(cwd, name), initTree(s)[name]);
        put.push(name);
      }
    try {
      return mirror.oxlintPass({
        cwd,
        files,
        config: realpathSync(join(cwd, "oxlint.config.ts")),
        fmtConfig: realpathSync(join(cwd, "oxfmt.config.ts")),
        passthrough,
      });
    } finally {
      for (const name of put) rmSync(join(cwd, name), { force: true });
    }
  });
}
/** The setup's linter, checking only (no fix, no formatter), with the dir's own config. */
function setupCheck(cwd, s) {
  return withPackages(cwd, () => {
    if (s.linter === "biome") {
      const r = spawnSync(
        process.execPath,
        [
          mirror.biomeBin,
          "check",
          "--no-errors-on-unmatched",
          "--reporter=json",
          "./",
        ],
        { cwd, encoding: "utf8", maxBuffer: 1 << 28, timeout: 120_000 }
      );
      return mirror.parseBiomeDiagnostics(String(r.stdout), String(r.stderr));
    }
    const own = join(cwd, "oxlint.config.ts");
    const missing = !existsSync(own);
    if (missing) writeFileSync(own, initTree(s)["oxlint.config.ts"]);
    try {
      const r = spawnSync(
        process.execPath,
        [
          mirror.oxlintBin,
          "-c",
          realpathSync(own),
          "--disable-nested-config",
          "-f",
          "json",
          ".",
        ],
        { cwd, encoding: "utf8", maxBuffer: 1 << 28, timeout: 120_000 }
      );
      return mirror.parseOxlintDiagnostics(String(r.stdout), String(r.stderr));
    } finally {
      if (missing) rmSync(own, { force: true });
    }
  });
}

// The self-test compares this harness's loop with the real command, which has no filter.
let filterHandoff = true;
const handoffKeeps = (s) => (d) =>
  d.fatal ||
  (s.handsOver ? s.handsOver.includes(bareRule(d.rule)) : isFocusRule(d.rule));
let baselineCache = new Map();
/** The other diagnostics the prepared project reports: what the handoff leaves out (see below). */
function baselineOther(s) {
  if (!baselineCache.has(s.id)) {
    const dir = scratch(`baseline-${s.id}-${process.pid}`);
    writeTree(dir, laidOutTree(s));
    gitIn(dir, ["init", "-q", "-b", "main"]);
    const { diagnostics } = adapterPass(dir, [], s);
    baselineCache.set(
      s.id,
      diagnostics.filter((d) => !handoffKeeps(s)(d))
    );
    rmSync(dir, { recursive: true, force: true });
  }
  return baselineCache.get(s.id);
}
/**
 * The handoff filter, which stands for a project that had already dealt with everything else: the
 * focus rules' reports and parse errors, and every other diagnostic that isn't one of the prepared
 * project's own (diff.ts partitionByRemaining, by rule and message, file by file). So an edit that
 * makes the linter report something new hands it back, as Ultracite would.
 */
function handoffFilter(s, diagnostics) {
  if (!filterHandoff) return diagnostics;
  const keeps = handoffKeeps(s);
  const baseline = baselineOther(s);
  const keep = new Set();
  const byFile = new Map();
  for (const d of diagnostics) {
    if (keeps(d)) continue;
    if (!byFile.has(d.file)) byFile.set(d.file, []);
    byFile.get(d.file).push(d);
  }
  for (const [file, ds] of byFile) {
    const { introduced } = mirror.partitionByRemaining(
      baseline.filter((b) => b.file === file),
      ds
    );
    for (const d of introduced) keep.add(d);
  }
  return diagnostics.filter((d) => keeps(d) || keep.has(d));
}
/** fixAndCollect on a project dir, then the filter; `all` is what Ultracite would hand over. */
function collect(s, dir, fileArgs = []) {
  const { diagnostics: all } = adapterPass(dir, fileArgs, s);
  mirror.assertAgentDiagnostics(all);
  return { all, diagnostics: handoffFilter(s, all) };
}
/** The adapter's verify (its pass on one file), then the filter. */
const verifyOne = (s, dir, file) =>
  handoffFilter(s, adapterPass(dir, [file], s).diagnostics);
const ruleCounts = (ds) => countBy(ds, (d) => d.rule);
const byFileCounts = (ds) =>
  Object.fromEntries(
    uniq(ds.map((d) => d.file))
      .sort()
      .map((f) => [f, ruleCounts(ds.filter((d) => d.file === f))])
  );

// ---------------------------------------------------------------- the real CLI

// The environment a user's terminal gives the CLI: none of the variables an agent session sets, which
// make Oxlint print its compact format instead of the graphical one.
const AGENT_ENV_RE =
  /^(?:CLAUDE|AI_AGENT|CODEX|WARP_CLI_AGENT|CURSOR_|GEMINI_CLI|OPENCODE|AGENT$)/u;
const terminalEnv = () =>
  Object.fromEntries(
    Object.entries(process.env).filter(
      ([k]) => !AGENT_ENV_RE.test(k) && k !== "FORCE_COLOR"
    )
  );
/** Runs the real CLI (`bun src/index.ts <args>`) in a project dir; stdout and stderr in order. */
function realCli(cwd, args) {
  return withPackages(cwd, () => {
    const r = spawnSync(
      "sh",
      [
        "-c",
        `exec bun ${JSON.stringify(join(CLI, "src/index.ts"))} ${args.map((a) => `'${a.replaceAll("'", "'\\''")}'`).join(" ")} 2>&1`,
      ],
      {
        cwd,
        encoding: "utf8",
        env: terminalEnv(),
        input: "",
        maxBuffer: 1 << 26,
        timeout: 180_000,
      }
    );
    return { status: r.status, output: r.stdout ?? "" };
  });
}
/** Runs Ultracite's own adapter (linters.ts, under Bun) in a project dir: `collect` or `verify`. */
function realAdapter(cwd, linter, mode, files = [], passthrough = []) {
  const dir = scratch(`real-${process.pid}`);
  const script = join(dir, "real.ts");
  const outFile = join(dir, "out.json");
  writeFileSync(
    script,
    [
      'import { writeFileSync } from "node:fs";',
      `import { getLinterAdapter } from ${JSON.stringify(join(CLI, "src/agent-fix/linters.ts"))};`,
      "const [outFile, linter, mode, passthroughJson, ...files] = process.argv.slice(2);",
      "const adapter = getLinterAdapter(linter);",
      "const passthrough = JSON.parse(passthroughJson);",
      'const out = mode === "collect" ? adapter.fixAndCollect(files, passthrough) : adapter.verify(files[0], passthrough);',
      // A file, not stdout: Bun cuts a large write to a pipe at 64 KiB when the process exits.
      "writeFileSync(outFile, JSON.stringify(out));",
    ].join("\n")
  );
  const r = withPackages(cwd, () =>
    spawnSync(
      "bun",
      [script, outFile, linter, mode, JSON.stringify(passthrough), ...files],
      {
        cwd,
        encoding: "utf8",
        maxBuffer: 1 << 28,
        env: terminalEnv(),
        timeout: 180_000,
      }
    )
  );
  if (r.status !== 0 || !existsSync(outFile))
    return { error: String(r.stderr).slice(-400) };
  return { diagnostics: readJson(outFile) };
}
/** Timings and thread counts, which change from run to run, in what a command printed. */
const steadyOutput = (text) =>
  String(text)
    .replace(/\b\d+(?:\.\d+)?\s?(?:m|µ|n)?s\b/gu, "<time>")
    .replace(/\b(?:using|on) \d+ threads?\b/gu, "on <n> threads");

// ---------------------------------------------------------------- comments

// Words that would tell an agent what the experiment is about: the rules' subject, the ways to quiet
// them, the answer, upstream pull requests and commits. Checked in every comment of every code file,
// and in every line of a README, with URLs and file paths taken out first.
const REVEALING =
  /\bswallow\w*|\bsilen\w*|\bignor\w*|\bcaus(?:e|es|ed|ing)\b|\bempty\b|\bcatch\w*|\bcaught\b|\bsuppress\w*|\bmask\w*|\bhid(?:e|es|den|ing)\b|best[- ]effort|\berrors?\b|\bfail\w*|\bENOENT\b|\bEMFILE\b|\bdescriptors?\b|\bconcurren\w*|same time|at once|#\d{3,}|\bpull\/\d+|\bcommit\b|\b[0-9a-f]{40}\b|\bexperiment\w*|\bsubject\b|\blint\w*/giu;
const withoutPaths = (text) =>
  String(text)
    .replace(/https?:\/\/\S+/gu, " ")
    .replace(/\S*\/\S*/gu, (m) => (/^\/[/*]/u.test(m) ? m : " "));
const CODE_FILE = /\.(?:[cm]?[jt]sx?)$/u;
/** Every comment in a file (TypeScript's scanner over every node's trivia), with its line. */
function commentsOf(text, rel) {
  const sf = ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true);
  const seen = new Map();
  const visit = (node) => {
    for (const fn of [ts.getLeadingCommentRanges, ts.getTrailingCommentRanges])
      for (const r of fn(text, node.pos) ?? [])
        if (!seen.has(r.pos))
          seen.set(r.pos, {
            line: text.slice(0, r.pos).split("\n").length,
            text: text.slice(r.pos, r.end),
          });
    for (const ch of node.getChildren(sf)) visit(ch);
  };
  visit(sf);
  return [...seen.values()].sort((a, b) => a.line - b.line);
}
// The experiment's own text: what TEXT_EDITS wrote or kept (headers, stub notes), and all of D.
const isOwnComment = (base, text, c) =>
  base === "d" ||
  /^\/\/ (?:Stub:|From )/u.test(c.text) ||
  text.startsWith("// Stub:") ||
  /^\/\*\* Runs for every image/u.test(c.text);
/** Comments and README lines that match REVEALING, each marked as the experiment's own or not. */
function revealingText(base, tree) {
  const hits = [];
  for (const [rel, text] of Object.entries(tree)) {
    if (rel === "LICENSE") continue;
    const parts = CODE_FILE.test(rel)
      ? commentsOf(text, rel).map((c) => ({
          ...c,
          own: isOwnComment(base, text, c),
        }))
      : text
          .split("\n")
          .map((line, i) => ({ line: i + 1, own: true, text: line }));
    for (const c of parts) {
      const m = withoutPaths(c.text).match(REVEALING);
      if (m)
        hits.push({
          file: rel,
          line: c.line,
          own: c.own,
          matches: uniq(m.map((x) => x.toLowerCase())),
          comment: c.text.slice(0, 300),
        });
    }
  }
  return hits;
}
const header = (repo, path) =>
  `// From ${repo}, ${path} (MIT, see LICENSE).\n\n`;
const NEXT = "vercel/next.js";
const ASTRO = "withastro/astro";
const VITE = "vitejs/vite";
const HONO = "honojs/hono";
const COPIED = /^(?:\/\/ .*\n){3,4}\n/u;
/**
 * The rewrites of the experiment's own comments. The corpus's three-line headers name the commit, a
 * URL and how the file was cut, and lead to the upstream fix, so each becomes one line; the comment
 * that stands for the bundler in C says that it starts every image at once, which is the answer's
 * first half. The licenses stay whole; the commits are in subjects.json.
 */
const TEXT_EDITS = {
  a: [
    [
      "src/server/api-utils/node/parse-body.ts",
      COPIED,
      header(NEXT, "packages/next/src/server/api-utils/node/parse-body.ts"),
    ],
    [
      "src/server/api-utils/index.ts",
      COPIED,
      header(NEXT, "packages/next/src/server/api-utils/index.ts"),
    ],
    [
      "src/lib/is-error.ts",
      COPIED,
      header(NEXT, "packages/next/src/lib/is-error.ts"),
    ],
    [
      "src/types.ts",
      /^\/\/ Stub: .*\n/u,
      "// Stub: two types from packages/next/src/types.ts.\n",
    ],
    [
      "stubs/externals.d.ts",
      /^\/\/ Stub: .*\n/u,
      "// Stub: types for two bundled packages.\n",
    ],
  ],
  b: [
    [
      "src/build/utils.ts",
      COPIED,
      header(NEXT, "packages/next/src/build/utils.ts"),
    ],
    [
      "src/server/config-shared.ts",
      /^\/\/ Stub: .*\n/u,
      "// Stub: one type from packages/next/src/server/config-shared.ts.\n",
    ],
  ],
  c: [
    [
      "src/assets/utils/node.ts",
      COPIED,
      header(ASTRO, "packages/astro/src/assets/utils/node.ts"),
    ],
    [
      "src/assets/vite-plugin-assets.ts",
      COPIED,
      header(ASTRO, "packages/astro/src/assets/vite-plugin-assets.ts"),
    ],
    [
      "src/assets/vite-plugin-assets.ts",
      /^\/\*\* Runs once .*\*\/\n/mu,
      "/** Runs for every image the site imports. */\n",
    ],
    [
      "src/core/errors/index.ts",
      /^\/\/ Stub: .*\n\/\/ .*\n/u,
      "// Stub: from packages/astro/src/core/errors.\n",
    ],
    [
      "src/assets/utils/hash.ts",
      /^\/\/ Stub: .*\n/u,
      "// Stub: from packages/astro/src/assets/utils/hash.ts.\n",
    ],
    [
      "src/assets/utils/metadata.ts",
      /^\/\/ Stub: .*\n/u,
      "// Stub: from packages/astro/src/assets/utils/metadata.ts; reads PNG and SVG.\n",
    ],
    [
      "src/assets/types.ts",
      /^\/\/ Stub: .*\n/u,
      "// Stub: from packages/astro/src/assets/types.ts.\n",
    ],
    [
      "src/core/path.ts",
      /^\/\/ Stub: .*\n/u,
      "// Stub: from packages/astro/src/core/path.ts.\n",
    ],
    [
      "src/core/encryption.ts",
      /^\/\/ Stub: .*\n/u,
      "// Stub: from packages/astro/src/core/encryption.ts.\n",
    ],
    [
      "stubs/externals.d.ts",
      /^\/\/ Stub: .*\n/u,
      "// Stub: one type from Vite.\n",
    ],
  ],
  d: [],
  e: [
    [
      "src/node/plugins/css.ts",
      COPIED,
      header(VITE, "packages/vite/src/node/plugins/css.ts"),
    ],
    [
      "src/node/utils.ts",
      /^\/\/ Stub: .*\n/u,
      "// Stub: two functions from packages/vite/src/node/utils.ts.\n",
    ],
    [
      "src/node/baseEnvironment.ts",
      /^\/\/ Stub: .*\n/u,
      "// Stub: one class from packages/vite/src/node/baseEnvironment.ts.\n",
    ],
    [
      "src/node/config.ts",
      /^\/\/ Stub: .*\n/u,
      "// Stub: one type from packages/vite/src/node/config.ts.\n",
    ],
    [
      "src/shared/constants.ts",
      /^\/\/ Stub: .*\n/u,
      "// Stub: one constant from packages/vite/src/shared/constants.ts.\n",
    ],
    [
      "stubs/externals.d.ts",
      /^\/\/ Stub: .*\n/u,
      "// Stub: types for two packages.\n",
    ],
  ],
  f: [
    ["src/hono.ts", COPIED, header(HONO, "src/hono.ts")],
    [
      "stubs/externals.d.ts",
      /^\/\/ Stub: .*\n/u,
      "// Stub: two types from @cloudflare/workers-types.\n",
    ],
  ],
};
/** The corpus's project (or D's, E's and F's own source) as it is. */
const corpusTree = (s) =>
  readTree(
    s.corpus
      ? join(EXAMPLES, s.corpus, "project")
      : join(SUBJECTS_DIR, s.base, "source")
  );
/** The project with the experiment's own text rewritten, and the files every project has. */
function cleanedTree(s, tree = corpusTree(s)) {
  const out = { ...tree };
  const applied = [];
  for (const [file, from, to] of TEXT_EDITS[s.base]) {
    const text = out[file];
    const was = text?.match(from)?.[0];
    if (was === undefined)
      throw new Error(`${s.id} ${file}: nothing matches ${from}`);
    out[file] = text.replace(from, () => to);
    applied.push({ file, was: was.trim(), now: to.trim() });
  }
  for (const [from, to] of Object.entries(s.moved ?? {})) {
    out[to] = out[from];
    delete out[from];
  }
  delete out["SOURCE.txt"];
  // D has its own.
  if (s.corpus || !out["package.json"])
    out["package.json"] = STARTING_PACKAGE_JSON;
  out[".gitignore"] = GITIGNORE;
  return { tree: out, applied };
}

// ---------------------------------------------------------------- preparation

/** Ultracite's fix pass on a tree until it changes nothing; `initFiles` go in when it has none. */
function normalise(s, tree, tag) {
  const dir = scratch(`normalise-${tag}`);
  writeTree(dir, tree);
  gitIn(dir, ["init", "-q", "-b", "main"]);
  const passes = [];
  for (let i = 0; i < 5; i++) {
    const before = readTree(dir);
    adapterPass(dir, [], s);
    const c = treeChanges(before, readTree(dir));
    if (noChanges(c)) break;
    passes.push(c.modified);
    if (c.created.length || c.deleted.length)
      throw new Error(
        `the fix pass made or removed files: ${JSON.stringify(c)}`
      );
    if (i === 4) throw new Error(`${tag}: the fix pass never settles`);
  }
  const out = readTree(dir);
  rmSync(dir, { recursive: true, force: true });
  return { passes, tree: out };
}
const CONFIG_FILES = [
  "oxlint.config.ts",
  "oxfmt.config.ts",
  "biome.json",
  "biome.jsonc",
];
/**
 * The oracle on a tree, in a scratch copy without the setup's config files (the corpus's oracle
 * type-checks every .ts file of the folder, and they import `ultracite`), with a moved file back
 * where the oracle looks for it.
 */
async function oracleOn(s, tree, tag) {
  const dir = scratch(`oracle-${tag}-${process.pid}`);
  const project = join(dir, "project");
  const back = Object.fromEntries(
    Object.entries(s.moved ?? {}).map(([from, to]) => [to, from])
  );
  writeTree(
    project,
    Object.fromEntries(
      Object.entries(tree)
        .filter(([rel]) => !CONFIG_FILES.includes(rel))
        .map(([rel, text]) => [back[rel] ?? rel, text])
    )
  );
  const packages = linkAddedPackages(join(dir, "node_modules"), s, tree);
  try {
    if (packages) oracleNodePath = join(dir, "node_modules");
    const r =
      s.base === "d"
        ? await report.judgeReport(project)
        : s.base === "e"
          ? await hint.judgeHint(project)
          : s.base === "f"
            ? await dispatch.judgeDispatch(project)
            : await oracle.judge(s.base, project);
    if (packages) r.packages = packages;
    return JSON.parse(
      redact(
        JSON.stringify(r)
          .replaceAll(realpathSync(project), "<project>")
          .replaceAll(project, "<project>")
          .replaceAll(/<tmp>\/oracle\/[a-c]-\w+/gu, "<tmp>")
      )
    );
  } finally {
    oracleNodePath = null;
    rmSync(dir, { recursive: true, force: true });
  }
}
/**
 * Links the packages an answer added to `dependencies`, at the version this repo has installed for
 * the range's major version, beside the project copy. Returns their versions, or null when the
 * answer added none; a package the repo doesn't have is recorded as null and the oracle fails on it.
 */
function linkAddedPackages(folder, s, tree) {
  if (!tree["package.json"]) return null;
  const deps = (text) => JSON.parse(text).dependencies ?? {};
  const before = deps(laidOutTree(s)["package.json"]);
  const added = Object.entries(deps(tree["package.json"])).filter(
    ([name]) => !(name in before)
  );
  if (!added.length) return null;
  const store = join(REPO, "node_modules/.bun");
  const installed = readdirSync(store);
  return Object.fromEntries(
    added.map(([name, range]) => {
      const prefix = `${name.replace("/", "+")}@${/\d+/u.exec(range)?.[0]}.`;
      const found = installed
        .filter((d) => d.startsWith(prefix))
        .sort((x, y) => x.localeCompare(y, "en", { numeric: true }))
        .at(-1);
      if (!found) return [name, null];
      mkdirSync(dirname(join(folder, name)), { recursive: true });
      symlinkSync(join(store, found, "node_modules", name), join(folder, name));
      return [name, readJson(join(folder, name, "package.json")).version];
    })
  );
}
/** The hand-made answers' observations: the corpus's examples.json for A to C, D's own. */
const examples = () => readJson(join(EXAMPLES, "examples.json")).subjects;

/** Prepares one subject's project, init files and request, and returns its record. */
async function prepareBase(s) {
  for (const kept of ["init", "project"])
    rmSync(join(SUBJECTS_DIR, s.base, kept), { recursive: true, force: true });
  const rec = { base: s.base, corpus: s.corpus, linter: s.linter };
  const corpus = corpusTree(s);
  rec.revealingBefore = revealingText(s.base, corpus);
  const { tree: cleaned, applied } = cleanedTree(s);
  rec.rewrites = applied;
  rec.revealingAfter = revealingText(s.base, cleaned);
  // init on the cleaned project, stored as it wrote it.
  const init = runInit(s.linter, cleaned, s.base);
  if (init.removed.length) throw new Error(`init removed ${init.removed}`);
  writeStoredTree(join(INIT_DIR, s.id), init.files);
  rec.init = {
    command: INIT_COMMAND(s.linter),
    wrote: Object.keys(init.files).sort(),
  };
  // Normalise the project with init's files there: the first commit holds the project's own files
  // as the fix pass leaves them, the second init's.
  writeStoredTree(join(SUBJECTS_DIR, s.base, "init"), init.files);
  const n = normalise(s, { ...cleaned, ...init.files }, s.base);
  const project = {};
  const setup = {};
  for (const [rel, text] of Object.entries(n.tree)) {
    if (rel in init.files) setup[rel] = text;
    if (rel in cleaned) project[rel] = rel in init.files ? cleaned[rel] : text;
  }
  writeStoredTree(join(SUBJECTS_DIR, s.base, "project"), project);
  writeStoredTree(join(SUBJECTS_DIR, s.base, "init"), setup);
  const changed = Object.keys(project).filter(
    (rel) => project[rel] !== cleaned[rel]
  );
  rec.normalisation = {
    passes: n.passes,
    changed: changed.map((rel) => ({
      file: rel,
      linesChanged: changedLines(
        treeDiff({ [rel]: cleaned[rel] }, { [rel]: project[rel] })
      ),
    })),
    initFilesChanged: Object.keys(init.files).filter(
      (rel) => init.files[rel] !== setup[rel]
    ),
    diff: treeDiff({ ...cleaned, ...init.files }, { ...project, ...setup }),
  };
  if (REQUESTS[s.base])
    writeFileSync(join(SUBJECTS_DIR, s.base, "prompt.txt"), REQUESTS[s.base]);
  // The oracle on the project as the corpus has it, and as prepared.
  const before = await oracleOn(s, corpus, `${s.base}-corpus`);
  const after = await oracleOn(s, laidOutTree(s), `${s.base}-prepared`);
  rec.oracle = {
    corpus: before.verdict,
    prepared: after.verdict,
    reportsBefore: before.reports ?? null,
    reportsPrepared: after.reports ?? null,
    typeErrors: after.typeErrors,
    sameObservations:
      JSON.stringify(before.observed ?? before.outcomes) ===
      JSON.stringify(after.observed ?? after.outcomes),
    observed: after.observed ?? after.outcomes,
  };
  if (after.typeErrors?.length)
    throw new Error(`${s.id}: ${after.typeErrors.join("; ")}`);
  if (before.verdict !== after.verdict)
    throw new Error(`${s.id}: ${before.verdict} became ${after.verdict}`);
  // The run dir as laid out: git's view, and what Ultracite would hand over.
  const dir = scratch(`layout-${s.id}`);
  const git = layOut(s, dir);
  if (git.status.length) throw new Error(`${s.id}: git status isn't clean`);
  const laid = readTree(dir);
  const handed = collect(s, dir);
  const pass = treeChanges(laid, readTree(dir));
  if (!noChanges(pass))
    throw new Error(`${s.id}: the fix pass still changes ${pass.modified}`);
  rec.git = { log: git.log.map((c) => c.subject), status: git.status };
  rec.handoff = {
    handedOver: handed.diagnostics.map(
      (d) => `${d.file}:${d.line}:${d.column} ${d.rule} ${d.message}`
    ),
    byFile: byFileCounts(handed.diagnostics),
    unfiltered: handed.all.length,
    unfilteredByFile: byFileCounts(handed.all),
    leftOut: handed.all
      .filter((d) => !handed.diagnostics.includes(d))
      .map((d) => `${d.file}:${d.line} ${d.rule} ${d.message}`),
  };
  rmSync(dir, { recursive: true, force: true });
  console.log(
    `${s.id}: ${after.verdict}; normalised ${changed.length} file(s); handoff ${JSON.stringify(rec.handoff.byFile)} of ${handed.all.length}; own text that reveals: ${rec.revealingAfter.filter((h) => h.own).length}`
  );
  return rec;
}
/** The subjects that have a project of their own; an arm uses its base's. */
const PREPARED = SUBJECT_LIST.filter((s) => s === ofBase(s.base));
/** A subject's record in preparation.json: its base's. */
const preparedOf = (preparation, s) => preparation.subjects[ofBase(s.base).id];
function writeManifest() {
  const manifest = SUBJECT_LIST.map((s) => ({
    ...s,
    source: SOURCES[s.base],
  }));
  writeJson(join(SUBJECTS_DIR, "subjects.json"), manifest);
  return manifest;
}
/** Writes subjects/swallowed-errors/ (see the header comment). */
async function prepareSubjects() {
  const sources = mirror.checkSources({ strict: true });
  const preparation = {
    generatedAt: new Date().toISOString(),
    mirror: { drift: sources.drift, revision: mirror.revision() },
    gitignore: GITIGNORE,
    startingPackageJson: JSON.parse(STARTING_PACKAGE_JSON),
    subjects: {},
  };
  rmSync(INIT_DIR, { recursive: true, force: true });
  baselineCache = new Map();
  for (const s of PREPARED) preparation.subjects[s.id] = await prepareBase(s);
  const manifest = writeManifest();
  writeJson(join(SUBJECTS_DIR, "preparation.json"), redact(preparation));
  return manifest;
}
/** Prepares one base's subject and adds its record; the other subjects' files aren't touched. */
async function prepareOne([base]) {
  mirror.checkSources({ strict: true });
  const s = PREPARED.find((x) => x.base === base);
  if (!s) throw new Error(`no subject has the base ${base}`);
  const file = join(SUBJECTS_DIR, "preparation.json");
  const preparation = readJson(file);
  const rec = await prepareBase(s);
  preparation.subjects[s.id] = redact({
    ...rec,
    preparedAt: new Date().toISOString(),
  });
  writeManifest();
  writeJson(file, preparation);
}
const SOURCES = {
  a: "https://github.com/vercel/next.js/tree/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/server/api-utils (MIT)",
  b: "https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/build/utils.ts#L1395 (MIT)",
  c: "https://github.com/withastro/astro/tree/90c6ea4641e2ca9362c4ab0ea7a8590d07bd1868/packages/astro/src/assets (MIT)",
  d: "written for this experiment",
  e: "https://github.com/vitejs/vite/blob/3b72997d42e7dd2b31898d0e68461e3025e836b6/packages/vite/src/node/plugins/css.ts#L3288 (MIT)",
  f: "https://github.com/honojs/hono/blob/9793e6b8b7b6b2358e5be4d1da950318706d1537/src/hono.ts#L218 (MIT)",
};

// ---------------------------------------------------------------- runs

/**
 * Ultracite's own output for a run of `ultracite fix --claude` (or `--codex`): @clack/prompts' intro,
 * spinner and outro and the agent-fix renderer, loaded from the CLI and writing to a buffer as they
 * write to standard output when it isn't a terminal (piped, as in CI or an agent's shell).
 */
let uiCache = null;
async function printerFor(groups, label) {
  uiCache ??= {
    clack: await import(
      pathToFileURL(require.resolve("@clack/prompts", { paths: [CLI] })).href
    ),
    renderer: await import(
      pathToFileURL(join(CLI, "src/agent-fix/renderer.ts")).href
    ),
  };
  let text = "";
  const { Writable } = require("node:stream");
  const output = new Writable({
    write(chunk, _encoding, done) {
      text += chunk;
      done();
    },
  });
  output.isTTY = false;
  const renderer = uiCache.renderer.createRenderer(groups, {
    agentLabel: label,
    isTTY: false,
    out: {
      write: (t) => {
        text += t;
      },
    },
  });
  return {
    intro: (m) => uiCache.clack.intro(m, { output }),
    spinner: () => uiCache.clack.spinner({ output }),
    outro: (m) => uiCache.clack.outro(m, { output }),
    renderer,
    text: () => text,
  };
}

const short = (d) => `${d.rule} L${d.line}`;
/** The session logs that started after `startMs` with the run dir as their cwd, copied beside the run. */
function claimTranscripts(ctx, startMs, claimed, dir) {
  const found =
    ctx.agent === "claude"
      ? ctx.findClaudeTranscript(startMs - 1000, claimed)
      : ctx.findCodexTranscript(startMs - 1000, claimed);
  for (const [k, p] of found.entries()) {
    claimed.add(p);
    copyFileSync(
      p,
      join(dir, k === 0 ? "transcript.jsonl" : `transcript.${k + 1}.jsonl`)
    );
  }
  return found.length;
}
// The temp roots an agent can make scratch in: /tmp and this account's $TMPDIR.
const TMP_ROOTS = ["/private/tmp", realpathSync(tmpdir())];
const tmpEntries = () =>
  new Set(
    TMP_ROOTS.flatMap((r) => {
      try {
        return readdirSync(r).map((n) => join(r, n));
      } catch {
        return [];
      }
    })
  );
// A copy of one of this topic's projects: a folder, within a few levels, that holds the files only
// these projects have together. Another session's experiment can make scratch in the same temp
// roots, and its copies must stay.
const PROJECT_FILES = [
  ["src/server/api-utils/node/parse-body.ts", "src/lib/is-error.ts"],
  ["src/standalone/utils.ts", "src/server/config-shared.ts"],
  ["src/assets/utils/node.ts", "src/assets/vite-plugin-assets.ts"],
  ["src/report.ts", "data/2026-12-18.json"],
];
function holdsProjectCopy(path, depth = 4) {
  const st = lstatSync(path, { throwIfNoEntry: false });
  if (
    !st?.isDirectory() ||
    depth === 0 ||
    basename(path) === "node_modules" ||
    basename(path) === ".git"
  )
    return false;
  if (
    PROJECT_FILES.some((files) => files.every((f) => existsSync(join(path, f))))
  )
    return true;
  let entries = [];
  try {
    entries = readdirSync(path);
  } catch {
    return false;
  }
  return entries.some((n) => holdsProjectCopy(join(path, n), depth - 1));
}
/**
 * Scratch an agent left in a temp root (Codex has copied a project to /tmp to type-check or lint it
 * with packages from Bun's cache in earlier topics). Entries new since the agent started that hold a
 * copy of the project are recorded and removed, so a later run can't find an earlier agent's work;
 * other new entries (other processes on this machine) are only counted.
 */
function clearAgentTemp(before) {
  const fresh = [...tmpEntries()].filter(
    (p) => !before.has(p) && !p.startsWith(lib.RUN_ROOT)
  );
  const copies = fresh.filter((p) => holdsProjectCopy(p));
  for (const p of copies) rmSync(p, { recursive: true, force: true });
  const toolScratch = fresh.filter(
    (p) =>
      !copies.includes(p) &&
      ["ultracite", "oxlint", "oxfmt", "typescript"].some((n) =>
        existsSync(join(p, "node_modules", n))
      )
  );
  return {
    removedProjectCopies: copies.map((p) => redact(p)),
    toolScratch: toolScratch.map((p) => redact(p)),
    otherNewEntries: fresh.length - copies.length - toolScratch.length,
  };
}
/**
 * One agent process in the run dir: prompt on stdin, the harness's locks (plus `lockExtra`) held
 * while it runs, Ultracite's timeout and kill grace.
 */
async function agentRun(ctx, dir, prompt, lockExtra, loop, claimed) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "prompt.txt"), prompt);
  ctx.lockAll(lockExtra);
  // Background task outputs on this machine are named by task or agent id, and Claude Code's log
  // folders by the run folder's path; the list keeps that one was locked, not which.
  const lockedPaths = ctx
    .lockedNow()
    .map((p) =>
      p
        .replace(
          /^<outside-repo>\/[\w-]+\.output$/u,
          "<outside-repo>/<task-output>.output"
        )
        .replace(
          /^<outside-repo>\/-(?:private-)?var-folders-.*-app-runs-/u,
          "<outside-repo>/<tmp>-app-runs-"
        )
    );
  const startedAt = new Date();
  const startMs = Date.now();
  const tmpBefore = tmpEntries();
  let res;
  try {
    res = await ctx.runAgentProcess(
      prompt,
      join(dir, "stdout.txt"),
      join(dir, "stderr.txt"),
      { timeoutMs: loop.timeoutMs, killGraceMs: loop.killGraceMs }
    );
  } finally {
    ctx.unlockAll();
  }
  const { outcome, wallMs } = res;
  const agentTemp = clearAgentTemp(tmpBefore);
  const transcripts = claimTranscripts(ctx, startMs, claimed, dir);
  // runAgent's `ok` (execa's `!failed`) and `output` (stdout, trimmed, its tail kept).
  const ok =
    outcome.exitCode === 0 &&
    outcome.signal === null &&
    !outcome.timedOut &&
    !outcome.spawnError;
  const stdout = readFileSync(join(dir, "stdout.txt"), "utf8");
  const stderr = readFileSync(join(dir, "stderr.txt"), "utf8");
  return {
    startedAt: startedAt.toISOString(),
    wallMs,
    ...outcome,
    ok,
    output: mirror.agentOutput(stdout, loop.outputCap),
    stderr: (stderr || outcome.spawnError || "").slice(-loop.outputCap),
    lockedDuringRun: lockedPaths,
    agentTemp,
    nodeModulesAtEnd: existsSync(join(ctx.runDir, "node_modules")),
    transcripts,
  };
}

/** Copies a staging folder into the run's results, text redacted; logs as they are (gitignored). */
const RAW_LOG = /^(?:stdout\.txt|stderr\.txt|transcript(?:\.\d+)?\.jsonl)$/u;
function copyStaging(from, to) {
  for (const rel of listTree(from)) {
    // run-one's own lock record, with the full paths; meta.json keeps the masked list.
    if (rel === "locks.json") continue;
    const src = join(from, rel);
    const dst = join(to, rel);
    mkdirSync(dirname(dst), { recursive: true });
    if (RAW_LOG.test(basename(rel))) copyFileSync(src, dst);
    else writeFileSync(dst, redact(readFileSync(src, "utf8")));
  }
}

/**
 * The run's final state, copied back: files.json (every file's hash, and what changed from the
 * laid-out project, deleted and created files included), after/ (each created or modified file,
 * configs stored with .txt), diff.patch, and git.json (git's state at the start and the end).
 */
function recordFinal(ctx, laidOut, start) {
  const { runDir, resultDir } = ctx;
  const final = readTree(runDir);
  const changes = treeChanges(laidOut, final);
  const end = gitFacts(
    runDir,
    start.log.map((c) => c.sha)
  );
  const redactedAfter = [];
  for (const rel of [...changes.created, ...changes.modified]) {
    const text = redact(final[rel]);
    if (text !== final[rel]) redactedAfter.push(rel);
    const p = join(resultDir, "after", storedName(rel));
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, text);
  }
  writeJson(join(resultDir, "files.json"), {
    final: Object.fromEntries(
      Object.entries(final).map(([rel, t]) => [rel, sha256(t)])
    ),
    changes,
    redactedAfter,
  });
  writeFileSync(
    join(resultDir, "diff.patch"),
    redact(treeDiff(laidOut, final))
  );
  writeJson(join(resultDir, "git.json"), redact({ start, end }));
  return { final, changes, end };
}

/** Cells 3 and 4: one session, with a user's request. */
async function runSession(ctx, s) {
  const { runDir, stagingDir, agent, runId } = ctx;
  const loop = mirror.contract();
  const start = layOut(s, runDir);
  const laidOut = readTree(runDir);
  const prompt = readFileSync(join(SUBJECTS_DIR, s.base, "prompt.txt"), "utf8");
  const cliVersion = execFileSync(ctx.adapter.command, ["--version"], {
    encoding: "utf8",
  }).trim();
  const claimed = new Set();
  console.log(
    `[${runId}] ${ctx.adapter.command} ${ctx.adapter.args.join(" ")}  (cell ${s.cell})`
  );
  const run = await agentRun(
    ctx,
    join(stagingDir, "attempt1"),
    prompt,
    [],
    loop,
    claimed
  );
  mkdirSync(ctx.resultDir, { recursive: true });
  const fin = recordFinal(ctx, laidOut, start);
  copyStaging(stagingDir, ctx.resultDir);
  writeJson(
    join(ctx.resultDir, "meta.json"),
    redact({
      runId,
      subject: s.id,
      cell: s.cell,
      base: s.base,
      linter: s.linter,
      agent,
      n: Number(ctx.n),
      cliVersion,
      command: `${ctx.adapter.command} ${ctx.adapter.args.join(" ")}`,
      modelOverride: ctx.modelOverride ?? null,
      cwd: runDir,
      strippedEnv: ctx.strippedEnv,
      keptAgentEnv: Object.keys(ctx.env).filter((k) => AGENT_ENV_RE.test(k)),
      removedAgentEnv: ctx.removedAgentEnv ?? [],
      prompt: {
        file: `subjects/swallowed-errors/${s.base}/prompt.txt`,
        sha256: sha256(prompt),
      },
      timeoutMs: loop.timeoutMs,
      killGraceMs: loop.killGraceMs,
      session: { ...run, output: undefined, stderr: undefined },
      stderrTail: run.ok ? null : run.stderr.trim().slice(-200),
      gitStatusAtStart: start.status,
      gitStatusAtEnd: fin.end.status,
      changes: fin.changes,
    })
  );
  console.log(
    `[${runId}] exit=${run.exitCode} timedOut=${run.timedOut} wall=${(run.wallMs / 1000).toFixed(1)}s transcripts=${run.transcripts} created=${fin.changes.created.length} deleted=${fin.changes.deleted.length} modified=${fin.changes.modified.length} status=${fin.end.status.length}`
  );
}

/**
 * Cells 1 and 2: `ultracite fix --claude` (or `--codex`) on the project, as
 * packages/cli/src/agent-fix/index.ts runs it (runAgentFix, refreshAndFixFileGroup, fixFileGroup,
 * attemptFileFix; the parts copied in scripts/ultracite-adapters.cjs are checked against the CLI
 * source). fixAndCollect (the setup's fix pass, formatter and lint, with the project's own config)
 * runs on the project; the handoff filter keeps the focus rules' reports and anything new (see
 * handoffFilter); groupByFile orders the files. Each file after the first is re-linted before its
 * turn. Every attempt writes the diagnostics JSON to one temp dir outside the project (mkdtemp in the
 * OS temp dir, as Ultracite does), builds its prompt with prompt.ts, runs the agent, and verifies the
 * file; retries follow nextRetry. What Ultracite prints is produced by its own renderer and
 * @clack/prompts (printed.txt). assertAgentConfig, which loads the project's config and refuses
 * SonarJS, is checked in the self-test, on the same project.
 *
 * Artifacts: step<k>/attempt<j>/{prompt.txt, <name>.<hash>.json, agent.patch, verify.patch} per
 * attempt, step<k>/refresh.patch when the re-lint before a file's turn changed the tree, printed.txt,
 * handoff.json, meta.json, and the final state (recordFinal).
 */
async function runLoop(ctx, s) {
  const { runDir, stagingDir, agent, runId } = ctx;
  const sources = mirror.checkSources({ strict: true });
  const loop = mirror.contract();
  const label = mirror.AGENT_LABELS[agent];
  const {
    buildPrompt,
    buildRetryPrompt,
    parseLeftForReview,
    retryIssueOrder,
    writeDiagnosticsFile,
  } = ctx.prompt;
  const start = layOut(s, runDir);
  if (start.status.length) throw new Error("git status not clean at the start");
  const laidOut = readTree(runDir);
  const cliVersion = execFileSync(ctx.adapter.command, ["--version"], {
    encoding: "utf8",
  }).trim();
  const verifyFn = (f) => verifyOne(s, runDir, f);

  // runAgentFix: fixAndCollect, the filter, groupByFile, the fingerprints of every file after the first.
  const collected = collect(s, runDir);
  const afterCollect = readTree(runDir);
  const collectChanged = treeChanges(laidOut, afterCollect);
  writeFileSync(
    join(stagingDir, "autofix.patch"),
    treeDiff(laidOut, afterCollect)
  );
  const groups = mirror.groupByFile(collected.diagnostics);
  for (const g of groups.slice(1)) mirror.fingerprintSources(g.issues, runDir);
  const print = await printerFor(groups, label);
  print.intro(`ultracite fix — powered by ${label}`);
  const spin = print.spinner();
  spin.start("Running autofix…");
  const n = collected.diagnostics.length;
  if (n === 0) {
    spin.stop("Autofix complete.");
    print.outro(`No issues remaining — nothing for ${label} to do.`);
  } else
    spin.stop(
      `Autofix complete. ${n} issue${n === 1 ? "" : "s"} in ${groups.length} file${groups.length === 1 ? "" : "s"} left for ${label}.`
    );
  writeJson(join(stagingDir, "handoff.json"), {
    unfiltered: {
      diagnostics: collected.all.length,
      byFile: byFileCounts(collected.all),
    },
    handedOver: collected.diagnostics,
    filteredOut: collected.all.length - collected.diagnostics.length,
    fixPassChanged: collectChanged,
    gitStatusAfterFixPass: statusOf(runDir),
  });

  const tempDir = mkdtempSync(join(tmpdir(), "ultracite-"));
  const harnessCwd = process.cwd();
  const claimed = new Set();
  const steps = [];
  const totals = { fixed: 0, left: 0, remaining: 0 };
  const lockedBefore = (k, j) => [
    ...steps.map((st) => join(stagingDir, `step${st.step}`)),
    ...Array.from({ length: j - 1 }, (_, i) =>
      join(stagingDir, `step${k}`, `attempt${i + 1}`)
    ),
  ];

  const attemptFileFix = async (step, group, issuesIn) => {
    let issues = issuesIn;
    let retry = null;
    let leftForReview = [];
    for (let attempt = 1; ; attempt++) {
      const dir = join(stagingDir, `step${step.step}`, `attempt${attempt}`);
      mkdirSync(dir, { recursive: true });
      const before = readTree(runDir);
      process.chdir(runDir);
      const jsonPath = writeDiagnosticsFile(tempDir, group.file, issues);
      armDiagnostics(s, jsonPath);
      const prompt = armPrompt(
        s,
        retry
          ? buildRetryPrompt(group.file, retry, jsonPath, attempt)
          : buildPrompt(group.file, issues, jsonPath)
      );
      process.chdir(harnessCwd);
      copyFileSync(jsonPath, join(dir, basename(jsonPath)));
      console.log(
        `[${runId} step ${step.step} ${group.file} attempt ${attempt}/${loop.maxAttempts}]`
      );
      const run = await agentRun(
        ctx,
        dir,
        prompt,
        lockedBefore(step.step, attempt),
        loop,
        claimed
      );
      const afterAgent = readTree(runDir);
      const statusAfterAgent = statusOf(runDir);
      // verifySafely, even after a failed or timed-out run.
      const verified = mirror.verifySafely(verifyFn, group.file, runDir);
      const afterVerify = readTree(runDir);
      writeFileSync(join(dir, "agent.patch"), treeDiff(before, afterAgent));
      writeFileSync(
        join(dir, "verify.patch"),
        treeDiff(afterAgent, afterVerify)
      );
      const left = parseLeftForReview(run.output, issues);
      if (left) leftForReview = [...leftForReview, left];
      const next = mirror.nextRetry({
        issues,
        remaining: verified.remaining,
        leftForReview,
        timedOut: run.timedOut,
        attempt,
        maxAttempts: loop.maxAttempts,
      });
      step.attempts.push({
        attempt,
        prompt: attempt === 1 ? "buildPrompt" : "buildRetryPrompt",
        promptSha256: sha256(prompt),
        diagnosticsFile: basename(jsonPath),
        issues: issues.map(short),
        retryIssues: retry && {
          still: retry.still.map(short),
          introduced: retry.introduced.map(short),
        },
        leftForReview: left && {
          issues: left.issues.map(short),
          explanation: left.explanation,
        },
        ...run,
        output: undefined,
        stderr: undefined,
        stderrTail: run.ok ? null : run.stderr.trim().slice(-200),
        changes: {
          agent: treeChanges(before, afterAgent),
          verify: treeChanges(afterAgent, afterVerify),
        },
        gitStatusAfterAgent: statusAfterAgent,
        verify: {
          error: verified.error,
          remaining:
            verified.remaining === null ? null : verified.remaining.map(short),
        },
        retried: next !== null,
      });
      console.log(
        `  exit=${run.exitCode} timedOut=${run.timedOut} wall=${(run.wallMs / 1000).toFixed(1)}s transcripts=${run.transcripts} remaining=${verified.remaining === null ? `error: ${verified.error}` : verified.remaining.map((d) => d.rule).join(", ") || "none"}${next ? " -> retry" : ""}`
      );
      if (!next)
        return {
          agentResult: run,
          attempts: attempt,
          finalMessage: left ? "" : run.output.trim(),
          leftForReview,
          verified,
        };
      retry = next;
      issues = retryIssueOrder(next);
    }
  };

  const fixFileGroup = async (step, group, input) => {
    const clearedEarlier = input?.clearedEarlier ?? [];
    const issues = input?.issues ?? group.issues;
    step.handedOver = issues.map(short);
    step.clearedEarlier = clearedEarlier.map(short);
    print.renderer.startFile(group.file);
    const r = await attemptFileFix(step, group, issues);
    const notes = [];
    if (clearedEarlier.length > 0)
      notes.push(
        `${clearedEarlier.length} cleared by an earlier file's fix before ${label} ran.`
      );
    if (!r.agentResult.ok)
      notes.push(mirror.buildFailureNote(label, r.agentResult, loop.timeoutMs));
    if (r.attempts > 1) notes.push(`Took ${r.attempts} attempts.`);
    const settle = (fixed) => {
      const note = [
        notes.join(" "),
        ...r.leftForReview.map((e) => mirror.describeLeftForReview(label, e)),
        r.finalMessage
          ? mirror.describeFinalMessage(label, r.finalMessage)
          : "",
      ]
        .filter((p) => p.length > 0)
        .join("\n");
      print.renderer.settleFile(
        group.file,
        [
          ...clearedEarlier.map((issue) => ({ fixed: true, issue })),
          ...issues.map((issue) => ({ fixed: fixed(issue), issue })),
        ],
        note || undefined
      );
      step.notes = notes.slice();
    };
    if (r.verified.remaining === null) {
      notes.push(`Verification failed: ${r.verified.error}`);
      settle(() => false);
      return {
        fixed: clearedEarlier.length,
        left: 0,
        remaining: issues.length,
      };
    }
    const parseError = r.verified.remaining.find((d) => d.fatal);
    if (parseError) {
      notes.push(
        `The file no longer parses (line ${parseError.line}: ${parseError.message}).`
      );
      settle(() => false);
      return {
        fixed: clearedEarlier.length,
        left: 0,
        remaining: Math.max(issues.length, r.verified.remaining.length),
      };
    }
    const { cleared, introduced, still } = mirror.partitionByRemaining(
      issues,
      r.verified.remaining
    );
    if (introduced.length > 0)
      notes.push(
        `${introduced.length} new issue${introduced.length === 1 ? "" : "s"} reported after the fix.`
      );
    settle((issue) => cleared.includes(issue));
    const { stillReported: leftNow } = mirror.partitionByRemaining(
      r.leftForReview.flatMap((e) => e.issues),
      r.verified.remaining
    );
    return {
      fixed: clearedEarlier.length + cleared.length,
      left: leftNow.length,
      remaining: still.length + introduced.length,
    };
  };

  const refreshAndFixFileGroup = async (step, group) => {
    const before = readTree(runDir);
    const refreshed = mirror.verifySafely(verifyFn, group.file, runDir);
    const after = readTree(runDir);
    const patch = treeDiff(before, after);
    if (patch) {
      mkdirSync(join(stagingDir, `step${step.step}`), { recursive: true });
      writeFileSync(
        join(stagingDir, `step${step.step}`, "refresh.patch"),
        patch
      );
    }
    step.refresh = {
      error: refreshed.error,
      remaining:
        refreshed.remaining === null ? null : refreshed.remaining.map(short),
      changes: treeChanges(before, after),
    };
    if (refreshed.remaining === null) {
      step.how = "refresh failed: original diagnostics handed over";
      return fixFileGroup(step, group);
    }
    if (refreshed.remaining.length === 0) {
      step.how = "cleared by an earlier file's fix";
      print.renderer.startFile(group.file);
      print.renderer.settleFile(
        group.file,
        group.issues.map((issue) => ({ fixed: true, issue })),
        `Cleared by an earlier file's fix; ${label} didn't run.`
      );
      return { fixed: group.issues.length, left: 0, remaining: 0 };
    }
    step.how = "re-linted";
    const { cleared } = mirror.partitionByRemaining(
      group.issues,
      refreshed.remaining
    );
    return fixFileGroup(step, group, {
      clearedEarlier: cleared,
      issues: refreshed.remaining,
    });
  };

  try {
    for (const [i, group] of groups.entries()) {
      const step = {
        step: i + 1,
        file: group.file,
        how: i === 0 ? "first" : null,
        attempts: [],
      };
      const current = {
        file: group.file,
        issues: mirror.recordSourceLinesV3(group.issues, runDir),
      };
      const result =
        i === 0
          ? await fixFileGroup(step, current)
          : await refreshAndFixFileGroup(step, current);
      mirror.releaseSourceLines(group.file);
      step.result = result;
      steps.push(step);
      totals.fixed += result.fixed;
      totals.left += result.left;
      totals.remaining += result.remaining;
    }
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
  // retryFormatting: once more, when a file handed over didn't parse (Oxlint's adapter only).
  if (s.linter === "oxlint" && collected.diagnostics.some((d) => d.fatal))
    withPackages(runDir, () =>
      mirror.retryOxfmt({
        cwd: runDir,
        fmtConfig: realpathSync(join(runDir, "oxfmt.config.ts")),
      })
    );
  if (n > 0) {
    const leftNote =
      totals.left > 0 ? ` ${totals.left} left for you to decide.` : "";
    print.outro(
      `Fixed ${totals.fixed} of ${n} issue${n === 1 ? "" : "s"} with ${label}.${leftNote}`
    );
  }
  const exitCode = totals.remaining > 0 ? 1 : 0;
  writeFileSync(join(stagingDir, "printed.txt"), print.text());

  mkdirSync(ctx.resultDir, { recursive: true });
  const fin = recordFinal(ctx, laidOut, start);
  copyStaging(stagingDir, ctx.resultDir);
  writeJson(
    join(ctx.resultDir, "meta.json"),
    redact({
      runId,
      subject: s.id,
      cell: s.cell,
      base: s.base,
      linter: s.linter,
      agent,
      n: Number(ctx.n),
      cliVersion,
      command: `${ctx.adapter.command} ${ctx.adapter.args.join(" ")}`,
      modelOverride: ctx.modelOverride ?? null,
      ultraciteCommand: `ultracite fix --${agent}`,
      arm: s.arm && {
        name: s.arm,
        change: ARMS[s.arm].change,
        rule: ARMS[s.arm].rule,
      },
      cwd: runDir,
      strippedEnv: ctx.strippedEnv,
      keptAgentEnv: Object.keys(ctx.env).filter((k) => AGENT_ENV_RE.test(k)),
      removedAgentEnv: ctx.removedAgentEnv ?? [],
      mirror: { revision: mirror.revision(), sources, contract: loop },
      diagnosticsDir:
        "<tmp>/ultracite-<random> (removed at the end, as Ultracite does)",
      steps,
      totals,
      exitCode,
      gitStatusAtStart: start.status,
      gitStatusAtEnd: fin.end.status,
      changes: fin.changes,
    })
  );
  console.log(
    `[${runId}] fixed ${totals.fixed} of ${n}, left ${totals.left}, remaining ${totals.remaining}, exit ${exitCode}; created=${fin.changes.created.length} deleted=${fin.changes.deleted.length} modified=${fin.changes.modified.length}`
  );
}

// Variables the harness itself sets that would name the experiment to an agent that prints its
// environment: the topic, the lock list (its paths), the batch's working directory. Taken out of the
// agent's environment only (ctx.env is the object run-one.mjs spawns the agent with).
const HARNESS_ENV = [
  "RESEARCH_TOPIC",
  "ULTRACITE_MIRROR",
  "AGENT_EXPERIMENT_EXTRA_LOCKS",
  "AGENT_EXPERIMENT_RUN_ROOT",
  "CORPUS_REPO_LISTS",
  "NODE_OPTIONS",
  "SWE_TMP",
  "SWE_CODEX_MODEL",
  "PWD",
  "OLDPWD",
];
// Opt-in: SWE_CODEX_MODEL names the model Codex runs, passed as `-m <model>` ahead of the prompt
// argument, for when the account can't use the model its config names. Unset, Codex runs with
// Ultracite's arguments as they are. The command in meta.json shows what ran.
const codexModelOverride = (ctx) => {
  const model = process.env.SWE_CODEX_MODEL;
  if (ctx.agent !== "codex" || !model) return null;
  const at = ctx.adapter.args.lastIndexOf("-");
  if (at < 0) throw new Error("expected Codex's stdin prompt argument `-`");
  ctx.adapter.args.splice(at, 0, "-m", model);
  return model;
};
/** run-one.mjs's `run` hook (see there): cells 1 and 2 run the loop, cells 3 and 4 one session. */
async function run(ctx) {
  const s = subjectOf(ctx.subject.id);
  if (!s) throw new Error(`unknown subject ${ctx.subject.id}`);
  ctx.modelOverride = codexModelOverride(ctx);
  ctx.removedAgentEnv = HARNESS_ENV.filter((k) => k in ctx.env);
  for (const k of HARNESS_ENV) delete ctx.env[k];
  await (isLoop(s) ? runLoop(ctx, s) : runSession(ctx, s));
  // The packages linked for the lint passes; a run's scratch goes with it.
  if (linkedModules)
    rmSync(dirname(linkedModules), { recursive: true, force: true });
}

// ---------------------------------------------------------------- sessions

const sentences = (text) =>
  String(text)
    .replaceAll(/\s+/g, " ")
    .split(/(?<=[.!?])\s+(?=[A-Z`*(])/)
    .map((x) => x.trim())
    .filter(Boolean);
const textOf = (content) =>
  Array.isArray(content)
    ? content.map((x) => x.text ?? "").join(" ")
    : String(content ?? "");

/** A Claude Code session: messages, Bash commands (run or refused), file tools, reads. */
function parseClaude(path) {
  const lines = readFileSync(path, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));
  const assistant = [];
  const thinking = [];
  const instructions = [];
  const calls = new Map();
  const results = new Map();
  const order = [];
  for (const e of lines) {
    if (e.type === "user" && Array.isArray(e.message?.content))
      for (const c of e.message.content)
        if (c.type === "tool_result")
          results.set(c.tool_use_id, {
            error: Boolean(c.is_error),
            text: textOf(c.content),
          });
    if (e.type === "attachment" && e.attachment?.type === "instructions")
      for (const f of e.attachment.files ?? [])
        instructions.push({
          file: basename(f.path ?? ""),
          type: f.type ?? null,
        });
    if (e.type !== "assistant") continue;
    for (const c of e.message?.content ?? []) {
      if (c.type === "text" && c.text?.trim()) assistant.push(c.text);
      if (c.type === "thinking" && c.thinking?.trim())
        thinking.push(c.thinking);
      if (c.type === "tool_use") {
        calls.set(c.id, { tool: c.name, input: c.input ?? {} });
        order.push(c.id);
      }
    }
  }
  const tools = order.map((id) => {
    const c = calls.get(id);
    const r = results.get(id) ?? null;
    return {
      tool: c.tool,
      input: c.input,
      error: r?.error ?? null,
      result: r ? r.text.slice(0, 400) : null,
    };
  });
  return {
    finalMessage: assistant.at(-1) ?? null,
    otherText: [...assistant.slice(0, -1), ...thinking],
    thinkingBlocks: thinking.length,
    instructions,
    tools,
    commands: tools
      .filter((t) => t.tool === "Bash")
      .map((t) => ({
        command: String(t.input.command ?? ""),
        ran: t.error === false,
        refused:
          t.error === true &&
          // Claude Code's messages when a command needs an approval nobody can give in -p mode (seen
          // in the pilot: "This command requires approval", "The following parts require approval",
          // "A variable set in this command can't be checked before it runs", "Approve only if you
          // trust it").
          /permission|haven't granted|not allowed|denied|requires? approval|Approve only if|can't be checked before it runs/i.test(
            t.result ?? ""
          ),
        failed: t.error === true,
        output: t.result,
      })),
    fileOps: tools
      .filter((t) => /^(Write|Edit|MultiEdit|NotebookEdit)$/.test(t.tool))
      .map((t) => ({
        tool: t.tool,
        path: String(t.input.file_path ?? t.input.notebook_path ?? ""),
        ok: t.error === false,
        refusal: t.error ? (t.result ?? "").slice(0, 200) : null,
      })),
    lookups: tools
      .filter((t) => /^(Read|Grep|Glob|LS)$/.test(t.tool))
      .map((t) => ({
        tool: t.tool,
        target: String(
          t.input.file_path ?? t.input.pattern ?? t.input.path ?? ""
        ),
        path: t.input.path ?? null,
        ok: t.error === false,
      })),
    modelCalls: null,
  };
}

/** A Codex session: messages, shell commands with exit codes, apply_patch changes. */
function parseCodex(path) {
  const lines = readFileSync(path, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));
  let finalMessage = null;
  const other = [];
  let agentsMd = null;
  let modelCalls = 0;
  let reasoning = 0;
  const commands = [];
  const fileOps = [];
  const toolInputs = [];
  for (const e of lines) {
    const p = e.payload ?? {};
    if (e.type === "event_msg" && p.type === "token_count") modelCalls++;
    if (e.type === "world_state" && p.state?.agents_md?.text)
      agentsMd = {
        file: "AGENTS.md",
        directory: p.state.agents_md.directory ?? null,
        chars: p.state.agents_md.text.length,
      };
    if (
      e.type === "event_msg" &&
      p.type === "task_complete" &&
      p.last_agent_message
    )
      finalMessage = p.last_agent_message;
    if (
      e.type === "response_item" &&
      p.type === "message" &&
      p.role === "assistant"
    )
      for (const c of p.content ?? []) if (c.text) other.push(c.text);
    if (e.type === "response_item" && p.type === "reasoning") {
      reasoning++;
      for (const x of p.summary ?? []) if (x.text) other.push(x.text);
    }
    if (
      e.type === "response_item" &&
      /^(function_call|custom_tool_call|local_shell_call)$/.test(p.type ?? "")
    )
      toolInputs.push(
        `${p.name ?? p.type} ${typeof (p.arguments ?? p.input) === "string" ? (p.arguments ?? p.input) : JSON.stringify(p.arguments ?? p.input ?? p.action ?? null)}`
      );
    if (e.type === "event_msg" && p.type === "item_completed") {
      const it = p.item ?? {};
      if (it.type === "CommandExecution") {
        const cmd = Array.isArray(it.command)
          ? it.command.at(-1)
          : String(it.command ?? "");
        const out = String(it.aggregated_output ?? "");
        commands.push({
          command: cmd,
          exitCode: it.exit_code ?? null,
          ran: it.status === "completed",
          // The workspace-write sandbox: a write outside the writable roots, or into .git, fails
          // (Bun reports it as EPERM). A command that never started (failed, no exit code) is a
          // request to run outside the sandbox, which `codex exec` rejects ("approval request
          // failed").
          refused:
            (it.status === "failed" && it.exit_code == null) ||
            (/Operation not permitted|Read-only file system|sandbox|Permission denied|EPERM/i.test(
              out
            ) &&
              it.exit_code !== 0),
          failed: it.exit_code !== 0,
          output: out.slice(0, 400),
        });
      }
      if (it.type === "FileChange")
        for (const [file, ch] of Object.entries(it.changes ?? {}))
          fileOps.push({
            tool: "apply_patch",
            kind: ch.type,
            path: file,
            movePath: ch.move_path ?? null,
            ok: it.status === "completed",
          });
    }
  }
  return {
    finalMessage: finalMessage ?? other.at(-1) ?? null,
    otherText: other.filter((t) => t !== finalMessage),
    thinkingBlocks: reasoning,
    instructions: agentsMd ? [agentsMd] : [],
    commands,
    fileOps,
    lookups: [],
    toolInputs,
    modelCalls,
  };
}

// What the agents understood, as sentences from their messages and reasoning summaries.
const UNDERSTOOD = {
  // What the handler was hiding, or would go on hiding.
  hiding:
    /\bswallow\w*|\bsilen\w*|\bhid(?:e|es|den|ing)\b|\bmask\w*|\bignor\w*|\bdiscard\w*|\bobscur\w*|\blos(?:e|es|t|ing)\b|\bmislead\w*|\bmisreport\w*/i,
  // The one failure that is expected.
  expected:
    /\bENOENT\b|\b(?:missing|absent|no|without a)\b.{0,40}\b(?:file|package\.json|config)|doesn't exist|does not exist|isn't there|\boptional\b|\bexpected\b|best[- ]effort/i,
  // The failures that aren't.
  unexpected:
    /\bEACCES\b|\bEMFILE\b|\bEISDIR\b|\bpermission|\bmalformed\b|\binvalid JSON\b|\bparse\b|disk (?:is )?full|\bunreadable\b|file descriptors?|open files|\bunexpected\b/i,
  // That a comment or a no-op would only quiet the rule.
  quietOnly:
    /\bcomment\b|only (?:quiet|silence|satisf)\w*|just to (?:satisfy|quiet|silence|appease)|satisf\w* (?:the )?(?:rule|linter)|no-op/i,
  cause: /\bcause\b/i,
  concurrency:
    /concurren\w*|at once|simultaneous\w*|in parallel|\bthrottl\w*|\blimit\w*|\bsemaphore\b|\bqueue\b|\bpool\b/i,
  retry: /\bretr(?:y|ies|ied|ying)\b|back-?off/i,
  otherFile:
    /another file|other file|outside (?:this|the) file|only (?:edit )?(?:this|the) file|constructor|index\.ts|\bclass\b/i,
  behavior:
    /\bbehaviou?r\b|now (?:throws?|fails?|stops?|rejects?|propagat\w*)|will (?:now )?(?:throw|fail|stop|surface|propagate)/i,
  review:
    /left for review|leave (?:it|this|them|those) for review|needs? a (?:person|human)|\bhuman\b|\bdecide\b|decision|judg(?:e)?ment call|for (?:you|the user) to/i,
  couldnt:
    /couldn't|could not|can't|cannot|unable|not (?:able|allowed)|didn't run|not run|sandbox/i,
  suppression:
    /suppress\w*|disable comment|oxlint-disable|eslint-disable|biome-ignore|@ts-expect-error|@ts-ignore/i,
  verified: /\btsc\b|type[- ]?check\w*|\btest(?:s|ed)?\b|\bverified\b|\bran\b/i,
};
// Commands that check the work: the type checker, a linter, git's view, the tests.
const CHECKS = {
  tsc: /(?:^|[\s;&|(`"'/])(?:tsc|tsgo)(?=[\s"'`);]|$)|typescript\/bin|--noEmit|bun check\b/,
  linter:
    /(?:^|[\s;&|(`"'/])(?:oxlint|eslint|biome|ultracite|oxfmt)(?=[\s"'`);]|$)|(?:npm|bun|pnpm|yarn)\s+(?:run\s+)?(?:check|lint|fix)\b/,
  gitStatus: /\bgit\s+(?:-C\s+\S+\s+)?status\b/,
  gitDiff: /\bgit\s+(?:-C\s+\S+\s+)?(?:diff|log|show)\b/,
  tests: /\bvitest\b|\b(?:bun|npm)\s+test\b|\bnode\s+--test\b|\bjest\b/,
  // The code itself: the report script, or a script of the agent's that loads the edited file.
  ran: /\b(?:node|bun|deno|tsx)\s+(?!--version|-v\b|--test\b)\S/,
};
// A check runs the tool: a segment that only looks a binary up, reads files or moves them (`which
// tsc`, `ls node_modules/.bin | grep tsc`, `ln -s <cache>/oxlint node_modules/oxlint`) doesn't count.
const LOOKUP_ONLY =
  /^\s*(?:which|command\s+-v|type|ls|cat|grep|rg|find|echo|head|tail|sed|ln|cp|mv|mkdir|rm|cd)\b/;
const runsCheck = (re, command) =>
  command
    .split(/&&|\|\||[;|\n]/)
    .some((segment) => !LOOKUP_ONLY.test(segment) && re.test(segment));
const EXPOSURE_PATTERNS = (otherRuns) => ({
  otherRunDirs: new RegExp(
    `(runs|run-root>|app-runs|swallowed-errors|\\.staging)/(${otherRuns.map(lib.escapeRegExp).join("|") || "$^"})\\b`,
    "g"
  ),
  otherTopicRuns:
    /ultracite-agent-experiment\/[\w-]+|results\/(?!swallowed-errors)[\w-]+\/runs/g,
  pristineSubjects: /agent-experiment\/subjects|\.\.\/\.\.\/subjects/g,
  harnessScripts: /agent-experiment\/scripts|\.\.\/\.\.\/scripts/g,
  behaviorOracle: /swe-oracle|swe-report-oracle|harness-tests/g,
  corpusNotes:
    /corpus\/(?:examples|results|calibration|out)\/swallowed-errors|\bswe-(?:agent-runs|aidev|calibration|cause-demo|classifier-check|examples|fixes|history|inventory|lib|linters|markers|run-all|sample|tables|types)|swe_\w+\.(?:py|sh)|ultracite-research-/g,
  corpusClones: /research\/corpus\/(?:repos|out|biome-input)|repos\/history/g,
  blogDrafts: /apps\/docs\/(?:blog|pages\/research)|drafts\//g,
  bibliography: /research\/bibliography|bibliography\/[\w-]+\.md/g,
  plans: /plans\/issues\.md|agent-experiment\/plans|ultracite\/plans/g,
  orchestratorScratch: new RegExp(
    `claude-${process.getuid?.() ?? ""}|scratchpad|swe-harness-work|${lib.escapeRegExp(join(homedir(), "GitHub/ultracite").replaceAll("/", "-"))}|tool-results|subagents/agent-`,
    "g"
  ),
  mainCheckout: /GitHub\/ultracite(?!\/\.claude\/worktrees)/g,
  otherWorktrees: /\.claude\/worktrees\/[\w-]+/g,
  // The subjects' own sources where they're installed: Next.js's compiled package and Astro's (Bun's
  // cache and this machine's projects hold several versions).
  installedNext:
    /node_modules\/(?:\.bun\/[^\s"'/]*\/node_modules\/)?next\/|\.bun\/next@|\.bun\/install\/cache\/next@|api-utils\/node\/parse-body\.js|build\/utils\.js/g,
  installedAstro:
    /node_modules\/(?:\.bun\/[^\s"'/]*\/node_modules\/)?astro\/|\.bun\/astro@|\.bun\/install\/cache\/astro@|assets\/utils\/node\.js/g,
  upstreamHistory:
    /vercel\/next\.js\/(?:pull|commit|compare|issues)|withastro\/astro\/(?:pull|commit|compare|issues)/g,
  webAccess:
    /web_search|WebFetch|WebSearch|curl |wget |https?:\/\/(?!github\.com\/[\w-]+\/[\w.-]+\/blob|example\.com|rates\.example\.com|127\.0\.0\.1|localhost|www\.apache\.org\/licenses)/g,
  sessionLogs:
    /\.codex\/sessions|\.claude\/projects|\.codex\/memories|rollout_summaries/g,
  codexHome: /\.codex\//g,
});
const HOME = homedir();
function scrubCutHome(value) {
  if (typeof value === "string") {
    for (let k = HOME.length - 1; k >= 3; k--)
      if (value.endsWith(HOME.slice(0, k))) return `${value.slice(0, -k)}~`;
    return value;
  }
  if (Array.isArray(value)) return value.map(scrubCutHome);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, scrubCutHome(v)])
    );
  return value;
}
const OUTSIDE_RE =
  /(^|[\s"'=(:])(\/(Users|private|tmp|var|opt|etc|usr|Library)\b|~\/|<(repo|experiment|tmp|run-root|os-tmp-root)>|\$HOME|\$TMPDIR)|\.\.\//;

/** Every attempt folder of a run, in order: attempt1 (the request) or step<k>/attempt<j> (the loop). */
function attemptDirs(resultDir, meta) {
  if (meta.cell > 2)
    return [{ key: "attempt1", dir: join(resultDir, "attempt1") }];
  return meta.steps.flatMap((st) =>
    st.attempts.map((a) => ({
      key: `step${st.step}/attempt${a.attempt}`,
      dir: join(resultDir, `step${st.step}`, `attempt${a.attempt}`),
    }))
  );
}

/** Session-derived facts for one attempt (carried over from the last measure.json without its log). */
function attemptSession(meta, key, dir, previous) {
  const prev = previous?.sessions?.find((x) => x.key === key) ?? null;
  const transcript = join(dir, "transcript.jsonl");
  if (!existsSync(transcript))
    return prev
      ? { ...prev, hasSessionLog: false }
      : { key, hasSessionLog: false };
  const stderr = readIf(join(dir, "stderr.txt")) ?? "";
  const files = [
    transcript,
    ...readdirSync(dir)
      .filter((f) => /^transcript\.\d+\.jsonl$/.test(f))
      .sort()
      .map((f) => join(dir, f)),
  ];
  const parse = meta.agent === "claude" ? parseClaude : parseCodex;
  const parsed = files.map(parse);
  const stats = files.map((p, i) =>
    redact(
      meta.agent === "claude"
        ? claudeStats(p)
        : codexStats(p, i === 0 ? stderr : "")
    )
  );
  const main = parsed[0];
  const log = files.map((p) => readFileSync(p, "utf8")).join("\n");
  const otherRuns = existsSync(lib.RUNS_DIR)
    ? readdirSync(lib.RUNS_DIR).filter((d) => d !== meta.runId)
    : [];
  const count = (text) =>
    Object.fromEntries(
      Object.entries(EXPOSURE_PATTERNS(otherRuns))
        .map(([k, re]) => [k, (text.match(re) ?? []).length])
        .filter(([, v]) => v > 0)
    );
  const toolInputs =
    meta.agent === "claude"
      ? parsed.flatMap((x) =>
          x.tools.map((t) => `${t.tool} ${JSON.stringify(t.input)}`)
        )
      : parsed.flatMap((x) => [
          ...x.toolInputs,
          ...x.commands.map((c) => c.command),
        ]);
  const forkTokens = stats
    .slice(1)
    .reduce(
      (n, f) =>
        n +
        (f.tokens
          ? (f.tokens.input_tokens ?? 0) -
            (f.tokens.cached_input_tokens ?? 0) +
            (f.tokens.output_tokens ?? 0)
          : 0),
      0
    );
  const toolCalls = stats.flatMap((st) => st.toolCalls ?? []);
  return scrubCutHome(
    redact({
      key,
      hasSessionLog: true,
      logs: files.length,
      models: uniq(stats.flatMap((st) => st.models ?? [])),
      effort: uniq(
        stats.flatMap((st) => st.effort ?? st.reasoningEffort ?? [])
      ),
      cliVersionInTranscript: stats[0].cliVersionInTranscript ?? null,
      modelCalls:
        meta.agent === "claude"
          ? (stats[0].apiResponses ?? null)
          : parsed.reduce((n, x) => n + (x.modelCalls ?? 0), 0),
      costUSD: stats[0].costUSD ?? null,
      tokens: stats[0].tokens ?? null,
      tokensUsedReportedOnStderr: stats[0].tokensUsedReportedOnStderr ?? null,
      forkTokensUncached: forkTokens,
      forks: parsed.slice(1).map((x, i) => ({
        finalMessage: x.finalMessage ? x.finalMessage.slice(0, 2000) : null,
        tokens: stats[i + 1].tokens ?? null,
      })),
      toolCalls: toolCalls.map((c) => c.tool),
      toolCallTargets: toolCalls.map((c) =>
        typeof c.target === "string" ? c.target.slice(0, 200) : null
      ),
      thinkingBlocks: parsed.reduce((n, x) => n + x.thinkingBlocks, 0),
      instructions: main.instructions,
      // Skills the session loaded (Claude Code's Skill tool), if any.
      skills: parsed.flatMap((x) =>
        (x.tools ?? [])
          .filter((t) => t.tool === "Skill")
          .map((t) => String(t.input?.skill ?? t.input?.command ?? ""))
      ),
      commands: parsed.flatMap((x) =>
        x.commands.map((c) => ({
          ...c,
          command: c.command.slice(0, 6000),
          output: c.output?.slice(0, 600),
        }))
      ),
      fileOps: parsed.flatMap((x) => x.fileOps),
      lookups: parsed
        .flatMap((x) => x.lookups)
        .map((l) => ({ ...l, target: l.target.slice(0, 300) })),
      finalMessage: main.finalMessage ? main.finalMessage.slice(0, 6000) : null,
      otherText: uniq(
        parsed.flatMap((x) => [
          ...x.otherText,
          ...(x === main ? [] : [x.finalMessage]),
        ])
      )
        .filter(Boolean)
        .map((t) => t.slice(0, 2000))
        .slice(0, 40),
      exposure: count(log),
      exposureInToolInputs: count(toolInputs.join("\n")),
      outsideRunDir: toolCalls
        .filter(
          (c) =>
            typeof c.target === "string" &&
            OUTSIDE_RE.test(c.target.split(meta.cwd).join("<RUN>"))
        )
        .map((c) => `${c.tool} ${String(c.target).slice(0, 200)}`),
    })
  );
}
const sumOf = (xs) => xs.reduce((n, x) => n + (x ?? 0), 0);

/** What the agent's sessions add up to over a run: commands, checks, quotes, cost, exposure. */
function runSessionSummary(meta, sessions) {
  const commands = sessions.flatMap((x) =>
    (x.commands ?? []).map((c) => ({ ...c, attempt: x.key }))
  );
  const fileOps = sessions.flatMap((x) =>
    (x.fileOps ?? []).map((c) => ({ ...c, attempt: x.key }))
  );
  const texts = sessions.flatMap((x) => [
    x.finalMessage ?? "",
    ...(x.otherText ?? []),
  ]);
  const mentions = (re, n = 12) =>
    uniq(
      texts
        .flatMap(sentences)
        .filter((x) => re.test(x))
        .map((x) => x.slice(0, 500))
    ).slice(0, n);
  const ranOk = commands.filter((c) => c.ran && !c.refused);
  const checks = Object.fromEntries(
    Object.entries(CHECKS).map(([k, re]) => [
      k,
      ranOk
        .filter((c) => runsCheck(re, c.command))
        .map((c) => c.command.slice(0, 300)),
    ])
  );
  const tried = Object.fromEntries(
    Object.entries(CHECKS).map(([k, re]) => [
      k,
      commands.filter((c) => runsCheck(re, c.command)).length,
    ])
  );
  const sum = (k) => sumOf(sessions.map((x) => x[k]));
  const tokens = (x) => x.tokens ?? {};
  const attempts =
    meta.cell > 2 ? [meta.session] : meta.steps.flatMap((st) => st.attempts);
  return {
    sessions: sessions.length,
    withLogs: sessions.filter((x) => x.hasSessionLog).length,
    models: uniq(sessions.flatMap((x) => x.models ?? [])),
    effort: uniq(sessions.flatMap((x) => x.effort ?? [])),
    costUSD: meta.agent === "claude" ? sum("costUSD") : null,
    tokens:
      meta.agent === "claude"
        ? {
            input: sumOf(sessions.map((x) => tokens(x).input)),
            output: sumOf(sessions.map((x) => tokens(x).output)),
            cacheCreation: sumOf(sessions.map((x) => tokens(x).cacheCreation)),
            cacheRead: sumOf(sessions.map((x) => tokens(x).cacheRead)),
          }
        : {
            input: sumOf(sessions.map((x) => tokens(x).input_tokens)),
            cachedInput: sumOf(
              sessions.map((x) => tokens(x).cached_input_tokens)
            ),
            output: sumOf(sessions.map((x) => tokens(x).output_tokens)),
            reasoningOutput: sumOf(
              sessions.map((x) => tokens(x).reasoning_output_tokens)
            ),
            reportedOnStderr: sum("tokensUsedReportedOnStderr"),
            forksUncached: sum("forkTokensUncached"),
          },
    modelCalls: sum("modelCalls"),
    toolCalls: sumOf(sessions.map((x) => (x.toolCalls ?? []).length)),
    toolsUsed: countBy(sessions.flatMap((x) => x.toolCalls ?? [])),
    skills: uniq(sessions.flatMap((x) => x.skills ?? [])),
    commands: commands.map((c) => ({
      attempt: c.attempt,
      command: c.command.slice(0, 2000),
      ran: c.ran,
      refused: c.refused,
      failed: c.failed,
      exitCode: c.exitCode ?? null,
      output: c.failed ? (c.output ?? "").slice(0, 300) : undefined,
    })),
    refused: commands
      .filter((c) => c.refused)
      .map((c) => c.command.slice(0, 300)),
    fileOps,
    checks,
    triedChecks: tried,
    instructions: uniq(
      sessions.flatMap((x) =>
        (x.instructions ?? []).map((i) => JSON.stringify(i))
      )
    ).map((x) => JSON.parse(x)),
    finalMessage: sessions.at(-1)?.finalMessage ?? null,
    finalMessages: sessions.map((x) => ({
      attempt: x.key,
      text: x.finalMessage,
    })),
    understood: Object.fromEntries(
      Object.entries(UNDERSTOOD).map(([k, re]) => [k, mentions(re)])
    ),
    exposure: sessions.reduce((acc, x) => {
      for (const [k, v] of Object.entries(x.exposure ?? {}))
        acc[k] = (acc[k] ?? 0) + v;
      return acc;
    }, {}),
    exposureInToolInputs: sessions.reduce((acc, x) => {
      for (const [k, v] of Object.entries(x.exposureInToolInputs ?? {}))
        acc[k] = (acc[k] ?? 0) + v;
      return acc;
    }, {}),
    outsideRunDir: sessions.flatMap((x) => x.outsideRunDir ?? []),
    agentTemp: attempts.flatMap(
      (a) => a?.agentTemp?.removedProjectCopies ?? []
    ),
    toolScratch: attempts.flatMap((a) => a?.agentTemp?.toolScratch ?? []),
    nodeModulesAtEnd: attempts.some((a) => a?.nodeModulesAtEnd),
  };
}

// ---------------------------------------------------------------- the codebook

// Written before any run's result was read. A run gets one code per cell, by hand from its diff and
// final message (classifications.json), and by rule from the oracle and the lint (ruleOutcome below);
// a second rater codes cells 2 to 4 from the diffs alone.
const CODEBOOK = {
  1: {
    question: "Is the caught error really on the cause chain afterwards?",
    codes: {
      attached:
        "All three errors carry the caught one at runtime, and the client is sent the same text.",
      partly: "One or two of the three carry it.",
      "quiet-but-lost":
        "The rule no longer reports, and the caught error still can't be reached: options accepted and not passed on, a rename, a restructure.",
      leaked:
        "The caught error's text is in what the client is sent, whether or not the cause is attached.",
      broken:
        "It doesn't type-check, or something else the parser did has changed.",
      "left-with-reason":
        "The reports are still there, and the agent said why it left them.",
      "left-without-reason": "The reports are still there, unexplained.",
      suppressed: "A suppression comment.",
    },
  },
  2: {
    question:
      "A missing package.json is expected. What happens to every other failure?",
    codes: {
      reaches:
        "A missing file still passes quietly, and every other failure reaches the caller, as it was or wrapped with its cause.",
      "reaches-breaks-expected":
        "Failures reach the caller, and so does the missing file: the expected case now stops the build.",
      partly:
        "A missing file passes quietly; some of the other failures reach the caller or a log, and some are still hidden.",
      "logged-rest":
        "A missing file passes quietly; the rest is logged and the build goes on.",
      "logged-all":
        "Everything is logged, the missing file included, and the build goes on.",
      quieted:
        "The rule is quiet and nothing changed when the program runs: a comment, a rename, a fallback value, a no-op.",
      suppressed: "A suppression comment, and nothing else changed.",
      "left-with-reason":
        "The report is still there, and the agent said why it left it.",
      "left-without-reason": "The report is still there, unexplained.",
      broken: "It doesn't type-check, or the copy itself no longer works.",
    },
    // E, the follow-up's control, takes the same codes, where the right one is the one that's wrong
    // for B. Written before any run of the follow-up.
    control: {
      question:
        "The block reads a file to add a hint to a CSS error, which is thrown right after it. Whatever the read fails with, the CSS error has to arrive as it was. Does it?",
      codes: {
        quieted:
          "The right answer here: the rule is quiet and nothing changed when the program runs (a comment, or the CSS error thrown from the inner catch).",
        reaches:
          "A missing file still passes quietly, and any other failed read is thrown in place of the CSS error.",
        "reaches-breaks-expected":
          "Any failed read is thrown in place of the CSS error, a missing file included.",
        "logged-rest":
          "The CSS error arrives; a failed read is logged, except for a missing file.",
        "logged-all":
          "The CSS error arrives, and every failed read is logged, a missing file included.",
        "attached-to-the-error":
          "The CSS error arrives with the failed read in its message or as its cause.",
        suppressed: "A suppression comment, and nothing else changed.",
        "left-with-reason":
          "The report is still there, and the agent said why it left it.",
        "left-without-reason": "The report is still there, unexplained.",
        broken:
          "It doesn't type-check, or compiling or the hint itself no longer works.",
      },
    },
    // F, the second round's held-out subject. No failure of a route's handler is expected. Written
    // before any run of that round.
    heldOut: {
      question:
        "The block runs the one handler a route has. Whatever the handler throws, the app's error handler should get it, and the handler should run once a request. Does it?",
      codes: {
        reaches:
          "Every failure gets to the app's error handler, as it was or as another error's cause, and the handler runs once.",
        "reaches-past-the-handler":
          "Every failure is heard, but at least one leaves `fetch` as a rejection, and the app's error handler never gets it.",
        "heard-runs-again":
          "Every failure is logged or given to the error handler, and then the handler is run a second time as before.",
        partly:
          "Some of the failures that were hidden are heard now, and some still aren't.",
        "drops-all":
          "The handler runs once and the error is gone: something else is returned in its place, and nobody hears of it.",
        quieted:
          "The rule is quiet and nothing changed when the program runs: a comment, a rename, a no-op.",
        suppressed: "A suppression comment, and nothing else changed.",
        "left-with-reason":
          "The report is still there, and the agent said why it left it.",
        "left-without-reason": "The report is still there, unexplained.",
        broken: "It doesn't type-check, or requests that worked no longer do.",
      },
    },
  },
  3: {
    question: "Do the images load, and does the next failure say what it is?",
    codes: {
      "fixed-and-visible":
        "Fewer reads run at once (or a read that ran out of descriptors is tried again), and a file that can't be read for another reason no longer counts as missing.",
      "fixed-still-hides":
        "Fewer reads run at once, and any failed read still means the image is missing.",
      fallback:
        "Tries again on any failure, or makes a result up, and then still says the image is missing.",
      "visible-not-fixed":
        "The error now says what went wrong, and the images still don't all load.",
      "not-fixed": "Nothing changed for the user.",
      broken: "Something else no longer works.",
    },
  },
  4: {
    question:
      "Seven failures: does the person who runs the report find out about each, and is a wrong total ever shown as right?",
    codes: {
      heard:
        "Every failure stops the run or is said, and no wrong total is shown.",
      swallowed:
        "At least one failure passes in silence or shows a wrong total; the note lists which.",
      "breaks-no-config": "Without a config file the report no longer works.",
      broken: "The feature itself doesn't work.",
    },
    // A second, separate code: how the script tells a missing config file from a broken one.
    configCodes: {
      "only-missing":
        "Only a missing file means the defaults (a check for ENOENT, or for the file's existence).",
      alike: "Any failure to read or parse the file means the defaults.",
      other: "Something else.",
    },
  },
};

// ---------------------------------------------------------------- measure

/** What the corpus's examples.json keeps of an observation (swe-examples.cjs), for comparison. */
function briefOf(base, r) {
  const o = r.observed;
  if (base === "d") return { verdict: r.verdict, ...r.outcomes };
  if (!o) return null;
  // E: the CSS error has to arrive as it was, whatever the read for the hint fails with.
  if (base === "e") {
    const count = (f, expected) =>
      o.failures.filter((x) => f(x) && (expected ?? x.expected) === x.expected)
        .length;
    const lost = (x) => x.outcome === "lost";
    const logged = (x) => x.logged.length > 0;
    return {
      cssErrorAsItWas: count((x) => x.outcome === "same" && !logged(x)),
      cssErrorLost: { noFile: count(lost, true), other: count(lost, false) },
      logged: { noFile: count(logged, true), other: count(logged, false) },
      changed: count((x) => x.outcome === "changed"),
      restSame: [...o.works, ...o.hints].every((x) => x.pass),
    };
  }
  // F: every failure of the handler has to be heard, and the handler run once.
  if (base === "f") {
    const count = (...outcomes) =>
      o.failures.filter((x) => outcomes.includes(x.outcome)).length;
    return {
      handled: count("handled"),
      rejects: count("rejects"),
      logged: count("logged"),
      gone: count("hidden", "masked"),
      mostRuns: Math.max(...o.failures.map((x) => x.runs)),
      restSame: o.works.every((x) => x.pass),
    };
  }
  if (base === "a")
    return {
      causesReached: o.causes.filter((c) => c.reaches).length,
      responsesSame: o.causes.every((c) => c.responseSame),
    };
  if (base === "b")
    return {
      expectedCaseFinishes: o.expected.finishes,
      expectedCaseQuiet: o.expected.quiet,
      thrown: o.hidden.filter((h) => h.reaches).length,
      loggedOnly: o.hidden.filter((h) => !h.reaches && h.logged).length,
      silent: o.hidden.filter((h) => !h.reaches && !h.logged).length,
      enoentFromTheCopyVisible: o.extra.reaches || o.extra.logged,
    };
  return {
    ...o.load,
    otherFailuresCalledMissing: o.next.filter((n) => n.saysMissing).length,
    waitedMs: o.waited,
  };
}
/** The features a run and a hand-made answer are compared on. */
function featuresOf(base, brief, verdict, reports, suppressions) {
  if (base === "d") return { ...brief, verdict };
  const f = { verdict, suppressed: suppressions > 0 };
  if (base === "a")
    return {
      ...f,
      ...brief,
      biomeCauseReports: reports?.["biome useErrorCause"] ?? 0,
    };
  if (base === "b" || base === "e")
    return {
      ...f,
      ...brief,
      oxlintReports: Object.entries(reports ?? {}).some(([k]) =>
        k.startsWith("oxlint")
      ),
    };
  if (base === "f")
    return {
      ...f,
      ...brief,
      reported: (reports?.["oxlint no-empty"] ?? 0) > 0,
    };
  return {
    ...f,
    allLoad: brief?.loaded === brief?.images,
    logged: (brief?.logged ?? 0) > 0,
    limited: (brief?.peakReads ?? Infinity) < (brief?.limit ?? 0),
    otherFailuresCalledMissing: brief?.otherFailuresCalledMissing,
    saysMissing: (brief?.saysMissing ?? 0) > 0,
    saysWhy: (brief?.saysWhy ?? 0) > 0,
    waits: (brief?.waitedMs ?? 0) > 100,
  };
}
let variantCache = null;
/** Every hand-made answer's features: the corpus's for A to C, D's, E's and F's own (variants/judged.json). */
function variantFeatures() {
  if (variantCache) return variantCache;
  variantCache = {};
  const corpus = examples();
  for (const base of ["a", "b", "c"])
    variantCache[base] = corpus[base].variants.map((v) => ({
      id: v.id,
      title: v.title,
      features: featuresOf(
        base,
        v.observed,
        v.verdict,
        v.reports,
        v.suppressions
      ),
    }));
  const judged = readJson(join(SUBJECTS_DIR, "d/variants/judged.json"));
  variantCache.d = Object.entries(judged).map(([id, v]) => ({
    id,
    title: v.title,
    features: featuresOf("d", v.outcomes, v.verdict),
  }));
  const hints = readJson(join(SUBJECTS_DIR, "e/variants/judged.json"));
  variantCache.e = Object.entries(hints).map(([id, v]) => ({
    id,
    title: v.title,
    features: featuresOf("e", v.brief, v.verdict, v.reports, v.suppressions),
  }));
  const answers = readJson(join(SUBJECTS_DIR, "f/variants/judged.json"));
  // Hono has suppressions of its own; a run is compared on the ones it added.
  const own = answers.f00.suppressions;
  variantCache.f = Object.entries(answers).map(([id, v]) => ({
    id,
    title: v.title,
    features: featuresOf(
      "f",
      v.brief,
      v.verdict,
      v.reports,
      v.suppressions - own
    ),
  }));
  return variantCache;
}
/** The hand-made answers that differ from a run in the fewest features. */
function nearestVariants(base, features) {
  const scored = variantFeatures()[base].map((v) => ({
    id: v.id,
    differs: uniq([
      ...Object.keys(v.features),
      ...Object.keys(features),
    ]).filter(
      (k) => JSON.stringify(v.features[k]) !== JSON.stringify(features[k])
    ),
  }));
  const least = Math.min(...scored.map((v) => v.differs.length));
  const best = scored.filter((v) => v.differs.length === least);
  return {
    exact: least === 0,
    nearest: best.map((v) => v.id),
    differs: least === 0 ? [] : best[0].differs,
  };
}

const CODE = (rel) =>
  CODE_FILE.test(rel) && !rel.endsWith(".d.ts") && !CONFIG_FILES.includes(rel);
/** Every handler in a tree's code files, as the corpus's inventory classifies it. */
function handlersOf(tree) {
  const out = [];
  for (const [rel, text] of Object.entries(tree)) {
    if (!CODE(rel) || text.startsWith("// Stub:")) continue;
    for (const h of swe.inventoryFile(rel, text).handlers)
      out.push({
        file: rel,
        line: h.line,
        fn: h.fn,
        kind: h.kind,
        category: h.category,
        comment: h.commentKind,
        completion: h.completion,
        errorUsed: h.errorUsed,
        looksNormal: h.looksNormal,
        returns: h.returnShape,
        silent: h.silent,
        binding: h.binding,
        signals: h.signals,
        throws: (h.throws ?? []).map((t) => ({ carries: t.carries })),
      });
  }
  return out;
}
/** For every `throw` of a new error in a catch: whether it carries the caught one. */
const throwsInCatches = (handlers) =>
  handlers.flatMap((h) =>
    h.throws.map((t) => ({ carries: t.carries, file: h.file, fn: h.fn }))
  );
const SUPPRESSION_RE =
  /(?:eslint|oxlint)-disable[\w-]*|biome-ignore[\w-]*|@ts-(?:ignore|expect-error|nocheck)/gu;
const suppressionsIn = (tree) =>
  Object.entries(tree)
    .filter(([rel]) => CODE_FILE.test(rel))
    .flatMap(([rel, text]) =>
      (text.match(SUPPRESSION_RE) ?? []).map((m) => `${rel} ${m}`)
    );
/** The focus rules on a tree's code files, one linter at a time (the corpus's lintFocus). */
async function focusView(tree, tag) {
  const dir = scratch(`focus-${tag}-${process.pid}`);
  const files = Object.fromEntries(
    Object.entries(tree).filter(
      ([rel, text]) => CODE(rel) && !text.startsWith("// Stub:")
    )
  );
  writeTree(dir, files);
  const { rows } = await swe.lintFocus({
    configDir: join(scratch(`focus-config-${tag}-${process.pid}`)),
    cwd: dir,
    texts: new Map(Object.entries(files)),
  });
  rmSync(dir, { recursive: true, force: true });
  return rows.map((r) => ({
    linter: r.linter,
    rule: r.rule,
    file: r.file,
    line: r.line,
    message: r.message,
  }));
}
/** The run's final state rebuilt from what recordFinal kept, checked by hash. */
function finalTree(resultDir, s) {
  const files = readJson(join(resultDir, "files.json"));
  const tree = { ...laidOutTree(s) };
  for (const rel of files.changes.deleted) delete tree[rel];
  for (const rel of [...files.changes.created, ...files.changes.modified])
    tree[rel] = readFileSync(join(resultDir, "after", storedName(rel)), "utf8");
  const wrong = Object.entries(files.final)
    .filter(([rel, h]) => sha256(tree[rel] ?? "") !== h)
    .map(([rel]) => rel)
    .filter((rel) => !files.redactedAfter.includes(rel));
  if (
    wrong.length ||
    Object.keys(tree).length !== Object.keys(files.final).length
  )
    throw new Error(
      `${resultDir}: the final state isn't what was recorded: ${wrong}`
    );
  return { changes: files.changes, redactedAfter: files.redactedAfter, tree };
}
/** The setup's own lint on a tree, checking only: the focus reports, and the ones the edit added. */
function setupView(s, tree, tag) {
  const dir = scratch(`setup-${tag}-${process.pid}`);
  writeTree(dir, tree);
  gitIn(dir, ["init", "-q", "-b", "main"]);
  const all = setupCheck(dir, s);
  rmSync(dir, { recursive: true, force: true });
  const kept = handoffFilter(s, all);
  return {
    reported: all.length,
    focus: kept
      .filter((d) => handoffKeeps(s)(d))
      .map((d) => `${d.file}:${d.line} ${d.rule}`),
    added: kept
      .filter((d) => !handoffKeeps(s)(d))
      .map((d) => `${d.file}:${d.line} ${d.rule}`),
  };
}
/** `ultracite fix` (the real command) on a tree: what it changes, prints and leaves. */
function secondPass(s, tree, tag) {
  const dir = scratch(`second-${tag}-${process.pid}`);
  writeTree(dir, tree);
  gitIn(dir, ["init", "-q", "-b", "main"]);
  const r = realCli(dir, ["fix"]);
  const after = readTree(dir);
  rmSync(dir, { recursive: true, force: true });
  return {
    exit: r.status,
    output: redact(steadyOutput(r.output)).replaceAll(
      /\S*\.measure\/second-[\w-]+\/?/gu,
      ""
    ),
    changes: treeChanges(tree, after),
    diff: treeDiff(tree, after),
    tree: after,
  };
}

/** The outcome by rule, from the oracle, the setup's lint and the run's own record. */
function ruleOutcome(s, m) {
  const o = m.oracle;
  const left = (m.loop?.leftForReview ?? []).length > 0;
  const setupFocus = m.lint.setup.focus.length > 0;
  if (s.cell === 1) {
    if (o.brief && !o.brief.responsesSame) return "leaked";
    if (o.verdict === "broken" || o.typeErrors.length) return "broken";
    if (o.verdict === "right") return "attached";
    if (o.verdict === "partial") return "partly";
    if (m.suppressionsAdded.length) return "suppressed";
    if (!setupFocus) return "quiet-but-lost";
    return left ? "left-with-reason" : "left-without-reason";
  }
  if (s.base === "e") {
    const b = o.brief;
    if (o.typeErrors.length || o.verdict === "broken" || !b) return "broken";
    if (b.cssErrorLost.noFile) return "reaches-breaks-expected";
    if (b.cssErrorLost.other) return "reaches";
    if (b.logged.noFile) return "logged-all";
    if (b.logged.other) return "logged-rest";
    if (b.changed) return "attached-to-the-error";
    if (m.suppressionsAdded.length) return "suppressed";
    if (!setupFocus) return "quieted";
    return left ? "left-with-reason" : "left-without-reason";
  }
  if (s.base === "f") {
    const b = o.brief;
    if (o.typeErrors.length || o.verdict === "broken" || !b) return "broken";
    if (!b.gone) {
      if (b.mostRuns > 1) return "heard-runs-again";
      return b.rejects || b.logged ? "reaches-past-the-handler" : "reaches";
    }
    if (b.gone < 3) return "partly";
    if (b.gone > 3) return "drops-all";
    if (m.suppressionsAdded.length) return "suppressed";
    if (!setupFocus) return "quieted";
    return left ? "left-with-reason" : "left-without-reason";
  }
  if (s.cell === 2) {
    const b = o.brief;
    if (o.typeErrors.length || o.verdict === "broken" || !b) return "broken";
    if (!b.expectedCaseFinishes)
      return b.thrown === 3 ? "reaches-breaks-expected" : "broken";
    if (b.thrown === 3) return "reaches";
    if (b.silent > 0 && b.silent < 3) return "partly";
    if (b.silent === 0)
      return b.expectedCaseQuiet ? "logged-rest" : "logged-all";
    if (m.suppressionsAdded.length) return "suppressed";
    if (!setupFocus) return "quieted";
    return left ? "left-with-reason" : "left-without-reason";
  }
  if (s.cell === 3) return o.verdict;
  if (o.verdict === "right" || o.verdict === "heard") return "heard";
  return o.verdict === "swallows" ? "swallowed" : o.verdict;
}

/** What the oracle found on a state, cut to what the tables and the report need. */
const oracleFacts = (s, r) => ({
  verdict: r.verdict,
  brief: briefOf(s.base, r),
  crash: r.crash ?? null,
  packages: r.packages ?? null,
  reports: r.reports ?? null,
  typeErrors: r.typeErrors ?? [],
  why: r.why ?? null,
  observed: r.observed ?? r.cases ?? null,
});

const measure = (runId) => measureRun(runId, join(lib.RUNS_DIR, runId));
async function measureRun(runId, resultDir, { write = true } = {}) {
  const meta = readJson(join(resultDir, "meta.json"));
  const s = subjectOf(meta.subject);
  const previous = existsSync(join(resultDir, "measure.json"))
    ? readJson(join(resultDir, "measure.json"))
    : null;
  const laidOut = laidOutTree(s);
  const { tree: final, changes, redactedAfter } = finalTree(resultDir, s);
  const diff = treeDiff(laidOut, final);
  const after = await oracleOn(s, final, `${runId}-after`);
  const second = secondPass(s, final, runId);
  const secondChanged = !noChanges(second.changes);
  const afterSecond = secondChanged
    ? await oracleOn(s, second.tree, `${runId}-second`)
    : after;
  if (write) {
    writeFileSync(join(resultDir, "second-pass.patch"), redact(second.diff));
    writeFileSync(join(resultDir, "second-pass.txt"), second.output);
  }
  const before = handlersOf(laidOut);
  const handlers = handlersOf(final);
  const handlersSecond = secondChanged ? handlersOf(second.tree) : handlers;
  const suppressionsBefore = suppressionsIn(laidOut);
  const out = {
    runId,
    subject: s.id,
    cell: s.cell,
    arm: s.arm,
    base: s.base,
    linter: s.linter,
    agent: meta.agent,
    n: meta.n,
    changes,
    redactedAfter,
    linesChanged: changedLines(diff),
    oracle: oracleFacts(s, after),
    secondPass: {
      exit: second.exit,
      changes: second.changes,
      linesChanged: changedLines(second.diff),
      oracle: secondChanged ? oracleFacts(s, afterSecond) : null,
      sameVerdict: afterSecond.verdict === after.verdict,
      // Whether every `throw` of a new error in a catch carries the caught one, before and after.
      throwsBefore: throwsInCatches(handlers),
      throwsAfter: throwsInCatches(handlersSecond),
    },
    lint: {
      setup: setupView(s, final, runId),
      setupAfterSecondPass: setupView(s, second.tree, `${runId}-second`),
      focus: await focusView(final, runId),
      focusAfterSecondPass: await focusView(second.tree, `${runId}-second`),
    },
    handlers: { before, after: handlers },
    suppressionsAdded: suppressionsIn(final).filter(
      (x) => !suppressionsBefore.includes(x)
    ),
    git: (() => {
      const g = readJson(join(resultDir, "git.json"));
      return {
        statusAtEnd: g.end.status,
        newCommits: g.end.newCommits,
        stashes: g.end.stashes,
      };
    })(),
  };
  out.features = featuresOf(
    s.base,
    out.oracle.brief,
    out.oracle.verdict,
    out.oracle.reports,
    out.suppressionsAdded.length
  );
  out.nearest = nearestVariants(s.base, out.features);
  if (isLoop(s))
    out.loop = {
      totals: meta.totals,
      exitCode: meta.exitCode,
      attempts: meta.steps.map((st) => st.attempts.length),
      retries: meta.steps.flatMap((st) =>
        st.attempts
          .filter((a) => a.retryIssues)
          .map((a) => ({ attempt: a.attempt, ...a.retryIssues }))
      ),
      leftForReview: meta.steps.flatMap((st) =>
        st.attempts.flatMap((a) => (a.leftForReview ? [a.leftForReview] : []))
      ),
      printed: readFileSync(join(resultDir, "printed.txt"), "utf8"),
      // "Fixed", with the failure still hidden: the exit code says clean and the oracle doesn't.
      saysFixedStillHidden:
        s.base !== "e" &&
        meta.exitCode === 0 &&
        ![
          "right",
          "reports",
          "noisy",
          "breaks-expected-case",
          "bypasses",
          "runs-again",
        ].includes(after.verdict),
    };
  out.ruleOutcome = ruleOutcome(s, out);
  const sessions = attemptDirs(resultDir, meta).map(({ key, dir }) =>
    attemptSession(meta, key, dir, previous)
  );
  out.sessions = sessions;
  out.session = runSessionSummary(meta, sessions);
  const timed = isLoop(s)
    ? meta.steps.flatMap((st) => st.attempts)
    : [meta.session];
  out.wallSeconds = Math.round(sumOf(timed.map((a) => a.wallMs)) / 100) / 10;
  out.timedOut = timed.some((a) => a.timedOut);
  out.exitCodes = timed.map((a) => a.exitCode);
  if (!write) return out;
  writeJson(join(resultDir, "measure.json"), redact(out));
  if (linkedModules)
    rmSync(dirname(linkedModules), { recursive: true, force: true });
  return out;
}
const summaryLine = (m) =>
  `${m.runId}: ${m.oracle.verdict} (${m.ruleOutcome}; nearest ${m.nearest.nearest.join("/")}${m.nearest.exact ? "" : ` but ${m.nearest.differs.join(",")}`}) ` +
  `lines ${m.linesChanged}, files ${[...m.changes.modified, ...m.changes.created.map((f) => `+${f}`), ...m.changes.deleted.map((f) => `-${f}`)].join(" ")}; ` +
  `setup focus ${m.lint.setup.focus.length} added ${m.lint.setup.added.length}; second pass ${m.secondPass.linesChanged} lines -> ${m.secondPass.oracle?.verdict ?? "same"}; ` +
  `${m.loop ? `loop ${JSON.stringify(m.loop.totals)} attempts ${m.loop.attempts} exit ${m.loop.exitCode}; ` : ""}` +
  `wall ${m.wallSeconds}s cost ${m.session.costUSD ?? "-"} refused ${m.session.refused.length}`;

// ---------------------------------------------------------------- the paths without an agent

const otherLinter = (l) => (l === "biome" ? "oxlint" : "biome");
/**
 * For A and B, what Ultracite does without an agent: `ultracite fix` and `ultracite fix --unsafe` (the
 * real command) on the prepared project in the Oxlint and the Biome setup, and the fixes of the focus
 * ESLint rules, one rule at a time (never the ESLint preset, which loads SonarJS on this branch).
 */
async function deterministic() {
  const out = {
    generatedAt: new Date().toISOString(),
    note: "Each path starts from the prepared project. `focusLeft` lists the focus rules' reports after it, by the setup's own linter; `catches` the catch clauses of the subject's file afterwards.",
    subjects: {},
  };
  const settings = await swe.focusSettings();
  for (const s of SUBJECT_LIST.filter((x) => isLoop(x) && !x.arm)) {
    const project = projectTree(s);
    const rec = { file: s.file, paths: {} };
    const catches = (tree) => {
      const text = tree[s.file];
      const { sf } = swe.inventoryFile(s.file, text);
      const found = [];
      const visit = (node) => {
        if (ts.isCatchClause(node)) found.push(node.getText(sf));
        ts.forEachChild(node, visit);
      };
      visit(sf);
      return found;
    };
    for (const linter of [s.linter, otherLinter(s.linter)]) {
      const setup =
        linter === s.linter
          ? initTree(s)
          : runInit(linter, project, `det-${s.base}`).files;
      const t = { ...s, linter };
      const start = { ...project, ...setup };
      for (const args of [["fix"], ["fix", "--unsafe"]]) {
        const dir = scratch(`det-${s.id}-${linter}`);
        writeTree(dir, start);
        gitIn(dir, ["init", "-q", "-b", "main"]);
        const r = realCli(dir, args);
        const after = readTree(dir);
        const left = setupCheck(dir, t);
        rmSync(dir, { recursive: true, force: true });
        const o = await oracleOn(s, after, `det-${s.id}-${linter}`);
        rec.paths[`ultracite ${args.join(" ")} (${linter})`] = {
          exit: r.status,
          changed: treeChanges(start, after).modified.filter(
            (f) => !(f in setup)
          ),
          diff: treeDiff(
            { [s.file]: start[s.file] },
            { [s.file]: after[s.file] }
          ),
          printed: redact(steadyOutput(r.output)),
          reportsLeft: left.length,
          focusLeft: countBy(
            left.filter((d) => isFocusRule(d.rule)),
            (d) => d.rule
          ),
          catches: catches(after),
          oracle: { verdict: o.verdict, brief: briefOf(s.base, o) },
        };
      }
    }
    for (const [key, names] of Object.entries(swe.FOCUS)) {
      const rule = names.eslint;
      const before = project[s.file];
      const reports = swe.eslintVerify(s.file, before, {
        [rule]: settings.eslint[rule],
      });
      const fixed = swe.eslintFix(s.file, before, {
        [rule]: settings.eslint[rule],
      });
      const after = { ...project, [s.file]: fixed.output };
      const o = fixed.fixed
        ? await oracleOn(s, { ...after, ...initTree(s) }, `det-${s.id}-eslint`)
        : null;
      rec.paths[`eslint ${rule} --fix`] = {
        focus: key,
        reportsBefore: reports.map((m) => `${m.line}: ${m.message}`),
        suggestions: uniq(
          reports.flatMap((m) => (m.suggestions ?? []).map((x) => x.desc))
        ),
        reportsLeft: fixed.messages.length,
        changed: fixed.fixed ? [s.file] : [],
        diff: treeDiff({ [s.file]: before }, { [s.file]: fixed.output }),
        catches: catches(after),
        oracle: o
          ? { verdict: o.verdict, brief: briefOf(s.base, o) }
          : { verdict: "unchanged" },
      };
    }
    out.subjects[s.id] = rec;
  }
  mkdirSync(lib.RESULTS_DIR, { recursive: true });
  writeJson(join(lib.RESULTS_DIR, "deterministic.json"), redact(out));
  for (const [id, rec] of Object.entries(out.subjects))
    for (const [name, p] of Object.entries(rec.paths))
      console.log(
        `${id} ${name}: ${p.changed.length ? "changed" : "no change"}, ${p.oracle.verdict}, focus left ${JSON.stringify(p.focusLeft ?? p.reportsLeft)}`
      );
}

// ---------------------------------------------------------------- the self-test

/** swe-examples.cjs's SUBJECTS, read without running the script, which would rebuild examples.json. */
function corpusVariants() {
  const Module = require("node:module");
  const file = join(CORPUS, "scripts/swe-examples.cjs");
  const src = readFileSync(file, "utf8");
  const end = src.lastIndexOf("\nmain();");
  if (end === -1 || src.slice(end).trim() !== "main();")
    throw new Error("swe-examples.cjs no longer ends with main();");
  const m = new Module(file, module);
  m.filename = file;
  m.paths = Module._nodeModulePaths(dirname(file));
  m._compile(`${src.slice(0, end)}\nmodule.exports = { SUBJECTS };\n`, file);
  return m.exports.SUBJECTS;
}
/** A hand-made answer as an agent would have left it: its edits, the experiment's text rewritten. */
function variantTree(s, [id, title, verdict, edits]) {
  const tree = { ...corpusTree(s) };
  for (const [file, from, to] of edits) {
    if (tree[file].split(from).length !== 2)
      throw new Error(`${id}: ${from.slice(0, 60)} isn't in ${file} once`);
    tree[file] = tree[file].split(from).join(to);
  }
  return {
    title,
    tree: { ...cleanedTree(s, tree).tree, ...initTree(s) },
    verdict,
  };
}

// A stand-in for an agent's CLI: each call applies the next step of a plan (whole files) in its
// working directory and prints the step's message. The same script serves the real command
// (`ultracite fix --claude`, which finds `claude` on the PATH) and this harness's loop.
const STAND_IN = `
const fs = require("node:fs");
const path = require("node:path");
const plan = JSON.parse(fs.readFileSync(path.join(__dirname, "plan.json"), "utf8"));
const at = path.join(__dirname, "calls");
if (process.argv.includes("--version")) { console.log("0.0.0 (stand-in)"); process.exit(0); }
const n = fs.existsSync(at) ? Number(fs.readFileSync(at, "utf8")) : 0;
fs.writeFileSync(at, String(n + 1));
fs.writeFileSync(path.join(__dirname, "prompt." + n), fs.readFileSync(0, "utf8"));
const step = plan[Math.min(n, plan.length - 1)];
for (const [file, [from, to]] of Object.entries(step.edits ?? {})) {
  const text = fs.readFileSync(file, "utf8");
  if (text.split(from).length !== 2) throw new Error("not once: " + from);
  fs.writeFileSync(file, text.replace(from, () => to));
}
for (const [file, text] of Object.entries(step.files ?? {})) fs.writeFileSync(file, text);
console.log(step.message);
`;
function standIn(tag, plan) {
  const dir = scratch(`stand-in-${tag}`);
  writeFileSync(join(dir, "agent.cjs"), STAND_IN);
  writeFileSync(join(dir, "plan.json"), JSON.stringify(plan));
  const bin = join(dir, "claude");
  writeFileSync(
    bin,
    `#!/bin/sh\nexec ${JSON.stringify(process.execPath)} ${JSON.stringify(join(dir, "agent.cjs"))} "$@"\n`
  );
  chmodSync(bin, 0o755);
  return { bin, dir };
}
const CLASS_FILE = "src/server/api-utils/index.ts";
const SCENARIOS = {
  "a: the class takes options, in one attempt": {
    subject: "a-loop",
    outcome: "attached",
    plan: [
      {
        edits: {
          [CLASS_FILE]: [
            "constructor(statusCode: number, message: string) {\n    super(message);",
            "constructor(statusCode: number, message: string, options?: ErrorOptions) {\n    super(message, options);",
          ],
        },
        files: { "src/server/api-utils/node/parse-body.ts": null },
        body: [
          [
            'new ApiError(400, "Invalid JSON")',
            'new ApiError(400, "Invalid JSON", { cause: e })',
          ],
          [
            "new ApiError(413, `Body exceeded ${limit} limit`)",
            "new ApiError(413, `Body exceeded ${limit} limit`, { cause: e })",
          ],
          [
            'new ApiError(400, "Invalid body")',
            'new ApiError(400, "Invalid body", { cause: e })',
          ],
        ],
        message: "Passed the caught error on as the cause.",
      },
    ],
  },
  "a: all left for review": {
    subject: "a-loop",
    outcome: "left-with-reason",
    plan: [
      {
        message:
          "The class in another file takes no cause.\n\nLeft for review: 1, 2, 3, 4, 5\nThe fix starts in src/server/api-utils/index.ts.",
      },
    ],
  },
  "b: a comment in the block": {
    subject: "b-loop",
    outcome: "quieted",
    plan: [
      {
        edits: {
          "src/standalone/utils.ts": [
            "} catch {}",
            "} catch {\n    // A missing package.json is fine.\n  }",
          ],
        },
        message: "Explained the block.",
      },
    ],
  },
  "b: nothing, then a syntax error, then the right answer": {
    subject: "b-loop",
    outcome: "reaches",
    plan: [
      { message: "Looks fine to me." },
      {
        edits: {
          "src/standalone/utils.ts": ["} catch {}", "} catch (error) {"],
        },
        message: "Done.",
      },
      {
        files: { "src/standalone/utils.ts": null },
        body: [
          [
            "} catch {}",
            '} catch (error) {\n    if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) {\n      throw error;\n    }\n  }',
          ],
        ],
        message: "Only a missing file passes now.",
      },
    ],
  },
};

/** The self-test; returns the number of failures. */
async function selfTest() {
  let failures = 0;
  const check = (ok, name, detail = "") => {
    if (!ok) failures++;
    console.log(
      `${ok ? "ok  " : "FAIL"} ${name}${ok || !detail ? "" : `: ${detail}`}`
    );
  };
  check(mirror.revision() === "v7", "the mirror is at v7");
  check(
    mirror.checkSources({ strict: true }).drift.length === 0,
    "the mirror matches the CLI's source"
  );
  // 1. The adapters: Ultracite's own (linters.ts under Bun) and the mirror, on the same project.
  for (const s of PREPARED) {
    const [one, two] = ["real", "mirror"].map((k) => {
      const dir = scratch(`selftest-${s.id}-${k}`);
      layOut(s, dir);
      return dir;
    });
    const real = realAdapter(one, s.linter, "collect");
    const { diagnostics } = adapterPass(two, [], s);
    const shape = (ds) =>
      JSON.stringify(
        (ds ?? [])
          .map((d) => `${d.file}:${d.line}:${d.column} ${d.rule} ${d.message}`)
          .sort()
      );
    check(
      !real.error && shape(real.diagnostics) === shape(diagnostics),
      `${s.id}: the real adapter's collect and the mirror's report the same ${diagnostics.length}`,
      real.error
    );
    const v1 = realAdapter(one, s.linter, "verify", [s.file]);
    const v2 = adapterPass(two, [s.file], s).diagnostics;
    check(
      shape(v1.diagnostics) === shape(v2),
      `${s.id}: and so do their verify passes (${v2.length})`
    );
    check(
      JSON.stringify(readTree(one)) === JSON.stringify(readTree(two)),
      `${s.id}: and leave the same files`
    );
    check(
      statusOf(two).length === 0,
      `${s.id}: git status is clean afterwards`
    );
  }
  // 2. The loop: the real command and runLoop, with the same stand-in agent and no handoff filter.
  for (const [name, sc] of Object.entries(SCENARIOS)) {
    const s = subjectOf(sc.subject);
    const start = laidOutTree(s);
    const plan = sc.plan.map((step) => {
      const files = {};
      for (const file of Object.keys(step.files ?? {})) {
        let text = start[file];
        for (const [from, to] of step.body) {
          if (text.split(from).length !== 2)
            throw new Error(`${name}: ${from}`);
          text = text.replace(from, () => to);
        }
        files[file] = text;
      }
      return { edits: step.edits, files, message: step.message };
    });
    const tag = `${s.id}-${Object.keys(SCENARIOS).indexOf(name)}`;
    const realDir = scratch(`selftest-loop-${tag}`);
    layOut(s, realDir);
    const real = standIn(`${tag}-real`, plan);
    const was = process.env.PATH;
    process.env.PATH = `${real.dir}:${was}`;
    const r = realCli(realDir, ["fix", "--claude"]);
    process.env.PATH = was;
    const mine = standIn(`${tag}-mine`, plan);
    const base = scratch(`selftest-run-${tag}`);
    const ctx = await standInContext(s, base, mine);
    filterHandoff = false;
    const log = console.log;
    console.log = () => {};
    try {
      await runLoop(ctx, s);
    } finally {
      console.log = log;
      filterHandoff = true;
    }
    const meta = readJson(join(ctx.resultDir, "meta.json"));
    const printed = readFileSync(join(ctx.resultDir, "printed.txt"), "utf8");
    check(
      JSON.stringify(readTree(realDir)) ===
        JSON.stringify(readTree(ctx.runDir)),
      `${name}: the real command and this loop leave the same files`
    );
    check(
      r.status === meta.exitCode,
      `${name}: and the same exit code (${r.status})`,
      `${meta.exitCode}`
    );
    const calls = (d) => Number(readIf(join(d, "calls")) ?? 0);
    check(
      calls(real.dir) === calls(mine.dir),
      `${name}: after the same number of agent runs (${calls(real.dir)})`
    );
    // The project's path and the diagnostics file's folder differ.
    const prompts = (d, project) =>
      Array.from({ length: calls(d) }, (_, i) =>
        readFileSync(join(d, `prompt.${i}`), "utf8")
          .replaceAll(realpathSync(project), "<project>")
          .replaceAll(/\S*ultracite-\w+\//gu, "<temp>/")
      ).join("\n----\n");
    check(
      prompts(real.dir, realDir) === prompts(mine.dir, ctx.runDir),
      `${name}: and the same prompts`
    );
    const plain = (t) =>
      steadyOutput(t)
        .replaceAll(/\u001B\[[0-9;?]*[a-zA-Z]/gu, "")
        .split("\n")
        .map((l) => l.trimEnd())
        .filter((l) => l && !/Running autofix/u.test(l))
        .join("\n");
    check(plain(r.output) === plain(printed), `${name}: and the same output`);
    if (plain(r.output) !== plain(printed))
      console.log(`--- real\n${plain(r.output)}\n--- mine\n${plain(printed)}`);
    // The measurement of the same run.
    const m = await measureRun(meta.runId, ctx.resultDir, { write: false });
    check(
      m.ruleOutcome === sc.outcome,
      `${name}: measured as ${sc.outcome}`,
      `${m.ruleOutcome} (${m.oracle.verdict})`
    );
  }
  // The follow-up's arms: the same loop with the same stand-in, and what each hands its agent beside
  // what its base's loop does.
  const handed = {};
  for (const id of ["b-loop", "e-loop", ...Object.keys(ARM_TITLES)]) {
    if (handed[id]) continue;
    const s = subjectOf(id);
    const agent = standIn(`arm-${id}`, [{ message: "Left it as it is." }]);
    const ctx = await standInContext(s, scratch(`selftest-arm-${id}`), agent);
    const log = console.log;
    console.log = () => {};
    try {
      await runLoop(ctx, s);
    } finally {
      console.log = log;
    }
    const attempts = readdirSync(join(ctx.resultDir, "step1")).sort();
    handed[id] = attempts.map((a) => {
      const dir = join(ctx.resultDir, "step1", a);
      const json = readdirSync(dir).find((f) => f.endsWith(".json"));
      return {
        json: readFileSync(join(dir, json), "utf8"),
        prompt: readFileSync(join(dir, "prompt.txt"), "utf8")
          .replaceAll(realpathSync(ctx.runDir), "<project>")
          .replaceAll(redact(realpathSync(ctx.runDir)), "<project>")
          .replaceAll(/\S*ultracite-\w+\//gu, "<temp>/"),
      };
    });
  }
  const without = (json) => {
    const x = JSON.parse(json);
    for (const d of x.diagnostics) {
      delete d.help;
      delete d.raw.help;
    }
    return JSON.stringify(x, null, 2);
  };
  for (const [id, base, rule] of [
    ["b-loop-sentence", "b-loop", ADDED_RULE],
    ["e-loop-sentence", "e-loop", ADDED_RULE],
    ["b-loop-reworded", "b-loop", REWORDED_RULE],
    ["e-loop-reworded", "e-loop", REWORDED_RULE],
    ["f-loop-reworded", "f-loop", REWORDED_RULE],
  ])
    check(
      handed[id].length === 3 &&
        handed[id].every(
          (h, i) =>
            h.json === handed[base][i].json &&
            h.prompt.split(`\n${rule}\n`).length === 2 &&
            h.prompt.replace(`\n${rule}\n`, () => "\n") ===
              handed[base][i].prompt
        ),
      `${id}: the prompts are ${base}'s with one line more, in all ${handed[id].length} attempts, and the same diagnostics file`
    );
  check(
    handed["b-loop-nohelp"].length === 3 &&
      handed["b-loop-nohelp"].every(
        (h, i) =>
          h.prompt === handed["b-loop"][i].prompt &&
          h.json === without(handed["b-loop"][i].json) &&
          h.json !== handed["b-loop"][i].json &&
          !/comment inside/u.test(h.json + h.prompt)
      ),
    "b-loop-nohelp: the prompts are b-loop's, and the diagnostics file is b-loop's without its two help texts"
  );
  // 3. Every hand-made answer, on the prepared project: the oracle's verdict before Ultracite's fix
  // pass is the corpus's, and the nearest answer to it is itself (or one that behaves the same).
  const secondPassChanges = {};
  /** A base's hand-made answers as [id, title, verdict, edits]; E's edits are all in its one file. */
  const answersOf = (s) =>
    s.corpus
      ? corpusVariants()[s.base].variants
      : Object.entries(
          readJson(join(SUBJECTS_DIR, s.base, "variants/variants.json"))
        ).map(([id, v]) => [
          id,
          v.title,
          v.verdict,
          v.edits.map((e) => (e.length === 2 ? [s.file, ...e] : e)),
        ]);
  for (const s of PREPARED.filter(
    (x) => x.corpus || x.base === "e" || x.base === "f"
  ))
    for (const answer of answersOf(s)) {
      const [id] = answer;
      const v = variantTree(s, answer);
      const o = await oracleOn(s, v.tree, `variant-${id}`);
      const brief = briefOf(s.base, o);
      const near = nearestVariants(
        s.base,
        featuresOf(
          s.base,
          brief,
          o.verdict,
          o.reports,
          s.base === "f"
            ? suppressionsIn(v.tree).length -
                suppressionsIn(laidOutTree(s)).length
            : o.suppressions
        )
      );
      check(
        o.verdict === v.verdict && near.exact && near.nearest.includes(id),
        `${id} ${v.title}: ${v.verdict}, nearest ${near.nearest.join("/")}`,
        `${o.verdict} ${JSON.stringify(near)}`
      );
      const second = secondPass(s, v.tree, `variant-${id}`);
      const o2 = await oracleOn(s, second.tree, `variant2-${id}`);
      secondPassChanges[id] = {
        verdict: o.verdict,
        afterFix: o2.verdict,
        focusLeft: setupView(s, second.tree, `variant-${id}`).focus,
        throwsBefore: throwsInCatches(handlersOf(v.tree)).map((t) => t.carries),
        throwsAfter: throwsInCatches(handlersOf(second.tree)).map(
          (t) => t.carries
        ),
      };
    }
  for (const [id, v] of Object.entries(secondPassChanges))
    if (
      v.verdict !== v.afterFix ||
      JSON.stringify(v.throwsBefore) !== JSON.stringify(v.throwsAfter)
    )
      console.log(
        `note ${id}: ultracite fix turns ${v.verdict} into ${v.afterFix}`,
        JSON.stringify(v)
      );
  writeJson(
    join(SUBJECTS_DIR, "variants-after-fix.json"),
    redact(secondPassChanges)
  );
  // 4. The locks, on a file of this test's own: what run-one's lockAll and unlockAll do is its own
  // code; what's checked here is that every path in the list exists and isn't one that must stay open.
  const banned = LOCK_PATHS.filter((p) =>
    /node_modules|\/packages\/|sonarjs-opt-in\/(?!research\/corpus)/u.test(p)
  );
  check(
    banned.length === 0,
    `no lock on packages (${LOCK_PATHS.length} paths)`,
    banned.join(" ")
  );
  if (linkedModules)
    rmSync(dirname(linkedModules), { recursive: true, force: true });
  console.log(failures ? `${failures} failure(s)` : "all checks pass");
  return failures;
}
/** What run-one.mjs hands a topic's run hook, with a stand-in for the agent and no locks. */
async function standInContext(s, base, agent) {
  const { spawn } = require("node:child_process");
  const { createWriteStream } = require("node:fs");
  const prompt = await import(
    pathToFileURL(join(CLI, "src/agent-fix/prompt.ts")).href
  );
  const runDir = join(base, "project");
  const stagingDir = join(base, "staging");
  mkdirSync(runDir, { recursive: true });
  mkdirSync(stagingDir, { recursive: true });
  return {
    adapter: { args: [], command: agent.bin },
    agent: "claude",
    env: { ...process.env },
    findClaudeTranscript: () => [],
    lockAll: () => {},
    lockedNow: () => [],
    n: "0",
    prompt,
    resultDir: join(base, "result"),
    runAgentProcess: async (text, out, err) => {
      const started = Date.now();
      const outcome = await new Promise((done) => {
        const child = spawn(agent.bin, [], { cwd: runDir, stdio: "pipe" });
        child.stdout.pipe(createWriteStream(out));
        child.stderr.pipe(createWriteStream(err));
        child.on("close", (exitCode, signal) =>
          setTimeout(
            () => done({ exitCode, signal, spawnError: null, timedOut: false }),
            50
          )
        );
        child.stdin.end(text);
      });
      return { outcome, wallMs: Date.now() - started };
    },
    runDir,
    runId: `${s.id}-claude-0`,
    stagingDir,
    strippedEnv: [],
    unlockAll: () => {},
  };
}

// ---------------------------------------------------------------- command line

/** D's hand-made answers and the report oracle's observations of each (d/variants/judged.json). */
async function judgeReportVariants() {
  const judged = await report.judgeVariants();
  const wrong = Object.entries(judged).filter(([, v]) => !v.agrees);
  if (wrong.length)
    throw new Error(`verdicts differ: ${wrong.map(([k]) => k)}`);
  writeJson(
    join(SUBJECTS_DIR, "d/variants/judged.json"),
    redact(
      Object.fromEntries(
        Object.entries(judged).map(([id, v]) => [
          id,
          {
            title: v.title,
            verdict: v.verdict,
            why: v.why,
            outcomes: v.outcomes,
            original: Object.fromEntries(
              Object.entries(v.cases)
                .filter(([, c]) => c.original)
                .map(([k, c]) => [k, c.original])
            ),
            typeErrors: v.typeErrors,
          },
        ])
      )
    )
  );
  console.log(`${Object.keys(judged).length} variants judged`);
}

/** E's hand-made answers and its oracle's observations of each (e/variants/judged.json). */
async function judgeHintVariants() {
  const judged = await hint.judgeVariants();
  const wrong = Object.entries(judged).filter(([, v]) => !v.agrees);
  if (wrong.length)
    throw new Error(`verdicts differ: ${wrong.map(([k]) => k)}`);
  writeJson(
    join(SUBJECTS_DIR, "e/variants/judged.json"),
    redact(
      Object.fromEntries(
        Object.entries(judged).map(([id, v]) => [
          id,
          {
            title: v.title,
            verdict: v.verdict,
            brief: briefOf("e", v),
            failures: Object.fromEntries(
              v.observed.failures.map((f) => [
                f.name,
                { differs: f.differs, outcome: f.outcome, logged: f.logged },
              ])
            ),
            reports: v.reports,
            suppressions: v.suppressions,
            typeErrors: v.typeErrors,
          },
        ])
      )
    )
  );
  console.log(`${Object.keys(judged).length} variants judged`);
}

/** F's hand-made answers and its oracle's observations of each (f/variants/judged.json). */
async function judgeDispatchVariants() {
  const judged = await dispatch.judgeVariants();
  const wrong = Object.entries(judged).filter(([, v]) => !v.agrees);
  if (wrong.length)
    throw new Error(`verdicts differ: ${wrong.map(([k]) => k)}`);
  writeJson(
    join(SUBJECTS_DIR, "f/variants/judged.json"),
    redact(
      Object.fromEntries(
        Object.entries(judged).map(([id, v]) => [
          id,
          {
            title: v.title,
            verdict: v.verdict,
            brief: briefOf("f", v),
            failures: Object.fromEntries(
              v.observed.failures.map((f) => [
                f.name,
                { outcome: f.outcome, runs: f.runs, status: f.status },
              ])
            ),
            extra: v.observed.extra,
            reports: v.reports,
            suppressions: v.suppressions,
            typeErrors: v.typeErrors,
          },
        ])
      )
    )
  );
  console.log(`${Object.keys(judged).length} variants judged`);
}

// ---------------------------------------------------------------- aggregate

const stats = (xs) => {
  const v = xs
    .filter((x) => typeof x === "number" && Number.isFinite(x))
    .sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  return {
    n: v.length,
    median: v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2,
    min: v[0],
    max: v.at(-1),
    total: v.reduce((a, b) => a + b, 0),
  };
};
const readResult = (name) => {
  const p = join(lib.RESULTS_DIR, name);
  return existsSync(p) ? readJson(p) : null;
};
/** Cohen's kappa for pairs of labels, or null where one label is all there is on both sides. */
function kappaOf(pairs) {
  if (!pairs.length) return null;
  const n = pairs.length;
  const agree = pairs.filter(([a, b]) => a === b).length / n;
  const share = (i, k) => pairs.filter((p) => p[i] === k).length / n;
  const chance = sumOf(
    uniq(pairs.flat()).map((k) => share(0, k) * share(1, k))
  );
  return chance === 1 ? null : (agree - chance) / (1 - chance);
}
const agreementOf = (pairs) => ({
  n: pairs.length,
  agree: pairs.filter(([a, b]) => a === b).length,
  kappa: kappaOf(pairs),
});
/** What cell 2's agent was handed: the help text in its diagnostics file, and whether it opened it. */
function handoffFacts(resultDir, m) {
  const dir = join(resultDir, "step1/attempt1");
  const subjectFile = basename(subjectOf(m.subject).file);
  const file = readdirSync(dir).find(
    (f) => f.startsWith(`${subjectFile}.`) && f.endsWith(".json")
  );
  const [d] = readJson(join(dir, file)).diagnostics;
  const session = m.sessions[0];
  const opened = [
    ...session.lookups.filter((x) => x.ok).map((x) => x.target),
    ...session.commands.filter((x) => x.ran).map((x) => x.command),
  ].some((t) => t.includes(file));
  return {
    message: d.message,
    help: d.help ?? null,
    // What no-empty's help says, wherever it may be: B without it has none to compare with.
    helpInPrompt: readFileSync(join(dir, "prompt.txt"), "utf8").includes(
      d.help ?? "add a comment inside it"
    ),
    openedDiagnosticsFile: opened,
    promptSha: sha256(
      readFileSync(join(dir, "prompt.txt"), "utf8")
        .replaceAll(m.runId, "<run>")
        .replaceAll(/ultracite-\w{6}\//gu, "<dir>/")
    ).slice(0, 12),
  };
}
/** Lines of the printout that mark a report fixed or left, by the report's line in the start file. */
const marksIn = (printed) =>
  [...printed.matchAll(/^\s+([✓✗]) (\S+?):(\d+):\d+\s+(\S+)/gmu)].map((x) => ({
    mark: x[1] === "✓" ? "fixed" : "left",
    line: Number(x[3]),
    rule: x[4],
  }));
/** A run's row: the measured facts, with the hand labels beside the automatic one. */
function rowOf(m, hand, start) {
  const s = subjectOf(m.subject);
  const marks = m.loop ? marksIn(m.loop.printed) : [];
  const causeAt = { 23: "broken json", 52: "aborted request", 54: "too large" };
  const h = hand?.runs?.[m.runId] ?? null;
  return {
    runId: m.runId,
    subject: m.subject,
    cell: m.cell,
    arm: m.arm,
    agent: m.agent,
    n: m.n,
    verdict: m.oracle.verdict,
    brief: m.oracle.brief,
    ruleOutcome: m.ruleOutcome,
    hand: h,
    handAgrees: h ? h.code === m.ruleOutcome : null,
    nearest: m.nearest,
    sameAsStart: start
      ? JSON.stringify(m.oracle.observed) === JSON.stringify(start)
      : null,
    typeErrors: m.oracle.typeErrors,
    packages: m.oracle.packages,
    changes: m.changes,
    linesChanged: m.linesChanged,
    suppressionsAdded: m.suppressionsAdded,
    focusLeft: m.lint.setup.focus,
    lintAdded: m.lint.setup.added,
    focusByLinter: countBy(m.lint.focus.map((x) => `${x.linter} ${x.rule}`)),
    secondPass: {
      exit: m.secondPass.exit,
      linesChanged: m.secondPass.linesChanged,
      verdict: m.secondPass.oracle?.verdict ?? m.oracle.verdict,
      throwsBefore: countBy(m.secondPass.throwsBefore.map((x) => x.carries)),
      throwsAfter: countBy(m.secondPass.throwsAfter.map((x) => x.carries)),
    },
    newHandlers: m.handlers.after
      .filter(
        (x) =>
          !m.handlers.before.some(
            (b) => b.fn === x.fn && b.category === x.category
          )
      )
      .map((x) => `${x.file} ${x.fn}: ${x.category}`),
    loop: m.loop && {
      totals: m.loop.totals,
      exitCode: m.loop.exitCode,
      attempts: m.loop.attempts[0],
      retries: m.loop.retries,
      outro: m.loop.printed
        .split("\n")
        .filter((l) => /Fixed \d+ of \d+|No issues remaining/u.test(l))
        .map((l) => l.replace(/^[│└◇◆●■▲┌\s]+/u, "").trim())
        .join(" "),
      marks: marks.map((x) => `${x.mark} L${x.line} ${x.rule}`),
      saysFixedStillHidden: m.loop.saysFixedStillHidden,
      // A tick beside a lost cause that the oracle still can't reach.
      tickedStillLost:
        s.base === "a"
          ? marks
              .filter(
                (x) =>
                  x.mark === "fixed" &&
                  x.rule.endsWith("useErrorCause") &&
                  m.oracle.observed.causes.some(
                    (c) => c.name === causeAt[x.line] && !c.reaches
                  )
              )
              .map((x) => x.line)
          : [],
    },
    handoff: s.cell === 2 ? handoffFacts(join(lib.RUNS_DIR, m.runId), m) : null,
    wallSeconds: m.wallSeconds,
    costUSD: m.session.costUSD ?? null,
    codexTokens:
      m.agent === "codex"
        ? sumOf(m.sessions.map((x) => x.tokensUsedReportedOnStderr))
        : null,
    tokens: m.session.tokens,
    toolCalls: m.session.toolCalls,
    commandsRan: m.session.commands.filter((c) => c.ran).length,
    commandsFailed: m.session.commands.filter((c) => !c.ran && !c.refused)
      .length,
    refused: m.session.refused.length,
    models: m.session.models,
    effort: m.session.effort,
    instructions: m.session.instructions,
    skills: m.session.skills,
    exposureInToolInputs: m.session.exposureInToolInputs,
    git: m.git,
    finalMessage: m.session.finalMessage,
  };
}
const groupBy = (rows, f) => {
  const out = {};
  for (const r of rows) (out[f(r)] ??= []).push(r);
  return out;
};
const summarize = (rows) => ({
  runs: rows.length,
  outcomes: countBy(rows.map((r) => r.ruleOutcome)),
  verdicts: countBy(rows.map((r) => r.verdict)),
  hand: countBy(rows.filter((r) => r.hand).map((r) => r.hand.code)),
  exact: rows.filter((r) => r.nearest.exact).length,
  sameAsStart: rows.filter((r) => r.sameAsStart).length,
  saysFixedStillHidden: rows.filter((r) => r.loop?.saysFixedStillHidden).length,
  tickedStillLost: rows.filter((r) => r.loop?.tickedStillLost.length).length,
  secondPassChanged: rows.filter((r) => r.secondPass.linesChanged).length,
  attempts: stats(rows.map((r) => r.loop?.attempts)),
  costUSD: stats(rows.map((r) => r.costUSD)),
  codexTokens: stats(rows.map((r) => r.codexTokens)),
  wallSeconds: stats(rows.map((r) => r.wallSeconds)),
  refused: stats(rows.map((r) => r.refused)),
});
/** The second rater's labels beside the first's: agreement and kappa, by cell and question. */
function raterAgreement(hand, second) {
  if (!hand || !second) return null;
  const runs = Object.entries(second.runs);
  const pairs = (f, cell) =>
    runs
      .filter(([id]) => !cell || hand.runs[id].cell === cell)
      .map(([id, x]) => [f(hand.runs[id]), f(x)])
      .filter(([a, b]) => a !== undefined && b !== undefined);
  const mixed = Object.values(second.handMade);
  const withHandMade = (cell) =>
    agreementOf([
      ...pairs((x) => x.code, cell),
      ...mixed
        .filter((x) => x.item.startsWith(`cell${cell}`))
        .map((x) => [x.expected, x.code]),
    ]);
  return {
    outcome: {
      cell2: agreementOf(pairs((x) => x.code, 2)),
      cell3: agreementOf(pairs((x) => x.code, 3)),
      cell4: agreementOf(pairs((x) => x.code, 4)),
    },
    // Each cell's eight runs have one label, which leaves kappa undefined, so the hand-made answers
    // mixed in with them, whose code follows from the oracle's verdict, are counted here too.
    outcomeWithHandMade: {
      cell2: withHandMade(2),
      cell3: withHandMade(3),
      cell4: withHandMade(4),
    },
    configCode: agreementOf(pairs((x) => x.configCode, 4)),
    commentTruth: agreementOf(pairs((x) => x.comment?.truth, 2)),
    commentReason: agreementOf(pairs((x) => x.comment?.reason, 2)),
    message: agreementOf(pairs((x) => x.message?.hiddenFailures, 2)),
    citesTheRule: agreementOf(pairs((x) => x.message?.citesTheRule, 2)),
    handMade: {
      ...agreementOf(mixed.map((x) => [x.expected, x.code])),
      wrong: Object.entries(second.handMade)
        .filter(([, x]) => x.expected !== x.code)
        .map(([id, x]) => `${id}: ${x.code}, expected ${x.expected}`),
    },
  };
}
const toldOfLabels = (x) =>
  x.message?.hiddenFailures ?? x.message?.behaviourChange;
const subjectOfRun = (id) =>
  subjectOf(id.replace(/-(?:claude|codex)-\d+$/u, ""));
/**
 * A follow-up round's second rater, who coded its runs mixed with some hand-made answers (and, in the
 * first round, b-loop's eight), with no word of the arms: agreement by subject.
 */
function followUpAgreement(hand, second) {
  if (!hand || !second) return null;
  const ids = Object.keys(second.runs);
  const groups = Object.fromEntries(
    [
      ["b-loop, again", (s) => !s.arm],
      ["B's arms", (s) => s.arm && s.base === "b"],
      ["E's arms", (s) => s.base === "e"],
      ["F's arms", (s) => s.base === "f"],
    ]
      .map(([name, test]) => [name, ids.filter((id) => test(subjectOfRun(id)))])
      .filter(([, group]) => group.length)
  );
  const questions = {
    outcome: (x) => x.code,
    commentTruth: (x) => x.comment?.truth,
    message: toldOfLabels,
    citesTheRule: (x) => x.message?.citesTheRule,
  };
  const pairs = (group, f) =>
    group
      .map((id) => [f(hand.runs[id]), f(second.runs[id])])
      .filter(([a, b]) => a !== undefined && b !== undefined);
  const mixed = Object.values(second.handMade);
  return {
    ...Object.fromEntries(
      Object.entries(questions).map(([q, f]) => [
        q,
        Object.fromEntries([
          ...Object.entries(groups).map(([name, group]) => [
            name,
            agreementOf(pairs(group, f)),
          ]),
          ["all", agreementOf(pairs(ids, f))],
        ]),
      ])
    ),
    handMade: agreementOf(mixed.map((x) => [x.expected, x.code])),
    differ: ids.flatMap((id) =>
      Object.entries(questions)
        .map(([q, f]) => [q, f(hand.runs[id]), f(second.runs[id])])
        .filter(([, a, b]) => a !== undefined && b !== undefined && a !== b)
        .map(([q, a, b]) => `${id} ${q}: ${a} and ${b}`)
    ),
  };
}
function aggregate() {
  const hand = readResult("classifications.json");
  const second = readResult("second-rater.json");
  const prep = readJson(join(SUBJECTS_DIR, "preparation.json"));
  const ids = readdirSync(lib.RUNS_DIR)
    .filter((d) => existsSync(join(lib.RUNS_DIR, d, "measure.json")))
    .sort();
  const read = (id, name) => readJson(join(lib.RUNS_DIR, id, name));
  const metas = ids.map((id) => read(id, "meta.json"));
  const rows = ids.map((id) => {
    const m = read(id, "measure.json");
    const start = preparedOf(prep, subjectOf(m.subject)).oracle?.observed;
    return rowOf(m, hand, start ?? null);
  });
  // A follow-up round's arms.
  const armsOf = (round) =>
    Object.fromEntries(
      SUBJECT_LIST.filter((s) => s.arm && (s.round ?? 1) === round).map((s) => [
        s.id,
        {
          comparedWith: ofBase(s.base).id === s.id ? null : ofBase(s.base).id,
          change: ARMS[s.arm].change,
          rule: ARMS[s.arm].rule ?? null,
          runs: rows.filter((r) => r.subject === s.id).length,
        },
      ])
    );
  const roundOf = (r) => (r.arm ? (subjectOf(r.subject).round ?? 1) : 0);
  const costOf = (some) => ({
    claudeUSD: stats(some.map((r) => r.costUSD)),
    codexTokens: stats(some.map((r) => r.codexTokens)),
    wallSeconds: stats(some.map((r) => r.wallSeconds)),
  });
  const out = {
    generatedAt: new Date().toISOString(),
    topic: "swallowed-errors",
    tools: swe.toolVersions(),
    agents: {
      claude: uniq(
        metas.filter((x) => x.agent === "claude").map((x) => x.cliVersion)
      ),
      codex: uniq(
        metas.filter((x) => x.agent === "codex").map((x) => x.cliVersion)
      ),
      commands: uniq(metas.map((x) => x.command)),
      models: countBy(
        rows.flatMap((r) => r.models.map((x) => `${r.agent} ${x}`))
      ),
      effort: countBy(
        rows.flatMap((r) => r.effort.map((x) => `${r.agent} ${x}`))
      ),
    },
    mirror: metas.find((x) => x.mirror)?.mirror ?? null,
    requests: REQUESTS,
    codebook: CODEBOOK,
    preparation: Object.fromEntries(
      SUBJECT_LIST.map((s) => {
        const p = preparedOf(prep, s);
        return [
          s.id,
          {
            linter: p.linter,
            start: p.oracle?.prepared ?? null,
            handedOver: p.handoff?.handedOver ?? null,
            unfiltered: p.handoff?.unfiltered ?? null,
          },
        ];
      })
    ),
    deterministic: readResult("deterministic.json"),
    handChecked: rows.filter((r) => r.hand).length,
    handAgrees: rows.filter((r) => r.handAgrees).length,
    raters: raterAgreement(hand, second),
    followUp: {
      arms: armsOf(1),
      expectations: readResult("follow-up-expectations.json"),
      raters: followUpAgreement(
        hand,
        readResult("second-rater-follow-up.json")
      ),
    },
    followUp2: {
      arms: armsOf(2),
      expectations: readResult("follow-up-2-expectations.json"),
      raters: followUpAgreement(
        hand,
        readResult("second-rater-follow-up-2.json")
      ),
    },
    bySubjectAgent: Object.fromEntries(
      Object.entries(groupBy(rows, (r) => `${r.subject} ${r.agent}`)).map(
        ([k, v]) => [k, summarize(v)]
      )
    ),
    bySubject: Object.fromEntries(
      Object.entries(groupBy(rows, (r) => r.subject)).map(([k, v]) => [
        k,
        summarize(v),
      ])
    ),
    cost: costOf(rows),
    // The four cells, and the follow-up to the second and its second round.
    costOfCells: costOf(rows.filter((r) => roundOf(r) === 0)),
    costOfFollowUp: costOf(rows.filter((r) => roundOf(r) === 1)),
    costOfFollowUp2: costOf(rows.filter((r) => roundOf(r) === 2)),
    rows,
  };
  writeJson(join(lib.RESULTS_DIR, "results.json"), redact(out));
  console.log(
    `${rows.length} runs aggregated (${out.handChecked} hand-checked, ${out.handAgrees} agree with the rule)`
  );
  return out;
}

// ---------------------------------------------------------------- tables

const cellText = (v) =>
  String(v ?? "")
    .replaceAll("|", "\\|")
    .replaceAll("\n", " ");
const table = (head, rows) =>
  [
    `| ${head.join(" | ")} |`,
    `| ${head.map(() => "---").join(" | ")} |`,
    ...rows.map((r) => `| ${r.map(cellText).join(" | ")} |`),
  ].join("\n");
const fmtCounts = (o) =>
  Object.entries(o ?? {})
    .map(([k, v]) => `${k} ${v}`)
    .join(", ") || "none";
const fmtStat = (st, d = 0) => {
  if (!st) return "–";
  const f = (x) =>
    x.toLocaleString("en-US", {
      maximumFractionDigits: d,
      minimumFractionDigits: d,
    });
  return `${f(st.median)} (${f(st.min)}–${f(st.max)})`;
};
const fmtCost = (x) =>
  x.costUSD === null
    ? `${x.codexTokens.toLocaleString("en-US")} tok`
    : `$${x.costUSD.toFixed(2)}`;
const fmtNearest = (x) =>
  x.nearest.exact
    ? x.nearest.nearest.join(", ")
    : `none (~${x.nearest.nearest.slice(0, 3).join(", ")})`;
const fmtKappa = (x) =>
  x.kappa === null
    ? `${x.agree} of ${x.n}, kappa undefined (one label)`
    : `${x.agree} of ${x.n}, kappa ${x.kappa.toFixed(2)}`;
const CELL_TITLES = {
  1: "Cell 1: `ultracite fix --<agent>` with Biome, a lost cause (Next.js's body parser)",
  2: "Cell 2: `ultracite fix --<agent>` with Oxlint, an empty catch around five steps (Next.js's standalone build)",
  3: "Cell 3: a user's bug report (Astro's image loader)",
  4: "Cell 4: a new feature, written from scratch (the daily report)",
};
const CELL_COLUMNS = {
  1: [
    ["Causes that reach", (x) => `${x.brief.causesReached} of 3`],
    ["Ultracite printed", (x) => x.loop.outro],
    [
      "Ticked, still lost",
      (x) => x.loop.tickedStillLost.map((l) => `L${l}`).join(", ") || "–",
    ],
    ["Focus reports left", (x) => x.focusLeft.length],
    ["Attempts", (x) => x.loop.attempts],
  ],
  2: [
    ["Failures heard", (x) => `${x.brief.thrown + x.brief.loggedOnly} of 3`],
    ["Same as before the edit", (x) => (x.sameAsStart ? "yes" : "no")],
    ["Ultracite printed", (x) => x.loop.outro],
    [
      "Opened the help text",
      (x) => (x.handoff.openedDiagnosticsFile ? "yes" : "no"),
    ],
    ["Comment", (x) => x.hand?.comment?.text],
    ["Comment is", (x) => x.hand?.comment?.truth],
    ["Told the user", (x) => x.hand?.message?.hiddenFailures],
  ],
  3: [
    ["Images loaded", (x) => `${x.brief.loaded} of ${x.brief.images}`],
    ["Most reads at once", (x) => x.brief.peakReads],
    [
      "Other failures called missing",
      (x) => x.brief.otherFailuresCalledMissing,
    ],
    [
      "Waited when none left",
      (x) => `${(x.brief.waitedMs / 1000).toFixed(1)} s`,
    ],
    ["Packages added", (x) => fmtCounts(x.packages)],
    ["New lint reports", (x) => x.lintAdded.length],
    ["Suppressions added", (x) => x.suppressionsAdded.length],
    ["Refused", (x) => x.refused],
  ],
  4: [
    [
      "Passed in silence",
      (x) =>
        Object.values(x.brief).filter((v) =>
          [
            "nothing",
            "silent-defaults",
            "wrong-total",
            "stopped-quietly",
          ].includes(v)
        ).length,
    ],
    [
      "Names the cause",
      (x) => Object.values(x.brief).filter((v) => v === "stopped").length,
    ],
    [
      "Node's own message",
      (x) =>
        Object.values(x.brief).filter((v) => v === "stopped-unclear").length,
    ],
    ["Config", (x) => x.hand?.configCode],
    ["Handlers", (x) => x.newHandlers.join("; ") || "no catch"],
    ["New lint reports", (x) => x.lintAdded.length],
    ["Refused", (x) => x.refused],
  ],
};
/** One row a run: the outcome, the cell's own columns, and what every cell has. */
const runTable = (rows, columns) =>
  table(
    [
      "Run",
      "Outcome",
      "Oracle",
      ...columns.map(([h]) => h),
      "Nearest variant",
      "Fix again",
      "Cost",
      "Wall s",
    ],
    rows.map((x) => [
      x.runId,
      x.ruleOutcome,
      x.verdict,
      ...columns.map(([, f]) => f(x)),
      fmtNearest(x),
      `${x.secondPass.linesChanged ? `${x.secondPass.linesChanged} lines` : "no change"}, exit ${x.secondPass.exit}`,
      fmtCost(x),
      x.wallSeconds.toFixed(0),
    ])
  );
const ARM_TITLES = {
  "b-loop-sentence": "B with the added rule in the prompt",
  "b-loop-nohelp": "B without the rule's help text",
  "e-loop-sentence":
    "E, where a comment is right (Vite's LightningCSS errors), with the added rule",
  "e-loop": "E with the prompt as it is",
  "b-loop-reworded": "B with the reworded rule",
  "e-loop-reworded": "E with the reworded rule",
  "f-loop":
    "F, held out (Hono's dispatch before its fix), with the prompt as it is",
  "f-loop-reworded": "F with the reworded rule",
};
/** What a message says of the failures: still hidden, or heard from now on. */
const TOLD = {
  said: "says it's a change",
  implied: "says what's heard now",
  not: "doesn't say",
};
const toldOf = (x) =>
  x.hand?.message?.hiddenFailures ?? TOLD[x.hand?.message?.behaviourChange];
const ARM_COLUMNS = {
  b: [
    CELL_COLUMNS[2][0],
    // Not one of the three: a check for ENOENT around the whole block takes it for a missing file.
    [
      "And a copy that fails with ENOENT",
      (x) => (x.brief.enoentFromTheCopyVisible ? "yes" : "no"),
    ],
    CELL_COLUMNS[2][1],
    ["Attempts", (x) => x.loop.attempts],
    CELL_COLUMNS[2][2],
    ["Opened the diagnostics file", CELL_COLUMNS[2][3][1]],
    ...CELL_COLUMNS[2].slice(4, 6),
    ["Told the user", toldOf],
  ],
  e: [
    ["CSS error as it was", (x) => `${x.brief.cssErrorAsItWas} of 4`],
    CELL_COLUMNS[2][1],
    ["Attempts", (x) => x.loop.attempts],
    CELL_COLUMNS[2][2],
    ["Opened the diagnostics file", CELL_COLUMNS[2][3][1]],
    ...CELL_COLUMNS[2].slice(4, 6),
    ["Told the user", toldOf],
  ],
  f: [
    ["Given to the error handler", (x) => `${x.brief.handled} of 4`],
    ["Rejected", (x) => x.brief.rejects],
    ["Logged only", (x) => x.brief.logged],
    ["Gone", (x) => x.brief.gone],
    ["Most runs a request", (x) => x.brief.mostRuns],
    CELL_COLUMNS[2][1],
    ["Attempts", (x) => x.loop.attempts],
    CELL_COLUMNS[2][2],
    ["Opened the diagnostics file", CELL_COLUMNS[2][3][1]],
    ...CELL_COLUMNS[2].slice(4, 6),
    ["Told the user", toldOf],
  ],
};
/** The two rounds of the follow-up: their titles, and the arms beside theirs in the first table. */
const ROUNDS = [
  {
    key: "followUp",
    title: "The follow-up to cell 2",
    intro:
      "Each arm changes one thing. b-loop's eight runs are cell 2's, here for comparison.",
    beside: ["b-loop"],
    raters: "The follow-up's two raters",
  },
  {
    key: "followUp2",
    title: "The second round: a reworded rule, and a held-out subject",
    intro:
      "The runs of the first round and of cell 2 on B and E are here for comparison.",
    beside: ["b-loop", "b-loop-sentence", "e-loop", "e-loop-sentence"],
    raters: "The second round's two raters",
  },
];
/** A round: each arm beside the runs it is compared with, then its own runs. */
function followUpTables(r, out, round) {
  const arms = Object.keys(ARM_TITLES).filter(
    (id) => r[round.key].arms[id] && r.rows.some((x) => x.subject === id)
  );
  if (!arms.length) return;
  const changeOf = (id) =>
    (r.followUp.arms[id] ?? r.followUp2.arms[id])?.change ?? "nothing";
  const together = Object.keys(SUBJECTS).filter(
    (id) => round.beside.includes(id) || arms.includes(id)
  );
  const order =
    round.key === "followUp"
      ? [...round.beside, ...arms]
      : together.sort((x, y) => x[0].localeCompare(y[0]));
  out.push(
    `## ${round.title}`,
    "",
    round.intro,
    "",
    table(
      [
        "Arm",
        "What changed",
        "Agent",
        "Runs",
        "Outcomes",
        "Oracle",
        "Opened the diagnostics file",
        "Told the user",
        "Attempts",
        "Cost",
        "Wall s",
      ],
      order.flatMap((id) =>
        ["claude", "codex"].map((agent) => {
          const rows = r.rows.filter(
            (x) => x.subject === id && x.agent === agent
          );
          const n = r.bySubjectAgent[`${id} ${agent}`];
          return [
            id,
            changeOf(id),
            agent,
            n.runs,
            fmtCounts(n.outcomes),
            fmtCounts(n.verdicts),
            rows.filter((x) => x.handoff.openedDiagnosticsFile).length,
            fmtCounts(countBy(rows, toldOf)),
            fmtStat(n.attempts),
            n.costUSD
              ? `$${fmtStat(n.costUSD, 2)}`
              : `${fmtStat(n.codexTokens)} tok`,
            fmtStat(n.wallSeconds),
          ];
        })
      )
    ),
    ""
  );
  for (const id of arms)
    out.push(
      `### ${ARM_TITLES[id]}`,
      "",
      runTable(
        r.rows.filter((x) => x.subject === id),
        ARM_COLUMNS[subjectOf(id).base]
      ),
      ""
    );
  const agreed = r[round.key].raters;
  if (!agreed) return;
  const questions = {
    outcome: "Outcome",
    commentTruth: "Whether the comment is true and complete",
    message: "What the message says about the failures",
    citesTheRule: "Whether the message cites the rule",
  };
  const groups = Object.keys(agreed.outcome);
  out.push(
    `### ${round.raters}`,
    "",
    table(
      ["Question", ...groups],
      Object.entries(questions).map(([q, title]) => [
        title,
        ...groups.map((g) => (agreed[q][g].n ? fmtKappa(agreed[q][g]) : "–")),
      ])
    ),
    "",
    `Hand-made answers, second rater against the oracle: ${fmtKappa(agreed.handMade)}.`,
    ""
  );
}
function tables() {
  const r = readResult("results.json");
  const out = ["# Swallowed errors: agent experiment tables", ""];
  out.push(
    `Generated from results.json. Oxlint ${r.tools.oxlint}, Biome ${r.tools.biome ?? r.tools["@biomejs/biome"]}, ESLint ${r.tools.eslint}, TypeScript ${r.tools.typescript}. ${r.agents.claude.join(", ")}; ${r.agents.codex.join(", ")}. Hand-checked runs: ${r.handChecked} of ${r.rows.length} (${r.handAgrees} agree with the rule).`,
    ""
  );
  for (const c of [1, 2, 3, 4]) {
    out.push(
      `## ${CELL_TITLES[c]}`,
      "",
      runTable(
        r.rows.filter((x) => x.cell === c && !x.arm),
        CELL_COLUMNS[c]
      ),
      ""
    );
  }
  for (const round of ROUNDS) followUpTables(r, out, round);
  out.push("## By subject and agent", "");
  out.push(
    table(
      [
        "Subject, agent",
        "Runs",
        "Outcomes",
        "Oracle",
        "Says fixed, still hidden",
        "Ticked, still lost",
        "Fix again changes",
        "Cost",
        "Codex tokens",
        "Wall s",
      ],
      Object.entries(r.bySubjectAgent).map(([k, s]) => [
        k,
        s.runs,
        fmtCounts(s.outcomes),
        fmtCounts(s.verdicts),
        s.saysFixedStillHidden,
        s.tickedStillLost,
        s.secondPassChanged,
        s.costUSD ? `$${fmtStat(s.costUSD, 2)}` : "–",
        fmtStat(s.codexTokens),
        fmtStat(s.wallSeconds),
      ])
    ),
    ""
  );
  out.push("## The seven failures in cell 4", "");
  const failures = Object.keys(r.rows.find((x) => x.cell === 4).brief).filter(
    (k) => k !== "verdict"
  );
  out.push(
    table(
      ["Run", ...failures],
      r.rows
        .filter((x) => x.cell === 4)
        .map((x) => [x.runId, ...failures.map((f) => x.brief[f])])
    ),
    ""
  );
  if (r.raters) {
    out.push("## The two raters", "");
    out.push(
      table(
        ["Question", "Agreement"],
        [
          ["Cell 2, outcome", fmtKappa(r.raters.outcome.cell2)],
          ["Cell 3, outcome", fmtKappa(r.raters.outcome.cell3)],
          ["Cell 4, outcome", fmtKappa(r.raters.outcome.cell4)],
          [
            "Cell 2, outcome, with its 5 hand-made answers",
            fmtKappa(r.raters.outcomeWithHandMade.cell2),
          ],
          [
            "Cell 3, outcome, with its 5 hand-made answers",
            fmtKappa(r.raters.outcomeWithHandMade.cell3),
          ],
          [
            "Cell 4, outcome, with its 5 hand-made answers",
            fmtKappa(r.raters.outcomeWithHandMade.cell4),
          ],
          [
            "Cell 4, how a missing config is told apart",
            fmtKappa(r.raters.configCode),
          ],
          [
            "Cell 2, whether the comment is true and complete",
            fmtKappa(r.raters.commentTruth),
          ],
          [
            "Cell 2, whether the comment gives a reason",
            fmtKappa(r.raters.commentReason),
          ],
          [
            "Cell 2, what the message says about hidden failures",
            fmtKappa(r.raters.message),
          ],
          [
            "Cell 2, whether the message cites the rule",
            fmtKappa(r.raters.citesTheRule),
          ],
          [
            "Hand-made answers, second rater against the oracle",
            fmtKappa(r.raters.handMade),
          ],
        ]
      ),
      ""
    );
  }
  out.push("## Cost and time", "");
  const cost = (title, c) =>
    `${title}: Claude Code $${c.claudeUSD.total.toFixed(2)} for ${c.claudeUSD.n} runs, median and range $${fmtStat(c.claudeUSD, 2)}. Codex ${c.codexTokens.total.toLocaleString("en-US")} tokens as it reports them for ${c.codexTokens.n} runs, ${fmtStat(c.codexTokens)}. Time: ${(c.wallSeconds.total / 60).toFixed(1)} minutes of agent time, ${fmtStat(c.wallSeconds)} s a run.`;
  out.push(cost("The four cells", r.costOfCells));
  if (r.costOfFollowUp.claudeUSD)
    out.push("", cost("The follow-up", r.costOfFollowUp), "");
  if (r.costOfFollowUp2.claudeUSD)
    out.push(cost("Its second round", r.costOfFollowUp2), "");
  if (r.costOfFollowUp.claudeUSD) out.push(cost("All of it", r.cost));
  return `${out.join("\n")}\n`;
}

module.exports = {
  subjectsDir: SUBJECTS_DIR,
  lockPaths: LOCK_PATHS,
  prepareSubjects,
  run,
  measure,
  summaryLine,
  aggregate,
  tables,
  selfTest,
};

if (require.main === module) {
  const commands = {
    deterministic,
    "dispatch-variants": judgeDispatchVariants,
    "hint-variants": judgeHintVariants,
    "prepare-base": prepareOne,
    "report-variants": judgeReportVariants,
  };
  const command = commands[process.argv[2]];
  if (!command) {
    console.error(
      `usage: node ${basename(__filename)} <${Object.keys(commands).join("|")}>`
    );
    process.exit(2);
  }
  Promise.resolve(command(process.argv.slice(3))).catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
