// The three file naming rules as Ultracite's presets set them, per linter:
//   Oxlint: every preset's setting of unicorn/filename-case and github/filenames-match-regex (top
//     level and overrides), with the comments above them, and `oxlint --rules` (category, fix kind).
//   ESLint: the presets resolved with calculateConfigForFile for a set of paths (a plain .ts, a
//     .tsx, a test, a .cjs, files under routes/, pages/ and app/, component files), for core alone
//     and with each framework preset that touches routes; plus each rule's meta (fixable,
//     suggestions, messages, options, languages) and why the core preset leaves unicorn's rule out.
//   Biome: every preset's useFilenamingConvention (top level and overrides) and `biome explain`.
//   The agent prompt's lines about files, and the AGENTS.md template's and the skill's lines about
//   file names.
// Fails if the settings filenames-linters.cjs runs as Ultracite's drift from the presets.
//
// node filenames-rules.cjs   -> results/filenames/rules.json
"use strict";

const { spawnSync } = require("node:child_process");
const { existsSync, readdirSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

const L = require("./filenames-lib.cjs");

const commentAbove = (file, needle) => {
  const lines = readFileSync(file, "utf8").split("\n");
  const out = [];
  lines.forEach((l, i) => {
    if (!l.includes(needle)) {
      return;
    }
    const c = [];
    for (let j = i - 1; j >= 0 && /^\s*(?:\/\/|\/\*|\*)/u.test(lines[j]); j--) {
      c.unshift(lines[j].trim().replace(/^(?:\/\/|\/\*+|\*\/?)\s?/u, ""));
    }
    out.push({
      comment: c.join(" ").trim() || null,
      line: i + 1,
      text: l.trim(),
    });
  });
  return out;
};

const PATHS = [
  "src/user-card.ts",
  "src/UserCard.tsx",
  "src/user-card.test.ts",
  "src/legacy.cjs",
  "src/routes/posts.$postId.tsx",
  "src/routes/__root.tsx",
  "src/pages/[slug].tsx",
  "src/pages/_app.tsx",
  "src/pages/rss.xml.cjs",
  "src/pages/about.astro",
  "src/pages/about.vue",
  "src/app/blog/[slug]/page.tsx",
  "src/components/UserCard.vue",
  "src/components/UserCard.svelte",
  "src/components/UserCard.astro",
  "src/routeTree.gen.ts",
];
const ESLINT_SETS = [
  ["core"],
  ["core", "react"],
  ["core", "next"],
  ["core", "remix"],
  ["core", "tanstack"],
  ["core", "astro"],
  ["core", "vue"],
  ["core", "svelte"],
  ["core", "solid"],
  ["core", "qwik"],
];

const main = async () => {
  const out = { generated: new Date().toISOString(), tools: L.toolVersions() };

  // ── Oxlint ──
  out.oxlint = await L.oxlintSettings();
  out.oxlintComments = {};
  for (const preset of Object.keys(out.oxlint)) {
    const file = join(L.CLI, "config/oxlint", preset, "index.mjs");
    for (const needle of [
      L.FOCUS.unicorn,
      L.FOCUS.github,
      "ROUTE_FILE_GLOB",
      "PAGE_ROUTE",
    ]) {
      const hits = commentAbove(file, needle).filter((h) => h.comment);
      if (hits.length) {
        out.oxlintComments[`${preset}: ${needle}`] = hits;
      }
    }
  }
  const shared = join(L.CLI, "config/shared/route-filenames.mjs");
  out.routeFilenamesSource = existsSync(shared)
    ? readFileSync(shared, "utf8")
        .split("\n")
        .map((l) => l.trimEnd())
    : null;
  const rulesJson = JSON.parse(
    spawnSync(process.execPath, [L.oxlintBin, "--rules", "--format", "json"], {
      encoding: "utf8",
      maxBuffer: 1 << 28,
    }).stdout
  );
  out.oxlintRules = rulesJson
    .filter((r) => r.scope === "unicorn" && r.value === "filename-case")
    .map((r) => ({
      category: r.category,
      default: r.default,
      fix: r.fix,
      rule: `${r.scope}/${r.value}`,
      typeAware: r.type_aware,
    }));

  // ── ESLint ──
  // Each preset set resolves in its own process, so plugin objects one preset mutates can't leak
  // into the next.
  out.eslint = {};
  out.eslintErrors = {};
  const RESOLVE = `
    import { ESLint } from "eslint";
    const [presets, paths, focus] = JSON.parse(process.argv[1]);
    const blocks = [];
    for (const p of presets) {
      blocks.push(...(await import(\`./config/eslint/\${p}/eslint.config.mjs\`)).default);
    }
    const eslint = new ESLint({ cwd: process.cwd(), overrideConfig: blocks, overrideConfigFile: true });
    const out = {};
    const errors = {};
    for (const p of paths) {
      try {
        const cfg = await eslint.calculateConfigForFile(process.cwd() + "/" + p);
        out[p] = cfg
          ? Object.fromEntries(focus.map((r) => [r, cfg.rules?.[r] ?? "(not configured)"]))
          : "(no config: file not linted)";
      } catch (error) {
        errors[p] = String(error.message).split("\\n").slice(0, 3).join(" ");
      }
    }
    process.stdout.write(JSON.stringify({ errors, out }));
  `;
  for (const presets of ESLINT_SETS) {
    const r = spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        RESOLVE,
        JSON.stringify([presets, PATHS, [L.FOCUS.github, L.FOCUS.unicorn]]),
      ],
      { cwd: L.CLI, encoding: "utf8", maxBuffer: 1 << 26 }
    );
    if (r.status !== 0) {
      throw new Error(`ESLint ${presets.join("+")}: ${r.stderr}`);
    }
    const { errors, out: resolved } = JSON.parse(r.stdout);
    const key = presets.join("+");
    out.eslint[key] = resolved;
    for (const [p, e] of Object.entries(errors)) {
      out.eslintErrors[`${key}: ${p}`] = e;
    }
  }
  const unicorn = L.fromCli("eslint-plugin-unicorn");
  const githubMod = await import(
    require("node:url").pathToFileURL(L.githubPluginEntry).href
  );
  const github = githubMod.default ?? githubMod;
  const metaOf = (r) => ({
    defaultOptions: r.meta?.defaultOptions ?? null,
    description: r.meta?.docs?.description ?? null,
    fixable: r.meta?.fixable ?? null,
    hasSuggestions: Boolean(r.meta?.hasSuggestions),
    languages: r.meta?.languages ?? null,
    messages: r.meta?.messages ?? null,
    schema: r.meta?.schema ?? null,
  });
  out.eslintMeta = {
    [L.FOCUS.github]: metaOf(github.rules["filenames-match-regex"]),
    [L.FOCUS.unicorn]: metaOf(
      (unicorn.default ?? unicorn).rules["filename-case"]
    ),
  };
  // why ESLint core has no unicorn/filename-case: the preset's filter on meta.languages
  const unicornPreset = join(L.CLI, "config/eslint/core/rules/unicorn.mjs");
  out.eslintUnicornFilter = readFileSync(unicornPreset, "utf8")
    .split("\n")
    .map((text, i) => ({ line: i + 1, text: text.trimEnd() }))
    .filter((l) => /languages/u.test(l.text));
  const allUnicorn = (unicorn.default ?? unicorn).rules;
  out.eslintUnicornDropped = Object.keys(allUnicorn)
    .filter((k) => !allUnicorn[k].meta?.deprecated)
    .filter((k) => !(allUnicorn[k].meta?.languages?.includes("js/js") ?? true))
    .map((k) => ({
      languages: allUnicorn[k].meta.languages,
      rule: `unicorn/${k}`,
    }));

  // ── Biome ──
  out.biome = L.biomeSettings();
  out.biomeComments = {};
  for (const preset of Object.keys(out.biome)) {
    const hits = commentAbove(
      join(L.CLI, "config/biome", preset, "biome.jsonc"),
      L.FOCUS.biome
    ).filter((h) => h.comment);
    if (hits.length) {
      out.biomeComments[preset] = hits;
    }
  }
  const explain = spawnSync(L.biomeBin, ["explain", L.FOCUS.biome], {
    encoding: "utf8",
  }).stdout;
  out.biomeExplain = {
    defaultSeverity: /Default severity: (\S+)/u.exec(explain)?.[1] ?? null,
    fix:
      /- Fix: (\S+)/u.exec(explain)?.[1] ??
      (/No fix available/u.test(explain) ? "none" : null),
    recommended: /This rule is recommended/u.test(explain),
    since: /Available from version: (\S+)/u.exec(explain)?.[1] ?? null,
    text: explain.split("\n").map((l) => l.trimEnd()),
  };

  // ── what agents are told ──
  const prompt = readFileSync(join(L.CLI, "src/agent-fix/prompt.ts"), "utf8");
  out.prompt = prompt
    .split("\n")
    .filter((l) =>
      /file|Edit only|suppression|disable|Left for review|help text/iu.test(l)
    )
    .map((l) => l.trim());
  const rulesTs = readFileSync(join(L.CLI, "src/data/rules.ts"), "utf8");
  out.agentRulesTemplate = rulesTs
    .split("\n")
    .filter((l) => /file ?name|kebab|naming/iu.test(l))
    .map((l) => l.trim());
  out.skillStandards = readFileSync(
    join(L.ULTRACITE, "skills/ultracite/references/code-standards.md"),
    "utf8"
  )
    .split("\n")
    .filter((l) => /file ?name|kebab|naming/iu.test(l))
    .map((l) => l.trim());

  // ── drift against what filenames-linters.cjs runs as Ultracite's ──
  const drift = [];
  const sev = (v) => (Array.isArray(v) ? v[0] : v);
  if (sev(out.oxlint.core?.rules?.[L.FOCUS.unicorn]) !== "error") {
    drift.push(
      `oxlint core unicorn: ${JSON.stringify(out.oxlint.core?.rules)}`
    );
  }
  if (Array.isArray(out.oxlint.core?.rules?.[L.FOCUS.unicorn])) {
    drift.push(
      "oxlint core unicorn has options; the linters script runs it bare"
    );
  }
  if (sev(out.oxlint["js-plugins"]?.rules?.[L.FOCUS.github]) !== "error") {
    drift.push(
      `oxlint js-plugins github: ${JSON.stringify(out.oxlint["js-plugins"]?.rules)}`
    );
  }
  const b = out.biome.core?.top;
  if (
    !b ||
    b.level !== "error" ||
    JSON.stringify(b.options?.filenameCases) !==
      JSON.stringify(["kebab-case"]) ||
    b.options?.requireAscii !== true
  ) {
    drift.push(`biome core: ${JSON.stringify(b)}`);
  }
  out.drift = drift;
  L.writeJson(join(L.RESULTS_DIR, "rules.json"), out);
  console.log(
    JSON.stringify(
      {
        biome: out.biome,
        drift,
        eslintCore: out.eslint.core,
        eslintErrors: out.eslintErrors,
        oxlint: out.oxlint,
        oxlintRules: out.oxlintRules,
        unicornDropped: out.eslintUnicornDropped,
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
