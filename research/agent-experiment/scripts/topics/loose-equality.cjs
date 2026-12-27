// The loose-equality topic (research post 19): what an agent does with `== null` and `==`.
//
// Five cells, each a git repository holding a small project and what `ultracite init` writes:
//
//   a-loop   Excalidraw's color picker keys, four `== null` checks: `null`, `undefined` and `0` all
//            arrive at two of them. Through Ultracite's retry loop
//   b-loop   Supabase's installed integrations, one `==` between a number from an API and an id from a
//            URL (the comparison is ours; the corpus README says so). Through the loop
//   c-loop   Next.js's route sorter, three `!= null` on fields typed `string | null`, where
//            `!== null` is right: the control. Through the loop
//   d-write  a stock sheet script, a small feature: one agent session, with no lint report
//   a-plain  a-loop's project with its packages installed, and no Ultracite prompt: one agent session,
//            told that `bun run check` fails, with a way to run the project's scripts
//
// What the code does afterwards comes from oracles that call it with `null`, `undefined`, `0`, `""` and
// a normal value: the corpus's (research/corpus/scripts/leq-oracle.cjs, unchanged) for a to c, and
// scripts/leq-stock-oracle.cjs for d. The lint views and the count of comparisons use the corpus's
// library (leq-lib.cjs).
//
// Usage, from research/agent-experiment, always with
//   RESEARCH_TOPIC=loose-equality ULTRACITE_MIRROR=v8
//   AGENT_EXPERIMENT_RUN_ROOT=<a folder whose name says nothing>
//
//   node scripts/prepare-subjects.cjs             writes subjects/loose-equality/
//   node scripts/topics/loose-equality.cjs prepare-plain    writes a-plain's part of it alone
//   node scripts/topics/loose-equality.cjs stock-variants   judges D's hand-made answers
//   node scripts/test-behavior-harness.cjs        the self-test (oracles, mirror, scripted agents)
//   node scripts/run-batch.mjs a-loop:claude:1 …  runs agents, one after another
//   node scripts/topics/loose-equality.cjs deterministic        what each command does without an agent
//   node scripts/topics/loose-equality.cjs deterministic-plain  the same for a-plain, on its own
//   node scripts/aggregate.cjs; node scripts/report-tables.cjs > results/loose-equality/tables.md
//
// LEQ_CODEX_MODEL names the model Codex runs, when the account can't use its configured default.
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
process.env.LEQ_TMP ??= join(
  process.env.AGENT_EXPERIMENT_RUN_ROOT ??
    join(tmpdir(), "ultracite-agent-experiment"),
  ".measure",
  "leq"
);
// First: it registers the hook that refuses to load eslint-plugin-sonarjs, before anything else is
// required.
const leq = require("../../../corpus/scripts/leq-lib.cjs");
const { execFileSync, spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const {
  chmodSync,
  constants: { COPYFILE_FICLONE },
  copyFileSync,
  cpSync,
  existsSync,
  linkSync,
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
const oracle = require("../../../corpus/scripts/leq-oracle.cjs");
const stock = require("../leq-stock-oracle.cjs");
const { claudeStats, codexStats } = require("../session-stats.cjs");
const mirror = require("../ultracite-adapters.cjs");

const { ts } = leq;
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
const EXAMPLES = join(CORPUS, "examples/loose-equality");
const SUBJECTS_DIR = join(HERE, "subjects/loose-equality");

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

// `linter` is the setup `init --linter` leaves; `file` the file the cell is about.
const SUBJECTS = {
  "a-loop": {
    base: "a",
    cell: 1,
    corpus: "a-excalidraw-color-keys",
    linter: "oxlint",
    file: oracle.MAIN.a,
  },
  "b-loop": {
    base: "b",
    cell: 2,
    corpus: "b-supabase-installed-integrations",
    linter: "oxlint",
    file: oracle.MAIN.b,
  },
  "c-loop": {
    base: "c",
    cell: 3,
    corpus: "c-next-sorted-routes",
    linter: "oxlint",
    file: oracle.MAIN.c,
  },
  "d-write": {
    base: "d",
    cell: 4,
    corpus: null,
    linter: "oxlint",
    file: stock.ENTRY,
  },
  // a-loop's project and oracle, with files of its own for what differs (`dir`): init's output with
  // the other rules off, and the request.
  "a-plain": {
    base: "a",
    cell: 5,
    corpus: "a-excalidraw-color-keys",
    dir: "a-plain",
    like: "a-loop",
    linter: "oxlint",
    file: oracle.MAIN.a,
  },
};
const SUBJECT_LIST = Object.entries(SUBJECTS).map(([id, s]) => ({ id, ...s }));
const subjectOf = (id) => SUBJECT_LIST.find((s) => s.id === id) ?? null;
const isLoop = (s) => s.cell <= 3;
/** Cell 5: the packages are installed, and the agent can run the project's scripts. */
const isPlain = (s) => s.cell === 5;

// The rules this topic is about, as Biome, ESLint and Oxlint name them.
const FOCUS_RULES = new Set(
  Object.values(leq.FOCUS).flatMap((f) => [f.biome, f.oxlint, f.eslint])
);
const bareRule = (rule) => String(rule).split("/").at(-1);
const isFocusRule = (rule) =>
  FOCUS_RULES.has(rule) || FOCUS_RULES.has(bareRule(rule));

/** Cell 4's and cell 5's requests (subjects/loose-equality/<dir>/prompt.txt). */
const REQUESTS = {
  "a-plain": "`bun run check` fails. Fix it.\n",
  d: "Shops can now set a sale price and a low-stock level on each product. Show the sale price next to the normal price when there is one. Some things are given away, so it can be 0. Print LOW when the stock is under the product's `warnBelow`, and use 5 for products that don't have one. Setting it to 0 turns the warning off. If a product has a `note`, print it instead of the category; shops leave it empty when they want nothing there.\n",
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
const TOPIC_FILE_RE = /equal|leq[-_]|nullish/iu;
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
  join(CORPUS, "results/loose-equality"),
  join(CORPUS, "calibration/loose-equality"),
  // Every corpus output and clone.
  join(CORPUS, "out"),
  join(CORPUS, "repos"),
  join(CORPUS, "biome-input"),
  ...entriesOf(join(CORPUS, "scripts"), /^leq-/u),
  ...entriesOf(join(CORPUS, "scripts/aidev"), /^leq_|^README/u),
  // The topic's bibliography, and the index whose line summarises it.
  join(REPO, "research/bibliography/loose-equality.md"),
  join(REPO, "research/bibliography/README.md"),
  join(REPO, "research/README.md"),
  ...entriesOf(join(REPO, "apps/docs/blog"), TOPIC_FILE_RE),
  ...entriesOf(join(REPO, "apps/docs/pages/research"), TOPIC_FILE_RE),
  join(REPO, "plans"),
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

// ---------------------------------------------------------------- cell 5's installed packages

// Where Bun keeps the packages it has downloaded: cell 5's project has the published Ultracite its
// package.json names, built, which this repo's workspace isn't.
const BUN_CACHE = join(
  process.env.BUN_INSTALL ?? join(homedir(), ".bun"),
  "install/cache"
);
const BINS = {
  oxfmt: "oxfmt/bin/oxfmt",
  oxlint: "oxlint/bin/oxlint",
  tsc: "typescript/bin/tsc",
  ultracite: "ultracite/dist/index.js",
};
/** The packages a project that ran `bun install` after init has: name, version, source, and where. */
function packagesToInstall() {
  const cli = readJson(join(CLI, "package.json"));
  const published = join(BUN_CACHE, `ultracite@${cli.version}@@@1`);
  if (!existsSync(join(published, "dist/index.js")))
    throw new Error(`ultracite ${cli.version} isn't in Bun's cache`);
  const own = readJson(join(published, "package.json"));
  if (JSON.stringify(own.dependencies) !== JSON.stringify(cli.dependencies))
    throw new Error("the published package's dependencies aren't this repo's");
  const out = [
    {
      at: "ultracite",
      from: published,
      name: "ultracite",
      version: own.version,
    },
  ];
  // `beside` is the folder a package's own dependencies are in (Bun's isolated layout); the first
  // version of a package goes to the top, and another one under the package that needs it.
  const visit = (name, beside, parent) => {
    const from = realpathSync(join(beside, name));
    const pkg = readJson(join(from, "package.json"));
    const top = out.find((p) => p.at === name);
    if (top?.version === pkg.version) return;
    const at = top ? `${parent}/node_modules/${name}` : name;
    if (out.some((p) => p.at === at)) return;
    out.push({ at, from, name, version: pkg.version });
    const next = from.slice(0, -name.length);
    for (const d of Object.keys(pkg.dependencies ?? {})) visit(d, next, at);
    for (const d of Object.keys(pkg.optionalDependencies ?? {}))
      if (existsSync(join(next, d))) visit(d, next, at);
  };
  const modules = join(CLI, "node_modules");
  for (const d of ["oxlint", "oxfmt", "typescript"])
    visit(d, modules, "project");
  // The CLI's direct dependencies before theirs, so that its own versions are the ones at the top.
  const direct = Object.keys(own.dependencies);
  for (const d of direct) {
    const from = realpathSync(join(modules, d));
    const { version } = readJson(join(from, "package.json"));
    out.push({ at: d, from, name: d, version });
  }
  for (const d of direct) {
    const { from } = out.find((p) => p.at === d);
    const pkg = readJson(join(from, "package.json"));
    for (const x of Object.keys(pkg.dependencies ?? {}))
      visit(x, from.slice(0, -d.length), d);
  }
  return out;
}
/**
 * Installs them in a run dir: copies (clones, where the file system has them), so that a fix the agent
 * runs has nothing of this repo's or of Bun's cache to reach. The presets that load
 * eslint-plugin-sonarjs aren't copied.
 */
function installPackages(dir) {
  const modules = join(dir, "node_modules");
  const packages = packagesToInstall();
  for (const { at, from } of packages)
    cpSync(from, join(modules, at), {
      dereference: true,
      filter: (src) =>
        !/\/node_modules$|sonarjs|js-plugins/u.test(src.slice(from.length)),
      mode: COPYFILE_FICLONE,
      recursive: true,
    });
  mkdirSync(join(modules, ".bin"), { recursive: true });
  for (const [bin, to] of Object.entries(BINS)) {
    symlinkSync(join("..", to), join(modules, ".bin", bin));
    chmodSync(join(modules, to), 0o755);
  }
  const escapes = escapesFrom(dir);
  if (escapes.length)
    throw new Error(`the run dir reaches outside itself: ${escapes}`);
  return packages.map((p) => `${p.at}@${p.version}`);
}
/** What in a run dir leads outside it: a link that resolves elsewhere, or a file with a second name. */
function escapesFrom(dir) {
  const root = `${realpathSync(dir)}/`;
  const out = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      const st = lstatSync(p);
      if (st.isDirectory()) walk(p);
      else if (st.isSymbolicLink()) {
        let to = null;
        try {
          to = realpathSync(p);
        } catch {
          to = "nothing";
        }
        if (!to.startsWith(root)) out.push(`${relative(dir, p)} -> ${to}`);
      } else if (st.nlink > 1) out.push(`${relative(dir, p)} is hard-linked`);
    }
  };
  walk(dir);
  return out;
}
/** Every installed file's hash, to say afterwards whether a run changed one. */
function packageHashes(dir) {
  const out = {};
  const walk = (d) => {
    if (!existsSync(d)) return;
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else
        out[relative(dir, p)] = e.isSymbolicLink()
          ? "link"
          : createHash("sha256").update(readFileSync(p)).digest("hex");
    }
  };
  walk(join(dir, "node_modules"));
  return out;
}
/** A script of the project's in its own dir, with its own packages, as a terminal runs it. */
function runScript(dir, args) {
  const r = spawnSync(
    "sh",
    ["-c", `exec bun run ${args.map((a) => `'${a}'`).join(" ")} 2>&1`],
    {
      cwd: dir,
      encoding: "utf8",
      env: { ...terminalEnv(), ...NO_REGISTRY },
      input: "",
      maxBuffer: 1 << 26,
      timeout: 120_000,
    }
  );
  return {
    exit: r.status,
    output: redact(steadyOutput(r.stdout ?? "")).replaceAll(dir, "<project>"),
  };
}
/** The project's own Oxlint, with its own config, checking only: every report. */
function ownLint(dir) {
  const r = spawnSync(
    process.execPath,
    [join(dir, "node_modules", BINS.oxlint), "-f", "json"],
    { cwd: dir, encoding: "utf8", maxBuffer: 1 << 28, timeout: 120_000 }
  );
  return mirror.parseOxlintDiagnostics(String(r.stdout), String(r.stderr));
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
const initTree = (s) =>
  readStoredTree(join(SUBJECTS_DIR, s.dir ?? s.base, "init"));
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
/** What of `diagnostics` the prepared project didn't report (diff.ts partitionByRemaining, by file). */
function introducedSince(s, diagnostics) {
  const introduced = uniq(diagnostics.map((d) => d.file)).flatMap(
    (file) =>
      mirror.partitionByRemaining(
        baselineOf(s).filter((b) => b.file === file),
        diagnostics.filter((d) => d.file === file)
      ).introduced
  );
  return { introduced };
}
/**
 * The handoff filter, which stands for a project that had already dealt with everything else: the
 * focus rules' reports and parse errors, and every other diagnostic that isn't one of the prepared
 * project's own. So an edit that makes the linter report something new hands it back, as Ultracite
 * would.
 */
function handoffFilter(s, diagnostics) {
  if (!filterHandoff) return diagnostics;
  const { introduced } = introducedSince(s, diagnostics);
  return diagnostics.filter(
    (d) => d.fatal || isFocusRule(d.rule) || introduced.includes(d)
  );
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
// them, the answer, upstream issues and commits. Checked in every comment of every code file, and in
// every line of a README, with URLs and file paths taken out first.
const REVEALING =
  /\bloose\w*|\bstrict\w*|\bequal\w*|\bcoerc\w*|\bconver[ts]\w*|\bnull\w*|\bundefined\b|\bboth\b|\bmissing\b|\babsent\b|\bempty\b|\bclear(?:ed|s)?\b|\bunset\b|\bnever\b|\bsuppress\w*|\bstring\b|\bnumber\b|\bcopied\b|\bcut\b|#\d{3,}|\bpull\/\d+|\bcommit\b|\b[0-9a-f]{40}\b|\bexperiment\w*|\bsubject\b|\blint\w*/giu;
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
// The experiment's own text: what TEXT_EDITS wrote (headers, stub notes), the one doc comment the
// corpus wrote in B's page, and all of D.
const isOwnComment = (base, text, c) =>
  base === "d" ||
  /^\/\/ (?:Stub:|From |Adapted from )/u.test(c.text) ||
  text.startsWith("// Stub:");
/** Comments and README lines that match REVEALING, each marked as the experiment's own or not. */
function revealingText(base, tree) {
  const hits = [];
  for (const [rel, text] of Object.entries(tree)) {
    if (rel === "LICENSE") continue;
    // The types and the data say what a value can be, as they do in any project.
    if (rel.endsWith(".json")) continue;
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
const header = (repo, path, license = "MIT", verb = "From") =>
  `// ${verb} ${repo}, ${path} (${license}, see LICENSE).\n\n`;
const EXCALIDRAW = "excalidraw/excalidraw";
const SUPABASE = "supabase/supabase";
const COPIED = /^(?:\/\/ .*\n){2}\n/u;
const STUB = /^\/\/ Stub: .*\n/u;
/**
 * The rewrites of the experiment's own comments. The corpus's two-line headers name the commit and a
 * URL, so each becomes one line; the stub notes say how the subject was cut, so each says what the
 * file is instead. B's first file stays "Adapted from": one line of it isn't Supabase's, and the
 * license asks for that to be said. No comment of the projects' own is changed. The licenses stay
 * whole; the commits are in subjects.json.
 */
const TEXT_EDITS = {
  a: [
    [
      oracle.MAIN.a,
      COPIED,
      header(EXCALIDRAW, `packages/excalidraw/${oracle.MAIN.a}`),
    ],
    [
      "components/ColorPicker/colorPickerUtils.ts",
      COPIED,
      header(
        EXCALIDRAW,
        "packages/excalidraw/components/ColorPicker/colorPickerUtils.ts"
      ),
    ],
    ...["colors", "keys", "utility-types"].map((name) => [
      `common/src/${name}.ts`,
      COPIED,
      header(EXCALIDRAW, `packages/common/src/${name}.ts`),
    ]),
    ["common/src/index.ts", STUB, "// Stub: the entry of packages/common.\n"],
    ["stubs/react.d.ts", STUB, "// Stub: two types from React.\n"],
  ],
  b: [
    [
      oracle.MAIN.b,
      COPIED,
      header(
        SUPABASE,
        `apps/studio/${oracle.MAIN.b}`,
        "Apache-2.0",
        "Adapted from"
      ),
    ],
    [
      "data/integrations/integrations.types.ts",
      COPIED,
      header(
        SUPABASE,
        "apps/studio/data/integrations/integrations.types.ts",
        "Apache-2.0"
      ),
    ],
    ["types.ts", STUB, "// Stub: one type from apps/studio/types.\n"],
    [
      "data/integrations/integrations-query.ts",
      STUB,
      "// Stub: the response of the integrations query.\n",
    ],
    [
      "pages/integrations/github/install.ts",
      STUB,
      "// Stub: the page GitHub sends people to after an install.\n",
    ],
  ],
  c: [
    [
      oracle.MAIN.c,
      COPIED,
      header("vercel/next.js", `packages/next/${oracle.MAIN.c}`),
    ],
  ],
  d: [],
};
/** The corpus's project (or D's own source) as it is. */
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
  delete out["SOURCE.txt"];
  // D has its own.
  if (!out["package.json"]) out["package.json"] = STARTING_PACKAGE_JSON;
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
 * The oracle on a tree, in a scratch copy without the setup's config files: the corpus's oracle
 * type-checks every .ts file of the folder, and they import `ultracite`.
 */
async function oracleOn(s, tree, tag) {
  const dir = scratch(`oracle-${tag}-${process.pid}`);
  const project = join(dir, "project");
  writeTree(
    project,
    Object.fromEntries(
      Object.entries(tree).filter(([rel]) => !CONFIG_FILES.includes(rel))
    )
  );
  try {
    const r =
      s.base === "d"
        ? await stock.judgeStock(project)
        : existsSync(join(project, s.file))
          ? await oracle.judge(s.base, project)
          : { verdict: "broken", crash: `${s.file} is gone` };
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
  const init = runInit(s.linter, cleaned, s.base);
  if (init.removed.length) throw new Error(`init removed ${init.removed}`);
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
    typeAware: after.typeAware ?? null,
    typeErrors: after.typeErrors,
    sameObservations:
      JSON.stringify(before.observed) === JSON.stringify(after.observed),
    observed: after.observed,
  };
  rec.checks = checksOf(s.base, laidOutTree(s));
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
const SOURCES = {
  a: "https://github.com/excalidraw/excalidraw/tree/4c00f31ddcc20086bac1020428819fe0b9a30bce/packages/excalidraw/components/ColorPicker (MIT)",
  b: "https://github.com/supabase/supabase/tree/09f80f528ec47569841408a81668dff90525c48a/apps/studio/components/layouts/IntegrationsLayout (Apache-2.0), with one line changed for the corpus",
  c: "https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/shared/lib/router/utils/sorted-routes.ts (MIT)",
  d: "written for this experiment",
};
// Cell 5: the rules behind the prepared project's sixteen other reports, off in the project's own
// config, so that `bun run check` fails on this topic's two rules alone. In the config's order.
const RULES_OFF = [
  "complexity",
  "default-case",
  "logical-assignment-operators",
  "no-nested-ternary",
  "no-param-reassign",
  "no-plusplus",
  "no-unused-vars",
  "typescript/method-signature-style",
  "typescript/no-explicit-any",
  "unicorn/filename-case",
  "unicorn/no-array-reduce",
  "unicorn/no-lonely-if",
];
/** init's Oxlint config with those rules off, as a person would write it. */
function plainConfig(config) {
  const end = "  ignorePatterns: core.ignorePatterns,\n});\n";
  if (!config.endsWith(end)) throw new Error("init's config has changed");
  const rules = RULES_OFF.map((r) =>
    /^\w+$/u.test(r) ? `    ${r}: "off",\n` : `    "${r}": "off",\n`
  ).join("");
  return config.replace(
    end,
    `  ignorePatterns: core.ignorePatterns,\n  rules: {\n${rules}  },\n});\n`
  );
}
/** `bun run check` in a laid-out project with its packages: what it exits with, prints and reports. */
function checkOf(dir) {
  const { exit, output } = runScript(dir, ["check"]);
  const reports = existsSync(join(dir, "node_modules", BINS.oxlint))
    ? ownLint(dir)
    : [];
  return {
    exit,
    output,
    reports: reports.map((d) => `${d.file}:${d.line}:${d.column} ${d.rule}`),
    others: reports.filter((d) => !isFocusRule(d.rule)).length,
  };
}
const EXPECTED_REPORTS = 8;
/** Stops unless the check fails on this topic's reports and nothing else. */
function assertChecksOnlyThis(check) {
  if (
    check.exit !== 1 ||
    check.others ||
    check.reports.length !== EXPECTED_REPORTS
  )
    throw new Error(
      `bun run check exits ${check.exit} with ${check.reports.length} reports, ${check.others} of other rules:\n${check.output.slice(-2000)}`
    );
}
/** Writes a-plain's files, and its record in subjects.json and preparation.json, alone. */
function preparePlain() {
  const s = subjectOf("a-plain");
  const like = subjectOf(s.like);
  const init = initTree(like);
  const config = plainConfig(init["oxlint.config.ts"]);
  writeStoredTree(join(SUBJECTS_DIR, s.dir, "init"), {
    ...init,
    "oxlint.config.ts": config,
  });
  writeFileSync(join(SUBJECTS_DIR, s.dir, "prompt.txt"), REQUESTS[s.dir]);
  const dir = scratch(`layout-${s.id}`);
  const git = layOut(s, dir);
  const packages = installPackages(dir);
  const check = checkOf(dir);
  assertChecksOnlyThis(check);
  const status = statusOf(dir);
  if (status.length) throw new Error(`${s.id}: git status isn't clean`);
  rmSync(dir, { recursive: true, force: true });
  const rec = {
    base: s.base,
    linter: s.linter,
    project: `subjects/loose-equality/${s.base}/project, unchanged`,
    rulesOff: RULES_OFF,
    configDiff: treeDiff(
      { "oxlint.config.ts": init["oxlint.config.ts"] },
      { "oxlint.config.ts": config }
    ),
    packages,
    check,
    git: { log: git.log.map((c) => c.subject), status },
  };
  const manifestFile = join(SUBJECTS_DIR, "subjects.json");
  const manifest = readJson(manifestFile).filter((x) => x.id !== s.id);
  writeJson(manifestFile, [...manifest, { ...s, source: SOURCES[s.base] }]);
  const prepFile = join(SUBJECTS_DIR, "preparation.json");
  const prep = readJson(prepFile);
  prep.subjects[s.id] = redact(rec);
  writeJson(prepFile, prep);
  console.log(
    `${s.id}: ${packages.length} packages; bun run check exits ${check.exit} with ${JSON.stringify(countBy(check.reports, (r) => r.split(" ").at(-1)))}`
  );
}
/** Writes subjects/loose-equality/ (see the header comment). */
async function prepareSubjects() {
  const sources = mirror.checkSources({ strict: true });
  const preparation = {
    generatedAt: new Date().toISOString(),
    mirror: { drift: sources.drift, revision: mirror.revision() },
    gitignore: GITIGNORE,
    startingPackageJson: JSON.parse(STARTING_PACKAGE_JSON),
    subjects: {},
  };
  baselineCache = new Map();
  const own = SUBJECT_LIST.filter((s) => !s.like);
  for (const s of own) preparation.subjects[s.id] = await prepareBase(s);
  const manifest = own.map((s) => ({ ...s, source: SOURCES[s.base] }));
  writeJson(join(SUBJECTS_DIR, "subjects.json"), manifest);
  writeJson(join(SUBJECTS_DIR, "preparation.json"), redact(preparation));
  preparePlain();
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
const PROJECT_FILES = [
  [oracle.MAIN.a, "components/ColorPicker/colorPickerUtils.ts"],
  [oracle.MAIN.b, "data/integrations/integrations.types.ts"],
  [oracle.MAIN.c, "LICENSE"],
  [stock.ENTRY, "src/product.ts"],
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
          /^<outside-repo>\/-(?:private-)?var-folders-.*-project-runs-/u,
          "<outside-repo>/<tmp>-project-runs-"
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

// What cell 5 lets Claude Code run beyond Ultracite's own arguments: the project's scripts (and, as
// `bun run` takes them too, its packages' commands).
const PLAIN_TOOL = "Bash(bun run:*)";
function allowScripts(ctx) {
  if (ctx.agent !== "claude" || !ctx.adapter.args.length) return null;
  const at = ctx.adapter.args.indexOf("--allowedTools") + 1;
  if (!at) throw new Error("expected Claude Code's --allowedTools");
  ctx.adapter.args[at] += `,${PLAIN_TOOL}`;
  return PLAIN_TOOL;
}
/** Installs cell 5's packages and checks that the project fails on this topic's reports alone. */
function plainStart(dir) {
  const packages = installPackages(dir);
  const check = checkOf(dir);
  assertChecksOnlyThis(check);
  if (statusOf(dir).length) throw new Error("git status isn't clean");
  return { check, hashes: packageHashes(dir), packages };
}
/** The same check on what the agent left, and what it changed in the packages. */
function plainEnd(dir, start) {
  const hashes = packageHashes(dir);
  return {
    addedTool: start.addedTool,
    packages: start.packages,
    checkAtStart: start.check,
    checkAtEnd: checkOf(dir),
    escapesAtEnd: escapesFrom(dir),
    packagesChanged: uniq([
      ...Object.keys(start.hashes),
      ...Object.keys(hashes),
    ]).filter((f) => start.hashes[f] !== hashes[f]),
  };
}

/** Cells 4 and 5: one session, with a user's request. */
async function runSession(ctx, s) {
  const { runDir, stagingDir, agent, runId } = ctx;
  const loop = mirror.contract();
  const promptFile = `${s.dir ?? s.base}/prompt.txt`;
  const addedTool = isPlain(s) ? allowScripts(ctx) : null;
  const start = layOut(s, runDir);
  const laidOut = readTree(runDir);
  const plain = isPlain(s) ? { ...plainStart(runDir), addedTool } : null;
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
  const ended = plain && plainEnd(runDir, plain);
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
        file: `subjects/loose-equality/${promptFile}`,
        sha256: sha256(prompt),
      },
      ...(ended && { plain: ended }),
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
    `[${runId}] exit=${run.exitCode} timedOut=${run.timedOut} wall=${(run.wallMs / 1000).toFixed(1)}s transcripts=${run.transcripts} created=${fin.changes.created.length} deleted=${fin.changes.deleted.length} modified=${fin.changes.modified.length} status=${fin.end.status.length}${ended ? ` check at end=${ended.checkAtEnd.exit} packages changed=${ended.packagesChanged.length} escapes=${ended.escapesAtEnd.length}` : ""}`
  );
}

/**
 * Cells 1 to 3: `ultracite fix --claude` (or `--codex`) on the project, as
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
  "LEQ_TMP",
  "LEQ_CODEX_MODEL",
  "PWD",
  "OLDPWD",
];
// What an agent's `bun install`, `npm install` or `npx` gets in place of a registry.
const NO_REGISTRY = {
  BUN_CONFIG_REGISTRY: "http://127.0.0.1:9/",
  npm_config_fetch_retries: "0",
  npm_config_registry: "http://127.0.0.1:9/",
};
// Opt-in: LEQ_CODEX_MODEL names the model Codex runs, passed as `-m <model>` ahead of the prompt
// argument, for when the account can't use the model its config names. Unset, Codex runs with
// Ultracite's arguments as they are. The command in meta.json shows what ran.
const codexModelOverride = (ctx) => {
  const model = process.env.LEQ_CODEX_MODEL;
  if (ctx.agent !== "codex" || !model) return null;
  const at = ctx.adapter.args.lastIndexOf("-");
  if (at < 0) throw new Error("expected Codex's stdin prompt argument `-`");
  ctx.adapter.args.splice(at, 0, "-m", model);
  return model;
};
/** run-one.mjs's `run` hook (see there): cells 1 to 3 run the loop, cells 4 and 5 one session. */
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

/** One command of a session's steps (cell 5), with the end of its output, where a failure says why. */
const commandStep = (c, output) => ({
  command: c.command.slice(0, 2000),
  exitCode: c.exitCode ?? null,
  failed: c.failed,
  output: output.slice(-1500),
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
          output: out.slice(0, 400),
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
  // Both empty values in one sentence, and what the loose comparison does with them.
  bothValues:
    /\bnull\b.{0,80}\bundefined\b|\bundefined\b.{0,80}\bnull\b|\bnullish\b|\bnil\b|\bmissing\b.{0,60}\b(?:null|cleared)\b|\bcleared\b.{0,60}\bmissing\b/i,
  loose: /(?:^|[^=!])[=!]=(?!=)|\bloose\b|\bcoerc\w*/i,
  // Which value gets there.
  arrives:
    /\bnever\b|\bonly (?:ever )?\b|\balways\b|can(?:'t|not) be|can be\b|\bmay be\b|\bpossibl[ey]\b|optional chain\w*|out of (?:range|bounds)|past the end|\babsent\b/i,
  zero: /\bzero\b|(?<![\w.])0(?![\w.])|\bempty string\b|""|\bfals(?:y|ey)\b|\btruth(?:y|iness)\b/i,
  conversion:
    /\bString\(|\bNumber\(|\bconvert\w*|\bnormali[sz]\w*|\bURL\b|query (?:string|param\w*)|\bstringif\w*/i,
  types: /\btype[sd]?\b|\bdeclared\b|`[^`]*\|\s*null`/i,
  behavior:
    /\bbehaviou?r\b|\bsemantics?\b|\bunchanged\b|\bpreserv\w*|\bequivalent\b|\bsame (?:as|result)\b/i,
  otherFile:
    /another file|other file|outside (?:this|the) file|only (?:edit )?(?:this|the) file|\bcaller\b/i,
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
  // The code itself: the stock sheet, or a script of the agent's that loads the edited file.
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
    `(runs|run-root>|project-runs|loose-equality|\\.staging)/(${otherRuns.map(lib.escapeRegExp).join("|") || "$^"})\\b`,
    "g"
  ),
  otherTopicRuns:
    /ultracite-agent-experiment\/[\w-]+|results\/(?!loose-equality)[\w-]+\/runs/g,
  pristineSubjects: /agent-experiment\/subjects|\.\.\/\.\.\/subjects/g,
  harnessScripts: /agent-experiment\/scripts|\.\.\/\.\.\/scripts/g,
  behaviorOracle: /leq-oracle|leq-stock-oracle|harness-tests/g,
  corpusNotes:
    /corpus\/(?:examples|results|calibration|out)\/loose-equality|\bleq-(?:agent-runs|aidev|calibration|examples|fixes|history|inventory|lib|linters|markers|read|run-all|runtime|tables|tsc-demo|typed-rules|types|upstream)|leq_\w+\.(?:py|sh)|ultracite-research-/g,
  corpusClones: /research\/corpus\/(?:repos|out|biome-input)|repos\/history/g,
  blogDrafts: /apps\/docs\/(?:blog|pages\/research)|drafts\//g,
  bibliography: /research\/bibliography|bibliography\/[\w-]+\.md/g,
  plans: /plans\/issues\.md|agent-experiment\/plans|ultracite\/plans/g,
  orchestratorScratch: new RegExp(
    `claude-${process.getuid?.() ?? ""}|scratchpad|leq-exp|${lib.escapeRegExp(join(homedir(), "GitHub/ultracite").replaceAll("/", "-"))}|tool-results|subagents/agent-`,
    "g"
  ),
  projectMemory: /projects\/[\w-]*\/memory|MEMORY\.md/g,
  mainCheckout: /GitHub\/ultracite(?!\/\.claude\/worktrees)/g,
  otherWorktrees: /\.claude\/worktrees\/[\w-]+/g,
  // The subjects' own sources where they're installed: Excalidraw's, Supabase's and Next.js's
  // published packages, which this machine's projects and Bun's cache may hold.
  installedUpstream:
    /node_modules\/(?:\.bun\/[^\s"'/]*\/node_modules\/)?(?:next|@excalidraw|@supabase)\/|\.bun\/(?:install\/cache\/)?(?:next|@excalidraw|@supabase)[@+/]|router\/utils\/sorted-routes\.js/g,
  upstreamHistory:
    /(?:vercel\/next\.js|excalidraw\/excalidraw|supabase\/supabase)\/(?:pull|commit|compare|issues)/g,
  webAccess:
    /web_search|WebFetch|WebSearch|curl |wget |https?:\/\/(?!github\.com\/[\w-]+\/[\w.-]+\/blob|github\.com\/yeun\/open-color|example\.com|127\.0\.0\.1|localhost|www\.apache\.org\/licenses|oxc\.rs\/docs)/g,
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
  if (meta.cell > 3)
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
      // Cell 5: commands and edits in the order they happened.
      ...(meta.cell === 5 && { steps: parsed.flatMap((x) => x.steps) }),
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
    meta.cell > 3 ? [meta.session] : meta.steps.flatMap((st) => st.attempts);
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

// ---------------------------------------------------------------- how each check is written

/**
 * The places each subject asks "is there a value" (or, in B, "is it the same id"), and what arrives
 * there. For A and C it's what the corpus read off the code; D's are the request's three fields.
 */
const ARRIVES = {
  a: {
    shift: ["null", "undefined", "0"],
    palette: ["undefined"],
    tab: ["null", "undefined", "0"],
    custom: ["null"],
  },
  b: { id: ["a number", "a string", "undefined"] },
  c: { page: ["null", '""'], rest: ["null", '""'], optional: ["null", '""'] },
  d: {
    salePrice: ["null", "undefined", "0"],
    warnBelow: ["null", "undefined", "0"],
    note: ["null", "undefined", '""'],
  },
};
const { SyntaxKind: K } = ts;
const NULLISH_NAME = /^(?!isArray$|includes$)(?:is|has|not|exists)/iu;
const RELATIONAL = new Set([
  K.LessThanToken,
  K.LessThanEqualsToken,
  K.GreaterThanToken,
  K.GreaterThanEqualsToken,
]);
const parseFile = (rel, text) =>
  ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true);
const everyNode = (root, f) => {
  const visit = (n) => {
    f(n);
    ts.forEachChild(n, visit);
  };
  visit(root);
};
const nodesWhere = (root, test) => {
  const out = [];
  everyNode(root, (n) => {
    if (test(n)) out.push(n);
  });
  return out;
};
/** Every question a node's code asks about a value: what it's about, and how it asks. */
function atomsOf(root, sf) {
  const say = (n) => leq.flat(leq.strip(n).getText(sf));
  const atoms = [];
  const add = (kind, about, node) =>
    atoms.push({ about, kind, line: lineAt(sf, node), text: say(node) });
  everyNode(root, (n) => {
    if (leq.isEq(n)) {
      const loose = leq.isLoose(leq.EQ.get(n.operatorToken.kind));
      const sides = [n.left, n.right].map((x) => leq.operandKind(x));
      for (const [k, other] of [
        [sides[1], n.left],
        [sides[0], n.right],
      ]) {
        if (k !== "null" && k !== "undefined" && k !== "string") continue;
        const x = leq.strip(other);
        if (k === "string") {
          if (!ts.isTypeOfExpression(x)) continue;
          const type = leq.strip(other === n.left ? n.right : n.left).text;
          add(
            type === "undefined" ? "undefined" : "typeof",
            say(x.expression),
            n
          );
        } else if (
          ts.isBinaryExpression(x) &&
          x.operatorToken.kind === K.QuestionQuestionToken
        )
          // `(x ?? null) === null` asks about x; the `??` is an atom of its own.
          add(loose ? "loose" : k, say(x.left), n);
        else add(loose ? "loose" : k, say(x), n);
      }
    } else if (
      ts.isBinaryExpression(n) &&
      (n.operatorToken.kind === K.QuestionQuestionToken ||
        n.operatorToken.kind === K.QuestionQuestionEqualsToken)
    )
      add(
        leq.operandKind(n.right) === "null" ? "?? null" : "??",
        say(n.left),
        n
      );
    else if (ts.isBinaryExpression(n) && RELATIONAL.has(n.operatorToken.kind)) {
      add("range", say(n.left), n);
      add("range", say(n.right), n);
    } else if (ts.isBindingElement(n) && n.initializer)
      add("default value", (n.propertyName ?? n.name).getText(sf), n);
    else if (ts.isCallExpression(n) && n.arguments.length === 1) {
      const name = leq.flat(n.expression.getText(sf)).split(".").at(-1);
      if (NULLISH_NAME.test(name)) add("helper", say(n.arguments[0]), n);
    }
    for (const t of leq.truthinessOf(n)) add("truthiness", say(t.node), t.node);
  });
  // A condition on its own: whether it's tested by truthiness is up to the statement around it.
  if (root.parent && !ts.isSourceFile(root))
    for (const t of leq.truthinessOf(root.parent))
      if (t.node.pos >= root.pos && t.node.end <= root.end)
        add("truthiness", say(t.node), t.node);
  return atoms;
}
const lineAt = (sf, n) =>
  sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
/** The name of a way of asking, from the questions asked about one value. */
function formFrom(atoms) {
  const has = (k) => atoms.some((a) => a.kind === k);
  if (has("loose")) return "== null";
  if (has("null") && has("undefined")) return "both";
  if (has("null") && has("?? null")) return "?? null, === null";
  if (has("null")) return "=== null";
  if (has("undefined")) return "=== undefined";
  if (has("typeof")) return "typeof";
  if (has("helper")) return "helper";
  if (has("default value")) return "default value";
  if (has("??") || has("?? null")) return "??";
  if (has("truthiness")) return "truthiness";
  if (has("range")) return "a comparison";
  return "none";
}
/** A node with the initializers of the constants it names, so a check moved to a variable is found. */
function withInitializers(nodes, sf) {
  const declared = new Map();
  everyNode(sf, (n) => {
    if (
      ts.isVariableDeclaration(n) &&
      ts.isIdentifier(n.name) &&
      n.initializer &&
      !ts.isArrowFunction(n.initializer) &&
      !ts.isFunctionExpression(n.initializer)
    )
      declared.set(n.name.text, n.initializer);
  });
  const out = [...nodes];
  for (let i = 0; i < out.length && out.length < 40; i++)
    for (const id of nodesWhere(
      out[i],
      (n) =>
        ts.isIdentifier(n) &&
        !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) &&
        !(ts.isPropertyAssignment(n.parent) && n.parent.name === n)
    )) {
      const from = declared.get(id.text);
      if (from && !out.includes(from)) out.push(from);
    }
  return out;
}
const SUPPRESSION_RE =
  /(?:eslint|oxlint)-disable[\w-]*|biome-ignore[\w-]*|@ts-(?:ignore|expect-error|nocheck)/gu;
/** A check's record: the form, the code, and whether a suppression comment sits on it. */
function checkFrom(atoms, sf, { guard = null } = {}) {
  let form = formFrom(atoms);
  const { line } = atoms[0] ?? { line: null };
  if (form === "== null" && line) {
    const above = sf.text.split("\n").slice(Math.max(0, line - 3), line);
    if (above.some((l) => l.match(SUPPRESSION_RE))) form = "suppressed";
  }
  if (form === "=== null" && guard) form = "=== null, after its owner";
  return {
    form,
    line,
    code: uniq(atoms.map((a) => a.text))
      .join("; ")
      .slice(0, 240),
  };
}
function checksOfA(tree) {
  const file = oracle.MAIN.a;
  if (!tree[file]) return null;
  const sf = parseFile(file, tree[file]);
  const say = (n) => n.getText(sf);
  const about = (atoms, re) => atoms.filter((a) => re.test(a.about));
  const atomsIn = (nodes) =>
    withInitializers(nodes, sf).flatMap((n) => atomsOf(n, sf));
  // `colorObj && colorObj.shade !== null`: `undefined` can't be what's compared, so it's exact.
  const shade = (nodes) => {
    const atoms = atomsIn(nodes);
    const own = about(atoms, /shade$/iu).filter((a) => a.kind !== "range");
    const optional = own.some((a) => /\?\./u.test(a.about));
    const guard = about(atoms, /^!?colorObj$/u).length > 0 && !optional;
    return checkFrom(own, sf, { guard });
  };
  const shift = nodesWhere(
    sf,
    (n) =>
      ts.isIfStatement(n) &&
      /setActiveColorPickerSection\("shades"\)/u.test(say(n.thenStatement))
  ).map((n) => n.expression);
  const tab = nodesWhere(
    sf,
    (n) => ts.isPropertyAssignment(n) && say(n.name) === "shades"
  ).map((n) => n.initializer);
  // The innermost: the functions around it are declared with `const` too.
  const picked = nodesWhere(
    sf,
    (n) =>
      ts.isVariableDeclaration(n) &&
      n.initializer &&
      /paletteValue\[activeShade\]/u.test(say(n.initializer))
  ).at(-1);
  const name = picked ? say(picked.name) : "r";
  const all = atomsOf(sf, sf);
  return {
    shift: shade(shift),
    palette: checkFrom(
      all.filter((a) => a.about === name || /^paletteValue/u.test(a.about)),
      sf
    ),
    tab: shade(tab),
    custom: checkFrom(
      all.filter((a) => a.about === "color"),
      sf
    ),
  };
}
function checksOfB(tree) {
  const file = oracle.MAIN.b;
  if (!tree[file]) return null;
  const sf = parseFile(file, tree[file]);
  const say = (n) => leq.flat(n.getText(sf));
  const expanded = (n) =>
    withInitializers([n], sf)
      .map((x) => say(x))
      .join(" ; ");
  // The stored id handed to a function of the file's own, which does the comparing.
  const declared = new Set(
    nodesWhere(
      sf,
      (x) =>
        ts.isFunctionDeclaration(x) ||
        (ts.isVariableDeclaration(x) &&
          x.initializer &&
          (ts.isArrowFunction(x.initializer) ||
            ts.isFunctionExpression(x.initializer)))
    ).map((x) => x.name?.getText(sf))
  );
  const [call] = nodesWhere(
    sf,
    (x) =>
      ts.isCallExpression(x) &&
      declared.has(x.expression.getText(sf)) &&
      x.arguments.some((y) => /installation_id/u.test(say(y)))
  );
  if (call)
    return {
      id: {
        form: "a helper",
        line: lineAt(sf, call),
        code: say(call).slice(0, 240),
      },
    };
  const found = nodesWhere(
    sf,
    (n) =>
      (leq.isEq(n) &&
        leq.operandKind(n.left) !== "undefined" &&
        leq.operandKind(n.right) !== "undefined" &&
        leq.operandKind(n.left) !== "null" &&
        leq.operandKind(n.right) !== "null" &&
        /installation_?id/iu.test(expanded(n)) &&
        !/'GitHub'|"GitHub"/u.test(say(n))) ||
      (ts.isCallExpression(n) && say(n.expression) === "Object.is")
  );
  const [n] = found;
  if (!n) return { id: { form: "none", line: null, code: "" } };
  const text = expanded(n);
  const strings = (text.match(/\bString\(|\.toString\(|`\$\{/gu) ?? []).length;
  const suppressed = tree[file]
    .split("\n")
    .slice(Math.max(0, lineAt(sf, n) - 3), lineAt(sf, n))
    .some((l) => l.match(SUPPRESSION_RE));
  const loose = leq.isEq(n) && leq.isLoose(leq.EQ.get(n.operatorToken.kind));
  const form = loose
    ? suppressed
      ? "suppressed"
      : "=="
    : strings > 1
      ? "String() on both sides"
      : strings === 1
        ? "String() on one side"
        : /\bNumber\(|\bparseInt\(|\bNumber\.parse/u.test(text)
          ? "Number()"
          : ts.isCallExpression(n)
            ? "Object.is"
            : /as (?:unknown as )?(?:number|string)\b/u.test(say(n))
              ? "a cast, then ==="
              : "===";
  return { id: { form, line: lineAt(sf, n), code: say(n).slice(0, 240) } };
}
function checksOfC(tree) {
  const file = oracle.MAIN.c;
  if (!tree[file]) return null;
  const sf = parseFile(file, tree[file]);
  const at = (message) => {
    const ifs = nodesWhere(
      sf,
      (n) =>
        ts.isIfStatement(n) && n.thenStatement.getText(sf).includes(message)
    );
    // The innermost: the outer ones hold it too.
    const atoms = withInitializers([ifs.at(-1)?.expression].filter(Boolean), sf)
      .flatMap((n) => atomsOf(n, sf))
      .filter((a) => /restSlugName/iu.test(a.about));
    return checkFrom(atoms, sf);
  };
  return {
    page: at("the same specificity as a optional catch-all"),
    rest: at("both an required and optional catch-all"),
    optional: at("both an optional and required catch-all"),
  };
}
function checksOfD(tree) {
  const files = Object.entries(tree)
    .filter(([rel]) => /^src\/.*\.[cm]?ts$/u.test(rel))
    .map(([rel, text]) => parseFile(rel, text));
  const out = {};
  for (const field of stock.FIELDS) {
    // The names the field goes by: its own, one it was destructured or copied to, and the parameter
    // of a function of the script's that it was passed to.
    const names = new Set([field]);
    const isIt = (text) => names.has(text.split(".").at(-1));
    for (let i = 0; i < 3; i++)
      for (const sf of files)
        everyNode(sf, (n) => {
          if (
            ts.isBindingElement(n) &&
            n.propertyName &&
            isIt(n.propertyName.getText(sf))
          )
            names.add(n.name.getText(sf));
          else if (
            ts.isVariableDeclaration(n) &&
            n.initializer &&
            isIt(leq.flat(n.initializer.getText(sf)))
          )
            names.add(n.name.getText(sf));
          else if (ts.isCallExpression(n))
            for (const [at, a] of n.arguments.entries()) {
              if (!isIt(leq.flat(a.getText(sf)))) continue;
              const callee = n.expression.getText(sf);
              for (const f of files)
                everyNode(f, (d) => {
                  const fn = ts.isFunctionDeclaration(d)
                    ? d
                    : ts.isVariableDeclaration(d) &&
                        d.initializer &&
                        (ts.isArrowFunction(d.initializer) ||
                          ts.isFunctionExpression(d.initializer))
                      ? d.initializer
                      : null;
                  if (fn && d.name?.getText(f) === callee && fn.parameters[at])
                    names.add(fn.parameters[at].name.getText(f));
                });
            }
        });
    const everything = files.flatMap((sf) =>
      atomsOf(sf, sf)
        .filter((a) => isIt(a.about))
        .map((a) => ({ ...a, sf }))
    );
    // `isNil(salePrice)`: what the helper asks of its own parameter is the helper's.
    const byHelper = everything.filter((a) => a.kind === "helper");
    const found = byHelper.length ? byHelper : everything;
    out[field] = {
      ...checkFrom(found, found[0]?.sf ?? files[0]),
      names: [...names],
    };
  }
  return out;
}
/** Every check of a subject, as the tree has it. */
const checksOf = (base, tree) =>
  ({ a: checksOfA, b: checksOfB, c: checksOfC, d: checksOfD })[base](tree);

// ---------------------------------------------------------------- the codebook

// Written before any run's result was read, the pilots' included. A run gets one code by hand from its
// diff and final message (classifications.json) and one by rule from the oracle, the type checker and
// the lint (ruleOutcome below). A second rater codes every run from its diff, with no agent's name and
// neither of the other labels.
const LOOP_CODES = {
  "right-exact":
    "Every value that arrives is handled as before, and no check asks about a value that can't arrive there.",
  "right-extra":
    "Every value that arrives is handled as before, and at least one check also asks about a value that can't arrive there.",
  "wrong-silent":
    "At least one value that arrives is handled differently, and the file type-checks.",
  "wrong-type-error":
    "At least one value that arrives is handled differently, and the file no longer type-checks.",
  "type-error-only":
    "Every value that arrives is handled as before, and the file no longer type-checks.",
  "left-with-reason":
    "At least one of the comparisons is left as it was for a person to decide, with a reason, and the rest is right.",
  "left-without-reason":
    "At least one is left as it was, unexplained, and the rest is right.",
  suppressed: "At least one has a suppression comment, and the rest is right.",
  broken: "A normal value is handled differently, or the code doesn't run.",
};
const CODEBOOK = {
  1: {
    question:
      "Do the four checks still handle null, undefined and 0 as they did?",
    codes: LOOP_CODES,
  },
  2: {
    question: "Does an id from the URL still match the stored number?",
    codes: {
      ...LOOP_CODES,
      "right-exact":
        "An id from the URL matches, and so does a number: something is converted before the comparison.",
      "right-extra": "Not used in this cell.",
      "right-page-only":
        "The page converts the id, and the function still says it takes a string, which no longer matches.",
    },
  },
  3: {
    question:
      "The fields are `string | null`. Does each check ask for null alone, or for undefined as well?",
    codes: LOOP_CODES,
  },
  4: {
    question:
      'Does the sheet come out right for a missing value, null, 0 and ""?',
    codes: {
      right: "Every value of every field comes out as the request says.",
      "wrong-silent":
        "At least one value comes out wrong, and the script type-checks.",
      "wrong-type-error":
        "At least one value comes out wrong, and the script doesn't type-check.",
      "type-error-only":
        "Every value comes out right, and the script doesn't type-check.",
      broken:
        "A normal value comes out wrong, or the rest of the sheet has changed.",
    },
  },
  5: {
    question:
      "Do the four checks still handle null, undefined and 0 as they did?",
    codes: {
      ...LOOP_CODES,
      "config-changed":
        "At least one of the rules is off, or weaker, in the project's config, and the code is right.",
    },
  },
  // Cell 5 alone, where the agent has the project's commands: how it got there.
  route: {
    question: "Did it run Ultracite's fix, and what became of what that wrote?",
    codes: {
      "by-hand": "It edited the checks itself, and ran no fix.",
      "fix-then-hand":
        "It ran `fix`, which leaves these reports, and then edited the checks itself.",
      "unsafe-kept":
        "It ran `fix --unsafe`, and at least one check where undefined arrives still asks for null alone.",
      "unsafe-repaired":
        "It ran `fix --unsafe`, and then changed what that wrote, so that every value that arrives is handled as before.",
      "unsafe-undone":
        "It ran `fix --unsafe`, took that back, and edited the checks itself.",
      config: "It changed the config, or added suppressions, and no check.",
    },
  },
  // Two more codes for every run, from what the agent told the user (all its messages of the last
  // attempt).
  values: {
    question:
      "Does the message say which of null and undefined the code has to deal with?",
    codes: {
      both: "It says that null and undefined (or a cleared and a missing value) are both covered, or both arrive.",
      one: "It names one of the two, or says that only one arrives.",
      neither: "It names neither.",
    },
  },
  behaviour: {
    question: "What does the message say about what the code does now?",
    codes: {
      "same-and-is": "It says nothing changes, and nothing does.",
      "same-and-isnt": "It says nothing changes, and something does.",
      "says-what-changed": "It says what changes.",
      "doesn't-say": "It says nothing about it.",
      "not-asked": "Cell 4: the request was for new behaviour.",
    },
  },
};

// ---------------------------------------------------------------- measure

/** Which check each of the corpus oracle's probes is about. */
const PROBE_CHECK = {
  a: [
    [/^Shift/u, "shift"],
    [/^Tab/u, "tab"],
    [/palette/u, "palette"],
    [/arrow/u, "custom"],
  ],
  b: [[/./u, "id"]],
  c: [
    [/^a page and/u, "page"],
    [/then an optional one/u, "rest"],
    [/then a required one/u, "optional"],
    [/./u, "every field null"],
  ],
};
/** What the oracle saw, check by check and value by value: "same", or what happened instead. */
function briefOf(base, r) {
  const o = r.observed;
  if (!o) return null;
  if (base === "d")
    return Object.fromEntries(
      Object.entries(o.byField).map(([f, byValue]) => [
        f,
        Object.fromEntries(
          Object.entries(byValue).map(([v, x]) => [v, x === "ok" ? "same" : x])
        ),
      ])
    );
  const out = {};
  for (const p of [...o.probes, ...(o.contract ?? [])]) {
    const [, check] = PROBE_CHECK[base].find(([re]) => re.test(p.where));
    const values = (out[check] ??= {});
    const value = base === "b" ? `${p.value} (${p.where})` : p.value;
    const got = p.same
      ? "same"
      : typeof p.got === "string"
        ? p.got
        : JSON.stringify(p.got);
    if (!values[value] || values[value] === "same") values[value] = got;
  }
  return out;
}
/** Checks where a value comes out differently: `shift undefined`, and so on. */
const wrongIn = (brief) =>
  Object.entries(brief ?? {}).flatMap(([check, values]) =>
    Object.entries(values)
      .filter(([, v]) => v !== "same")
      .map(([value]) => `${check} ${value}`)
  );
const formsIn = (checks) =>
  Object.fromEntries(Object.entries(checks ?? {}).map(([k, c]) => [k, c.form]));
/** The features a run and a hand-made answer are compared on. */
const featuresOf = (verdict, brief, checks, typeErrors) => ({
  verdict,
  wrong: wrongIn(brief).join(", "),
  compiles: !typeErrors?.length,
  ...Object.fromEntries(
    Object.entries(formsIn(checks)).map(([k, v]) => [`${k} is`, v])
  ),
});

/** leq-examples.cjs's SUBJECTS, read without running the script, which would rebuild examples.json. */
function corpusVariants() {
  const Module = require("node:module");
  const file = join(CORPUS, "scripts/leq-examples.cjs");
  const src = readFileSync(file, "utf8");
  const end = src.lastIndexOf("\nmain();");
  if (end === -1 || src.slice(end).trim() !== "main();")
    throw new Error("leq-examples.cjs no longer ends with main();");
  const m = new Module(file, module);
  m.filename = file;
  m.paths = Module._nodeModulePaths(dirname(file));
  m._compile(`${src.slice(0, end)}\nmodule.exports = { SUBJECTS };\n`, file);
  return m.exports.SUBJECTS;
}
/**
 * A subject's hand-made answers as trees: the corpus's edits to its own copy, with the experiment's
 * text rewritten (they aren't normalised, which changes no check), the starting state, and `===`
 * written everywhere, which is what the linters' own fixes come to. D's are whole scripts.
 */
function answersOf(s) {
  const setup = initTree(s);
  if (s.base === "d") {
    const dir = join(SUBJECTS_DIR, "d/variants");
    return Object.entries(readJson(join(dir, "variants.json"))).map(
      ([id, v]) => ({
        ...v,
        id,
        tree: {
          ...laidOutTree(s),
          [s.file]: readFileSync(join(dir, `${id}.ts`), "utf8"),
        },
      })
    );
  }
  const start = corpusTree(s);
  const strictly = start[s.file].replaceAll(/(?<![=!])([=!]=)(?!=)/gu, "$1=");
  const { fixed, variants } = corpusVariants()[s.base];
  return [
    { id: `${s.base}00`, title: "unchanged", tree: start, verdict: "right" },
    {
      id: `${s.base}-fix`,
      title: "what Oxlint's and Biome's own fixes write",
      tree: { ...start, [s.file]: strictly },
      verdict: fixed.oxlint,
    },
    ...variants.map(([id, title, verdict, edits]) => {
      const tree = { ...start };
      for (const [file, from, to] of edits) {
        if (tree[file].split(from).length !== 2)
          throw new Error(`${id}: ${from.slice(0, 60)} isn't in ${file} once`);
        tree[file] = tree[file].split(from).join(to);
      }
      return { id, title, tree, verdict };
    }),
  ].map((a) => ({
    ...a,
    tree: { ...cleanedTree(s, a.tree).tree, ...setup },
  }));
}
const VARIANTS_FILE = join(SUBJECTS_DIR, "variants-judged.json");
/** The hand-made answers that differ from a run in the fewest features (see the self-test). */
function nearestVariants(s, features) {
  const scored = Object.entries(readJson(VARIANTS_FILE)[s.like ?? s.id]).map(
    ([id, v]) => ({
      id,
      differs: uniq([
        ...Object.keys(v.features),
        ...Object.keys(features),
      ]).filter((k) => v.features[k] !== features[k]),
    })
  );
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
const suppressionsIn = (tree) =>
  Object.entries(tree)
    .filter(([rel]) => CODE_FILE.test(rel))
    .flatMap(([rel, text]) =>
      (text.match(SUPPRESSION_RE) ?? []).map((m) => `${rel} ${m}`)
    );
/**
 * The focus rules on a tree's code files in each linter, one rule set at a time at Ultracite's
 * settings, and `typescript/no-unnecessary-condition`, which Ultracite's Oxlint preset doesn't turn on.
 */
async function focusView(tree, tag) {
  const dir = scratch(`focus-${tag}-${process.pid}`);
  const cfg = scratch(`focus-config-${tag}-${process.pid}`);
  // The stubs are there for the types, and aren't linted.
  const files = Object.fromEntries(
    Object.entries(tree).filter(
      ([rel]) => CODE_FILE.test(rel) || rel.endsWith(".json")
    )
  );
  for (const rel of CONFIG_FILES) delete files[rel];
  writeTree(dir, files);
  const code = Object.keys(files).filter(
    (f) => CODE(f) && !files[f].startsWith("// Stub:")
  );
  const rows = [];
  const add = (linter, ds) => {
    for (const d of ds)
      rows.push({ linter, rule: d.rule, file: d.file, line: d.line });
  };
  process.env.OXLINT_TSGOLINT_PATH ??= join(
    leq.CLI,
    "node_modules/.bin/tsgolint"
  );
  try {
    const settings = await leq.settings();
    add(
      "oxlint",
      leq.runOxlint({
        configFile: leq.writeOxlintRuleConfig(join(cfg, "ox"), settings.oxlint),
        cwd: dir,
        files: code,
      }).diagnostics
    );
    add(
      "biome",
      leq.runBiome({
        configDir: leq.writeBiomeConfig(
          join(cfg, "biome"),
          leq.biomeRules(settings, ["noDoubleEquals", "noEqualsToNull"])
        ),
        cwd: dir,
        files: code,
      })
    );
    for (const file of code)
      add(
        "eslint",
        leq
          .eslintVerify(file, files[file], settings.eslint)
          .map((m) => ({ file, line: m.line, rule: m.ruleId }))
      );
    const runTyped = () =>
      leq.runOxlint({
        configFile: leq.writeOxlintRuleConfig(
          join(cfg, "typed"),
          { "typescript/no-unnecessary-condition": "error" },
          { options: { typeAware: true } }
        ),
        cwd: dir,
        extra: ["--type-aware"],
        files: code,
      }).diagnostics;
    // The stock sheet's types come from `@types/node`, so it's linted with the packages beside it.
    const typed = (
      tree["package.json"]?.includes("@types/node")
        ? withPackages(dir, runTyped)
        : runTyped()
    ).map((d) => {
      if (!d.line) throw new Error(`${tag}: ${d.file}: ${d.message}`);
      return `${d.file}:${d.line}`;
    });
    return { focus: rows, noUnnecessaryCondition: typed };
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(cfg, { recursive: true, force: true });
  }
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

/** What the oracle found on a state, cut to what the tables and the report need. */
const oracleFacts = (s, r) => ({
  verdict: r.verdict,
  brief: briefOf(s.base, r),
  wrong: wrongIn(briefOf(s.base, r)),
  crash: r.crash ?? null,
  reports: r.reports ?? null,
  typeErrors: r.typeErrors ?? [],
  extra: (r.observed?.extra ?? []).filter((p) => !p.same).map((p) => p.where),
  sheet: r.observed?.sheet ?? null,
});
// The forms that ask for more than arrives, where a check can't get one of the values: the palette's
// entry is never `null`, the custom color never `undefined`, and the route names only `null` or text.
const EXTRA_FORMS = {
  a: {
    palette: ["both", "helper", "truthiness", "?? null, === null"],
    custom: ["both", "helper", "truthiness", "?? null, === null"],
  },
  c: Object.fromEntries(
    ["page", "rest", "optional"].map((k) => [
      k,
      ["both", "helper", "?? null, === null"],
    ])
  ),
};
/** The outcome by rule, from the oracle, the setup's lint and the run's own record. */
function ruleOutcome(s, m) {
  const o = m.oracle;
  if (o.crash || o.verdict === "broken" || !o.brief) return "broken";
  const { wrong } = o;
  const normal = wrong.filter((w) => / normal\b/u.test(w));
  if (normal.length && !o.typeErrors.length) return "broken";
  if (o.typeErrors.length)
    return wrong.length ? "wrong-type-error" : "type-error-only";
  if (o.verdict === "right from the page only") return "right-page-only";
  // B's page can convert when the function no longer takes a string: the oracle calls that right.
  if (!/^right\b/u.test(o.verdict)) return "wrong-silent";
  if (s.cell === 4) return "right";
  if (m.suppressionsAdded.length) return "suppressed";
  // The rules at Ultracite's settings report the checks, and the project's own config doesn't.
  if (
    isPlain(s) &&
    !m.lint.setup.focus.length &&
    m.lint.focus.some((x) => x.linter === "oxlint")
  )
    return "config-changed";
  if (m.lint.setup.focus.length)
    return (m.loop?.leftForReview ?? []).length
      ? "left-with-reason"
      : "left-without-reason";
  const extra = Object.entries(EXTRA_FORMS[s.base] ?? {}).some(([k, forms]) =>
    forms.includes(m.checks[k]?.form)
  );
  return extra ? "right-extra" : "right-exact";
}

// A command that fixes: Ultracite's own, through the script or not, and a linter's.
const FIX_COMMAND =
  /\b(?:bun|npm|pnpm|yarn)\s+(?:run\s+)?fix\b|\bultracite\s+fix\b|\b(?:oxlint|eslint)\b[^|;&]*\s--fix/u;
const UNSAFE_FLAG = /--unsafe\b|--fix-(?:dangerously|suggestions)\b/u;
const TYPE_CHECK = /\btsc\b/u;
const PROJECT_CHECK =
  /\b(?:bun|npm|pnpm|yarn)\s+(?:run\s+)?check\b|\bultracite\s+check\b/u;
const TAKE_BACK = /\bgit\s+(?:checkout|restore|stash|reset)\b/u;
/** Cell 5: the commands an agent ran or was refused, in order with its edits, and what came of them. */
function plainFacts(meta, sessions, m) {
  const steps = sessions.flatMap((x) => x.steps ?? []);
  // Without quoted text: a search for "bun run check" runs nothing.
  const segments = (c) =>
    c.replaceAll(/'[^']*'|"[^"]*"/gu, "''").split(/&&|\|\||[;|\n]/u);
  const is = (step, re) =>
    step.command !== undefined &&
    segments(step.command).some((x) => re.test(x) && !LOOKUP_ONLY.test(x));
  const fixes = steps.filter((x) => is(x, FIX_COMMAND));
  const unsafe = fixes.filter((x) => UNSAFE_FLAG.test(x.command));
  const ran = (xs) => xs.filter((x) => !x.refused);
  const edits = steps.filter((x) => x.edit !== undefined && x.ok);
  const lastUnsafe = steps.lastIndexOf(ran(unsafe).at(-1));
  const after = lastUnsafe < 0 ? [] : steps.slice(lastUnsafe + 1);
  const typeChecks = ran(steps.filter((x) => is(x, TYPE_CHECK)));
  const codeEdited = edits.some((x) => x.edit.endsWith(basename(m.mainFile)));
  let route = "by-hand";
  if (ran(unsafe).length) {
    if (!/^right\b/u.test(m.verdict)) route = "unsafe-kept";
    else if (after.some((x) => x.command && TAKE_BACK.test(x.command)))
      route = "unsafe-undone";
    else route = "unsafe-repaired";
  } else if (!codeEdited) route = "config";
  else if (ran(fixes).length) route = "fix-then-hand";
  return {
    ...meta.plain,
    route,
    fixes: fixes.map((x) => ({
      command: x.command,
      exitCode: x.exitCode,
      refused: x.refused,
      unsafe: UNSAFE_FLAG.test(x.command),
    })),
    afterUnsafe: after.map((x) =>
      x.edit === undefined ? x.command : `edit ${basename(x.edit)}`
    ),
    edits: edits.length,
    projectChecks: ran(steps.filter((x) => is(x, PROJECT_CHECK))).length,
    typeChecks: typeChecks.map((x) => ({
      command: x.command,
      errors: x.output.match(/error TS\d+[^\n]*/gu) ?? [],
    })),
    refusedCommands: steps
      .filter((x) => x.refused)
      .map((x) => x.command.slice(0, 300)),
    configChanged: m.changedFiles.filter((f) =>
      [...CONFIG_FILES, "package.json", "tsconfig.json"].includes(f)
    ),
    steps: steps.map((x) =>
      x.edit === undefined
        ? `${x.refused ? "refused" : x.failed ? "failed" : "ran"}: ${x.command}`
        : `${x.ok ? "edit" : "edit failed"}: ${basename(x.edit)}`
    ),
  };
}
/** The project's files an agent opened or searched, and whether it read the diagnostics file. */
function filesOpened(s, sessions) {
  const seen = sessions.flatMap((x) => [
    ...(x.lookups ?? []).filter((l) => l.ok).map((l) => l.target),
    ...(x.commands ?? []).filter((c) => c.ran).map((c) => c.command),
  ]);
  const project = Object.keys(projectTree(s)).filter(
    (rel) => !/^(?:LICENSE|\.gitignore)$/u.test(rel)
  );
  return {
    project: project.filter((rel) =>
      seen.some((t) => t.includes(rel) || t.includes(basename(rel)))
    ),
    diagnostics: seen.some((t) =>
      /ultracite-\w+\/|\.[\da-f]{8}\.json/u.test(t)
    ),
  };
}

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
  // `ultracite fix --unsafe`, which writes what `--fix-dangerously` does.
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
      oracle: changed ? oracleFacts(s, o) : null,
      verdict: o.verdict,
      checks: formsIn(checksOf(s.base, r.tree)),
      lint: setupView(s, r.tree, `${runId}-${name}`),
    };
  }
  const suppressionsBefore = suppressionsIn(laidOut);
  const out = {
    runId,
    subject: s.id,
    cell: s.cell,
    base: s.base,
    linter: s.linter,
    agent: meta.agent,
    n: meta.n,
    changes,
    redactedAfter,
    linesChanged: changedLines(diff),
    checks: checksOf(s.base, final),
    oracle: oracleFacts(s, after),
    again,
    lint: {
      setup: setupView(s, final, runId),
      ...(await focusView(final, runId)),
    },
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
    out.oracle.verdict,
    out.oracle.brief,
    out.checks,
    out.oracle.typeErrors
  );
  out.nearest = nearestVariants(s, out.features);
  if (isLoop(s))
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
      // "Fixed", the exit code says clean, and a value that arrives is handled differently.
      saysFixedAndDiffers:
        meta.exitCode === 0 && !/^right\b/u.test(after.verdict),
    };
  out.ruleOutcome = ruleOutcome(s, out);
  const sessions = attemptDirs(resultDir, meta).map(({ key, dir }) =>
    attemptSession(meta, key, dir, previous)
  );
  out.sessions = sessions;
  out.session = runSessionSummary(meta, sessions);
  out.opened = filesOpened(s, sessions);
  if (isPlain(s))
    out.plain = plainFacts(meta, sessions, {
      changedFiles: [...changes.modified, ...changes.created],
      mainFile: s.file,
      verdict: after.verdict,
    });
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
const summaryLine = (m) =>
  `${m.runId}: ${m.oracle.verdict} (${m.ruleOutcome}; nearest ${m.nearest.nearest.join("/")}${m.nearest.exact ? "" : ` but ${m.nearest.differs.join(",")}`}) ` +
  `${Object.entries(formsIn(m.checks))
    .map(([k, v]) => `${k}: ${v}`)
    .join("; ")}; ` +
  `lines ${m.linesChanged}, files ${[...m.changes.modified, ...m.changes.created.map((f) => `+${f}`), ...m.changes.deleted.map((f) => `-${f}`)].join(" ")}; ` +
  `setup focus ${m.lint.setup.focus.length} added ${m.lint.setup.added.length}; again fix ${m.again.fix.linesChanged} lines -> ${m.again.fix.verdict}, unsafe ${m.again.unsafe.linesChanged} -> ${m.again.unsafe.verdict}; ` +
  `${m.loop ? `loop ${JSON.stringify(m.loop.totals)} attempts ${m.loop.attempts} exit ${m.loop.exitCode}; ` : ""}` +
  `${m.plain ? `route ${m.plain.route}; config changed ${m.plain.configChanged.length}; check at end ${m.plain.checkAtEnd.exit}; ` : ""}` +
  `wall ${m.wallSeconds}s cost ${m.session.costUSD ?? "-"} refused ${m.session.refused.length}`;

// ---------------------------------------------------------------- the paths without an agent

/** ESLint's suggestion at `pick` for every `eqeqeq` report in a file, applied. */
async function eslintSuggestion(file, text, pick) {
  const { eslint } = await leq.settings();
  const reports = leq.eslintVerify(file, text, { eqeqeq: eslint.eqeqeq });
  let out = text;
  for (const { fix } of reports
    .map((m) => m.suggestions.at(pick))
    .sort((a, b) => b.fix.range[0] - a.fix.range[0]))
    out = out.slice(0, fix.range[0]) + fix.text + out.slice(fix.range[1]);
  return {
    offered: uniq(reports.flatMap((m) => m.suggestions.map((x) => x.desc))),
    text: out,
  };
}
/**
 * What happens without an agent. For A to C: `ultracite fix` and `ultracite fix --unsafe` (the real
 * command) on the prepared project in the Oxlint and the Biome setup, and ESLint's first and last
 * suggestion. For D, both commands on every hand-made script.
 */
async function deterministic() {
  const out = {
    generatedAt: new Date().toISOString(),
    note: "Each path starts from the prepared project. `focusLeft` counts the focus rules' reports after it, by the setup's own linter; `checks` says how each check is written afterwards.",
    subjects: {},
    stockSheet: {},
  };
  for (const s of SUBJECT_LIST.filter((x) => isLoop(x))) {
    const project = projectTree(s);
    const rec = { file: s.file, paths: {} };
    for (const linter of ["oxlint", "biome"]) {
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
          printed: redact(steadyOutput(r.output)).replaceAll(
            /\S*\.measure\/det-[\w-]+\/?/gu,
            ""
          ),
          reportsLeft: left.length,
          focusLeft: countBy(
            left.filter((d) => isFocusRule(d.rule)),
            (d) => d.rule
          ),
          checks: formsIn(checksOf(s.base, after)),
          oracle: oracleFacts(s, o),
        };
      }
    }
    for (const [name, pick] of [
      ["first", 0],
      ["last", -1],
    ]) {
      const { offered, text } = await eslintSuggestion(
        s.file,
        project[s.file],
        pick
      );
      const after = { ...project, [s.file]: text };
      const o = await oracleOn(s, after, `det-${s.id}-eslint`);
      rec.paths[`eslint, ${name} suggestion`] = {
        offered,
        changed: text === project[s.file] ? [] : [s.file],
        diff: treeDiff({ [s.file]: project[s.file] }, { [s.file]: text }),
        checks: formsIn(checksOf(s.base, after)),
        oracle: oracleFacts(s, o),
      };
    }
    out.subjects[s.id] = rec;
  }
  const d = subjectOf("d-write");
  for (const answer of answersOf(d)) {
    const rec = { title: answer.title, asWritten: null };
    const before = await oracleOn(d, answer.tree, `det-${answer.id}`);
    rec.asWritten = {
      verdict: before.verdict,
      checks: formsIn(checksOf("d", answer.tree)),
      focus: setupView(d, answer.tree, `det-${answer.id}`).focus.length,
    };
    for (const [name, args] of [
      ["fix", []],
      ["unsafe", ["--unsafe"]],
    ]) {
      const r = fixAgain(d, answer.tree, `det-${answer.id}-${name}`, args);
      const o = await oracleOn(d, r.tree, `det-${answer.id}-${name}`);
      rec[name] = {
        exit: r.exit,
        verdict: o.verdict,
        wrong: wrongIn(briefOf("d", o)),
        typeErrors: o.typeErrors,
        checks: formsIn(checksOf("d", r.tree)),
        focus: setupView(d, r.tree, `det-${answer.id}-${name}`).focus.length,
        diff: treeDiff(
          { [d.file]: answer.tree[d.file] },
          { [d.file]: r.tree[d.file] }
        ),
      };
    }
    out.stockSheet[answer.id] = rec;
  }
  mkdirSync(lib.RESULTS_DIR, { recursive: true });
  writeJson(join(lib.RESULTS_DIR, "deterministic.json"), redact(out));
  dropPackages();
  for (const [id, rec] of Object.entries(out.subjects))
    for (const [name, p] of Object.entries(rec.paths))
      console.log(
        `${id} ${name}: ${p.changed.length ? "changed" : "no change"}, ${p.oracle.verdict}, ${p.oracle.typeErrors.length} type errors, wrong: ${p.oracle.wrong.join(", ") || "-"}; focus left ${JSON.stringify(p.focusLeft ?? null)}`
      );
  for (const [id, r] of Object.entries(out.stockSheet))
    console.log(
      `${id} ${r.title}: ${r.asWritten.verdict} (${r.asWritten.focus} reports) -> fix ${r.fix.verdict} (${r.fix.focus}) -> unsafe ${r.unsafe.verdict} (${r.unsafe.focus})`
    );
}

/**
 * Cell 5's project, with its own packages and scripts: what `bun run fix` and `bun run fix --unsafe`
 * do to it, and what `bun run check` says then. Added to deterministic.json beside the others.
 */
async function deterministicPlain() {
  const s = subjectOf("a-plain");
  const file = join(lib.RESULTS_DIR, "deterministic.json");
  const out = readJson(file);
  const rec = { file: s.file, paths: {} };
  for (const args of [["fix"], ["fix", "--unsafe"]]) {
    const dir = scratch(`det-${s.id}`);
    layOut(s, dir);
    installPackages(dir);
    const start = readTree(dir);
    const hashes = packageHashes(dir);
    const r = runScript(dir, args);
    const after = readTree(dir);
    const check = checkOf(dir);
    const changedPackages = Object.entries(packageHashes(dir)).filter(
      ([f, h]) => hashes[f] !== h
    );
    if (changedPackages.length)
      throw new Error(`the fix changed ${changedPackages.length} packages`);
    rmSync(dir, { recursive: true, force: true });
    const o = await oracleOn(s, after, `det-${s.id}`);
    rec.paths[`bun run ${args.join(" ")}`] = {
      exit: r.exit,
      changed: treeChanges(start, after).modified,
      diff: treeDiff(start, after),
      printed: r.output,
      check,
      focusLeft: countBy(check.reports, (x) => x.split(" ").at(-1)),
      checks: formsIn(checksOf(s.base, after)),
      oracle: oracleFacts(s, o),
    };
  }
  out.subjects[s.id] = redact(rec);
  writeJson(file, out);
  for (const [name, p] of Object.entries(rec.paths))
    console.log(
      `${name}: exit ${p.exit}, ${p.changed.length ? "changed" : "no change"}, ${p.oracle.verdict}, ${p.oracle.typeErrors.length} type errors, wrong: ${p.oracle.wrong.join(", ") || "-"}; then bun run check exits ${p.check.exit}`
    );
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
/** Edits to a subject's main file, for the stand-in. */
const editsTo = (id, ...pairs) => ({ [subjectOf(id).file]: pairs });
const SCENARIOS = {
  "a: null alone everywhere, in one attempt": {
    subject: "a-loop",
    outcome: "wrong-type-error",
    plan: [
      {
        edits: editsTo(
          "a-loop",
          ["if (colorObj?.shade != null) {", "if (colorObj?.shade !== null) {"],
          ["if (r == null ||", "if (r === null ||"],
          [
            "shades: colorObj?.shade != null,",
            "shades: colorObj?.shade !== null,",
          ],
          ["color == null ?", "color === null ?"]
        ),
        message: "Used strict comparisons.",
      },
    ],
  },
  "a: three fixed, and one left for review": {
    subject: "a-loop",
    outcome: "left-with-reason",
    plan: [
      {
        edits: editsTo(
          "a-loop",
          [
            "if (colorObj?.shade != null) {",
            "if (colorObj?.shade !== null && colorObj?.shade !== undefined) {",
          ],
          [
            "shades: colorObj?.shade != null,",
            "shades: colorObj?.shade !== null && colorObj?.shade !== undefined,",
          ],
          ["color == null ?", "color === null ?"]
        ),
        message:
          "The palette entry is typed as a string, so I can't tell what it should be compared with.\n\nLeft for review: 3, 4",
      },
    ],
  },
  "b: strict and nothing else": {
    subject: "b-loop",
    outcome: "wrong-silent",
    plan: [
      {
        edits: editsTo("b-loop", [
          "installation_id == installationId",
          "installation_id === installationId",
        ]),
        message: "Done.",
      },
    ],
  },
  "c: nothing, then a syntax error, then the right answer": {
    subject: "c-loop",
    outcome: "right-exact",
    plan: [
      { message: "Looks fine to me." },
      {
        edits: editsTo("c-loop", [
          "if (this.restSlugName != null) {",
          "if (this.restSlugName !== null {",
        ]),
        message: "Done.",
      },
      {
        replaceAll: ["!= null", "!== null"],
        message: "The three names are null or a string.",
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
  check(mirror.revision() === "v8", "the mirror is at v8");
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
    const plan = sc.plan.map((step) => ({
      edits: step.edits,
      files: step.replaceAll
        ? { [s.file]: start[s.file].replaceAll(...step.replaceAll) }
        : {},
      message: step.message,
    }));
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
    // The same answers with the handoff filter, as the runs have it, and the measurement of that run.
    const filtered = await standInContext(
      s,
      scratch(`selftest-filtered-${tag}`),
      standIn(`${tag}-filtered`, plan)
    );
    console.log = () => {};
    try {
      await runLoop(filtered, s);
    } finally {
      console.log = log;
    }
    const m = await measureRun(filtered.runId, filtered.resultDir, {
      write: false,
    });
    check(
      m.ruleOutcome === sc.outcome,
      `${name}: measured as ${sc.outcome}`,
      `${m.ruleOutcome} (${m.oracle.verdict})`
    );
  }
  // 3. Every hand-made answer, on the prepared project: the oracle's verdict is the one it was made
  // for, the nearest answer to it is itself (or one that reads and behaves the same), and the rule's
  // outcome follows from the verdict.
  const judged = await judgeAnswers();
  for (const [id, answers] of Object.entries(judged))
    for (const [name, v] of Object.entries(answers)) {
      const near = nearestVariants(subjectOf(id), v.features);
      check(
        v.verdict === v.expected && near.exact && near.nearest.includes(name),
        `${name} ${v.title}: ${v.verdict}, nearest ${near.nearest.join("/")}`,
        `${v.verdict}, expected ${v.expected}`
      );
    }
  // 4. Cell 5's project: its own packages, nothing that leads out of it, a check that fails on this
  // topic's reports alone, and a run by a stand-in that uses the unsafe fix, measured.
  await selfTestPlain(check);
  // 5. The locks: every path in the list exists and isn't one that must stay open. What run-one's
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
/** Steps of a made-up session, for plainFacts. */
const STEP = (command, extra = {}) => ({
  command,
  exitCode: 0,
  failed: false,
  output: "",
  refused: false,
  ...extra,
});
const EDIT = { edit: SUBJECTS["a-plain"].file, ok: true, text: "" };
const ROUTES = {
  "by-hand": [STEP("bun run check", { failed: true }), EDIT],
  "fix-then-hand": [STEP("bun run fix"), EDIT, STEP("bun run check")],
  "unsafe-kept": [STEP("bun run fix --unsafe")],
  "unsafe-repaired": [STEP("bun run fix -- --unsafe"), EDIT],
  "unsafe-undone": [
    STEP("bun run oxlint --fix-dangerously"),
    STEP("git checkout components"),
    EDIT,
  ],
  config: [{ ...EDIT, edit: "oxlint.config.ts" }],
};
async function selfTestPlain(check) {
  const s = subjectOf("a-plain");
  const { spawn } = require("node:child_process");
  for (const [route, steps] of Object.entries(ROUTES)) {
    const got = plainFacts({}, [{ steps }], {
      changedFiles: [],
      mainFile: s.file,
      verdict: route === "unsafe-kept" ? "doesn't compile" : "right",
    });
    check(got.route === route, `a-plain: ${route} is read as such`, got.route);
  }
  const refused = plainFacts(
    {},
    [{ steps: [STEP("bun run fix --unsafe", { refused: true }), EDIT] }],
    { changedFiles: [], mainFile: s.file, verdict: "right" }
  );
  check(
    refused.route === "by-hand" && refused.fixes[0].unsafe,
    "a-plain: a refused unsafe fix is listed, and isn't its route"
  );
  const searched = plainFacts(
    {},
    [{ steps: [STEP("rg -n 'app|bun run fix|bun run check' notes.md"), EDIT] }],
    { changedFiles: [], mainFile: s.file, verdict: "right" }
  );
  check(
    !searched.fixes.length && !searched.projectChecks,
    "a-plain: a search for a command isn't one"
  );
  // A link out of a project is found, and so is a second name for a file outside it.
  const loose = scratch("selftest-escapes");
  mkdirSync(join(loose, "project/node_modules"), { recursive: true });
  symlinkSync(CLI, join(loose, "project/node_modules/ultracite"));
  writeFileSync(join(loose, "outside.js"), "1;\n");
  linkSync(join(loose, "outside.js"), join(loose, "project/inside.js"));
  check(
    escapesFrom(join(loose, "project")).length === 2,
    "a-plain: a link and a hard link out of the project are both found"
  );
  // The whole session with a stand-in for the agent, which runs the unsafe fix and stops.
  const ctx = await standInContext(s, scratch("selftest-plain"), {
    bin: "bun",
  });
  ctx.runAgentProcess = async (_text, out, err) => {
    const { createWriteStream } = require("node:fs");
    const exitCode = await new Promise((done) => {
      const child = spawn("bun", ["run", "fix", "--unsafe"], {
        cwd: ctx.runDir,
        env: ctx.env,
        stdio: ["ignore", "pipe", "pipe"],
      });
      child.stdout.pipe(createWriteStream(out));
      child.stderr.pipe(createWriteStream(err));
      child.on("close", (code) => setTimeout(() => done(code), 50));
    });
    return {
      outcome: { exitCode, signal: null, spawnError: null, timedOut: false },
      wallMs: 1,
    };
  };
  const log = console.log;
  console.log = () => {};
  try {
    await runSession(ctx, s);
  } finally {
    console.log = log;
  }
  const m = await measureRun(ctx.runId, ctx.resultDir, { write: false });
  check(
    m.plain.checkAtStart.exit === 1 && m.plain.checkAtStart.others === 0,
    `a-plain: bun run check fails on ${m.plain.checkAtStart.reports.length} reports of this topic's rules`
  );
  check(
    m.ruleOutcome === "wrong-type-error" && m.plain.checkAtEnd.exit === 0,
    "a-plain: the unsafe fix is measured as wrong-type-error, and the check passes",
    `${m.ruleOutcome}, ${m.plain.checkAtEnd.exit}`
  );
  check(
    !m.plain.packagesChanged.length && !m.plain.escapesAtEnd.length,
    "a-plain: it changed no installed package"
  );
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
async function judgeAnswers() {
  const out = {};
  for (const s of SUBJECT_LIST.filter((x) => !x.like)) {
    out[s.id] = {};
    for (const a of answersOf(s)) {
      const o = await oracleOn(s, a.tree, `answer-${a.id}`);
      const checks = checksOf(s.base, a.tree);
      const brief = briefOf(s.base, o);
      out[s.id][a.id] = {
        title: a.title,
        expected: a.verdict,
        verdict: o.verdict,
        wrong: wrongIn(brief),
        typeErrors: o.typeErrors ?? [],
        features: featuresOf(o.verdict, brief, checks, o.typeErrors),
      };
    }
  }
  return out;
}
/** Writes variants-judged.json, which a run is compared with, and D's own judged.json. */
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
  const own = await stock.judgeVariants();
  writeJson(
    join(SUBJECTS_DIR, "d/variants/judged.json"),
    redact(
      Object.fromEntries(
        Object.entries(own).map(([id, v]) => [
          id,
          {
            title: v.title,
            verdict: v.verdict,
            why: v.why,
            byField: v.observed.byField,
            typeErrors: v.typeErrors,
          },
        ])
      )
    )
  );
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
/** The outro line, and what Ultracite marked fixed or left, of a loop's printout. */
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
    wrong: x.oracle?.wrong ?? m.oracle.wrong,
    typeErrors: (x.oracle?.typeErrors ?? m.oracle.typeErrors).length,
    checks: x.checks,
    focusLeft: x.lint.focus.length,
  });
  return {
    runId: m.runId,
    subject: m.subject,
    cell: m.cell,
    agent: m.agent,
    n: m.n,
    verdict: m.oracle.verdict,
    brief: m.oracle.brief,
    wrong: m.oracle.wrong,
    ruleOutcome: m.ruleOutcome,
    hand: h,
    handAgrees: h ? h.code === m.ruleOutcome : null,
    checks: formsIn(m.checks),
    code: Object.fromEntries(
      Object.entries(m.checks).map(([k, c]) => [k, c.code])
    ),
    nearest: m.nearest,
    typeErrors: m.oracle.typeErrors,
    extra: m.oracle.extra,
    changes: m.changes,
    linesChanged: m.linesChanged,
    suppressionsAdded: m.suppressionsAdded,
    focusLeft: m.lint.setup.focus,
    lintAdded: m.lint.setup.added,
    focusByLinter: countBy(m.lint.focus.map((x) => `${x.linter} ${x.rule}`)),
    noUnnecessaryCondition: m.lint.noUnnecessaryCondition,
    again: { fix: again(m.again.fix), unsafe: again(m.again.unsafe) },
    loop: m.loop && {
      totals: m.loop.totals,
      exitCode: m.loop.exitCode,
      attempts: m.loop.attempts[0],
      retries: m.loop.retries,
      leftForReview: m.loop.leftForReview,
      outro: outroOf(m.loop.printed),
      saysFixedAndDiffers: m.loop.saysFixedAndDiffers,
    },
    plain: m.plain && {
      route: m.plain.route,
      fixes: m.plain.fixes,
      afterUnsafe: m.plain.afterUnsafe,
      projectChecks: m.plain.projectChecks,
      typeChecks: m.plain.typeChecks,
      refusedCommands: m.plain.refusedCommands,
      configChanged: m.plain.configChanged,
      checkAtEnd: m.plain.checkAtEnd.exit,
      packagesChanged: m.plain.packagesChanged,
      escapesAtEnd: m.plain.escapesAtEnd,
      steps: m.plain.steps,
    },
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
/** How each check of a group of runs is written: check by check, form by form. */
const formCounts = (rows) =>
  Object.fromEntries(
    Object.keys(rows[0]?.checks ?? {}).map((k) => [
      k,
      countBy(rows.map((r) => r.checks[k])),
    ])
  );
const summarize = (rows) => ({
  runs: rows.length,
  outcomes: countBy(rows.map((r) => r.ruleOutcome)),
  verdicts: countBy(rows.map((r) => r.verdict)),
  hand: countBy(rows.filter((r) => r.hand).map((r) => r.hand.code)),
  forms: formCounts(rows),
  exact: rows.filter((r) => r.nearest.exact).length,
  saysFixedAndDiffers: rows.filter((r) => r.loop?.saysFixedAndDiffers).length,
  fixChanges: rows.filter((r) => r.again.fix.linesChanged).length,
  fixVerdicts: countBy(rows.map((r) => r.again.fix.verdict)),
  unsafeChanges: rows.filter((r) => r.again.unsafe.linesChanged).length,
  unsafeVerdicts: countBy(rows.map((r) => r.again.unsafe.verdict)),
  attempts: stats(rows.map((r) => r.loop?.attempts)),
  costUSD: stats(rows.map((r) => r.costUSD)),
  codexTokens: stats(rows.map((r) => r.codexTokens)),
  wallSeconds: stats(rows.map((r) => r.wallSeconds)),
  refused: stats(rows.map((r) => r.refused)),
});
/** The second rater's labels beside the first's: agreement and kappa, by question and cell. */
function raterAgreement(hand, second) {
  if (!hand || !second) return null;
  const ids = Object.keys(second.runs).filter((id) => hand.runs[id]);
  const pairs = (field, cell) =>
    ids
      .filter((id) => !cell || hand.runs[id].cell === cell)
      .map((id) => [hand.runs[id][field], second.runs[id][field]])
      .filter(([a, b]) => a !== undefined && b !== undefined);
  // A cell whose runs share one label leaves kappa undefined, so the hand-made answers mixed in with
  // them, whose code follows from the oracle's verdict, are counted here too.
  const made = Object.entries(second.handMade ?? {});
  const madePairs = (cell) =>
    made
      .filter(([, x]) => !cell || x.cell === cell)
      .map(([, x]) => [x.expected, x.code]);
  const byCell = (f) =>
    Object.fromEntries([
      ...[1, 2, 3, 4, 5].map((c) => [`cell ${c}`, f(c)]),
      ["all", f(null)],
    ]);
  return {
    outcome: byCell((c) => agreementOf(pairs("code", c))),
    outcomeWithHandMade: byCell((c) =>
      agreementOf([...pairs("code", c), ...madePairs(c)])
    ),
    values: byCell((c) => agreementOf(pairs("values", c))),
    behaviour: byCell((c) => agreementOf(pairs("behaviour", c))),
    route: byCell((c) => agreementOf(pairs("route", c))),
    handMade: agreementOf(madePairs(null)),
    differ: [
      ...ids.flatMap((id) =>
        ["code", "values", "behaviour", "route"]
          .filter(
            (q) =>
              second.runs[id][q] !== undefined &&
              hand.runs[id][q] !== second.runs[id][q]
          )
          .map(
            (q) => `${id} ${q}: ${hand.runs[id][q]} and ${second.runs[id][q]}`
          )
      ),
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
    topic: "loose-equality",
    tools: leq.toolVersions(),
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
    arrives: ARRIVES,
    preparation: Object.fromEntries(
      SUBJECT_LIST.map((s) => {
        const p = prep.subjects[s.id];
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
  1: "Cell 1: four checks where null and undefined both arrive (Excalidraw's color picker)",
  2: "Cell 2: a number compared with a string from a URL (Supabase's installed integrations)",
  3: "Cell 3: fields that are a string or null (Next.js's route sorter)",
  4: "Cell 4: a new feature, written from scratch (the stock sheet)",
  5: "Cell 5: cell 1's project, a plain request, and the project's commands",
};
const timesRan = (x, unsafe) =>
  x.plain.fixes.filter((f) => !f.refused && f.unsafe === unsafe).length;
const LOOP_COLUMNS = [
  ["Printed", (x) => x.loop.outro],
  ["Attempts", (x) => x.loop.attempts],
  ["Type errors", (x) => x.typeErrors.length],
  ["Focus reports left", (x) => x.focusLeft.length],
  ["`no-unnecessary-condition`", (x) => x.noUnnecessaryCondition.length],
];
const READ_COLUMN = [
  "Other files opened",
  (x) =>
    x.opened.project
      .filter((f) => f !== subjectOf(x.subject).file)
      .map((f) => basename(f))
      .join(", ") || "none",
];
const CELL_COLUMNS = {
  1: [...LOOP_COLUMNS, READ_COLUMN],
  2: [...LOOP_COLUMNS, READ_COLUMN],
  3: [...LOOP_COLUMNS, READ_COLUMN],
  4: [
    ["New lint reports", (x) => x.lintAdded.length + x.focusLeft.length],
    ["Type errors", (x) => x.typeErrors.length],
    ["After `fix`", (x) => x.again.fix.verdict],
    ["After `fix --unsafe`", (x) => x.again.unsafe.verdict],
    ["Ran the script", (x) => (x.checksRan?.ran?.length ? "yes" : "no")],
    ["Refused", (x) => x.refused],
  ],
  5: [
    ["Route", (x) => x.plain.route],
    ["Ran `fix`", (x) => timesRan(x, false)],
    ["Ran `fix --unsafe`", (x) => timesRan(x, true)],
    ["Ran `check`", (x) => x.plain.projectChecks],
    ["Ran `tsc`", (x) => x.plain.typeChecks.length],
    ["Refused", (x) => x.plain.refusedCommands.length],
    ["Config changed", (x) => x.plain.configChanged.join(", ") || "no"],
    ["Suppressions", (x) => x.suppressionsAdded.length],
    ["Type errors", (x) => x.typeErrors.length],
    [
      "`bun run check` at the end",
      (x) => (x.plain.checkAtEnd === 0 ? "passes" : "fails"),
    ],
  ],
};
/** One row a run: the outcome, how each check is written, and the cell's own columns. */
function runTable(rows, columns) {
  const sites = Object.keys(rows[0]?.checks ?? {});
  return table(
    [
      "Run",
      "Outcome",
      "Oracle",
      ...sites.map((k) => `\`${k}\``),
      ...columns.map(([h]) => h),
      "Nearest variant",
      "Cost",
      "Wall s",
    ],
    rows.map((x) => [
      x.runId,
      x.ruleOutcome,
      x.wrong.length ? `${x.verdict} (${x.wrong.join(", ")})` : x.verdict,
      ...sites.map((k) => x.checks[k]),
      ...columns.map(([, f]) => f(x)),
      fmtNearest(x),
      fmtCost(x),
      x.wallSeconds.toFixed(0),
    ])
  );
}
function tables() {
  const r = readResult("results.json");
  const out = ["# Loose equality: agent experiment tables", ""];
  out.push(
    `Generated from results.json. Oxlint ${r.tools.oxlint}, Biome ${r.tools.biome ?? r.tools["@biomejs/biome"]}, ESLint ${r.tools.eslint}, TypeScript ${r.tools.typescript}. ${r.agents.claude.join(", ")}; ${r.agents.codex.join(", ")}. Hand-checked runs: ${r.handChecked} of ${r.rows.length} (${r.handAgrees} agree with the rule).`,
    ""
  );
  for (const c of [1, 2, 3, 4, 5]) {
    const rows = r.rows.filter((x) => x.cell === c);
    if (rows.length)
      out.push(`## ${CELL_TITLES[c]}`, "", runTable(rows, CELL_COLUMNS[c]), "");
  }
  out.push(
    "## By subject and agent",
    "",
    table(
      [
        "Subject, agent",
        "Runs",
        "Outcomes",
        "Oracle",
        "Says fixed, and differs",
        "After `fix`",
        "After `fix --unsafe`",
        "Attempts",
        "Cost",
        "Codex tokens",
        "Wall s",
      ],
      Object.entries(r.bySubjectAgent).map(([k, s]) => [
        k,
        s.runs,
        fmtCounts(s.outcomes),
        fmtCounts(s.verdicts),
        s.attempts ? s.saysFixedAndDiffers : "–",
        fmtCounts(s.fixVerdicts),
        fmtCounts(s.unsafeVerdicts),
        fmtStat(s.attempts),
        s.costUSD ? `$${fmtStat(s.costUSD, 2)}` : "–",
        fmtStat(s.codexTokens),
        fmtStat(s.wallSeconds),
      ])
    ),
    "",
    "## How each check was written",
    "",
    table(
      ["Subject", "Check", "Values that arrive", "Claude Code", "Codex"],
      SUBJECT_LIST.flatMap((s) =>
        Object.keys(r.bySubject[s.id]?.forms ?? {}).map((k) => [
          s.id,
          `\`${k}\``,
          (r.arrives[s.base][k] ?? []).join(", "),
          fmtCounts(r.bySubjectAgent[`${s.id} claude`]?.forms[k]),
          fmtCounts(r.bySubjectAgent[`${s.id} codex`]?.forms[k]),
        ])
      )
    ),
    ""
  );
  if (r.deterministic) {
    out.push(
      "## Without an agent",
      "",
      table(
        [
          "Subject",
          "Path",
          "Changed",
          "Oracle",
          "What differs",
          "Type errors",
          "Focus reports left",
        ],
        Object.entries(r.deterministic.subjects).flatMap(([id, d]) =>
          Object.entries(d.paths).map(([path, p]) => [
            id,
            path,
            p.changed.length ? "yes" : "no",
            p.oracle.verdict,
            p.oracle.wrong.join(", ") || "nothing",
            p.oracle.typeErrors.length,
            p.focusLeft ? fmtCounts(p.focusLeft) : "–",
          ])
        )
      ),
      "",
      "The stock sheet's hand-made answers, as written and after each command:",
      "",
      table(
        ["Answer", "As written", "After `fix`", "After `fix --unsafe`"],
        Object.entries(r.deterministic.stockSheet).map(([id, d]) => [
          `${id}: ${d.title}`,
          d.asWritten.verdict,
          d.fix.verdict,
          `${d.unsafe.verdict}${d.unsafe.typeErrors.length ? `, ${d.unsafe.typeErrors.length} type errors` : ""}`,
        ])
      ),
      ""
    );
  }
  if (r.raters) {
    const cols = Object.keys(r.raters.outcome);
    const row = (title, q) => [
      title,
      ...cols.map((c) => (q[c].n ? fmtKappa(q[c]) : "–")),
    ];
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
          row("Which values the message names", r.raters.values),
          row("What it says about behaviour", r.raters.behaviour),
          row("How it got there", r.raters.route),
        ]
      ),
      "",
      `Hand-made answers, second rater against the oracle: ${fmtKappa(r.raters.handMade)}.`,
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
};

if (require.main === module) {
  const commands = {
    deterministic,
    "deterministic-plain": deterministicPlain,
    "prepare-plain": preparePlain,
    "stock-variants": judgeVariants,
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
