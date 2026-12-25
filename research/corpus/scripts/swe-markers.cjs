// Item 6: what each repo says about swallowed errors.
//   - its own lint config for the focus rules (POLICY below, read by hand from the config files at
//     the pinned commits; `config` gives the file and line)
//   - its contributor and agent instructions (POLICY.guidance, short exact quotes)
//   - every disable comment in the measured files that names one of the rules (counted here)
//
// Usage: node research/corpus/scripts/swe-markers.cjs
// Writes results/swallowed-errors/markers.json
"use strict";

const { existsSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./swe-lib.cjs");

const RULES = [
  "no-empty",
  "@typescript-eslint/no-empty-function",
  "no-empty-function",
  "no-useless-catch",
  "preserve-caught-error",
  "prefer-optional-catch-binding",
  "no-floating-promises",
  "no-unsafe-finally",
  "noEmptyBlockStatements",
  "useErrorCause",
  "noUselessCatch",
  "noUselessCatchBinding",
  "noFloatingPromises",
];
const DIRECTIVE =
  /(eslint-disable(?:-next-line|-line)?|oxlint-disable(?:-next-line|-line)?|biome-ignore(?:-all|-start)?)\s+([^\n]*)/gu;

// Read at the pinned commits. `empty`: what an empty catch gets; `cause`: a lost cause.
const POLICY = {
  zod: {
    config: "biome.jsonc:22",
    empty: "off",
    cause: "off",
    note: "Biome 1.9 recommended; its empty-block rule isn't in that set",
  },
  hono: {
    config: "vite.config.ts:210",
    empty: "allowed",
    cause: "off",
    note: "no-empty with allowEmptyCatch, no-useless-catch, no-empty-function except for arrow functions; Oxlint through Vite+",
  },
  trpc: {
    config: "eslint.config.js:18",
    empty: "off",
    cause: "off",
    note: "typescript-eslint's presets without ESLint's own; no-floating-promises on for the packages",
  },
  vite: {
    config: "eslint.config.js:75",
    empty: "allowed",
    cause: "off",
    note: "no-empty with allowEmptyCatch; ESLint 9 recommended, which has no-useless-catch but not preserve-caught-error",
  },
  astro: {
    config: "biome.jsonc:51",
    empty: "off",
    cause: "off",
    note: "typescript-eslint's presets without ESLint's own; no-empty-function and no-floating-promises off by name",
  },
  excalidraw: {
    config: ".eslintrc.json:2",
    empty: "unknown",
    cause: "unknown",
    note: "the lint config comes from packages that aren't in the clone",
  },
  "next.js": {
    config: "eslint.config.mjs:380",
    empty: "off",
    cause: "off",
    note: "no-empty isn't listed; unused rule set to ignore caught errors; no-empty-function off by name",
  },
  vscode: {
    config: "eslint.config.js",
    empty: "off",
    cause: "off",
    note: "neither is listed",
  },
  radix: {
    config: ".oxlintrc.json:39",
    empty: "allowed",
    cause: "off",
    note: "no-empty with allowEmptyCatch",
  },
  "react-aria": {
    config: ".oxlintrc.json:93",
    empty: "error",
    cause: "off",
    note: "no-empty and no-useless-catch as errors",
  },
  supabase: {
    config: "packages/eslint-config-supabase/next.js",
    empty: "off",
    cause: "off",
    note: "neither is listed",
  },
  shadcn: {
    config: ".eslintrc.json:4",
    empty: "off",
    cause: "off",
    note: "Next.js's config, which has neither",
  },
};
const GUIDANCE = [
  {
    repo: "astro",
    file: ".agents/skills/astro-code-review/SKILL.md",
    quote:
      "empty or broad catches that silently convert unexpected failures into success",
  },
  {
    repo: "astro",
    file: ".agents/skills/astro-code-review/SKILL.md",
    quote:
      "lost error causes or messages that omit the failed operation or relevant path",
  },
  {
    repo: "astro",
    file: ".agents/skills/astro-code-review/SKILL.md",
    quote:
      "propagation is correct when the caller owns error presentation or recovery",
  },
  {
    repo: "excalidraw",
    file: ".github/copilot-instructions.md",
    quote: "Use try/catch blocks for async operations",
  },
];

const main = () => {
  const comments = [];
  for (const name of l.selectedRepos()) {
    const root = l.rootOf(name);
    for (const f of l.filesOf(name)) {
      const text = readFileSync(join(root, f.rel), "utf8");
      for (const m of text.matchAll(DIRECTIVE)) {
        const [names, ...why] = m[2].split(/\s--\s|:\s/u);
        for (const rule of RULES) {
          const re = new RegExp(
            `(?:^|[\\s,/])${rule.replace("/", "\\/")}(?=$|[\\s,*:])`,
            "u"
          );
          if (
            re.test(names) &&
            !(
              rule === "no-empty-function" &&
              names.includes("@typescript-eslint/no-empty-function")
            )
          ) {
            comments.push({
              directive: m[1],
              file: f.rel,
              group: f.group,
              line: text.slice(0, m.index).split("\n").length,
              reason:
                why
                  .join(" ")
                  .replace(/\*\/\s*$/u, "")
                  .trim()
                  .slice(0, 160) || null,
              repo: name,
              rule,
            });
          }
        }
      }
    }
  }
  for (const g of GUIDANCE) {
    const file = join(l.rootOf(g.repo), g.file);
    if (!existsSync(file) || !readFileSync(file, "utf8").includes(g.quote)) {
      throw new Error(`${g.repo} ${g.file} doesn't say "${g.quote}"`);
    }
  }
  const external = comments.filter((c) => !l.DOGFOOD.includes(c.repo));
  l.writeJson(join(l.RESULTS_DIR, "markers.json"), {
    generated: "2026-12-24",
    summary: {
      empty: l.countBy(Object.values(POLICY), (v) => v.empty),
      cause: l.countBy(Object.values(POLICY), (v) => v.cause),
    },
    policy: Object.fromEntries(
      Object.entries(POLICY).map(([k, v]) => [k, { sha: l.shaOf(k), ...v }])
    ),
    guidance: GUIDANCE,
    comments: {
      byRule: l.countBy(external, (c) => c.rule),
      byRepo: l.countBy(external, (c) => c.repo),
      withReason: external.filter((c) => c.reason).length,
      total: external.length,
      rows: comments,
    },
  });
  console.log(
    external.length,
    l.countBy(external, (c) => `${c.repo} ${c.rule}`)
  );
};
main();
