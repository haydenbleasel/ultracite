import { describe, expect, test } from "bun:test";
import { readFileSync as _readFileSync } from "node:fs";
import path from "node:path";

import { getRules, RULES_END, RULES_START } from "../src/data/rules";

// When running from the monorepo root, the CLI preload mocks node:fs.
// Use the real readFileSync stashed on globalThis, falling back to the import.
// SAFETY: preload.ts stashes the unmocked node:fs readFileSync on globalThis
// under this key before installing the fs mock.
const readFileSync =
  (globalThis as { __realReadFileSync?: typeof _readFileSync })
    .__realReadFileSync ?? _readFileSync;

const repoRoot = path.join(import.meta.dir, "..", "..", "..");
const skillPath = path.join(repoRoot, "skills", "ultracite", "SKILL.md");

const standardsPath = path.join(
  repoRoot,
  "skills",
  "ultracite",
  "references",
  "code-standards.md"
);

// The block is in the context of every session of every agent that reads
// AGENTS.md. It was 131 lines when it listed code standards.
const MAX_LINES = 45;

const LIST_ITEM_RE = /^(?:- |\d+\. )/u;

describe("rules content", () => {
  test("the CLI and standalone skill carry the repository's full MIT notice", () => {
    const license = readFileSync(path.join(repoRoot, "license.md"), "utf-8");

    for (const dir of ["packages/cli", "skills/ultracite"]) {
      expect(
        readFileSync(path.join(repoRoot, dir, "license.md"), "utf-8")
      ).toBe(license);
    }
  });

  test("tells agents how to run the project's installed CLI", () => {
    const rules = getRules("pnpm exec ultracite", "Biome");

    expect(rules).toContain("- `pnpm exec ultracite fix` formats the code");
    expect(rules).toContain("- `pnpm exec ultracite check` reports");
    expect(rules).toContain("- `pnpm exec ultracite doctor` checks");
    expect(rules).toContain("`pnpm exec ultracite fix src/app.ts`");
  });

  test("says how to use Ultracite, not what its rules are", () => {
    const rules = getRules("npx ultracite", "Oxlint + Oxfmt");

    // The linter reports its rules by name, and formatting is the
    // formatter's, so neither is spelled out for the agent.
    expect(rules).not.toContain("Code Standards");
    expect(rules).not.toContain("## Formatting");
    expect(rules).toContain("## After you edit code");
    expect(rules).toContain("## Fixing what it reports");
    expect(rules.trimEnd().split("\n").length).toBeLessThanOrEqual(MAX_LINES);
  });

  test("sits between the markers init finds the block by", () => {
    const lines = getRules("npx ultracite", "Biome").trimEnd().split("\n");

    expect(lines.at(0)).toBe(RULES_START);
    expect(lines.at(-1)).toBe(RULES_END);
    expect(lines.filter((line) => line.startsWith("# "))).toEqual([
      "# Ultracite",
    ]);
  });

  test("separates every list from the paragraph above it, as the formatters do", () => {
    const lines = getRules("npx ultracite", "Oxlint + Oxfmt").split("\n");

    const listsWithoutBlankLine = lines.filter((line, index) => {
      const previous = lines[index - 1] ?? "";

      return (
        LIST_ITEM_RE.test(line) &&
        previous !== "" &&
        !LIST_ITEM_RE.test(previous)
      );
    });

    // Oxfmt and Prettier put a blank line there, so `check` would fail on the
    // file init just wrote.
    expect(listsWithoutBlankLine).toEqual([]);
  });

  test("reads naturally with a multi-tool provider name", () => {
    const rules = getRules("npx ultracite", "Oxlint + Oxfmt");

    expect(rules).toContain(
      "lints and formats its code with Ultracite, which runs Oxlint + Oxfmt."
    );
  });

  test("installable skill docs stay portable across repositories", () => {
    const skill = readFileSync(skillPath, "utf-8");
    const standards = readFileSync(standardsPath, "utf-8");

    expect(skill).not.toContain("**Formatting:**");
    expect(skill).toContain(
      "Formatting is handled by the project's configured linter/formatter."
    );

    expect(standards).not.toContain("## Formatting");
    expect(standards).toContain(
      "Formatting is intentionally handled by your project's configured linter or formatter."
    );
  });
});
