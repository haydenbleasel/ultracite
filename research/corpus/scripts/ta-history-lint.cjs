// Which rules would have said something? Runs Oxlint, ESLint and Biome over the files the confirmed
// commits repaired, as they were just before, for ta-history-report.cjs.
//
//   as it was   the file at its own path, with Ultracite's core preset and its Vitest or Jest preset
//   vitest's    the same file with what it imports from another runner taken from Vitest instead (or,
//               where the runner's functions are globals, with a Vitest import added), and with the
//               Vitest preset opened to every file name
//
// The presets are the ones at 8881828c. Type-aware rules don't run: the files' dependencies aren't
// installed. ESLint's vitest/prefer-comparison-matcher is off because it throws in 1.6.28. The core
// presets, eslint/vitest and eslint/jest don't load SonarJS.
"use strict";

const { mkdirSync, rmSync, writeFileSync } = require("node:fs");
const { dirname, join } = require("node:path");

const l = require("./ta-lib.cjs");

const ROOT = join(l.TMP, "history", "lint");
const CONFIG = join(l.CLI, "config");
const RUNNERS =
  /import\s+(?:type\s+)?(?:\*\s+as\s+)?(?:\w+\s*,?\s*)?(?:\{[^}]*\})?\s*from\s*["'](?:vitest|@jest\/globals|node:test|bun:test|chai|uvu|@playwright\/test|mocha)["'];?/gu;
const VITEST =
  'import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, suite, test, vi } from "vitest";';

// Keeps every line where it was, so a report's line can be read against the original.
const asVitest = (text) => {
  let first = true;
  const out = text.replaceAll(RUNNERS, (m) => {
    const keep = first ? VITEST : "";
    first = false;
    return keep + "\n".repeat(m.split("\n").length - 1);
  });
  return first ? `${VITEST} ${out}` : out;
};
const EVERY = ["**/*"];
const oxlintConfig = async (dir, preset, open) => {
  const core = await l.importDefault(
    join(CONFIG, "oxlint", "core", "index.mjs")
  );
  const test = await l.importDefault(
    join(CONFIG, "oxlint", preset, "index.mjs")
  );
  const at = join(dir, "oxlint.json");
  writeFileSync(
    at,
    JSON.stringify({
      ...core,
      ignorePatterns: [],
      overrides: [
        ...(core.overrides ?? []),
        ...test.overrides.map((o) => (open ? { ...o, files: EVERY } : o)),
      ],
    })
  );
  return at;
};
let eslintConfigs = null;
const eslintConfig = async (preset, open) => {
  eslintConfigs ??= {
    core: await l.importDefault(
      join(CONFIG, "eslint", "core", "eslint.config.mjs")
    ),
  };
  const s = await l.testSettings();
  return [
    ...eslintConfigs.core.filter(
      (c) => !(c.ignores && Object.keys(c).length <= 2 && !c.rules)
    ),
    ...s[preset].eslintConfig.map((c) => (open ? { ...c, files: EVERY } : c)),
  ];
};
const runEslint = async (file, text, preset, open, off) => {
  const { Linter } = l.fromCli("eslint");
  const linter = new Linter({ configType: "flat" });
  const rules = {
    "vitest/prefer-comparison-matcher": "off",
    "jest/prefer-comparison-matcher": "off",
  };
  const config = await eslintConfig(preset, open);
  for (;;) {
    try {
      const own = Object.fromEntries(
        [...Object.keys(rules), ...off]
          .filter(
            (r) => r.startsWith(`${preset}/`) || !/^(?:vitest|jest)\//u.test(r)
          )
          .map((r) => [r, "off"])
      );
      return linter
        .verify(text, [...config, { files: ["**/*"], rules: own }], {
          filename: file,
        })
        .filter((m) => !l.MISSING_RULE.test(m.message))
        .map((m) => ({
          fatal: m.fatal,
          line: m.line,
          message: m.message,
          rule: m.ruleId,
        }));
    } catch (error) {
      const rule = /Rule: "([^"]+)"/u.exec(error.message)?.[1];
      if (!rule || off.has(rule)) {
        throw error;
      }
      off.add(rule);
    }
  }
};

// files: [{ id, file, preset, text }] → Map(id → { "as it was": {oxlint, eslint, biome}, "vitest's": … })
const lint = async (files) => {
  rmSync(ROOT, { force: true, recursive: true });
  const off = new Set();
  const out = new Map(files.map((f) => [f.id, {}]));
  for (const variant of ["as it was", "vitest's"]) {
    const open = variant === "vitest's";
    for (const preset of ["vitest", "jest"]) {
      const mine = files.filter((f) => (open ? "vitest" : f.preset) === preset);
      if (mine.length === 0) {
        continue;
      }
      const dir = join(ROOT, `${variant.replaceAll(/\W+/gu, "-")}-${preset}`);
      mkdirSync(dir, { recursive: true });
      const placed = mine.map((f) => {
        const rel = join(f.id, f.file);
        const text = open ? asVitest(f.text) : f.text;
        mkdirSync(dirname(join(dir, rel)), { recursive: true });
        writeFileSync(join(dir, rel), text);
        return { ...f, rel, text };
      });
      const ox = l.runOxlint({
        configFile: await oxlintConfig(dir, preset, open),
        cwd: dir,
        files: placed.map((f) => f.rel),
      });
      const biomeDir = join(ROOT, `biome-${preset}`);
      mkdirSync(biomeDir, { recursive: true });
      writeFileSync(
        join(biomeDir, "biome.jsonc"),
        JSON.stringify({
          root: true,
          extends: [
            join(CONFIG, "biome", "core", "biome.jsonc"),
            join(CONFIG, "biome", preset, "biome.jsonc"),
          ],
          files: { includes: ["**"] },
          formatter: { enabled: false },
          vcs: { enabled: false },
          assist: { enabled: false },
        })
      );
      for (const f of placed) {
        const biome = l.runBiome({
          configDir: biomeDir,
          cwd: dir,
          files: [f.rel],
        });
        out.get(f.id)[variant] = {
          biome: biome.map(({ line, message, rule }) => ({
            line,
            message,
            rule,
          })),
          eslint: await runEslint(f.rel, f.text, preset, open, off),
          oxlint: ox.diagnostics
            .filter((d) => d.file === f.rel)
            .map(({ line, message, rule }) => ({ line, message, rule })),
        };
      }
    }
  }
  return { off: [...off], out };
};

module.exports = { asVitest, lint };
