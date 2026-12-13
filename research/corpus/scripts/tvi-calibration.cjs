// The hand-written cases in calibration/type-vs-interface/cases/ (one file, or a folder of files
// that type-check together, with an optional case.json of compiler options) through every linter
// configuration and every fix, then type-checked.
//
//   lint      each rule alone in Oxlint, ESLint and Biome at Ultracite's settings: every diagnostic
//             with its message, help text or notes, and whether a fix is offered
//   fix       Oxlint --fix and --fix-dangerously (consistent-type-definitions), ESLint's fix for
//             each rule and both, Oxlint's then ESLint's (what an Oxlint user gets plus ESLint's
//             method fix), Biome --write and --write --unsafe for each rule and both; the text each
//             writes when it changes the case
//   check     the TypeScript program over the case before and after each fix, with strict on and
//             with strict on but strictFunctionTypes off; the diagnostics each fix adds and removes,
//             and whether ts.transpileModule's output changes
//
// Runs only this repo's hand-written files, on copies under TMP. Usage:
//   TVI_TMP=<scratch> node research/corpus/scripts/tvi-calibration.cjs
// Writes results/type-vs-interface/calibration.json and calibration.md.
"use strict";

const {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} = require("node:fs");
const { dirname, join, relative } = require("node:path");

const lib = require("./tvi-lib.cjs");

const { ts } = lib;
const CASES_DIR = join(lib.CALIBRATION_DIR, "cases");
const WORK = join(lib.TMP, "calibration");

const BASE_OPTIONS = {
  lib: ["lib.es2022.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  noEmit: true,
  skipLibCheck: true,
  strict: true,
  target: ts.ScriptTarget.ES2022,
};
const MODES = {
  strict: {},
  "strict, strictFunctionTypes off": { strictFunctionTypes: false },
};

const FIXES = {
  "oxlint-ctd": { kind: "oxlint", rules: ["ctd"] },
  "oxlint-ctd-dangerously": { dangerous: true, kind: "oxlint", rules: ["ctd"] },
  "eslint-ctd": { kind: "eslint", rules: ["ctd"] },
  "eslint-mss": { kind: "eslint", rules: ["mss"] },
  "eslint-both": { kind: "eslint", rules: ["ctd", "mss"] },
  "oxlint-ctd+eslint-mss": { kind: "chain" },
  "biome-ctd-safe": { kind: "biome", rules: ["ctd"], write: "safe" },
  "biome-mss-safe": { kind: "biome", rules: ["mss"], write: "safe" },
  "biome-ctd-unsafe": { kind: "biome", rules: ["ctd"], write: "unsafe" },
  "biome-mss-unsafe": { kind: "biome", rules: ["mss"], write: "unsafe" },
  "biome-both-unsafe": {
    kind: "biome",
    rules: ["ctd", "mss"],
    write: "unsafe",
  },
};

const caseList = () =>
  readdirSync(CASES_DIR)
    .filter((f) => /^c\d+/u.test(f))
    .sort()
    .map((name) => {
      const p = join(CASES_DIR, name);
      if (statSync(p).isDirectory()) {
        const files = readdirSync(p)
          .filter((f) => /\.tsx?$/u.test(f))
          .sort();
        const cfg = existsSync(join(p, "case.json"))
          ? JSON.parse(readFileSync(join(p, "case.json"), "utf8"))
          : {};
        return {
          compilerOptions: cfg.compilerOptions ?? {},
          files: Object.fromEntries(
            files.map((f) => [f, readFileSync(join(p, f), "utf8")])
          ),
          name,
        };
      }
      return {
        compilerOptions: {},
        files: { [name]: readFileSync(p, "utf8") },
        name: name.replace(/(?:\.d)?\.tsx?$/u, ""),
      };
    });

const writeCase = (dir, files) => {
  rmSync(dir, { force: true, recursive: true });
  for (const [f, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, f)), { recursive: true });
    writeFileSync(join(dir, f), text);
  }
};
const readCase = (dir, files) =>
  Object.fromEntries(
    Object.keys(files).map((f) => [f, readFileSync(join(dir, f), "utf8")])
  );

// ── lint ───────────────────────────────────────────────────────────────
const lintCase = (c) => {
  const dir = join(WORK, "lint", c.name);
  writeCase(dir, c.files);
  const rels = Object.keys(c.files);
  const out = {};
  for (const k of ["ctd", "mss"]) {
    const cfg = lib.writeOxlintRuleConfig(
      join(lib.TMP, "configs", `cal-oxlint-${k}`),
      [lib.RULES[k].oxlint]
    );
    out[`oxlint ${lib.RULES[k].oxlint}`] = lib
      .runOxlint({ configFile: cfg, cwd: dir, files: rels })
      .diagnostics.map((d) => ({
        col: d.col,
        file: d.file,
        help: d.help,
        line: d.line,
        message: d.message,
      }));
    out[`eslint ${lib.RULES[k].eslint}`] = rels.flatMap((rel) =>
      lib.eslintVerify(rel, c.files[rel], lib.ESLINT_RULES([k])).map((d) => ({
        col: d.column,
        file: rel,
        fix: Boolean(d.fix),
        line: d.line,
        message: d.message,
        rule: d.ruleId,
        suggestions: (d.suggestions ?? []).length,
      }))
    );
    const bcfg = lib.writeBiomeRuleConfig(
      join(lib.TMP, "configs", `cal-biome-${k}`),
      [k]
    );
    out[`biome ${lib.RULES[k].biome}`] = lib
      .runBiome({ configDir: bcfg, cwd: dir, files: rels })
      .map((d) => ({
        col: d.col,
        file: d.file,
        fixable: d.fixable,
        line: d.line,
        message: d.message,
        notes: d.notes,
        rule: d.rule,
      }));
  }
  return out;
};

// ── fix ────────────────────────────────────────────────────────────────
const eslintFixFiles = (files, keys) =>
  Object.fromEntries(
    Object.entries(files).map(([rel, text]) => [
      rel,
      lib.eslintFix(rel, text, lib.ESLINT_RULES(keys)).output,
    ])
  );
const applyFix = (c, name) => {
  const spec = FIXES[name];
  const rels = Object.keys(c.files);
  if (spec.kind === "eslint") {
    return eslintFixFiles(c.files, spec.rules);
  }
  if (spec.kind === "chain") {
    return eslintFixFiles(applyFix(c, "oxlint-ctd"), ["mss"]);
  }
  const dir = join(WORK, "fix", name, c.name);
  writeCase(dir, c.files);
  if (spec.kind === "oxlint") {
    const cfg = lib.writeOxlintRuleConfig(
      join(lib.TMP, "configs", `cal-fix-${spec.rules.join("-")}`),
      spec.rules.map((k) => lib.RULES[k].oxlint)
    );
    lib.oxlintFix({
      configFile: cfg,
      cwd: dir,
      dangerous: Boolean(spec.dangerous),
      files: rels,
    });
  } else {
    const cfg = lib.writeBiomeRuleConfig(
      join(lib.TMP, "configs", `cal-fix-biome-${spec.rules.join("-")}`),
      spec.rules
    );
    lib.runBiome({ configDir: cfg, cwd: dir, files: rels, write: spec.write });
  }
  return readCase(dir, c.files);
};

// ── check ──────────────────────────────────────────────────────────────
const libCache = new Map();
const typecheck = (c, files, extra) => {
  const dir = join(WORK, "check", c.name);
  writeCase(dir, files);
  const options = {
    ...BASE_OPTIONS,
    ...ts.convertCompilerOptionsFromJson(c.compilerOptions, dir).options,
    ...extra,
  };
  const host = ts.createCompilerHost(options);
  const getSourceFile = host.getSourceFile.bind(host);
  host.getSourceFile = (fileName, languageVersion, onError, shouldCreate) => {
    if (!fileName.startsWith(dir)) {
      const key = `${fileName}|${JSON.stringify(languageVersion)}`;
      if (!libCache.has(key)) {
        libCache.set(
          key,
          getSourceFile(fileName, languageVersion, onError, shouldCreate)
        );
      }
      return libCache.get(key);
    }
    return getSourceFile(fileName, languageVersion, onError, shouldCreate);
  };
  const program = ts.createProgram({
    host,
    options,
    rootNames: Object.keys(files).map((f) => join(dir, f)),
  });
  return ts.getPreEmitDiagnostics(program).map((d) => ({
    code: d.code,
    file: d.file ? relative(dir, d.file.fileName) : null,
    line:
      d.file && d.start !== undefined
        ? d.file.getLineAndCharacterOfPosition(d.start).line + 1
        : null,
    message: lib.scrub(ts.flattenDiagnosticMessageText(d.messageText, "\n")),
  }));
};
const emitOf = (rel, text) =>
  lib.DTS.test(rel)
    ? ""
    : ts.transpileModule(text, {
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
        },
        fileName: rel,
        reportDiagnostics: false,
      }).outputText;

const main = () => {
  const cases = caseList();
  const out = {
    baseCompilerOptions: {
      lib: ["es2022", "dom", "dom.iterable"],
      module: "esnext",
      moduleResolution: "bundler",
      skipLibCheck: true,
      strict: true,
      target: "es2022",
    },
    cases: {},
    fixes: Object.keys(FIXES),
    generatedAt: new Date().toISOString().slice(0, 10),
    modes: Object.keys(MODES),
    oxlintRuleMeta: oxlintRuleMeta(),
    tools: lib.toolVersions(),
  };
  for (const c of cases) {
    const before = Object.fromEntries(
      Object.entries(MODES).map(([m, o]) => [m, typecheck(c, c.files, o)])
    );
    const fixes = {};
    for (const f of Object.keys(FIXES)) {
      const after = applyFix(c, f);
      const changed = Object.keys(c.files).filter(
        (rel) => after[rel] !== c.files[rel]
      );
      if (changed.length === 0) {
        fixes[f] = { changed: false };
        continue;
      }
      const checks = {};
      for (const [m, o] of Object.entries(MODES)) {
        const a = typecheck(c, after, o);
        checks[m] = {
          added: lib.newDiagnostics(before[m], a),
          removed: lib.newDiagnostics(a, before[m]),
        };
      }
      fixes[f] = {
        changed: true,
        check: checks,
        emitChanged: changed.filter(
          (rel) => emitOf(rel, c.files[rel]) !== emitOf(rel, after[rel])
        ),
        text: Object.fromEntries(changed.map((rel) => [rel, after[rel]])),
      };
    }
    out.cases[c.name] = {
      before,
      compilerOptions: c.compilerOptions,
      files: Object.keys(c.files),
      fixes,
      lint: lintCase(c),
    };
    const brief = Object.entries(fixes)
      .filter(([, v]) => v.changed)
      .map(([k, v]) => `${k}:+${v.check.strict.added.length}`)
      .join(" ");
    console.log(`${c.name}: before ${before.strict.length}; ${brief}`);
  }
  rmSync(WORK, { force: true, recursive: true });
  lib.writeJson(join(lib.RESULTS_DIR, "calibration.json"), lib.scrubDeep(out));
  writeFileSync(join(lib.RESULTS_DIR, "calibration.md"), markdown(out));
};

// what `oxlint --rules` says about the two rules (its fix kind among them)
const oxlintRuleMeta = () => {
  const r = require("node:child_process").spawnSync(
    lib.oxlintBin,
    ["--rules", "--format", "json"],
    { encoding: "utf8", maxBuffer: 1 << 26 }
  );
  const all = JSON.parse(r.stdout);
  return (Array.isArray(all) ? all : Object.values(all).flat())
    .filter(
      (x) =>
        x.scope === "typescript" &&
        ["consistent-type-definitions", "method-signature-style"].includes(
          x.value
        )
    )
    .map((x) => ({
      category: x.category,
      fix: x.fix,
      rule: `${x.scope}/${x.value}`,
    }));
};

// ── a readable summary ─────────────────────────────────────────────────
const markdown = (out) => {
  const lines = [
    "# Calibration: type definitions and method signatures",
    "",
    `Generated by \`scripts/tvi-calibration.cjs\` on ${out.generatedAt} with Oxlint ${out.tools.oxlint}, ESLint ${out.tools.eslint} (typescript-eslint ${out.tools["@typescript-eslint/eslint-plugin"]}), Biome ${out.tools["@biomejs/biome"]} and TypeScript ${out.tools.typescript}. Every case is in \`calibration/type-vs-interface/cases/\`; the full diagnostics and the text each fix writes are in \`calibration.json\`.`,
    "",
    `Oxlint's own rule list (\`oxlint --rules --format json\`): ${out.oxlintRuleMeta.map((m) => `\`${m.rule}\` fix \`${m.fix}\``).join(", ")}.`,
    "",
    "Reports: the number of diagnostics each rule gives on the case (ctd = consistent-type-definitions / useConsistentTypeDefinitions, mss = method-signature-style / useConsistentMethodSignatures); an `f` after Biome's count is how many it marks fixable. Fixes: `-` leaves the case as it was, `0` changes it and adds no type error, a number is how many type errors it adds with strict on (and in brackets with strictFunctionTypes off, when that differs).",
    "",
    "| Case | Errors before | Oxlint ctd | ESLint ctd | Biome ctd | Oxlint mss | ESLint mss | Biome mss | " +
      out.fixes.join(" | ") +
      " |",
    `| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ${out.fixes.map(() => "---:").join(" | ")} |`,
  ];
  for (const [name, c] of Object.entries(out.cases)) {
    const n = (k) => c.lint[k].length;
    const bf = (k) =>
      `${n(k)}${n(k) ? ` (${c.lint[k].filter((d) => d.fixable).length}f)` : ""}`;
    const cells = out.fixes.map((f) => {
      const v = c.fixes[f];
      if (!v.changed) {
        return "-";
      }
      const s = v.check.strict.added.length;
      const o = v.check["strict, strictFunctionTypes off"].added.length;
      return s === o ? String(s) : `${s} (${o})`;
    });
    lines.push(
      `| ${name} | ${c.before.strict.length} | ${n(`oxlint ${lib.RULES.ctd.oxlint}`)} | ${n(`eslint ${lib.RULES.ctd.eslint}`)} | ${bf(`biome ${lib.RULES.ctd.biome}`)} | ${n(`oxlint ${lib.RULES.mss.oxlint}`)} | ${n(`eslint ${lib.RULES.mss.eslint}`)} | ${bf(`biome ${lib.RULES.mss.biome}`)} | ${cells.join(" | ")} |`
    );
  }
  lines.push("", "## Errors each fix adds", "");
  for (const [name, c] of Object.entries(out.cases)) {
    const seen = new Map();
    for (const [f, v] of Object.entries(c.fixes)) {
      if (!v.changed) {
        continue;
      }
      for (const d of v.check.strict.added) {
        const k = `TS${d.code} ${d.file}:${d.line} ${d.message.split("\n")[0]}`;
        seen.set(k, [...(seen.get(k) ?? []), f]);
      }
    }
    const removed = new Map();
    for (const [f, v] of Object.entries(c.fixes)) {
      if (!v.changed) {
        continue;
      }
      for (const d of v.check.strict.removed) {
        const k = `TS${d.code} ${d.file}:${d.line} ${d.message.split("\n")[0]}`;
        removed.set(k, [...(removed.get(k) ?? []), f]);
      }
    }
    if (seen.size === 0 && removed.size === 0 && c.before.strict.length === 0) {
      continue;
    }
    lines.push(`### ${name}`, "");
    for (const d of c.before.strict) {
      lines.push(
        `- before: TS${d.code} ${d.file}:${d.line} ${d.message.split("\n")[0]}`
      );
    }
    for (const [k, fs] of seen) {
      lines.push(`- added by ${fs.join(", ")}: ${k}`);
    }
    for (const [k, fs] of removed) {
      lines.push(`- removed by ${fs.join(", ")}: ${k}`);
    }
    lines.push("");
  }
  return `${lines.join("\n")}\n`;
};

main();
