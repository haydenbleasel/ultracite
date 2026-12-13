// The calibration cases (calibration/regex/cases/*.mjs) through every linter configuration, every
// fix path, Node with and without each flag, and the differential test.
//
// Each case is a small module of this repo's own code that exports `probe()`, which calls the case's
// functions on fixed inputs (repeated calls where state matters) and returns what it saw. For each:
//   regexes   every regex in it (the census inventory), V8 with its own flags, with `u` and with
//             `v` added (and the error), and the differential test against each
//   lint      Oxlint as `ultracite init` wires core, the topic's native rules alone, require-unicode-
//             regexp with requireFlag "v", sonarjs and react-doctor through JS plugins, the
//             type-aware rules; ESLint core (inline config honoured, as `ultracite check` runs it),
//             with every suggestion; Biome core and the topic's Biome rules alone. Every message,
//             help text and fix kind
//   fixes     regex-fixes.cjs's paths (`ultracite fix` for each linter, with and without --unsafe,
//             and Oxlint's suggestion passes) on a copy of every case, the formatter included, and
//             each ESLint suggestion applied alone; the output text, and its probe() run in a fresh
//             Node process against the original's: same, different (with both), or the module no
//             longer loads (with the error)
//
// Usage: REGEX_TMP=<scratch> node research/corpus/scripts/regex-calibration.cjs
//        [--rerun <label> --paths p,q]
// Writes results/regex/calibration.json.
//
// `--rerun <label>` runs only the fix paths in `--paths` (after a linter release changes a fix)
// and writes each case's result for them to results/regex/calibration-<label>.json. It leaves
// calibration.json as measured.
"use strict";

const { join } = require("node:path");
const { pathToFileURL } = require("node:url");

const lib = require("./regex-lib.cjs");
const diff = require("./regex-diff.cjs");

const { ti } = lib;
const CASES = join(lib.CALIBRATION_DIR, "cases");
const WORK = join(lib.TMP, "calibration");

const probeFile = (file) => {
  const r = ti.spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `import(${JSON.stringify(pathToFileURL(file).href)}).then((m) => process.stdout.write(JSON.stringify({ ok: m.probe() })), (e) => process.stdout.write(JSON.stringify({ loadError: String(e && e.message) })));`,
    ],
    { encoding: "utf8", timeout: 20_000 }
  );
  if (r.error) {
    return { loadError: `timeout or spawn error: ${r.error.message}` };
  }
  try {
    return JSON.parse(r.stdout);
  } catch {
    return { loadError: (r.stderr || r.stdout).slice(0, 300) };
  }
};

const lintAll = async (dir, files) => {
  const out = {};
  const init = ti.oxlintPresetConfig(["core"]);
  out["oxlint init (core)"] = lib.runOxlint({
    configFile: init,
    cwd: dir,
    files,
  });
  out["oxlint topic rules"] = lib.runOxlint({
    configFile: lib.writeOxlintRules(
      "native",
      Object.fromEntries(lib.OXLINT_RULES.map((r) => [r, "error"]))
    ),
    cwd: dir,
    files,
  });
  out["oxlint requireFlag v"] = lib.runOxlint({
    configFile: lib.writeOxlintRules("v", {
      "require-unicode-regexp": ["error", { requireFlag: "v" }],
    }),
    cwd: dir,
    files,
  });
  out["oxlint js-plugins (sonarjs, react-doctor)"] = lib.runOxlint({
    configFile: lib.writeOxlintRules(
      "js",
      Object.fromEntries([
        ...lib.SONAR_RULES.map((r) => [`sonarjs/${r}`, "error"]),
        ...lib.REACT_DOCTOR_RULES.map((r) => [`react-doctor/${r}`, "error"]),
      ]),
      { js: true }
    ),
    cwd: dir,
    files,
  });
  const eslint = await ti.eslintPreset({
    cwd: dir,
    inline: true,
    presets: ["core"],
  });
  const res = await eslint.lintFiles(files);
  out["eslint core"] = res.flatMap((r) =>
    r.messages.map((m) => ({
      column: m.column,
      file: r.filePath.slice(dir.length + 1),
      fix: Boolean(m.fix),
      line: m.line,
      message: m.message,
      rule: m.ruleId,
      suggestions: (m.suggestions ?? []).map((s) => s.desc),
    }))
  );
  const biomeCore = ti.biomePresetConfig(["core"], { lintOnly: true });
  out["biome core"] = ti.runBiome({ configDir: biomeCore, cwd: dir, files });
  out["biome topic rules"] = ti.runBiome({
    configDir: lib.biomeRulesConfig("topic", lib.biomeTopicRules()),
    cwd: dir,
    files,
  });
  // keep only the topic's rules and the regex-adjacent ones, to keep the file readable
  const keep =
    /regex|regexp|escape|capture|character-class|backreference|div-regex|replace-all|starts-ends|unicode|stateful|backtrack|hoist|Regex|Regexp|Escape|CaptureGroup|Misleading|ControlCharacters|EmptyCharacterClass|AdjacentSpaces|NamedCapture|TopLevel|concise|single-char|alternation|reluctant|repetition|anchor|duplicates-in|empty-group|empty-alternatives|match-all|code-point|short-escape|hex/;
  for (const k of Object.keys(out)) {
    out[k] = out[k]
      .filter((d) => keep.test(d.rule ?? ""))
      .map((d) => ({
        file: d.file,
        help: d.help ?? null,
        line: d.line,
        message: d.message,
        rule: d.rule,
        ...(d.suggestions ? { suggestions: d.suggestions } : {}),
        ...(d.fix !== undefined ? { fix: d.fix } : {}),
      }));
  }
  return out;
};

const FIX_PATHS = [
  "oxlint",
  "oxlint --unsafe",
  "eslint",
  "biome",
  "biome --unsafe",
  "oxlint suggestions",
  "oxlint suggestions+dangerous",
];
const RERUN = lib.arg("rerun", "") || "";
const SELECTED_PATHS = (lib.arg("paths", "") || "").split(",").filter(Boolean);
const fixPaths = () =>
  RERUN && SELECTED_PATHS.length
    ? FIX_PATHS.filter((path) => SELECTED_PATHS.includes(path))
    : FIX_PATHS;
const fixSummary = (fixes) =>
  Object.entries(fixes)
    .filter(([, v]) => v.changed)
    .map(([k, v]) => {
      if (typeof v.probe === "string") {
        return `${k}: ${v.probe}`;
      }
      return `${k}: ${v.probe.loadError ? "LOAD ERROR" : "DIFFERENT"}`;
    })
    .join(" | ");
const runPath = async (path, cwd, files) => {
  if (path === "oxlint" || path === "oxlint --unsafe") {
    const config = ti.oxlintPresetConfig(["core"]);
    for (let pass = 0; pass < 2; pass++) {
      ti.spawnSync(
        process.execPath,
        [
          ti.oxlintBin,
          "-c",
          config,
          "--disable-nested-config",
          path === "oxlint" ? "--fix" : "--fix-dangerously",
          ...files,
        ],
        { cwd, encoding: "utf8" }
      );
    }
    await ti.formatFiles({ cwd, files, tool: "oxfmt" });
    return;
  }
  if (path.startsWith("oxlint suggestions")) {
    const config = lib.writeOxlintRules(
      "native",
      Object.fromEntries(lib.OXLINT_RULES.map((r) => [r, "error"]))
    );
    const flags =
      path === "oxlint suggestions"
        ? lib.OX_FIX_FLAGS.suggestions
        : lib.OX_FIX_FLAGS["suggestions+dangerous"];
    ti.spawnSync(
      process.execPath,
      [
        ti.oxlintBin,
        "-c",
        config,
        "--disable-nested-config",
        ...flags,
        ...files,
      ],
      { cwd, encoding: "utf8" }
    );
    return;
  }
  if (path === "eslint") {
    const eslint = await ti.eslintPreset({
      cwd,
      fix: true,
      inline: true,
      presets: ["core"],
    });
    const { ESLint } = require(require.resolve("eslint", { paths: [lib.CLI] }));
    await ESLint.outputFixes(await eslint.lintFiles(files));
    await ti.formatFiles({ cwd, files, tool: "prettier" });
    return;
  }
  const configDir = ti.biomePresetConfig(["core"]);
  ti.biomeRun(
    [
      "check",
      "--write",
      ...(path === "biome --unsafe" ? ["--unsafe"] : []),
      "--max-diagnostics=none",
      ...files,
    ],
    { configDir, cwd }
  );
};
const changedLines = (a, b) => {
  const x = a.split("\n");
  const y = b.split("\n");
  const out = [];
  const set = new Set(x);
  for (const l of y) {
    if (
      !set.has(l) &&
      /[/]|RegExp|replace|test|match|exec|split|startsWith|endsWith/.test(l)
    ) {
      out.push(l.trim().slice(0, 160));
    }
  }
  return out.slice(0, 12);
};

const main = async () => {
  const files = lib
    .readdirSync(CASES)
    .filter((f) => f.endsWith(".mjs"))
    .sort();
  const out = {
    cases: {},
    generated: new Date().toISOString(),
    tools: lib.toolVersions(),
  };
  const base = join(WORK, "original");
  ti.copyFiles(CASES, base, files);
  // regexes and flags
  for (const f of files) {
    const text = lib.readFileSync(join(CASES, f), "utf8");
    const inv = lib.inventory(text, f);
    const original = probeFile(join(base, f));
    const regexes = (inv.regexes ?? []).map((r) => {
      const rec = {
        flags: r.flags,
        kind: r.kind,
        line: r.line,
        pattern: r.pattern,
        raw: r.raw,
      };
      if (r.pattern !== null && r.flags !== null) {
        rec.node = lib.nodeCompile(r.pattern, r.flags).error ?? "compiles";
        if (!/[uv]/.test(r.flags)) {
          rec.nodeU =
            lib.nodeCompile(r.pattern, `${r.flags}u`).error ?? "compiles";
          rec.nodeV =
            lib.nodeCompile(r.pattern, `${r.flags}v`).error ?? "compiles";
          rec.uChange = lib.uChangeFeatures(r.pattern, r.flags);
          const parsed = lib.parse(r.pattern, r.flags);
          const inputs = diff.inputsFor(
            parsed.ast ?? null,
            r.pattern,
            r.flags,
            []
          );
          for (const k of ["u", "v"]) {
            if (rec[`node${k.toUpperCase()}`] === "compiles") {
              const d = diff.compare({
                a: { flags: r.flags, pattern: r.pattern },
                b: { flags: `${r.flags}${k}`, pattern: r.pattern },
                inputs,
              });
              rec[`diff${k.toUpperCase()}`] = {
                class: diff.classify(d),
                edgeKinds: d.edgeKinds,
                example: d.examples[0] ?? null,
              };
            }
          }
        }
      }
      rec.eslint = (inv.eslint ?? [])
        .filter((m) => m.regex === inv.regexes.indexOf(r))
        .map((m) => ({
          message: m.message,
          rule: m.rule,
          suggestions: m.suggestions.map((s) => s.desc),
        }));
      return rec;
    });
    out.cases[f] = { original, regexes };
  }
  // lints
  const lints = RERUN ? {} : await lintAll(base, files);
  for (const f of files) {
    out.cases[f].lint = Object.fromEntries(
      Object.entries(lints).map(([k, v]) => [
        k,
        v.filter((d) => (d.file ?? "").replace(/^\.\//, "") === f),
      ])
    );
  }
  // fix paths
  for (const path of fixPaths()) {
    const dir = join(WORK, path.replace(/[^a-z+]+/g, "-"));
    ti.copyFiles(CASES, dir, files);
    await runPath(path, dir, files);
    for (const f of files) {
      const before = lib.readFileSync(join(CASES, f), "utf8");
      const after = lib.readFileSync(join(dir, f), "utf8");
      const rec = { changed: before !== after };
      if (rec.changed) {
        rec.lines = changedLines(before, after);
        const p = probeFile(join(dir, f));
        rec.probe = p.loadError
          ? { loadError: p.loadError }
          : JSON.stringify(p.ok) === JSON.stringify(out.cases[f].original.ok)
            ? "same"
            : { after: p.ok, before: out.cases[f].original.ok };
      }
      out.cases[f].fixes ??= {};
      out.cases[f].fixes[path] = rec;
    }
  }
  if (RERUN) {
    const rerun = { cases: {}, generated: out.generated, tools: out.tools };
    for (const f of files) {
      rerun.cases[f] = { fixes: out.cases[f].fixes ?? {} };
      console.log(f, "\n  fixes:", fixSummary(rerun.cases[f].fixes) || "-");
    }
    lib.writeJson(
      join(lib.RESULTS_DIR, `calibration-${RERUN}.json`),
      lib.scrubDeep(rerun)
    );
    return;
  }
  // ESLint suggestions, one at a time
  for (const f of files) {
    const text = lib.readFileSync(join(CASES, f), "utf8");
    const inv = lib.inventory(text, f, { inline: true });
    const recs = [];
    for (const m of inv.eslint ?? []) {
      if (m.rule.startsWith("variant/")) {
        continue;
      }
      m.suggestions.forEach((s, i) => {
        if (!s.fix) {
          return;
        }
        const next =
          text.slice(0, s.fix.range[0]) +
          s.fix.text +
          text.slice(s.fix.range[1]);
        const dir = join(
          WORK,
          "eslint-suggestions",
          `${f.replace(/\.mjs$/, "")}-${m.line}-${m.column}-${i}`
        );
        lib.mkdirSync(dir, { recursive: true });
        lib.writeFileSync(join(dir, f), next);
        const p = probeFile(join(dir, f));
        recs.push({
          after: next.split("\n")[m.line - 1]?.trim().slice(0, 160),
          line: m.line,
          probe: p.loadError
            ? { loadError: p.loadError }
            : JSON.stringify(p.ok) === JSON.stringify(out.cases[f].original.ok)
              ? "same"
              : { after: p.ok, before: out.cases[f].original.ok },
          rule: m.rule,
          suggestion: s.desc,
        });
      });
    }
    out.cases[f].eslintSuggestions = recs;
  }
  lib.writeJson(join(lib.RESULTS_DIR, "calibration.json"), lib.scrubDeep(out));
  // a short summary
  for (const [f, c] of Object.entries(out.cases)) {
    const fx = fixSummary(c.fixes);
    const sg = c.eslintSuggestions
      .filter((s) => s.probe !== "same")
      .map(
        (s) =>
          `${s.rule} "${s.suggestion}": ${s.probe.loadError ? "LOAD ERROR" : "DIFFERENT"}`
      );
    console.log(
      f,
      "\n  fixes:",
      fx || "-",
      "\n  suggestions that change behaviour:",
      sg.join(" | ") || "-"
    );
  }
};

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
