// Runs a handful of files through the rule alone and through Ultracite's whole core and react
// presets, in Oxlint, ESLint and Biome, and says which reports land on which lines. SonarJS is in
// none of these presets, and swe-lib.cjs refuses to load it.
"use strict";

const { mkdirSync, rmSync, writeFileSync } = require("node:fs");
const { dirname, join } = require("node:path");
const { pathToFileURL } = require("node:url");

const l = require("./pr-lib.cjs");

const { ESLint } = l.fromCli("eslint");
const NAME = {
  biome: "noParameterAssign",
  eslint: "no-param-reassign",
  oxlint: "no-param-reassign",
};

// Each row: { linter, set: "default" | "props" | "presets", rule, file, line, at, message, fix }
const lintAll = async (
  label,
  texts,
  { presets = true, names = false } = {}
) => {
  const dir = join(l.TMP, "presets", label);
  const cfg = join(l.TMP, "presets", `${label}-cfg`);
  rmSync(dir, { force: true, recursive: true });
  const files = [...texts.keys()];
  for (const [rel, text] of texts) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), text);
  }
  const rows = [];
  for (const [variant, v] of Object.entries(l.VARIANTS)) {
    if (variant.includes("Airbnb") && !names) {
      continue;
    }
    const ox = l.runOxlint({
      configFile: l.writeOxlintRuleConfig(join(cfg, `ox-${variant.length}`), {
        "no-param-reassign": v.rule,
      }),
      cwd: dir,
      files,
    });
    for (const d of ox.diagnostics) {
      rows.push({ linter: "oxlint", set: variant, ...d });
    }
    for (const rel of files) {
      const text = texts.get(rel);
      const sf = l.parse(rel, text);
      for (const m of l.eslintVerify(rel, text, {
        "no-param-reassign": v.rule,
      })) {
        rows.push({
          at: l.eslintOffset(sf, m),
          file: rel,
          fix: Boolean(m.fix || m.suggestions?.length),
          line: m.line,
          linter: "eslint",
          message: m.message,
          rule: m.ruleId ?? (m.fatal ? "parse" : "other"),
          set: variant,
        });
      }
    }
    if (v.biome) {
      const configDir = l.writeBiomeConfig(
        join(cfg, `biome-${variant.length}`),
        {
          style: { noParameterAssign: { level: "error", options: v.biome } },
        }
      );
      for (const d of l.runBiome({ configDir, cwd: dir, files })) {
        rows.push({ linter: "biome", set: variant, ...d });
      }
    }
  }
  if (presets) {
    const ox = l.runOxlint({
      configFile: l.writeOxlintPresetConfig(join(cfg, "ox-preset")),
      cwd: dir,
      files,
    });
    if (ox.linted !== files.length) {
      throw new Error(`oxlint linted ${ox.linted} of ${files.length}`);
    }
    for (const d of ox.diagnostics) {
      rows.push({ linter: "oxlint", set: "presets", ...d });
    }
    const es = join(l.mkdirp(join(cfg, "es")), "pr.eslint.config.mjs");
    writeFileSync(
      es,
      `${["core", "react"].map((p) => `import ${p} from ${JSON.stringify(pathToFileURL(join(l.CLI, "config/eslint", p, "eslint.config.mjs")).href)};`).join("\n")}\nexport default [...core, ...react];\n`
    );
    const eslint = new ESLint({
      cwd: dir,
      errorOnUnmatchedPattern: true,
      overrideConfigFile: es,
      warnIgnored: true,
    });
    for (const r of await eslint.lintFiles(files)) {
      const rel = files.find((f) => r.filePath.endsWith(`/${f}`));
      const sf = l.parse(rel, texts.get(rel));
      for (const m of r.messages) {
        rows.push({
          at: m.line ? l.eslintOffset(sf, m) : null,
          file: rel,
          fix: Boolean(m.fix || m.suggestions?.length),
          line: m.line ?? null,
          linter: "eslint",
          message: m.message,
          rule: m.ruleId ?? (m.fatal ? "parse" : "other"),
          set: "presets",
        });
      }
    }
    const configDir = l.writeBiomePresetConfig(join(cfg, "biome-preset"));
    // VS Code's classes put decorators on constructor parameters. Biome calls them a syntax error
    // unless told otherwise, and lints the rest of the file either way.
    const file = join(configDir, "biome.json");
    writeFileSync(
      file,
      JSON.stringify({
        ...l.readJson(file),
        javascript: { parser: { unsafeParameterDecoratorsEnabled: true } },
      })
    );
    for (const d of l.runBiome({ configDir, cwd: dir, files })) {
      if (d.message !== "Decorators are not valid here.") {
        rows.push({ linter: "biome", set: "presets", ...d });
      }
    }
  }
  return rows;
};

module.exports = { NAME, lintAll };
if (require.main === module) {
  (async () => {
    const rows = await lintAll(
      "smoke",
      new Map([
        [
          "a.tsx",
          "export function one(p: number[], q: string) {\n  p.push(1);\n  q = q.trim();\n  let r = q;\n  r = r.trim();\n  return p.sort().concat(r.length);\n}\n",
        ],
      ])
    );
    for (const r of rows) {
      console.log(r.linter, r.set, r.rule, r.line, r.fix ?? "");
    }
  })();
}
