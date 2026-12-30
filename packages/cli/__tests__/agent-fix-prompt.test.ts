import { afterEach, describe, expect, mock, test } from "bun:test";
import path from "node:path";

import { agentAdapters, assertAgentAvailable } from "../src/agent-fix/agents";
import {
  fingerprintSources,
  partitionByRemaining,
  recordSourceLines,
  releaseSourceLines,
} from "../src/agent-fix/diff";
import {
  buildPrompt,
  buildRetryPrompt,
  parseLeftForReview,
} from "../src/agent-fix/prompt";
import type { Diagnostic } from "../src/agent-fix/types";
import { mockFileSystem, restoreFileSystemMock } from "./mock-fs";

const diagnostic = (overrides: Partial<Diagnostic> = {}): Diagnostic => ({
  column: 5,
  file: "src/foo.ts",
  line: 12,
  message: "'result' is assigned a value but never used.",
  raw: {},
  rule: "eslint(no-unused-vars)",
  severity: "error",
  ...overrides,
});

describe("agent-fix prompt", () => {
  test("includes the resolved file path, numbered issues, JSON path, and rules", () => {
    const prompt = buildPrompt(
      "src/foo.ts",
      [
        diagnostic(),
        diagnostic({
          column: 1,
          line: 40,
          message: "Promise executor functions should not be `async`.",
          rule: "eslint(no-async-promise-executor)",
        }),
      ],
      "/tmp/ultracite-x/foo.ts.json"
    );

    expect(prompt).toContain(`File: ${path.resolve("src/foo.ts")}`);
    expect(prompt).toContain(
      "1. line 12, col 5 — eslint(no-unused-vars): 'result' is assigned a value but never used."
    );
    expect(prompt).toContain(
      "2. line 40, col 1 — eslint(no-async-promise-executor): Promise executor functions should not be `async`."
    );
    expect(prompt).toContain("/tmp/ultracite-x/foo.ts.json");
    expect(prompt).toContain("Edit only the file above.");
    expect(prompt).toContain("Do not add suppression comments");
    expect(prompt).toContain("Fix the underlying problem");
    expect(prompt).toContain("`Left for review: 2, 3`");
  });

  test("tells the agent when leaving an issue is the right result", () => {
    const prompt = buildPrompt(
      "src/foo.ts",
      [diagnostic()],
      "/tmp/ultracite-x/foo.ts.json"
    );

    // A rule that reports a bug is asking for the behavior to change.
    expect(prompt).toContain("fixing that behavior is the point");
    expect(prompt).not.toContain("while preserving runtime behavior");
    // Hiding code from a rule clears many rules, so it's named, not denied.
    expect(prompt).toContain(
      "Writing the code in the form the rule asks for is the fix"
    );
    expect(prompt).toContain("Disguising the code so the rule stops matching");
    expect(prompt).not.toContain("an equivalent construct");
    expect(prompt).toContain("is not a fix, even if the linter goes quiet");
    expect(prompt).toContain(
      "Don't turn a conditional or lazy load (a `require` or `import()` inside a branch or a function) into a static import"
    );
    expect(prompt).not.toContain("will not clear it");
    // Agents clear an empty catch with a comment, whatever failures it hides.
    expect(prompt).toContain(
      "An empty `catch` is only fixed by a comment when carrying on is right whichever step in the block fails"
    );
    // An agent that doesn't read the code can turn a suite red and report success.
    expect(prompt).toContain(
      "Before you change what a test asserts, read the code it tests. If the test would then fail, leave the issue for review"
    );
    // Agents clear no-param-reassign with a `let` copy that keeps the problem.
    expect(prompt).toContain(
      "copying it into a `let` that changes later only moves the problem. Give each new value its own `const`"
    );
    expect(prompt).toContain("the minimal change can be no change");
    expect(prompt).toContain("needs changes outside this file");
    expect(prompt).toContain("Don't run the linter or other commands");
  });

  test("retry prompt calls out the failed previous attempt", () => {
    const prompt = buildRetryPrompt(
      "src/foo.ts",
      { introduced: [], still: [diagnostic()] },
      "/tmp/ultracite-x/foo.ts.json",
      2
    );

    expect(prompt).toContain("This is attempt 2");
    expect(prompt).toContain("did not resolve them");
    expect(prompt).toContain("structurally different approach");
    expect(prompt).toContain(
      "1. line 12, col 5 — eslint(no-unused-vars): 'result' is assigned a value but never used."
    );
    expect(prompt).toContain("Do not add suppression comments");
  });

  test("retry prompt builds on an edit that cleared its issues and tripped new ones", () => {
    const prompt = buildRetryPrompt(
      "src/foo.ts",
      {
        introduced: [
          diagnostic({
            message: "Use <button> instead of the button role.",
            rule: "jsx-a11y/prefer-tag-over-role",
          }),
        ],
        still: [],
      },
      "/tmp/ultracite-x/foo.ts.json",
      2
    );

    expect(prompt).toContain("resolved the issues it was given");
    expect(prompt).toContain("build on it rather than undoing it");
    expect(prompt).not.toContain("did not resolve");
    expect(prompt).not.toContain("structurally different approach");
    expect(prompt).toContain(
      "1. line 12, col 5 — jsx-a11y/prefer-tag-over-role: Use <button> instead of the button role."
    );
  });

  test("retry prompt splits issues still reported from new ones and numbers them in order", () => {
    const prompt = buildRetryPrompt(
      "src/foo.ts",
      {
        introduced: [diagnostic({ message: "new", rule: "no-alert" })],
        still: [diagnostic()],
      },
      "/tmp/ultracite-x/foo.ts.json",
      3
    );

    expect(prompt).toContain("This is attempt 3");
    expect(prompt).toContain(
      "Still reported after the previous edit:\n1. line 12, col 5 — eslint(no-unused-vars)"
    );
    expect(prompt).toContain(
      "New since the previous edit:\n2. line 12, col 5 — no-alert: new"
    );
    expect(prompt).toContain(
      "For the issues still reported, the previous approach was insufficient."
    );
    expect(prompt).toContain("For the new issues, build on the previous edit");
  });
});

describe("issues left for review", () => {
  const issues = [
    diagnostic(),
    diagnostic({ message: "second", rule: "jsx-a11y/heading-has-content" }),
    diagnostic({ message: "third", rule: "no-alert" }),
  ];

  test("finds the issues the agent's final message lists by number", () => {
    const result = parseLeftForReview(
      "I fixed the first issue.\n\nThe heading would end up inside the button.\n\nLeft for review: 2, 3",
      issues
    );

    expect(result?.issues).toEqual([issues[1], issues[2]]);
    expect(result?.explanation).toBe(
      "I fixed the first issue.\n\nThe heading would end up inside the button."
    );
  });

  test("ignores markdown around the label", () => {
    const result = parseLeftForReview("**Left for review:** 2", issues);

    expect(result?.issues).toEqual([issues[1]]);
    expect(result?.explanation).toBe("");
  });

  test.each([
    ["1-3", [0, 1, 2]],
    ["#1 and #3", [0, 2]],
    ["1, 2, and 3", [0, 1, 2]],
    ["2 (the TODO on line 3)", [1]],
    ["2 (a TODO), 3 (its twin)", [1, 2]],
    ["1. The TODO on line 3 is still true", [0]],
  ])("reads the issue numbers in %j", (numbers, indexes) => {
    const three = [issues[0], issues[1], issues[2]];

    expect(
      parseLeftForReview(`Left for review: ${numbers}`, three)?.issues
    ).toEqual(indexes.map((index) => three[index]));
  });

  test("reads the last line when an earlier one heads the explanation", () => {
    const result = parseLeftForReview(
      "Left for review:\n- the TODO is still true\n\nLeft for review: 2",
      issues
    );

    expect(result?.issues).toEqual([issues[1]]);
    expect(result?.explanation).toBe(
      "Left for review:\n- the TODO is still true"
    );
  });

  test("returns null without the line or without a valid issue number", () => {
    expect(parseLeftForReview("Fixed both issues.", issues)).toBeNull();
    expect(parseLeftForReview("Left for review: none", issues)).toBeNull();
    expect(parseLeftForReview("Left for review: 7", issues)).toBeNull();
    expect(parseLeftForReview("", issues)).toBeNull();
  });
});

describe("agent adapters", () => {
  afterEach(() => {
    mock.restore();
  });

  test("claude adapter builds a non-interactive, edit-scoped invocation", () => {
    // No prompt argument: `claude -p` reads the prompt from stdin.
    expect(agentAdapters.claude.args).toEqual([
      "-p",
      "--permission-mode",
      "acceptEdits",
      "--allowedTools",
      "Read,Edit,Write,Grep,Glob",
    ]);
  });

  test("codex adapter builds a workspace-write sandboxed exec invocation", () => {
    // `-` reads the prompt from stdin; the git check would fail every file
    // of a project that isn't a repository.
    expect(agentAdapters.codex.args).toEqual([
      "exec",
      "--sandbox",
      "workspace-write",
      "--skip-git-repo-check",
      "-",
    ]);
  });

  test("assertAgentAvailable passes when the CLI reports a version", () => {
    const mockSpawn = mock((_cmd: string, _args: string[]) => ({
      status: 0,
      stdout: "2.0.1",
    }));

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    expect(() => assertAgentAvailable(agentAdapters.claude)).not.toThrow();
    const [call] = mockSpawn.mock.calls;
    expect(call[0]).toBe("claude");
    expect(call[1]).toEqual(["--version"]);
  });

  test("assertAgentAvailable accepts a clean exit with empty stdout", () => {
    const mockSpawn = mock((_cmd: string, _args: string[]) => ({
      status: 0,
      stdout: "",
    }));

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    expect(() => assertAgentAvailable(agentAdapters.claude)).not.toThrow();
  });

  test("assertAgentAvailable throws an install hint when the CLI is missing", () => {
    const mockSpawn = mock(() => ({
      error: new Error("ENOENT"),
      status: null,
    }));

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    expect(() => assertAgentAvailable(agentAdapters.codex)).toThrow(
      "npm install -g @openai/codex"
    );
  });
});

describe("diagnostic diffing", () => {
  test("partitions cleared and still-present diagnostics by rule and message", () => {
    const kept = diagnostic();
    const fixed = diagnostic({ message: "other", rule: "eslint(no-eval)" });
    const remaining = [diagnostic({ line: 99 })];

    const result = partitionByRemaining([kept, fixed], remaining);

    expect(result.cleared).toEqual([fixed]);
    expect(result.still).toEqual([kept]);
    expect(result.stillReported).toEqual(remaining);
    expect(result.introduced).toEqual([]);
  });

  test("counts duplicate diagnostics individually", () => {
    const first = diagnostic();
    const second = diagnostic({ line: 20 });

    const result = partitionByRemaining([first, second], [diagnostic()]);

    expect(result.still).toEqual([first]);
    expect(result.cleared).toEqual([second]);
    expect(result.introduced).toEqual([]);
  });

  test("reports diagnostics introduced by the fix", () => {
    const brandNew = diagnostic({
      message: "brand new",
      rule: "eslint(no-eval)",
    });

    const result = partitionByRemaining([diagnostic()], [brandNew]);

    expect(result.cleared).toHaveLength(1);
    expect(result.still).toHaveLength(0);
    expect(result.introduced).toEqual([brandNew]);
  });

  test("matches a limit's report when only its count changed", () => {
    const tooLong = diagnostic({
      message:
        "The function `run` has too many lines (88). Maximum allowed is 50.",
      rule: "max-lines-per-function",
    });

    const shorter = diagnostic({
      message:
        "The function `run` has too many lines (55). Maximum allowed is 50.",
      rule: "max-lines-per-function",
    });

    const result = partitionByRemaining([tooLong], [shorter]);

    expect(result.still).toEqual([tooLong]);
    expect(result.stillReported).toEqual([shorter]);
    expect(result.cleared).toEqual([]);
    expect(result.introduced).toEqual([]);
  });

  test.each([
    [
      "@typescript-eslint/max-params",
      "Function 'run' has too many parameters (#). Maximum allowed is 4.",
    ],
    [
      "sonarjs/cognitive-complexity",
      "Refactor this function to reduce its Cognitive Complexity from # to the 15 allowed.",
    ],
    [
      "lint/complexity/noExcessiveCognitiveComplexity",
      "Excessive complexity of # detected (max: 15).",
    ],
  ])("matches a %s report when only its count changed", (rule, message) => {
    const before = diagnostic({ message: message.replace("#", "22"), rule });
    const after = diagnostic({ message: message.replace("#", "18"), rule });

    const result = partitionByRemaining([before], [after]);

    expect(result.still).toEqual([before]);
    expect(result.introduced).toEqual([]);
  });

  test("keeps the numbers in the message of a rule that isn't a limit", () => {
    const fixed = diagnostic({
      message: "No magic number: 42.",
      rule: "no-magic-numbers",
    });

    const added = diagnostic({
      line: 30,
      message: "No magic number: 100.",
      rule: "no-magic-numbers",
    });

    const result = partitionByRemaining([fixed], [added]);

    expect(result.cleared).toEqual([fixed]);
    expect(result.still).toEqual([]);
    expect(result.introduced).toEqual([added]);
  });

  test("tells apart two reports on lines that read the same", () => {
    const [fixed, kept] = [diagnostic({ line: 2 }), diagnostic({ line: 4 })];

    mockFileSystem({ "src/foo.ts": "a: {\nx: any\n}, b: {\nx: any\n}\n" });
    recordSourceLines([fixed, kept]);

    const remaining = [diagnostic({ line: 4 })];

    mockFileSystem({ "src/foo.ts": "a: {\nx: string\n}, b: {\nx: any\n}\n" });
    recordSourceLines(remaining);
    restoreFileSystemMock();

    const result = partitionByRemaining([fixed, kept], remaining);

    expect(result.cleared).toEqual([fixed]);
    expect(result.still).toEqual([kept]);
  });

  test("matches a report whose number changed when it's on the same line of code", () => {
    const cycle = { rule: "import/no-cycle" };

    const original = diagnostic({
      ...cycle,
      line: 1,
      message: "Dependency cycle via ./b:3",
    });

    mockFileSystem({
      "src/foo.ts": "import { b } from './b';\nexport const a = b;\n",
    });
    recordSourceLines([original]);

    const moved = diagnostic({
      ...cycle,
      line: 2,
      message: "Dependency cycle via ./b:4",
    });

    mockFileSystem({
      "src/foo.ts":
        "import { c } from './c';\nimport { b } from './b';\nexport const a = b + c;\n",
    });
    recordSourceLines([moved]);
    restoreFileSystemMock();

    const result = partitionByRemaining([original], [moved]);

    expect(result.still).toEqual([original]);
    expect(result.stillReported).toEqual([moved]);
    expect(result.introduced).toEqual([]);
  });

  test("keeps a report whose number changed apart when it's elsewhere", () => {
    const magic = { rule: "no-magic-numbers" };

    const fixed = diagnostic({
      ...magic,
      line: 1,
      message: "No magic number: 42.",
    });

    mockFileSystem({
      "src/foo.ts": "const area = r * 42;\nconst b = 1;\nexport { area, b };\n",
    });
    recordSourceLines([fixed]);

    const added = diagnostic({
      ...magic,
      line: 3,
      message: "No magic number: 100.",
    });

    mockFileSystem({
      "src/foo.ts":
        "const area = r * RATIO;\nconst b = 1;\nconst c = b * 100;\nexport { area, b, c };\n",
    });
    recordSourceLines([added]);
    restoreFileSystemMock();

    const result = partitionByRemaining([fixed], [added]);

    expect(result.cleared).toEqual([fixed]);
    expect(result.introduced).toEqual([added]);
  });

  test("keeps a report whose number changed apart when the edit added it beside the original", () => {
    const magic = { rule: "no-magic-numbers" };

    const fixed = diagnostic({
      ...magic,
      line: 2,
      message: "No magic number: 42.",
    });

    mockFileSystem({
      "src/foo.ts":
        "export const area = (r: number) => {\n  return r * 42;\n};\n",
    });
    recordSourceLines([fixed]);

    // The edit names the 42 and adds a 100 in the same function.
    const added = diagnostic({
      ...magic,
      line: 3,
      message: "No magic number: 100.",
    });

    mockFileSystem({
      "src/foo.ts":
        "export const area = (r: number) => {\n  const RATIO = 42;\n  setTimeout(() => {}, 100);\n  return r * RATIO;\n};\n",
    });
    recordSourceLines([added]);
    restoreFileSystemMock();

    const result = partitionByRemaining([fixed], [added]);

    expect(result.cleared).toEqual([fixed]);
    expect(result.introduced).toEqual([added]);
  });

  test.each([
    [
      "no-shadow",
      "'x' is already declared in the upper scope on line # column 7.",
    ],
    [
      "sonarjs/no-identical-functions",
      "Update this function so that its implementation is not identical to the one on line #.",
    ],
    [
      "sonarjs/no-duplicate-string",
      "Define a constant instead of duplicating this literal # times.",
    ],
  ])(
    "matches a %s report when only the line it points at or its count changed",
    (rule, message) => {
      const before = diagnostic({ message: message.replace("#", "3"), rule });
      const after = diagnostic({ message: message.replace("#", "4"), rule });

      const result = partitionByRemaining([before], [after]);

      expect(result.still).toEqual([before]);
      expect(result.introduced).toEqual([]);
    }
  );

  test("keeps numbers inside names when matching messages", () => {
    const original = diagnostic({ message: "'value1' is never used." });
    const other = diagnostic({ message: "'value2' is never used." });

    const result = partitionByRemaining([original], [other]);

    expect(result.cleared).toEqual([original]);
    expect(result.introduced).toEqual([other]);
  });

  test("pairs identical messages by the line they were reported on", () => {
    const any = { message: "Unexpected any.", rule: "no-explicit-any" };
    const original = diagnostic({ ...any, line: 2 });

    mockFileSystem({
      "src/foo.ts": "const a = 1;\nconst cache = new Map<any, any>();\n",
    });

    recordSourceLines([original]);

    // The edit adds an `any` above the original, which moves down a line.
    const added = diagnostic({ ...any, line: 1 });
    const moved = diagnostic({ ...any, line: 3 });

    mockFileSystem({
      "src/foo.ts":
        "const helper = (value: any) => value;\nconst a = 1;\n  const cache = new Map<any, any>();\n",
    });

    recordSourceLines([added, moved]);
    restoreFileSystemMock();

    const result = partitionByRemaining([original], [added, moved]);

    expect(result.still).toEqual([original]);
    expect(result.stillReported).toEqual([moved]);
    expect(result.introduced).toEqual([added]);
  });

  test("pairs a report on a rewritten line with the original that was there", () => {
    const any = { message: "Unexpected any.", rule: "no-explicit-any" };
    const first = diagnostic({ ...any, line: 1 });
    const second = diagnostic({ ...any, line: 2 });

    mockFileSystem({ "src/foo.ts": "let a: any;\nlet b: any;\n" });
    recordSourceLines([first, second]);

    const rewritten = diagnostic({ ...any, line: 1 });
    const kept = diagnostic({ ...any, line: 2 });

    mockFileSystem({ "src/foo.ts": "let renamed: any;\nlet b: any;\n" });
    recordSourceLines([rewritten, kept]);
    restoreFileSystemMock();

    const result = partitionByRemaining([first, second], [rewritten, kept]);

    expect(result.still).toEqual([first, second]);
    expect(result.introduced).toEqual([]);
    expect(result.cleared).toEqual([]);
  });

  test("keeps a report the edit added elsewhere new when it fixed the original", () => {
    const any = { message: "Unexpected any.", rule: "no-explicit-any" };
    const original = diagnostic({ ...any, line: 1 });

    mockFileSystem({
      "src/foo.ts": "let a: any;\nlet b = 1;\nexport { a, b };\n",
    });
    recordSourceLines([original]);

    // The edit types `a`, and adds an `any` further down.
    const added = diagnostic({ ...any, line: 3 });

    mockFileSystem({
      "src/foo.ts":
        "let a: string;\nlet b = 1;\nconst f = (v: any) => v;\nexport { a, b, f };\n",
    });
    recordSourceLines([added]);
    restoreFileSystemMock();

    const result = partitionByRemaining([original], [added]);

    expect(result.cleared).toEqual([original]);
    expect(result.still).toEqual([]);
    expect(result.introduced).toEqual([added]);
  });

  test("pairs a rewritten line's report wherever the edit moved it", () => {
    const any = { message: "Unexpected any.", rule: "no-explicit-any" };
    const original = diagnostic({ ...any, line: 3 });

    mockFileSystem({
      "src/foo.ts":
        "import { a } from './a';\n\nconst parse = (raw: any) => a(raw);\n\nexport { parse };\n",
    });
    recordSourceLines([original]);

    // Two lines added above, and the flagged line rewritten in place.
    const rewritten = diagnostic({ ...any, line: 5 });

    mockFileSystem({
      "src/foo.ts":
        "import { a } from './a';\nimport { b } from './b';\n\nconst LIMIT = 3;\nconst parse = (input: any) => b(a(input), LIMIT);\n\nexport { parse };\n",
    });
    recordSourceLines([rewritten]);
    restoreFileSystemMock();

    const result = partitionByRemaining([original], [rewritten]);

    expect(result.still).toEqual([original]);
    expect(result.stillReported).toEqual([rewritten]);
    expect(result.introduced).toEqual([]);
  });

  test("pairs a report whose code the edit moved elsewhere", () => {
    const any = { message: "Unexpected any.", rule: "no-explicit-any" };
    const original = diagnostic({ ...any, line: 3 });

    mockFileSystem({
      "src/foo.ts":
        "import { a } from './a';\n\nconst parse = (raw: any) => a(raw);\n\nexport const run = () => 1;\n\nexport { parse };\n",
    });
    recordSourceLines([original]);

    // `parse` moved below `run`, and its flagged line was rewritten.
    const moved = diagnostic({ ...any, line: 5 });

    mockFileSystem({
      "src/foo.ts":
        "import { a } from './a';\n\nexport const run = () => 1;\n\nconst parse = (input: any) => a(input);\n\nexport { parse };\n",
    });
    recordSourceLines([moved]);
    restoreFileSystemMock();

    const result = partitionByRemaining([original], [moved]);

    expect(result.still).toEqual([original]);
    expect(result.stillReported).toEqual([moved]);
    expect(result.introduced).toEqual([]);
  });

  test("matches a limit rule reported where a count runs out, not on its code", () => {
    const limit = { rule: "max-lines" };

    const original = diagnostic({
      ...limit,
      line: 4,
      message: "File has too many lines (6). Maximum allowed is 3.",
    });

    mockFileSystem({
      "src/foo.ts": "b1();\nb2();\nb3();\nb4();\nb5();\nb6();",
    });
    recordSourceLines([original]);

    // One line removed: the report stays on line 4, which now reads `b5();`.
    const shorter = diagnostic({
      ...limit,
      line: 4,
      message: "File has too many lines (5). Maximum allowed is 3.",
    });

    mockFileSystem({ "src/foo.ts": "b2();\nb3();\nb4();\nb5();\nb6();" });
    recordSourceLines([shorter]);
    restoreFileSystemMock();

    const result = partitionByRemaining([original], [shorter]);

    expect(result.still).toEqual([original]);
    expect(result.introduced).toEqual([]);
  });

  test("matches in file order once a file's snapshots are released", () => {
    const any = { message: "Unexpected any.", rule: "no-explicit-any" };
    const original = diagnostic({ ...any, line: 1 });

    mockFileSystem({ "src/foo.ts": "let a: any;\nlet b = 1;\n" });
    recordSourceLines([original]);

    const added = diagnostic({ ...any, line: 3 });

    mockFileSystem({
      "src/foo.ts": "let a: string;\nlet b = 1;\nconst f = (v: any) => v;\n",
    });
    recordSourceLines([added]);
    restoreFileSystemMock();
    releaseSourceLines("src/foo.ts");

    const result = partitionByRemaining([original], [added]);

    expect(result.still).toEqual([original]);
    expect(result.introduced).toEqual([]);
  });

  test("reads a fingerprinted file later as it was when it's unchanged", () => {
    const any = { message: "Unexpected any.", rule: "no-explicit-any" };
    const original = diagnostic({ ...any, line: 1 });
    const before = "let a: any;\nlet b = 1;\nexport { a, b };\n";

    mockFileSystem({ "src/foo.ts": before });
    fingerprintSources([original]);
    recordSourceLines([original]);

    // The edit types `a`, and adds an `any` further down.
    const added = diagnostic({ ...any, line: 3 });

    mockFileSystem({
      "src/foo.ts":
        "let a: string;\nlet b = 1;\nconst f = (v: any) => v;\nexport { a, b, f };\n",
    });
    recordSourceLines([added]);
    restoreFileSystemMock();

    const result = partitionByRemaining([original], [added]);

    expect(result.cleared).toEqual([original]);
    expect(result.introduced).toEqual([added]);
  });

  test("matches in file order when a report's line can't be found again", () => {
    const any = { message: "Unexpected any.", rule: "no-explicit-any" };
    const original = diagnostic({ ...any, line: 2 });

    mockFileSystem({
      "src/foo.ts": "import x from 'x';\nlet a: any;\nconst c = x;\n",
    });
    fingerprintSources([original]);

    // An earlier file's agent drops the import and rewrites the line before
    // this file's turn, so it reads differently and sits elsewhere.
    mockFileSystem({ "src/foo.ts": "let a: any = x;\nconst c = x;\n" });
    const [current] = recordSourceLines([original]);

    const refreshed = diagnostic({ ...any, line: 1 });
    recordSourceLines([refreshed]);
    restoreFileSystemMock();

    const result = partitionByRemaining([original], [refreshed]);

    expect(current).toBe(original);
    expect(result.still).toEqual([original]);
    expect(result.stillReported).toEqual([refreshed]);
    expect(result.cleared).toEqual([]);
  });

  test("finds a report's line again when an earlier edit moved it", () => {
    const any = { message: "Unexpected any.", rule: "no-explicit-any" };
    const original = diagnostic({ ...any, line: 3 });

    mockFileSystem({
      "src/foo.ts":
        "import x from 'x';\nconst a = 1;\nlet b: any;\nconst c = x;\n",
    });
    fingerprintSources([original]);

    // An earlier file's agent adds a function with its own `any` at the top.
    mockFileSystem({
      "src/foo.ts":
        "const f = (v: any) => v;\nimport x from 'x';\nconst a = 1;\nlet b: any;\nconst c = x;\n",
    });
    const [current] = recordSourceLines([original]);

    const added = diagnostic({ ...any, line: 1 });
    const moved = diagnostic({ ...any, line: 4 });
    recordSourceLines([added, moved]);
    restoreFileSystemMock();

    const result = partitionByRemaining(current ? [current] : [], [
      added,
      moved,
    ]);

    // Handed over on the line it's on now, should the refresh lint fail.
    expect(current).toEqual({ ...original, line: 4 });
    expect(result.still).toEqual([current]);
    expect(result.stillReported).toEqual([moved]);
    expect(result.introduced).toEqual([added]);
  });

  test("finds a report's line again when an earlier edit changed the line beside it", () => {
    const any = { message: "Unexpected any.", rule: "no-explicit-any" };
    const first = diagnostic({ ...any, line: 2 });
    const second = diagnostic({ ...any, line: 3 });

    mockFileSystem({
      "src/foo.ts":
        "import x from 'x';\nlet a: any;\nlet b: any;\nexport { a, b, x };\n",
    });
    fingerprintSources([first, second]);

    // An earlier file's agent types `a` before this file's turn.
    mockFileSystem({
      "src/foo.ts":
        "import x from 'x';\nlet a: string;\nlet b: any;\nexport { a, b, x };\n",
    });
    const current = recordSourceLines([first, second]);

    const refreshed = diagnostic({ ...any, line: 3 });
    recordSourceLines([refreshed]);
    restoreFileSystemMock();

    const result = partitionByRemaining(current, [refreshed]);

    expect(result.cleared).toEqual([first]);
    expect(result.still).toEqual([second]);
    expect(result.stillReported).toEqual([refreshed]);
  });

  test("doesn't take a line that reads the same elsewhere for the original's place", () => {
    const rule = { rule: "example/branches" };
    const original = diagnostic({ ...rule, line: 3, message: "Has 3 paths." });
    const source = "function a() {\n  run();\n}\nfunction b() {\n  go();\n}\n";

    mockFileSystem({ "src/foo.ts": source });
    recordSourceLines([original]);

    // Another `}`, with another number.
    const elsewhere = diagnostic({ ...rule, line: 6, message: "Has 4 paths." });
    recordSourceLines([elsewhere]);
    restoreFileSystemMock();

    const result = partitionByRemaining([original], [elsewhere]);

    expect(result.cleared).toEqual([original]);
    expect(result.introduced).toEqual([elsewhere]);
  });
});
