// What each linter's fixes and suggestions do to the corpus's regexes, on copies under TMP.
//
// Fix paths, as `ultracite fix` runs them (packages/cli/src/commands/fix.ts):
//   oxlint             `oxlint --fix` twice (the CLI's two passes), then Oxfmt; the root config
//                      `ultracite init` writes for core + react
//   oxlint --unsafe    the same with `--fix-dangerously`
//   eslint             ESLint `--fix` (core + react, Ultracite's preset modules), then Prettier.
//                      ESLint has no unsafe tier, so `--unsafe` changes nothing
//   biome              `biome check --write` (core + react)
//   biome --unsafe     `biome check --write --unsafe`
// Suggestion paths, the topic's rules alone:
//   oxlint suggestions            `oxlint --fix-suggestions`
//   oxlint suggestions+dangerous  `oxlint --fix-suggestions --fix-dangerously`
//   eslint suggestions            every suggestion ESLint offers for a regex report (from the census
//                                 pass), applied alone to the original text
//
// For every regex a fix or suggestion changes: does the module still load (V8 compiles the new
// pattern with its flags), does the regex match the same strings (regex-diff.cjs, on the repo's
// inputs, generated strings and Unicode edge cases), and does the code that reads it get the same
// results (capture group numbering and names against the census's reads, `split` output, a
// `match` turned into `test` on a reused `g`/`y` regex, `replaceAll` on a regex without `g`).
//
// Usage: REGEX_TMP=<scratch> node research/corpus/scripts/regex-fixes.cjs [--repos a,b] [--paths p,q]
//        [--rerun <label>]
// Writes out/regex/fixes/<path>/<repo>.jsonl and results/regex/fixes.json.
//
// `--rerun <label>` is for running some paths again after a linter release changes a fix. It
// writes results/regex/fixes-<label>.json with only the `--paths` it ran, and leaves fixes.json
// as measured. For each path it also records which regexes got the `u` flag and which didn't, by
// what the flag does to the regex as written (regex-flags.cjs's rows, so run that first).
"use strict";

const { cpus } = require("node:os");
const { join } = require("node:path");

const lib = require("./regex-lib.cjs");
const diff = require("./regex-diff.cjs");

const { ti } = lib;
const FIX_DIR = join(lib.OUT_DIR, "fixes");
const COPIES = join(lib.TMP, "fix");
const PATHS = [
  "oxlint",
  "oxlint --unsafe",
  "eslint",
  "biome",
  "biome --unsafe",
  "oxlint suggestions",
  "oxlint suggestions+dangerous",
];

// ── running the fix paths ──────────────────────────────────────────────
// Rules turned off in the ESLint path, recorded in each repo's summary: eslint-plugin-promise 7.3.0's
// no-multiple-resolved doesn't finish on Next.js's server/lib/router-utils/setup-dev-bundler.ts
// (more than an hour in the fix pass, over 45 s linting that file alone), and it has no fix, so
// leaving it out changes no regex. Usage: --eslint-off promise/no-multiple-resolved --repos next.js
const ESLINT_OFF = (lib.arg("eslint-off", "") || "").split(",").filter(Boolean);
const RERUN = lib.arg("rerun", "") || "";
const SELECTED_PATHS = (lib.arg("paths", "") || "").split(",").filter(Boolean);
const CHUNK = 300;
const spawnChunks = (bin, before, files, cwd) => {
  for (let i = 0; i < files.length; i += CHUNK) {
    ti.spawnSync(
      process.execPath,
      [bin, ...before, ...files.slice(i, i + CHUNK)],
      {
        cwd,
        encoding: "utf8",
        maxBuffer: 1 << 30,
      }
    );
  }
};
const runPath = async (path, cwd, files) => {
  if (path === "oxlint" || path === "oxlint --unsafe") {
    const config = ti.oxlintPresetConfig(["core", "react"]);
    const flagArg = path === "oxlint" ? "--fix" : "--fix-dangerously";
    for (let pass = 0; pass < 2; pass++) {
      spawnChunks(
        ti.oxlintBin,
        ["-c", config, "--disable-nested-config", flagArg],
        files,
        cwd
      );
    }
    await ti.formatFiles({ cwd, files, tool: "oxfmt" });
    return;
  }
  if (
    path === "oxlint suggestions" ||
    path === "oxlint suggestions+dangerous"
  ) {
    const config = lib.writeOxlintRules(
      "native",
      Object.fromEntries(lib.OXLINT_RULES.map((r) => [r, "error"]))
    );
    const flags =
      path === "oxlint suggestions"
        ? lib.OX_FIX_FLAGS.suggestions
        : lib.OX_FIX_FLAGS["suggestions+dangerous"];
    spawnChunks(
      ti.oxlintBin,
      ["-c", config, "--disable-nested-config", ...flags],
      files,
      cwd
    );
    return;
  }
  if (path === "eslint") {
    for (let i = 0; i < files.length; i += CHUNK) {
      const eslint = await ti.eslintPreset({
        cwd,
        extra: ESLINT_OFF.length
          ? [{ rules: Object.fromEntries(ESLINT_OFF.map((r) => [r, "off"])) }]
          : [],
        fix: true,
        presets: ["core", "react"],
      });
      const { ESLint } = require(
        require.resolve("eslint", { paths: [lib.CLI] })
      );
      const results = await eslint.lintFiles(files.slice(i, i + CHUNK));
      await ESLint.outputFixes(results);
    }
    for (let i = 0; i < files.length; i += CHUNK) {
      await ti.formatFiles({
        cwd,
        files: files.slice(i, i + CHUNK),
        tool: "prettier",
      });
    }
    return;
  }
  const configDir = ti.biomePresetConfig(["core", "react"]);
  const extra = path === "biome --unsafe" ? ["--unsafe"] : [];
  for (let i = 0; i < files.length; i += CHUNK) {
    ti.biomeRun(
      [
        "check",
        "--write",
        ...extra,
        "--max-diagnostics=none",
        ...files.slice(i, i + CHUNK),
      ],
      { configDir, cwd }
    );
  }
};

// ── aligning regexes before and after ──────────────────────────────────
const keyOf = (r) => `${r.kind}|${r.pattern}|${r.flags}`;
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
    .replace(/\[(.)\]/g, "$1")
    .toLowerCase();
const editRatio = (a, b) => {
  if (a === b) {
    return 1;
  }
  if (a.length > 400 || b.length > 400) {
    return a.slice(0, 200) === b.slice(0, 200) ? 0.9 : 0;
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
    return x.kind === y.kind && x.raw.slice(0, 40) === y.raw.slice(0, 40);
  }
  return (
    bare(x.pattern) === bare(y.pattern) ||
    editRatio(x.pattern, y.pattern) >= 0.75
  );
};
const align = (a, b) => {
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] =
        keyOf(a[i]) === keyOf(b[j])
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const pairs = [];
  let i = 0;
  let j = 0;
  let gapA = [];
  let gapB = [];
  // inside a gap, pair a regex only with a later one that looks like an edit of it
  const flush = () => {
    let from = 0;
    for (const x of gapA) {
      const k = gapB.findIndex((y, idx) => idx >= from && similar(x, y));
      if (k === -1) {
        pairs.push([x, null, "removed"]);
        continue;
      }
      for (let z = from; z < k; z++) {
        pairs.push([null, gapB[z], "added"]);
      }
      pairs.push([x, gapB[k], "changed"]);
      from = k + 1;
    }
    for (let z = from; z < gapB.length; z++) {
      pairs.push([null, gapB[z], "added"]);
    }
    gapA = [];
    gapB = [];
  };
  while (i < n && j < m) {
    if (keyOf(a[i]) === keyOf(b[j])) {
      flush();
      pairs.push([a[i], b[j], "same"]);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      gapA.push(a[i++]);
    } else {
      gapB.push(b[j++]);
    }
  }
  while (i < n) {
    gapA.push(a[i++]);
  }
  while (j < m) {
    gapB.push(b[j++]);
  }
  flush();
  return pairs;
};
const useKinds = (r) => r.uses.map((u) => u.kind).join(",");
const capturingOf = (r) =>
  r.pattern !== null && r.flags !== null
    ? (lib.featuresOf(r.pattern, r.flags).capturing ?? null)
    : null;
const namesOf = (r) =>
  r.pattern !== null && r.flags !== null
    ? (lib.featuresOf(r.pattern, r.flags).groupNames ?? [])
    : [];
const kept = (r) =>
  r.binding.kind !== "inline" &&
  (r.location.scope !== "function" ||
    r.uses.some((u) => u.inLoop || u.crossCall));
const hasGY = (r) => typeof r.flags === "string" && /[gy]/.test(r.flags);
// What changed between two versions of one regex, as labels.
const changeTypes = (a, b) => {
  const t = [];
  if (a.kind !== b.kind) {
    t.push(`${a.kind} → ${b.kind}`);
  }
  if (a.flags !== b.flags) {
    const added = [...(b.flags ?? "")]
      .filter((c) => !(a.flags ?? "").includes(c))
      .join("");
    const removed = [...(a.flags ?? "")]
      .filter((c) => !(b.flags ?? "").includes(c))
      .join("");
    t.push(`flags${added ? ` +${added}` : ""}${removed ? ` -${removed}` : ""}`);
  }
  if (a.pattern !== b.pattern && a.pattern !== null && b.pattern !== null) {
    const pa = a.pattern;
    const pb = b.pattern;
    if (
      pa.replace(/\\(?=[^\\])/g, "") === pb.replace(/\\(?=[^\\])/g, "") &&
      pb.length < pa.length
    ) {
      t.push("escape removed");
    } else if (pa.toLowerCase() === pb.toLowerCase()) {
      t.push("escape case");
    } else if (/\\x/.test(pa) && /\\u/.test(pb)) {
      t.push("hex escape → \\u");
    } else if (/\\u\{/.test(pb) && !/\\u\{/.test(pa)) {
      t.push("code point escape");
    } else if (/(?<!\\)\(\?<[^=!]/.test(pb) && !/(?<!\\)\(\?<[^=!]/.test(pa)) {
      t.push("group named");
    } else if (
      (pb.match(/\(\?:/g) ?? []).length > (pa.match(/\(\?:/g) ?? []).length
    ) {
      t.push("group de-captured");
    } else if (pb === `[${pa[0]}]${pa.slice(1)}`) {
      t.push("= → [=] (div-regex)");
    } else if (/ {2,}/.test(pa) && !/ {2,}/.test(pb)) {
      t.push("spaces → quantifier");
    } else {
      t.push("pattern rewritten");
    }
  }
  if (useKinds(a) !== useKinds(b)) {
    t.push(`uses ${useKinds(a) || "-"} → ${useKinds(b) || "-"}`);
  }
  return t;
};
// Static consequences for the code around the regex.
const consequences = (a, b) => {
  const c = [];
  const loadsError =
    b.pattern !== null && b.flags !== null
      ? lib.nodeCompile(b.pattern, b.flags).error
      : null;
  if (loadsError) {
    c.push(
      b.kind === "literal" ? "module fails to load" : "RegExp call throws"
    );
  }
  const ca = capturingOf(a);
  const cb = capturingOf(b);
  if (ca !== null && cb !== null && ca !== cb) {
    c.push(`capturing groups ${ca} → ${cb}`);
  }
  const na = namesOf(a).join(",");
  const nb = namesOf(b).join(",");
  if (na !== nb) {
    c.push("group names changed");
  }
  const toTest =
    a.uses.some((u) => ["match", "exec"].includes(u.kind)) &&
    b.uses.some((u) => u.kind === "test") &&
    useKinds(a) !== useKinds(b);
  if (toTest && hasGY(b)) {
    c.push(
      kept(b)
        ? "match/exec → test on a kept g/y regex: lastIndex now carries over"
        : "match/exec → test on a g/y literal (a new object each time)"
    );
  }
  if (
    b.uses.some((u) => u.kind === "replaceAll") &&
    b.flags !== null &&
    !b.flags.includes("g")
  ) {
    c.push("replaceAll on a regex without g: TypeError");
  }
  return c;
};

// ── ESLint suggestions, applied one at a time ──────────────────────────
const SUGGESTION_RULES = new Set([
  "require-unicode-regexp",
  "variant/require-unicode-regexp-v",
  "prefer-named-capture-group",
  "no-useless-escape",
  "prefer-regex-literals",
  "no-misleading-character-class",
  "unicorn/prefer-regexp-test",
  "unicorn/prefer-unicode-code-point-escapes",
  "unicorn/prefer-regexp-exec",
  "sonarjs/no-misleading-character-class",
  "sonarjs/no-regex-spaces",
]);
// The pattern and flags of a regex expression's text: a literal, or a RegExp call with static
// arguments (parsed, never evaluated).
const parseRegexText = (text) => {
  if (text.startsWith("/")) {
    try {
      const lit = lib.regexpp.parseRegExpLiteral(text, { ecmaVersion: 2025 });
      return {
        flags: lit.flags.raw,
        kind: "literal",
        pattern: lit.pattern.raw,
      };
    } catch (error) {
      const m = /^\/(.*)\/([a-z]*)$/s.exec(text);
      return m
        ? {
            error: String(error.message),
            flags: m[2],
            kind: "literal",
            pattern: m[1],
          }
        : { error: String(error.message) };
    }
  }
  try {
    const ast = lib.tsParser.parse(`(${text})`, { range: true });
    const expr = ast.body[0].expression;
    const strOf = (n) => {
      if (!n) {
        return "";
      }
      if (n.type === "Literal" && typeof n.value === "string") {
        return n.value;
      }
      if (n.type === "TemplateLiteral" && n.expressions.length === 0) {
        return n.quasis[0].value.cooked;
      }
      if (n.type === "Literal" && n.regex) {
        return n.regex.pattern;
      }
      return null;
    };
    if (expr.type === "Literal" && expr.regex) {
      return {
        flags: expr.regex.flags,
        kind: "literal",
        pattern: expr.regex.pattern,
      };
    }
    if (expr.type === "NewExpression" || expr.type === "CallExpression") {
      const pattern = strOf(expr.arguments[0]);
      const flags = expr.arguments[1]
        ? strOf(expr.arguments[1])
        : expr.arguments[0]?.regex
          ? expr.arguments[0].regex.flags
          : "";
      return {
        flags,
        kind: expr.type === "NewExpression" ? "new" : "call",
        pattern,
      };
    }
  } catch (error) {
    return { error: String(error.message) };
  }
  return { error: "not a regex expression" };
};
const groupReads = (r) => {
  const reads = {
    indices: new Set(),
    names: new Set(),
    split: false,
    unknown: false,
    callbacks: [],
  };
  for (const u of r.uses) {
    if (u.kind === "split") {
      reads.split = true;
    }
    for (const i of u.reads?.indices ?? []) {
      reads.indices.add(i);
    }
    for (const n of u.reads?.names ?? []) {
      reads.names.add(n);
    }
    if (u.reads?.unknown?.length) {
      reads.unknown = true;
    }
    if (u.replacement?.kind === "string") {
      for (const t of u.replacement.tokens) {
        if (t.kind === "index") {
          reads.indices.add(Number(t.raw));
        }
      }
    }
    if (u.replacement?.kind === "callback") {
      reads.callbacks.push(u.replacement);
    }
    if (
      u.replacement?.kind === "dynamic" ||
      ["argument", "returned", "exported"].includes(u.kind)
    ) {
      reads.unknown = true;
    }
  }
  if (r.binding.exported) {
    reads.unknown = true;
  }
  return reads;
};
// The capture group index a prefer-named-capture-group report is about (1-based), from its
// position in the pattern.
const groupIndexAt = (r, m) => {
  const f =
    r.pattern !== null && r.flags !== null
      ? lib.featuresOf(r.pattern, r.flags)
      : null;
  const raw = /'(.*)'/s.exec(m.message)?.[1];
  if (!f?.groups) {
    return null;
  }
  const same = f.groups.filter(
    (g) => g.raw === raw || raw?.startsWith(g.raw.replace(/\.\.\.$/, ""))
  );
  const sameReports = r.eslint.filter(
    (x) => x.rule === m.rule && x.message === m.message
  );
  const k = sameReports.indexOf(m);
  return (same[k] ?? same[0])?.index ?? null;
};
const suggestionConsequences = (r, m, s, after) => {
  const c = [];
  if (after.error && !after.pattern) {
    return ["suggestion text did not parse"];
  }
  const err = lib.nodeCompile(after.pattern, after.flags).error;
  if (err) {
    c.push(
      after.kind === "literal" ? "module fails to load" : "RegExp call throws"
    );
    return c;
  }
  if (m.rule === "prefer-named-capture-group") {
    const reads = groupReads(r);
    const g = groupIndexAt(r, m);
    const named = /name/i.test(s.desc);
    if (named) {
      if (
        reads.callbacks.some(
          (cb) => cb.usesArguments || cb.params.some((p) => p.rest)
        )
      ) {
        c.push(
          "replace callback with rest/arguments now gets a groups argument"
        );
      }
      if (
        reads.callbacks.some(
          (cb) => cb.params.length > (capturingOf(r) ?? 0) + 2
        )
      ) {
        c.push(
          "replace callback reads the trailing argument (now the groups object)"
        );
      }
      if (r.uses.some((u) => u.reads?.groupsObject)) {
        c.push("code reads the groups object");
      }
      if (c.length === 0) {
        c.push(
          reads.unknown
            ? "numbering kept; some reads not followed"
            : "numbering kept"
        );
      }
      return c;
    }
    // de-captured
    if (reads.unknown) {
      c.push("reads not followed");
    }
    if (g !== null && reads.indices.has(g)) {
      c.push("the de-captured group is read");
    }
    if (g !== null && [...reads.indices].some((i) => i > g)) {
      c.push("a later group's index shifts");
    }
    if (reads.split) {
      c.push("split output loses the capture");
    }
    if (
      reads.callbacks.some((cb) =>
        cb.params.some((p) => p.used && p.index >= (g ?? 99))
      )
    ) {
      c.push("replace callback parameters shift");
    }
    if (c.length === 0) {
      c.push("no read affected");
    }
    return c;
  }
  return c;
};

const eslintSuggestions = (name) => {
  const out = [];
  const jobs = [];
  const root = lib.getRepo(name).root;
  const texts = new Map();
  const fullRaw = (r) => {
    if (!texts.has(r.rel)) {
      texts.set(r.rel, lib.readFileSync(join(root, r.rel), "utf8"));
    }
    return texts.get(r.rel).slice(r.range[0], r.range[1]);
  };
  const inputs = new Map(
    lib
      .readJsonl(join(lib.OUT_DIR, "census", `${name}.inputs.jsonl`))
      .map((x) => [x.id, x.inputs])
  );
  for (const r of lib.censusRows(name)) {
    for (const m of r.eslint) {
      if (!SUGGESTION_RULES.has(m.rule) || !m.suggestions?.length) {
        continue;
      }
      m.suggestions.forEach((s, si) => {
        if (!s.fix) {
          return;
        }
        const [fa, fb] = s.fix.range;
        const base = {
          id: r.id,
          line: r.line,
          rel: r.rel,
          repo: name,
          rule: m.rule,
          suggestion: s.desc,
          test: r.test,
        };
        if (fa < r.range[0] || fb > r.range[1]) {
          // the suggestion edits the call around the regex (prefer-regexp-test, prefer-regexp-exec)
          out.push({
            ...base,
            outside: true,
            stateful: hasGY(r) && kept(r) && /test|exec/.test(s.desc ?? ""),
            text: s.fix.text.slice(0, 160),
          });
          return;
        }
        const raw = fullRaw(r);
        const text =
          raw.slice(0, fa - r.range[0]) +
          s.fix.text +
          raw.slice(fb - r.range[0]);
        const after = parseRegexText(text);
        // a suggestion on a RegExp call whose pattern is built from constants only edits the flags
        if (
          !after.error &&
          after.kind !== "literal" &&
          after.pattern === null
        ) {
          after.pattern = r.pattern;
        }
        const rec = {
          ...base,
          after: text.slice(0, 200),
          consequences: suggestionConsequences(r, m, s, after),
        };
        if (
          !after.error &&
          r.pattern !== null &&
          r.flags !== null &&
          !rec.consequences.includes("module fails to load") &&
          !rec.consequences.includes("RegExp call throws") &&
          m.rule !== "prefer-named-capture-group"
        ) {
          const parsed = lib.parse(r.pattern, r.flags);
          jobs.push({
            a: { flags: r.flags, pattern: r.pattern },
            b: { flags: after.flags, pattern: after.pattern },
            id: `${r.id}|${m.rule}|${m.line}:${m.column}|${si}`,
            inputs: diff.inputsFor(
              parsed.ast ?? null,
              r.pattern,
              r.flags,
              inputs.get(r.id) ?? []
            ),
          });
          rec.job = jobs.at(-1).id;
        }
        out.push(rec);
      });
    }
  }
  return { jobs, out };
};

// ── one repo, one path ─────────────────────────────────────────────────
const fixRepo = async (name, path) => {
  // only files with at least one regex: a fix elsewhere can't change one
  const withRegex = new Set(lib.censusRows(name).map((r) => r.rel));
  const files = lib.filesOf(name).filter((f) => withRegex.has(f.rel));
  const rels = files.map((f) => f.rel);
  const isTest = new Map(files.map((f) => [f.rel, f.test]));
  const root = lib.getRepo(name).root;
  const dest = ti.copyFiles(
    root,
    join(COPIES, path.replace(/[^a-z+]+/g, "-"), name),
    rels
  );
  await runPath(path, dest, rels);
  const inputs = new Map(
    lib
      .readJsonl(join(lib.OUT_DIR, "census", `${name}.inputs.jsonl`))
      .map((x) => [x.id, x.inputs])
  );
  const censusById = new Map(lib.censusRows(name).map((r) => [r.id, r]));
  const changes = [];
  const jobs = [];
  let filesChanged = 0;
  let filesWithRegexChanges = 0;
  for (const rel of rels) {
    const before = lib.readFileSync(join(root, rel), "utf8");
    const after = lib.readFileSync(join(dest, rel), "utf8");
    if (before === after) {
      continue;
    }
    filesChanged++;
    const a = lib.inventory(before, rel, { rules: {} });
    const b = lib.inventory(after, rel, { rules: {} });
    if (b.error) {
      changes.push({
        fileError: lib.scrub(b.error),
        rel,
        repo: name,
        test: isTest.get(rel),
      });
      continue;
    }
    let any = false;
    for (const [x, y, status] of align(a.regexes, b.regexes)) {
      if (
        status === "same" &&
        useKinds(x) === useKinds(y) &&
        x.binding.kind === y.binding.kind
      ) {
        continue;
      }
      any = true;
      const id = x ? lib.regexId(name, rel, x.range) : null;
      const rec = {
        after: y
          ? {
              flags: y.flags,
              kind: y.kind,
              line: y.line,
              pattern: y.pattern,
              raw: y.raw,
              uses: useKinds(y),
            }
          : null,
        before: x
          ? {
              flags: x.flags,
              kind: x.kind,
              line: x.line,
              pattern: x.pattern,
              raw: x.raw,
              uses: useKinds(x),
            }
          : null,
        id,
        rel,
        repo: name,
        status,
        test: isTest.get(rel),
      };
      if (x && y) {
        rec.types = changeTypes(x, y);
        rec.consequences = consequences(x, y);
        if (
          status === "same" &&
          rec.types.length === 0 &&
          x.binding.kind !== y.binding.kind
        ) {
          rec.types.push(`binding ${x.binding.kind} → ${y.binding.kind}`);
        }
        const compiles =
          y.pattern !== null &&
          y.flags !== null &&
          !lib.nodeCompile(y.pattern, y.flags).error;
        if (
          compiles &&
          x.pattern !== null &&
          x.flags !== null &&
          (x.pattern !== y.pattern || x.flags !== y.flags)
        ) {
          const parsed = lib.parse(x.pattern, x.flags);
          const job = {
            a: { flags: x.flags, pattern: x.pattern },
            b: { flags: y.flags, pattern: y.pattern },
            id: `${path}|${id}|${changes.length}`,
            inputs: diff.inputsFor(
              parsed.ast ?? null,
              x.pattern,
              x.flags,
              inputs.get(id) ?? []
            ),
          };
          jobs.push(job);
          rec.job = job.id;
        }
      } else if (x) {
        // what replaced a removed regex: the fixed line nearest the original that shares the most
        // words with the original line
        const beforeLine = before.split("\n")[x.line - 1] ?? "";
        const words = new Set(
          beforeLine.split(/\W+/).filter((w) => w.length > 1)
        );
        const lines = after.split("\n");
        let best = null;
        let bestScore = -1;
        for (
          let k = Math.max(0, x.line - 30);
          k < Math.min(lines.length, x.line + 30);
          k++
        ) {
          const score =
            lines[k].split(/\W+/).filter((w) => words.has(w)).length -
            Math.abs(k + 1 - x.line) / 100;
          if (score > bestScore) {
            best = lines[k];
            bestScore = score;
          }
        }
        rec.replacedBy = (best ?? "").trim().slice(0, 240);
        rec.replacedWith = /\.replaceAll\(\s*["'`]/.test(best ?? "")
          ? "string replaceAll"
          : /\.startsWith\(/.test(best ?? "")
            ? "startsWith"
            : /\.endsWith\(/.test(best ?? "")
              ? "endsWith"
              : /\.includes\(/.test(best ?? "")
                ? "includes"
                : "other";
        const orig = censusById.get(id);
        rec.flagsBefore = orig?.flags ?? null;
      }
      changes.push(rec);
    }
    if (any) {
      filesWithRegexChanges++;
    }
  }
  return {
    changes,
    files: rels.length,
    filesChanged,
    filesWithRegexChanges,
    jobs,
  };
};

const main = async () => {
  if (lib.flag("aggregate")) {
    aggregate();
    return;
  }
  const repos = lib.selectedRepos();
  const which = SELECTED_PATHS.length
    ? SELECTED_PATHS
    : [...PATHS, "eslint suggestions"];
  lib.checkPinned(repos);
  const workers = Math.max(2, cpus().length - 2);
  for (const path of which) {
    for (const name of repos) {
      const started = Date.now();
      let result;
      if (path === "eslint suggestions") {
        const { jobs, out } = eslintSuggestions(name);
        const res = await diff.runAll(jobs, { timeoutMs: 6000, workers });
        for (const rec of out) {
          if (rec.job) {
            rec.diff = res.get(rec.job);
            rec.class = diff.classify(rec.diff);
          }
        }
        lib.writeJsonl(
          join(FIX_DIR, "eslint-suggestions", `${name}.jsonl`),
          lib.scrubDeep(out)
        );
        console.log(
          `${path} ${name}: ${out.length} suggestions in ${Math.round((Date.now() - started) / 1000)} s`
        );
        continue;
      }
      result = await fixRepo(name, path);
      const res = await diff.runAll(result.jobs, { timeoutMs: 6000, workers });
      for (const rec of result.changes) {
        if (rec.job) {
          rec.diff = res.get(rec.job);
          rec.class = diff.classify(rec.diff);
        }
      }
      const slug = path.replace(/[^a-z+]+/g, "-");
      lib.writeJsonl(
        join(FIX_DIR, slug, `${name}.jsonl`),
        lib.scrubDeep(result.changes)
      );
      lib.writeJson(join(FIX_DIR, slug, `${name}.summary.json`), {
        ...(path === "eslint" && ESLINT_OFF.length
          ? { eslintRulesOff: ESLINT_OFF }
          : {}),
        files: result.files,
        filesChanged: result.filesChanged,
        filesWithRegexChanges: result.filesWithRegexChanges,
      });
      console.log(
        `${path} ${name}: ${result.filesChanged} files changed, ${result.changes.length} regex changes in ${Math.round((Date.now() - started) / 1000)} s`
      );
    }
  }
  aggregate();
};

// ── aggregate ──────────────────────────────────────────────────────────
// What replaced a removed regex, from the regex itself (the fixes that remove one are
// prefer-string-replace-all, which turns a `g` regex of plain text used with replace into a string,
// and prefer-string-starts-ends-with, which turns `/^text/.test(s)` into `s.startsWith("text")`),
// and otherwise from the nearest fixed line (`replacedWith` recorded by fixRepo).
const PLAIN = /^(?:[^\\^$.*+?()[\]{}|]|\\[\\^$.*+?()[\]{}|/\-])+$/;
const inferReplacement = (r) => {
  const b = r.before ?? {};
  const pattern = b.pattern ?? "";
  if (
    /replace/.test(b.uses ?? "") &&
    (b.flags ?? "").includes("g") &&
    PLAIN.test(pattern)
  ) {
    return "string replaceAll";
  }
  if (
    /test|match|exec/.test(b.uses ?? "") &&
    /^\^/.test(pattern) &&
    PLAIN.test(pattern.slice(1))
  ) {
    return "startsWith";
  }
  if (
    /test|match|exec/.test(b.uses ?? "") &&
    /\$$/.test(pattern) &&
    !/\\\$$/.test(pattern) &&
    PLAIN.test(pattern.slice(0, -1))
  ) {
    return "endsWith";
  }
  return r.replacedWith ?? "other";
};
// For a rerun: the regexes without `u` or `v` that a path gave the flag and the ones it left,
// by what the flag does to the regex as written (regex-flags.cjs's class, or the reason it has
// none: a partly dynamic or unresolved pattern).
const uFlagSplit = (slug) => {
  const split = {
    source: { given: {}, left: {} },
    tests: { given: {}, left: {} },
  };
  for (const name of lib.ALL) {
    if (lib.setOf(name) === "dogfood") {
      continue;
    }
    const given = new Set(
      lib
        .readJsonl(join(FIX_DIR, slug, `${name}.jsonl`))
        .filter((r) => (r.types ?? []).includes("flags +u"))
        .map((r) => r.id)
    );
    for (const r of lib.readJsonl(
      join(lib.OUT_DIR, "flags", `${name}.jsonl`)
    )) {
      if (r.status === "has u or v") {
        continue;
      }
      const part = split[r.test ? "tests" : "source"];
      const side = given.has(r.id) ? part.given : part.left;
      const key = r.classU ?? r.status;
      side[key] = (side[key] ?? 0) + 1;
    }
  }
  return split;
};
const aggregate = () => {
  const out = {
    generated: new Date().toISOString(),
    paths: {},
    suggestions: {},
    tools: lib.toolVersions(),
  };
  const rerunPaths = SELECTED_PATHS.filter((path) => PATHS.includes(path));
  for (const path of RERUN && rerunPaths.length ? rerunPaths : PATHS) {
    const slug = path.replace(/[^a-z+]+/g, "-");
    const p = {
      byConsequence: {},
      byType: {},
      classes: {},
      examples: {},
      files: 0,
      filesChanged: 0,
      filesWithRegexChanges: 0,
      regexChanges: 0,
      repos: {},
    };
    for (const name of lib.ALL) {
      const s = lib.readJson(join(FIX_DIR, slug, `${name}.summary.json`));
      if (!s) {
        continue;
      }
      const rows = lib.readJsonl(join(FIX_DIR, slug, `${name}.jsonl`));
      const ext = lib.setOf(name) !== "dogfood";
      const key = ext ? "external" : "ultracite";
      p.repos[name] = { ...s, regexChanges: rows.length };
      if (!ext) {
        continue;
      }
      p.files += s.files;
      p.filesChanged += s.filesChanged;
      p.filesWithRegexChanges += s.filesWithRegexChanges;
      for (const r of rows) {
        p.regexChanges++;
        const part = r.test ? "tests" : "source";
        const types = r.types ?? [r.status];
        for (const t of types) {
          p.byType[`${part}:${t}`] = (p.byType[`${part}:${t}`] ?? 0) + 1;
        }
        for (const c of r.consequences ?? []) {
          p.byConsequence[`${part}:${c}`] =
            (p.byConsequence[`${part}:${c}`] ?? 0) + 1;
          p.examples[c] ??= [];
          if (p.examples[c].length < 12) {
            p.examples[c].push({
              after: r.after?.raw,
              before: r.before?.raw,
              permalink: lib.permalink(
                name,
                r.rel,
                r.before?.line ?? r.after?.line ?? 1
              ),
              test: r.test,
            });
          }
        }
        if (r.class) {
          p.classes[`${part}:${r.class}`] =
            (p.classes[`${part}:${r.class}`] ?? 0) + 1;
          if (r.class !== "unchanged") {
            const k = `matches differently: ${r.class}`;
            p.examples[k] ??= [];
            if (p.examples[k].length < 12) {
              p.examples[k].push({
                after: r.after?.raw,
                before: r.before?.raw,
                example: r.diff?.examples?.[0] ?? null,
                permalink: lib.permalink(name, r.rel, r.before?.line ?? 1),
                test: r.test,
                types: r.types,
              });
            }
          }
        }
        if (r.status === "removed") {
          r.replacedWith = inferReplacement(r);
          p.byType[`${part}:removed → ${r.replacedWith ?? "other"}`] =
            (p.byType[`${part}:removed → ${r.replacedWith ?? "other"}`] ?? 0) +
            1;
          const k = "regex removed";
          p.examples[k] ??= [];
          if (p.examples[k].length < 12) {
            p.examples[k].push({
              before: r.before?.raw,
              permalink: lib.permalink(name, r.rel, r.before?.line ?? 1),
              replacedBy: r.replacedBy,
            });
          }
        }
        if (r.fileError) {
          p.byConsequence[`${part}:file no longer parses`] =
            (p.byConsequence[`${part}:file no longer parses`] ?? 0) + 1;
        }
      }
      void key;
    }
    if (RERUN) {
      p.uFlag = uFlagSplit(slug);
    }
    out.paths[path] = p;
  }
  if (RERUN) {
    delete out.suggestions;
    lib.writeJson(
      join(lib.RESULTS_DIR, `fixes-${RERUN}.json`),
      lib.scrubDeep(out)
    );
    return;
  }
  const sug = { byRule: {}, examples: {} };
  for (const name of lib.ALL) {
    if (lib.setOf(name) === "dogfood") {
      continue;
    }
    for (const r of lib.readJsonl(
      join(FIX_DIR, "eslint-suggestions", `${name}.jsonl`)
    )) {
      const part = r.test ? "tests" : "source";
      const k = `${r.rule} | ${r.suggestion}`;
      sug.byRule[k] ??= {
        classes: {},
        consequences: {},
        n: 0,
        source: 0,
        tests: 0,
      };
      const b = sug.byRule[k];
      b.n++;
      b[part]++;
      if (r.class) {
        b.classes[`${part}:${r.class}`] =
          (b.classes[`${part}:${r.class}`] ?? 0) + 1;
      }
      for (const c of r.consequences ?? []) {
        b.consequences[`${part}:${c}`] =
          (b.consequences[`${part}:${c}`] ?? 0) + 1;
      }
      if (r.outside) {
        b.consequences[`${part}:edits the call (stateful: ${r.stateful})`] =
          (b.consequences[`${part}:edits the call (stateful: ${r.stateful})`] ??
            0) + 1;
      }
      const interesting =
        (r.class && r.class !== "unchanged") ||
        (r.consequences ?? []).some(
          (c) =>
            ![
              "numbering kept",
              "no read affected",
              "numbering kept; some reads not followed",
            ].includes(c)
        ) ||
        r.stateful;
      if (interesting && !r.test) {
        sug.examples[k] ??= [];
        if (sug.examples[k].length < 10) {
          sug.examples[k].push({
            after: r.after ?? r.text,
            class: r.class ?? null,
            consequences: r.consequences,
            example: r.diff?.examples?.[0] ?? null,
            permalink: lib.permalink(name, r.rel, r.line),
          });
        }
      }
    }
  }
  out.suggestions = sug;
  lib.writeJson(join(lib.RESULTS_DIR, "fixes.json"), lib.scrubDeep(out));
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
