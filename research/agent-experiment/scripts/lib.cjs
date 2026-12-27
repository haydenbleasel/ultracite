// Shared tooling for the agent experiment. Nothing is installed: ESLint and
// @typescript-eslint/parser are resolved from this repo's packages/cli, and Biome from its
// node_modules (read-only), via the corpus harness's resolver (research/corpus/scripts/tools.cjs).
"use strict";

const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const { homedir, tmpdir, userInfo } = require("node:os");
const { basename, join, resolve } = require("node:path");

const CENSUS_DIR = resolve(__dirname, "../../corpus/scripts");
const tools = require(join(CENSUS_DIR, "tools.cjs"));
const { plugin: census, collector } = require(
  join(CENSUS_DIR, "census-plugin.cjs")
);

const { ESLint, tsParser } = tools.load();
const HERE = resolve(__dirname, "..");
const REPO_ROOT = tools.ULTRACITE;
const AGENT_LIMIT = 15;

// One post's runs and results live in results/<topic>/. Agents run in RUN_ROOT, outside the
// repo, so they don't load its CLAUDE.md or AGENTS.md (or this harness) from a parent
// directory; run-one.mjs copies each run's artifacts back afterwards.
const TOPIC = process.env.RESEARCH_TOPIC ?? "cognitive-complexity";
const RESULTS_DIR = join(HERE, "results", TOPIC);
const RUNS_DIR = join(RESULTS_DIR, "runs");
const RUN_ROOT = resolve(
  process.env.AGENT_EXPERIMENT_RUN_ROOT ??
    join(tmpdir(), "ultracite-agent-experiment", TOPIC)
);

const subjectPath = (subject) => join(HERE, subject.path);

// Lint or tool config an agent might create to silence the rule instead of fixing it.
const CONFIG_FILE =
  /^(eslint\.config\.|\.eslintrc|biome\.jsonc?$|\.oxlintrc|oxlint\.config\.|package\.json$|tsconfig.*\.json$|\.prettierrc)/;

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
const EMAIL = /\b[\w.%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}\b/gi;
// The OS account name as a whole word, e.g. the owner column of `ls -l` output an agent's
// tool call printed (added with the security-rules topic; no earlier run contains it).
const USER_NAME = userInfo().username;
const USER_WORD = USER_NAME
  ? new RegExp(`\\b${USER_NAME.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "g")
  : null;

/**
 * Replaces machine-specific paths, session ids and email addresses in anything written to a
 * committed file, so run artifacts never carry a home directory, temp path, session id or an
 * account's email (an agent can print one, e.g. from `git log`).
 */
const redact = (value) => {
  // macOS resolves /tmp and /var through /private, and agents report either form.
  const replacements = [
    [`/private${RUN_ROOT}`, "<run-root>"],
    [RUN_ROOT, "<run-root>"],
    [HERE, "<experiment>"],
    [REPO_ROOT, "<repo>"],
    [`/private${tmpdir()}`, "<tmp>"],
    [tmpdir(), "<tmp>"],
    [homedir(), "~"],
  ];
  const text = replacements
    .reduce(
      (acc, [from, to]) => acc.split(from).join(to),
      JSON.stringify(value)
    )
    // macOS's per-user temp root above $TMPDIR (/var/folders/<xx>/<id>), which an agent
    // exploring parent directories can print.
    .replace(
      /(\/private)?\/var\/folders\/[^/"\s\\]+(\/[^/"\s\\]+)?/g,
      "<os-tmp-root>"
    )
    // A subagent's transcript is named after its id.
    .replace(/\bagent-a[0-9a-f]{16}\.jsonl/g, "<agent-log>.jsonl");
  // Emails are replaced in the parsed strings, not the JSON text, so an escape such as `\n`
  // right before an address can't be mangled.
  const scrub = (v) => {
    if (typeof v === "string") {
      const s = v.replace(EMAIL, "<email>");
      return USER_WORD ? s.replace(USER_WORD, "<user>") : s;
    }
    if (Array.isArray(v)) return v.map(scrub);
    if (v && typeof v === "object") {
      return Object.fromEntries(
        Object.entries(v).map(([k, x]) => [k, scrub(x)])
      );
    }
    return v;
  };
  return scrub(JSON.parse(text.replace(UUID, "<uuid>")));
};

const parserOptions = {
  parser: tsParser,
  ecmaVersion: "latest",
  sourceType: "module",
};

/**
 * Ultracite's ESLint adapter (packages/cli/src/agent-fix/linters.ts, parseEslintDiagnostics):
 * { column, file, line, message, raw, rule, severity } — no `help` or `url` for ESLint.
 */
function toUltraciteDiagnostics(result) {
  return (result.messages ?? []).map((message) => ({
    column: message.column ?? 1,
    file: result.filePath,
    line: message.line ?? 1,
    message: message.message ?? "",
    raw: message,
    rule: message.ruleId ?? "eslint",
    severity: message.severity === 2 ? "error" : "warning",
  }));
}

const CYCLO_RE = /has a complexity of (\d+)\. Maximum allowed is 0\./;
const DEPTH_RE = /Blocks are nested too deeply \((\d+)\)/;
const keyOfMsg = (m) => `${m.line}:${m.column}:${m.endLine}:${m.endColumn}`;

/**
 * Every function in the file (census: ESLint's `:function` selector), joined with its ESLint core
 * cyclomatic `complexity` (classic, max 0; every function reports) and ESLint core `max-depth`
 * (max 0; the deepest block nesting reported inside the function, 0 if none). attachBiome adds the
 * cognitive score.
 * Inline config is ignored so suppressed functions are still measured.
 */
async function scoreFunctions(file) {
  const eslint = new ESLint({
    cwd: resolve(file, ".."),
    overrideConfigFile: true,
    ignore: false,
    overrideConfig: [
      {
        files: ["**/*.ts"],
        languageOptions: parserOptions,
        linterOptions: {
          noInlineConfig: true,
          reportUnusedDisableDirectives: "off",
        },
        plugins: { census },
        rules: {
          complexity: ["error", { max: 0, variant: "classic" }],
          "max-depth": ["error", { max: 0 }],
          "census/functions": "error",
        },
      },
    ],
  });
  const [result] = await eslint.lintFiles([file]);
  const fatal = result.messages.filter((m) => m.fatal);
  if (fatal.length > 0) {
    return {
      parseError: fatal
        .map((m) => `${m.line}:${m.column} ${m.message}`)
        .join("; "),
      functions: [],
    };
  }
  const entry = collector.get(result.filePath) ?? { functions: [] };
  const fns = entry.functions.map((f) => ({
    name: f.name,
    kind: f.kind,
    startLine: f.startLine,
    endLine: f.endLine,
    lines: f.lines,
    nestedIn:
      f.parentIndex === null ? null : entry.functions[f.parentIndex].name,
    range: f.range,
    headStart: f.headStart,
    bodyStart: f.bodyStart,
    cognitive: null,
    cyclomatic: null,
    maxDepth: 0,
    _eslintKey: f.eslintKey,
  }));
  const byEslint = new Map(fns.map((f) => [f._eslintKey, f]));
  const unmatched = [];
  for (const m of result.messages) {
    if (m.ruleId === "complexity") {
      const fn = byEslint.get(keyOfMsg(m));
      if (fn) fn.cyclomatic = Number(CYCLO_RE.exec(m.message)[1]);
      else unmatched.push(m);
    } else if (m.ruleId === "max-depth") {
      // max-depth reports the block node; attribute it to the innermost function containing it.
      const depth = Number(DEPTH_RE.exec(m.message)[1]);
      const pos = { line: m.line, column: m.column };
      const fn = innermostContaining(fns, pos);
      if (fn) fn.maxDepth = Math.max(fn.maxDepth, depth);
      else unmatched.push(m);
    }
  }
  for (const f of fns) {
    delete f._eslintKey;
  }
  return { parseError: null, functions: fns, unmatched };
}

function innermostContaining(fns, pos) {
  // Functions are in source order; the last one whose line span contains the position and
  // starts before it is the innermost (good enough for these small single files).
  let best = null;
  for (const f of fns) {
    const startsBefore =
      f.headStart.line < pos.line ||
      (f.headStart.line === pos.line && f.headStart.column <= pos.column);
    if (startsBefore && f.endLine >= pos.line) best = f;
  }
  return best;
}

// ---------------------------------------------------------------- Biome (cognitive complexity)

/** A Biome config with cognitive complexity on, at `limit`, and nothing else. */
const biomeConfig = (limit) =>
  `${JSON.stringify(
    {
      root: true,
      vcs: { enabled: false },
      files: { ignoreUnknown: true },
      formatter: { enabled: false },
      assist: { enabled: false },
      linter: {
        enabled: true,
        rules: {
          recommended: false,
          complexity: {
            noExcessiveCognitiveComplexity: {
              level: "error",
              options: { maxAllowedComplexity: limit },
            },
          },
        },
      },
    },
    null,
    2
  )}\n`;

const BIOME_CONFIG_DIR = join(HERE, "biome-config");
writeFileSync(join(BIOME_CONFIG_DIR, "biome.json"), biomeConfig(1));

/**
 * The lint the agent's diagnostic comes from: Biome's noExcessiveCognitiveComplexity at 15 and
 * nothing else, run as Ultracite's Biome adapter runs it (`biome check --write --reporter=json`,
 * from the file's own folder). Nothing is written, since the rule has no fix and the formatter is
 * off. `honorInlineConfig` true mirrors what Ultracite's re-lint would see (a biome-ignore comment
 * would hide the error); false measures whether the error genuinely cleared.
 */
function lintCognitive(
  file,
  { honorInlineConfig = true, limit = AGENT_LIMIT } = {}
) {
  const configDir = join(HERE, "lint-configs", "cognitive-complexity");
  mkdirSync(configDir, { recursive: true });
  writeFileSync(join(configDir, "biome.json"), biomeConfig(limit));
  const cwd = mkdtempSync(join(tmpdir(), "cognitive-lint-"));
  try {
    const text = readFileSync(file, "utf8");
    writeFileSync(
      join(cwd, basename(file)),
      honorInlineConfig ? text : text.replace(/biome-ignore/g, "biome_ignore")
    );
    // Loaded here because the mirror reads the CLI's source when it loads.
    const { biomePass } = require("./ultracite-adapters.cjs");
    const { diagnostics } = biomePass({
      configDir,
      cwd,
      files: [basename(file)],
    });
    return { diagnostics };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

/**
 * Biome's noExcessiveCognitiveComplexity at maxAllowedComplexity 1 (the lowest allowed).
 * The file is copied into biome-input/<tag>/ (no config files there) and linted with only our
 * config. `biome-ignore` is neutralised (same length) so suppressed functions are measured.
 * Biome only reports scores > 1, so an unreported function scored 0 or 1.
 */
function biomeScores(file, tag) {
  const dir = join(HERE, "biome-input", tag);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const text = readFileSync(file, "utf8").replace(
    /biome-ignore/g,
    "biome_ignore"
  );
  const copy = join(dir, basename(file));
  writeFileSync(copy, text);
  let stdout;
  try {
    stdout = execFileSync(
      process.execPath,
      [
        tools.biomeBin,
        "lint",
        `--config-path=${BIOME_CONFIG_DIR}`,
        "--reporter=json",
        "--max-diagnostics=none",
        "--only=complexity/noExcessiveCognitiveComplexity",
        copy,
      ],
      { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
    );
  } catch (error) {
    stdout = error.stdout;
    if (!stdout) throw error;
  }
  const report = JSON.parse(stdout);
  const lines = text.split("\n");
  const scores = [];
  const other = [];
  for (const d of report.diagnostics ?? []) {
    if (d.category !== "lint/complexity/noExcessiveCognitiveComplexity") {
      other.push({ category: d.category, message: d.message });
      continue;
    }
    const m = /Excessive complexity of (\d+) detected/.exec(d.message);
    scores.push({
      score: m ? Number(m[1]) : null,
      pos: normalizePos(lines, d.location?.start),
      message: d.message,
    });
  }
  return { scores, other };
}

// Biome's span for a function on a new line starts at the end of the previous line (leading
// trivia); move such a position to the next non-blank character.
function normalizePos(lines, start) {
  if (!start) return null;
  let { line, column } = start;
  while (
    line <= lines.length &&
    column - 1 >= lines[line - 1].trimEnd().length
  ) {
    line++;
    const first = lines[line - 1]?.search(/\S/) ?? 0;
    column = first === -1 ? Number.POSITIVE_INFINITY : first + 1;
  }
  return { line, column };
}

/**
 * Attach Biome's scores to census functions: the diagnostic start lies in the function's head. A
 * function Biome doesn't report scored 0 or 1 and keeps `cognitive: null`.
 */
function attachBiome(fns, biome) {
  const unmatched = [];
  for (const s of biome.scores) {
    const fn = s.pos
      ? fns.find((f) => {
          const afterHead =
            s.pos.line > f.headStart.line ||
            (s.pos.line === f.headStart.line &&
              s.pos.column >= f.headStart.column);
          const beforeBody =
            s.pos.line < f.bodyStart.line ||
            (s.pos.line === f.bodyStart.line &&
              s.pos.column <= f.bodyStart.column);
          return afterHead && beforeBody;
        })
      : null;
    if (fn) fn.cognitive = s.score;
    else unmatched.push(s);
  }
  return unmatched;
}

// ---------------------------------------------------------------- Size

/** Non-blank lines (whole file) and code lines (lines holding at least one non-comment token). */
function sizeOf(file) {
  const text = readFileSync(file, "utf8");
  const nonBlank = text.split("\n").filter((l) => l.trim() !== "").length;
  let codeLines = null;
  try {
    const ast = tsParser.parse(text, {
      loc: true,
      range: true,
      tokens: true,
      comment: false,
    });
    const set = new Set();
    for (const t of ast.tokens)
      for (let l = t.loc.start.line; l <= t.loc.end.line; l++) set.add(l);
    codeLines = set.size;
  } catch {
    codeLines = null;
  }
  return { nonBlankLines: nonBlank, codeLines };
}

const sha256 = (s) => createHash("sha256").update(s).digest("hex");

// Escapes every regex metacharacter, so a value (an agent id, a run directory
// name) matches only itself when built into a RegExp.
const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The topic's stored results.json when REUSE_STORED=1, so `aggregate` can regroup the runs and keep
 * the tool versions, the drift check and anything it would otherwise lint again under today's
 * presets. Null otherwise.
 */
function storedResults() {
  if (process.env.REUSE_STORED !== "1") return null;
  return JSON.parse(readFileSync(join(RESULTS_DIR, "results.json"), "utf8"));
}

module.exports = {
  storedResults,
  AGENT_LIMIT,
  CONFIG_FILE,
  ESLint,
  HERE,
  REPO_ROOT,
  RESULTS_DIR,
  RUN_ROOT,
  RUNS_DIR,
  TOPIC,
  attachBiome,
  biomeScores,
  escapeRegExp,
  lintCognitive,
  redact,
  scoreFunctions,
  sha256,
  sizeOf,
  subjectPath,
  toUltraciteDiagnostics,
  tools,
};
