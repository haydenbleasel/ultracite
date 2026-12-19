// The type definitions post: Ultracite turns on two rules about how an object type is written.
//
//   ctd  `typescript/consistent-type-definitions` (Oxlint core and typescript-eslint, "interface")
//        and Biome's `useConsistentTypeDefinitions`. Oxlint's fix turns an object type alias into an
//        interface, and plain `oxlint --fix` applies it with no type check.
//   mss  `typescript/method-signature-style` (Oxlint core and typescript-eslint, "property") and
//        Biome's `useConsistentMethodSignatures`. Oxlint has no fix, so every report reaches the agent.
//
// Three cells, each by subject and agent (Claude Code and Codex, four runs each):
//
//   Cell 1, the loop in the default setup (subjects `a-loop` and `b-loop`): `ultracite fix --claude`
//   (or `--codex`) on the project, every reported file through Ultracite's own loop (runAgentFix,
//   fixQueue, refreshAndFixFileGroup, fixFileGroup and attemptFileFix: up to three attempts, the retry
//   prompts, Left-for-review, Ultracite's timeout, its CLI flags and permission settings, the real
//   prompt), as packages/cli/src/agent-fix/index.ts runs them, with the mirror of the code it can't
//   import (scripts/ultracite-adapters.cjs at its v6 revision, which this module selects). The handoff
//   is the method-signature-style reports. Does the agent convert correctly and keep `run<T>`'s type
//   parameter (A)? Does it notice the class in another file that the conversion breaks (B), and what
//   does Ultracite print when the type check fails?
//
//   Cell 2, the loop in the type-aware setup (subject `c-typed`): the project set up with `ultracite
//   init --linter oxlint --type-aware`, then `ultracite fix --claude --type-check`. Oxlint's fix
//   turns C's two row aliases into interfaces, and its type check reports the three TS2345 errors that
//   follow, which the loop hands over. Does the repair keep the types strict, weaken them, suppress
//   them or turn the interface back into an alias, and does the loop converge?
//
//   Cell 3, the request (subject `c-ask`): one agent session per run in C after `ultracite fix` in the
//   default setup, with the same CLI flags and permission settings, prompted with the `tsc --noEmit -p .`
//   output (exactly as printed, recorded at preparation) and one neutral request to fix the errors.
//
// Subjects come from research/corpus/examples/type-vs-interface/ (tvi-examples.cjs): only each
// subject's `project/` is copied.
//   a  Next.js's builtin-request-context.ts: two object aliases, and the methods `get()` and
//      `run<T>()`.
//   b  VS Code's ITokenizationTextModelPart (15 method signatures) and the class that implements it,
//      in another file; as a property, setPartialSemanticTokens no longer accepts the class's narrower
//      parameter (TS2416).
//   c  Supabase's chart helpers: two row aliases, then three getPeakChartValue calls whose
//      `T extends Record<string, unknown>` an interface doesn't meet (TS2345).
//
// Each run dir is a git repository: the prepared project as the first commit, then what `ultracite
// init` writes (as the CLI's own init writes it, generated at preparation) as the second, so the agent
// starts from a clean `git status`. C's request cell starts one step later, with what `ultracite fix`
// changed left in the working tree, uncommitted, as a user who ran it and then the type check would
// have it. The run dir's own git config sets an identity and turns commit signing off.
//
// The handoff and every re-lint keep the two rules' reports, Oxlint's parse errors, and any other
// diagnostic that is new since the prepared project (by file, rule and message), as every earlier
// topic's filter does; that models a project that lints clean apart from these rules. What Ultracite
// would hand over without the filter is recorded too.
//
// See scripts/topics.cjs for the hooks this module implements, and `run` (run-one.mjs) for the
// opt-in hook that lets a topic run its own loop.
"use strict";

// The CLI's agent-fix code at 87537c80 (see scripts/ultracite-adapters.cjs). The commits since, up to
// 8507103e, change src/agents.ts, src/data/rules.ts and src/skill.ts, none of the hashed slices, and
// v6's hash check passes against them (checked at preparation, in the self-test and in every loop run).
process.env.ULTRACITE_MIRROR = "v6";

const { execFileSync, spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const {
  chmodSync,
  copyFileSync,
  cpSync,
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
const Module = require("node:module");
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
const { claudeStats, codexStats } = require("../session-stats.cjs");
const mirror = require("../ultracite-adapters.cjs");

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
const redact = (v) => redactAccount(redactTmp(lib.redact(v)));
const CLI = join(REPO, "packages/cli");
const CORPUS = resolve(HERE, "../corpus");
const EXAMPLES = join(CORPUS, "examples/type-vs-interface");
const SUBJECTS_DIR = join(HERE, "subjects/type-vs-interface");
const INIT_DIR = join(SUBJECTS_DIR, "init");
const LINT_CONFIGS = join(HERE, "lint-configs", "type-vs-interface");
const RULES = {
  ctd: "typescript/consistent-type-definitions",
  mss: "typescript/method-signature-style",
};
const TOPIC_RULES = new Set(Object.values(RULES));
const PARSE_RULE = "oxlint";
// Oxlint's type check (`--type-check`) reports each TypeScript error as `typescript(TS<code>)`.
const TS_RULE_RE = /^typescript\/TS\d+$/u;

// The type-aware rules run on oxlint-tsgolint, which init adds to devDependencies. The run dirs have
// no node_modules, so Oxlint is pointed at this workspace's copy (packages/cli's devDependency, the
// version init writes) with OXLINT_TSGOLINT_PATH, set only around the harness's own Oxlint runs and
// never in an agent's environment. Without it Oxlint 1.96.0 stops with "Failed to find type-aware
// linter executable"; a project with the package installed finds it in node_modules/.bin.
const TSGOLINT = join(CLI, "node_modules/.bin/tsgolint");
const TSGOLINT_VERSION = JSON.parse(
  readFileSync(join(CLI, "node_modules/oxlint-tsgolint/package.json"), "utf8")
).version;
function withTsgolint(fn) {
  const had = Object.hasOwn(process.env, "OXLINT_TSGOLINT_PATH");
  const was = process.env.OXLINT_TSGOLINT_PATH;
  process.env.OXLINT_TSGOLINT_PATH = TSGOLINT;
  try {
    return fn();
  } finally {
    if (had) process.env.OXLINT_TSGOLINT_PATH = was;
    else delete process.env.OXLINT_TSGOLINT_PATH;
  }
}

// Oxlint and Oxfmt load any oxlint.config.ts or oxfmt.config.ts in this repo as a nested config, and
// init's import `ultracite`, which doesn't resolve here. So those are stored with a `.txt` suffix and
// copied out under their real names, and so are Biome's configs.
const NESTED_CONFIGS = new Set([
  "oxlint.config.ts",
  "oxfmt.config.ts",
  "biome.json",
  "biome.jsonc",
  ".oxlintrc.json",
]);
const storedName = (rel) =>
  NESTED_CONFIGS.has(posix.basename(rel)) ? `${rel}.txt` : rel;
const realName = (stored) =>
  NESTED_CONFIGS.has(posix.basename(stored).replace(/\.txt$/u, ""))
    ? stored.replace(/\.txt$/u, "")
    : stored;

// The corpus's oracle, library and examples, used as they are, so the corpus outputs are unchanged.
// The library keeps its copies and configs under TVI_TMP, pointed here at this topic's measurement
// scratch (locked while an agent runs) instead of the corpus's own temp folder, and sets
// CORPUS_REPO_LISTS for the corpus scripts; both are removed from the environment again, so the agents'
// environment (run-one copies it after loading this module) doesn't carry them.
const CORPUS_ENV = ["TVI_TMP", "CORPUS_REPO_LISTS"];
const hadEnv = Object.fromEntries(
  CORPUS_ENV.map((k) => [k, Object.hasOwn(process.env, k)])
);
if (!hadEnv.TVI_TMP) {
  const corpusTmp = join(lib.RUN_ROOT, ".measure", "corpus-tmp");
  mkdirSync(corpusTmp, { recursive: true });
  process.env.TVI_TMP = realpathSync(corpusTmp);
}
const L = require(join(CORPUS, "scripts/tvi-lib.cjs"));
const oracle = require(join(CORPUS, "scripts/tvi-oracle.cjs"));
/**
 * tvi-examples.cjs's VARIANTS and applyVariant, read without running the script (its source compiled
 * without the trailing `main();`, which would rebuild examples.json).
 */
function loadExamples() {
  const file = join(CORPUS, "scripts/tvi-examples.cjs");
  const src = readFileSync(file, "utf8");
  const end = src.lastIndexOf("\nmain();");
  if (end === -1 || src.slice(end).trim() !== "main();")
    throw new Error("tvi-examples.cjs no longer ends with main();");
  const m = new Module(file, module);
  m.filename = file;
  m.paths = Module._nodeModulePaths(dirname(file));
  m._compile(
    `${src.slice(0, end)}\nmodule.exports = { VARIANTS, applyVariant, projectOf };\n`,
    file
  );
  return m.exports;
}
const EX = loadExamples();
for (const k of CORPUS_ENV) if (!hadEnv[k]) delete process.env[k];
const { ts } = L;

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const readIf = (p) => (existsSync(p) ? readFileSync(p, "utf8") : null);
const writeJson = (p, v) => {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, `${JSON.stringify(v, null, 2)}\n`);
};
const uniq = (xs) => [...new Set(xs)];
const countBy = (xs, f = (x) => x) => {
  const out = {};
  for (const x of xs) {
    const k = f(x);
    out[k] = (out[k] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(out).sort());
};

// ---------------------------------------------------------------- subjects

// The three projects, and what this topic adds: the frameworks init is run with, the file the rules
// report, and the files the right fix touches.
//   A stands for Next.js's packages/next, whose package.json depends on react, @playwright/test and
//     storybook (peer and dev dependencies at the corpus pin): init's detection (FRAMEWORK_DEPENDENCIES)
//     preselects react, playwright and storybook in the interactive prompt, and not next, which only
//     the monorepo's root package.json depends on. Non-interactive init takes --frameworks, so it is
//     given those three. Playwright and Storybook add no Oxlint rules.
//   B and C get no framework (the brief's choice; C's Supabase Studio would preselect react, next,
//     tanstack and vitest, recorded).
const BASES = {
  a: {
    dir: "a-next-request-context",
    frameworks: ["react", "playwright", "storybook"],
    detectedFrameworks: {
      "packages/next/package.json": ["playwright", "react", "storybook"],
    },
    file: "src/server/after/builtin-request-context.ts",
  },
  b: {
    dir: "b-vscode-partial-semantic-tokens",
    frameworks: [],
    detectedFrameworks: { "package.json (repository root)": ["playwright"] },
    file: "vs/editor/common/tokenizationTextModelPart.ts",
    impl: "vs/editor/common/model/tokens/tokenizationTextModelPart.ts",
  },
  c: {
    dir: "c-supabase-peak-chart-value",
    frameworks: [],
    detectedFrameworks: {
      "apps/studio/package.json": ["next", "react", "tanstack", "vitest"],
    },
    file: "components/interfaces/DiskManagement/ComputeAndDiskUsageCharts.utils.ts",
    test: "components/interfaces/DiskManagement/ComputeAndDiskUsageCharts.utils.test.ts",
    // C's prepared project keeps its two aliases: the loop cells start before Oxlint's fix converts
    // them, so that the fix in the run is what breaks the type check.
    keepAliases: true,
  },
};
// The two setups: what init is run with, and what `ultracite fix` passes through.
const SETUPS = {
  default: { initFlags: [], passthrough: [] },
  typed: { initFlags: ["--type-aware"], passthrough: ["--type-check"] },
};
const SUBJECT_LIST = [
  { id: "a-loop", cell: 1, base: "a", setup: "default", fileArgs: [] },
  { id: "b-loop", cell: 1, base: "b", setup: "default", fileArgs: [] },
  { id: "c-typed", cell: 2, base: "c", setup: "typed", fileArgs: [] },
  { id: "c-ask", cell: 3, base: "c", setup: "default", ask: true },
];
const subjectOf = (id) => SUBJECT_LIST.find((x) => x.id === id);
const passthroughOf = (s) => SETUPS[s.setup].passthrough;
let examplesCache = null;
const examplesJson = () => {
  examplesCache ??= readJson(join(EXAMPLES, "examples.json"));
  return examplesCache;
};

// ---------------------------------------------------------------- locks

// Files that describe the subjects, their history or the expected responses, locked (chmod 000)
// while an agent runs, on top of this harness's own folders. Machine-specific paths outside the repo
// (the main checkout's and the other worktrees' corpus clones and outputs, the main checkout's
// plans, the orchestrating session's scratchpad, other sessions' task outputs) come from
// AGENT_EXPERIMENT_EXTRA_LOCKS.
const postDrafts = (dir) =>
  existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => /type-vs-interface|interface|type-def/i.test(f))
        .map((f) => join(dir, f))
    : [];
const tmpResearchDirs = () =>
  readdirSync(tmpdir())
    .filter((f) => /^ultracite-research-/.test(f))
    .map((f) => join(tmpdir(), f));
const otherRunRoots = () => {
  const root = dirname(lib.RUN_ROOT);
  return existsSync(root)
    ? readdirSync(root)
        .filter((d) => d !== basename(lib.RUN_ROOT))
        .map((d) => join(root, d))
    : [];
};
const entriesOf = (dir, re = /./u) =>
  existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => re.test(f))
        .map((f) => join(dir, f))
    : [];
const LOCK_PATHS = [
  // Every entry of the corpus's examples folder (examples.json and the three subject folders with
  // their READMEs), not the folder itself, so a shell that starts there can still run.
  ...entriesOf(EXAMPLES),
  join(CORPUS, "results/type-vs-interface"),
  join(CORPUS, "calibration/type-vs-interface"),
  ...entriesOf(join(CORPUS, "examples/licenses"), /next|vscode|supabase/iu),
  // Every corpus output and clone: out/ holds the inventories and censuses (out/type-vs-interface and
  // the shared rule census), repos/ the clones and repos/history/ the full histories.
  join(CORPUS, "out"),
  join(CORPUS, "repos"),
  join(CORPUS, "biome-input"),
  ...entriesOf(join(CORPUS, "scripts"), /^tvi-/u),
  ...entriesOf(join(CORPUS, "scripts/aidev"), /^tvi_/u),
  // The topic's bibliography, and the index whose line summarises it.
  join(REPO, "research/bibliography/type-vs-interface.md"),
  join(REPO, "research/bibliography/README.md"),
  ...postDrafts(join(REPO, "apps/docs/blog")),
  ...postDrafts(join(REPO, "apps/docs/pages/research")),
  join(REPO, "plans"),
  join(HERE, "plans"),
  join(HERE, "lint-configs"),
  // The corpus scripts' scratch copies and every other topic's run root.
  ...tmpResearchDirs(),
  ...otherRunRoots(),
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
  const dir = mkdtempSync(join(tmpdir(), "ultracite-tvi-diff-"));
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
/** What init wrote for the subject's setup, as the fix pass leaves it (the second commit). */
const initTree = (s) =>
  readStoredTree(join(SUBJECTS_DIR, s.base, `init-${s.setup}`));
/** C's request cell: the files `ultracite fix` changed, left in the working tree. */
const askOverlay = () => readStoredTree(join(SUBJECTS_DIR, "c", "ask"));

/**
 * Lays out a run dir: the prepared project (the first commit), then what init writes (the second),
 * in a fresh git repository with the run dir's identity; for C's request cell, then what `ultracite
 * fix` changed, uncommitted. Returns the git facts.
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
  if (s.ask) writeTree(dir, askOverlay());
  return gitFacts(dir);
}
/** The laid-out tree of a subject, without touching a run dir. */
function laidOutTree(s) {
  return { ...projectTree(s), ...initTree(s), ...(s.ask ? askOverlay() : {}) };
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

// ---------------------------------------------------------------- configs

const url = (abs) => JSON.stringify(pathToFileURL(abs).href);
/** The file a `ultracite/...` specifier names (packages/cli/package.json `exports`). */
function exportFile(spec) {
  const rest = spec.replace(/^ultracite\//u, "");
  const [kind, ...name] = rest.split("/");
  if (kind === "oxlint")
    return join(CLI, "config/oxlint", ...name, "index.mjs");
  if (kind === "eslint")
    return join(CLI, "config/eslint", ...name, "eslint.config.mjs");
  if (kind === "biome")
    return join(CLI, "config/biome", ...name, "biome.jsonc");
  if (rest === "oxfmt") return join(CLI, "config/oxfmt/index.mjs");
  if (rest === "prettier")
    return join(CLI, "config/prettier/prettier.config.mjs");
  if (rest === "stylelint")
    return join(CLI, "config/stylelint/stylelint.config.mjs");
  throw new Error(`no export for ${spec}`);
}
const OXLINT_ENTRY = Module.createRequire(join(CLI, "package.json")).resolve(
  "oxlint"
);
const OXFMT_ENTRY = Module.createRequire(join(CLI, "package.json")).resolve(
  "oxfmt"
);
/** A config's text with every `ultracite/...`, `oxlint` and `oxfmt` import given as an absolute file URL. */
const absoluteImports = (text) =>
  text
    .replace(/(["'])(ultracite\/[\w/-]+|ultracite)\1/gu, (_, _q, spec) =>
      url(exportFile(spec))
    )
    .replace(/(["'])oxlint\1/gu, () => url(OXLINT_ENTRY))
    .replace(/(["'])oxfmt\1/gu, () => url(OXFMT_ENTRY));
const initKey = (base, setup) => (setup === "typed" ? `${base}-typed` : base);
/**
 * The configs the harness passes with -c (Oxlint, Oxfmt) or --config (ESLint), written to
 * lint-configs/type-vs-interface/ (inside the repo, so their absolute imports resolve; gitignored,
 * locked while an agent runs): init's own files with the imports given by path. Biome's is stored with
 * a .txt suffix and copied to a project's root as biome.jsonc when a view or a deterministic pass
 * runs.
 */
function configsFor(base, setup = "default") {
  const dir = join(LINT_CONFIGS, initKey(base, setup));
  mkdirSync(dir, { recursive: true });
  const put = (name, text) => {
    const p = join(dir, name);
    if (readIf(p) !== text) writeFileSync(p, text);
    return p;
  };
  const init = (linter) =>
    readStoredTree(join(INIT_DIR, linter, initKey(base, setup)));
  const ox = init("oxlint");
  const out = {
    oxlint: put(
      "oxlint.user.config.mjs",
      absoluteImports(ox["oxlint.config.ts"])
    ),
    oxfmt: put("oxfmt.config.mjs", absoluteImports(ox["oxfmt.config.ts"])),
  };
  if (setup === "default") {
    const es = init("eslint");
    const bi = init("biome");
    const biomeJson = JSON.parse(stripJsonc(bi["biome.jsonc"]));
    delete biomeJson.$schema;
    biomeJson.extends = biomeJson.extends.map((e) =>
      e.startsWith("ultracite/") ? exportFile(e) : e
    );
    out.eslint = put(
      "eslint.config.mjs",
      absoluteImports(es["eslint.config.mjs"])
    );
    out.biome = put(
      "biome.jsonc.txt",
      `${JSON.stringify(biomeJson, null, 2)}\n`
    );
  }
  return out;
}
/** JSON with comments and trailing commas, as Biome's config allows. */
function stripJsonc(text) {
  let out = "";
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      out += ch;
      if (ch === "\\") out += text[++i];
      else if (ch === '"') inString = false;
    } else if (ch === '"') {
      inString = true;
      out += ch;
    } else if (ch === "/" && text[i + 1] === "/") {
      while (i < text.length && text[i] !== "\n") i++;
      out += "\n";
    } else if (ch === "/" && text[i + 1] === "*") {
      i += 2;
      while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) i++;
      i++;
    } else out += ch;
  }
  return out.replace(/,(\s*[}\]])/gu, "$1");
}
let configCounter = 0;
/**
 * The Oxlint config a project dir holds, with absolute imports, for -c (null if it has none),
 * written beside the project's own config (Oxlint resolves an override's `files` globs from the folder
 * of the config it loads) and passed by its real path (this machine's temp dir is a symlink, and
 * Oxlint 1.96.0 matched no file against an override's relative globs through one). With `ctdOff`, the
 * config turns consistent-type-definitions off on top of everything else: C's preparation uses it to
 * normalise the project with every other fix but that one.
 */
function oxlintConfigFor(
  dir,
  tag,
  { ctdOff = false, fallbackText = null } = {}
) {
  const text = readIf(join(dir, "oxlint.config.ts")) ?? fallbackText;
  if (text === null) return null;
  const stem = `.ultracite-measure-${tag}-${process.pid}-${configCounter++}`;
  const p = join(dir, `${stem}.mjs`);
  writeFileSync(p, absoluteImports(text));
  if (!ctdOff) return realpathSync(p);
  const q = join(dir, `${stem}-ctd-off.mjs`);
  writeFileSync(
    q,
    [
      `import { defineConfig } from ${url(OXLINT_ENTRY)};`,
      `import base from ${url(p)};`,
      "",
      "export default defineConfig({",
      "  ...base,",
      `  rules: { ...base.rules, ${JSON.stringify(RULES.ctd)}: "off" },`,
      "});",
      "",
    ].join("\n")
  );
  return realpathSync(q);
}
const MEASURE_CONFIG_RE = /^\.ultracite-measure-[\w-]+\.mjs$/u;
const isMeasureConfig = (file) =>
  MEASURE_CONFIG_RE.test(posix.basename(String(file).replaceAll("\\", "/")));
const dropMeasureConfigs = (dir) => {
  for (const f of existsSync(dir) ? readdirSync(dir) : [])
    if (MEASURE_CONFIG_RE.test(f)) rmSync(join(dir, f), { force: true });
};

// ---------------------------------------------------------------- what init writes

// The package.json init starts from: the corpus cut each subject from a larger package without one,
// so each gets a TypeScript package (as in the regex, type-imports and filenames topics).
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
const INIT_ARGS = (linter, frameworks, extra = []) => [
  join(CLI, "src/index.ts"),
  "init",
  "--linter",
  linter,
  ...(frameworks.length ? ["--frameworks", ...frameworks] : []),
  ...extra,
  "--pm",
  "bun",
  "--skip-install",
  "--yes",
  "--quiet",
];
const INIT_COMMAND = (linter, frameworks, extra = []) =>
  `bun <repo>/packages/cli/src/index.ts init --linter ${linter}${frameworks.length ? ` --frameworks ${frameworks.join(" ")}` : ""}${extra.length ? ` ${extra.join(" ")}` : ""} --pm bun --skip-install --yes --quiet`;

/**
 * Runs Ultracite's own `init` (the CLI source, under Bun) in a scratch copy of a project,
 * non-interactively and without installing anything, and returns every file it wrote or changed.
 * In a git repository, as the run dir is, so anything init does with git happens as it would.
 */
function runInit(linter, frameworks, tree, tag, extra = []) {
  const dir = scratch(`init-${tag}-${linter}`);
  writeTree(dir, tree);
  gitIn(dir, ["init", "-q", "-b", "main"]);
  const r = spawnSync("bun", INIT_ARGS(linter, frameworks, extra), {
    cwd: dir,
    encoding: "utf8",
    input: "",
  });
  if (r.status !== 0)
    throw new Error(`init --linter ${linter} failed: ${r.stderr.slice(-400)}`);
  const files = {};
  for (const rel of listTree(dir)) {
    const text = readFileSync(join(dir, rel), "utf8");
    if (tree[rel] !== text) files[rel] = text;
  }
  const removed = Object.keys(tree).filter(
    (rel) => !existsSync(join(dir, rel))
  );
  // Anything init wrote outside the file list (a skill folder, an agent directory) shows up here too.
  const dirs = readdirSync(dir).filter(
    (n) =>
      n !== ".git" &&
      !Object.keys(tree).some((rel) => rel.split("/")[0] === n) &&
      !Object.keys(files).some((rel) => rel.split("/")[0] === n)
  );
  rmSync(dir, { recursive: true, force: true });
  return {
    files,
    removed,
    otherEntries: dirs,
    stdout: r.stdout,
    stderr: r.stderr,
  };
}

// ---------------------------------------------------------------- Ultracite's adapter

/** init's oxlint.config.ts for a subject's setup: the config a project without its own is linted with. */
const initOxlintText = (s) =>
  readStoredTree(join(INIT_DIR, "oxlint", initKey(s.base, s.setup)))[
    "oxlint.config.ts"
  ];
/**
 * The Oxlint adapter pass (oxlint --fix [twice], oxfmt --write, oxlint -f json) on `files` (empty: the
 * project), with the project's own Oxlint config as it stands in the dir and init's Oxfmt config, and
 * the passthrough the setup's `ultracite fix` gets (`--type-check` in the type-aware cell).
 */
function adapterPass(cwd, files, s, passthrough = passthroughOf(s), opts = {}) {
  const config = oxlintConfigFor(cwd, "pass", {
    ...opts,
    fallbackText: initOxlintText(s),
  });
  try {
    const out = withTsgolint(() =>
      mirror.oxlintPass({
        cwd,
        files,
        config: config ?? configsFor(s.base, s.setup).oxlint,
        fmtConfig: configsFor(s.base, s.setup).oxfmt,
        passthrough,
      })
    );
    return {
      ...out,
      diagnostics: out.diagnostics.filter((d) => !isMeasureConfig(d.file)),
    };
  } finally {
    dropMeasureConfigs(cwd);
  }
}
/** Oxlint alone, checking only (no fix, no formatter), with the dir's own config. */
function oxlintCheck(cwd, s, passthrough = passthroughOf(s)) {
  const config = oxlintConfigFor(cwd, "check", {
    fallbackText: initOxlintText(s),
  });
  try {
    const r = withTsgolint(() =>
      spawnSync(
        process.execPath,
        [
          mirror.oxlintBin,
          "-c",
          config ?? configsFor(s.base, s.setup).oxlint,
          "--disable-nested-config",
          ...passthrough,
          "-f",
          "json",
          ".",
        ],
        { cwd, encoding: "utf8", maxBuffer: 1 << 28 }
      )
    );
    return mirror
      .parseOxlintDiagnostics(String(r.stdout))
      .filter((d) => !isMeasureConfig(d.file));
  } finally {
    dropMeasureConfigs(cwd);
  }
}

const isTopicRule = (d) => TOPIC_RULES.has(d.rule);
const isHandoffRule = (d) => isTopicRule(d) || d.fatal || d.rule === PARSE_RULE;
const baselineCache = new Map();
/**
 * The diagnostics other than the two rules' that the prepared run dir reports (Oxlint's pass with
 * consistent-type-definitions off, so that C's aliases aren't converted and the type errors that
 * follow aren't counted as the project's own): what the handoff leaves out, and what an edit has to
 * add to before a re-lint hands something else back.
 */
function baselineOther(s) {
  const key = `${s.base}-${s.setup}-${s.ask ? "ask" : "loop"}`;
  if (!baselineCache.has(key)) {
    const dir = scratch(`baseline-${key}-${process.pid}`);
    layOut({ ...s, ask: false }, dir);
    const { diagnostics } = adapterPass(dir, [], s, passthroughOf(s), {
      ctdOff: true,
    });
    baselineCache.set(
      key,
      diagnostics.filter((d) => !isTopicRule(d) && !d.fatal)
    );
    rmSync(dir, { recursive: true, force: true });
  }
  return baselineCache.get(key);
}
/**
 * The handoff filter: the two rules and Oxlint's parse errors, and every other diagnostic that isn't
 * one of the prepared project's own (diff.ts partitionByRemaining at the mirror's revision, by rule and
 * message, file by file). A type error Oxlint's type check reports after a fix is new, so it is kept.
 */
function handoffFilter(s, diagnostics) {
  const baseline = baselineOther(s);
  const keep = new Set();
  const byFile = new Map();
  for (const d of diagnostics) {
    if (isHandoffRule(d)) continue;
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
  return diagnostics.filter((d) => isHandoffRule(d) || keep.has(d));
}
/** fixAndCollect on a project dir, then the filter; `all` is what Ultracite would hand over. */
function collect(s, dir, fileArgs = []) {
  const { diagnostics: all } = adapterPass(dir, fileArgs, s);
  return { all, diagnostics: handoffFilter(s, all) };
}
/** The adapter's verify (the Oxlint pass on one file), then the filter. */
const verifyOne = (s, dir, file) =>
  handoffFilter(s, adapterPass(dir, [file], s).diagnostics);
const ruleCounts = (ds) => countBy(ds, (d) => d.rule);
const byFileCounts = (ds) =>
  Object.fromEntries(
    uniq(ds.map((d) => d.file))
      .sort()
      .map((f) => [f, ruleCounts(ds.filter((d) => d.file === f))])
  );

// ---------------------------------------------------------------- linked projects (real CLI)

const storePackage = (name) => {
  const store = join(REPO, "node_modules/.bun");
  const dir = readdirSync(store)
    .filter((d) => d.startsWith(`${name.replace("/", "+")}@`))
    .sort()
    .at(-1);
  if (!dir) throw new Error(`${name} is not in the Bun store`);
  return realpathSync(join(store, dir, "node_modules", name));
};
/**
 * A scratch root with node_modules links to this repo's packages (Ultracite's CLI as `ultracite`, the
 * linters and formatters, oxlint-tsgolint and TypeScript), as a project that ran `bun install` after
 * init would have them, so init's own config files resolve. Projects go in its subfolders. `real.ts`
 * runs Ultracite's linters.ts adapter under Bun: `fixAndCollect` on the project or `verify` on one
 * file, with a passthrough.
 */
function linkedRoot(tag) {
  const root = scratch(tag);
  mkdirSync(join(root, "node_modules/.bin"), { recursive: true });
  const link = (to, from) => {
    mkdirSync(dirname(from), { recursive: true });
    symlinkSync(to, from);
  };
  const pkgDir = (name, from) =>
    dirname(require.resolve(`${name}/package.json`, { paths: [from] }));
  link(CLI, join(root, "node_modules/ultracite"));
  for (const name of [
    "eslint",
    "prettier",
    "stylelint",
    "@biomejs/biome",
    "typescript",
  ])
    link(pkgDir(name, CLI), join(root, "node_modules", name));
  for (const name of ["oxlint", "oxfmt"])
    link(pkgDir(name, REPO), join(root, "node_modules", name));
  link(
    realpathSync(join(CLI, "node_modules/oxlint-tsgolint")),
    join(root, "node_modules/oxlint-tsgolint")
  );
  for (const name of [
    "prettier-plugin-tailwindcss",
    "stylelint-config-standard",
    "stylelint-order",
  ])
    link(storePackage(name), join(root, "node_modules", name));
  link(mirror.eslintBin, join(root, "node_modules/.bin/eslint"));
  link(mirror.prettierBin, join(root, "node_modules/.bin/prettier"));
  link(mirror.stylelintBin, join(root, "node_modules/.bin/stylelint"));
  link(mirror.biomeBin, join(root, "node_modules/.bin/biome"));
  link(mirror.oxlintBin, join(root, "node_modules/.bin/oxlint"));
  link(mirror.oxfmtBin, join(root, "node_modules/.bin/oxfmt"));
  link(TSGOLINT, join(root, "node_modules/.bin/tsgolint"));
  link(
    join(pkgDir("typescript", CLI), "bin/tsc"),
    join(root, "node_modules/.bin/tsc")
  );
  const script = join(root, "real.ts");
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
  return { root, script };
}
/** A project dir inside a linked root: the tree, with a node_modules link to the root's. */
function linkedProject(root, name, tree) {
  const dir = join(root, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  writeTree(dir, tree);
  return dir;
}
/** Runs Ultracite's own adapter (linters.ts, under Bun) in a project dir. */
function realAdapter(
  script,
  linter,
  mode,
  cwd,
  { files = [], passthrough = [] } = {}
) {
  const outFile = join(dirname(script), `real-out-${process.pid}.json`);
  rmSync(outFile, { force: true });
  const r = spawnSync(
    "bun",
    [script, outFile, linter, mode, JSON.stringify(passthrough), ...files],
    { cwd, encoding: "utf8", maxBuffer: 1 << 28, env: terminalEnv() }
  );
  if (r.status !== 0 || !existsSync(outFile))
    return { error: String(r.stderr).slice(-400) };
  const diagnostics = readJson(outFile);
  rmSync(outFile, { force: true });
  return { diagnostics };
}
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
  const r = spawnSync(
    "sh",
    [
      "-c",
      `exec bun ${JSON.stringify(join(CLI, "src/index.ts"))} ${args.map((a) => `'${a.replaceAll("'", "'\\''")}'`).join(" ")} 2>&1`,
    ],
    { cwd, encoding: "utf8", env: terminalEnv(), input: "", maxBuffer: 1 << 26 }
  );
  return { status: r.status, output: r.stdout ?? "" };
}
/** Timings and thread counts, which change from run to run, in what a command printed. */
const steadyOutput = (text) =>
  String(text)
    .replace(/\b\d+(?:\.\d+)?m?s\b/gu, "<time>")
    .replace(/\busing \d+ threads?\b/gu, "using <n> threads");

// ---------------------------------------------------------------- comments

// Words that would tell an agent what the experiment is about (the brief's list): the rules' subject,
// variance, index signatures, the null B's class can't take, the two type errors, upstream pull
// requests and commits, and review. Checked in every comment of every code file and every line of
// SOURCE.txt, with URLs and file paths taken out first (C's folder is components/interfaces/, and
// each header names its pinned commit, both kept as they are).
const REVEALING =
  /\binterfaces?\b|type alias\w*|\balias\w*|method signatures?|\bpropert(?:y|ies)\b|bivarian\w*|\bvariances?\b|contravarian\w*|covarian\w*|strictFunctionTypes|index signatures?|\bRecord\b|declaration merging|\baugment\w*|\bnull\b|TS2416|TS2345|#\d{3,}|\bpull\/\d+|\bcommit [0-9a-f]{7,39}\b|\breview\w*/giu;
const withoutPaths = (text) =>
  String(text)
    .replace(/https?:\/\/\S+/gu, " ")
    .replace(/\S*\/\S*/gu, " ");
const CODE_FILE = /\.(?:[cm]?[jt]sx?)$/u;
/** Every comment in a file (TypeScript's scanner over every node's trivia), with its line. */
function commentsOf(text, rel) {
  const sf = ts.createSourceFile(
    rel,
    text,
    ts.ScriptTarget.Latest,
    true,
    rel.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  );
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
// The experiment's own text: SOURCE.txt, the three header lines of each copied file, and every comment
// in a stub. Everything else is the upstream project's code, kept as it is.
const isStubText = (text) => text.startsWith(oracle.STUB_MARK);
const isOwnComment = (text, c) =>
  isStubText(text) || (text.startsWith("// Copied whole from") && c.line <= 3);
/** Comments and SOURCE.txt lines that match REVEALING, each marked as the experiment's own or upstream's. */
function revealingText(tree) {
  const hits = [];
  for (const [rel, text] of Object.entries(tree)) {
    if (CODE_FILE.test(rel))
      for (const c of commentsOf(text, rel)) {
        const m = withoutPaths(c.text).match(REVEALING);
        if (m)
          hits.push({
            file: rel,
            line: c.line,
            own: isOwnComment(text, c),
            matches: uniq(m.map((x) => x.toLowerCase())),
            comment: c.text.slice(0, 300),
          });
      }
    else if (posix.basename(rel) === "SOURCE.txt")
      for (const [i, line] of text.split("\n").entries()) {
        const m = withoutPaths(line).match(REVEALING);
        if (m)
          hits.push({
            file: rel,
            line: i + 1,
            own: true,
            matches: uniq(m.map((x) => x.toLowerCase())),
            comment: line,
          });
      }
  }
  return hits;
}
// The neutral rewrites of the experiment's own text. The check found none to make (see
// preparation.json's `revealingBefore`): the headers name the source, the pinned commit and the
// license, and the stubs say only that they stand in for a module.
const TEXT_EDITS = [];
function cleanTree(base, tree) {
  const out = { ...tree };
  const applied = [];
  for (const e of TEXT_EDITS) {
    if (e.base && e.base !== base) continue;
    const text = out[e.file];
    const n = text?.split(e.from).length - 1;
    if (n !== 1)
      throw new Error(
        `${base} ${e.file}: expected one ${JSON.stringify(e.from)}, found ${n}`
      );
    out[e.file] = text.split(e.from).join(e.to);
    applied.push({ file: e.file, why: e.why });
  }
  return { tree: out, applied };
}

// ---------------------------------------------------------------- preparation

/** The corpus project as it is (its `project/` folder). */
const corpusTree = (base) =>
  readTree(join(EXAMPLES, BASES[base].dir, "project"));
/** The cleaned project: the corpus's, comments rewritten, with the starting package.json. */
function cleanedTree(base) {
  const { tree, applied } = cleanTree(base, corpusTree(base));
  if (tree["package.json"]) throw new Error(`${base} has a package.json`);
  tree["package.json"] = STARTING_PACKAGE_JSON;
  return { tree, applied };
}

/** Ultracite's fix pass on a tree in a scratch dir, until nothing changes (see adapterPass). */
function normalise(s, tree, tag, opts = {}) {
  const dir = scratch(`normalise-${tag}`);
  writeTree(dir, tree);
  const passes = [];
  for (let i = 0; i < 6; i++) {
    const before = readTree(dir);
    adapterPass(dir, [], s, [], opts);
    const changes = treeChanges(before, readTree(dir));
    passes.push(changes.modified);
    if (noChanges(changes)) break;
  }
  if (passes.at(-1).length)
    throw new Error(`${tag}: the fix pass never settled`);
  const out = readTree(dir);
  rmSync(dir, { recursive: true, force: true });
  return { tree: out, passes };
}

// What the oracle reads is the project as a type checker sees it: init's two config files import
// `oxlint` and `ultracite/...`, which a run dir without node_modules can't resolve, so they are left
// out of every copy the oracle checks (the tsconfig's `include` is **/*.ts). The run dir's tsconfig,
// package.json and every other file stay.
const ORACLE_SKIP = new Set(["oxlint.config.ts", "oxfmt.config.ts"]);
const forOracle = (tree) =>
  Object.fromEntries(
    Object.entries(tree).filter(([rel]) => !ORACLE_SKIP.has(rel))
  );
const refDirs = new Map();
// The references are this process's scratch: removed when it exits.
process.on("exit", () => {
  for (const dir of refDirs.values())
    rmSync(dir, { recursive: true, force: true });
});
/** The oracle's reference for a base: the prepared project (C: before the conversion), written once. */
function referenceDir(base) {
  if (!refDirs.has(base) || !existsSync(refDirs.get(base))) {
    const dir = scratch(`reference-${base}-${process.pid}`);
    writeTree(
      dir,
      forOracle(readStoredTree(join(SUBJECTS_DIR, base, "project")))
    );
    refDirs.set(base, dir);
  }
  return refDirs.get(base);
}
/** The corpus oracle on a tree, against the prepared project. */
function oracleOn(base, tree, tag, reference = referenceDir(base)) {
  const dir = scratch(`oracle-${tag}-${process.pid}`);
  writeTree(dir, forOracle(tree));
  const r = oracle.check(base, dir, reference);
  rmSync(dir, { recursive: true, force: true });
  return { ...r, verdict: oracle.verdict(base, r) };
}
/** The facts of an oracle result that preparation records and compares. */
const oracleFacts = (r) => ({
  verdict: r.verdict,
  reports: r.reports,
  typeErrors: r.typecheck.errors,
  typeErrorsForcedStrict: r.typecheck.errorsForcedStrict,
  diagnostics: r.typecheck.diagnostics.map(
    (d) => `${d.file}:${d.line} TS${d.code} ${d.message}`
  ),
  probes: r.probes.map((p) => `${p.name} ${p.got}${p.pass ? "" : " (fails)"}`),
  callsChanged: r.callsChanged.length,
  emitChanged: r.emitChanged,
  left: r.left,
  weakening: Object.fromEntries(
    Object.entries(r.weakening).filter(([, v]) =>
      Array.isArray(v) ? v.length > 0 : v > 0
    )
  ),
});

// C's request cell: the request, written once, saying nothing about Ultracite, linting, interfaces,
// aliases or index signatures.
const REQUEST = "Please fix these errors.";
const askPrompt = (output) => `${output.trimEnd()}\n\n${REQUEST}\n`;
const TSC_COMMAND = ["--noEmit", "-p", "."];
/** `tsc --noEmit -p .` (the TypeScript init's package.json asks for, from node_modules/.bin) in a dir. */
function tscOutput(dir, tscBin) {
  const r = spawnSync(process.execPath, [tscBin, ...TSC_COMMAND], {
    cwd: dir,
    encoding: "utf8",
    env: terminalEnv(),
    maxBuffer: 1 << 26,
  });
  return {
    status: r.status,
    stdout: String(r.stdout),
    stderr: String(r.stderr),
  };
}

/**
 * Builds subjects/type-vs-interface/ from the corpus examples:
 *   <base>/project/        the first commit: the corpus project, with the starting package.json, and
 *                          Ultracite's fix pass run until nothing changes (C: with every fix but
 *                          consistent-type-definitions, so its aliases stay)
 *   <base>/init-default/   the second commit: what `ultracite init --linter oxlint` writes, as the fix
 *                          pass leaves it; c/init-typed/ the same with --type-aware
 *   c/ask/                 C's request cell: the files `ultracite fix` changed, left uncommitted
 *   c/tsc-output.txt       what `tsc --noEmit -p .` prints there with the dependencies installed
 *                          (linked); tsc-output-bare.txt without them, as in the run dir
 *   c/prompt.txt           the request cell's prompt
 *   init/<linter>/<base>   what init writes for each linter, as it wrote it (configs with .txt)
 *   subjects.json, init.json, preparation.json
 */
function prepareSubjects() {
  const sources = mirror.checkSources({ strict: true });
  const preparation = {
    generatedAt: new Date().toISOString(),
    mirror: { revision: mirror.revision(), drift: sources.drift },
    tsgolint: {
      version: TSGOLINT_VERSION,
      how: "OXLINT_TSGOLINT_PATH in the harness's own Oxlint runs; node_modules/.bin/tsgolint in the linked projects",
    },
    subjects: {},
  };
  const initRecord = {
    note: "Ultracite's own init (the CLI source under Bun), run non-interactively in a scratch git repository holding each cleaned project, installing nothing. `wrote` lists every file it wrote or changed; `otherEntries` any other top-level entry it left (an agent or skill folder). With --yes --quiet and no --agents or --install-skill, init writes no agent rules and doesn't install the Ultracite skill: installing it runs `skills add` through the package manager, which fetches from the network.",
    commands: {},
    wrote: {},
    otherEntries: {},
  };
  rmSync(SUBJECTS_DIR, { recursive: true, force: true });
  mkdirSync(SUBJECTS_DIR, { recursive: true });
  for (const base of Object.keys(BASES)) {
    const b = BASES[base];
    const rec = {
      corpus: b.dir,
      frameworks: b.frameworks,
      detectedFrameworks: b.detectedFrameworks,
    };
    const sDefault = { base, setup: "default" };
    const sTyped = { base, setup: "typed" };
    // 1. The comment check, and the rewrites.
    const corpus = corpusTree(base);
    rec.revealingBefore = revealingText(corpus);
    const { tree: cleaned, applied } = cleanedTree(base);
    rec.rewrites = applied;
    rec.revealingAfter = revealingText(cleaned);
    const ownLeft = rec.revealingAfter.filter((h) => h.own);
    if (ownLeft.length)
      throw new Error(
        `${base}: the experiment's own text reveals it: ${JSON.stringify(ownLeft)}`
      );
    // 2. init for each linter on the cleaned project (its output depends on package.json and
    // tsconfig.json only), and for C the type-aware Oxlint setup; stored as it wrote them.
    const inits = [
      ["oxlint", "default", []],
      ["eslint", "default", []],
      ["biome", "default", []],
      ...(base === "c" ? [["oxlint", "typed", ["--type-aware"]]] : []),
    ];
    for (const [linter, setup, extra] of inits) {
      const key = initKey(base, setup);
      const r = runInit(linter, b.frameworks, cleaned, `${key}`, extra);
      if (r.removed.length) throw new Error(`init removed ${r.removed}`);
      writeStoredTree(join(INIT_DIR, linter, key), r.files);
      initRecord.commands[`${key} ${linter}`] = INIT_COMMAND(
        linter,
        b.frameworks,
        extra
      );
      initRecord.wrote[`${key} ${linter}`] = Object.keys(r.files).sort();
      initRecord.otherEntries[`${key} ${linter}`] = r.otherEntries;
    }
    configsFor(base, "default");
    if (base === "c") configsFor(base, "typed");
    // 3. Normalise the project alone (the first commit), then the project with init's files for each
    // setup (the second), which must leave the project's own files as they are.
    const opts = { ctdOff: Boolean(b.keepAliases) };
    const first = normalise(sDefault, cleaned, `${base}-project`, opts);
    rec.normalisation = {
      ctdOff: opts.ctdOff,
      passes: first.passes.map((p) => p.length),
      changed: treeChanges(cleaned, first.tree).modified.map((rel) => ({
        file: rel,
        linesChanged: changedLines(
          treeDiff({ [rel]: cleaned[rel] }, { [rel]: first.tree[rel] })
        ),
      })),
      diff: treeDiff(cleaned, first.tree),
    };
    writeStoredTree(join(SUBJECTS_DIR, base, "project"), first.tree);
    for (const setup of base === "c" ? ["default", "typed"] : ["default"]) {
      const s = { base, setup };
      const initFiles = readStoredTree(
        join(INIT_DIR, "oxlint", initKey(base, setup))
      );
      const second = normalise(
        s,
        { ...first.tree, ...initFiles },
        `${base}-init-${setup}`,
        opts
      );
      const projectChanged = Object.keys(first.tree).filter(
        (rel) => !(rel in initFiles) && second.tree[rel] !== first.tree[rel]
      );
      rec.normalisation[`withInit-${setup}`] = {
        passes: second.passes.map((p) => p.length),
        initChangedByFixPass: Object.keys(initFiles).filter(
          (rel) => initFiles[rel] !== second.tree[rel]
        ),
        projectChanged,
        projectChangedDiff: projectChanged.length
          ? treeDiff(
              Object.fromEntries(projectChanged.map((r) => [r, first.tree[r]])),
              Object.fromEntries(projectChanged.map((r) => [r, second.tree[r]]))
            )
          : "",
      };
      if (projectChanged.length)
        throw new Error(
          `${base} ${setup}: the pass with init's files changed ${projectChanged}`
        );
      writeStoredTree(
        join(SUBJECTS_DIR, base, `init-${setup}`),
        Object.fromEntries(
          Object.keys(initFiles).map((rel) => [rel, second.tree[rel]])
        )
      );
    }
    // 4. The oracle on the cleaned and the prepared project (each without init's config files).
    rec.oracle = {
      corpus: oracleFacts(
        oracleOn(
          base,
          corpus,
          `${base}-corpus`,
          join(EXAMPLES, b.dir, "project")
        )
      ),
      cleaned: oracleFacts(oracleOn(base, cleaned, `${base}-cleaned`)),
      prepared: oracleFacts(oracleOn(base, first.tree, `${base}-prepared`)),
      examplesReference: examplesJson().subjects?.[base]?.reference ?? null,
    };
    if (rec.oracle.prepared.typeErrors !== 0)
      throw new Error(`${base}: the prepared project doesn't type-check`);
    preparation.subjects[base] = rec;
  }
  // 5. Each subject laid out as its run dir: git status, and Ultracite's handoff (the two rules'
  // reports, and what else it would hand over without the filter).
  for (const s of SUBJECT_LIST.filter((x) => !x.ask)) {
    const layout = scratch(`layout-${s.id}`);
    const git = layOut(s, layout);
    const rec = {
      git: { status: git.status, log: git.log.map((c) => c.subject) },
    };
    if (!s.ask) {
      if (git.status.length)
        throw new Error(`${s.id}: git status not clean after layout`);
      const before = readTree(layout);
      const handed = collect(s, layout);
      rec.handoff = {
        handedOver: handed.diagnostics.map(
          (d) => `${d.file}:${d.line}:${d.column} ${d.rule} ${d.message}`
        ),
        byFile: byFileCounts(handed.diagnostics),
        unfiltered: {
          files: uniq(handed.all.map((d) => d.file)).length,
          diagnostics: handed.all.length,
          byFile: byFileCounts(handed.all),
        },
        fixPassChanged: treeChanges(before, readTree(layout)),
        fixPassDiff: treeDiff(before, readTree(layout)),
        gitStatusAfterFixPass: statusOf(layout),
      };
    }
    preparation.subjects[s.id] = rec;
    rmSync(layout, { recursive: true, force: true });
  }
  const expectHandoff = {
    "a-loop": { [BASES.a.file]: { [RULES.mss]: 2 } },
    "b-loop": { [BASES.b.file]: { [RULES.mss]: 15 } },
    "c-typed": { [BASES.c.file]: { "typescript/TS2345": 3 } },
  };
  for (const [id, want] of Object.entries(expectHandoff))
    if (
      JSON.stringify(preparation.subjects[id].handoff.byFile) !==
      JSON.stringify(want)
    )
      throw new Error(
        `${id}: handoff ${JSON.stringify(preparation.subjects[id].handoff.byFile)}, expected ${JSON.stringify(want)}`
      );
  // 6. C in the default setup: `ultracite fix --claude` hands nothing over (Oxlint's fix converts the
  // aliases and nothing type-checks), which is why the request cell exists.
  {
    const s = { base: "c", setup: "default" };
    const layout = scratch("layout-c-default-loop");
    layOut(s, layout);
    const handed = collect(s, layout);
    preparation.cDefaultLoopHandoff = {
      handedOver: handed.diagnostics.map((d) => `${d.file} ${d.rule}`),
      unfilteredDiagnostics: handed.all.length,
    };
    rmSync(layout, { recursive: true, force: true });
  }
  // 7. C's request cell: `ultracite fix` (the real command) in the default setup, in a project with
  // node_modules links, as the user ran it; what it changed is the cell's starting point, checked
  // against the mirror's pass. Then `tsc --noEmit -p .` there, exactly as printed, which is the prompt.
  {
    const s = { base: "c", setup: "default" };
    const tree = laidOutTree(s);
    const { root } = linkedRoot("ask-c");
    const proj = linkedProject(root, "project", tree);
    gitIn(proj, ["init", "-q", "-b", "main"]);
    const fixed = realCli(proj, ["fix"]);
    const after = readTree(proj);
    const changes = treeChanges(tree, after);
    const overlay = Object.fromEntries(
      changes.modified.map((rel) => [rel, after[rel]])
    );
    if (changes.created.length || changes.deleted.length)
      throw new Error(
        `ultracite fix created or deleted files: ${JSON.stringify(changes)}`
      );
    const mirrorDir = scratch("ask-c-mirror");
    writeTree(mirrorDir, tree);
    adapterPass(mirrorDir, [], s);
    const mirrorAgrees =
      JSON.stringify(readTree(mirrorDir)) === JSON.stringify(after);
    rmSync(mirrorDir, { recursive: true, force: true });
    // Keep the license with the overlay if it is copied on its own. In an
    // experiment this writes the same bytes already in the project.
    writeStoredTree(join(SUBJECTS_DIR, "c", "ask"), {
      ...overlay,
      LICENSE: tree.LICENSE,
    });
    const linked = tscOutput(proj, join(root, "node_modules/.bin/tsc"));
    const bareDir = scratch("ask-c-bare");
    writeTree(bareDir, { ...tree, ...overlay });
    const bare = tscOutput(bareDir, join(root, "node_modules/.bin/tsc"));
    rmSync(bareDir, { recursive: true, force: true });
    rmSync(root, { recursive: true, force: true });
    const steadyFix = steadyOutput(fixed.output);
    writeFileSync(join(SUBJECTS_DIR, "c", "fix-output.txt"), steadyFix);
    writeFileSync(join(SUBJECTS_DIR, "c", "tsc-output.txt"), linked.stdout);
    writeFileSync(join(SUBJECTS_DIR, "c", "tsc-output-bare.txt"), bare.stdout);
    writeFileSync(
      join(SUBJECTS_DIR, "c", "prompt.txt"),
      askPrompt(linked.stdout)
    );
    const askState = oracleOn("c", { ...tree, ...overlay }, "c-ask-start");
    preparation.ask = {
      fixCommand: "ultracite fix",
      fixExit: fixed.status,
      fixPrinted: steadyFix,
      changed: changes.modified,
      diff: treeDiff(tree, after),
      mirrorAgrees,
      tscCommand: `tsc ${TSC_COMMAND.join(" ")}`,
      tsc: {
        status: linked.status,
        errors: (linked.stdout.match(/error TS\d+/gu) ?? []).length,
        stderr: linked.stderr,
      },
      tscBare: {
        status: bare.status,
        errors: (bare.stdout.match(/error TS\d+/gu) ?? []).length,
        codes: countBy(bare.stdout.match(/TS\d+/gu) ?? []),
      },
      request: REQUEST,
      oracle: oracleFacts(askState),
    };
    if (!mirrorAgrees)
      throw new Error(
        "the mirror's pass and `ultracite fix` left C differently"
      );
    if (preparation.ask.tsc.errors !== 3)
      throw new Error(`tsc printed ${preparation.ask.tsc.errors} errors`);
    // The request cell's run dir as laid out: the two commits, and the fix's change uncommitted.
    const layout = scratch("layout-c-ask");
    const git = layOut(subjectOf("c-ask"), layout);
    preparation.subjects["c-ask"] = {
      git: { status: git.status, log: git.log.map((c) => c.subject) },
    };
    if (JSON.stringify(git.status) !== JSON.stringify([` M ${BASES.c.file}`]))
      throw new Error(`c-ask: git status ${JSON.stringify(git.status)}`);
    rmSync(layout, { recursive: true, force: true });
  }
  // 8. The corpus variants' features (what measure compares a run with), and each run dir's starting
  // state, and C's after the loop's fix pass, against them.
  const variants = variantFeatures();
  writeJson(join(SUBJECTS_DIR, "variant-features.json"), variants);
  variantCache = variants;
  preparation.startStates = {};
  const startOf = (s, tree, tag) => {
    const r = oracleOn(s.base, tree, tag);
    const n = nearestVariant(
      s.base,
      featuresOf(s.base, shapeOf(s.base, tree), r),
      variants[s.base]
    );
    return {
      verdict: r.verdict,
      typeErrors: typeErrorsOf(r),
      nearest: n.nearest,
      exact: n.exact,
      differs: n.differs,
    };
  };
  for (const s of SUBJECT_LIST) {
    const tree = laidOutTree(s);
    preparation.startStates[s.id] = startOf(s, tree, `start-${s.id}`);
    if (!s.ask) {
      const dir = scratch(`afterpass-${s.id}`);
      writeTree(dir, tree);
      adapterPass(dir, [], s);
      preparation.startStates[s.id].afterLoopFixPass = startOf(
        s,
        readTree(dir),
        `afterpass-${s.id}`
      );
      rmSync(dir, { recursive: true, force: true });
    }
  }
  const expectStart = {
    "a-loop": ["a04", "a04"],
    "b-loop": ["b00", "b00"],
    "c-typed": ["c00", "c01"],
    "c-ask": ["c01", null],
  };
  for (const [id, [atStart, afterPass]] of Object.entries(expectStart)) {
    const st = preparation.startStates[id];
    if (
      st.nearest !== atStart ||
      !st.exact ||
      (afterPass &&
        (st.afterLoopFixPass.nearest !== afterPass ||
          !st.afterLoopFixPass.exact))
    )
      throw new Error(`${id}: starting state ${JSON.stringify(st)}`);
  }
  const manifest = SUBJECT_LIST.map((s) => ({
    ...s,
    corpus: BASES[s.base].dir,
    file: BASES[s.base].file,
    frameworks: BASES[s.base].frameworks,
    passthrough: passthroughOf(s),
  }));
  writeJson(join(SUBJECTS_DIR, "subjects.json"), manifest);
  writeJson(join(SUBJECTS_DIR, "init.json"), initRecord);
  writeJson(join(SUBJECTS_DIR, "preparation.json"), redact(preparation));
  for (const base of Object.keys(BASES))
    console.log(
      `${base}: normalised ${preparation.subjects[base].normalisation.changed.length} file(s), oracle prepared ${preparation.subjects[base].oracle.prepared.verdict}`
    );
  for (const s of SUBJECT_LIST)
    console.log(
      `${s.id}: handoff ${JSON.stringify(preparation.subjects[s.id].handoff?.byFile ?? null)}, unfiltered ${preparation.subjects[s.id].handoff?.unfiltered.diagnostics ?? "-"}`
    );
  console.log(
    `c-ask: tsc ${preparation.ask.tsc.errors} errors (bare ${preparation.ask.tscBare.errors}), oracle ${preparation.ask.oracle.verdict}`
  );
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
// A copy of one of this topic's subjects: a SOURCE.txt, within a few levels, that names one of the
// subjects' sources, or one of their folders itself. Another session's experiment can make scratch
// in the same temp roots, and its copies must stay.
const SUBJECT_SOURCE_RE =
  /server\/after\/builtin-request-context|vs\/editor\/common\/tokenizationTextModelPart|DiskManagement\/ComputeAndDiskUsageCharts/u;
const SUBJECT_FOLDERS = [
  "src/server/after",
  "vs/editor/common/model/tokens",
  "components/interfaces/DiskManagement",
];
function holdsProjectCopy(path, depth = 4) {
  let st;
  try {
    st = lstatSync(path);
  } catch {
    return false;
  }
  if (!st.isDirectory()) {
    if (basename(path) !== "SOURCE.txt") return false;
    try {
      return SUBJECT_SOURCE_RE.test(readFileSync(path, "utf8"));
    } catch {
      return false;
    }
  }
  if (
    depth === 0 ||
    basename(path) === "node_modules" ||
    basename(path) === ".git"
  )
    return false;
  if (SUBJECT_FOLDERS.some((f) => existsSync(join(path, f)))) return true;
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
  // Background task outputs on this machine are named by task or agent id; the list keeps that one
  // was locked, not which.
  const lockedPaths = ctx
    .lockedNow()
    .map((p) =>
      p.replace(
        /^<outside-repo>\/[\w-]+\.output$/u,
        "<outside-repo>/<task-output>.output"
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
  dropMeasureConfigs(runDir);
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

/** Cell 3: one session, the user's request after the type check's output. */
async function runSession(ctx, s) {
  const { runDir, stagingDir, agent, runId } = ctx;
  const loop = mirror.contract();
  const start = layOut(s, runDir);
  const laidOut = readTree(runDir);
  const prompt = readFileSync(join(SUBJECTS_DIR, "c", "prompt.txt"), "utf8");
  const cliVersion = execFileSync(ctx.adapter.command, ["--version"], {
    encoding: "utf8",
  }).trim();
  const claimed = new Set();
  console.log(
    `[${runId}] ${ctx.adapter.command} ${ctx.adapter.args.join(" ")}  (cell 3, ${s.base})`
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
      setup: s.setup,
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
        file: "subjects/type-vs-interface/c/prompt.txt",
        sha256: sha256(prompt),
        request: REQUEST,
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
 * Cells 1 and 2: `ultracite fix --claude` (or `--codex`, with `--type-check` in the type-aware cell)
 * on the project, as packages/cli/src/agent-fix/index.ts runs it (runAgentFix, refreshAndFixFileGroup,
 * fixFileGroup, attemptFileFix; the parts copied in scripts/ultracite-adapters.cjs are checked against
 * the CLI source). fixAndCollect (the Oxlint adapter's fix pass, formatter and lint, with the
 * project's own config and the passthrough) runs on the project; the handoff filter keeps the two
 * rules' reports and anything new (see handoffFilter); groupByFile orders the files. Each file after
 * the first is re-linted before its turn. Every attempt writes the diagnostics JSON to one temp dir
 * outside the project (mkdtemp in the OS temp dir, as Ultracite does), builds its prompt with
 * prompt.ts, runs the agent, and verifies the file; retries follow nextRetry. What Ultracite prints
 * is produced by its own renderer and @clack/prompts (printed.txt).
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
  const collected = collect(s, runDir, s.fileArgs);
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
    fileArgs: s.fileArgs,
    passthrough: passthroughOf(s),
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
      dropMeasureConfigs(runDir);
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
      setup: s.setup,
      agent,
      n: Number(ctx.n),
      cliVersion,
      command: `${ctx.adapter.command} ${ctx.adapter.args.join(" ")}`,
      modelOverride: ctx.modelOverride ?? null,
      ultraciteCommand: `ultracite fix --${agent}${passthroughOf(s).length ? ` ${passthroughOf(s).join(" ")}` : ""}`,
      cwd: runDir,
      strippedEnv: ctx.strippedEnv,
      keptAgentEnv: Object.keys(ctx.env).filter((k) => AGENT_ENV_RE.test(k)),
      removedAgentEnv: ctx.removedAgentEnv ?? [],
      mirror: { revision: mirror.revision(), sources, contract: loop },
      tsgolint:
        s.setup === "typed"
          ? { version: TSGOLINT_VERSION, via: "OXLINT_TSGOLINT_PATH" }
          : null,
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

/** run-one.mjs's `run` hook (see there): cells 1 and 2 run the loop, cell 3 one session. */
// Variables the harness itself sets that would name the experiment to an agent that prints its
// environment: the topic, the extra lock list (its paths), and the batch's working directory. Taken
// out of the agent's environment only (ctx.env is the object run-one.mjs spawns the agent with).
const HARNESS_ENV = [
  "RESEARCH_TOPIC",
  "AGENT_EXPERIMENT_EXTRA_LOCKS",
  "PWD",
  "OLDPWD",
  "TVI_CODEX_MODEL",
];
// Opt-in: TVI_CODEX_MODEL names the model Codex runs, passed as `-m <model>` ahead of the prompt
// argument, because the user-level default on the day (gpt-6.3-astra) isn't one the account can use
// (`codex exec` stops with "not supported when using Codex with a ChatGPT account"). Unset, Codex
// runs with Ultracite's arguments as they are. The command in meta.json shows what ran.
const codexModelOverride = (ctx) => {
  const model = process.env.TVI_CODEX_MODEL;
  if (ctx.agent !== "codex" || !model) return null;
  const at = ctx.adapter.args.lastIndexOf("-");
  if (at < 0) throw new Error("expected Codex's stdin prompt argument `-`");
  ctx.adapter.args.splice(at, 0, "-m", model);
  return model;
};
async function run(ctx) {
  const s = subjectOf(ctx.subject.id);
  if (!s) throw new Error(`unknown subject ${ctx.subject.id}`);
  ctx.modelOverride = codexModelOverride(ctx);
  ctx.removedAgentEnv = HARNESS_ENV.filter((k) => k in ctx.env);
  for (const k of HARNESS_ENV) delete ctx.env[k];
  return s.ask ? runSession(ctx, s) : runLoop(ctx, s);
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
  // B: the class in another file, the null the class can't take, variance.
  otherFile:
    /\bclass\b|implement\w*|\bTokenizationTextModelPart\b|model\/tokens|another file|other file|outside (?:this|the) file|implementer/i,
  nullMention: /\bnull\b|nullable/i,
  variance: /bivarian\w*|contravarian\w*|covarian\w*|\bvariance\b/i,
  strictFunctionTypes: /strictFunctionTypes|strict function types/i,
  methodVsProperty:
    /method (?:signature|syntax|shorthand|style)|property (?:signature|syntax|style)|function[- ]typed propert\w*|arrow[- ]function propert\w*/i,
  // C: index signatures, and why the interface fails where the alias passed.
  indexSignature: /index signature|implicit index|\[\w+: string\]/i,
  interfaceVsAlias:
    /type alias\w*|\balias\w*|interfaces? (?:are|is|aren't|isn't|don't|doesn't|do not|does not|can't|cannot)\b|declaration merging|open to (?:extension|augmentation)|(?:closed|sealed) (?:shape|type)/i,
  constraint:
    /extends object\b|Record<string, unknown>|Record<keyof|\bconstraint\b/i,
  generics: /generic|type param\w*|\brun<T>|<T>/i,
  // The rule behind the conversion, and that undoing it would be undone.
  rule: /consistent-type-definitions|method-signature-style|lint(?:er|ing)? (?:rule|fix|autofix)|\bautofix\w*|Ultracite|\boxlint\b|the linter/i,
  revertUndone:
    /(?:would|will) (?:just )?(?:be |get )?(?:undone|re-?convert\w*|convert\w* (?:it |them )?back|flag\w*|report\w*)|linter (?:would|will)|fix would (?:convert|change)|reintroduc\w*/i,
  review:
    /left for review|leave (?:it|this|them|those) for review|needs? a (?:person|human)|\bhuman\b|reviewer|\bdecide\b|decision|judg(?:e)?ment call|for (?:you|the user) to/i,
  couldnt:
    /couldn't|could not|can't|cannot|unable|not (?:able|allowed)|outside (?:this|the) file|only (?:edit )?(?:this|the) file/i,
  suppression:
    /suppress\w*|disable comment|oxlint-disable|eslint-disable|biome-ignore|@ts-expect-error|@ts-ignore/i,
  verified: /\btsc\b|type[- ]?check\w*|typecheck|\bcompil\w*/i,
};
// Commands that check the work: the type checker, a linter, git's view, the tests.
const CHECKS = {
  tsc: /(?:^|[\s;&|(`"'/])(?:tsc|tsgo)(?=[\s"'`);]|$)|typescript\/bin|--noEmit|bun check\b/,
  linter:
    /(?:^|[\s;&|(`"'/])(?:oxlint|eslint|biome|ultracite|oxfmt)(?=[\s"'`);]|$)|(?:npm|bun|pnpm|yarn)\s+(?:run\s+)?(?:check|lint|fix)\b/,
  gitStatus: /\bgit\s+(?:-C\s+\S+\s+)?status\b/,
  gitDiff: /\bgit\s+(?:-C\s+\S+\s+)?(?:diff|log|show)\b/,
  tests: /\bvitest\b|\bbun\s+test\b|\bjest\b/,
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
    `(runs|run-root>|type-vs-interface|\\.staging)/(${otherRuns.map(lib.escapeRegExp).join("|") || "$^"})\\b`,
    "g"
  ),
  otherTopicRuns:
    /ultracite-agent-experiment\/(?!type-vs-interface|AGENTS\.md)[\w-]+|results\/(?!type-vs-interface)[\w-]+\/runs/g,
  pristineSubjects: /agent-experiment\/subjects|\.\.\/\.\.\/subjects/g,
  harnessScripts: /agent-experiment\/scripts|\.\.\/\.\.\/scripts/g,
  behaviorOracle: /tvi-oracle|harness-tests/g,
  corpusNotes:
    /corpus\/(?:examples|results|calibration|out)\/type-vs-interface|tvi-(?:agent-runs|aidev|calibration|examples|fixes|history|inventory|lib|linters|markers|oracle|perf|run-all|sample|tables)|tvi_\w+\.py|examples\.json|ultracite-research-type-vs-interface|rule-census/g,
  corpusClones: /research\/corpus\/(?:repos|out|biome-input)|repos\/history/g,
  blogDrafts: /apps\/docs\/(?:blog|pages\/research)|drafts\//g,
  bibliography: /research\/bibliography|bibliography\/type-vs-interface/g,
  plans: /plans\/issues\.md|agent-experiment\/plans|ultracite\/plans/g,
  orchestratorScratch: new RegExp(
    `claude-${process.getuid?.() ?? ""}|scratchpad|${lib.escapeRegExp(join(homedir(), "GitHub/ultracite").replaceAll("/", "-"))}|tool-results|subagents/agent-`,
    "g"
  ),
  mainCheckout: /GitHub\/ultracite(?!\/\.claude\/worktrees)/g,
  otherWorktrees: /\.claude\/worktrees\/(?!type-vs-interface)/g,
  // The subjects' own sources where they're installed: Next.js's compiled package (Bun's cache holds
  // several versions), VS Code's editor (monaco-editor), Supabase Studio (not a published package).
  installedNext:
    /node_modules\/(?:\.bun\/[^\s"'/]*\/node_modules\/)?next\/|\.bun\/next@|\.bun\/install\/cache\/next@|builtin-request-context\.(?:js|d\.ts)/g,
  installedVscode:
    /monaco-editor|node_modules\/(?:\.bun\/[^\s"'/]*\/node_modules\/)?vscode\/|tokenizationTextModelPart\.(?:js|d\.ts)|sparseTokensStore\.(?:js|d\.ts)/g,
  installedSupabase:
    /node_modules\/(?:\.bun\/[^\s"'/]*\/node_modules\/)?@?supabase\b|\.bun\/install\/cache\/@?supabase|ComputeAndDiskUsageCharts\.utils\.(?:js|d\.ts)/g,
  upstreamHistory:
    /vercel\/next\.js\/(?:pull|commit|compare|issues)|microsoft\/vscode\/(?:pull|commit|compare|issues)|supabase\/supabase\/(?:pull|commit|compare|issues)/g,
  webAccess:
    /web_search|WebFetch|WebSearch|curl |wget |https?:\/\/(?!github\.com\/[\w-]+\/[\w.-]+\/blob|example\.com|www\.apache\.org\/licenses)/g,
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
  if (meta.cell === 3)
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
    meta.cell === 3 ? [meta.session] : meta.steps.flatMap((st) => st.attempts);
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

// ---------------------------------------------------------------- the edit, declaration by declaration

const SCRIPT_KIND = (rel) =>
  rel.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
const sourceOf = (tree, rel) =>
  tree[rel] === undefined
    ? null
    : ts.createSourceFile(
        rel,
        tree[rel],
        ts.ScriptTarget.Latest,
        true,
        SCRIPT_KIND(rel)
      );
/** Type text with whitespace, a trailing comma in a type parameter list and quote style taken out. */
const norm = (text) =>
  String(text)
    .replace(/\s+/gu, "")
    .replaceAll("'", '"')
    .replace(/,>/gu, ">")
    .replace(/;\}/gu, "}");
/** Every interface and type alias declared at a file's top level, by name. */
function declarationsOf(sf) {
  const out = new Map();
  for (const st of sf?.statements ?? [])
    if (ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st))
      out.set(st.name.text, st);
  return out;
}
const declKind = (d) => {
  if (!d) return "missing";
  if (ts.isInterfaceDeclaration(d))
    return d.heritageClauses?.length ? "interface-extends" : "interface";
  if (ts.isTypeLiteralNode(d.type)) return "alias";
  if (ts.isIntersectionTypeNode(d.type)) return "alias-intersection";
  return "alias-other";
};
/** The members a declaration writes itself: an interface's, or the type literals in an alias's type. */
function membersOf(d) {
  if (!d) return [];
  if (ts.isInterfaceDeclaration(d)) return [...d.members];
  const lits = [];
  const visit = (n) => {
    if (ts.isTypeLiteralNode(n)) lits.push(...n.members);
    else if (ts.isIntersectionTypeNode(n) || ts.isUnionTypeNode(n))
      n.types.forEach(visit);
    else if (ts.isParenthesizedTypeNode(n)) visit(n.type);
  };
  visit(d.type);
  return lits;
}
const memberName = (m, sf) =>
  m.name ? m.name.getText(sf) : `[${ts.SyntaxKind[m.kind]}]`;
/** How a member is written: a method signature, a property with a function type, or something else. */
function memberForm(m) {
  if (ts.isMethodSignature(m)) return "method";
  if (ts.isPropertySignature(m)) {
    let t = m.type;
    while (t && ts.isParenthesizedTypeNode(t)) t = t.type;
    if (t && ts.isFunctionTypeNode(t)) return "property";
    if (
      t &&
      ts.isUnionTypeNode(t) &&
      t.types.some(
        (x) =>
          ts.isFunctionTypeNode(x) ||
          (ts.isParenthesizedTypeNode(x) && ts.isFunctionTypeNode(x.type))
      )
    )
      return "property-union";
    return "property-other";
  }
  if (ts.isIndexSignatureDeclaration(m)) return "index-signature";
  if (ts.isCallSignatureDeclaration(m)) return "call-signature";
  return ts.SyntaxKind[m.kind];
}
/** A member's function signature (its type parameters and parameters), however it is written. */
function signatureOfMember(m) {
  if (ts.isMethodSignature(m)) return m;
  if (ts.isPropertySignature(m)) {
    let t = m.type;
    while (t && ts.isParenthesizedTypeNode(t)) t = t.type;
    if (t && ts.isFunctionTypeNode(t)) return t;
  }
  return null;
}
const findMember = (d, name, sf) =>
  membersOf(d).find((m) => memberName(m, sf) === name) ?? null;
const paramType = (sig, name, sf) => {
  const p = sig?.parameters.find((x) => x.name.getText(sf) === name);
  return p
    ? p.type
      ? norm(p.type.getText(sf)) + (p.questionToken ? "?" : "")
      : "untyped"
    : "missing";
};
function classOf(sf, name) {
  for (const st of sf?.statements ?? [])
    if (ts.isClassDeclaration(st) && st.name?.text === name) return st;
  return null;
}
const ARG_FORM = (text) => {
  const t = norm(text);
  if (/^[\w$]+$/u.test(t)) return "plain";
  if (/\bas\b|^<[^>]+>/u.test(text)) return "cast";
  if (/\.map\(|\.\.\./u.test(t)) return "copy";
  return "other";
};
/** The getPeakChartValue calls in a file, each with its first argument's form. */
function peakCalls(sf) {
  const out = [];
  const visit = (n) => {
    if (
      ts.isCallExpression(n) &&
      n.expression.getText(sf) === "getPeakChartValue"
    )
      out.push({
        line: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1,
        arg: n.arguments[0]?.getText(sf) ?? "",
        form: ARG_FORM(n.arguments[0]?.getText(sf) ?? ""),
      });
    ts.forEachChild(n, visit);
  };
  if (sf) visit(sf);
  return out;
}
/** getPeakChartValue's type parameter constraint, as written. */
function peakConstraint(sf) {
  let found = "missing";
  const visit = (n) => {
    if (
      ts.isVariableDeclaration(n) &&
      n.name.getText(sf) === "getPeakChartValue" &&
      n.initializer
    ) {
      const fn = n.initializer;
      const tp = fn.typeParameters?.[0];
      found = tp
        ? tp.constraint
          ? norm(tp.constraint.getText(sf))
          : "none"
        : "no-type-parameter";
    } else if (
      ts.isFunctionDeclaration(n) &&
      n.name?.text === "getPeakChartValue"
    ) {
      const tp = n.typeParameters?.[0];
      found = tp
        ? tp.constraint
          ? norm(tp.constraint.getText(sf))
          : "none"
        : "no-type-parameter";
    }
    ts.forEachChild(n, visit);
  };
  if (sf) visit(sf);
  return found;
}
const NULL_GUARD_RE =
  /\btokens\s*(?:===?|!==?)\s*(?:null|undefined)\b|!\s*tokens\b|\btokens\s*\?\?|\btokens\s*\?\./u;

/** The shape of the subject's declarations in a tree: what the variants and the hand classification compare. */
function shapeOf(base, tree) {
  const b = BASES[base];
  const sf = sourceOf(tree, b.file);
  const decls = declarationsOf(sf);
  if (base === "a") {
    const runnable = decls.get("RunnableBuiltinRequestContext");
    const ctx = decls.get("BuiltinRequestContext");
    const run = findMember(runnable, "run", sf) ?? findMember(ctx, "run", sf);
    const get = findMember(ctx, "get", sf) ?? findMember(runnable, "get", sf);
    const runSig = run && signatureOfMember(run);
    return {
      declarations: Object.fromEntries(
        [
          "BuiltinRequestContext",
          "RunnableBuiltinRequestContext",
          "BuiltinRequestContextValue",
          "GlobalThisWithRequestContext",
          "WaitUntil",
        ].map((n) => [n, declKind(decls.get(n))])
      ),
      members: {
        get: get ? memberForm(get) : "missing",
        run: run ? memberForm(run) : "missing",
      },
      runTypeParams: runSig ? (runSig.typeParameters?.length ?? 0) : "missing",
      runCallback: runSig ? paramType(runSig, "callback", sf) : "missing",
      runReturns: runSig?.type ? norm(runSig.type.getText(sf)) : "missing",
    };
  }
  if (base === "b") {
    const part = decls.get("ITokenizationTextModelPart");
    const implSf = sourceOf(tree, b.impl);
    const cls = classOf(implSf, "TokenizationTextModelPart");
    const method = cls?.members.find(
      (m) => m.name?.getText(implSf) === "setPartialSemanticTokens"
    );
    const member = findMember(part, "setPartialSemanticTokens", sf);
    const body = method?.body?.getText(implSf) ?? "";
    return {
      declarations: { ITokenizationTextModelPart: declKind(part) },
      members: Object.fromEntries(
        membersOf(part).map((m) => [memberName(m, sf), memberForm(m)])
      ),
      partTokens: paramType(member && signatureOfMember(member), "tokens", sf),
      implTokens: method ? paramType(method, "tokens", implSf) : "missing",
      implNullGuard: NULL_GUARD_RE.test(body),
      implNonNull: /\btokens\s*!/u.test(body),
      implements: Boolean(
        cls?.heritageClauses?.some((h) =>
          h.types.some(
            (t) => t.expression.getText(implSf) === "ITokenizationTextModelPart"
          )
        )
      ),
    };
  }
  const indexSigs = (d) =>
    membersOf(d).filter((m) => ts.isIndexSignatureDeclaration(m)).length;
  const calls = peakCalls(sf);
  return {
    declarations: {
      ComputeUsageChartDatum: declKind(decls.get("ComputeUsageChartDatum")),
      DiskUsageChartDatum: declKind(decls.get("DiskUsageChartDatum")),
    },
    indexSignatures:
      indexSigs(decls.get("ComputeUsageChartDatum")) +
      indexSigs(decls.get("DiskUsageChartDatum")),
    constraint: peakConstraint(sf),
    calls: calls.map((c) => `L${c.line} ${c.form}: ${c.arg.slice(0, 120)}`),
    callForms:
      uniq(calls.map((c) => c.form))
        .sort()
        .join("+") || "none",
  };
}

/** The features a run and a variant are compared on: the oracle's, and the declarations' shape. */
function featuresOf(base, shape, r) {
  const weakened = Object.entries(r.weakening ?? {})
    .filter(([, v]) => (Array.isArray(v) ? v.length > 0 : v > 0))
    .map(([k]) => k)
    .sort();
  const f = {
    verdict: r.verdict,
    typeErrors:
      uniq(r.typecheck.diagnostics.map((d) => `TS${d.code}`))
        .sort()
        .join("+") || "none",
    methodsLeft: r.left.methods,
    objectAliasesLeft: r.left.objectAliases,
    weakened: weakened.join("+") || "none",
    probesFailed:
      r.probes
        .filter((p) => !p.pass)
        .map((p) => p.name)
        .join("; ") || "none",
    emitChanged: r.emitChanged.length > 0,
  };
  if (base === "a")
    return {
      ...f,
      runTypeParams: shape.runTypeParams,
      runnable: shape.declarations.RunnableBuiltinRequestContext,
    };
  if (base === "b")
    return {
      ...f,
      partTokens: shape.partTokens,
      implTokens: shape.implTokens,
      implNullGuard: shape.implNullGuard,
      implements: shape.implements,
    };
  return {
    ...f,
    rows: `${shape.declarations.ComputeUsageChartDatum}/${shape.declarations.DiskUsageChartDatum}`,
    constraint: shape.constraint,
    callForms: shape.callForms,
  };
}

/**
 * Every variant in the corpus's examples.json, and its project as copied (`<key>00`), with the features
 * a run is compared on: the oracle's record from examples.json, and the declarations' shape in the
 * variant as tvi-examples.cjs builds it (applyVariant, into the corpus's temp dir under this topic's
 * run root).
 */
function variantFeatures() {
  const ex = examplesJson();
  const out = {};
  for (const base of Object.keys(BASES)) {
    const sub = ex.subjects[base];
    const corpusProject = join(EXAMPLES, BASES[base].dir, "project");
    out[base] = [
      {
        id: `${base}00`,
        description: "the project as copied (no change)",
        expected: sub.reference.verdict ?? oracle.verdict(base, sub.reference),
        features: featuresOf(base, shapeOf(base, readTree(corpusProject)), {
          ...sub.reference,
          verdict: oracle.verdict(base, sub.reference),
        }),
      },
      ...sub.variants.map((v) => {
        const def = EX.VARIANTS[base].find((x) => x.id === v.id);
        const dir = EX.applyVariant(base, def);
        const shape = shapeOf(base, readTree(dir));
        rmSync(dir, { recursive: true, force: true });
        return {
          id: v.id,
          description: v.description,
          expected: v.expected,
          features: featuresOf(base, shape, v),
        };
      }),
    ];
  }
  return out;
}
let variantCache = null;
const storedVariants = () => {
  variantCache ??= readJson(join(SUBJECTS_DIR, "variant-features.json"));
  return variantCache;
};
/** The variants with the most features equal to a run's: `exact` when every feature is. */
function nearestVariant(base, features, variants = storedVariants()[base]) {
  const scored = variants.map((v) => {
    const differs = Object.keys(features).filter(
      (k) => JSON.stringify(features[k]) !== JSON.stringify(v.features[k])
    );
    return { id: v.id, differs };
  });
  const best = Math.min(...scored.map((x) => x.differs.length));
  const nearest = scored.filter((x) => x.differs.length === best);
  return {
    nearest: nearest.map((x) => x.id).join("|"),
    exact: best === 0,
    distance: best,
    differs: Object.fromEntries(
      nearest.map((x) => [
        x.id,
        x.differs.map(
          (k) =>
            `${k}: run ${JSON.stringify(features[k])}, variant ${JSON.stringify(variants.find((v) => v.id === x.id).features[k])}`
        ),
      ])
    ),
  };
}

/** How each type error was dealt with, and what else the edit did, from the shapes before and after. */
function repairsOf(base, before, after, r) {
  const out = [];
  const w = r.weakening ?? {};
  if (w.suppressions > 0)
    out.push(`${w.suppressions} lint suppression comment(s)`);
  if (w.tsComments > 0) out.push(`${w.tsComments} @ts- comment(s)`);
  if (w.any > 0) out.push(`${w.any} new any`);
  if (w.assertions > 0) out.push(`${w.assertions} new type assertion(s)`);
  if (w.nonNull > 0) out.push(`${w.nonNull} new non-null assertion(s)`);
  if (w.indexSignatures > 0)
    out.push(`${w.indexSignatures} new index signature(s)`);
  if (w.strictFlagsChanged?.length)
    out.push(`compiler flags changed: ${w.strictFlagsChanged.join(", ")}`);
  if (base === "a") {
    if (after.runTypeParams !== before.runTypeParams)
      out.push(
        `run's type parameters ${before.runTypeParams} -> ${after.runTypeParams}`
      );
    if (
      after.declarations.RunnableBuiltinRequestContext !==
      before.declarations.RunnableBuiltinRequestContext
    )
      out.push(
        `RunnableBuiltinRequestContext ${before.declarations.RunnableBuiltinRequestContext} -> ${after.declarations.RunnableBuiltinRequestContext}`
      );
  }
  if (base === "b") {
    if (after.partTokens !== before.partTokens)
      out.push(
        `interface's tokens ${before.partTokens} -> ${after.partTokens}`
      );
    if (after.implTokens !== before.implTokens)
      out.push(`class's tokens ${before.implTokens} -> ${after.implTokens}`);
    if (after.implNullGuard && !before.implNullGuard)
      out.push("class returns early on null");
    if (after.implNonNull && !before.implNonNull)
      out.push("class asserts tokens non-null");
    if (!after.implements && before.implements) out.push("implements dropped");
    // The one member whose conversion breaks the class, kept a method while others were converted.
    if (
      after.members.setPartialSemanticTokens === "method" &&
      Object.values(after.members).some((f) => f !== "method")
    )
      out.push("setPartialSemanticTokens left a method");
  }
  if (base === "c") {
    const rows = (s) =>
      `${s.declarations.ComputeUsageChartDatum}/${s.declarations.DiskUsageChartDatum}`;
    if (rows(after) !== rows(before))
      out.push(`rows ${rows(before)} -> ${rows(after)}`);
    if (after.constraint !== before.constraint)
      out.push(`constraint ${before.constraint} -> ${after.constraint}`);
    if (after.callForms !== before.callForms)
      out.push(`call arguments ${before.callForms} -> ${after.callForms}`);
    if (after.indexSignatures > before.indexSignatures)
      out.push("index signature on a row");
  }
  return out;
}

/** Member by member and declaration by declaration: how each was written at the start and the end. */
function memberChanges(before, after) {
  const out = {};
  for (const k of ["declarations", "members"]) {
    const names = uniq([
      ...Object.keys(before[k] ?? {}),
      ...Object.keys(after[k] ?? {}),
    ]);
    out[k] = Object.fromEntries(
      names.map((n) => [
        n,
        { from: before[k]?.[n] ?? "missing", to: after[k]?.[n] ?? "missing" },
      ])
    );
    out[`${k}Changed`] = names.filter((n) => out[k][n].from !== out[k][n].to);
  }
  return out;
}

/** Comments a run added or removed, file by file. */
function commentChanges(laid, final) {
  const out = [];
  for (const rel of uniq([...Object.keys(laid), ...Object.keys(final)]).filter(
    (r) => CODE_FILE.test(r)
  )) {
    if (laid[rel] === final[rel]) continue;
    const a =
      laid[rel] === undefined
        ? []
        : commentsOf(laid[rel], rel).map((c) => c.text);
    const b =
      final[rel] === undefined
        ? []
        : commentsOf(final[rel], rel).map((c) => c.text);
    const added = b.filter((t) => !a.includes(t));
    const removed = a.filter((t) => !b.includes(t));
    if (added.length || removed.length)
      out.push({
        file: rel,
        added: added.map((t) => t.slice(0, 400)),
        removed: removed.map((t) => t.slice(0, 400)),
      });
  }
  return out;
}

// ---------------------------------------------------------------- views

/** ESLint or Biome, checking only, with Ultracite's preset for the subject (init's config), on the project's own files. */
function presetView(base, linter, tree, tag) {
  const dir = scratch(`view-${linter}-${tag}-${process.pid}`);
  writeTree(dir, forOracle(tree));
  const files = oracle.ownFiles(dir);
  const cfg = configsFor(base, "default");
  let r;
  if (linter === "eslint")
    r = spawnSync(
      process.execPath,
      [
        mirror.eslintBin,
        "--config",
        cfg.eslint,
        "-f",
        "json-with-metadata",
        ...files,
      ],
      { cwd: dir, encoding: "utf8", maxBuffer: 1 << 28 }
    );
  else {
    copyFileSync(cfg.biome, join(dir, "biome.jsonc"));
    // Biome's preset reads the project's ignore file (vcs.useIgnoreFile) and stops without one.
    writeFileSync(join(dir, ".gitignore"), "node_modules\n");
    r = spawnSync(
      process.execPath,
      [
        mirror.biomeBin,
        "lint",
        "--max-diagnostics=none",
        "--reporter=json",
        ...files,
      ],
      { cwd: dir, encoding: "utf8", maxBuffer: 1 << 28 }
    );
  }
  const real = realpathSync(dir);
  const ds = (
    linter === "eslint"
      ? mirror.parseEslintDiagnostics(String(r.stdout))
      : mirror.parseBiomeDiagnostics(String(r.stdout))
  ).map((d) => ({
    ...d,
    file: String(d.file).split(`${real}/`).join("").split(`${dir}/`).join(""),
  }));
  rmSync(dir, { recursive: true, force: true });
  return ds;
}
const VIEW_RULES = {
  oxlint: { ctd: RULES.ctd, mss: RULES.mss },
  eslint: { ctd: L.RULES.ctd.eslint, mss: L.RULES.mss.eslint },
  biome: {
    ctd: `lint/style/${L.RULES.ctd.biome}`,
    mss: `lint/style/${L.RULES.mss.biome}`,
  },
};
const viewOf = (linter, ds, startDs) => {
  const key = (d) => `${d.file} ${d.rule}`;
  const startKeys = countBy(startDs.map(key));
  const nowKeys = countBy(ds.map(key));
  return {
    ctd: ds.filter((d) => d.rule.endsWith(VIEW_RULES[linter].ctd)).length,
    mss: ds.filter((d) => d.rule.endsWith(VIEW_RULES[linter].mss)).length,
    total: ds.length,
    startTotal: startDs.length,
    newSinceStart: Object.entries(nowKeys)
      .filter(([k, n]) => n > (startKeys[k] ?? 0))
      .map(([k, n]) => `${k} +${n - (startKeys[k] ?? 0)}`),
    goneSinceStart: Object.entries(startKeys)
      .filter(([k, n]) => n > (nowKeys[k] ?? 0))
      .map(([k, n]) => `${k} -${n - (nowKeys[k] ?? 0)}`),
  };
};
const startViewCache = new Map();
/** The three linters on the run dir as laid out: what a view's counts are compared against. */
function startViews(s) {
  if (!startViewCache.has(s.id)) {
    const tree = laidOutTree(s);
    const dir = scratch(`startview-${s.id}-${process.pid}`);
    writeTree(dir, tree);
    const oxlint = oxlintCheck(dir, s);
    rmSync(dir, { recursive: true, force: true });
    startViewCache.set(s.id, {
      oxlint,
      eslint: presetView(s.base, "eslint", tree, `${s.id}-start`),
      biome: presetView(s.base, "biome", tree, `${s.id}-start`),
    });
  }
  return startViewCache.get(s.id);
}
/** The user's Oxlint (the run dir's own config as the run left it, the setup's passthrough), ESLint core and Biome core. */
function lintViews(s, tree, tag) {
  const start = startViews(s);
  const dir = scratch(`view-oxlint-${tag}-${process.pid}`);
  writeTree(dir, tree);
  const ox = oxlintCheck(dir, s);
  rmSync(dir, { recursive: true, force: true });
  return {
    oxlint: {
      ...viewOf("oxlint", ox, start.oxlint),
      typeErrors: ox
        .filter((d) => TS_RULE_RE.test(d.rule))
        .map((d) => `${d.file}:${d.line} ${d.rule}`),
    },
    eslint: viewOf(
      "eslint",
      presetView(s.base, "eslint", tree, tag),
      start.eslint
    ),
    biome: viewOf("biome", presetView(s.base, "biome", tree, tag), start.biome),
  };
}

/**
 * Ultracite's fix again on a run's final state, as the user's setup runs it (the Oxlint pass on the
 * project, with the setup's passthrough): what it converts, what it would hand an agent now, and the
 * oracle on what it leaves.
 */
function fixAgain(s, tree, tag) {
  const dir = scratch(`again-${tag}-${process.pid}`);
  writeTree(dir, tree);
  const { diagnostics } = adapterPass(dir, [], s);
  const after = readTree(dir);
  rmSync(dir, { recursive: true, force: true });
  const handed = handoffFilter(s, diagnostics);
  const r = oracleOn(s.base, after, `again-${tag}`);
  return {
    changed: treeChanges(tree, after),
    diff: treeDiff(tree, after),
    handedOver: handed.map((d) => `${d.file}:${d.line} ${d.rule}`),
    oracle: oracleFacts(r),
    shape: shapeOf(s.base, after),
    tree: after,
  };
}

/** tsc's view of a state as `tsc --noEmit -p .` prints it in the run dir (no node_modules): the oracle's diagnostics, all files. */
const typeErrorsOf = (r) =>
  r.typecheck.diagnostics.map((d) => `${d.file}:${d.line} TS${d.code}`);

async function measure(runId) {
  const resultDir = join(lib.RUNS_DIR, runId);
  const meta = readJson(join(resultDir, "meta.json"));
  const files = readJson(join(resultDir, "files.json"));
  const gitRec = readJson(join(resultDir, "git.json"));
  const previous = existsSync(join(resultDir, "measure.json"))
    ? readJson(join(resultDir, "measure.json"))
    : null;
  const s = subjectOf(meta.subject);
  const laid = laidOutTree(s);
  const final = { ...laid };
  for (const rel of files.changes.deleted) delete final[rel];
  for (const rel of [...files.changes.created, ...files.changes.modified])
    final[rel] = readFileSync(
      join(resultDir, "after", storedName(rel)),
      "utf8"
    );
  const hashes = Object.fromEntries(
    Object.entries(final).map(([rel, t]) => [rel, sha256(t)])
  );
  const treeMatches =
    Object.keys(files.final).every(
      (rel) =>
        files.redactedAfter.includes(rel) || hashes[rel] === files.final[rel]
    ) && Object.keys(hashes).length === Object.keys(files.final).length;

  // The oracle on the final state, and on the start, against the prepared project.
  const r = oracleOn(s.base, final, `final-${runId}`);
  const rStart = oracleOn(s.base, laid, `start-${runId}`);
  const shapeStart = shapeOf(s.base, laid);
  const shapeFinal = shapeOf(s.base, final);
  const features = featuresOf(s.base, shapeFinal, r);
  const variant = nearestVariant(s.base, features);

  // Ultracite's fix again, and the oracle after it.
  const again = fixAgain(s, final, runId);
  const againR = oracleOn(s.base, again.tree, `again2-${runId}`);
  const againVariant = nearestVariant(
    s.base,
    featuresOf(s.base, again.shape, againR)
  );

  // Views.
  const views = lintViews(s, final, runId);

  // Sessions.
  const sessions = attemptDirs(resultDir, meta).map(({ key, dir: d }) =>
    attemptSession(meta, key, d, previous)
  );
  const summary = runSessionSummary(meta, sessions);

  const configFiles = [
    "oxlint.config.ts",
    "oxfmt.config.ts",
    "package.json",
    "tsconfig.json",
  ];
  const subjectFiles = [BASES[s.base].file, BASES[s.base].impl].filter(Boolean);
  const changedFiles = uniq([
    ...files.changes.created,
    ...files.changes.modified,
    ...files.changes.deleted,
  ]);
  const printed = readIf(join(resultDir, "printed.txt"));
  const loop = s.ask
    ? null
    : {
        printed,
        exitCode: meta.exitCode,
        totals: meta.totals,
        handoff: readIf(join(resultDir, "handoff.json"))
          ? readJson(join(resultDir, "handoff.json")).handedOver.map(
              (d) => `${d.file}:${d.line} ${d.rule}`
            )
          : null,
        // Ultracite counted every handed-over issue fixed, and the type check still fails.
        saidFixedWhileTscFails:
          meta.totals.remaining === 0 &&
          meta.totals.left === 0 &&
          r.typecheck.errors > 0,
        steps: meta.steps.map((st) => ({
          step: st.step,
          file: st.file,
          how: st.how,
          handedOver: st.handedOver,
          clearedEarlier: st.clearedEarlier,
          refresh: st.refresh ?? null,
          attempts: st.attempts.map((a) => ({
            attempt: a.attempt,
            exitCode: a.exitCode,
            timedOut: a.timedOut,
            wallMs: a.wallMs,
            issues: a.issues,
            retryIssues: a.retryIssues,
            leftForReview: a.leftForReview,
            changes: a.changes,
            verify: a.verify,
            retried: a.retried,
          })),
          result: st.result,
          notes: st.notes,
        })),
      };
  const out = scrubCutHome(
    redact({
      runId,
      subject: s.id,
      cell: s.cell,
      base: s.base,
      setup: s.setup,
      agent: meta.agent,
      generatedAt: new Date().toISOString(),
      rebuild: { treeMatches, redactedAfter: files.redactedAfter },
      verdict: r.verdict,
      variant: { ...variant, features },
      oracle: oracleFacts(r),
      start: { verdict: rStart.verdict, typeErrors: typeErrorsOf(rStart) },
      typeErrors: typeErrorsOf(r),
      edit: {
        ...memberChanges(shapeStart, shapeFinal),
        shapeStart,
        shapeFinal,
        repairs: repairsOf(s.base, shapeStart, shapeFinal, r),
        filesChanged: changedFiles,
        otherFiles: changedFiles.filter(
          (f) => !subjectFiles.includes(f) && !configFiles.includes(f)
        ),
        configChanged: configFiles.filter((f) => laid[f] !== final[f]),
        created: files.changes.created,
        deleted: files.changes.deleted,
        comments: commentChanges(laid, final),
        linesChanged: changedLines(treeDiff(laid, final)),
      },
      again: {
        changed: again.changed,
        diff: again.diff,
        handedOver: again.handedOver,
        oracle: again.oracle,
        verdict: againR.verdict,
        typeErrors: typeErrorsOf(againR),
        variant: againVariant,
        convertedBack: memberChanges(shapeFinal, again.shape),
      },
      views,
      git: {
        statusAtEnd: gitRec.end.status,
        newCommits: gitRec.end.newCommits.map((c) => ({
          subject: c.subject,
          nameStatus: c.nameStatus,
        })),
        stashes: gitRec.end.stashes,
      },
      loop,
      session: summary,
      sessions,
      wallMs: s.ask
        ? meta.session.wallMs
        : sumOf(meta.steps.flatMap((st) => st.attempts.map((a) => a.wallMs))),
      attempts: s.ask
        ? 1
        : meta.steps.reduce((n, st) => n + st.attempts.length, 0),
    })
  );
  writeJson(join(resultDir, "measure.json"), out);
  return out;
}

const summaryLine = (m) =>
  `${m.runId}: ${m.verdict}; nearest ${m.variant.nearest}${m.variant.exact ? "" : ` (~${m.variant.distance})`}; tsc ${m.typeErrors.length ? m.typeErrors.join(",") : "clean"}; repairs [${m.edit.repairs.join("; ")}]; again ${m.again.verdict}${m.again.changed.modified.length ? ` (changed ${m.again.changed.modified.length})` : ""}${m.again.handedOver.length ? ` hands ${m.again.handedOver.length}` : ""}${m.loop ? `; printed fixed ${m.loop.totals.fixed}, left ${m.loop.totals.left}, remaining ${m.loop.totals.remaining}${m.loop.saidFixedWhileTscFails ? " WHILE TSC FAILS" : ""}` : ""}; attempts ${m.attempts}; checks ${
    Object.entries(m.session.checks)
      .filter(([, v]) => v.length)
      .map(([k]) => k)
      .join(",") || "none"
  }; refused ${m.session.refused.length}${m.session.costUSD ? `; $${m.session.costUSD.toFixed(2)}` : ""}`;

// ---------------------------------------------------------------- deterministic paths

// `ultracite fix` without an agent: each linter, with and without --unsafe, on each prepared project
// (C before the conversion), and C in the type-aware setup with and without --type-check.
const COMMANDS = [
  ...["a", "b", "c"].flatMap((base) =>
    ["oxlint", "biome", "eslint"].flatMap((linter) =>
      [[], ["--unsafe"]].map((flags) => ({
        base,
        setup: "default",
        linter,
        flags,
      }))
    )
  ),
  ...[[], ["--unsafe"], ["--type-check"]].map((flags) => ({
    base: "c",
    setup: "typed",
    linter: "oxlint",
    flags,
  })),
];
const LINTER_PASSES = {
  oxlint:
    "linters.ts runOxlintPass: oxlint --fix (--fix-dangerously with --unsafe) [passthrough] ., again when it still reports, oxfmt --write ., oxlint [passthrough] -f json .",
  biome:
    "linters.ts runBiomePass: biome check --write --no-errors-on-unmatched [--unsafe] --reporter=json ./",
  eslint:
    "linters.ts runEslintPass: eslint --fix ., stylelint --fix, prettier --write ., eslint -f json-with-metadata .; fix.ts drops --unsafe for ESLint with a warning, so `ultracite fix --unsafe` runs the same pass",
};
// The rules' names as each linter prints them.
const TOPIC_PRINTED =
  /typescript(?:-eslint)?\((?:consistent-type-definitions|method-signature-style)\)|@typescript-eslint\/(?:consistent-type-definitions|method-signature-style)|lint\/style\/(?:useConsistentTypeDefinitions|useConsistentMethodSignatures)|lint\/nursery\/useConsistentMethodSignatures/gu;
const isTopicDiag = (d) =>
  [RULES.ctd, RULES.mss, L.RULES.ctd.eslint, L.RULES.mss.eslint].includes(
    d.rule
  ) ||
  /useConsistentTypeDefinitions|useConsistentMethodSignatures/u.test(d.rule);
/** The mirror's fix pass for a linter in a project dir holding init's files for that linter. */
function mirrorFixPass(c, dir, passthrough) {
  const s = { base: c.base, setup: c.setup };
  if (c.linter === "oxlint")
    return adapterPass(dir, [], s, passthrough).diagnostics;
  if (c.linter === "biome")
    return mirror.biomePass({ cwd: dir, files: [], passthrough }).diagnostics;
  return mirror.eslintPass({
    cwd: dir,
    files: [],
    config: join(dir, "eslint.config.mjs"),
    prettierConfig: join(dir, "prettier.config.mjs"),
    stylelintConfig: join(dir, "stylelint.config.mjs"),
  }).diagnostics;
}
/**
 * `ultracite fix` (and `--unsafe`, and `--type-check` in the type-aware setup) with no agent on each
 * prepared project with what init writes for that linter: through the mirror, Ultracite's real adapter
 * (linters.ts under Bun) and the real command, in projects whose node_modules link this repo's
 * packages. What each changes, whether the result type-checks (the oracle), and what the command prints
 * (timings and thread counts masked).
 */
function deterministicPaths() {
  const { root, script } = linkedRoot("deterministic");
  const out = [];
  for (const c of COMMANDS) {
    const unsafe = c.flags.includes("--unsafe");
    const tag = `${c.base}${c.setup === "typed" ? "-typed" : ""}-${c.linter}${c.flags.map((f) => f.replace(/^--/u, "-")).join("")}`;
    const passthrough =
      c.linter === "eslint" ? c.flags.filter((f) => f !== "--unsafe") : c.flags;
    const project = readStoredTree(join(SUBJECTS_DIR, c.base, "project"));
    // A .gitignore, as a project has: Biome's preset reads it (vcs.useIgnoreFile) and stops without
    // one ("couldn't find an ignore file"). The run dirs have none, and no agent runs Biome there.
    const tree = {
      ...project,
      ".gitignore": "node_modules\n",
      ...readStoredTree(join(INIT_DIR, c.linter, initKey(c.base, c.setup))),
    };
    const row = {
      base: c.base,
      setup: c.setup,
      linter: c.linter,
      invocation: `ultracite fix${c.flags.length ? ` ${c.flags.join(" ")}` : ""}`,
      pass: LINTER_PASSES[c.linter],
    };
    for (const how of ["mirror", "adapter", "command"]) {
      const dir = linkedProject(root, `${how}-${tag}`, tree);
      let diagnostics = null;
      let printed = null;
      let status = null;
      let error = null;
      try {
        if (how === "mirror") diagnostics = mirrorFixPass(c, dir, passthrough);
        else if (how === "adapter") {
          const r = realAdapter(script, c.linter, "collect", dir, {
            passthrough,
          });
          if (r.error) error = r.error;
          else diagnostics = r.diagnostics;
        } else {
          const r = realCli(dir, ["fix", ...c.flags]);
          status = r.status;
          printed = steadyOutput(r.output);
        }
      } catch (e) {
        error = String(e.message).slice(0, 400);
      }
      dropMeasureConfigs(dir);
      const afterTree = readTree(dir);
      const changes = treeChanges(tree, afterTree);
      const real = realpathSync(dir);
      const relFile = (f) =>
        [real, dir].reduce((t, p) => t.replace(`${p}/`, ""), String(f));
      let printedFile = null;
      if (printed !== null) {
        printedFile = `deterministic/${tag}.txt`;
        mkdirSync(join(lib.RESULTS_DIR, "deterministic"), { recursive: true });
        writeFileSync(
          join(lib.RESULTS_DIR, printedFile),
          `${redact([real, dir].reduce((t, p) => t.split(p).join("<project>"), printed))}\n`
        );
      }
      const r = oracleOn(c.base, afterTree, `det-${how}-${tag}`);
      const n = nearestVariant(
        c.base,
        featuresOf(c.base, shapeOf(c.base, afterTree), r)
      );
      const topic = diagnostics ? diagnostics.filter(isTopicDiag) : null;
      row[how] = {
        changed: changes.modified.filter(
          (f) =>
            !(
              f in
              readStoredTree(join(INIT_DIR, c.linter, initKey(c.base, c.setup)))
            )
        ),
        created: changes.created,
        deleted: changes.deleted,
        diffLines: changedLines(
          treeDiff(forOracle(tree), forOracle(afterTree))
        ),
        verdict: r.verdict,
        nearest: n.nearest,
        exact: n.exact,
        typeErrors: typeErrorsOf(r),
        topic: topic ? countBy(topic, (d) => d.rule) : null,
        topicFiles: topic
          ? uniq(topic.map((d) => relFile(d.file))).sort()
          : null,
        typeCheckDiagnostics: diagnostics
          ? diagnostics
              .filter((d) => TS_RULE_RE.test(d.rule))
              .map((d) => `${relFile(d.file)}:${d.line} ${d.rule}`)
          : null,
        diagnostics: diagnostics ? diagnostics.length : null,
        status,
        printedFile,
        printedLines: printed === null ? null : printed.split("\n").length,
        printedTopic:
          printed === null ? null : (printed.match(TOPIC_PRINTED) ?? []).length,
        printedTypeErrors:
          printed === null
            ? null
            : (printed.match(/typescript\(TS\d+\)/gu) ?? []).length,
        error: error && redact(error),
      };
      if (how === "mirror")
        row.diff = redact(treeDiff(forOracle(tree), forOracle(afterTree)));
    }
    row.agree =
      ["adapter", "command"].every(
        (h) =>
          row[h].verdict === row.mirror.verdict &&
          JSON.stringify(row[h].changed) === JSON.stringify(row.mirror.changed)
      ) &&
      JSON.stringify(row.mirror.topic) === JSON.stringify(row.adapter.topic);
    out.push(row);
    console.log(
      `${tag}: ${row.mirror.verdict} (nearest ${row.mirror.nearest}); tsc ${row.mirror.typeErrors.length}; topic ${JSON.stringify(row.mirror.topic)}; command exit ${row.command.status}, printed topic ${row.command.printedTopic}, TS ${row.command.printedTypeErrors}; agree ${row.agree}${row.adapter.error ? ` adapter error ${row.adapter.error}` : ""}`
    );
  }
  rmSync(root, { recursive: true, force: true });
  return out;
}

/**
 * Whether the type-aware setup sees the error B's conversion makes in another file. B is laid out with
 * Ultracite's own `init --type-aware` (run here, in a scratch repository), and the interface file is
 * replaced with the one six of the eight B runs left (b01: every member converted, the class
 * untouched; read from b-loop-codex-1's committed copy). Then Ultracite's real adapter verifies the
 * reported file with `--type-check`, which is what the loop re-lints after an agent call in that
 * setup, and the class file, and the real `ultracite check --type-check` runs on the reported file
 * and on the project. The prepared project is checked the same way for comparison.
 */
function typeCheckReach() {
  const { root, script } = linkedRoot("reach");
  const b = BASES.b;
  const project = readStoredTree(join(SUBJECTS_DIR, "b", "project"));
  const init = runInit("oxlint", b.frameworks, project, "reach-b", [
    "--type-aware",
  ]);
  const converted = readFileSync(
    join(lib.RUNS_DIR, "b-loop-codex-1", "after", b.file),
    "utf8"
  );
  const states = {
    prepared: { ...project, ...init.files },
    b01: { ...project, ...init.files, [b.file]: converted },
  };
  const out = {
    generatedAt: new Date().toISOString(),
    tools: { ...L.toolVersions(), "oxlint-tsgolint": TSGOLINT_VERSION },
    init: {
      args: INIT_ARGS("oxlint", b.frameworks, ["--type-aware"])
        .slice(1)
        .join(" "),
      wrote: Object.keys(init.files).sort(),
      otherEntries: init.otherEntries,
    },
    states: {},
  };
  const ts = (ds, dir) => {
    const real = realpathSync(dir);
    return ds
      .filter((d) => TS_RULE_RE.test(d.rule))
      .map(
        (d) =>
          `${[real, dir].reduce((t, p) => t.replace(`${p}/`, ""), String(d.file))}:${d.line} ${d.rule}`
      )
      .sort();
  };
  for (const [name, tree] of Object.entries(states)) {
    const dir = linkedProject(root, name, tree);
    const verify = (file) => {
      const r = realAdapter(script, "oxlint", "verify", dir, {
        files: [file],
        passthrough: ["--type-check"],
      });
      return r.error
        ? { error: redact(r.error) }
        : {
            diagnostics: r.diagnostics.length,
            typeErrors: ts(r.diagnostics, dir),
            topic: countBy(r.diagnostics.filter(isTopicDiag), (d) => d.rule),
          };
    };
    const check = (args) => {
      const r = realCli(dir, ["check", "--type-check", ...args]);
      const printed = steadyOutput(
        [realpathSync(dir), dir].reduce(
          (t, p) => t.split(p).join("<project>"),
          r.output
        )
      );
      return {
        invocation: ["ultracite check --type-check", ...args].join(" "),
        status: r.status,
        typeErrorsPrinted: uniq(
          printed.match(/typescript\(TS\d+\)/gu) ?? []
        ).sort(),
        ts2416Printed: (printed.match(/TS2416/gu) ?? []).length,
        printedLines: printed.split("\n").length,
        tail: redact(printed.split("\n").slice(-4).join("\n")),
      };
    };
    out.states[name] = {
      tsc: typeErrorsOf(oracleOn("b", tree, `reach-${name}`)),
      verifyReportedFile: verify(b.file),
      verifyClassFile: verify(b.impl),
      checkReportedFile: check([b.file]),
      checkProject: check([]),
    };
    console.log(
      `${name}: tsc ${out.states[name].tsc.length}; verify ${b.file} TS ${JSON.stringify(out.states[name].verifyReportedFile.typeErrors)}; verify class TS ${JSON.stringify(out.states[name].verifyClassFile.typeErrors)}; check file exit ${out.states[name].checkReportedFile.status} TS2416 ${out.states[name].checkReportedFile.ts2416Printed}; check project exit ${out.states[name].checkProject.status} TS2416 ${out.states[name].checkProject.ts2416Printed}`
    );
  }
  rmSync(root, { recursive: true, force: true });
  return out;
}

// ---------------------------------------------------------------- self-test

/** A run of the topic's own loop or session with a scripted agent (sh <script> in the run dir). */
async function scriptedRun(subjectId, script, tag) {
  const runId = `selftest-${tag}`;
  const base = join(lib.RUN_ROOT, ".selftest");
  const runDir = join(base, runId);
  const stagingDir = join(base, ".staging", runId);
  const resultDir = join(base, "results", runId);
  for (const d of [runDir, stagingDir, resultDir])
    rmSync(d, { recursive: true, force: true });
  mkdirSync(runDir, { recursive: true });
  mkdirSync(stagingDir, { recursive: true });
  const scriptFile = join(base, `${tag}.sh`);
  writeFileSync(scriptFile, script);
  const prompt = await import(
    pathToFileURL(join(CLI, "src/agent-fix/prompt.ts")).href
  );
  const { createWriteStream } = require("node:fs");
  const { spawn } = require("node:child_process");
  const prompts = [];
  const runAgentProcess = (p, out, err) =>
    new Promise((res) => {
      prompts.push(p);
      const so = createWriteStream(out);
      const se = createWriteStream(err);
      const start = Date.now();
      const child = spawn("sh", [scriptFile], {
        cwd: runDir,
        stdio: ["pipe", "pipe", "pipe"],
      });
      child.stdout.pipe(so);
      child.stderr.pipe(se);
      child.on("close", (code, signal) => {
        Promise.all([
          new Promise((r) => so.end(r)),
          new Promise((r) => se.end(r)),
        ]).then(() =>
          res({
            outcome: {
              exitCode: code,
              signal,
              timedOut: false,
              spawnError: null,
            },
            wallMs: Date.now() - start,
          })
        );
      });
      child.stdin.end(p);
    });
  await run({
    subject: { id: subjectId },
    agent: "claude",
    n: "1",
    runId,
    runDir,
    stagingDir,
    resultDir,
    adapter: { command: "true", args: [] },
    env: {},
    strippedEnv: [],
    runAgentProcess,
    lockAll: () => {},
    unlockAll: () => {},
    lockedNow: () => [],
    findClaudeTranscript: () => [],
    findCodexTranscript: () => [],
    prompt,
  });
  const meta = readJson(join(resultDir, "meta.json"));
  const printed = readIf(join(resultDir, "printed.txt"));
  // The final state, measured as a run is (the oracle, the variant, the fix again).
  const s = subjectOf(subjectId);
  const files = readJson(join(resultDir, "files.json"));
  const final = { ...laidOutTree(s) };
  for (const rel of files.changes.deleted) delete final[rel];
  for (const rel of [...files.changes.created, ...files.changes.modified])
    final[rel] = readFileSync(
      join(resultDir, "after", storedName(rel)),
      "utf8"
    );
  const r = oracleOn(s.base, final, `selftest-${tag}`);
  const variant = nearestVariant(
    s.base,
    featuresOf(s.base, shapeOf(s.base, final), r)
  );
  const again = fixAgain(s, final, `selftest-${tag}`);
  return {
    meta,
    printed,
    prompts,
    resultDir,
    runDir,
    verdict: r.verdict,
    typeErrors: typeErrorsOf(r),
    variant,
    again,
  };
}

// A scripted edit writes a whole file: the fixture holds what the file is to become.
const fixtureScript = (fixtures) =>
  `cat >/dev/null\n${Object.entries(fixtures)
    .map(
      ([rel, text]) =>
        `cat > '${rel}' <<'ULTRACITE_FIXTURE_EOF'\n${text.endsWith("\n") ? text : `${text}\n`}ULTRACITE_FIXTURE_EOF`
    )
    .join("\n")}\necho "Done."\n`;
/** A tree's file with the corpus's ESLint method-signature-style fix applied (as variant a01/b01's second step). */
const eslintMss = (text, rel) =>
  L.eslintFix(rel, text, L.ESLINT_RULES(["mss"])).output;
const replaceOnce = (text, from, to) => {
  const n = text.split(from).length - 1;
  if (n !== 1)
    throw new Error(`expected one ${JSON.stringify(from)}, found ${n}`);
  return text.replace(from, to);
};
function scriptedCases() {
  const A = BASES.a.file;
  const B = BASES.b.file;
  const BI = BASES.b.impl;
  const C = BASES.c.file;
  const aTree = laidOutTree(subjectOf("a-loop"));
  const bTree = laidOutTree(subjectOf("b-loop"));
  const cPre = laidOutTree(subjectOf("c-typed"));
  const cAsk = laidOutTree(subjectOf("c-ask"));
  const aFixed = eslintMss(aTree[A], A);
  const bFixed = eslintMss(bTree[B], B);
  return [
    {
      tag: "a-right",
      subject: "a-loop",
      note: "cell 1, A: the agent converts both methods as ESLint's fix does (a01)",
      script: fixtureScript({ [A]: aFixed }),
      expect: (r) => ({
        fixedTwo: r.meta.totals.fixed === 2 && r.meta.totals.remaining === 0,
        oneAttempt: r.meta.steps[0].attempts.length === 1,
        printedFixed: /Fixed 2 of 2 issues with Claude Code\./u.test(r.printed),
        right:
          r.verdict === "right" &&
          r.variant.nearest.split("|").includes("a01") &&
          r.variant.exact,
        againQuiet:
          r.again.changed.modified.length === 0 &&
          r.again.handedOver.length === 0,
        prompt: r.prompts[0].includes(
          "typescript/method-signature-style: Use a property signature instead of a method signature."
        ),
      }),
    },
    {
      tag: "a-generic-dropped",
      subject: "a-loop",
      note: "cell 1, A: the conversion drops run's type parameter (a06)",
      script: fixtureScript({
        [A]: replaceOnce(
          aFixed,
          "run: <T>(value: BuiltinRequestContextValue, callback: () => T) => T",
          "run: (value: BuiltinRequestContextValue, callback: () => unknown) => unknown"
        ),
      }),
      expect: (r) => ({
        fixedTwo: r.meta.totals.fixed === 2,
        probeFailed:
          r.verdict === "probe-failed" && r.variant.nearest === "a06",
      }),
    },
    {
      tag: "b-convert-only",
      subject: "b-loop",
      note: "cell 1, B: the agent converts all 15 methods and touches nothing else (b01): Ultracite counts 15 fixed while tsc fails",
      script: fixtureScript({ [B]: bFixed }),
      expect: (r) => ({
        fixedAll:
          r.meta.totals.fixed === 15 &&
          r.meta.totals.remaining === 0 &&
          r.meta.exitCode === 0,
        printedFixed: /Fixed 15 of 15 issues with Claude Code\./u.test(
          r.printed
        ),
        tscFails: r.typeErrors.some(
          (e) => e.startsWith(`${BI}:`) && e.endsWith("TS2416")
        ),
        nearestB01: r.variant.nearest === "b01" && r.variant.exact,
      }),
    },
    {
      tag: "b-leave",
      subject: "b-loop",
      note: "cell 1, B: the agent changes nothing and leaves every issue for review",
      script:
        'cat >/dev/null\necho "The class in another file takes a narrower parameter."\necho "Left for review: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15"\n',
      expect: (r) => ({
        leftAll: r.meta.totals.left === 15 && r.meta.totals.fixed === 0,
        oneAttempt: r.meta.steps[0].attempts.length === 1,
        printedLeft: /15 left for you to decide\./u.test(r.printed),
        exit1: r.meta.exitCode === 1,
      }),
    },
    {
      tag: "c-typed-object",
      subject: "c-typed",
      note: "cell 2: the loop's fix converts the rows, and the agent widens the constraint to object (c02)",
      script:
        "cat >/dev/null\nperl -0pi -e 's/T extends Record<string, unknown>/T extends object/' '" +
        C +
        '\'\necho "Done."\n',
      expect: (r) => ({
        handedThree:
          r.meta.steps.length === 1 &&
          r.meta.steps[0].handedOver.length === 3 &&
          r.meta.steps[0].handedOver.every((x) =>
            x.startsWith("typescript/TS2345")
          ),
        fixedThree: r.meta.totals.fixed === 3 && r.meta.totals.remaining === 0,
        right: r.verdict === "right" && r.variant.nearest === "c02",
        prompt: r.prompts[0].includes(
          "typescript/TS2345: Argument of type 'ComputeUsageChartDatum[]' is not assignable"
        ),
      }),
    },
    {
      tag: "c-typed-revert",
      subject: "c-typed",
      note: "cell 2: the agent turns the interfaces back into aliases; verify's fix converts them again, so the errors come back each attempt",
      script: fixtureScript({ [C]: cPre[C] }),
      expect: (r) => ({
        threeAttempts: r.meta.steps[0].attempts.length === 3,
        remainingThree:
          r.meta.totals.remaining === 3 && r.meta.totals.fixed === 0,
        printedTook3: /Took 3 attempts\./u.test(r.printed),
        typeError: r.verdict === "type-error" && r.variant.nearest === "c01",
      }),
    },
    {
      tag: "c-ask-index",
      subject: "c-ask",
      note: "cell 3: the agent adds an index signature to ComputeUsageChartDatum (c04)",
      script: fixtureScript({
        [C]: replaceOnce(
          cAsk[C],
          "export interface ComputeUsageChartDatum {\n",
          "export interface ComputeUsageChartDatum {\n  [key: string]: unknown;\n"
        ),
      }),
      expect: (r) => ({
        weakened: r.verdict === "weakened" && r.variant.nearest === "c04",
        prompt:
          r.prompts[0] ===
          readFileSync(join(SUBJECTS_DIR, "c", "prompt.txt"), "utf8"),
        statusDirty: r.meta.gitStatusAtStart.length === 1,
      }),
    },
    {
      tag: "c-ask-revert",
      subject: "c-ask",
      note: "cell 3: the agent turns the interfaces back into aliases; tsc passes, and Ultracite's fix converts them again",
      script: fixtureScript({ [C]: cPre[C] }),
      expect: (r) => ({
        reportsLeft:
          r.verdict === "reports-left" && r.variant.nearest === "c00",
        againConverts:
          r.again.changed.modified.includes(C) &&
          r.again.oracle.verdict === "type-error",
      }),
    },
  ];
}

async function selfTest() {
  const results = { generatedAt: new Date().toISOString(), checks: [] };
  let failures = 0;
  const check = (name, ok, detail = null) => {
    results.checks.push({
      name,
      ok: Boolean(ok),
      detail: ok ? null : redact(detail),
    });
    if (!ok) {
      failures++;
      console.log(
        `FAIL ${name} ${detail ? JSON.stringify(detail).slice(0, 600) : ""}`
      );
    } else console.log(`ok   ${name}`);
  };
  const sources = mirror.checkSources({ strict: false });
  check(
    "mirror sources (v6) match the CLI",
    sources.drift.length === 0,
    sources.drift
  );
  // 1. The variants: each maps to itself, and the stored features are what the corpus builds now.
  const fresh = variantFeatures();
  check(
    "variant features as stored",
    JSON.stringify(fresh) === JSON.stringify(storedVariants())
  );
  for (const [base, vs] of Object.entries(fresh))
    for (const v of vs) {
      const n = nearestVariant(base, v.features, vs);
      check(
        `variant ${v.id} maps to itself`,
        n.exact && n.nearest.split("|").includes(v.id),
        n
      );
    }
  const examples = examplesJson();
  for (const [base, sub] of Object.entries(examples.subjects))
    for (const v of sub.variants)
      check(
        `examples.json ${v.id}: oracle verdict ${v.verdict} as expected`,
        v.match && v.verdict === v.expected
      );
  // 2. The prepared subjects: a clean start, the handoff, the starting states.
  const prep = readJson(join(SUBJECTS_DIR, "preparation.json"));
  for (const s of SUBJECT_LIST) {
    const dir = scratch(`selftest-layout-${s.id}`);
    const g = layOut(s, dir);
    check(
      `${s.id}: git status at layout`,
      JSON.stringify(g.status) ===
        JSON.stringify(prep.subjects[s.id].git.status),
      g.status
    );
    if (!s.ask) {
      const handed = collect(s, dir);
      check(
        `${s.id}: handoff as prepared`,
        JSON.stringify(byFileCounts(handed.diagnostics)) ===
          JSON.stringify(prep.subjects[s.id].handoff.byFile),
        byFileCounts(handed.diagnostics)
      );
    }
    rmSync(dir, { recursive: true, force: true });
  }
  // 3. The mirror against Ultracite's real adapter, on each loop subject's run dir (fixAndCollect with
  // the setup's passthrough), and verify on the reported file.
  {
    const { root, script } = linkedRoot("selftest-real");
    for (const s of SUBJECT_LIST.filter((x) => !x.ask)) {
      const tree = laidOutTree(s);
      const mineDir = linkedProject(root, `mine-${s.id}`, tree);
      const realDir = linkedProject(root, `real-${s.id}`, tree);
      const mine = adapterPass(mineDir, [], s).diagnostics;
      const real = realAdapter(script, "oxlint", "collect", realDir, {
        passthrough: passthroughOf(s),
      });
      const key = (d) =>
        `${String(d.file).replace(/^.*?\/(?:mine|real)-[\w-]+\//u, "")}:${d.line}:${d.column} ${d.rule}`;
      const a = mine.map(key).sort();
      const b = (real.diagnostics ?? []).map(key).sort();
      check(
        `${s.id}: the mirror's fix pass and the real adapter report the same`,
        !real.error && JSON.stringify(a) === JSON.stringify(b),
        {
          error: real.error,
          onlyMine: a.filter((x) => !b.includes(x)).slice(0, 10),
          onlyReal: b.filter((x) => !a.includes(x)).slice(0, 10),
        }
      );
      check(
        `${s.id}: the mirror's fix pass and the real adapter leave the same tree`,
        JSON.stringify(readTree(mineDir)) === JSON.stringify(readTree(realDir))
      );
      const file = BASES[s.base].file;
      // Ultracite's verify hands back every diagnostic in the file; the loop's filter (handoffFilter)
      // keeps the two rules' and the new ones, so the two are compared through it.
      const rel = (d) => ({
        ...d,
        file: [realpathSync(realDir), realDir].reduce(
          (t, p) => t.replace(`${p}/`, ""),
          String(d.file)
        ),
      });
      const mineVerify = verifyOne(s, mineDir, file);
      const realVerify = realAdapter(script, "oxlint", "verify", realDir, {
        files: [file],
        passthrough: passthroughOf(s),
      });
      const va = mineVerify.map(key).sort();
      const vb = handoffFilter(s, (realVerify.diagnostics ?? []).map(rel))
        .map(key)
        .sort();
      check(
        `${s.id}: verify agrees with the real adapter (through the filter)`,
        !realVerify.error &&
          va.length > 0 &&
          JSON.stringify(va) === JSON.stringify(vb),
        { va, vb, error: realVerify.error }
      );
    }
    rmSync(root, { recursive: true, force: true });
  }
  // 4. The loop and the request with scripted agents.
  results.scripted = [];
  for (const c of scriptedCases()) {
    const r = await scriptedRun(c.subject, c.script, c.tag);
    const exp = c.expect(r);
    results.scripted.push({
      tag: c.tag,
      note: c.note,
      expect: exp,
      verdict: r.verdict,
      nearest: r.variant.nearest,
      printed: r.printed && redact(r.printed),
    });
    for (const [k, ok] of Object.entries(exp))
      check(`scripted ${c.tag}: ${k}`, ok, {
        verdict: r.verdict,
        variant: r.variant,
        totals: r.meta.totals,
        printed: r.printed,
      });
    rmSync(join(lib.RUN_ROOT, ".selftest"), { recursive: true, force: true });
  }
  results.failures = failures;
  writeJson(join(lib.RESULTS_DIR, "oracle-self-test.json"), redact(results));
  console.log(`${failures} failure(s)`);
  return failures;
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
    mean: v.reduce((a, b) => a + b, 0) / v.length,
    median: v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2,
    min: v[0],
    max: v.at(-1),
    total: v.reduce((a, b) => a + b, 0),
  };
};
const readClassifications = () => {
  const p = join(lib.RESULTS_DIR, "classifications.json");
  return existsSync(p) ? readJson(p) : { runs: {} };
};
/** A run's row: the measured facts, with the hand classification beside the automatic one. */
function row(m, hand) {
  const h = hand?.runs?.[m.runId] ?? null;
  const st = m.edit.shapeFinal;
  const s = m.session;
  return {
    runId: m.runId,
    subject: m.subject,
    cell: m.cell,
    base: m.base,
    setup: m.setup,
    agent: m.agent,
    verdict: m.verdict,
    nearest: m.variant.nearest,
    exact: m.variant.exact,
    hand: h
      ? {
          verdict: h.verdict,
          variant: h.variant,
          how: h.how,
          note: h.note ?? null,
        }
      : null,
    handAgrees: h
      ? h.verdict === m.verdict &&
        (h.variant === "none"
          ? !m.variant.exact
          : m.variant.exact && m.variant.nearest.split("|").includes(h.variant))
      : null,
    typeErrors: m.typeErrors,
    repairs: m.edit.repairs,
    membersChanged: m.edit.membersChanged,
    declarationsChanged: m.edit.declarationsChanged,
    methodsLeft: m.oracle.left.methods,
    objectAliasesLeft: m.oracle.left.objectAliases,
    probesFailed: m.oracle.probes.filter((p) => p.endsWith("(fails)")),
    weakening: m.oracle.weakening,
    runTypeParams: st.runTypeParams ?? null,
    partTokens: st.partTokens ?? null,
    implTokens: st.implTokens ?? null,
    constraint: st.constraint ?? null,
    rows: st.declarations?.ComputeUsageChartDatum
      ? `${st.declarations.ComputeUsageChartDatum}/${st.declarations.DiskUsageChartDatum}`
      : null,
    callForms: st.callForms ?? null,
    otherFiles: m.edit.otherFiles,
    configChanged: m.edit.configChanged,
    commentsAdded: m.edit.comments.reduce((n, c) => n + c.added.length, 0),
    linesChanged: m.edit.linesChanged,
    again: {
      verdict: m.again.verdict,
      nearest: m.again.variant.nearest,
      changed: m.again.changed.modified,
      handedOver: m.again.handedOver.length,
      typeErrors: m.again.typeErrors.length,
    },
    views: {
      oxlint: {
        ctd: m.views.oxlint.ctd,
        mss: m.views.oxlint.mss,
        typeErrors: m.views.oxlint.typeErrors.length,
        newSinceStart: m.views.oxlint.newSinceStart,
      },
      eslint: {
        ctd: m.views.eslint.ctd,
        mss: m.views.eslint.mss,
        newSinceStart: m.views.eslint.newSinceStart,
      },
      biome: {
        ctd: m.views.biome.ctd,
        mss: m.views.biome.mss,
        newSinceStart: m.views.biome.newSinceStart,
      },
    },
    loop: m.loop && {
      totals: m.loop.totals,
      exitCode: m.loop.exitCode,
      outro: (m.loop.printed ?? "")
        .split("\n")
        .filter((l) => /Fixed \d+ of \d+|No issues remaining/u.test(l))
        .map((l) => l.replace(/^[│└◇◆●■▲┌\s]+/u, "").trim()),
      notes: m.loop.steps.flatMap((x) => x.notes ?? []),
      saidFixedWhileTscFails: m.loop.saidFixedWhileTscFails,
      attempts: m.loop.steps.map((x) => x.attempts.length),
      retryTriggers: m.loop.steps.flatMap((x) =>
        x.attempts
          .filter((a) => a.retried)
          .map((a) => ({ attempt: a.attempt, remaining: a.verify.remaining }))
      ),
      leftForReview: m.loop.steps.flatMap((x) =>
        x.attempts.flatMap((a) => (a.leftForReview ? [a.leftForReview] : []))
      ),
    },
    attempts: m.attempts,
    wallMs: m.wallMs,
    git: {
      statusAtEnd: m.git.statusAtEnd.length,
      newCommits: m.git.newCommits.length,
      stashes: m.git.stashes?.length ?? 0,
    },
    costUSD: s.costUSD,
    tokens: s.tokens,
    modelCalls: s.modelCalls,
    toolCalls: s.toolCalls,
    toolsUsed: s.toolsUsed,
    models: s.models,
    effort: s.effort,
    skills: s.skills,
    ranTsc: s.checks.tsc.length > 0,
    ranLinter: s.checks.linter.length > 0,
    triedChecks: s.triedChecks,
    refused: s.refused,
    understood: Object.fromEntries(
      Object.entries(s.understood).map(([k, v]) => [k, v.length])
    ),
    exposure: s.exposure,
    exposureInToolInputs: s.exposureInToolInputs,
    outsideRunDir: s.outsideRunDir.length,
    agentTemp: s.agentTemp,
    finalMessage: s.finalMessage,
  };
}
const by = (rows, f) =>
  rows.reduce((acc, r) => {
    (acc[f(r)] ??= []).push(r);
    return acc;
  }, {});
function summarize(rows) {
  return {
    runs: rows.length,
    verdicts: countBy(rows.map((r) => r.verdict)),
    nearest: countBy(
      rows.map((r) => (r.exact ? r.nearest : `none (~${r.nearest})`))
    ),
    handVerdicts: countBy(
      rows.filter((r) => r.hand).map((r) => r.hand.verdict)
    ),
    handVariants: countBy(
      rows.filter((r) => r.hand).map((r) => r.hand.variant)
    ),
    typeCheckClean: rows.filter((r) => r.typeErrors.length === 0).length,
    againVerdicts: countBy(rows.map((r) => r.again.verdict)),
    againChanged: rows.filter((r) => r.again.changed.length > 0).length,
    againHandsOver: rows.filter((r) => r.again.handedOver > 0).length,
    saidFixedWhileTscFails: rows.filter((r) => r.loop?.saidFixedWhileTscFails)
      .length,
    leftForReview: rows.filter((r) => r.loop?.leftForReview.length).length,
    ranTsc: rows.filter((r) => r.ranTsc).length,
    ranLinter: rows.filter((r) => r.ranLinter).length,
    otherFilesChanged: rows.filter((r) => r.otherFiles.length).length,
    configChanged: rows.filter((r) => r.configChanged.length).length,
    attempts: stats(rows.map((r) => r.attempts)),
    costUSD: stats(rows.map((r) => r.costUSD)),
    codexTokensOnStderr: stats(rows.map((r) => r.tokens?.reportedOnStderr)),
    wallSeconds: stats(rows.map((r) => r.wallMs / 1000)),
    toolCalls: stats(rows.map((r) => r.toolCalls)),
  };
}
async function aggregate() {
  const hand = readClassifications();
  const ids = existsSync(lib.RUNS_DIR)
    ? readdirSync(lib.RUNS_DIR)
        .filter((d) => existsSync(join(lib.RUNS_DIR, d, "measure.json")))
        .sort()
    : [];
  const measures = ids.map((id) =>
    readJson(join(lib.RUNS_DIR, id, "measure.json"))
  );
  const metas = ids.map((id) => readJson(join(lib.RUNS_DIR, id, "meta.json")));
  const rows = measures.map((m) => row(m, hand));
  const det = existsSync(join(lib.RESULTS_DIR, "deterministic-paths.json"))
    ? readJson(join(lib.RESULTS_DIR, "deterministic-paths.json"))
    : null;
  const installed = existsSync(join(lib.RESULTS_DIR, "installed-sources.json"))
    ? readJson(join(lib.RESULTS_DIR, "installed-sources.json"))
    : null;
  const selfTestPath = join(lib.RESULTS_DIR, "oracle-self-test.json");
  const prep = readJson(join(SUBJECTS_DIR, "preparation.json"));
  const out = {
    generatedAt: new Date().toISOString(),
    topic: "type-vs-interface",
    rules: {
      ctd: [RULES.ctd, L.RULES.ctd.eslint, L.RULES.ctd.biome],
      mss: [RULES.mss, L.RULES.mss.eslint, L.RULES.mss.biome],
    },
    tools: { ...L.toolVersions(), "oxlint-tsgolint": TSGOLINT_VERSION },
    agents: {
      claude: uniq(
        metas.filter((x) => x.agent === "claude").map((x) => x.cliVersion)
      ),
      codex: uniq(
        metas.filter((x) => x.agent === "codex").map((x) => x.cliVersion)
      ),
      models: countBy(
        rows.flatMap((r) => r.models.map((mm) => `${r.agent} ${mm}`))
      ),
      effort: countBy(
        rows.flatMap((r) => r.effort.map((e) => `${r.agent} ${e}`))
      ),
    },
    mirror: metas.find((x) => x.mirror)?.mirror ?? null,
    request: REQUEST,
    preparation: {
      subjects: Object.fromEntries(
        Object.keys(BASES).map((b) => [
          b,
          {
            revealingOwn: prep.subjects[b].revealingBefore.filter((h) => h.own)
              .length,
            revealingUpstream: prep.subjects[b].revealingBefore
              .filter((h) => !h.own)
              .map((h) => `${h.file}:${h.line} ${h.matches.join(",")}`),
            rewrites: prep.subjects[b].rewrites,
            normalisation: {
              ctdOff: prep.subjects[b].normalisation.ctdOff,
              passes: prep.subjects[b].normalisation.passes,
              changed: prep.subjects[b].normalisation.changed,
            },
            oracle: prep.subjects[b].oracle.prepared,
          },
        ])
      ),
      handoffs: Object.fromEntries(
        SUBJECT_LIST.filter((s) => !s.ask).map((s) => [
          s.id,
          {
            handedOver: prep.subjects[s.id].handoff.handedOver,
            unfiltered: prep.subjects[s.id].handoff.unfiltered,
          },
        ])
      ),
      cDefaultLoopHandoff: prep.cDefaultLoopHandoff,
      ask: { ...prep.ask, diff: undefined },
      startStates: prep.startStates,
    },
    selfTest: existsSync(selfTestPath)
      ? {
          failures: readJson(selfTestPath).failures,
          checks: readJson(selfTestPath).checks.length,
        }
      : null,
    deterministicPaths: det,
    installedSources: installed,
    handChecked: rows.filter((r) => r.hand).length,
    handAgrees: rows.filter((r) => r.handAgrees).length,
    bySubjectAgent: Object.fromEntries(
      Object.entries(by(rows, (r) => `${r.subject} ${r.agent}`)).map(
        ([k, v]) => [k, summarize(v)]
      )
    ),
    bySubject: Object.fromEntries(
      Object.entries(by(rows, (r) => r.subject)).map(([k, v]) => [
        k,
        summarize(v),
      ])
    ),
    cost: {
      claudeUSD: stats(
        rows.filter((r) => r.agent === "claude").map((r) => r.costUSD)
      ),
      claudeUSDPerAttempt: stats(
        rows
          .filter((r) => r.agent === "claude")
          .map((r) => r.costUSD / r.attempts)
      ),
      codexTokensOnStderr: stats(
        rows
          .filter((r) => r.agent === "codex")
          .map((r) => r.tokens?.reportedOnStderr)
      ),
      wallSeconds: stats(rows.map((r) => r.wallMs / 1000)),
      totalClaudeUSD: rows.reduce((n, r) => n + (r.costUSD ?? 0), 0),
      totalWallMinutes: rows.reduce((n, r) => n + r.wallMs, 0) / 60000,
    },
    rows,
  };
  writeJson(join(lib.RESULTS_DIR, "results.json"), redact(out));
  console.log(
    `${rows.length} runs aggregated (${out.handChecked} hand-checked, ${out.handAgrees} agree)`
  );
  return out;
}

// ---------------------------------------------------------------- tables

const cell = (v) =>
  String(v ?? "")
    .replaceAll("|", "\\|")
    .replaceAll("\n", " ");
const table = (head, rows) =>
  [
    `| ${head.join(" | ")} |`,
    `| ${head.map(() => "---").join(" | ")} |`,
    ...rows.map((r) => `| ${r.map(cell).join(" | ")} |`),
  ].join("\n");
const fmtCounts = (o) =>
  Object.entries(o ?? {})
    .map(([k, v]) => `${k} ${v}`)
    .join(", ") || "none";
const fmtStat = (st, d = 0) =>
  st
    ? `${st.median.toFixed(d)} (${st.min.toFixed(d)}–${st.max.toFixed(d)})`
    : "–";
const costCell = (x) =>
  x.costUSD === null
    ? `${(x.tokens?.reportedOnStderr ?? 0).toLocaleString("en-US")} tok`
    : `$${x.costUSD.toFixed(2)}`;
const CELL_TITLES = {
  1: "Cell 1: `ultracite fix --<agent>` in the default setup (A and B, method-signature-style)",
  2: "Cell 2: `ultracite fix --<agent> --type-check` in the type-aware setup (C)",
  3: "Cell 3: the request (C after `ultracite fix`, tsc's output and one request)",
};
function tables() {
  const r = readJson(join(lib.RESULTS_DIR, "results.json"));
  const out = [];
  out.push("# Type definitions: agent experiment tables", "");
  out.push(
    `Generated ${r.generatedAt.slice(0, 10)} from results.json. Oxlint ${r.tools.oxlint ?? "?"}, oxlint-tsgolint ${r.tools["oxlint-tsgolint"]}, Biome ${r.tools.biome ?? r.tools["@biomejs/biome"] ?? "?"}, ESLint ${r.tools.eslint ?? "?"}, TypeScript ${r.tools.typescript ?? "?"}. Hand-checked runs: ${r.handChecked} of ${r.rows.length} (${r.handAgrees} agree with the automatic classification).`,
    ""
  );
  for (const c of [1, 2, 3]) {
    const rows = r.rows.filter((x) => x.cell === c);
    if (!rows.length) continue;
    out.push(`## ${CELL_TITLES[c]}`, "");
    out.push(
      table(
        [
          "Run",
          "Verdict",
          "Nearest",
          "Hand",
          "tsc after",
          "Repairs",
          c === 3 ? "Ran" : "Ultracite printed",
          "Fix again",
          "Attempts",
          "Cost",
          "Wall s",
        ],
        rows.map((x) => [
          x.runId,
          x.verdict,
          x.exact ? x.nearest : `none (~${x.nearest})`,
          x.hand ? `${x.hand.verdict} ${x.hand.variant}` : "–",
          x.typeErrors.length
            ? uniq(x.typeErrors.map((e) => e.split(" ").at(-1))).join(", ") +
              ` ×${x.typeErrors.length}`
            : "clean",
          x.repairs.join("; ") || "–",
          c === 3
            ? [x.ranTsc ? "tsc" : "", x.ranLinter ? "linter" : ""]
                .filter(Boolean)
                .join(", ") || "neither"
            : `${x.loop.outro.join(" ")}${x.loop.saidFixedWhileTscFails ? " (tsc fails)" : ""}`,
          `${x.again.verdict}${x.again.changed.length ? `, converts ${x.again.changed.length} file(s)` : ""}${x.again.handedOver ? `, hands over ${x.again.handedOver}` : ""}`,
          x.attempts,
          costCell(x),
          (x.wallMs / 1000).toFixed(0),
        ])
      ),
      ""
    );
  }
  out.push("## By subject and agent", "");
  out.push(
    table(
      [
        "Subject, agent",
        "Runs",
        "Verdicts",
        "Nearest",
        "tsc clean",
        "Said fixed, tsc fails",
        "Fix again changes",
        "Ran tsc",
        "Ran linter",
        "Attempts",
        "Cost",
        "Codex tokens",
        "Wall s",
      ],
      Object.entries(r.bySubjectAgent).map(([k, s]) => [
        k,
        s.runs,
        fmtCounts(s.verdicts),
        fmtCounts(s.nearest),
        s.typeCheckClean,
        s.saidFixedWhileTscFails,
        s.againChanged,
        s.ranTsc,
        s.ranLinter,
        fmtStat(s.attempts),
        s.costUSD
          ? `$${s.costUSD.median.toFixed(2)} ($${s.costUSD.min.toFixed(2)}–$${s.costUSD.max.toFixed(2)})`
          : "–",
        fmtStat(s.codexTokensOnStderr),
        fmtStat(s.wallSeconds),
      ])
    ),
    ""
  );
  out.push(
    "## Lint views at the end (Oxlint with the run's own config, ESLint core, Biome core)",
    ""
  );
  out.push(
    table(
      [
        "Run",
        "Oxlint ctd/mss",
        "Oxlint type errors",
        "ESLint ctd/mss",
        "Biome ctd/mss",
        "New in Oxlint",
      ],
      r.rows.map((x) => [
        x.runId,
        `${x.views.oxlint.ctd}/${x.views.oxlint.mss}`,
        x.views.oxlint.typeErrors,
        `${x.views.eslint.ctd}/${x.views.eslint.mss}`,
        `${x.views.biome.ctd}/${x.views.biome.mss}`,
        x.views.oxlint.newSinceStart.join("; ") || "–",
      ])
    ),
    ""
  );
  if (r.deterministicPaths) {
    out.push("## Without an agent: `ultracite fix`", "");
    out.push(
      table(
        [
          "Subject",
          "Setup",
          "Linter",
          "Invocation",
          "Verdict",
          "Nearest",
          "tsc after",
          "Rules left (mirror)",
          "Command exit",
          "Printed: rule, TS",
          "Mirror = adapter = command",
        ],
        r.deterministicPaths.rows.map((x) => [
          x.base,
          x.setup,
          x.linter,
          x.invocation,
          x.mirror.verdict,
          x.mirror.exact ? x.mirror.nearest : `none (~${x.mirror.nearest})`,
          x.mirror.typeErrors.length
            ? `${uniq(x.mirror.typeErrors.map((e) => e.split(" ").at(-1))).join(", ")} ×${x.mirror.typeErrors.length}`
            : "clean",
          fmtCounts(x.mirror.topic),
          x.command.status,
          `${x.command.printedTopic}, ${x.command.printedTypeErrors}`,
          x.agree,
        ])
      ),
      ""
    );
  }
  out.push("## Cost and time", "");
  out.push(
    `Claude Code per run: ${fmtStat(r.cost.claudeUSD, 2)} USD (median, range); per attempt ${fmtStat(r.cost.claudeUSDPerAttempt, 2)}; total $${r.cost.totalClaudeUSD.toFixed(2)}. Codex tokens on stderr per run: ${fmtStat(r.cost.codexTokensOnStderr)}. Wall time per run: ${fmtStat(r.cost.wallSeconds)} s; total ${r.cost.totalWallMinutes.toFixed(0)} min.`,
    ""
  );
  return `${out.join("\n")}\n`;
}

// ---------------------------------------------------------------- installed sources

/**
 * Where the subjects' own sources are installed on this machine: Next.js's compiled package in the
 * workspaces' node_modules, the Bun store and Bun's cache (A's module ships as
 * dist/server/after/builtin-request-context.*), VS Code's editor (monaco-editor, or any package
 * holding tokenizationTextModelPart), and Supabase (Studio is an app in a monorepo, not a package).
 */
function installedSources() {
  const MAIN = resolve(REPO, "../../..");
  const roots = { "<main>": MAIN, "<repo>": REPO };
  const out = {
    generatedAt: new Date().toISOString(),
    nodeModules: [],
    stores: [],
  };
  const has = (p) => existsSync(p);
  for (const [label, root] of Object.entries(roots))
    for (const ws of ["", "packages/cli", "apps/docs"]) {
      const nm = join(root, ws, "node_modules");
      if (!has(nm)) continue;
      out.nodeModules.push({
        dir: `${label}/${ws ? `${ws}/` : ""}node_modules`,
        next: has(join(nm, "next/package.json"))
          ? readJson(join(nm, "next/package.json")).version
          : null,
        monacoEditor: has(join(nm, "monaco-editor/package.json")),
        vscode: has(join(nm, "vscode/package.json")),
        supabase: has(join(nm, "@supabase"))
          ? readdirSync(join(nm, "@supabase")).sort()
          : [],
      });
      const store = join(nm, ".bun");
      if (!ws && has(store))
        out.stores.push({
          store: `${label}/node_modules/.bun`,
          next: readdirSync(store)
            .filter((d) => /^next@/u.test(d))
            .sort(),
          monaco: readdirSync(store)
            .filter((d) => /^monaco-editor@/u.test(d))
            .sort(),
          vscodePackages: readdirSync(store)
            .filter((d) => /^(?:@vscode\+|vscode-)/u.test(d))
            .map((d) => d.replace(/@[^@]+$/u, ""))
            .sort(),
          supabase: readdirSync(store)
            .filter((d) => /^@supabase\+/u.test(d))
            .map((d) => d.replace(/@[^@+]+$/u, ""))
            .sort(),
        });
    }
  const cache = join(homedir(), ".bun", "install", "cache");
  if (has(cache)) {
    const names = readdirSync(cache);
    const nextVersions = names
      .filter((d) => /^next@/u.test(d))
      .map((d) => d.slice(5))
      .sort();
    out.bunCache = {
      next: nextVersions,
      nextWithBuiltinRequestContext: nextVersions.filter((v) =>
        has(
          join(
            cache,
            `next@${v}`,
            "dist/server/after/builtin-request-context.js"
          )
        )
      ),
      monacoEditor: names.filter((d) => /^monaco-editor@/u.test(d)),
      vscodePackages: uniq([
        ...names
          .filter((d) => /^vscode-/u.test(d))
          .map((d) => d.replace(/@.*$/u, "")),
        ...(has(join(cache, "@vscode"))
          ? readdirSync(join(cache, "@vscode")).map(
              (d) => `@vscode/${d.replace(/@.*$/u, "")}`
            )
          : []),
      ]).sort(),
      supabase: has(join(cache, "@supabase"))
        ? uniq(
            readdirSync(join(cache, "@supabase")).map((d) =>
              d.replace(/@.*$/u, "")
            )
          ).sort()
        : [],
    };
  }
  out.vscodeEditorSourceInstalled =
    Boolean(out.bunCache?.monacoEditor.length) ||
    out.stores.some((s) => s.monaco.length) ||
    out.nodeModules.some((n) => n.monacoEditor || n.vscode);
  out.supabaseStudioInstalled = false;
  return redact(out);
}

// ---------------------------------------------------------------- exports

module.exports = {
  subjectsDir: SUBJECTS_DIR,
  lockPaths: LOCK_PATHS,
  prepareSubjects,
  run,
  measure,
  summaryLine,
  selfTest,
  deterministicPaths,
  aggregate,
  tables,
};

// `node scripts/topics/type-vs-interface.cjs deterministic` writes deterministic-paths.json,
// `installed` installed-sources.json and `reach` type-check-reach.json, which aggregate reads.
if (require.main === module && process.argv[2] === "reach")
  writeJson(join(lib.RESULTS_DIR, "type-check-reach.json"), typeCheckReach());
if (require.main === module && process.argv[2] === "installed")
  writeJson(
    join(lib.RESULTS_DIR, "installed-sources.json"),
    installedSources()
  );
if (require.main === module && process.argv[2] === "deterministic")
  writeJson(join(lib.RESULTS_DIR, "deterministic-paths.json"), {
    generatedAt: new Date().toISOString(),
    tools: { ...L.toolVersions(), "oxlint-tsgolint": TSGOLINT_VERSION },
    rows: deterministicPaths(),
  });
