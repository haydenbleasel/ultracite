import { describe, expect, test } from "bun:test";

import { mergeAgentSettings } from "../src/agent-settings";

const aider = {
  lintKey: ["lint-cmd"],
  path: ".aider.conf.yml",
  readKey: ["read"],
};

const gemini = {
  defaultRead: ["GEMINI.md"],
  path: ".gemini/settings.json",
  readKey: ["context", "fileName"],
};

const mergeJson = (existing: string) =>
  mergeAgentSettings(existing, gemini, "AGENTS.md", "npx ultracite fix");

const merge = (existing: string, fixCommand = "npx ultracite fix") =>
  mergeAgentSettings(existing, aider, "AGENTS.md", fixCommand);

describe("mergeAgentSettings", () => {
  test("writes both keys into a new file", () => {
    expect(merge("")).toBe("read: AGENTS.md\nlint-cmd: npx ultracite fix\n");
  });

  test("returns a file that already has both settings exactly as written", () => {
    const flowList =
      "read:   [AGENTS.md]\nlint-cmd:   'npx ultracite fix'\nmodel:    sonnet   # fast\n";

    const scalar =
      "read:    AGENTS.md   # rules\nlint-cmd: npx ultracite fix\n";

    expect(merge(flowList)).toBe(flowList);
    expect(merge(scalar)).toBe(scalar);
  });

  test("adds the rules file beside a file the user already reads", () => {
    expect(merge("# Mine\nmodel: sonnet\nread: CONVENTIONS.md\n")).toBe(
      "# Mine\nmodel: sonnet\nread:\n  - CONVENTIONS.md\n  - AGENTS.md\nlint-cmd: npx ultracite fix\n"
    );
  });

  test("keeps the comment on a single file it turns into a list", () => {
    expect(merge("read: CONVENTIONS.md # team rules\n")).toBe(
      "read:\n  - CONVENTIONS.md # team rules\n  - AGENTS.md\nlint-cmd: npx ultracite fix\n"
    );
  });

  test("keeps the comment on a read of the old ultracite.md it replaces", () => {
    expect(merge("read: ultracite.md # rules\n")).toBe(
      "read: AGENTS.md # rules\nlint-cmd: npx ultracite fix\n"
    );
  });

  test("edits a read list in place, keeping comments and dropping ultracite.md", () => {
    expect(
      merge("read:\n  - CONVENTIONS.md # team rules\n  - ultracite.md\n")
    ).toBe(
      "read:\n  - CONVENTIONS.md # team rules\n  - AGENTS.md\nlint-cmd: npx ultracite fix\n"
    );
  });

  test("keeps the file's list style and long lines when it adds to it", () => {
    const testCommand = `test-cmd: npm test -- ${"--flag ".repeat(15)}--last\n`;

    expect(merge(`read:\n- CONVENTIONS.md\nauto: [a, b]\n${testCommand}`)).toBe(
      `read:\n- CONVENTIONS.md\n- AGENTS.md\nauto: [a, b]\n${testCommand}lint-cmd: npx ultracite fix\n`
    );
  });

  test("replaces a read of the old ultracite.md", () => {
    expect(merge("read: ultracite.md\n")).toBe(
      "read: AGENTS.md\nlint-cmd: npx ultracite fix\n"
    );
  });

  test("leaves a file that's already set up unchanged", () => {
    const existing = "read: AGENTS.md\nlint-cmd: npx ultracite fix\n";
    expect(merge(existing)).toBe(existing);
  });

  test("updates Ultracite's lint command to the project's runner", () => {
    expect(
      merge(
        "read: AGENTS.md\nlint-cmd: npx ultracite fix\n",
        "pnpm exec ultracite fix"
      )
    ).toBe("read: AGENTS.md\nlint-cmd: pnpm exec ultracite fix\n");
  });

  test("keeps a lint command that isn't Ultracite's", () => {
    expect(merge('lint-cmd: "python: flake8"\n')).toBe(
      'lint-cmd: "python: flake8"\nread: AGENTS.md\n'
    );
  });

  test("updates Ultracite's entry in a list of lint commands", () => {
    expect(
      merge('lint-cmd:\n  - "python: flake8"\n  - yarn ultracite fix\n')
    ).toBe(
      'lint-cmd:\n  - "python: flake8"\n  - npx ultracite fix\nread: AGENTS.md\n'
    );
  });

  test("keeps the language an Ultracite lint command is for", () => {
    expect(
      merge(
        'lint-cmd:\n  - "js: yarn ultracite fix"\n  - "python: ruff"\nread: AGENTS.md\n'
      )
    ).toBe(
      'lint-cmd:\n  - "js: npx ultracite fix"\n  - "python: ruff"\nread: AGENTS.md\n'
    );
  });

  test("keeps a lint command that chains Ultracite with another tool", () => {
    const existing =
      "read: AGENTS.md\nlint-cmd: npx tsc && npx ultracite check\n";

    expect(merge(existing)).toBe(existing);
  });

  test("refuses a read that isn't a file name or a list", () => {
    expect(() => merge("read:\n  file: AGENTS.md\n")).toThrow(
      "Expected read in .aider.conf.yml to be a file name or a list of them."
    );
  });

  test("refuses a file it can't parse", () => {
    expect(() => merge("read: [unclosed\n")).toThrow(
      "Couldn't parse .aider.conf.yml"
    );
  });
});

describe("mergeAgentSettings with JSON", () => {
  // On one line, as the formatters print it, so `ultracite check` passes.
  test("keeps the agent's default file when it sets the key", () => {
    expect(mergeJson("")).toBe(
      '{\n  "context": {\n    "fileName": ["GEMINI.md", "AGENTS.md"]\n  }\n}\n'
    );
  });

  test("lists the files one per line when they don't fit on one", () => {
    const files = [
      "docs/architecture-overview.md",
      "docs/contributing-guide.md",
    ];

    expect(
      mergeJson(JSON.stringify({ context: { fileName: files } }, null, 2))
    ).toBe(
      JSON.stringify(
        { context: { fileName: [...files, "AGENTS.md"] } },
        null,
        2
      )
    );
  });

  test("adds AGENTS.md to a file name the user set", () => {
    expect(
      JSON.parse(mergeJson('{ "context": { "fileName": "CONTEXT.md" } }'))
    ).toEqual({ context: { fileName: ["CONTEXT.md", "AGENTS.md"] } });
  });

  test("leaves settings that already list AGENTS.md unchanged", () => {
    const existing =
      '{\n  // ours\n  "context": { "fileName": ["AGENTS.md"] }\n}\n';

    expect(mergeJson(existing)).toBe(existing);
  });

  test("keeps comments and other keys", () => {
    const output = mergeJson('{\n  // ours\n  "theme": "Dracula"\n}\n');
    expect(output).toContain("// ours");
    expect(output).toContain('"theme": "Dracula"');
    expect(output).toContain('"AGENTS.md"');
  });

  test("indents what it adds like the rest of the file", () => {
    expect(mergeJson('{\n\t"theme": "Dracula"\n}\n')).toBe(
      '{\n\t"theme": "Dracula",\n\t"context": {\n\t\t"fileName": ["GEMINI.md", "AGENTS.md"]\n\t}\n}\n'
    );
  });

  test("refuses invalid JSON", () => {
    expect(() => mergeJson("{ nope")).toThrow(
      "Couldn't parse .gemini/settings.json"
    );
  });
});
