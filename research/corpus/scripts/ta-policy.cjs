// Item 8: what each project asks of its own tests: lint rules, runner settings, written guidance, and
// the disable comments that name a test rule.
//
// The table is a hand input, read at the pinned commits. Each entry names the file and line, and the
// script turns them into permalinks. The comments are counted from the test files.
//
// Usage: node research/corpus/scripts/ta-policy.cjs
// Writes results/test-assertions/policy.json
"use strict";

const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./ta-lib.cjs");

const POLICY = {
  "next.js": {
    lint: [
      ["eslint.config.mjs", 296, "plugin:jest/recommended over the test files"],
      ["eslint.config.mjs", 298, "expect-expect off"],
      ["eslint.config.mjs", 299, "no-disabled-tests off"],
      ["eslint.config.mjs", 300, "no-conditional-expect off"],
      [
        "eslint.config.mjs",
        305,
        "no-standalone-expect on, with seven of its own wrappers named",
      ],
    ],
    guidance: [
      [
        "AGENTS.md",
        408,
        "a skill for `@gate` directives, 'replacing `it.skip`/fake-green skips'",
      ],
      [
        "test/AGENTS.md",
        3,
        "reviewers flag any change that skips or omits deploy-mode tests or assertions",
      ],
    ],
  },
  "react-aria": {
    lint: [
      [".oxlintrc.json", 181, "jest/no-alias-methods, the only test rule"],
    ],
    guidance: [
      [
        "docs/contributing/testing.md",
        21,
        "add a test that reproduces the example in the issue",
      ],
    ],
  },
  vscode: {
    lint: [
      ["eslint.config.js", 940, "its own code-no-test-only, an error"],
      [
        "eslint.config.js",
        2851,
        "its own no-test-only for Copilot's tests, a warning",
      ],
    ],
    guidance: [
      [
        ".github/copilot-instructions.md",
        157,
        "'Minimize the amount of assertions in tests'; one deepStrictEqual over several",
      ],
    ],
  },
  zod: {
    guidance: [
      ["AGENTS.md", 36, "'Features without tests are incomplete'"],
      ["AGENTS.md", 37, "'Don't skip tests due to type issues'"],
      ["AGENTS.md", 39, "'avoid redundant assertions'"],
    ],
  },
  astro: {
    runner: [["packages/astro/playwright.config.js", 15, "forbidOnly in CI"]],
    guidance: [
      ["AGENTS.md", 49, "'Write a test that reproduces it, then make it pass'"],
    ],
  },
  radix: { runner: [["playwright.config.ts", 12, "forbidOnly in CI"]] },
  supabase: {
    runner: [
      ["e2e/studio/playwright.config.ts", 50, "forbidOnly in CI"],
      ["e2e/www/playwright.config.ts", 9, "forbidOnly in CI"],
    ],
    guidance: [
      ["apps/studio/AGENTS.md", 40, "tests with any change, by default"],
    ],
  },
  excalidraw: {},
  hono: {},
  shadcn: {},
  trpc: {},
  vite: {},
};
// Vitest's own `globals: true`, where a renamed `it` still resolves
const GLOBALS = {
  excalidraw: true,
  hono: true,
  "react-aria": "browser tests",
  supabase: "Studio",
};

const DISABLE =
  /(?:eslint|oxlint)-disable(?:-next-line|-line)?\s+([^*\n]+)|biome-ignore\s+(lint\/\S+)/gu;
const NAMED =
  /(?:jest|vitest|playwright|mocha)\/[\w-]+|no-test-only|no-only-tests|noFocusedTests|noSkippedTests|useExpect|noMisplacedAssertion|noConditionalExpect/gu;

const comments = {};
for (const repo of l.EXTERNAL) {
  const found = [];
  for (const file of l.testFiles(repo).files) {
    const text = readFileSync(join(l.rootOf(repo), file), "utf8");
    for (const m of text.matchAll(DISABLE)) {
      for (const rule of (m[1] ?? m[2]).match(NAMED) ?? []) {
        found.push(rule);
      }
    }
  }
  comments[repo] = l.countBy(found, (x) => x);
}
const link =
  (repo) =>
  ([file, line, what]) => ({ link: l.permalink(repo, file, line), what });
const out = {
  generated: l.GENERATED,
  note: "Read by hand at the pinned commits. None of the twelve sets Vitest's allowOnly or requireAssertions, or Jest's passWithNoTests, in the configs read.",
  repos: Object.fromEntries(
    l.EXTERNAL.map((r) => {
      const p = POLICY[r];
      return [
        r,
        {
          lint: (p.lint ?? []).map(link(r)),
          runner: (p.runner ?? []).map(link(r)),
          guidance: (p.guidance ?? []).map(link(r)),
          vitestGlobals: GLOBALS[r] ?? false,
          disableComments: comments[r],
        },
      ];
    })
  ),
  "with a rule that asks whether a test can fail": ["next.js"],
  "with a rule or setting against .only": [
    "next.js",
    "vscode",
    "astro",
    "radix",
    "supabase",
  ],
};
l.writeJson(join(l.RESULTS_DIR, "policy.json"), out);
console.log(JSON.stringify(comments));
