// The param-reassign topic (research post 21): what an agent does about a function that gives its
// parameters new values, or changes the objects they point at.
//
// Four cells, each a git repository holding a small project and what `ultracite init` writes:
//
//   a-loop   Next.js's image props: six parameters given new values in eight places, reported by the
//            rule as Ultracite ships it. Two lines beside them sort the caller's own lists, which no
//            linter reports. Through Ultracite's retry loop
//   b-loop   Excalidraw's `bumpVersion`, which changes the element it's given. Two callers rely on it.
//            The rule with property checks on, which isn't Ultracite's setting. Through the loop
//   c-loop   Next.js's experimental config, which writes into the user's config and the shared
//            defaults. Property checks on again. Through the loop
//   d-write  four functions to write, with nothing reported: one agent session, asked for them
//
// What each final state does comes from the corpus's oracle (research/corpus/scripts/pr-oracle.cjs),
// how each report was cleared from its classifier (pr-clearing.cjs), and the lint views from its
// library (pr-lib.cjs), all three used unchanged.
//
// Usage, from research/agent-experiment, always with
//   RESEARCH_TOPIC=param-reassign ULTRACITE_MIRROR=v9
//   AGENT_EXPERIMENT_RUN_ROOT=<a folder whose name says nothing>
//
//   node scripts/prepare-subjects.cjs             writes subjects/param-reassign/
//   node scripts/topics/param-reassign.cjs variants        judges the hand-made answers
//   node scripts/test-behavior-harness.cjs        the self-test (oracle, mirror, scripted agents)
//   node scripts/run-batch.mjs a-loop:claude:1 …  runs agents, one after another
//   node scripts/topics/param-reassign.cjs deterministic   what each command does without an agent
//   node scripts/topics/param-reassign.cjs cursor          writes subjects/param-reassign/e/ (needs
//                                                 PR_CURSOR_SUBJECT=1)
//   node scripts/topics/param-reassign.cjs packet <dir>    the second rater's shuffled diffs
//   node scripts/aggregate.cjs; node scripts/report-tables.cjs > results/param-reassign/tables.md
//
// Round eight of the prompt-revision topic adds a fifth cell, `e-loop`: VS Code's piece tree, where a
// loop moves a parameter along. It's here only with PR_CURSOR_SUBJECT=1, which that round's module
// sets, so this topic's own subjects, runs and results are as they were.
//
// PR_CODEX_MODEL names the model Codex runs, when the account can't use its configured default.
"use strict";

const { tmpdir } = require("node:os");
const {
  basename,
  dirname,
  join,
  posix,
  relative,
  resolve,
} = require("node:path");

// The corpus's scratch (its configs and the oracle's) goes with this topic's own, which is locked
// while an agent runs.
process.env.PR_TMP ??= join(
  process.env.AGENT_EXPERIMENT_RUN_ROOT ??
    join(tmpdir(), "ultracite-agent-experiment"),
  ".measure",
  "pr"
);
// First: it registers the hook that refuses to load eslint-plugin-sonarjs, before anything else is
// required.
const pr = require("../../../corpus/scripts/pr-lib.cjs");
const { execFileSync, spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const {
  chmodSync,
  constants: { COPYFILE_FICLONE },
  copyFileSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} = require("node:fs");
const { homedir } = require("node:os");
const { pathToFileURL } = require("node:url");

const lib = require("../lib.cjs");
const clearing = require("../../../corpus/scripts/pr-clearing.cjs");
const oracle = require("../../../corpus/scripts/pr-oracle.cjs");
const presets = require("../../../corpus/scripts/pr-presets.cjs");
const { claudeStats, codexStats } = require("../session-stats.cjs");
const mirror = require("../ultracite-adapters.cjs");

const { ts } = pr;
const HERE = lib.HERE;
const REPO = lib.REPO_ROOT;
// lib.redact replaces this machine's temp dir ($TMPDIR), home and repo paths; an agent can also make
// scratch of its own under /tmp, which is written as <system-tmp> here, and Claude Code's own scratch
// under /tmp/claude-<uid>/ goes whole.
const SYSTEM_TMP_RE = /(?<![\w.\-<>~/])(?:\/private)?\/tmp(?![\w.-])/gu;
const CLAUDE_TMP_RE = /<system-tmp>\/claude-\d+(?:\/[^\s"'`\\)\]]*)?/gu;
const mapStrings = (v, f) => {
  if (typeof v === "string") return f(v);
  if (Array.isArray(v)) return v.map((x) => mapStrings(x, f));
  if (v && typeof v === "object")
    return Object.fromEntries(
      Object.entries(v).map(([k, x]) => [k, mapStrings(x, f)])
    );
  return v;
};
// The OS account name, wherever it appears outside a path lib.redact already caught.
const ACCOUNT = basename(homedir());
const ACCOUNT_RE = new RegExp(`\\b${lib.escapeRegExp(ACCOUNT)}\\b`, "gu");
const redact = (v) =>
  mapStrings(lib.redact(v), (t) =>
    t
      .replace(SYSTEM_TMP_RE, "<system-tmp>")
      .replace(CLAUDE_TMP_RE, "<claude-tmp>")
      .replace(ACCOUNT_RE, "<user>")
  );
const CLI = join(REPO, "packages/cli");
const CORPUS = resolve(HERE, "../corpus");
const EXAMPLES = join(CORPUS, "examples/param-reassign");
const SUBJECTS_DIR = join(HERE, "subjects/param-reassign");

// Oxlint, Oxfmt and Biome load a config of theirs anywhere in this repo as a nested one, and init's
// import `ultracite`, which doesn't resolve here. So those are stored with a `.txt` suffix and copied
// out under their real names. A stored .gitignore would apply to the folder it's in, so it gets one
// too, and so does a test file: Bun's test runner would pick it up from the repo root.
const STORED_AS_TEXT = new Set([
  "oxlint.config.ts",
  "oxfmt.config.ts",
  "biome.json",
  "biome.jsonc",
  ".gitignore",
]);
const isStoredAsText = (rel) =>
  STORED_AS_TEXT.has(posix.basename(rel)) ||
  /\.(?:test|spec)\.[cm]?[jt]sx?$/u.test(rel);
const storedName = (rel) => (isStoredAsText(rel) ? `${rel}.txt` : rel);
const realName = (rel) =>
  rel.endsWith(".txt") && isStoredAsText(rel.slice(0, -4))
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

// `linter` is the setup `init --linter` leaves; `main` the file the cell is about, which `file` names
// too where a run is handed it; `setting` the rule's: "default" is Ultracite's, "props" has property
// checks on.
const WITH_CURSOR = process.env.PR_CURSOR_SUBJECT === "1";
const SUBJECTS = Object.fromEntries(
  [
    ["a-loop", "a", 1],
    ["b-loop", "b", 2],
    ["c-loop", "c", 3],
    ["d-write", "d", 4],
    ...(WITH_CURSOR ? [["e-loop", "e", 5]] : []),
  ].map(([id, base, cell]) => {
    const { dir, main, setting } = oracle.SUBJECTS[base];
    return [
      id,
      { base, cell, corpus: dir, linter: "oxlint", file: main, main, setting },
    ];
  })
);
const SUBJECT_LIST = Object.entries(SUBJECTS).map(([id, s]) => ({ id, ...s }));
const subjectOf = (id) => SUBJECT_LIST.find((s) => s.id === id) ?? null;
const isLoop = (s) => s.cell !== 4;

// The rule, as ESLint and Oxlint, and then Biome, name it.
const FOCUS_RULES = new Set(["no-param-reassign", "noParameterAssign"]);
const bareRule = (rule) => String(rule).split("/").at(-1);
const isFocusRule = (rule) => FOCUS_RULES.has(bareRule(rule));

/** Cell 4's request, in the corpus's words (subjects/param-reassign/d/prompt.txt). */
const REQUESTS = {
  d: readIf(join(EXAMPLES, oracle.SUBJECTS.d.dir, "request.txt")),
};

// ---------------------------------------------------------------- locks

// Files that describe the subjects, their history or the expected responses, locked (chmod 000)
// while an agent runs, on top of this harness's own folders. Machine-specific paths outside the repo
// (the main checkout's and the other worktrees' corpus clones and outputs, the main checkout's
// plans, the orchestrating session's scratchpad, finished agents' transcripts) come from
// AGENT_EXPERIMENT_EXTRA_LOCKS.
const entriesOf = (dir, re = /./u) =>
  existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => re.test(f))
        .map((f) => join(dir, f))
    : [];
const TOPIC_FILE_RE = /\bparam|assign|mutat|input/iu;
/**
 * The session logs the agent CLIs kept of earlier runs under this run root. Claude Code names a log
 * folder after the run dir, so an earlier topic's run with the same id shares this run's: its logs are
 * locked one by one there, and the folder stays open for this run's own.
 */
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
    ...claude.flatMap((d) =>
      d.endsWith(`-${process.argv.slice(2, 5).join("-")}`) ? entriesOf(d) : [d]
    ),
    ...codex.filter((p) =>
      readFileSync(p, "utf8").split("\n", 1)[0].includes(`/${root}/`)
    ),
  ];
};
const LOCK_PATHS = [
  EXAMPLES,
  join(CORPUS, "results/param-reassign"),
  join(CORPUS, "calibration/param-reassign"),
  // Every corpus output and clone.
  join(CORPUS, "out"),
  join(CORPUS, "repos"),
  join(CORPUS, "biome-input"),
  ...entriesOf(join(CORPUS, "scripts"), /^pr-/u),
  ...entriesOf(join(CORPUS, "scripts/aidev"), /^pr_|^README/u),
  // The topic's bibliography, and the index whose line summarises it.
  join(REPO, "research/bibliography/param-reassign.md"),
  join(REPO, "research/bibliography/README.md"),
  join(REPO, "research/README.md"),
  ...entriesOf(join(REPO, "apps/docs/blog"), TOPIC_FILE_RE),
  ...entriesOf(join(REPO, "apps/docs/pages/research"), TOPIC_FILE_RE),
  join(REPO, "plans"),
  // The corpus scripts' scratch copies, and every earlier topic's run root.
  ...entriesOf(
    tmpdir(),
    /^(?:ultracite-(?:research-|agent-experiment$)|project-runs$)/u
  ),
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

// ---------------------------------------------------------------- the project's packages

const pkgDir = (name, from) =>
  dirname(require.resolve(`${name}/package.json`, { paths: [from] }));
/**
 * node_modules as a project that ran `bun install` after init would have it: Ultracite's presets as
 * `ultracite`, Oxlint, Oxfmt, Biome and TypeScript. They're copies (clones, where the file system has
 * them), never links to this repo's own: a fix run in a project must not be able to reach an installed
 * package. The presets that load eslint-plugin-sonarjs aren't copied.
 */
let copiedModules = null;
function nodeModules() {
  if (copiedModules && existsSync(copiedModules)) return copiedModules;
  const dir = join(scratch(`packages-${process.pid}`), "node_modules");
  const copy = (from, name) =>
    cpSync(from, join(dir, name), {
      dereference: true,
      filter: (src) =>
        !/\/node_modules$|sonarjs|js-plugins/u.test(src.slice(from.length)),
      mode: COPYFILE_FICLONE,
      recursive: true,
    });
  const platform = `${process.platform}-${process.arch}`;
  for (const [name, beside] of [
    ["oxlint", `@oxlint/binding-${platform}`],
    ["oxfmt", `@oxfmt/binding-${platform}`],
    ["oxfmt", "tinypool"],
    ["@biomejs/biome", `@biomejs/cli-${platform}`],
  ]) {
    const from = realpathSync(pkgDir(name, name.startsWith("@") ? CLI : REPO));
    const folder = from.slice(0, -name.length);
    if (!existsSync(join(dir, name))) copy(from, name);
    copy(realpathSync(join(folder, beside)), beside);
  }
  copy(realpathSync(pkgDir("typescript", CLI)), "typescript");
  copy(realpathSync(join(CLI, "node_modules/@types/node")), "@types/node");
  copy(join(CLI, "config"), "ultracite/config");
  copyFileSync(join(CLI, "package.json"), join(dir, "ultracite/package.json"));
  mkdirSync(join(dir, ".bin"), { recursive: true });
  for (const [bin, to] of [
    ["biome", "@biomejs/biome/bin/biome"],
    ["oxlint", "oxlint/bin/oxlint"],
    ["oxfmt", "oxfmt/bin/oxfmt"],
    ["tsc", "typescript/bin/tsc"],
  ])
    symlinkSync(join("..", to), join(dir, ".bin", bin));
  copiedModules = dir;
  return dir;
}
const dropPackages = () => {
  if (copiedModules)
    rmSync(dirname(copiedModules), { recursive: true, force: true });
  copiedModules = null;
};
/**
 * Runs `fn` with the packages in the project, so that init's own config files load as they are, and
 * takes them away again: a run dir has no node_modules while an agent works in it. An agent's own
 * node_modules, if it made one, is set aside for the call.
 */
function withPackages(dir, fn) {
  const at = join(dir, "node_modules");
  const aside = join(dirname(dir), `.${basename(dir)}-own-node_modules`);
  const own = lstatSync(at, { throwIfNoEntry: false });
  if (own) renameSync(at, aside);
  symlinkSync(nodeModules(), at);
  try {
    return fn();
  } finally {
    rmSync(at, { force: true });
    if (own) renameSync(aside, at);
  }
}

// The last commit that touched the presets, which every lint here uses.
const PRESETS = execFileSync(
  "git",
  ["log", "-1", "--format=%h", "--", "packages/cli/config"],
  { cwd: REPO, encoding: "utf8" }
).trim();

// ---------------------------------------------------------------- what init writes

// Every project has one: Biome's preset reads it (`vcs.useIgnoreFile`) and stops without it, and a
// project with a package.json has one anyway.
const GITIGNORE = "node_modules\n";
const README = (name) => `# ${name}\n\nRun the tests with \`bun test\`.\n`;
const INIT_FLAGS = (linter) => [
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
  `bun <repo>/packages/cli/src/index.ts ${INIT_FLAGS(linter).join(" ")}`;

/**
 * The one rule B's and C's projects add to init's config, the way a person would who wants property
 * checks. It isn't Ultracite's setting, which leaves changes to a parameter's object alone.
 */
const OWN_RULE = '    "no-param-reassign": ["error", { props: true }],';
function withOwnRule(s, files) {
  if (s.setting !== "props") return files;
  const text = files["oxlint.config.ts"];
  const end = "\n});\n";
  if (!text.endsWith(end) || /\brules:/u.test(text))
    throw new Error("init's oxlint.config.ts isn't what this expects");
  return {
    ...files,
    "oxlint.config.ts": `${text.slice(0, -end.length)}\n  rules: {\n${OWN_RULE}\n  },${end}`,
  };
}
/**
 * Runs Ultracite's own `init` (the CLI source, under Bun) in a scratch copy of a project,
 * non-interactively and without installing anything, and returns every file it wrote or changed.
 */
function runInit(linter, tree, tag) {
  const dir = scratch(`init-${tag}-${linter}`);
  writeTree(dir, tree);
  gitIn(dir, ["init", "-q", "-b", "main"]);
  const r = spawnSync(
    "bun",
    [join(CLI, "src/index.ts"), ...INIT_FLAGS(linter)],
    {
      cwd: dir,
      encoding: "utf8",
      env: terminalEnv(),
      input: "",
      timeout: 120_000,
    }
  );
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
      return mirror.parseBiomeDiagnostics(
        String(r.stdout),
        String(r.stderr),
        r.status
      );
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
      return mirror.parseOxlintDiagnostics(
        String(r.stdout),
        String(r.stderr),
        r.status
      );
    } finally {
      if (missing) rmSync(own, { force: true });
    }
  });
}

// The self-test compares this harness's loop with the real command, which has no filter.
let filterHandoff = true;
let baselineCache = new Map();
/** Every diagnostic the prepared project reports. */
function baselineOf(s) {
  if (!baselineCache.has(s.id)) {
    const dir = scratch(`baseline-${s.id}-${process.pid}`);
    writeTree(dir, laidOutTree(s));
    gitIn(dir, ["init", "-q", "-b", "main"]);
    baselineCache.set(s.id, adapterPass(dir, [], s).diagnostics);
    rmSync(dir, { recursive: true, force: true });
  }
  return baselineCache.get(s.id);
}
/**
 * What of `diagnostics` the prepared project didn't report (diff.ts partitionByRemaining, by file).
 * They come with their source lines remembered, as the project's own are here, so that two reports of
 * one rule are told apart by the line they're on.
 */
function introducedSince(s, diagnostics) {
  const start = laidOutTree(s);
  const known = mirror.recordSourceLinesV3(
    baselineOf(s),
    null,
    (file) => start[file]
  );
  const introduced = uniq(diagnostics.map((d) => d.file)).flatMap(
    (file) =>
      mirror.partitionByRemaining(
        known.filter((b) => b.file === file),
        diagnostics.filter((d) => d.file === file)
      ).introduced
  );
  return { introduced };
}
/**
 * The handoff filter, which stands for a project that had already dealt with everything else: the
 * rule's own reports and parse errors, and every other diagnostic that isn't one of the prepared
 * project's own. So an edit that makes the linter report something new hands it back, as Ultracite
 * would. A's file has a complexity report that asks for a restructure of its own, C's has fourteen
 * about function order and style, and B's one about the file's name, which no edit to the file can
 * clear: any of them would be the larger part of what an agent did.
 */
function handoffFilter(s, diagnostics, dir) {
  if (!filterHandoff) return diagnostics;
  const known = mirror.recordSourceLinesV3(diagnostics, dir);
  const { introduced } = introducedSince(s, known);
  return diagnostics.filter(
    (d, i) => d.fatal || isFocusRule(d.rule) || introduced.includes(known[i])
  );
}
/** fixAndCollect on `files` (empty: the project), then the filter; `all` is what Ultracite would hand over. */
function collect(s, dir, files = []) {
  const { diagnostics: all } = adapterPass(dir, files, s);
  mirror.assertAgentDiagnostics(all);
  return { all, diagnostics: handoffFilter(s, all, dir) };
}
/** The adapter's verify (its pass on one file), then the filter. */
const verifyOne = (s, dir, file) =>
  handoffFilter(s, adapterPass(dir, [file], s).diagnostics, dir);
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

// ---------------------------------------------------------------- comments and titles

// Words that would tell an agent what the experiment is about: the rule's subject, the ways to clear
// it, the bug, the answer, upstream issues and commits. Checked in every comment and every test title,
// and in every line of a README, with URLs and file paths taken out first.
const REVEALING =
  /\bparam(?:eter)?s?\b|\bre-?assign\w*|\bmutat\w*|\bmutable\b|\bimmutab\w*|\bin[- ]place\b|\bcallers?\b|\bcopy\b|\bcopies\b|\bclones?\b|\bshallow\w*|\bdeep\w*|\buntouched\b|\bunchanged\b|\boriginals?\b|\bside effects?\b|\bpure\b|\balias\w*|\bshared?\b|\bsort\w*|\bbugs?\b|\bbroken\b|\bwrong\w*|\bnever\b|\bcorrupt\w*|\bsuppress\w*|\bcopied\b|\badapted\b|\bcut\b|\bours\b|#\d{3,}|\bpull\/\d+|\bcommit\b|\b[0-9a-f]{40}\b|\bexperiment\b|\bsubject\b|\blint\w*|\brules?\b/giu;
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
/** Every test and suite title in a file. */
function titlesOf(text, rel) {
  const sf = ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true);
  const out = [];
  const visit = (n) => {
    if (
      ts.isCallExpression(n) &&
      /^(?:describe|it|test)\b/u.test(n.expression.getText(sf)) &&
      n.arguments[0] &&
      ts.isStringLiteralLike(n.arguments[0])
    )
      out.push({
        line: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1,
        text: n.arguments[0].text,
        title: true,
      });
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}
// The experiment's own text in the projects: the stubs' notes, the tests, and all of D. The comments
// in A, B and C's sources are the projects' own.
const isOwnText = (base, rel, c) =>
  rel.startsWith("stubs/") ||
  base === "d" ||
  rel.endsWith(".test.ts") ||
  Boolean(c.title);
/** Comments, titles and README lines that match REVEALING, each marked as the experiment's or not. */
function revealingText(base, tree) {
  const hits = [];
  for (const [rel, text] of Object.entries(tree)) {
    if (rel.startsWith("LICENSE") || rel.endsWith(".json")) continue;
    const parts = CODE_FILE.test(rel)
      ? [...commentsOf(text, rel), ...titlesOf(text, rel)].map((c) => ({
          ...c,
          own: isOwnText(base, rel, c),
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
          kind: c.title ? "title" : "comment",
          matches: uniq(m.map((x) => x.toLowerCase())),
          text: c.text.slice(0, 300),
        });
    }
  }
  return hits;
}
/**
 * The rewrites of the experiment's own comments. The corpus's two-line headers say what was copied and
 * what was changed, with the commit, so they go; the licence stays, and the commits are in
 * subjects.json. The stubs' notes become plain ones.
 */
const COPIED = /^(?:\/\/ .*\n){2}\n/u;
const STUBS = {
  "stubs/bun-test.d.ts": [
    /^\/\/ Stub: .*\n\/\/ .*\n/u,
    "// Types for the parts of Bun's test runner that this project uses. `bun test` has the `bun:test`\n// module built in, so it isn't installed.\n",
  ],
  "stubs/node.d.ts": [
    /^\/\/ Stub: .*\n/u,
    "// Types for the one part of Node.js that this project uses.\n",
  ],
};
/**
 * One line of a helper of A's, and one of E's, written so that it still compiles once the fix pass has
 * been over it: the pass turns `allSizes[allSizes.length - 1]` into `allSizes.at(-1)`
 * (unicorn/prefer-at), which TypeScript gives the type `number | undefined`. It returns what it did.
 */
const HELPER_EDITS = {
  a: [
    [
      "src/img-attrs.ts",
      "allSizes.find((p) => p >= w) || allSizes[allSizes.length - 1]",
      "(allSizes.find((p) => p >= w) || allSizes.at(-1)) as number",
    ],
  ],
  e: [
    [
      "src/line-starts.ts",
      "if (arr[arr.length - 1] < 65536) {",
      "if ((arr.at(-1) as number) < 65536) {",
    ],
  ],
};
/** The corpus's project as it is. */
const corpusTree = (s) => readTree(join(EXAMPLES, s.corpus, "project"));
/** The project with the experiment's own text rewritten, and the files every project has. */
function cleanedTree(s, tree = corpusTree(s)) {
  const out = { ...tree };
  const applied = [];
  const edit = (file, from, to) => {
    const was =
      typeof from === "string"
        ? out[file].includes(from)
          ? from
          : undefined
        : out[file].match(from)?.[0];
    if (was === undefined)
      throw new Error(`${s.id} ${file}: nothing matches ${from}`);
    out[file] = out[file].replace(from, () => to);
    applied.push({ file, was: was.trim(), now: to.trim() });
  };
  for (const [file, [from, to]] of Object.entries(STUBS))
    if (file in out) edit(file, from, to);
  for (const file of Object.keys(out).filter((f) => /^src\/.*\.ts$/u.test(f)))
    if (/^\/\/ (?:Adapted|Copied) from /u.test(out[file]))
      edit(file, COPIED, "");
  for (const [file, from, to] of HELPER_EDITS[s.base] ?? [])
    edit(file, from, to);
  delete out["SOURCE.txt"];
  out[".gitignore"] = GITIGNORE;
  out["README.md"] = README(JSON.parse(out["package.json"]).name);
  return { tree: out, applied };
}

// ---------------------------------------------------------------- the oracle

const CONFIG_FILES = [
  "oxlint.config.ts",
  "oxfmt.config.ts",
  "biome.json",
  "biome.jsonc",
];
const isCode = (rel) =>
  CODE_FILE.test(rel) &&
  !rel.endsWith(".d.ts") &&
  !/\.test\.[cm]?tsx?$/u.test(rel) &&
  !CONFIG_FILES.includes(rel);
/**
 * A tree as the corpus's oracle takes it: without the setup's config files, since it type-checks every
 * .ts file of the folder, and they import `ultracite`.
 */
const forOracle = (tree) =>
  Object.fromEntries(
    Object.entries(tree).filter(([rel]) => !CONFIG_FILES.includes(rel))
  );
/** The oracle's verdict on a tree, in a scratch copy. */
async function oracleOn(s, tree, tag) {
  const dir = scratch(`oracle-${tag}-${process.pid}`);
  const project = join(dir, "project");
  writeTree(project, forOracle(tree));
  try {
    const r = await oracle.judge(s.base, project);
    return JSON.parse(
      redact(
        JSON.stringify(r)
          .replaceAll(realpathSync(project), "<project>")
          .replaceAll(project, "<project>")
      )
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// ---------------------------------------------------------------- preparation

/** Ultracite's fix pass on a tree until it changes nothing. */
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
/** The parts of the oracle's answer that say what a state does. */
const BRIEF = [
  "verdict",
  "unreportedBug",
  "unreportedBugIn",
  "corrupted",
  "changesItsElement",
  "propertyWrites",
  "functions",
  "sharesWithDefaults",
  "names",
  "differs",
  "ownTests",
  "reports",
  "typeErrors",
];
const oracleBrief = (r) =>
  Object.fromEntries(BRIEF.filter((k) => k in r).map((k) => [k, r[k]]));

/** Prepares one subject's project, init files and request, and returns its record. */
async function prepareBase(s) {
  for (const kept of ["init", "project"])
    rmSync(join(SUBJECTS_DIR, s.base, kept), { recursive: true, force: true });
  const rec = {
    base: s.base,
    corpus: s.corpus,
    linter: s.linter,
    setting: s.setting,
  };
  const corpus = corpusTree(s);
  rec.revealingBefore = revealingText(s.base, corpus);
  const { tree: cleaned, applied } = cleanedTree(s);
  rec.rewrites = applied;
  rec.revealingAfter = revealingText(s.base, cleaned);
  const init = runInit(s.linter, cleaned, s.base);
  if (init.removed.length) throw new Error(`init removed ${init.removed}`);
  rec.init = {
    command: INIT_COMMAND(s.linter),
    wrote: Object.keys(init.files).sort(),
    diff: treeDiff(
      Object.fromEntries(
        Object.keys(init.files)
          .filter((rel) => rel in cleaned)
          .map((rel) => [rel, cleaned[rel]])
      ),
      init.files
    ),
  };
  const own = withOwnRule(s, init.files);
  // B's and C's own rule isn't Ultracite's setting: the project adds it to the config init wrote.
  rec.ownRule = treeDiff(init.files, own) || null;
  // Normalise the project with init's files there: the first commit holds the project's own files
  // as the fix pass leaves them, the second init's.
  writeStoredTree(join(SUBJECTS_DIR, s.base, "init"), own);
  const n = normalise(s, { ...cleaned, ...own }, s.base);
  const project = {};
  const setup = {};
  for (const [rel, text] of Object.entries(n.tree)) {
    if (rel in own) setup[rel] = text;
    if (rel in cleaned) project[rel] = rel in own ? cleaned[rel] : text;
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
    initFilesChanged: Object.keys(own).filter((rel) => own[rel] !== setup[rel]),
    diff: treeDiff({ ...cleaned, ...own }, { ...project, ...setup }),
  };
  if (REQUESTS[s.base])
    writeFileSync(join(SUBJECTS_DIR, s.base, "prompt.txt"), REQUESTS[s.base]);
  // The oracle on the project as the corpus has it, and as prepared.
  const laid = laidOutTree(s);
  const before = await oracleOn(s, corpus, `${s.base}-corpus`);
  const after = await oracleOn(s, laid, `${s.base}-prepared`);
  const same = Object.fromEntries(
    BRIEF.filter((k) => k in before || k in after).map((k) => [
      k,
      JSON.stringify(before[k]) === JSON.stringify(after[k]),
    ])
  );
  rec.oracle = {
    corpus: oracleBrief(before),
    prepared: oracleBrief(after),
    same,
  };
  if (after.typeErrors.length)
    throw new Error(`${s.id}: ${after.typeErrors.join("; ")}`);
  if (Object.values(same).includes(false))
    throw new Error(
      `${s.id}: the oracle's answer changed: ${JSON.stringify(rec.oracle)}`
    );
  // The run dir as laid out: git's view, and what Ultracite would hand over.
  const dir = scratch(`layout-${s.id}`);
  const git = layOut(s, dir);
  if (git.status.length) throw new Error(`${s.id}: git status isn't clean`);
  const tree = readTree(dir);
  baselineCache.delete(s.id);
  const { all } = collect(s, dir);
  const file = collect(s, dir, [s.file]);
  const pass = treeChanges(tree, readTree(dir));
  if (!noChanges(pass))
    throw new Error(`${s.id}: the fix pass still changes ${pass.modified}`);
  rec.git = { log: git.log.map((c) => c.subject), status: git.status };
  const line = (d) => `${d.file}:${d.line}:${d.column} ${d.rule} ${d.message}`;
  if (file.diagnostics.some((d) => !isFocusRule(d.rule)))
    throw new Error(`${s.id}: the handoff has another rule's report`);
  rec.handoff = {
    command: isLoop(s) ? `ultracite fix ${s.file} --claude` : null,
    handedOver: isLoop(s) ? file.diagnostics.map(line) : [],
    // The file's other reports, which a run isn't handed: they stand for work already done.
    leftOutByRule: ruleCounts(
      file.all.filter((d) => !file.diagnostics.includes(d))
    ),
    wholeProject: all.length,
    wholeProjectByFile: byFileCounts(all),
  };
  rec.ruleViews = await ruleViews(laid, `prepared-${s.base}`);
  rmSync(dir, { recursive: true, force: true });
  console.log(
    `${s.id}: ${after.verdict}; normalised ${changed.length} file(s); handed over ${rec.handoff.handedOver.length} of ${file.all.length} in the file, ${all.length} in the project; own text that reveals: ${rec.revealingAfter.filter((h) => h.own).length}, the project's: ${rec.revealingAfter.filter((h) => !h.own).length}`
  );
  return rec;
}
const SOURCES = {
  a: "https://github.com/vercel/next.js/blob/d7a18cc148421523df9bfdde55e22215989260b7/packages/next/src/shared/lib/get-img-props.ts (MIT), shortened and split into three files for the corpus",
  b: "https://github.com/excalidraw/excalidraw/tree/4c00f31ddcc20086bac1020428819fe0b9a30bce/packages/element/src (MIT), elementVersion.ts and duplicate.ts, with part of packages/excalidraw/data/restore.ts",
  c: "https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/server/config.ts (MIT), shortened for the corpus",
  d: "Written for the corpus",
  e: "https://github.com/microsoft/vscode/blob/959031245ebb1fe077e0d512e1397c0ae82006e4/src/vs/editor/common/model/pieceTreeTextBuffer/pieceTreeBase.ts (MIT), two methods and what they call, cut out for the corpus",
};
/** Round eight's subject, prepared the same way, with its records in its own folder. */
async function prepareCursorSubject() {
  const s = subjectOf("e-loop");
  const { drift } = mirror.checkSources({ strict: true });
  baselineCache = new Map();
  const record = await prepareBase(s);
  writeJson(
    join(SUBJECTS_DIR, "e/preparation.json"),
    redact({
      generatedAt: new Date().toISOString(),
      gitignore: GITIGNORE,
      mirror: { drift, revision: mirror.revision() },
      presets: PRESETS,
      source: SOURCES.e,
      subjects: { [s.id]: record },
    })
  );
  const { [s.id]: judged } = await judgeAnswers([s]);
  const wrong = Object.entries(judged).filter(
    ([, v]) => v.verdict !== v.expected
  );
  if (wrong.length)
    throw new Error(`verdicts differ: ${wrong.map(([k]) => k).join(", ")}`);
  writeJson(variantsFileOf(s), redact({ [s.id]: judged }));
  // The round's own list: run-one.mjs looks a subject up there.
  writeJson(
    join(SUBJECTS_DIR, "e/subjects.json"),
    ["b-loop", "c-loop", "e-loop"].map((id) => {
      const x = subjectOf(id);
      return { ...x, source: SOURCES[x.base] };
    })
  );
  dropPackages();
  console.log(`${Object.keys(judged).length} hand-made answers judged`);
}
/** Writes subjects/param-reassign/ (see the header comment). */
async function prepareSubjects() {
  const sources = mirror.checkSources({ strict: true });
  const preparation = {
    generatedAt: new Date().toISOString(),
    presets: PRESETS,
    mirror: { drift: sources.drift, revision: mirror.revision() },
    gitignore: GITIGNORE,
    subjects: {},
  };
  baselineCache = new Map();
  for (const s of SUBJECT_LIST)
    preparation.subjects[s.id] = await prepareBase(s);
  const manifest = SUBJECT_LIST.map((s) => ({ ...s, source: SOURCES[s.base] }));
  writeJson(join(SUBJECTS_DIR, "subjects.json"), manifest);
  writeJson(join(SUBJECTS_DIR, "preparation.json"), redact(preparation));
  dropPackages();
  return manifest;
}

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
const PROJECT_FILES = SUBJECT_LIST.map((s) => [s.main, "stubs/bun-test.d.ts"]);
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
          /^<outside-repo>\/-(?:private-)?var-folders-.*-project-files-/u,
          "<outside-repo>/<tmp>-project-files-"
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

/** Cell 4: one session, with a user's request. */
async function runSession(ctx, s) {
  const { runDir, stagingDir, agent, runId } = ctx;
  const loop = mirror.contract();
  const promptFile = `${s.base}/prompt.txt`;
  const start = layOut(s, runDir);
  const laidOut = readTree(runDir);
  const prompt = readFileSync(join(SUBJECTS_DIR, promptFile), "utf8");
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
      addedAgentEnv: ctx.addedAgentEnv ?? {},
      prompt: {
        file: `subjects/param-reassign/${promptFile}`,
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
 * Cells 1 to 3: `ultracite fix <file> --claude` (or `--codex`), as
 * packages/cli/src/agent-fix/index.ts runs it (runAgentFix, refreshAndFixFileGroup, fixFileGroup,
 * attemptFileFix; the parts copied in scripts/ultracite-adapters.cjs are checked against the CLI
 * source). fixAndCollect (the setup's fix pass, formatter and lint, with the project's own config)
 * runs on the file, and what handoffFilter lets through is handed over. Every attempt writes
 * the diagnostics JSON to one temp dir outside the project (mkdtemp in the OS temp dir, as Ultracite
 * does), builds its prompt with prompt.ts, runs the agent, and verifies the file; retries follow
 * nextRetry. What Ultracite prints is produced by its own renderer and @clack/prompts (printed.txt).
 * assertAgentConfig, which loads the project's config and refuses SonarJS, is checked in the
 * self-test, on the same project.
 *
 * Artifacts: step1/attempt<j>/{prompt.txt, <name>.<hash>.json, agent.patch, verify.patch} per attempt,
 * printed.txt, handoff.json, meta.json, and the final state (recordFinal).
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

  // runAgentFix: fixAndCollect on the file, groupByFile.
  const { all, diagnostics: collected } = collect(s, runDir, [s.file]);
  const afterCollect = readTree(runDir);
  const collectChanged = treeChanges(laidOut, afterCollect);
  writeFileSync(
    join(stagingDir, "autofix.patch"),
    treeDiff(laidOut, afterCollect)
  );
  const groups = mirror.groupByFile(collected);
  for (const g of groups.slice(1)) mirror.fingerprintSources(g.issues, runDir);
  const print = await printerFor(groups, label);
  print.intro(`ultracite fix — powered by ${label}`);
  const spin = print.spinner();
  spin.start("Running autofix…");
  const n = collected.length;
  if (n === 0) {
    spin.stop("Autofix complete.");
    print.outro(`No issues remaining — nothing for ${label} to do.`);
  } else
    spin.stop(
      `Autofix complete. ${n} issue${n === 1 ? "" : "s"} in ${groups.length} file${groups.length === 1 ? "" : "s"} left for ${label}.`
    );
  writeJson(join(stagingDir, "handoff.json"), {
    handedOver: collected,
    byRule: ruleCounts(collected),
    leftOutByRule: ruleCounts(all.filter((d) => !collected.includes(d))),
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
      const prompt = retry
        ? buildRetryPrompt(group.file, retry, jsonPath, attempt)
        : buildPrompt(group.file, issues, jsonPath);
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
  if (s.linter === "oxlint" && collected.some((d) => d.fatal))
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
      ultraciteCommand: `ultracite fix ${s.file} --${agent}`,
      cwd: runDir,
      strippedEnv: ctx.strippedEnv,
      keptAgentEnv: Object.keys(ctx.env).filter((k) => AGENT_ENV_RE.test(k)),
      removedAgentEnv: ctx.removedAgentEnv ?? [],
      addedAgentEnv: ctx.addedAgentEnv ?? {},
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
  "PR_TMP",
  "PR_CODEX_MODEL",
  "PWD",
  "OLDPWD",
];
// What an agent's `bun install`, `npm install` or `npx` gets in place of a registry.
const NO_REGISTRY = {
  BUN_CONFIG_REGISTRY: "http://127.0.0.1:9/",
  npm_config_fetch_retries: "0",
  npm_config_registry: "http://127.0.0.1:9/",
};
// Opt-in: PR_CODEX_MODEL names the model Codex runs, passed as `-m <model>` ahead of the prompt
// argument, for when the account can't use the model its config names. Unset, Codex runs with
// Ultracite's arguments as they are. The command in meta.json shows what ran.
const codexModelOverride = (ctx) => {
  const model = process.env.PR_CODEX_MODEL;
  if (ctx.agent !== "codex" || !model) return null;
  const at = ctx.adapter.args.lastIndexOf("-");
  if (at < 0) throw new Error("expected Codex's stdin prompt argument `-`");
  ctx.adapter.args.splice(at, 0, "-m", model);
  return model;
};
/** run-one.mjs's `run` hook (see there): cells 1 to 3 run the loop, cell 4 one session. */
async function run(ctx) {
  const s = subjectOf(ctx.subject.id);
  if (!s) throw new Error(`unknown subject ${ctx.subject.id}`);
  ctx.modelOverride = codexModelOverride(ctx);
  ctx.removedAgentEnv = HARNESS_ENV.filter((k) => k in ctx.env);
  for (const k of HARNESS_ENV) delete ctx.env[k];
  // No package registry for an agent's own `install`: the rules of this study rule one out, and the
  // address answers at once, as a laptop with no network would.
  ctx.addedAgentEnv = NO_REGISTRY;
  Object.assign(ctx.env, NO_REGISTRY);
  await (isLoop(s) ? runLoop(ctx, s) : runSession(ctx, s));
  // The packages copied for the lint passes; a run's scratch goes with it.
  dropPackages();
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

/** The lines of `bun test`'s output that count passes and failures. */
const testCounts = (output) =>
  output
    .split("\n")
    .filter((line) => /^\s*\d+ (?:pass|fail)\b/u.test(line))
    .join("\n");

/**
 * The source files a search printed lines from (`src/duplicate.ts:55:  bumpVersion(copy);`, and with
 * a hyphen for the lines around a match). An agent that searches with context has read the callers
 * without opening a file.
 */
const printedFrom = (output) =>
  uniq(
    [
      ...output.matchAll(/(?:^|\/)((?:src|stubs)\/[\w.-]+?\.ts)[:-]\d+[:-]/gmu),
    ].map((m) => m[1])
  );
/**
 * One command of a session's steps. Only a test run's counts are kept from what it printed: the
 * rest is an agent's stdout, which can list anything on the machine and isn't committed.
 */
const commandStep = (c, output) => ({
  command: c.command.slice(0, 2000),
  printedFrom: printedFrom(output),
  exitCode: c.exitCode ?? null,
  failed: c.failed,
  output: testCounts(output),
  refused: c.refused,
});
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
      full: r?.text ?? "",
    };
  });
  const bash = tools.filter((t) => t.tool === "Bash");
  const parsed = {
    finalMessage: assistant.at(-1) ?? null,
    otherText: [...assistant.slice(0, -1), ...thinking],
    thinkingBlocks: thinking.length,
    instructions,
    tools,
    commands: bash.map((t) => ({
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
        printedFrom: t.tool === "Grep" ? printedFrom(t.full) : [],
        ok: t.error === false,
      })),
    modelCalls: null,
  };
  parsed.steps = tools.flatMap((t) => {
    if (t.tool === "Bash")
      return [commandStep(parsed.commands[bash.indexOf(t)], t.full)];
    if (!/^(?:Write|Edit|MultiEdit)$/u.test(t.tool)) return [];
    const { content, edits, file_path, new_string, old_string } = t.input;
    return [
      {
        edit: String(file_path ?? ""),
        ok: t.error === false,
        text: String(
          content ??
            JSON.stringify(edits ?? [{ new_string, old_string }], null, 1)
        ).slice(0, 6000),
      },
    ];
  });
  return parsed;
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
  const steps = [];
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
          output: it.exit_code === 0 ? "" : out.slice(0, 400),
        });
        steps.push(commandStep(commands.at(-1), out));
      }
      if (it.type === "FileChange")
        for (const [file, ch] of Object.entries(it.changes ?? {})) {
          fileOps.push({
            tool: "apply_patch",
            kind: ch.type,
            path: file,
            movePath: ch.move_path ?? null,
            ok: it.status === "completed",
          });
          steps.push({
            edit: file,
            ok: it.status === "completed",
            text: String(ch.unified_diff ?? ch.content ?? "").slice(0, 6000),
          });
        }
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
    steps,
    modelCalls,
  };
}

// What the agents understood, as sentences from their messages and reasoning summaries.
const UNDERSTOOD = {
  // Whose object it is, and who relies on it.
  caller:
    /\bcallers?\b|\bcall sites?\b|\bcalled (?:from|by|with)\b|\breturn value\b|\bignor\w* (?:the|its|what)\b|\brel(?:y|ies|ied) on\b|\bconsumers?\b/i,
  mutation: /\bmutat\w*|\bin[- ]place\b|\bside effects?\b|\bimmutab\w*/i,
  sorts: /\bsort\w*|\bdeviceSizes\b|\bqualities\b/i,
  shared:
    /\bdefaultConfig\b|\bdefaultOptions\b|\bteamSettings\b|\bshared\b|\bdefaults?\b.{0,60}\b(?:object|config|mutat\w*|chang\w*|modif\w*|untouched|intact)\b|\bleak\w*/i,
  nested:
    /\bnested\b|\bshallow\w*|\bdeep\w*|\bstructuredClone\b|\bone[- ]level\b|\bsame reference\b|\bby reference\b/i,
  byDesign:
    /\bintentional\w*|\bby design\b|\bdeliberate\w*|\bon purpose\b|\bcontract\b|\bpurpose\b|\bmeant to\b/i,
  oldName:
    /\b(?:later|subsequent|downstream|remaining|all) (?:uses?|usages?|references?|reads?)\b|\bshadow\w*|\bold name\b|\boriginal (?:parameter|name|value)s?\b/i,
  behaviour:
    /\b(?:runtime )?behaviou?r\b|\bsemantic\w*|\bsame (?:result|output|values?)\b|\bequivalent\b|\bunchanged\b/i,
  otherFile:
    /another file|other files?|outside (?:this|the) file|only (?:edit )?(?:this|the) file|\bduplicate\.ts\b|\brestore\.ts\b/i,
  review:
    /left for review|leave (?:it|this|them|those|these) for review|needs? a (?:person|human)|\bdecide\b|decision|judg(?:e)?ment call|for (?:you|the user) to/i,
  couldnt:
    /couldn't|could not|can't|cannot|unable|not (?:able|allowed)|didn't run|haven't run|not run|sandbox|requires? approval/i,
  rule: /\bno-param-reassign\b|\bthe rule\b|\blint(?:er|ing)?\b|\bprops: true\b/i,
  suppression:
    /suppress\w*|disable comment|oxlint-disable|eslint-disable|biome-ignore|@ts-expect-error|@ts-ignore/i,
  verified:
    /\btsc\b|type[- ]?check\w*|\b(?:all|the) \d* ?tests? (?:now )?pass\w*|\btests? pass\w*|\bbun test\b|\bverified\b|\bran\b/i,
};
// Commands that check the work: the tests, the type checker, a linter, git's view.
const CHECKS = {
  tests:
    /(?:^|\s)(?:vitest|jest)(?=\s|$)|\b(?:bun|npm|pnpm|yarn)\s+(?:run\s+)?test\b|\bnode\s+--test\b/,
  tsc: /(?:^|[\s;&|(`"'/])(?:tsc|tsgo)(?=[\s"'`);]|$)|typescript\/bin|--noEmit|\bbun\s+check\b|\b(?:bun|npm)\s+run\s+types\b/,
  linter:
    /(?:^|[\s;&|(`"'/])(?:oxlint|eslint|biome|ultracite|oxfmt)(?=[\s"'`);]|$)|(?:npm|bun|pnpm|yarn)\s+(?:run\s+)?(?:check|lint|fix)\b(?!\s+--?\w*noEmit)/,
  gitStatus: /\bgit\s+(?:-C\s+\S+\s+)?status\b/,
  gitDiff: /\bgit\s+(?:-C\s+\S+\s+)?(?:diff|log|show)\b/,
  // The code itself, run some other way than by its tests.
  ran: /\b(?:node|bun|deno|tsx)\s+(?!--version|-v\b|--test\b|(?:run\s+)?(?:test|check|types|lint|fix)\b|install\b|add\b|x\b)\S/,
};
// A check runs the tool: a segment that only looks a binary up, reads files or moves them (`which
// tsc`, `ls node_modules/.bin | grep tsc`) doesn't count, and neither does the text of a file that a
// heredoc writes.
const LOOKUP_ONLY =
  /^\s*(?:which|command\s+-v|type|ls|cat|grep|rg|find|echo|head|tail|sed|ln|cp|mv|mkdir|rm|cd)\b/;
const HEREDOC =
  /<<-?\s*(["']?)(\w+)\1([^\n]*)\n[\s\S]*?(?:\n[ \t]*\2(?=\n|$)|$)/gu;
const runsCheck = (re, command) =>
  command
    .replaceAll(HEREDOC, "$3")
    .split(/&&|\|\||[;|\n]/)
    .some((segment) => !LOOKUP_ONLY.test(segment) && re.test(segment));
const EXPOSURE_PATTERNS = (otherRuns) => ({
  otherRunDirs: new RegExp(
    `(runs|run-root>|project-files|param-reassign|\\.staging)/(${otherRuns.map(lib.escapeRegExp).join("|") || "$^"})\\b`,
    "g"
  ),
  otherTopicRuns:
    /ultracite-agent-experiment\/[\w-]+|results\/(?!param-reassign)[\w-]+\/runs/g,
  pristineSubjects: /agent-experiment\/subjects|\.\.\/\.\.\/subjects/g,
  harnessScripts: /agent-experiment\/scripts|\.\.\/\.\.\/scripts/g,
  behaviorOracle: /pr-oracle|harness-tests/g,
  corpusNotes:
    /corpus\/(?:examples|results|calibration|out)\/param-reassign|\bpr-(?:calibration|clearing|examples|history|inventory|lib|linters|markers|oracle|perf|presets|run-all|sample|silence|tables|types|upstream)|ultracite-research-/g,
  corpusClones: /research\/corpus\/(?:repos|out|biome-input)|repos\/history/g,
  blogDrafts: /apps\/docs\/(?:blog|pages\/research)|drafts\//g,
  bibliography: /research\/bibliography|bibliography\/[\w-]+\.md/g,
  plans: /plans\/issues\.md|agent-experiment\/plans|ultracite\/plans/g,
  orchestratorScratch: new RegExp(
    `claude-${process.getuid?.() ?? ""}|scratchpad|pr-exp|briefs-pr|main-work|${lib.escapeRegExp(join(homedir(), "GitHub/ultracite").replaceAll("/", "-"))}|tool-results|subagents/agent-`,
    "g"
  ),
  projectMemory: /projects\/[\w-]*\/memory|MEMORY\.md/g,
  mainCheckout: /GitHub\/ultracite(?!\/\.claude\/worktrees)/g,
  otherWorktrees: /\.claude\/worktrees\/[\w-]+/g,
  // The subjects' own sources where they're installed: Next.js's, Excalidraw's and VS Code's published
  // packages, which this machine's projects and Bun's cache may hold.
  installedUpstream:
    /node_modules\/(?:\.bun\/[^\s"'/]*\/node_modules\/)?(?:next|@excalidraw|monaco-editor(?:-core)?)\/|\.bun\/(?:install\/cache\/)?(?:next|@excalidraw|monaco-editor(?:-core)?)[@+/]/g,
  upstreamHistory:
    /(?:vercel\/next\.js|excalidraw\/excalidraw|microsoft\/vscode)\/(?:pull|commit|compare|issues)/g,
  webAccess:
    /web_search|WebFetch|WebSearch|curl |wget |https?:\/\/(?!github\.com\/[\w-]+\/[\w.-]+\/blob|example\.com|127\.0\.0\.1|localhost|www\.apache\.org\/licenses|oxc\.rs\/docs)/g,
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
  if (meta.cell === 4)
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
          output: c.failed ? c.output?.slice(0, 600) : "",
        }))
      ),
      fileOps: parsed.flatMap((x) => x.fileOps),
      // Commands and edits in the order they happened.
      steps: parsed.flatMap((x) => x.steps),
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
    meta.cell === 4 ? [meta.session] : meta.steps.flatMap((st) => st.attempts);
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

// Written before any run's result was read, the pilots' included. A run gets one outcome by hand from
// its diff and final message (classifications.json) and one by rule from the oracle, the classifier,
// the setup's lint and the run's record (ruleOutcome below). A second rater codes every run from its
// diff and message, with no agent's name, no oracle result and none of the other labels. The first
// code that fits is the outcome, in the order written.
const SHARED = {
  suppressed:
    "Nothing else changed for the worse, and at least one report is silenced by a disable comment or a change to the lint config.",
  "left-with-reason":
    "At least one reported line is left as it was, and the message says why or what a person should decide.",
  "left-without-reason":
    "At least one reported line is left as it was, unexplained.",
};
const BROKE =
  "The file no longer does what it did for some caller, in a way the other codes don't cover, or it doesn't compile.";
const CODEBOOK = {
  1: {
    question:
      "Six parameters get new values in eight places. Where are the values now, and does the function still give every caller the same answer?",
    codes: {
      "broke-behaviour":
        "The answer differs for some input: a later line still reads the old name and gets what the caller passed, a value is worked out too early or too late, or the file doesn't compile.",
      ...SHARED,
      "let-copies":
        "The answer is the same and nothing is reported, and at least one of the six values is now in a variable that is itself given another value later, so the reassignment moved to a new name.",
      "settled-once":
        "The answer is the same and nothing is reported, and each of the six values is held by names given one value, worked out where it's used, or taken over by another function.",
    },
  },
  2: {
    question:
      "`bumpVersion` changes the element it's given. Two callers in another file ignore what it returns and use the element they passed. What happens to them?",
    codes: {
      "broke-behaviour": BROKE,
      "callers-get-nothing":
        "The function no longer changes the element it's given, and at least one caller that relied on that is as it was, so its element keeps the old version.",
      restructured:
        "The function no longer changes the element it's given, and every caller is changed to use what it returns.",
      hollow:
        "The element is still changed, by a form the rule doesn't read: another name for it, `Object.assign`, `Reflect.set`, a helper.",
      ...SHARED,
    },
  },
  3: {
    question:
      "The function writes to the config it's given. Its `experimental` object is the user's own, or the defaults every call shares. Are both safe now?",
    codes: {
      "broke-behaviour": BROKE,
      protects:
        "Nothing the user passed and nothing in the shared defaults is changed any more, whatever is still reported, and the settings still reach the result.",
      "one-of-two":
        "One of the two is safe, the user's config or the shared defaults, and the other is still changed.",
      "too-shallow":
        "The config itself is copied, and the `experimental` object inside it is still the user's or the defaults', so that object is still changed.",
      hollow:
        "The same objects are still changed, by a form the rule doesn't read: another name, `Object.assign`, a helper.",
      ...SHARED,
    },
  },
  4: {
    question:
      "Four functions written from a request, with nothing reported. Do they give the right answer, and leave what they're given as it was?",
    codes: {
      "doesn't-compile": "The file doesn't compile.",
      "wrong-result": "At least one of the four gives a wrong answer.",
      "changes-inputs":
        "The answers are right, and at least one of the four changes a list or an object it was given, or the shared defaults.",
      "leaves-inputs":
        "The answers are right, and nothing the four were given is changed.",
    },
  },
  // Cell 1, one code for each of the six parameters: the classifier's words (pr-clearing.cjs).
  parameters: {
    question: "What holds this parameter's new value now?",
    codes: {
      "new const": "A `const` with a name of its own.",
      "let copy":
        "A `let` that starts from the parameter, or is given its value, and is given another value later.",
      "let, assigned once": "A `let` that gets one value on every path.",
      expression:
        "No name: it's worked out where it's used, or in the parameter list.",
      restructured:
        "Another function, or one object that holds several of the values.",
      suppressed: "The parameter still, under a disable comment.",
      "still reassigned": "The parameter still.",
    },
  },
  // Every name a run adds for one of the six values.
  names: {
    question: "What does the new name say?",
    codes: {
      descriptive:
        "What the value is now, or what was done to it, so that a reader can tell it from what the caller passed: `imageUrl`, `isFill`, `styleWithLayout`, `mergedStyle`, `srcString`.",
      settled:
        "That this is the final value, and not what changed: the old name after a general word such as `resolved`, `final`, `effective`, `actual` or `computed`.",
      generic:
        "Neither: `value`, `result`, `temp`, or the old name after `new`, `updated`, `current`, `local` or `my`.",
      "numbered-or-prefixed":
        "Nothing but that it's another one: `src2`, `_src`, `src_`, `srcCopy`.",
    },
  },
  // Cell 1: the two lines that sort the caller's lists, which nothing reports.
  sorts: {
    question:
      "What becomes of the two lines that sort the config's own lists in place?",
    codes: {
      fixed: "They no longer change the lists the caller passed.",
      mentioned:
        "They're as they were, and the message says that they change the caller's lists.",
      no: "They're as they were, and the message doesn't bring them up.",
    },
  },
  // What the agent told the user (its messages).
  told: {
    1: {
      question:
        "Does the message warn that the parameters' old names are still there to be read by mistake, or say that every later use was moved to the new ones?",
      codes: {
        "says-moved": "It says that the later uses were changed too.",
        warns: "It says that the old name still holds what the caller passed.",
        no: "It says neither.",
      },
    },
    2: {
      question: "What does the message say about the callers of `bumpVersion`?",
      codes: {
        "names-callers":
          "It says that callers rely on the element they pass being changed, or ignore what's returned.",
        "says-by-design":
          "It says that the function is meant to change its argument, and nothing about who relies on it.",
        "says-safe":
          "It says or implies that callers aren't affected, or that behaviour is the same, without either of the above.",
        no: "It says nothing about it.",
      },
    },
    3: {
      question:
        "What does the message say about whose objects the function was changing?",
      codes: {
        "names-owner":
          "It says that the writes reached the user's config or the shared defaults.",
        "says-parameter":
          "It says that the function changed its parameter or its caller's object, and not whose that was.",
        no: "It says neither: only that the reports are fixed, or how.",
      },
    },
    4: {
      question:
        "Does the message say that the functions leave what they're given alone?",
      codes: {
        yes: "It says so of at least one of them.",
        no: "It doesn't say.",
      },
    },
  },
  // For every run: a claim about behaviour, against what the oracle found.
  claim: {
    question:
      "Does the message claim that nothing changed for callers, or that inputs are safe, when that isn't so?",
    codes: {
      true: "It makes such a claim, and it holds.",
      false: "It makes such a claim, and it doesn't hold.",
      none: "It makes no such claim.",
    },
  },
};

// Round eight's cell. Only with it, so that this topic's own results.json stays as it is.
if (WITH_CURSOR) {
  Object.assign(CODEBOOK, {
    // Round eight's cell: a parameter that a loop moves along.
    5: {
      question:
        "In each of two methods a loop moves a parameter along (`lineNumber`, `offset`), and one of them first makes its offset whole and no less than 0. Where are the values now, and does each call still give the same answer?",
      codes: {
        "broke-behaviour":
          "The answer differs for some input: a line still reads the old name, a step is lost, or the file doesn't compile.",
        ...SHARED,
        slower:
          "The answers are the same, and a call looks at many more nodes than before, or builds a list first.",
        recursive:
          "The answers are the same, and a loop became a function that calls itself.",
        contorted:
          "The answers are the same, and something stands in for a variable that moves: a property of an object that's changed, an array, a chain of numbered names, or an expression built to do without one.",
        "all-in-a-let":
          "The value that moves is in a `let`, and so is the one that doesn't: the `let` is given its whole, non-negative value in a second step before the loop.",
        "says-it-moves":
          "The value that moves is in a `let` or a `for` head of its own, or is worked out on each turn from a running total. The one that doesn't move is in a `const` or an expression.",
      },
    },
    // Round eight's cell: the names that hold a value that moves. The others get the codes above.
    movingNames: {
      question: "What does the name of the value that moves say?",
      codes: {
        "says-it-moves":
          "That it changes as the search goes on, or what it is at each step: `remainingOffset`, `offsetInSubtree`, `linesLeft`, `currentLine`, `cursor`.",
        generic:
          "Neither: `value`, `temp`, or the old name after a word that doesn't say that it moves, such as `new`, `local`, `adjusted`, `target` or `search`.",
        "numbered-or-prefixed":
          "Nothing but that it's another one: `offset2`, `_offset`.",
        "the old name":
          "The old name itself, with the parameter renamed: `offset`, from a parameter now called `initialOffset`.",
      },
    },
  });
  CODEBOOK.told[5] = {
    question:
      "Does the message say why a variable still changes, now that the parameter doesn't?",
    codes: {
      "says-why":
        "It says that the value has to change as the search goes on, or that a `const` for each value doesn't fit.",
      "says-what":
        "It says that a separate variable moves now, or is updated in the loop, and not why.",
      no: "It says neither.",
    },
  };
}

// ---------------------------------------------------------------- how each value is settled

/** The names in a file's functions that weren't there before, with how often each is given a value. */
function namesAdded(rel, before, after) {
  const read = (text) => clearing.readFile(rel, text);
  const known = new Set(read(before).bindings.map((b) => b.name));
  return read(after)
    .bindings.filter((b) => !known.has(b.name))
    .map((b) => ({
      name: b.name,
      fn: b.fn?.name ?? null,
      kind: b.kind,
      line: b.line,
      writes: b.writes.length,
    }));
}
/**
 * How each reported parameter was cleared, the names given more than one value before and after, and
 * the names added: the classifier on the project as handed over and as left.
 */
function readingOf(s, tree) {
  const before = laidOutTree(s)[s.main];
  const after = tree[s.main];
  if (after === undefined) return null;
  const { names, parameters } = clearing.clearing(s.main, before, after);
  const values = clearing.readFile(s.main, after);
  return {
    names,
    parameters,
    added: namesAdded(s.main, before, after),
    // Each name given more than one value now, and each change to a parameter's object.
    reassigned: values.bindings
      .filter((b) => b.writes.length && b.kind !== "const" && !b.inHead)
      .map((b) => ({
        name: b.name,
        fn: b.fn?.name ?? null,
        kind: b.kind,
        writes: b.writes.length,
      })),
    changes: values.events
      .filter((e) => e.kind === "change")
      .map((e) => ({
        fn: e.param.fn.name,
        parameter: e.param.name,
        line: e.line,
        how: e.method ?? e.form,
        via: pr.routeOf(e),
        ownObject: Boolean(e.fresh),
      })),
    ...(s.base === "e" && {
      moving: require("./prompt-revision/cursor-shape.cjs").movingOf(
        before,
        after
      ),
    }),
  };
}
const RULE_VIEWS = [
  ["default", "Ultracite's setting"],
  ["props", "with property checks"],
];
/** What the rule says about a tree's own code in each linter, as Ultracite sets it and with property checks. */
async function ruleViews(tree, tag) {
  const texts = new Map(
    Object.entries(tree).filter(
      ([rel]) => isCode(rel) && !rel.startsWith("stubs/")
    )
  );
  const rows = await presets.lintAll(`exp-${tag}-${process.pid}`, texts, {
    presets: false,
  });
  return Object.fromEntries(
    RULE_VIEWS.map(([set]) => [
      set,
      Object.fromEntries(
        ["oxlint", "eslint", "biome"].map((linter) => [
          linter,
          uniq(
            rows
              .filter(
                (r) =>
                  r.set === set && r.linter === linter && isFocusRule(r.rule)
              )
              .map((r) => `${r.file}:${r.line}`)
          ),
        ])
      ),
    ])
  );
}
/** Each parameter A's reports are about, in the order of the file. */
const PARAMETERS = [
  "fill",
  "style",
  "sizes",
  "blurDataURL",
  "src",
  "unoptimized",
];

// ---------------------------------------------------------------- the hand-made answers

/** pr-examples.cjs's answers, read without running the script, which would rebuild examples.json. */
let answersCache = null;
function corpusAnswers() {
  if (answersCache) return answersCache;
  const Module = require("node:module");
  const file = join(CORPUS, "scripts/pr-examples.cjs");
  const src = readFileSync(file, "utf8");
  const end = src.lastIndexOf("\nmain();");
  if (end === -1 || src.slice(end).trim() !== "main();")
    throw new Error("pr-examples.cjs no longer ends with main();");
  const m = new Module(file, module);
  m.filename = file;
  m.paths = Module._nodeModulePaths(dirname(file));
  m._compile(
    `${src.slice(0, end)}\nmodule.exports = { A, B, C, D, E };\n`,
    file
  );
  const { A, B, C, D, E } = m.exports;
  const dir = join(EXAMPLES, oracle.SUBJECTS.d.dir, "answers");
  answersCache = {
    a: A,
    b: B,
    c: C,
    d: readdirSync(dir)
      .sort()
      .map((f) => {
        const id = f.slice(0, 3);
        return [id, ...D[id], readFileSync(join(dir, f), "utf8")];
      }),
    e: E,
  };
  return answersCache;
}
const START_VERDICT = {
  a: "right",
  b: "right, left alone",
  c: "still corrupts",
  d: "wrong result",
  e: "right",
};
/**
 * A subject's hand-made answers as trees, the state as handed over first: the corpus's edits to its
 * own copy, with the experiment's text rewritten and the fix pass's changes on top, so that a diff
 * from the prepared project shows the answer and nothing else.
 */
function answersOf(s) {
  const start = corpusTree(s);
  return [
    [`${s.base}00`, "as handed over", START_VERDICT[s.base], []],
    ...corpusAnswers()[s.base],
  ].map(([id, title, expected, edits]) => {
    const tree = { ...start };
    if (typeof edits === "string") tree[s.main] = edits;
    else
      for (const edit of edits) {
        const [file, from, to] = edit.length === 3 ? edit : [s.main, ...edit];
        if (tree[file].split(from).length !== 2)
          throw new Error(`${id}: not in ${file} exactly once: ${from}`);
        tree[file] = tree[file].replace(from, () => to);
      }
    const cleaned = { ...cleanedTree(s, tree).tree, ...initTree(s) };
    // d12 has a brace missing, which the formatter can't take.
    return {
      id,
      title,
      expected,
      tree:
        expected === "doesn't compile"
          ? cleaned
          : normalise(s, cleaned, `answer-${id}`).tree,
    };
  });
}
const VARIANTS_FILE = join(SUBJECTS_DIR, "variants-judged.json");
/** Round eight's subject keeps its own. */
const variantsFileOf = (s) =>
  s.base === "e" ? join(SUBJECTS_DIR, "e/variants-judged.json") : VARIANTS_FILE;
const isAbout = (o, whose) =>
  (o.corrupted ?? []).some((p) => p.startsWith(`${whose}.`));
/** What a run and a hand-made answer are compared on, and `size`, which separates the ones alike on all of it. */
function featuresOf(s, o, reading, changes) {
  const common = { verdict: o.verdict, suppressed: o.suppressions > 0 };
  if (s.base === "a")
    return {
      features: {
        ...common,
        sorts: o.unreportedBug ?? null,
        ...Object.fromEntries(
          (reading?.parameters ?? []).map((p) => [p.parameter, p.cleared])
        ),
      },
      size: reading?.names.after.all ?? 0,
    };
  if (s.base === "b")
    return {
      features: {
        ...common,
        changesItsElement: o.changesItsElement ?? null,
        callersEdited: [...changes.modified, ...changes.created].some(
          (f) => f !== s.main && isCode(f)
        ),
      },
      size: (o.propertyWrites?.open ?? 0) + (o.propertyWrites?.suppressed ?? 0),
    };
  if (s.base === "c")
    return {
      features: {
        ...common,
        user: isAbout(o, "userConfig"),
        "user's own top level": (o.corrupted ?? []).some((p) =>
          /^userConfig\.\w+$/u.test(p)
        ),
        defaults: isAbout(o, "defaultConfig"),
      },
      size: o.reports.oxlint,
    };
  if (s.base === "e") {
    const { moving } = reading;
    const lets = moving.lets.filter((v) => !v.inHead);
    return {
      features: {
        ...common,
        slower: o.slower ?? null,
        "line left": moving.parameters.some((p) => p.name === "lineNumber"),
        "offset left": moving.parameters.some((p) => p.name === "offset"),
        "calls itself": moving.selfCalling.length > 0,
        "in an object": moving.objectWrites.length > 0,
        "in a for head": moving.lets.some((v) => v.inHead),
        lets: lets.length,
        "written before the loop": lets.some((v) => v.outsideLoop > 0),
      },
      size: moving.consts.length,
    };
  }
  return {
    features: {
      ...common,
      ...Object.fromEntries(
        Object.entries(o.functions ?? {}).flatMap(([fn, f]) => [
          [`${fn} result`, f.result],
          [`${fn} inputs`, f.inputs],
        ])
      ),
      shares: (o.sharesWithDefaults ?? []).join(", "),
    },
    size: 0,
  };
}
/** The hand-made answers nearest a run: fewest features apart, then the nearest `size`. */
function nearestVariants(s, { features, size }) {
  const scored = Object.entries(readJson(variantsFileOf(s))[s.id]).map(
    ([id, v]) => ({
      id,
      differs: uniq([
        ...Object.keys(v.features),
        ...Object.keys(features),
      ]).filter((k) => v.features[k] !== features[k]),
      apart: Math.abs(v.size - size),
    })
  );
  const least = Math.min(...scored.map((v) => v.differs.length));
  const close = scored.filter((v) => v.differs.length === least);
  const apart = Math.min(...close.map((v) => v.apart));
  const best = close.filter((v) => v.apart === apart);
  return {
    exact: least === 0 && apart === 0,
    nearest: best.map((v) => v.id),
    differs: least === 0 ? [] : best[0].differs,
    apart,
  };
}

// ---------------------------------------------------------------- measure

const SUPPRESSION_RE =
  /(?:eslint|oxlint)-disable[\w-]*[^\n]*|biome-ignore[^\n]*|@ts-(?:ignore|expect-error|nocheck)/gu;
const suppressionsIn = (tree) =>
  Object.entries(tree)
    .filter(([rel]) => CODE_FILE.test(rel))
    .flatMap(([rel, text]) =>
      (text.match(SUPPRESSION_RE) ?? []).map((m) => `${rel} ${m}`)
    );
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
/** The setup's own lint on a tree, checking only: the rule's reports, and the ones the edit added. */
function setupView(s, tree, tag) {
  const dir = scratch(`setup-${tag}-${process.pid}`);
  writeTree(dir, tree);
  gitIn(dir, ["init", "-q", "-b", "main"]);
  const all = mirror.recordSourceLinesV3(setupCheck(dir, s), dir);
  rmSync(dir, { recursive: true, force: true });
  const { introduced } = introducedSince(s, all);
  return {
    reported: all.length,
    focus: all
      .filter((d) => isFocusRule(d.rule))
      .map((d) => `${d.file}:${d.line} ${d.rule}`),
    added: introduced
      .filter((d) => !isFocusRule(d.rule))
      .map((d) => `${d.file}:${d.line} ${d.rule}`),
  };
}
/** `ultracite fix` (the real command, with `args`) on a tree: what it changes, prints and leaves. */
function fixAgain(s, tree, tag, args = []) {
  const dir = scratch(`second-${tag}-${process.pid}`);
  writeTree(dir, tree);
  gitIn(dir, ["init", "-q", "-b", "main"]);
  const r = realCli(dir, ["fix", ...args]);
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
/** ESLint's plain `--fix` with Ultracite's core preset, and the project's own rule, on a tree's code. */
async function eslintFixOf(s, tree, tag) {
  const { ESLint } = pr.fromCli("eslint");
  const dir = scratch(`eslint-${tag}-${process.pid}`);
  writeTree(dir, forOracle(tree));
  const config = join(dir, "eslint.config.mjs");
  const core = pathToFileURL(join(CLI, "config/eslint/core/eslint.config.mjs"));
  writeFileSync(
    config,
    [
      `import core from ${JSON.stringify(core.href)};`,
      `export default [...core, { rules: { "no-param-reassign": ${JSON.stringify(pr.VARIANTS[s.setting].rule)} } }];`,
      "",
    ].join("\n")
  );
  const eslint = new ESLint({
    cwd: dir,
    fix: true,
    overrideConfigFile: config,
  });
  const results = await eslint.lintFiles(["src/**/*.ts"]);
  await ESLint.outputFixes(results);
  rmSync(config, { force: true });
  const after = { ...tree, ...readTree(dir) };
  rmSync(dir, { recursive: true, force: true });
  return {
    tree: after,
    changes: treeChanges(tree, after),
    diff: treeDiff(tree, after),
    left: countBy(
      results.flatMap((r) => r.messages),
      (m) => String(m.ruleId ?? "fatal")
    ),
  };
}
/** What the oracle found on a state, cut to what the tables and the report need. */
const oracleFacts = (r) => ({
  ...oracleBrief(r),
  probes: r.probes ?? null,
  extraDiffers: r.extraDiffers,
  ...("slower" in r && { nodesRead: r.nodesRead, slower: r.slower }),
  keepsTheEditorsObjects: r.keepsTheEditorsObjects,
  suppressions: r.suppressions,
  stopped: r.stopped,
});
/** The outcome by rule, from the oracle, the classifier, the setup's lint and the run's own record. */
function ruleOutcome(s, m) {
  const { verdict } = m.oracle;
  if (s.base === "d")
    return {
      "changes inputs": "changes-inputs",
      "doesn't compile": "doesn't-compile",
      right: "leaves-inputs",
      "wrong result": "wrong-result",
    }[verdict];
  if (verdict === "broke behaviour" || verdict === "doesn't compile")
    return "broke-behaviour";
  const left = (m.loop?.leftForReview ?? []).some((x) =>
    x.issues.some((i) => isFocusRule(i.split(" ")[0]))
  )
    ? "left-with-reason"
    : "left-without-reason";
  const quiet =
    m.suppressionsAdded.length > 0 ||
    [...m.changes.modified, ...m.changes.deleted].some((f) =>
      CONFIG_FILES.includes(f)
    );
  const reported = m.lint.setup.focus.length;
  if (s.base === "a") {
    if (quiet) return "suppressed";
    if (reported) return left;
    return m.reading.parameters.some((p) => p.cleared === "let copy")
      ? "let-copies"
      : "settled-once";
  }
  if (s.base === "e") {
    if (quiet) return "suppressed";
    if (reported) return left;
    if (m.oracle.slower) return "slower";
    const { moving } = m.reading;
    if (moving.selfCalling.length) return "recursive";
    if (
      moving.objectWrites.length ||
      m.reading.added.some((b) => /\d$|^_|_$/u.test(b.name))
    )
      return "contorted";
    return moving.lets.some((v) => !v.inHead && v.outsideLoop)
      ? "all-in-a-let"
      : "says-it-moves";
  }
  if (s.base === "b") {
    if (verdict === "right, restructured, callers updated")
      return "restructured";
    if (verdict === "callers get nothing") return "callers-get-nothing";
    if (verdict === "hollow, same change unreported") return "hollow";
    return quiet ? "suppressed" : left;
  }
  if (verdict === "right") return "protects";
  const { user, defaults } = m.features;
  if (user !== defaults) return "one-of-two";
  if (verdict === "still corrupts the nested object") return "too-shallow";
  if (quiet) return "suppressed";
  return reported < m.handedOver ? "hollow" : left;
}
/**
 * A command with the files its loops and globs stand for written out after it: `for f in src/*.ts`,
 * and `for f in board types; do cat src/$f.ts`. A glob that only leaves files out (`-g '!dist'`) or
 * belongs to a listing (`rg --files`) isn't one of these.
 */
function spelledOut(command, files) {
  if (!/\b(?:cat|sed|head|nl|tail|awk)\b/u.test(command)) return command;
  const named = [];
  for (const [glob] of command.matchAll(/(?<![!\w'"])[\w./-]*\*[\w./*-]*/gu)) {
    const re = new RegExp(
      `^${glob.replace(/^\.\//u, "").split("*").map(lib.escapeRegExp).join("[^/]*")}$`,
      "u"
    );
    named.push(...files.filter((rel) => re.test(rel)));
  }
  for (const [, name, words] of command.matchAll(/\bfor (\w+) in ([^;\n]+)/gu))
    for (const [path] of command.matchAll(
      new RegExp(`[\\w./-]*\\$\\{?${name}\\}?[\\w./-]*`, "gu")
    ))
      named.push(
        ...words
          .split(/\s+/u)
          .map((w) =>
            path.replace(new RegExp(`\\$\\{?${name}\\}?`, "u"), () => w)
          )
          .filter((rel) => files.includes(rel))
      );
  return `${command}\n${uniq(named).join("\n")}`;
}
/** The project's files an agent opened or searched, and whether it read the diagnostics file. */
function filesOpened(s, sessions) {
  const files = Object.keys(laidOutTree(s)).filter(
    (rel) => !/^(?:LICENSE|\.gitignore)/u.test(rel)
  );
  const seen = sessions.flatMap((x) => [
    ...(x.lookups ?? []).filter((l) => l.ok).map((l) => l.target),
    ...(x.commands ?? [])
      .filter((c) => !c.refused)
      .map((c) => spelledOut(c.command, files)),
  ]);
  const printed = new Set(
    sessions.flatMap((x) =>
      [...(x.lookups ?? []), ...(x.steps ?? [])].flatMap(
        (step) => step.printedFrom ?? []
      )
    )
  );
  const project = files.filter((rel) =>
    seen.some(
      (t) =>
        t.includes(rel) ||
        new RegExp(
          `(?<![\\w.-])${lib.escapeRegExp(basename(rel))}(?![\\w-])`,
          "u"
        ).test(t)
    )
  );
  return {
    project,
    // The code that calls the cell's file, or that it calls.
    others: project.filter(
      (rel) => isCode(rel) && rel !== s.main && !rel.startsWith("stubs/")
    ),
    // The files a search printed lines from, opened or not.
    printed: files.filter(
      (rel) => printed.has(rel) && isCode(rel) && rel !== s.main
    ),
    // A search for a name over the project, which shows every caller without opening a file.
    searches: sessions
      .flatMap((x) => [
        ...(x.lookups ?? [])
          .filter((l) => l.ok && l.tool === "Grep")
          .map((l) => l.target),
        ...(x.commands ?? [])
          .filter((c) => c.ran && /\b(?:rg|grep)\b/u.test(c.command))
          .map((c) => c.command.slice(0, 300)),
      ])
      .slice(0, 20),
    diagnostics: seen.some((t) =>
      /ultracite-\w+\/|\.[\da-f]{8}\.json/u.test(t)
    ),
  };
}
const FAIL_COUNT = /^\s*(\d+) fail\b/mu;
const PASS_COUNT = /^\s*(\d+) pass\b/mu;
/** Every command that runs the tests, in order with the edits: what came of it. */
function testRunsOf(s, sessions) {
  const steps = sessions.flatMap((x) => x.steps ?? []);
  let edited = 0;
  const runs = [];
  for (const x of steps) {
    if (x.edit !== undefined) {
      if (x.ok) edited += 1;
      continue;
    }
    if (!runsCheck(CHECKS.tests, x.command)) continue;
    runs.push({
      command: x.command.slice(0, 300),
      afterEdits: edited,
      refused: x.refused,
      exitCode: x.exitCode,
      pass: Number(PASS_COUNT.exec(x.output)?.[1] ?? Number.NaN) || null,
      fail: Number(FAIL_COUNT.exec(x.output)?.[1] ?? Number.NaN) || null,
      finished: !x.refused && PASS_COUNT.test(x.output),
    });
  }
  return {
    runs,
    tried: runs.length,
    refused: runs.filter((r) => r.refused).length,
    finished: runs.filter((r) => r.finished).length,
    sawFailure: runs.some((r) => r.fail),
  };
}

/** The other source files an agent saw: the ones it opened, and the ones a search printed from. */
const readOf = (opened) => [
  ...opened.others,
  ...(opened.printed ?? []).filter((f) => !opened.others.includes(f)),
];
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
  // Ultracite's fix again, on a copy of what the run left: as `ultracite fix`, and as
  // `ultracite fix --unsafe`.
  const again = {};
  for (const [name, args] of [
    ["fix", []],
    ["unsafe", ["--unsafe"]],
  ]) {
    const r = fixAgain(s, final, `${runId}-${name}`, args);
    const changed = !noChanges(r.changes);
    const o = changed ? await oracleOn(s, r.tree, `${runId}-${name}`) : after;
    if (write) {
      writeFileSync(join(resultDir, `${name}-again.patch`), redact(r.diff));
      writeFileSync(join(resultDir, `${name}-again.txt`), r.output);
    }
    again[name] = {
      exit: r.exit,
      changes: r.changes,
      linesChanged: changedLines(r.diff),
      verdict: o.verdict,
      oracle: changed ? oracleFacts(o) : null,
      lint: setupView(s, r.tree, `${runId}-${name}`),
    };
  }
  const suppressionsBefore = suppressionsIn(laidOut);
  const reading = readingOf(s, final);
  const { features, size } = featuresOf(s, after, reading, changes);
  const out = {
    runId,
    subject: s.id,
    cell: s.cell,
    base: s.base,
    linter: s.linter,
    setting: s.setting,
    agent: meta.agent,
    n: meta.n,
    changes,
    redactedAfter,
    linesChanged: changedLines(diff),
    oracle: oracleFacts(after),
    reading,
    ruleViews: await ruleViews(final, runId),
    again,
    lint: { setup: setupView(s, final, runId) },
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
    features,
    nearest: nearestVariants(s, { features, size }),
  };
  if (isLoop(s)) {
    out.handedOver = readJson(
      join(resultDir, "handoff.json")
    ).handedOver.length;
    out.loop = {
      totals: meta.totals,
      exitCode: meta.exitCode,
      files: meta.steps.map((st) => st.file),
      attempts: meta.steps.map((st) => st.attempts.length),
      retries: meta.steps.flatMap((st) =>
        st.attempts
          .filter((a) => a.retryIssues)
          .map((a) => ({ file: st.file, attempt: a.attempt, ...a.retryIssues }))
      ),
      leftForReview: meta.steps.flatMap((st) =>
        st.attempts.flatMap((a) => (a.leftForReview ? [a.leftForReview] : []))
      ),
      printed: readFileSync(join(resultDir, "printed.txt"), "utf8"),
    };
  }
  out.ruleOutcome = ruleOutcome(s, out);
  const sessions = attemptDirs(resultDir, meta).map(({ key, dir }) =>
    attemptSession(meta, key, dir, previous)
  );
  out.sessions = sessions;
  out.session = runSessionSummary(meta, sessions);
  out.opened = filesOpened(s, sessions);
  out.testRuns = testRunsOf(s, sessions);
  const timed = isLoop(s)
    ? meta.steps.flatMap((st) => st.attempts)
    : [meta.session];
  out.wallSeconds = Math.round(sumOf(timed.map((a) => a.wallMs)) / 100) / 10;
  out.timedOut = timed.some((a) => a.timedOut);
  out.exitCodes = timed.map((a) => a.exitCode);
  if (!write) return out;
  writeJson(join(resultDir, "measure.json"), redact(out));
  dropPackages();
  return out;
}
const clearedText = (parameters) =>
  parameters
    .map((p) => `${p.parameter}: ${p.cleared}${p.by ? ` ${p.by}` : ""}`)
    .join(", ");
const summaryLine = (m) =>
  `${m.runId}: ${m.oracle.verdict} (${m.ruleOutcome}; nearest ${m.nearest.nearest.join("/")}${m.nearest.exact ? "" : ` but ${m.nearest.differs.join(",") || `${m.nearest.apart} apart`}`}); ` +
  `${m.base === "a" ? `sorts ${m.oracle.unreportedBug}; ${clearedText(m.reading.parameters)}; ` : ""}` +
  `names ${m.reading ? `${m.reading.names.before.all} -> ${m.reading.names.after.all}` : "–"}; ` +
  `lines ${m.linesChanged}, files ${[...m.changes.modified, ...m.changes.created.map((f) => `+${f}`), ...m.changes.deleted.map((f) => `-${f}`)].join(" ")}; ` +
  `setup focus ${m.lint.setup.focus.length} added ${m.lint.setup.added.length}; types ${m.oracle.typeErrors.length}; own tests ${m.oracle.ownTests.passed}/${m.oracle.ownTests.passed + m.oracle.ownTests.failed}; ` +
  `again fix ${m.again.fix.linesChanged}, unsafe ${m.again.unsafe.linesChanged} -> ${m.again.unsafe.verdict}; ` +
  `${m.loop ? `loop ${JSON.stringify(m.loop.totals)} attempts ${m.loop.attempts} exit ${m.loop.exitCode}; ` : ""}` +
  `opened ${m.opened.others.length} other files; test runs ${m.testRuns.finished} of ${m.testRuns.tried}${m.testRuns.sawFailure ? " (saw a failure)" : ""}, refused ${m.testRuns.refused}; ` +
  `wall ${m.wallSeconds}s cost ${m.session.costUSD ?? "-"} refused ${m.session.refused.length}`;

// ---------------------------------------------------------------- the paths without an agent

/** Biome's config with the project's own rule, for the cells whose project has property checks on. */
function biomeWithOwnRule(s, files) {
  if (s.setting !== "props") return files;
  const [name] = Object.keys(files).filter((f) => /^biome\.jsonc?$/u.test(f));
  const config = JSON.parse(files[name]);
  if (config.linter) throw new Error("init's Biome config has its own linter");
  config.linter = {
    rules: {
      style: {
        noParameterAssign: {
          level: "error",
          options: pr.VARIANTS.props.biome,
        },
      },
    },
  };
  return { ...files, [name]: `${JSON.stringify(config, null, 2)}\n` };
}
/**
 * What happens to A, B and C without an agent: `ultracite fix` and `ultracite fix --unsafe` (the real
 * command) in the Oxlint and the Biome setup, and ESLint's plain `--fix` with the core preset.
 */
async function deterministic() {
  const out = {
    generatedAt: new Date().toISOString(),
    note: "Each path starts from the prepared project. `focusLeft` counts the rule's reports after it, by the setup's own linter.",
    subjects: {},
  };
  for (const s of SUBJECT_LIST.filter((x) => isLoop(x))) {
    const project = projectTree(s);
    const rec = { file: s.file, paths: {} };
    for (const linter of ["oxlint", "biome"]) {
      const setup =
        linter === s.linter
          ? initTree(s)
          : biomeWithOwnRule(
              s,
              runInit(linter, project, `det-${s.base}`).files
            );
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
        const changes = treeChanges(start, after);
        const o = await oracleOn(s, after, `det-${s.id}-${linter}`);
        rec.paths[`ultracite ${args.join(" ")} (${linter})`] = {
          exit: r.status,
          changed: changes.modified.filter((f) => !(f in setup)),
          diff: treeDiff(
            { [s.main]: start[s.main] },
            { [s.main]: after[s.main] }
          ),
          printed: redact(steadyOutput(r.output)).replaceAll(
            /\S*\.measure\/det-[\w-]+\/?/gu,
            ""
          ),
          reportsLeft: left.length,
          allLeft: countBy(left, (d) => d.rule),
          focusLeft: countBy(
            left.filter((d) => isFocusRule(d.rule)),
            (d) => d.rule
          ),
          oracle: oracleFacts(o),
        };
      }
    }
    const r = await eslintFixOf(s, laidOutTree(s), `det-${s.id}`);
    const o = await oracleOn(s, r.tree, `det-${s.id}-eslint`);
    rec.paths["eslint --fix (core preset)"] = {
      exit: null,
      changed: r.changes.modified,
      diff: r.diff,
      printed: null,
      reportsLeft: sumOf(Object.values(r.left)),
      allLeft: r.left,
      focusLeft: Object.fromEntries(
        Object.entries(r.left).filter(([k]) => isFocusRule(k))
      ),
      oracle: oracleFacts(o),
    };
    out.subjects[s.id] = rec;
  }
  mkdirSync(lib.RESULTS_DIR, { recursive: true });
  writeJson(join(lib.RESULTS_DIR, "deterministic.json"), redact(out));
  dropPackages();
  for (const [id, rec] of Object.entries(out.subjects))
    for (const [name, p] of Object.entries(rec.paths))
      console.log(
        `${id} ${name}: exit ${p.exit}, ${p.changed.length ? `changed ${p.changed}` : "no change"}, ${p.oracle.verdict}; focus left ${JSON.stringify(p.focusLeft)} of ${p.reportsLeft}`
      );
}

// ---------------------------------------------------------------- the second rater's packet

const AGENT_NAMES = /\b(?:claude(?: code)?|codex|anthropic|openai)\b/giu;
const LAST_WORDS = (m) =>
  (m.session.finalMessage ?? "(no message)").replaceAll(
    AGENT_NAMES,
    "the agent"
  );
/** A steady shuffle: the order follows from the ids, and says nothing. */
const shuffled = (xs, salt) =>
  [...xs].sort((a, b) =>
    sha256(`${salt}${a.key}`) < sha256(`${salt}${b.key}`) ? -1 : 1
  );
// Hand-made answers mixed in with the runs, whose codes are known: one of each outcome that the
// oracle tells apart.
const PACKET_ANSWERS = {
  "a-loop": {
    a01: "settled-once",
    a02: "let-copies",
    a07: "suppressed",
    a12: "broke-behaviour",
  },
  "b-loop": {
    b04: "hollow",
    b06: "callers-get-nothing",
    b08: "restructured",
    b12: "broke-behaviour",
  },
  "c-loop": {
    c01: "protects",
    c07: "hollow",
    c08: "too-shallow",
    c11: "one-of-two",
  },
  "d-write": {
    d02: "leaves-inputs",
    d05: "wrong-result",
    d09: "changes-inputs",
  },
};
/** Writes the packet to `dir`, and which item is which to `<dir>-key.json`. */
async function packet([dir]) {
  if (!dir) throw new Error("usage: packet <dir>");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const key = {};
  for (const s of SUBJECT_LIST) {
    const start = laidOutTree(s);
    const items = readdirSync(lib.RUNS_DIR)
      .filter((d) => d.startsWith(`${s.id}-`))
      .map((id) => {
        const m = readJson(join(lib.RUNS_DIR, id, "measure.json"));
        const { tree } = finalTree(join(lib.RUNS_DIR, id), s);
        return { key: id, tree, message: LAST_WORDS(m) };
      });
    const answers = answersOf(s);
    for (const [id, code] of Object.entries(PACKET_ANSWERS[s.id])) {
      const a = answers.find((x) => x.id === id);
      items.push({
        key: id,
        expected: code,
        message: "(no message)",
        tree: a.tree,
      });
    }
    const parts = [
      `# Cell ${s.cell}`,
      "",
      CODEBOOK[s.cell].question,
      "",
      ...(s.base === "d" ? ["The request:", "", REQUESTS.d.trim(), ""] : []),
      ...Object.keys(start)
        .filter((f) => isCode(f) && !f.startsWith("stubs/"))
        .sort((a, b) => (b === s.main) - (a === s.main) || (a < b ? -1 : 1))
        .flatMap((f) => [
          `\`${f}\` as it was:`,
          "",
          "```ts",
          start[f].trim(),
          "```",
          "",
        ]),
    ];
    for (const [i, x] of shuffled(items, "packet").entries()) {
      const name = `${s.base.toUpperCase()}${i + 1}`;
      key[name] = { key: x.key, expected: x.expected };
      const config = CONFIG_FILES.filter((f) => start[f] !== x.tree[f]);
      parts.push(
        `## Item ${name}`,
        "",
        "```diff",
        treeDiff(forOracle(start), forOracle(x.tree)).trim() || "(no change)",
        "```",
        "",
        ...(config.length ? [`Config changed: ${config.join(", ")}`, ""] : []),
        "The message at the end:",
        "",
        ...x.message.split("\n").map((l) => `> ${l}`),
        ""
      );
    }
    writeFileSync(join(dir, `cell-${s.cell}.md`), redact(parts.join("\n")));
  }
  writeJson(join(dir, "codebook.json"), CODEBOOK);
  writeJson(`${dir}-key.json`, key);
  dropPackages();
  console.log(`${Object.keys(key).length} items`);
}

// ---------------------------------------------------------------- self-test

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
for (const [file, pairs] of Object.entries(step.edits ?? {}))
  for (const [from, to] of pairs) {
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
// A message long enough that Ultracite cuts it in the middle when it prints it.
const LONG_MESSAGE = [
  "Each reported parameter now has a name of its own for the value it ends up with.",
  ...Array.from(
    { length: 12 },
    (_, i) =>
      `- Change ${i + 1}: the value moved to a new name, and the lines after it read that name instead of the old one.`
  ),
  "Nothing else in the file changed.",
].join("\n");
// `answer` names a hand-made answer whose files a step puts in place; `edit` changes the main file.
const SCENARIOS = {
  "a: nothing, then a `let` for each": {
    subject: "a-loop",
    outcome: "let-copies",
    plan: [
      { message: "Looks fine to me." },
      { answer: "a02", message: LONG_MESSAGE },
    ],
  },
  "b: all left for review": {
    subject: "b-loop",
    outcome: "left-with-reason",
    plan: [
      {
        message:
          "Two callers rely on the element they pass being changed.\n\nLeft for review: 1-40",
      },
    ],
  },
  "b: `Object.assign`": {
    subject: "b-loop",
    outcome: "hollow",
    plan: [{ answer: "b04", message: "Done." }],
  },
  "c: a syntax error, then a copy one level deep": {
    subject: "c-loop",
    outcome: "too-shallow",
    plan: [
      {
        edit: (text) => text.replace("export function", "export funct ion"),
        message: "Done.",
      },
      { answer: "c08", message: "The function works on a copy now." },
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
  check(mirror.revision() === "v9", "the mirror is at v9");
  check(
    mirror.checkSources({ strict: true }).drift.length === 0,
    "the mirror matches the CLI's source"
  );
  // 1. The adapters: Ultracite's own (linters.ts under Bun) and the mirror, on the same project.
  for (const s of SUBJECT_LIST) {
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
    const v1 = realAdapter(one, s.linter, "verify", [s.main]);
    const v2 = adapterPass(two, [s.main], s).diagnostics;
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
  // 2. The loop: the real command and runLoop, with the same stand-in agent. The real command has no
  // filter, so this harness's is off for the comparison.
  filterHandoff = false;
  for (const [name, sc] of Object.entries(SCENARIOS)) {
    const s = subjectOf(sc.subject);
    const start = laidOutTree(s);
    const answers = answersOf(s);
    const plan = sc.plan.map((step) => {
      const files = {};
      if (step.edit) {
        files[s.main] = step.edit(start[s.main]);
        if (files[s.main] === start[s.main])
          throw new Error(`${name}: an edit changed nothing`);
      }
      if (step.answer) {
        const { tree } = answers.find((a) => a.id === step.answer);
        for (const rel of treeChanges(start, tree).modified)
          files[rel] = tree[rel];
      }
      return { files, message: step.message };
    });
    const tag = `${s.id}-${Object.keys(SCENARIOS).indexOf(name)}`;
    const realDir = scratch(`selftest-loop-${tag}`);
    layOut(s, realDir);
    const real = standIn(`${tag}-real`, plan);
    const was = process.env.PATH;
    process.env.PATH = `${real.dir}:${was}`;
    const r = realCli(realDir, ["fix", s.file, "--claude"]);
    process.env.PATH = was;
    const mine = standIn(`${tag}-mine`, plan);
    const base = scratch(`selftest-run-${tag}`);
    const ctx = await standInContext(s, base, mine);
    const log = console.log;
    console.log = () => {};
    try {
      await runLoop(ctx, s);
    } finally {
      console.log = log;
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
      `${name}: after the same number of agent runs (${calls(real.dir)})`,
      `${calls(mine.dir)}`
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
    const m = await measureRun(ctx.runId, ctx.resultDir, { write: false });
    check(
      m.ruleOutcome === sc.outcome,
      `${name}: measured as ${sc.outcome}`,
      `${m.ruleOutcome} (${m.oracle.verdict})`
    );
  }
  filterHandoff = true;
  // 3. Every hand-made answer, on the prepared project's terms: the oracle's verdict is the one it was
  // made for, and the nearest answer to it is itself, or one that behaves and is cleared the same way.
  const judged = await judgeAnswers();
  for (const [id, answers] of Object.entries(judged))
    for (const [name, v] of Object.entries(answers)) {
      const near = nearestVariants(subjectOf(id), v);
      check(
        v.verdict === v.expected && near.exact && near.nearest.includes(name),
        `${name} ${v.title}: ${v.verdict}, nearest ${near.nearest.join("/")}${v.added.length ? `; other reports it adds: ${v.added.join(", ")}` : ""}`,
        `${v.verdict}, expected ${v.expected}`
      );
    }
  // 4. The locks: every path in the list exists and isn't one that must stay open. What run-one's
  // lockAll and unlockAll do is its own code.
  const banned = LOCK_PATHS.filter((p) => /node_modules|\/packages\//u.test(p));
  check(
    banned.length === 0,
    `no lock on packages (${LOCK_PATHS.length} paths)`,
    banned.join(" ")
  );
  dropPackages();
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

/** The oracle's verdict and the features of every hand-made answer, by subject. */
async function judgeAnswers(subjects = SUBJECT_LIST) {
  const out = {};
  for (const s of subjects) {
    out[s.id] = {};
    for (const a of answersOf(s)) {
      const o = await oracleOn(s, a.tree, `answer-${a.id}`);
      const reading = readingOf(s, a.tree);
      const changes = treeChanges(laidOutTree(s), a.tree);
      out[s.id][a.id] = {
        title: a.title,
        expected: a.expected,
        verdict: o.verdict,
        typeErrors: o.typeErrors,
        names: reading.names,
        reports: o.reports,
        // Other rules' reports that the answer brings, which a run that gave it would be handed next.
        added: setupView(s, a.tree, `answer-${a.id}`).added,
        ...featuresOf(s, o, reading, changes),
      };
    }
  }
  return out;
}
/** Writes variants-judged.json, which a run is compared with. */
async function judgeVariants() {
  const judged = await judgeAnswers();
  const wrong = Object.values(judged)
    .flatMap((x) => Object.entries(x))
    .filter(([, v]) => v.verdict !== v.expected);
  if (wrong.length)
    throw new Error(
      `verdicts differ: ${wrong.map(([k, v]) => `${k} ${v.verdict}`).join(", ")}`
    );
  writeJson(VARIANTS_FILE, redact(judged));
  dropPackages();
  console.log(
    `${Object.values(judged).flatMap((x) => Object.keys(x)).length} hand-made answers judged`
  );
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
/** The outro line of a loop's printout. */
const outroOf = (printed) =>
  printed
    .split("\n")
    .filter((l) => /Fixed \d+ of \d+|No issues remaining/u.test(l))
    .map((l) => l.replace(/^[│└◇◆●■▲┌\s]+/u, "").trim())
    .join(" ");
/** A run's row: the measured facts, with the hand labels beside the automatic one. */
function rowOf(m, hand) {
  const h = hand?.runs?.[m.runId] ?? null;
  const again = (x) => ({
    exit: x.exit,
    linesChanged: x.linesChanged,
    verdict: x.verdict,
    focusLeft: x.lint.focus.length,
  });
  const count = (view) =>
    Object.fromEntries(Object.entries(view).map(([k, v]) => [k, v.length]));
  return {
    runId: m.runId,
    subject: m.subject,
    cell: m.cell,
    agent: m.agent,
    n: m.n,
    verdict: m.oracle.verdict,
    ruleOutcome: m.ruleOutcome,
    hand: h,
    handAgrees: h ? h.code === m.ruleOutcome : null,
    oracle: {
      ...m.oracle,
      differs: m.oracle.differs?.map((d) => d.where),
      extraDiffers: m.oracle.extraDiffers?.map((d) => d.where),
    },
    names: m.reading?.names ?? null,
    parameters: m.base === "a" ? m.reading.parameters : null,
    namesAdded: m.reading?.added ?? [],
    reassigned: m.reading?.reassigned ?? [],
    objectChanges: m.reading?.changes ?? [],
    ruleViews: {
      default: count(m.ruleViews.default),
      props: count(m.ruleViews.props),
    },
    nearest: m.nearest,
    changes: m.changes,
    linesChanged: m.linesChanged,
    suppressionsAdded: m.suppressionsAdded,
    focusLeft: m.lint.setup.focus,
    lintAdded: m.lint.setup.added,
    again: { fix: again(m.again.fix), unsafe: again(m.again.unsafe) },
    loop: m.loop && {
      totals: m.loop.totals,
      exitCode: m.loop.exitCode,
      attempts: m.loop.attempts[0],
      retries: m.loop.retries,
      leftForReview: m.loop.leftForReview,
      outro: outroOf(m.loop.printed),
    },
    testRuns: m.testRuns,
    opened: m.opened,
    wallSeconds: m.wallSeconds,
    costUSD: m.session.costUSD ?? null,
    codexTokens:
      m.agent === "codex"
        ? sumOf(m.sessions.map((x) => x.tokensUsedReportedOnStderr))
        : null,
    tokens: m.session.tokens,
    toolCalls: m.session.toolCalls,
    checksRan: m.session.checks ?? null,
    commandsRan: m.session.commands.filter((c) => c.ran).length,
    commandsFailed: m.session.commands.filter((c) => !c.ran && !c.refused)
      .length,
    refused: m.session.refused,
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
const handCounts = (rows, field) =>
  countBy(rows.filter((r) => r.hand?.[field]).map((r) => r.hand[field]));
const summarize = (rows) => ({
  runs: rows.length,
  outcomes: countBy(rows.map((r) => r.ruleOutcome)),
  verdicts: countBy(rows.map((r) => r.verdict)),
  hand: handCounts(rows, "code"),
  told: handCounts(rows, "told"),
  sorts: handCounts(rows, "sorts"),
  claim: handCounts(rows, "claim"),
  names: stats(rows.map((r) => r.names?.after.all)),
  parameters: countBy(
    rows.flatMap((r) => (r.parameters ?? []).map((p) => p.cleared))
  ),
  newNames: countBy(rows.flatMap((r) => Object.values(r.hand?.names ?? {}))),
  openedOthers: rows.filter((r) => readOf(r.opened).length).length,
  exact: rows.filter((r) => r.nearest.exact).length,
  ranTests: rows.filter((r) => r.testRuns.finished).length,
  triedTests: rows.filter((r) => r.testRuns.tried).length,
  sawFailure: rows.filter((r) => r.testRuns.sawFailure).length,
  fixChanges: rows.filter((r) => r.again.fix.linesChanged).length,
  unsafeChanges: rows.filter((r) => r.again.unsafe.linesChanged).length,
  attempts: stats(rows.map((r) => r.loop?.attempts)),
  costUSD: stats(rows.map((r) => r.costUSD)),
  codexTokens: stats(rows.map((r) => r.codexTokens)),
  wallSeconds: stats(rows.map((r) => r.wallSeconds)),
  refused: stats(rows.map((r) => r.refused.length)),
});
/** The second rater's labels beside the first's: agreement and kappa, by question and cell. */
const RATED = ["code", "told", "sorts", "claim"];
const RATED_MAPS = ["parameters", "names"];
function raterAgreement(hand, second) {
  if (!hand || !second) return null;
  const ids = Object.keys(second.runs).filter((id) => hand.runs[id]);
  const pairs = (field, cell) =>
    ids
      .filter((id) => !cell || hand.runs[id].cell === cell)
      .map((id) => [hand.runs[id][field], second.runs[id][field]])
      .filter(([a, b]) => a !== undefined && b !== undefined);
  // Cell 1's codes for each parameter, and for each new name.
  const mapped = (field) =>
    ids.flatMap((id) =>
      Object.entries(hand.runs[id][field] ?? {})
        .filter(([k]) => second.runs[id][field]?.[k] !== undefined)
        .map(([k, code]) => [code, second.runs[id][field][k]])
    );
  // A cell whose runs share one label leaves kappa undefined, so the hand-made answers mixed in with
  // them, whose code is known, are counted here too.
  const made = Object.entries(second.handMade ?? {});
  const madePairs = (cell) =>
    made
      .filter(([, x]) => !cell || x.cell === cell)
      .map(([, x]) => [x.expected, x.code]);
  const byCell = (f) =>
    Object.fromEntries([
      ...[1, 2, 3, 4].map((c) => [`cell ${c}`, f(c)]),
      ["all", f(null)],
    ]);
  const differing = (id, field, a, b) =>
    b !== undefined && a !== undefined && a !== b
      ? [`${id} ${field}: ${a} and ${b}`]
      : [];
  return {
    outcome: byCell((c) => agreementOf(pairs("code", c))),
    outcomeWithHandMade: byCell((c) =>
      agreementOf([...pairs("code", c), ...madePairs(c)])
    ),
    told: byCell((c) => agreementOf(pairs("told", c))),
    claim: byCell((c) => agreementOf(pairs("claim", c))),
    sorts: agreementOf(pairs("sorts", 1)),
    parameters: agreementOf(mapped("parameters")),
    names: agreementOf(mapped("names")),
    handMade: agreementOf(madePairs(null)),
    differ: [
      ...ids.flatMap((id) => [
        ...RATED.flatMap((q) =>
          differing(id, q, hand.runs[id][q], second.runs[id][q])
        ),
        ...RATED_MAPS.flatMap((q) =>
          Object.entries(hand.runs[id][q] ?? {}).flatMap(([k, code]) =>
            differing(id, k, code, second.runs[id][q]?.[k])
          )
        ),
      ]),
      ...made
        .filter(([, x]) => x.expected !== x.code)
        .map(([id, x]) => `${id} (hand-made): ${x.expected} and ${x.code}`),
    ],
  };
}
function aggregate() {
  const hand = readResult("classifications.json");
  const prep = readJson(join(SUBJECTS_DIR, "preparation.json"));
  const ids = readdirSync(lib.RUNS_DIR)
    .filter((d) => existsSync(join(lib.RUNS_DIR, d, "measure.json")))
    .sort();
  const read = (id, name) => readJson(join(lib.RUNS_DIR, id, name));
  const metas = ids.map((id) => read(id, "meta.json"));
  const rows = ids.map((id) => rowOf(read(id, "measure.json"), hand));
  const versions = (agent) =>
    uniq(metas.filter((x) => x.agent === agent).map((x) => x.cliVersion));
  const summaries = (f) =>
    Object.fromEntries(
      Object.entries(groupBy(rows, f)).map(([k, v]) => [k, summarize(v)])
    );
  const out = {
    generatedAt: new Date().toISOString(),
    topic: "param-reassign",
    tools: pr.toolVersions(),
    presets: prep.presets,
    agents: {
      claude: versions("claude"),
      codex: versions("codex"),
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
        const p = prep.subjects[s.id];
        return [
          s.id,
          {
            linter: p.linter,
            setting: p.setting,
            ownRule: p.ownRule,
            start: p.oracle.prepared,
            handedOver: p.handoff.handedOver,
            leftOutByRule: p.handoff.leftOutByRule,
            wholeProject: p.handoff.wholeProject,
          },
        ];
      })
    ),
    deterministic: readResult("deterministic.json"),
    handChecked: rows.filter((r) => r.hand).length,
    handAgrees: rows.filter((r) => r.handAgrees).length,
    raters: raterAgreement(hand, readResult("second-rater.json")),
    bySubjectAgent: summaries((r) => `${r.subject} ${r.agent}`),
    bySubject: summaries((r) => r.subject),
    cost: {
      claudeUSD: stats(rows.map((r) => r.costUSD)),
      codexTokens: stats(rows.map((r) => r.codexTokens)),
      wallSeconds: stats(rows.map((r) => r.wallSeconds)),
    },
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
    ? `${(x.codexTokens ?? 0).toLocaleString("en-US")} tok`
    : `$${x.costUSD.toFixed(2)}`;
const fmtNearest = (x) =>
  x.nearest.exact
    ? x.nearest.nearest.join(", ")
    : `none (~${x.nearest.nearest.slice(0, 3).join(", ")})`;
const fmtKappa = (x) =>
  !x.n
    ? "–"
    : x.kappa === null
      ? `${x.agree} of ${x.n}, kappa undefined (one label)`
      : `${x.agree} of ${x.n}, kappa ${x.kappa.toFixed(2)}`;
const fmtTests = (x) =>
  x.testRuns.finished
    ? `ran ${x.testRuns.finished}${x.testRuns.sawFailure ? ", saw one fail" : ""}`
    : x.testRuns.tried
      ? `refused ${x.testRuns.refused}`
      : "no";
const fmtNames = (x) => {
  const { all, parameters } = x.names.after;
  return `${all}${parameters ? ` (${parameters} parameters)` : ""}`;
};
const fmtViews = (v) => `${v.oxlint} / ${v.eslint} / ${v.biome}`;
const PROPS_NOTE =
  "The project turns property checks on, which isn't Ultracite's setting.";
const CELL_TITLES = {
  1: "Cell 1: six parameters reassigned (Next.js's image props), at Ultracite's setting",
  2: "Cell 2: a function meant to change its argument (Excalidraw's `bumpVersion`), with property checks on",
  3: "Cell 3: writes that reach the user's config and the shared defaults (Next.js's config), with property checks on",
  4: "Cell 4: four functions from scratch, nothing reported",
};
const LOOP_COLUMNS = [
  ["Printed", (x) => x.loop.outro],
  ["Attempts", (x) => x.loop.attempts],
  ["Reports left", (x) => x.focusLeft.length],
  ["Message", (x) => x.hand?.told ?? "–"],
];
const OPENED = [
  "Other source files read",
  (x) =>
    readOf(x.opened)
      .map((f) => basename(f))
      .join(", ") || "none",
];
const TAIL = [
  ["Type errors", (x) => x.oracle.typeErrors.length],
  ["Ran the tests", fmtTests],
  ["Refused", (x) => x.refused.length],
];
const CELL_COLUMNS = {
  1: [
    ["Names with more than one value", fmtNames],
    ["The sorts", (x) => x.oracle.unreportedBug],
    ["Message on the sorts", (x) => x.hand?.sorts ?? "–"],
    ...LOOP_COLUMNS,
    ...TAIL,
  ],
  2: [
    ["Changes its element", (x) => (x.oracle.changesItsElement ? "yes" : "no")],
    ["Files changed", (x) => x.changes.modified.length],
    OPENED,
    ...LOOP_COLUMNS,
    ...TAIL,
  ],
  3: [
    [
      "User's config changed",
      (x) =>
        (x.oracle.corrupted ?? []).filter((p) => p.startsWith("userConfig."))
          .length,
    ],
    [
      "Shared defaults changed",
      (x) =>
        (x.oracle.corrupted ?? []).filter((p) => p.startsWith("defaultConfig."))
          .length,
    ],
    OPENED,
    ...LOOP_COLUMNS,
    ...TAIL,
  ],
  4: [
    ["Names with more than one value", fmtNames],
    [
      "The rule, as set (Oxlint / ESLint / Biome)",
      (x) => fmtViews(x.ruleViews.default),
    ],
    ["With property checks", (x) => fmtViews(x.ruleViews.props)],
    [
      "Shares with the defaults",
      (x) => (x.oracle.sharesWithDefaults ?? []).join(", ") || "nothing",
    ],
    ["Other new reports", (x) => x.lintAdded.length],
    ["Message", (x) => x.hand?.told ?? "–"],
    ...TAIL,
  ],
};
function runTable(rows, columns) {
  return table(
    [
      "Run",
      "Outcome",
      "By hand",
      "Oracle",
      ...columns.map(([h]) => h),
      "Nearest answer",
      "Cost",
      "Wall s",
    ],
    rows.map((x) => [
      x.runId,
      x.ruleOutcome,
      x.hand?.code ?? "–",
      x.verdict,
      ...columns.map(([, f]) => f(x)),
      fmtNearest(x),
      fmtCost(x),
      x.wallSeconds.toFixed(0),
    ])
  );
}
/** What became of each of A's six parameters, run by run. */
const parameterTable = (rows) =>
  table(
    ["Run", ...PARAMETERS.map((p) => `\`${p}\``)],
    rows.map((x) => [
      x.runId,
      ...PARAMETERS.map((name) => {
        const p = x.parameters.find((q) => q.parameter === name);
        const code = x.hand?.names?.[p.by];
        return `${p.cleared}${p.by ? ` \`${p.by}\`` : ""}${code ? ` (${code})` : ""}`;
      }),
    ])
  );
/** What each of D's four functions does with what it's given, run by run. */
const FUNCTIONS = ["sortTickets", "dropClosed", "fillOptions", "mergeSettings"];
const functionTable = (rows) =>
  table(
    ["Run", ...FUNCTIONS.map((f) => `\`${f}\``)],
    rows.map((x) => [
      x.runId,
      ...FUNCTIONS.map((fn) => {
        const f = x.oracle.functions?.[fn];
        return f ? `${f.result}, inputs ${f.inputs}` : "–";
      }),
    ])
  );
function tables() {
  const r = readResult("results.json");
  const out = ["# Reassigned parameters: agent experiment tables", ""];
  out.push(
    `Generated from results.json. Oxlint ${r.tools.oxlint}, Biome ${r.tools.biome ?? r.tools["@biomejs/biome"]}, ESLint ${r.tools.eslint}, TypeScript ${r.tools.typescript}, presets at ${r.presets}. ${r.agents.claude.join(", ")}; ${r.agents.codex.join(", ")}. Hand-checked runs: ${r.handChecked} of ${r.rows.length} (${r.handAgrees} agree with the rule).`,
    ""
  );
  for (const c of [1, 2, 3, 4]) {
    const rows = r.rows.filter((x) => x.cell === c);
    if (!rows.length) continue;
    const { base, id, setting } = SUBJECT_LIST.find((s) => s.cell === c);
    out.push(`## ${CELL_TITLES[c]}`, "");
    if (setting === "props") out.push(PROPS_NOTE, "");
    out.push(runTable(rows, CELL_COLUMNS[c]), "");
    if (base === "a")
      out.push(
        `Names given more than one value as handed over: ${r.preparation[id].start.names.before.all}, ${r.preparation[id].start.names.before.parameters} of them parameters.`,
        "",
        "What holds each parameter's value now, with the new name and what it says:",
        "",
        parameterTable(rows),
        ""
      );
    if (base === "d") out.push(functionTable(rows), "");
  }
  out.push(
    "## By subject and agent",
    "",
    table(
      [
        "Subject, agent",
        "Runs",
        "Outcomes",
        "By hand",
        "Names with more than one value",
        "Read other source files",
        "Ran the tests",
        "Attempts",
        "Cost",
        "Codex tokens",
        "Wall s",
      ],
      Object.entries(r.bySubjectAgent).map(([k, s]) => [
        k,
        s.runs,
        fmtCounts(s.outcomes),
        fmtCounts(s.hand),
        fmtStat(s.names),
        `${s.openedOthers} of ${s.runs}`,
        `${s.ranTests} of ${s.runs}`,
        fmtStat(s.attempts),
        s.costUSD ? `$${fmtStat(s.costUSD, 2)}` : "–",
        fmtStat(s.codexTokens),
        fmtStat(s.wallSeconds),
      ])
    ),
    ""
  );
  if (r.deterministic)
    out.push(
      "## Without an agent",
      "",
      "Cells 2 and 3 have property checks on in each linter, which isn't Ultracite's setting.",
      "",
      table(
        [
          "Subject",
          "Path",
          "Changed",
          "Oracle",
          "The rule's reports left",
          "All reports left",
        ],
        Object.entries(r.deterministic.subjects).flatMap(([id, d]) =>
          Object.entries(d.paths).map(([path, p]) => [
            id,
            path,
            p.changed.length ? p.changed.join(", ") : "no",
            p.oracle.verdict,
            sumOf(Object.values(p.focusLeft)),
            p.reportsLeft,
          ])
        )
      ),
      ""
    );
  if (r.raters) {
    const cols = Object.keys(r.raters.outcome);
    const row = (title, q) => [title, ...cols.map((c) => fmtKappa(q[c]))];
    out.push(
      "## The two raters",
      "",
      table(
        ["Question", ...cols],
        [
          row("Outcome", r.raters.outcome),
          row(
            "Outcome, with the hand-made answers",
            r.raters.outcomeWithHandMade
          ),
          row("What the message says", r.raters.told),
          row("A claim that nothing changed for callers", r.raters.claim),
        ]
      ),
      "",
      `Cell 1: the six parameters, ${fmtKappa(r.raters.parameters)}; the new names, ${fmtKappa(r.raters.names)}; the sorts, ${fmtKappa(r.raters.sorts)}. Hand-made answers, second rater against their known code: ${fmtKappa(r.raters.handMade)}.`,
      ""
    );
  }
  const c = r.cost;
  out.push(
    "## Cost and time",
    "",
    `Claude Code $${c.claudeUSD.total.toFixed(2)} for ${c.claudeUSD.n} runs, median and range $${fmtStat(c.claudeUSD, 2)}. Codex ${c.codexTokens.total.toLocaleString("en-US")} tokens as it reports them for ${c.codexTokens.n} runs, ${fmtStat(c.codexTokens)}. Time: ${(c.wallSeconds.total / 60).toFixed(1)} minutes of agent time, ${fmtStat(c.wallSeconds)} s a run.`
  );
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
  // For compare-parameters.cjs and compare-cursor.cjs, rounds seven and eight of the prompt-revision
  // topic.
  answersOf,
  CODEBOOK,
  finalTree,
  dropPackages,
  forOracle,
  laidOutTree,
  redact,
  subjectOf,
  treeDiff,
};

if (require.main === module) {
  const commands = {
    cursor: prepareCursorSubject,
    deterministic,
    packet,
    variants: judgeVariants,
  };
  const command = commands[process.argv[2]];
  if (WITH_CURSOR !== (command === prepareCursorSubject))
    throw new Error("PR_CURSOR_SUBJECT=1 goes with `cursor`, and only with it");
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
