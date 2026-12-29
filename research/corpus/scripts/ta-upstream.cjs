// Fixes that write a file that no longer parses, or a check nobody asked for, each in a few lines.
// The linters' disagreements about what to report are in calibration/test-assertions/disagreements.txt.
//
// Usage: TA_TMP=<scratch dir> node research/corpus/scripts/ta-upstream.cjs
// Writes results/test-assertions/upstream.json
"use strict";

const { mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./ta-lib.cjs");

const FROM = { jest: "@jest/globals", vitest: "vitest" };
const test = (body) => (form) =>
  `import { expect, test, ${form === "jest" ? "jest" : "vi"} } from "${FROM[form]}";\n\ntest("a", () => {\n${body(form === "jest" ? "jest" : "vi")}\n});\n`;
const CASES = [
  {
    id: "trailing comma, true",
    rule: "prefer-to-be-truthy",
    code: test(() => "  expect(run()).toBe(\n    true,\n  );"),
    where:
      "ESLint's Vitest plugin leaves the comma behind: `toBeTruthy(\\n    ,\\n  )`",
  },
  {
    id: "trailing comma, false",
    rule: "prefer-to-be-falsy",
    code: test(() => "  expect(run()).toBe(\n    false,\n  );"),
    where: "the same",
  },
  {
    id: "a cast in parentheses",
    rule: "prefer-spy-on",
    code: test(
      (mock) => `  (window.document as any).start = ${mock}.fn(() => 1);`
    ),
    where:
      "ESLint's Vitest plugin drops the closing parenthesis: `vi.spyOn((window.document as any, 'start')`",
  },
  {
    id: "an escaped quote in a title",
    rule: "prefer-lowercase-title",
    code: (form) =>
      `import { test } from "${FROM[form]}";\n\ntest('Form\\'s default', () => {});\n`,
    where: "both ESLint plugins write the title without its backslash",
  },
  {
    id: "was it called",
    rule: "prefer-called-with",
    code: test(() => "  expect(f).toHaveBeenCalled();"),
    where:
      "the fix asserts that it was called with no arguments. A plain --fix in ESLint's Vitest plugin and `bun lint`; Oxlint keeps it behind --fix-dangerously",
  },
  {
    id: "was it called once",
    rule: "prefer-called-with",
    code: test(() => "  expect(f).toHaveBeenCalledOnce();"),
    where: "ESLint's Vitest plugin only: `toHaveBeenCalledExactlyOnceWith()`",
  },
  {
    id: "a comparison, no type information",
    rule: "prefer-comparison-matcher",
    code: test(() => "  expect(a > b).toBe(true);"),
    typecheck: true,
    where:
      "ESLint's Vitest plugin throws, which ends the run, when settings.vitest.typecheck is on, as Ultracite's preset has it",
  },
];

const parses = (text) =>
  l.parse("a.test.ts", text).parseDiagnostics.length === 0;
const main = async () => {
  const out = [];
  for (const form of ["vitest", "jest"]) {
    const e = await l.eslintFor(form);
    for (const c of CASES) {
      const code = c.code(form);
      const rules = { [`${form}/${c.rule}`]: "error" };
      const row = {
        id: c.id,
        form,
        rule: c.rule,
        code,
        where: c.where,
        fixed: {},
      };
      const say = (label, text) => {
        row.fixed[label] =
          text === code ? "unchanged" : { parses: parses(text), text };
      };
      try {
        say(
          "ESLint --fix",
          e.linter.verifyAndFix(code, l.eslintTestConfig(e, rules), {
            filename: "a.test.ts",
          }).output
        );
      } catch (error) {
        row.fixed["ESLint --fix"] = /Could not find/u.test(error.message)
          ? "no such rule"
          : { stopped: l.scrub(error.message.split("\n")[0]) };
      }
      const slug = c.id.replaceAll(/\W+/gu, "-");
      const dir = join(l.TMP, "upstream", form, slug);
      const configFile = l.writeOxlintRuleConfig(
        join(l.TMP, "upstream", "cfg", form, slug),
        rules,
        { plugins: [form] }
      );
      for (const mode of ["--fix", "--fix-dangerously"]) {
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, "a.test.ts"), code);
        l.oxlintFix({ configFile, cwd: dir, files: ["a.test.ts"], mode });
        say(`Oxlint ${mode}`, readFileSync(join(dir, "a.test.ts"), "utf8"));
      }
      out.push(row);
      console.log(
        form,
        "|",
        c.id,
        "|",
        Object.entries(row.fixed)
          .map(
            ([k, v]) =>
              `${k}: ${typeof v === "string" ? v : v.stopped ? "stopped" : v.parses ? "ok" : "DOESN'T PARSE"}`
          )
          .join(" · ")
      );
    }
  }
  l.writeJson(join(l.RESULTS_DIR, "upstream.json"), {
    generated: l.GENERATED,
    tools: l.toolVersions(),
    cases: out,
  });
};
main();
