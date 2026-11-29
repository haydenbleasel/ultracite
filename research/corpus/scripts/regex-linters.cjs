// The regex rules in Oxlint and Biome on the same files as the census, joined to the inventory so
// every disagreement between implementations is explained by the regex it's about.
//
//   oxlint native   the topic's native rules (regex-lib.cjs OXLINT_RULES), every category off
//   oxlint v        require-unicode-regexp with requireFlag "v" (Ultracite sets no option)
//   oxlint js       sonarjs's regex rules and react-doctor's two, through Oxlint's JS plugins
//   oxlint typed    typescript/prefer-regexp-exec and prefer-string-starts-ends-with with
//                   --type-aware (tsgolint) and a generated tsconfig (lib types only: the clones
//                   have no node_modules, so a receiver typed by a package resolves to `any` and
//                   isn't reported; a lower bound)
//   biome           every regex rule Biome's core preset sets (regex-lib.cjs BIOME_RULES)
//   eslint          from the census pass (regex-census.cjs), Ultracite's options and the variants
// Each runs on two mirrors under TMP: raw (disable directives neutralised) and as written.
//
// Usage: REGEX_TMP=<scratch> node research/corpus/scripts/regex-linters.cjs [--repos a,b] [--skip-typed]
// Writes out/regex/linters/<repo>.jsonl (every diagnostic, joined) and results/regex/linters.json.
"use strict";

const { join } = require("node:path");

const lib = require("./regex-lib.cjs");

const { ti } = lib;
const LINTERS_DIR = join(lib.OUT_DIR, "linters");

const configs = () => ({
  "oxlint js": lib.writeOxlintRules(
    "js",
    Object.fromEntries([
      ...lib.SONAR_RULES.map((r) => [
        `sonarjs/${r}`,
        r === "regex-complexity" ? ["error", { threshold: 20 }] : "error",
      ]),
      ...lib.REACT_DOCTOR_RULES.map((r) => [`react-doctor/${r}`, "error"]),
    ]),
    { js: true }
  ),
  "oxlint native": lib.writeOxlintRules(
    "native",
    Object.fromEntries(lib.OXLINT_RULES.map((r) => [r, "error"]))
  ),
  "oxlint typed": lib.writeOxlintRules(
    "typed",
    Object.fromEntries(lib.OXLINT_TYPED_RULES.map((r) => [r, "error"]))
  ),
  "oxlint v": lib.writeOxlintRules("v", {
    "require-unicode-regexp": ["error", { requireFlag: "v" }],
  }),
});
const TSCONFIG = {
  compilerOptions: {
    allowJs: true,
    jsx: "preserve",
    lib: ["es2024", "dom", "dom.iterable"],
    module: "esnext",
    moduleResolution: "bundler",
    noEmit: true,
    skipLibCheck: true,
    strict: false,
    target: "es2024",
    types: [],
  },
  include: ["**/*"],
};

const lintRepo = (name, cfg, { typed }) => {
  const files = lib.filesOf(name);
  const rels = files.map((f) => f.rel);
  const isTest = new Map(files.map((f) => [f.rel, f.test]));
  const rows = lib.censusRows(name);
  const byFile = new Map();
  for (const r of rows) {
    const list = byFile.get(r.rel) ?? [];
    list[r.ordinal] = r;
    byFile.set(r.rel, list);
  }
  const out = [];
  const textCache = new Map();
  for (const mode of ["raw", "written"]) {
    const { root, neutralised } = lib.writeMirror(name, rels, mode);
    const textOf = (rel) => {
      const k = `${mode}:${rel}`;
      if (!textCache.has(k)) {
        textCache.set(k, lib.readFileSync(join(root, rel), "utf8"));
      }
      return textCache.get(k);
    };
    const push = (linter, d, offset) => {
      const regexes = byFile.get(d.file) ?? [];
      const ordinal = lib.joinOffset(regexes.filter(Boolean), offset);
      const regex = ordinal === null ? null : regexes.filter(Boolean)[ordinal];
      out.push({
        column: d.column,
        file: d.file,
        help: d.help ?? null,
        line: d.line,
        linter,
        message: d.message,
        mode,
        neutralised,
        offset,
        regex: regex?.id ?? null,
        rule: d.rule,
        test: isTest.get(d.file) ?? null,
      });
    };
    for (const run of ["oxlint native", "oxlint v", "oxlint js"]) {
      for (const d of lib.runOxlint({
        configFile: cfg[run],
        cwd: root,
        files: rels,
      })) {
        const text = textOf(d.file);
        push(run, d, d.offset === null ? null : ti.utf16Offset(text)(d.offset));
      }
    }
    if (typed) {
      lib.writeFileSync(
        join(root, "tsconfig.json"),
        `${JSON.stringify(TSCONFIG, null, 2)}\n`
      );
      try {
        for (const d of lib.runOxlint({
          configFile: cfg["oxlint typed"],
          cwd: root,
          files: rels,
          tsconfig: join(root, "tsconfig.json"),
          typeAware: true,
        })) {
          const text = textOf(d.file);
          push(
            "oxlint typed",
            d,
            d.offset === null ? null : ti.utf16Offset(text)(d.offset)
          );
        }
      } catch (error) {
        out.push({
          error: lib.scrub(String(error.message)).slice(0, 400),
          linter: "oxlint typed",
          mode,
        });
      }
      lib.rmSync(join(root, "tsconfig.json"), { force: true });
    }
    const biomeDir = lib.biomeRulesConfig("topic", lib.biomeTopicRules());
    for (const d of ti.runBiome({
      configDir: biomeDir,
      cwd: root,
      files: rels,
    })) {
      const file = (d.file ?? "").replace(/^\.\//, "");
      const text = textOf(file);
      const starts = lib.lineStarts(text);
      const offset = d.line
        ? ti.codePointColumn(text, starts)(d.line, d.column)
        : null;
      push("biome", { ...d, file, help: null }, offset);
    }
  }
  // the census's ESLint reports, in the same shape
  for (const r of rows) {
    for (const m of r.eslint) {
      out.push({
        column: m.column,
        file: r.rel,
        line: m.line,
        linter: "eslint",
        message: m.message,
        mode: "raw",
        regex: r.id,
        reported: m.reported,
        rule: m.rule,
        suggestions: m.suggestions.map((s) => s.desc),
        test: r.test,
      });
    }
  }
  return out;
};

// ── analysis ───────────────────────────────────────────────────────────
const describe = (r) => {
  if (!r) {
    return "not joined to a regex";
  }
  const bits = [r.kind];
  if (r.kind !== "literal") {
    bits.push(`pattern ${r.patternStatus}`, `flags ${r.flagsStatus}`);
    if (r.callee !== "RegExp") {
      bits.push(`callee ${r.callee}`);
    }
  }
  return bits.join(", ");
};
const analyse = () => {
  const out = {
    generated: new Date().toISOString(),
    tools: lib.toolVersions(),
    counts: {},
    disagreements: {},
    messages: {},
    unjoined: {},
  };
  const rowsById = new Map();
  for (const name of lib.ALL) {
    for (const r of lib.censusRows(name)) {
      rowsById.set(r.id, r);
    }
  }
  const all = lib.ALL.flatMap((name) =>
    lib
      .readJsonl(join(LINTERS_DIR, `${name}.jsonl`))
      .map((d) => ({ ...d, repo: name }))
  );
  const errors = all.filter((d) => d.error);
  out.errors = errors.map((d) => ({
    error: d.error,
    linter: d.linter,
    mode: d.mode,
    repo: d.repo,
  }));
  const diags = all.filter((d) => !d.error);
  // counts per (linter, rule), external source, raw and as written
  const bucketKey = (d) => {
    const set = lib.setOf(d.repo);
    return set === "dogfood" ? "ultracite" : "external";
  };
  for (const d of diags) {
    const part = d.test ? "tests" : "source";
    const key = `${bucketKey(d)}:${part}:${d.linter}:${d.rule}`;
    out.counts[key] ??= { raw: 0, regexes: new Set(), repos: {}, written: 0 };
    const c = out.counts[key];
    if (d.mode === "raw") {
      c.raw++;
      c.repos[d.repo] = (c.repos[d.repo] ?? 0) + 1;
      if (d.regex) {
        c.regexes.add(d.regex);
      }
    }
    if (d.linter === "eslint") {
      if (d.reported) {
        c.written++;
      }
    } else if (d.mode === "written") {
      c.written++;
    }
    if (!d.regex && d.mode === "raw") {
      const u = `${d.linter}:${d.rule}`;
      out.unjoined[u] = (out.unjoined[u] ?? 0) + 1;
    }
    const mk = `${d.linter}:${d.rule}`;
    out.messages[mk] ??= {};
    const text = d.help ? `${d.message} [help: ${d.help}]` : d.message;
    const norm = text
      .replace(/'[^']{1,80}'/g, "'…'")
      .replace(/`[^`]{1,80}`/g, "`…`")
      .replace(/\d+ unnamed/g, "N unnamed")
      .replace(/from \d+ to/g, "from N to");
    out.messages[mk][norm] = (out.messages[mk][norm] ?? 0) + 1;
  }
  for (const c of Object.values(out.counts)) {
    c.regexes = c.regexes.size;
  }
  // concept by concept: which regexes each implementation reports (external source, raw)
  const regexSet = (linter, rule) =>
    new Set(
      diags
        .filter(
          (d) =>
            d.mode === "raw" &&
            !d.test &&
            d.linter.startsWith(linter) &&
            d.rule === rule &&
            d.regex &&
            lib.setOf(d.repo) !== "dogfood"
        )
        .map((d) => d.regex)
    );
  const pairs = [];
  for (const [concept, names] of Object.entries(lib.CONCEPTS)) {
    const sets = {};
    if (names.eslint) {
      sets.eslint = regexSet("eslint", names.eslint);
    }
    if (names.oxlint) {
      sets.oxlint = regexSet(
        names.oxlint.startsWith("react-doctor") ? "oxlint js" : "oxlint native",
        names.oxlint
      );
    }
    if (names.biome) {
      sets.biome = regexSet("biome", names.biome);
    }
    if (names.sonar) {
      sets["sonar (eslint)"] = regexSet("eslint", names.sonar);
      sets["sonar (oxlint js)"] = regexSet("oxlint js", names.sonar);
    }
    const keys = Object.keys(sets);
    for (let i = 0; i < keys.length; i++) {
      for (let j = i + 1; j < keys.length; j++) {
        const a = sets[keys[i]];
        const b = sets[keys[j]];
        const onlyA = [...a].filter((x) => !b.has(x));
        const onlyB = [...b].filter((x) => !a.has(x));
        const both = [...a].filter((x) => b.has(x)).length;
        const sig = (ids) =>
          lib.countBy(
            ids.map((id) => rowsById.get(id)),
            (r) => describe(r)
          );
        const ex = (ids) =>
          ids.slice(0, 6).map((id) => {
            const r = rowsById.get(id);
            return {
              id,
              permalink: r ? lib.permalink(r.repo, r.rel, r.line) : null,
              raw: r?.raw?.slice(0, 120),
            };
          });
        pairs.push({
          a: keys[i],
          b: keys[j],
          both,
          concept,
          examplesA: ex(onlyA),
          examplesB: ex(onlyB),
          onlyA: onlyA.length,
          onlyB: onlyB.length,
          shapeA: sig(onlyA),
          shapeB: sig(onlyB),
        });
      }
    }
  }
  out.disagreements = pairs;
  // require-unicode-regexp against the inventory: what each implementation reports by shape
  const rur = {};
  for (const r of rowsById.values()) {
    if (r.test || lib.setOf(r.repo) === "dogfood") {
      continue;
    }
    const hasUV = typeof r.flags === "string" && /[uv]/.test(r.flags);
    const shape = `${describe(r)}${r.flags === null ? ", flags unknown" : hasUV ? ", has u/v" : ", no u/v"}`;
    rur[shape] ??= {
      biome: 0,
      eslint: 0,
      oxlint: 0,
      regexes: 0,
      sonarUnicodeAware: 0,
    };
    rur[shape].regexes++;
  }
  const bump = (set, field) => {
    for (const id of set) {
      const r = rowsById.get(id);
      if (!r) {
        continue;
      }
      const hasUV = typeof r.flags === "string" && /[uv]/.test(r.flags);
      const shape = `${describe(r)}${r.flags === null ? ", flags unknown" : hasUV ? ", has u/v" : ", no u/v"}`;
      rur[shape][field]++;
    }
  };
  bump(regexSet("eslint", "require-unicode-regexp"), "eslint");
  bump(regexSet("oxlint native", "require-unicode-regexp"), "oxlint");
  bump(regexSet("biome", "style/useUnicodeRegex"), "biome");
  bump(regexSet("eslint", "sonarjs/unicode-aware-regex"), "sonarUnicodeAware");
  out.requireUnicodeByShape = rur;
  lib.writeJson(join(lib.RESULTS_DIR, "linters.json"), lib.scrubDeep(out));
  return out;
};

const main = () => {
  if (lib.flag("analyse")) {
    analyse();
    return;
  }
  const repos = lib.selectedRepos();
  lib.checkPinned(repos);
  const cfg = configs();
  for (const name of repos) {
    const started = Date.now();
    const rows = lintRepo(name, cfg, { typed: !lib.flag("skip-typed") });
    lib.writeJsonl(join(LINTERS_DIR, `${name}.jsonl`), lib.scrubDeep(rows));
    console.log(
      `${name}: ${rows.length} diagnostics in ${Math.round((Date.now() - started) / 1000)} s`
    );
  }
  analyse();
};

main();
