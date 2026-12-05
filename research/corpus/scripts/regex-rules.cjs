// The regex rules as Ultracite's presets set them, per linter: every Oxlint preset (top level and
// overrides) and `oxlint --rules` (category, fix kind, type-aware); ESLint resolved with
// calculateConfigForFile for a .ts, a .tsx, a .js and a test file (core, core + react, core +
// type-aware), with each rule's meta (fixable, suggestions, messages, options); every Biome preset
// and `biome explain` for each Biome rule (fix kind, default severity, options); the comments above
// each setting in the preset sources; the agent prompt's lines and the AGENTS.md template's and the
// skill's lines about regexes. Fails if the options regex-lib.cjs runs as Ultracite's drift from the
// presets.
//
// Usage: node research/corpus/scripts/regex-rules.cjs
// Writes results/regex/rules.json.
"use strict";

const { readdirSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const { pathToFileURL } = require("node:url");

const lib = require("./regex-lib.cjs");

const { ti } = lib;
const OXLINT_ALL = [
  ...lib.OXLINT_RULES,
  ...lib.OXLINT_TYPED_RULES,
  ...lib.SONAR_RULES.map((r) => `sonarjs/${r}`),
  ...lib.SONAR_TYPED_RULES.map((r) => `sonarjs/${r}`),
  ...lib.REACT_DOCTOR_RULES.map((r) => `react-doctor/${r}`),
  "unicorn/prefer-string-raw",
  "unicorn/better-regex",
];
const ESLINT_ALL = [
  ...Object.keys(lib.ESLINT_CORE_RULES),
  "@typescript-eslint/prefer-regexp-exec",
  "@typescript-eslint/prefer-string-starts-ends-with",
  ...lib.SONAR_TYPED_RULES.map((r) => `sonarjs/${r}`),
  "unicorn/better-regex",
  "unicorn/prefer-string-raw",
  "unicorn/no-hex-escape",
];

const importJson = (file) => {
  const r = ti.spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `const m = await import(${JSON.stringify(pathToFileURL(file).href)}); process.stdout.write(JSON.stringify(m.default));`,
    ],
    { cwd: lib.CLI, encoding: "utf8" }
  );
  if (r.status !== 0) {
    throw new Error(`could not load ${file}: ${r.stderr}`);
  }
  return JSON.parse(r.stdout);
};
const commentAbove = (file, rule) => {
  const lines = readFileSync(file, "utf8").split("\n");
  const i = lines.findIndex((l) =>
    new RegExp(`^\\s*["']?${rule.replace(/[/@-]/g, "\\$&")}["']?\\s*[:,]`).test(
      l
    )
  );
  if (i === -1) {
    return null;
  }
  const out = [];
  for (let j = i - 1; j >= 0 && /^\s*(?:\/\/|\/\*|\*)/.test(lines[j]); j--) {
    out.unshift(lines[j].trim().replace(/^(?:\/\/|\/\*+|\*\/?)\s?/, ""));
  }
  return out.length ? out.join(" ").trim() : null;
};

const main = async () => {
  const out = {
    generated: new Date().toISOString(),
    tools: lib.toolVersions(),
  };
  // Oxlint presets
  const oxDir = join(lib.CLI, "config/oxlint");
  out.oxlint = {};
  out.oxlintComments = {};
  for (const preset of readdirSync(oxDir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort()) {
    let cfg;
    try {
      cfg = importJson(join(oxDir, preset, "index.mjs"));
    } catch {
      continue;
    }
    const where = {};
    for (const r of OXLINT_ALL) {
      if (cfg.rules?.[r] !== undefined) {
        where[r] = cfg.rules[r];
        const c = commentAbove(join(oxDir, preset, "index.mjs"), r);
        if (c) {
          out.oxlintComments[`${preset}: ${r}`] = c;
        }
      }
      for (const o of cfg.overrides ?? []) {
        if (o.rules?.[r] !== undefined) {
          where[`${r} (override ${JSON.stringify(o.files)})`] = o.rules[r];
        }
      }
    }
    if (cfg.options) {
      where.options = cfg.options;
    }
    if (Object.keys(where).length) {
      out.oxlint[preset] = where;
    }
  }
  const rulesJson = JSON.parse(
    ti.spawnSync(
      process.execPath,
      [ti.oxlintBin, "--rules", "--format", "json"],
      { encoding: "utf8", maxBuffer: 1 << 28 }
    ).stdout
  );
  out.oxlintRules = rulesJson
    .filter(
      (r) =>
        OXLINT_ALL.includes(`${r.scope}/${r.value}`) ||
        (r.scope === "eslint" && OXLINT_ALL.includes(r.value))
    )
    .map((r) => ({
      category: r.category,
      default: r.default,
      fix: r.fix,
      rule: r.scope === "eslint" ? r.value : `${r.scope}/${r.value}`,
      typeAware: r.type_aware,
    }));
  // ESLint, resolved
  const { ESLint } = require(require.resolve("eslint", { paths: [lib.CLI] }));
  out.eslint = {};
  for (const [presets, files, typed] of [
    [
      ["core"],
      ["src/example.ts", "src/example.js", "src/example.test.ts"],
      false,
    ],
    [["core", "react"], ["src/example.tsx"], false],
    [["core"], ["src/example.ts"], true],
  ]) {
    const eslint = new ESLint({
      cwd: lib.CLI,
      overrideConfig: await lib.dc.eslintBlocks({ presets, typed }),
      overrideConfigFile: true,
    });
    for (const file of files) {
      const cfg = await eslint.calculateConfigForFile(join(lib.CLI, file));
      out.eslint[`${presets.join("+")}${typed ? "+type-aware" : ""}: ${file}`] =
        Object.fromEntries(
          ESLINT_ALL.map((r) => [r, cfg.rules?.[r] ?? "(not configured)"])
        );
    }
  }
  // ESLint rule meta
  const ruleOf = (name) => {
    if (name.startsWith("unicorn/")) {
      return lib.unicorn.rules[name.slice(8)];
    }
    if (name.startsWith("sonarjs/")) {
      return lib.sonarjs.rules[name.slice(8)];
    }
    if (name.startsWith("react-doctor/")) {
      return lib.reactDoctor.rules[name.slice(13)];
    }
    if (name.startsWith("@typescript-eslint/")) {
      return ti.tsPlugin.rules[name.slice(19)];
    }
    return lib.builtinRules.get(name);
  };
  out.eslintMeta = {};
  for (const name of ESLINT_ALL) {
    const r = ruleOf(name);
    out.eslintMeta[name] = r
      ? {
          defaultOptions: r.meta?.defaultOptions ?? null,
          deprecated: Boolean(r.meta?.deprecated),
          description: r.meta?.docs?.description ?? null,
          fixable: r.meta?.fixable ?? null,
          hasSuggestions: Boolean(r.meta?.hasSuggestions),
          messages: r.meta?.messages ?? null,
          requiresTypeChecking: Boolean(r.meta?.docs?.requiresTypeChecking),
        }
      : null;
  }
  out.eslintComments = {};
  for (const f of readdirSync(join(lib.CLI, "config/eslint/core/rules"))) {
    for (const r of ESLINT_ALL) {
      const c = commentAbove(join(lib.CLI, "config/eslint/core/rules", f), r);
      if (c) {
        out.eslintComments[`${f}: ${r}`] = c;
      }
    }
  }
  // Biome presets
  const bDir = join(lib.CLI, "config/biome");
  out.biome = {};
  out.biomeComments = {};
  for (const preset of readdirSync(bDir).sort()) {
    const file = join(bDir, preset, "biome.jsonc");
    let cfg;
    try {
      cfg = ti.stripJsonc(readFileSync(file, "utf8"));
    } catch {
      continue;
    }
    const where = {};
    for (const [group, names] of Object.entries(lib.BIOME_RULES)) {
      for (const n of [...names, "useRegexpExec"]) {
        const v = cfg.linter?.rules?.[group]?.[n];
        if (v !== undefined) {
          where[`${group}/${n}`] = v;
          const c = commentAbove(file, n);
          if (c) {
            out.biomeComments[`${preset}: ${n}`] = c;
          }
        }
      }
    }
    for (const g of ["nursery", "complexity"]) {
      const v = cfg.linter?.rules?.[g]?.useRegexpExec;
      if (v !== undefined) {
        where[`${g}/useRegexpExec`] = v;
      }
    }
    if (Object.keys(where).length) {
      out.biome[preset] = where;
    }
  }
  out.biomeExplain = {};
  for (const n of [...Object.values(lib.BIOME_RULES).flat(), "useRegexpExec"]) {
    const text = ti.spawnSync(process.execPath, [ti.biomeBin, "explain", n], {
      encoding: "utf8",
    }).stdout;
    out.biomeExplain[n] = {
      category: /Diagnostic category: (\S+)/.exec(text)?.[1] ?? null,
      defaultSeverity: /Default severity: (\S+)/.exec(text)?.[1] ?? null,
      domains: /Domains\s+- Name: (\S+)/.exec(text)?.[1] ?? null,
      fix:
        /- Fix: (\S+)/.exec(text)?.[1] ??
        (/No fix available/.test(text) ? "none" : null),
      recommended: /This rule is recommended/.test(text),
      since: /Available from version: (\S+)/.exec(text)?.[1] ?? null,
      summary: /Description\s+([^\n]+)/.exec(text)?.[1]?.trim() ?? null,
      syntaxNote:
        /become a syntax error[^\n]*\n[^\n]*\n[^\n]*/
          .exec(text)?.[0]
          ?.replace(/\s+/g, " ") ?? null,
    };
  }
  // what agents are told
  const prompt = readFileSync(join(lib.CLI, "src/agent-fix/prompt.ts"), "utf8");
  out.prompt = prompt
    .split("\n")
    .filter((l) =>
      /minimal change|runtime behavior|Disguising|help text|suppression|Edit only/.test(
        l
      )
    )
    .map((l) => l.trim().replace(/^"|",?$/g, ""));
  const rulesTs = readFileSync(join(lib.CLI, "src/data/rules.ts"), "utf8");
  out.agentRulesTemplate = rulesTs
    .split("\n")
    .filter((l) => /regex|regular expression/i.test(l))
    .map((l) => l.trim());
  out.skillStandards = readFileSync(
    join(lib.ULTRACITE, "skills/ultracite/references/code-standards.md"),
    "utf8"
  )
    .split("\n")
    .filter((l) => /regex|regular expression/i.test(l))
    .map((l) => l.trim());
  // drift: what regex-lib.cjs runs as Ultracite's must be the presets'
  const sev = (v) => (Array.isArray(v) ? v[0] : v);
  const opts = (v) => (Array.isArray(v) ? v.slice(1) : []);
  const drift = [];
  const core = out.oxlint.core ?? {};
  for (const r of lib.OXLINT_RULES) {
    if (sev(core[r]) !== "error" || opts(core[r]).length) {
      drift.push(`oxlint core ${r}: ${JSON.stringify(core[r])}`);
    }
  }
  const js = out.oxlint["js-plugins"] ?? {};
  for (const r of [
    ...lib.SONAR_RULES.map((x) => `sonarjs/${x}`),
    ...lib.REACT_DOCTOR_RULES.map((x) => `react-doctor/${x}`),
  ]) {
    if (sev(js[r]) !== "error") {
      drift.push(`oxlint js-plugins ${r}: ${JSON.stringify(js[r])}`);
    }
  }
  const es = out.eslint["core: src/example.ts"];
  const esReact = out.eslint["core+react: src/example.tsx"];
  const norm = (v) =>
    JSON.stringify([sev(v) === 2 ? "error" : sev(v), ...opts(v)]);
  for (const [r, v] of Object.entries(lib.ESLINT_CORE_RULES)) {
    const got = r.startsWith("react-doctor/") ? esReact[r] : es[r];
    const want = Array.isArray(v) ? v : [v];
    if (
      norm(got) !== JSON.stringify(want) &&
      !(opts(got).length === 0 && want.length === 1 && sev(got) === 2)
    ) {
      drift.push(
        `eslint ${r}: ${JSON.stringify(got)} (scripts run ${JSON.stringify(want)})`
      );
    }
  }
  const b = out.biome.core ?? {};
  for (const [g, names] of Object.entries(lib.BIOME_RULES)) {
    for (const n of names) {
      if (b[`${g}/${n}`] !== "error") {
        drift.push(`biome core ${g}/${n}: ${JSON.stringify(b[`${g}/${n}`])}`);
      }
    }
  }
  out.optionDrift = drift;
  // rules on in one linter and missing from another (the concept table's gaps)
  out.gaps = {
    eslintOnly: ESLINT_ALL.filter(
      (r) =>
        /^unicorn\//.test(r) &&
        es[r] &&
        sev(es[r]) === 2 &&
        !lib.OXLINT_RULES.includes(r)
    ),
    oxlintCoreButEslint: lib.OXLINT_RULES.filter(
      (r) => !(r in es) || sev(es[r]) !== 2
    ),
  };
  lib.writeJson(join(lib.RESULTS_DIR, "rules.json"), lib.scrubDeep(out));
  console.log(
    JSON.stringify(
      {
        biome: out.biome.core,
        drift,
        gaps: out.gaps,
        oxlintRules: out.oxlintRules,
      },
      null,
      1
    )
  );
  if (drift.length > 0) {
    throw new Error(
      `the scripts' settings differ from the presets: ${drift.join("; ")}`
    );
  }
};

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
