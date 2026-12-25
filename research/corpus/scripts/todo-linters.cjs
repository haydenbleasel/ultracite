// Runs the TODO-comment rules as Ultracite configures them.
//
//   --calibration  calibration/todo-comments/cases.tsx through Oxlint (core + react, as `ultracite
//                  init` writes the root config), ESLint (core + react, inline config ignored and
//                  honoured) and Biome (core). Records every focus-rule
//                  diagnostic with its message and the help Ultracite's agent handoff carries
//                  (Oxlint's `help`, ESLint's rule docs description), plus the other comment rules
//                  that fire on the same lines. Checks the reimplemented matchers in todo-lib.cjs
//                  against what each rule reported, case by case.
//   --autofix      what each fix pass `ultracite fix` runs does to the cases' comments:
//                  oxlint --fix and --fix-dangerously, eslint --fix, biome check --write and
//                  --write --unsafe. Copies live under the system temp directory, because the
//                  presets ignore **/out.
//   --corpus       the focus rules on every corpus file, Oxlint (default) and ESLint (core),
//                  reported (disable comments honoured) and raw (Oxlint on a mirror with every
//                  disable directive neutralised, as rule-census.cjs does; ESLint with
//                  noInlineConfig). Every diagnostic is joined to the comment and marker it
//                  reports (out/todo-comments/markers.json from todo-census.cjs), every marker gets
//                  the rules that catch it, and the matcher predicts no-warning-comments comment by
//                  comment.
//   --options      no-warning-comments alone, in ESLint and Oxlint, on the eight corpus repos and the
//                  React set with other values of its own options (`decoration`, `location`, `terms`):
//                  how many TODO-family markers each catches, how many comments without a marker it
//                  reports, and which calibration cases. No preset is involved.
//
// Usage: node --max-old-space-size=8192 research/corpus/scripts/todo-linters.cjs --calibration --autofix --corpus --options [--repos a,b]
// Writes results/todo-comments/linters.json (calibration, autofix), corpus-lint.json (corpus) and
// options.json (options), and out/todo-comments/corpus-diagnostics.json (every corpus diagnostic,
// gitignored).
"use strict";

const {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join } = require("node:path");

const lib = require("./todo-lib.cjs");

const { dc } = lib;
const CASES = join(lib.CALIBRATION_DIR, "cases.tsx");
const TMP = join(tmpdir(), "ultracite-research-todo-comments");

const FOCUS = new Set(lib.FOCUS_ESLINT);
const norm = (rule) => dc.toOxlintName(rule ?? "");
const isFocus = (rule) => FOCUS.has(norm(rule));
const isRelated = (rule) =>
  lib.RELATED.has(rule) || lib.RELATED.has(norm(rule));

// ── calibration ────────────────────────────────────────────────────────
const caseRanges = (text) => {
  const lines = text.split("\n");
  const starts = [];
  lines.forEach((line, i) => {
    const m = /^caseStart\("([A-Z]\d+)", "(.*)"\);$/.exec(line);
    if (m) {
      starts.push({ id: m[1], line: i + 1, what: m[2] });
    }
  });
  return starts.map((s, i) => ({
    ...s,
    end: (starts[i + 1]?.line ?? lines.length + 1) - 1,
    source: lines
      .slice(s.line, (starts[i + 1]?.line ?? lines.length + 1) - 1)
      .join("\n")
      .trimEnd(),
  }));
};
const caseOf = (ranges, line) =>
  ranges.find((r) => line >= r.line && line <= r.end)?.id ?? null;

const eslintHelp = async () => {
  // What Ultracite's ESLint adapter hands over as help: the rule's docs.description.
  const { builtinRules } = require(
    require.resolve("eslint/use-at-your-own-risk", { paths: [lib.CLI] })
  );
  const { pathToFileURL } = require("node:url");
  const unicornDir = dirname(
    require.resolve("eslint-plugin-unicorn", { paths: [lib.CLI] })
  );
  const unicorn = (
    await import(
      pathToFileURL(join(unicornDir, "rules", "expiring-todo-comments.js")).href
    )
  ).default;
  return {
    "no-inline-comments":
      builtinRules.get("no-inline-comments").meta.docs.description,
    "no-warning-comments": builtinRules.get("no-warning-comments").meta.docs
      .description,
    "unicorn/expiring-todo-comments": unicorn.meta.docs.description,
  };
};

const lintCalibration = async (dir, file) => {
  const oxDefault = lib.oxlintConfig("default");
  const biome = lib.biomeUltracite(["core"]);
  return {
    biome: lib.runBiome({ configDir: biome, cwd: dir, files: [file] }),
    "eslint raw": await lib.runEslint({
      cwd: dir,
      files: [file],
      presets: ["core", "react"],
    }),
    "eslint reported": await lib.runEslint({
      cwd: dir,
      files: [file],
      inline: true,
      presets: ["core", "react"],
    }),
    "oxlint default": lib.runOxlint({
      configFile: oxDefault,
      cwd: dir,
      files: [file],
    }),
  };
};

// The comment values on a case's lines, as typescript-estree sees them.
const commentsByCase = (text, ranges) => {
  const { comments } = lib.extractComments(text, "cases.tsx");
  const out = Object.fromEntries(ranges.map((r) => [r.id, []]));
  for (const c of comments) {
    const id = caseOf(ranges, c.line);
    if (id) {
      out[id].push(
        `${c.type === "Line" ? "//" : "/*"}${c.value}${c.type === "Line" ? "" : "*/"}`
      );
    }
  }
  return out;
};

const calibration = async () => {
  const text = readFileSync(CASES, "utf8");
  const ranges = caseRanges(text);
  const lint = await lintCalibration(lib.CALIBRATION_DIR, "cases.tsx");
  const help = await eslintHelp();
  const { comments } = lib.extractComments(text, "cases.tsx");
  const cases = ranges.map((r) => {
    const own = comments.filter((c) => c.line >= r.line && c.line <= r.end);
    const predicted = {
      "no-warning-comments": own.flatMap((c) => lib.nwcTerms(c.value)).length,
      unicornCandidate: own.some((c) => lib.unicornCandidate(c.value)),
    };
    const byConfig = {};
    for (const [config, diags] of Object.entries(lint)) {
      const here = diags.filter((d) => caseOf(ranges, d.line) === r.id);
      byConfig[config] = {
        focus: here
          .filter((d) => isFocus(d.rule))
          .map((d) => ({
            column: d.column,
            help: config.startsWith("oxlint")
              ? d.help
              : (help[norm(d.rule)] ?? help[d.rule] ?? null),
            line: d.line,
            message: d.message,
            rule: norm(d.rule),
          })),
        related: here
          .filter((d) => isRelated(d.rule))
          .map((d) => ({
            line: d.line,
            message: d.message,
            rule: norm(d.rule),
          })),
      };
    }
    // Do the reimplemented matchers predict the real rules?
    const count = (config, rule) =>
      byConfig[config].focus.filter((d) => d.rule === rule).length;
    const checks = {
      "eslint no-warning-comments":
        count("eslint raw", "no-warning-comments") ===
        predicted["no-warning-comments"],
      "oxlint no-warning-comments":
        count("oxlint default", "no-warning-comments") ===
        predicted["no-warning-comments"],
      "unicorn only on candidates":
        count("eslint raw", "unicorn/expiring-todo-comments") === 0 ||
        predicted.unicornCandidate,
    };
    return { ...r, byConfig, checks, predicted };
  });
  const mismatches = cases.flatMap((c) =>
    Object.entries(c.checks)
      .filter(([, ok]) => !ok)
      .map(([check]) => `${c.id} ${check}`)
  );
  const messages = {};
  for (const [config, diags] of Object.entries(lint)) {
    for (const d of diags.filter((x) => isFocus(x.rule) || isRelated(x.rule))) {
      const key = `${config} ${norm(d.rule)}`;
      messages[key] ??= {
        examples: [],
        help: config.startsWith("oxlint")
          ? (d.help ?? null)
          : (help[norm(d.rule)] ?? help[d.rule] ?? null),
        suggestions: d.suggestions ?? [],
        url: d.url ?? null,
      };
      if (
        messages[key].examples.length < 4 &&
        !messages[key].examples.includes(d.message)
      ) {
        messages[key].examples.push(d.message);
      }
    }
  }
  const biomeAll = lint.biome.map((d) => ({
    case: caseOf(ranges, d.line),
    message: d.message,
    rule: d.rule,
  }));
  return {
    biomeDiagnostics: biomeAll,
    biomeOnComments: biomeAll.filter((d) =>
      /todo|fixme|comment/i.test(`${d.rule} ${d.message}`)
    ),
    cases,
    eslintHelp: help,
    matcherMismatches: mismatches,
    messages,
  };
};

// ── autofix ────────────────────────────────────────────────────────────
const FIXERS = [
  { config: "default", flag: "--fix", name: "oxlint --fix", tool: "oxlint" },
  {
    config: "default",
    flag: "--fix-dangerously",
    name: "oxlint --fix-dangerously",
    tool: "oxlint",
  },
  { name: "eslint --fix", tool: "eslint" },
  { name: "biome check --write", tool: "biome", write: ["--write"] },
  {
    name: "biome check --write --unsafe",
    tool: "biome",
    write: ["--write", "--unsafe"],
  },
];
const autofix = async () => {
  const text = readFileSync(CASES, "utf8");
  const ranges = caseRanges(text);
  const before = commentsByCase(text, ranges);
  const out = {};
  for (const fixer of FIXERS) {
    const dir = join(TMP, "autofix", fixer.name.replace(/[^a-z0-9]+/gi, "-"));
    rmSync(dir, { force: true, recursive: true });
    mkdirSync(dir, { recursive: true });
    cpSync(CASES, join(dir, "cases.tsx"));
    cpSync(
      join(lib.CALIBRATION_DIR, "package.json"),
      join(dir, "package.json")
    );
    let timedOut = false;
    if (fixer.tool === "oxlint") {
      lib.runOxlint({
        configFile: lib.oxlintConfig(fixer.config),
        cwd: dir,
        files: ["cases.tsx"],
        fix: fixer.flag,
      });
    } else if (fixer.tool === "eslint") {
      await lib.eslintFix({
        cwd: dir,
        files: ["cases.tsx"],
        presets: ["core", "react"],
      });
    } else {
      timedOut = lib.runBiome({
        configDir: lib.biomeUltracite(["core"]),
        cwd: dir,
        files: ["cases.tsx"],
        write: fixer.write,
      }).timedOut;
    }
    const fixed = readFileSync(join(dir, "cases.tsx"), "utf8");
    const afterRanges = caseRanges(fixed);
    const after = commentsByCase(fixed, afterRanges);
    const changed = ranges
      .map((r) => ({
        after: after[r.id] ?? null,
        before: before[r.id],
        id: r.id,
      }))
      .filter((c) => JSON.stringify(c.before) !== JSON.stringify(c.after));
    out[fixer.name] = {
      casesWithCommentChanges: changed,
      fileChanged: fixed !== text,
      timedOut,
    };
  }
  return out;
};

// ── corpus ─────────────────────────────────────────────────────────────
const DIRECTIVE = /\b(eslint|oxlint)-(disable|enable)/g;
const neutralise = (t) =>
  t.replace(DIRECTIVE, (_, tool, verb) => `${"x".repeat(tool.length)}-${verb}`);
const writeMirror = (name, root, files) => {
  const mirror = join(lib.OUT_DIR, "mirror", name);
  rmSync(mirror, { force: true, recursive: true });
  for (const rel of files) {
    const dest = join(mirror, rel);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, neutralise(readFileSync(join(root, rel), "utf8")));
  }
  return mirror;
};

const corpus = async (names) => {
  const markers = lib.readJson(join(lib.OUT_DIR, "markers.json")).rows;
  const oxDefault = lib.oxlintConfig("default");
  const keep = (rule) => isFocus(rule);
  const diagnostics = [];
  const perRepo = {};
  for (const name of names) {
    const meta = lib.repoMeta(name);
    const { files } = lib.collect(name);
    const started = Date.now();
    const mirror = writeMirror(name, meta.root, files);
    const runs = {
      "eslint raw": await lib.runEslint({
        cwd: meta.root,
        files,
        keep: (r) => FOCUS.has(r) || r.startsWith("parse:"),
      }),
      "eslint reported": await lib.runEslint({
        cwd: meta.root,
        files,
        inline: true,
        keep: (r) => FOCUS.has(r) || r.startsWith("parse:"),
      }),
      "oxlint default raw": lib.runOxlint({
        configFile: oxDefault,
        cwd: mirror,
        files,
        keep,
      }),
      "oxlint default reported": lib.runOxlint({
        configFile: oxDefault,
        cwd: meta.root,
        files,
        keep,
      }),
    };
    rmSync(mirror, { force: true, recursive: true });
    // Every ESLint diagnostic from a rule outside the focus set is a parse error (keep filters the rest).
    const parseErrors = runs["eslint raw"]
      .filter((d) => d.rule.startsWith("parse:"))
      .map((d) => ({ file: d.file, message: d.rule }));
    perRepo[name] = { parseErrors };
    for (const [run, ds] of Object.entries(runs)) {
      for (const d of ds) {
        // ESLint also returns "rule not found" and "inline config ignored" messages for the
        // files' own disable comments; only the focus rules count.
        if (!isFocus(d.rule)) {
          continue;
        }
        diagnostics.push({
          column: d.column,
          file: d.file,
          help: d.help ?? null,
          line: d.line,
          message: d.message,
          repo: name,
          rule: norm(d.rule),
          run,
        });
      }
    }
    console.log(
      `${name}: ${files.length} files, ${Object.entries(runs)
        .map(([k, v]) => `${k} ${v.length}`)
        .join(", ")} (${Math.round((Date.now() - started) / 1000)}s)`
    );
  }

  // ── join each diagnostic to its comment ────────────────────────────
  const commentsByFile = new Map();
  for (const m of markers) {
    const key = `${m.repo}:${m.file}`;
    if (!commentsByFile.has(key)) {
      commentsByFile.set(key, new Map());
    }
    commentsByFile.get(key).set(m.commentId, m.comment);
  }
  // Diagnostics can land on comments with no marker in them; re-scan those files for the comment.
  const scanned = new Map();
  const commentAt = (repo, file, line) => {
    const key = `${repo}:${file}`;
    if (!scanned.has(key)) {
      const text = readFileSync(join(lib.repoMeta(repo).root, file), "utf8");
      scanned.set(key, lib.extractComments(text, file).comments);
    }
    return (
      scanned.get(key).find((c) => line >= c.line && line <= c.endLine) ?? null
    );
  };
  for (const d of diagnostics) {
    const c = commentAt(d.repo, d.file, d.line);
    d.commentId = c ? `${d.repo}:${d.file}:${c.line}:${c.column}` : null;
    d.commentValue = c ? c.value.slice(0, 300) : null;
  }
  const unmatched = diagnostics.filter((d) => !d.commentId);

  // ── which rules catch each marker ──────────────────────────────────
  const runsByComment = new Map();
  for (const d of diagnostics) {
    const k = d.commentId;
    if (!runsByComment.has(k)) {
      runsByComment.set(k, []);
    }
    runsByComment.get(k).push(d);
  }
  // no-warning-comments reports a comment, so a marker is caught when its comment is reported.
  const caughtBy = (m, run, rule) =>
    (runsByComment.get(m.commentId) ?? []).some(
      (d) => d.run === run && d.rule === rule
    );
  const markerRows = markers
    .filter((m) => m.kind === "marker" && names.includes(m.repo))
    .map((m) => {
      const lower = m.term.toLowerCase();
      const nwc = lib.nwcTerms(m.comment.value);
      return {
        id: m.id,
        repo: m.repo,
        set: lib.setOf(m.repo),
        term: m.term,
        position: m.position,
        commentKind: m.comment.jsdoc ? "jsdoc" : m.comment.type.toLowerCase(),
        caught: {
          "eslint no-warning-comments": caughtBy(
            m,
            "eslint raw",
            "no-warning-comments"
          ),
          "eslint unicorn/expiring-todo-comments": caughtBy(
            m,
            "eslint raw",
            "unicorn/expiring-todo-comments"
          ),
          "oxlint no-warning-comments": caughtBy(
            m,
            "oxlint default raw",
            "no-warning-comments"
          ),
        },
        // Whether the comment as a whole matches no-warning-comments for this marker's term.
        nwcCommentMatches: nwc.includes(lower === "@todo" ? "todo" : lower),
      };
    });

  // ── does the matcher predict the rule, comment by comment? ─────────
  const predictionChecks = [];
  const allComments = new Map();
  for (const [key, list] of scanned) {
    const [repo, ...rest] = key.split(":");
    const file = rest.join(":");
    for (const c of list) {
      allComments.set(`${repo}:${file}:${c.line}:${c.column}`, c);
    }
  }
  for (const m of markers.filter((x) => names.includes(x.repo))) {
    if (!allComments.has(m.commentId)) {
      allComments.set(m.commentId, m.comment);
    }
  }
  const actualCount = (commentId, run, rule) =>
    (runsByComment.get(commentId) ?? []).filter(
      (d) => d.run === run && d.rule === rule
    ).length;
  for (const [commentId, c] of allComments) {
    // Oxlint's raw runs lint the mirror, where "eslint-disable" reads "xxxxxx-disable".
    const predictFor = (value) => ({
      "no-warning-comments": lib.nwcTerms(value).length,
    });
    const original = predictFor(c.value);
    const mirrored = predictFor(neutralise(c.value));
    for (const [run, rule] of [
      ["eslint raw", "no-warning-comments"],
      ["oxlint default raw", "no-warning-comments"],
    ]) {
      const actual = actualCount(commentId, run, rule);
      const predicted = (run.startsWith("oxlint") ? mirrored : original)[rule];
      if (actual !== predicted) {
        predictionChecks.push({
          actual,
          commentId,
          predicted,
          rule,
          run,
          value: c.value.slice(0, 200),
        });
      }
    }
  }

  // ── tallies ────────────────────────────────────────────────────────
  const runs = [...new Set(diagnostics.map((d) => d.run))].sort();
  const rules = [...FOCUS];
  const counts = {};
  for (const run of runs) {
    counts[run] = {};
    for (const rule of rules) {
      const ds = diagnostics.filter((d) => d.run === run && d.rule === rule);
      // Only the rules each configuration has: Oxlint has no unicorn port.
      if (!run.startsWith("eslint") && rule !== "no-warning-comments") {
        continue;
      }
      counts[run][rule] = Object.fromEntries(
        names.map((n) => [n, ds.filter((d) => d.repo === n).length])
      );
    }
  }
  const messages = {};
  for (const d of diagnostics) {
    const key = `${d.run.split(" ").slice(0, -1).join(" ")} ${d.rule}`;
    messages[key] ??= { examples: [], help: d.help, shapes: {} };
    const shape = d.message.replace(/'[^']*'/g, "'…'").replace(/: .*$/, ": …");
    messages[key].shapes[shape] = (messages[key].shapes[shape] ?? 0) + 1;
    if (messages[key].examples.length < 3) {
      messages[key].examples.push(d.message);
    }
  }
  // ── which markers the rules catch, and what the rest look like ─────
  const catches = {};
  for (const set of ["core", "react", "dogfood"]) {
    const rows = markerRows.filter(
      (m) => m.set === set && ["TODO", "FIXME", "XXX", "@todo"].includes(m.term)
    );
    const nwcMiss = rows.filter((m) => !m.caught["oxlint no-warning-comments"]);
    const count = (xs, f) =>
      xs.reduce((a, x) => ({ ...a, [f(x)]: (a[f(x)] ?? 0) + 1 }), {});
    catches[set] = {
      byTerm: count(rows, (m) => m.term),
      caught: Object.fromEntries(
        Object.keys(rows[0]?.caught ?? {}).map((k) => [
          k,
          rows.filter((m) => m.caught[k]).length,
        ])
      ),
      caughtByAny: rows.filter((m) => Object.values(m.caught).some(Boolean))
        .length,
      caughtByNone: rows
        .filter((m) => !Object.values(m.caught).some(Boolean))
        .map((m) => m.id),
      markers: rows.length,
      noWarningCommentsMisses: count(
        nwcMiss,
        (m) => `${m.term}, ${m.position}, ${m.commentKind}`
      ),
    };
  }
  return {
    catches,
    counts,
    diagnostics,
    markerRows,
    messages,
    perRepo,
    predictionChecks,
    unmatched: unmatched.map((d) => ({
      file: d.file,
      line: d.line,
      repo: d.repo,
      rule: d.rule,
      run: d.run,
    })),
  };
};

// ── no-warning-comments with other options ─────────────────────────────
const DEFAULT_TERMS = ["todo", "fixme", "xxx"];
const OPTION_SETS = {
  default: {},
  'decoration: ["*"]': { decoration: ["*"] },
  'decoration: ["*"], terms + "@todo"': {
    decoration: ["*"],
    terms: [...DEFAULT_TERMS, "@todo"],
  },
  'decoration: ["*", "@"]': { decoration: ["*", "@"] },
  'location: "anywhere"': { location: "anywhere" },
  'location: "anywhere", terms without "xxx"': {
    location: "anywhere",
    terms: ["todo", "fixme"],
  },
};
const NWC = "no-warning-comments";
const FAMILY = new Set(["TODO", "FIXME", "XXX", "@todo"]);

const options = async (names) => {
  // Every comment, and the TODO-family markers in it.
  const comments = new Map();
  const markers = [];
  for (const name of names) {
    const { root } = lib.repoMeta(name);
    for (const file of lib.collect(name).files) {
      const scan = lib.analyseFile(
        readFileSync(join(root, file), "utf8"),
        file,
        null
      );
      const byLine = new Map();
      for (const c of scan.comments) {
        c.key = `${name}:${file}:${c.line}:${c.column}`;
        c.set = lib.setOf(name);
        c.markers = 0;
        comments.set(c.key, c);
        byLine.set(c.line, [...(byLine.get(c.line) ?? []), c]);
      }
      comments.set(`${name}:${file}`, byLine);
      for (const o of scan.occurrences) {
        if (o.kind === "marker" && FAMILY.has(o.term)) {
          const c = scan.comments[o.commentIndex];
          c.markers += 1;
          markers.push({
            comment: c,
            id: `${name}:${file}:${o.line}:${o.offsetInValue}`,
            kind: `${o.term}, ${o.position}, ${c.jsdoc ? "jsdoc" : c.type.toLowerCase()}`,
            set: c.set,
          });
        }
      }
    }
  }
  // Both linters report the comment at its opening delimiter.
  const commentOf = (repo, d) => {
    const here = comments.get(`${repo}:${d.file}`)?.get(d.line) ?? [];
    return (
      here.find((c) => c.column === d.column || c.column === d.column - 1) ??
      (here.length === 1 ? here[0] : null)
    );
  };
  const ranges = caseRanges(readFileSync(CASES, "utf8"));
  const casesOf = (ds) => [
    ...new Set(ds.map((d) => caseOf(ranges, d.line)).filter(Boolean)),
  ];
  const run = async ({ configFile, cwd, files, rules }) => ({
    eslint: (
      await lib.runEslint({
        cwd,
        extra: [{ rules }],
        files,
        keep: (rule) => rule === NWC,
      })
    ).filter((d) => d.rule === NWC),
    oxlint: lib.runOxlint({
      configFile,
      cwd,
      files,
      keep: (rule) => rule === NWC,
    }),
  });
  const out = {};
  for (const [label, opts] of Object.entries(OPTION_SETS)) {
    const rules = { [NWC]: ["error", opts] };
    const configFile = join(lib.OUT_DIR, "oxlint.no-warning-comments.json");
    lib.writeJson(configFile, {
      categories: { correctness: "off" },
      plugins: [],
      rules,
    });
    const reported = { eslint: new Map(), oxlint: new Map() };
    const diagnostics = { eslint: {}, oxlint: {} };
    let unmatched = 0;
    for (const name of names) {
      const { root } = lib.repoMeta(name);
      const { files } = lib.collect(name);
      const runs = await run({ configFile, cwd: root, files, rules });
      const set = lib.setOf(name);
      for (const [linter, ds] of Object.entries(runs)) {
        diagnostics[linter][set] = (diagnostics[linter][set] ?? 0) + ds.length;
        for (const d of ds) {
          const c = commentOf(name, d);
          if (c) {
            reported[linter].set(c.key, (reported[linter].get(c.key) ?? 0) + 1);
          } else {
            unmatched += 1;
          }
        }
      }
    }
    const { decoration, location, terms } = opts;
    const predictionMismatches = [...comments.values()].filter(
      (c) =>
        c.key &&
        lib.nwcTerms(c.value, { decoration, location, terms }).length !==
          (reported.eslint.get(c.key) ?? 0)
    ).length;
    const linterMismatches = [
      ...new Set([...reported.eslint.keys(), ...reported.oxlint.keys()]),
    ].filter((k) => reported.eslint.has(k) !== reported.oxlint.has(k)).length;
    const cases = await run({
      configFile,
      cwd: lib.CALIBRATION_DIR,
      files: ["cases.tsx"],
      rules,
    });
    out[label] = {
      calibrationCases: {
        eslint: casesOf(cases.eslint),
        oxlint: casesOf(cases.oxlint),
      },
      linterMismatches,
      options: opts,
      predictionMismatches,
      sets: Object.fromEntries(
        [...new Set(names.map((n) => lib.setOf(n)))].map((set) => {
          const own = markers.filter((m) => m.set === set);
          const missed = own.filter((m) => !reported.eslint.has(m.comment.key));
          const hit = [...reported.eslint.keys()].filter(
            (k) => comments.get(k).set === set
          );
          return [
            set,
            {
              caught: own.length - missed.length,
              commentsReported: hit.length,
              commentsWithoutMarker: hit
                .filter((k) => comments.get(k).markers === 0)
                .sort(),
              diagnostics: {
                eslint: diagnostics.eslint[set] ?? 0,
                oxlint: diagnostics.oxlint[set] ?? 0,
              },
              markers: own.length,
              missed: missed.length,
              missedByKind: missed.reduce(
                (a, m) => ({ ...a, [m.kind]: (a[m.kind] ?? 0) + 1 }),
                {}
              ),
            },
          ];
        })
      ),
      unmatched,
    };
    console.log(`${label}: ${JSON.stringify(out[label])}`);
  }
  return out;
};

// ── main ───────────────────────────────────────────────────────────────
const main = async () => {
  if (lib.flag("options")) {
    const names = lib.selectedRepos().filter((n) => lib.setOf(n) !== "dogfood");
    lib.checkPinned(names);
    lib.writeJson(join(lib.RESULTS_DIR, "options.json"), {
      generated: new Date().toISOString().slice(0, 10),
      note: "no-warning-comments alone, no preset, with each set of options, on every file of the eight corpus repos (core) and the React set. A marker is caught when its comment is reported; commentsWithoutMarker lists reported comments that hold no TODO, FIXME, XXX or @todo marker (placeholders and prose). The markers are ESLint's; linterMismatches counts comments only one of ESLint and Oxlint reports, predictionMismatches comments where todo-lib.cjs's matcher and ESLint disagree, and unmatched diagnostics that didn't land on a scanned comment. calibrationCases lists the cases in calibration/todo-comments/cases.tsx each linter reports. ESLint reports a comment once per term in it and Oxlint once, so their diagnostics can differ.",
      options: await options(names),
      tools: lib.toolVersions(),
    });
  }
  if (!["autofix", "calibration", "corpus"].some((f) => lib.flag(f))) {
    return;
  }
  const resultFile = join(lib.RESULTS_DIR, "linters.json");
  const result = existsSync(resultFile) ? lib.readJson(resultFile) : {};
  result.generated = new Date().toISOString().slice(0, 10);
  result.tools = lib.toolVersions();
  result.configs = {
    biome: "Ultracite's core preset, extended by absolute path",
    "eslint raw":
      "Ultracite's core + react presets, inline config ignored (noInlineConfig); the corpus run keeps only the two focus rules",
    "eslint reported":
      "the same, with the file's own disable comments honoured",
    "oxlint default":
      "the root config `ultracite init` writes for core + react",
  };
  if (lib.flag("calibration")) {
    result.calibration = await calibration();
    console.log(
      `calibration: ${result.calibration.cases.length} cases, matcher mismatches: ${result.calibration.matcherMismatches.join("; ") || "none"}`
    );
  }
  if (lib.flag("autofix")) {
    result.autofix = await autofix();
    for (const [k, v] of Object.entries(result.autofix)) {
      console.log(
        `${k}: ${v.casesWithCommentChanges.length} cases' comments changed${v.timedOut ? " (timed out)" : ""}`
      );
    }
  }
  lib.writeJson(resultFile, result);
  if (lib.flag("corpus")) {
    const names = lib.selectedRepos();
    lib.checkPinned(names);
    const c = await corpus(names);
    lib.writeJson(join(lib.OUT_DIR, "corpus-diagnostics.json"), {
      diagnostics: c.diagnostics,
      markerRows: c.markerRows,
    });
    lib.writeJson(join(lib.RESULTS_DIR, "corpus-lint.json"), {
      catches: c.catches,
      counts: c.counts,
      generated: result.generated,
      messages: c.messages,
      note: "Focus rules only. 'raw' runs ignore disable comments (Oxlint on a mirror with them neutralised, ESLint with noInlineConfig); 'reported' runs honour them. predictionChecks lists every comment where todo-lib.cjs's matcher and no-warning-comments disagree (none expected); unmatched lists diagnostics that didn't land on a scanned comment (none expected).",
      perRepo: c.perRepo,
      predictionChecks: c.predictionChecks,
      repos: Object.fromEntries(
        lib
          .selectedRepos()
          .map((n) => [n, { set: lib.setOf(n), sha: lib.shaOf(n) }])
      ),
      tools: result.tools,
      unmatched: c.unmatched,
    });
    console.log(
      `corpus: ${c.diagnostics.length} diagnostics, ${c.unmatched.length} unmatched, ${c.predictionChecks.length} prediction mismatches`
    );
  }
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
