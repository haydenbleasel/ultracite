import { describe, expect, mock, test } from "bun:test";

import {
  getAgentChoices,
  replaceRulesBlock,
  writeAgentFiles,
} from "../src/agents";
import { getRules, RULES_START } from "../src/data/rules";
import { mockFileSystem, restoreFileSystemMock } from "./mock-fs";

// Paths the last mockProject run removed.
const removed = new Set<string>();

// A project whose files start as exactly `files` and change as they're
// written and removed, with `links` as symbolic links (path to target);
// returns what gets written.
const mockProject = (
  initial: Record<string, string>,
  links: Record<string, string> = {}
) => {
  const files = { ...initial };
  const written = new Map<string, string>();
  const resolve = (path: string): string => links[path] ?? path;
  removed.clear();

  mock.module("node:fs/promises", () => ({
    access: mock((path: string) =>
      path in files ? Promise.resolve() : Promise.reject(new Error("ENOENT"))
    ),
    mkdir: mock(() => Promise.resolve()),
    readFile: mock((path: string) =>
      resolve(path) in files
        ? Promise.resolve(files[resolve(path)])
        : Promise.reject(new Error("ENOENT"))
    ),
    rm: mock((path: string) => {
      removed.add(path);
      Reflect.deleteProperty(files, path);

      return Promise.resolve();
    }),
    writeFile: mock((path: string, content: string) => {
      written.set(path, content);
      files[path] = content;

      return Promise.resolve();
    }),
  }));
  mockFileSystem(files, links);

  return written;
};

// Runs writeAgentFiles in a mocked project and returns what it wrote.
const setUp = async (
  files: Record<string, string>,
  selection: Parameters<typeof writeAgentFiles>[0],
  packageManager: Parameters<typeof writeAgentFiles>[1] = "npm",
  linter: Parameters<typeof writeAgentFiles>[2] = "biome",
  links: Record<string, string> = {}
) => {
  const written = mockProject(files, links);

  try {
    const result = await writeAgentFiles(selection, packageManager, linter);

    return { result, written };
  } finally {
    restoreFileSystemMock();
  }
};

const rules = getRules("npx ultracite", "Biome");

const LEGACY_HEADER = "# Ultracite Code Standards";

// The block as earlier versions wrote it: a heading, the code standards, and
// a closing line naming the linter and the fix command, with no markers.
const legacyBlock = (ultracite: string, provider: string): string =>
  [
    LEGACY_HEADER,
    "",
    "This project uses **Ultracite**.",
    "",
    "## Quick Reference",
    "",
    `- **Format code**: \`${ultracite} fix\``,
    "",
    "---",
    "",
    `Most formatting and common issues are automatically fixed by ${provider}. Run \`${ultracite} fix\` before committing to ensure compliance.`,
    "",
  ].join("\n");

const legacyRules = legacyBlock("npx ultracite", "Biome");

// Ultracite's blocks in a file, current and legacy.
const countBlocks = (text: string | undefined): number =>
  (text ?? "")
    .split(/\r?\n/u)
    .filter((line) => line === RULES_START || line === LEGACY_HEADER).length;

describe("writeAgentFiles", () => {
  test("writes the rules to AGENTS.md for an agent that needs nothing else", async () => {
    const { result, written } = await setUp({}, ["codex"]);

    expect(result).toEqual({ created: true, files: [], warnings: [] });
    expect([...written.keys()]).toEqual(["AGENTS.md"]);
    expect(written.get("AGENTS.md")).toBe(rules);
  });

  test("writes AGENTS.md once for several agents", async () => {
    const { written } = await setUp({}, ["universal", "codex", "copilot"]);

    expect([...written.keys()]).toEqual(["AGENTS.md"]);
  });

  test("adds the rules below an existing AGENTS.md", async () => {
    const { result, written } = await setUp(
      { "AGENTS.md": "Existing instructions" },
      ["cline"]
    );

    expect(result.created).toBe(false);
    expect(written.get("AGENTS.md")).toBe(`Existing instructions\n\n${rules}`);
  });

  test("throws for an unknown linter", async () => {
    await expect(
      // @ts-expect-error - testing an invalid linter name
      setUp({}, ["codex"], "npm", "invalid-linter")
    ).rejects.toThrow('Provider "invalid-linter" not found');
  });

  test.each([
    ["deno", "`deno run -A npm:ultracite fix`"],
    ["yarn", "`yarn ultracite fix`"],
    ["pnpm", "`pnpm exec ultracite fix`"],
  ] as const)(
    "tells agents how to run the installed CLI with %s",
    async (packageManager, expected) => {
      const { written } = await setUp({}, ["codex"], packageManager);

      expect(written.get("AGENTS.md")).toContain(expected);
    }
  );
});

describe("rule file re-runs", () => {
  test("replaces the block when the linter changes instead of adding one", async () => {
    const { written } = await setUp(
      {
        "AGENTS.md": `# Team notes\n\n${rules}\n## Our own section\n\nKeep me.\n`,
      },
      ["codex"],
      "npm",
      "oxlint"
    );

    const output = written.get("AGENTS.md");
    expect(countBlocks(output)).toBe(1);
    expect(output).toContain("# Team notes");
    expect(output).toContain("which runs Oxlint + Oxfmt.");
    expect(output).not.toContain("which runs Biome.");
    // A second-level heading of the user's right below the block isn't part
    // of it: the closing marker ends the block.
    expect(output).toContain("## Our own section\n\nKeep me.\n");
  });

  test("replaces the block an earlier version wrote with the current one", async () => {
    const { written } = await setUp(
      {
        "AGENTS.md": `# Team notes\n\nUse pnpm.\n\n${legacyRules}\n## Our own section\n\nKeep me.\n`,
      },
      ["codex"]
    );

    expect(written.get("AGENTS.md")).toBe(
      `# Team notes\n\nUse pnpm.\n\n${rules}\n## Our own section\n\nKeep me.\n`
    );
  });

  test("collapses duplicate blocks written by earlier versions", async () => {
    const { written } = await setUp(
      {
        "AGENTS.md": [
          "Intro",
          legacyBlock("npm exec -- ultracite", "Biome"),
          legacyBlock("npm exec -- ultracite", "Oxlint + Oxfmt"),
          legacyBlock("bun x ultracite", "Oxlint + Oxfmt"),
        ].join("\n\n"),
      },
      ["codex"],
      "bun",
      "oxlint"
    );

    const output = written.get("AGENTS.md") ?? "";
    expect(countBlocks(output)).toBe(1);
    expect(output.startsWith(`Intro\n\n${RULES_START}`)).toBe(true);
    expect(output).not.toContain(LEGACY_HEADER);
    expect(output).toContain("`bunx ultracite fix`");
  });

  test("replaces a legacy block and a current one with a single block", async () => {
    const { written } = await setUp(
      { "AGENTS.md": `Intro\n\n${legacyRules}\n${rules}\n# Mine\n\nKeep\n` },
      ["codex"]
    );

    expect(written.get("AGENTS.md")).toBe(
      `Intro\n\n${rules}\n# Mine\n\nKeep\n`
    );
  });

  test("replaces the block of a CRLF file and keeps its line endings", async () => {
    const crlf = rules.replaceAll("\n", "\r\n");

    const { written } = await setUp(
      { "AGENTS.md": `Intro\r\n\r\n${crlf}` },
      ["codex"],
      "yarn"
    );

    const output = written.get("AGENTS.md") ?? "";
    expect(countBlocks(output)).toBe(1);
    expect(output).toContain("`yarn ultracite fix`");
    expect(output.replaceAll("\r\n", "")).not.toContain("\n");
  });

  test("leaves the file alone when the block is already current", async () => {
    const { written } = await setUp({ "AGENTS.md": `Intro\n\n${rules}` }, [
      "codex",
    ]);

    expect(written.size).toBe(0);
  });

  test("replaceRulesBlock stops at the next heading when a legacy block has no closing line", () => {
    const replaced = replaceRulesBlock(
      "# Ultracite Code Standards\n\nOld rules\n\n# Mine\n\nKeep\n",
      "# Ultracite\n\nNew rules\n"
    );

    expect(replaced).toBe("# Ultracite\n\nNew rules\n\n# Mine\n\nKeep\n");
  });

  test("replaceRulesBlock stops at the user's next heading when the closing marker is gone", () => {
    // The block's own heading sits below its opening marker, so it's the
    // second top-level heading that ends the block.
    const replaced = replaceRulesBlock(
      `${RULES_START}\n\n# Ultracite\n\nOld text\n\n# Mine\n\nKeep\n`,
      rules
    );

    expect(replaced).toBe(`${rules}\n# Mine\n\nKeep\n`);
  });

  test("replaceRulesBlock leaves a file without a block alone", () => {
    expect(replaceRulesBlock("# Ultracite\n\nMy own notes.\n", rules)).toBe(
      null
    );
  });
});

describe("claude code", () => {
  test("needs only AGENTS.md in a project without a CLAUDE.md", async () => {
    const { written } = await setUp({}, ["claude"]);

    expect([...written.keys()]).toEqual(["AGENTS.md"]);
  });

  test("imports AGENTS.md from the project's CLAUDE.md", async () => {
    const { result, written } = await setUp(
      { "CLAUDE.md": "# Our project\n\nUse pnpm.\n" },
      ["claude"]
    );

    expect(written.get("CLAUDE.md")).toBe(
      "# Our project\n\nUse pnpm.\n\n@AGENTS.md\n"
    );
    expect(result.files).toEqual(["CLAUDE.md"]);
  });

  test("imports it with a relative path from .claude/CLAUDE.md", async () => {
    const { written } = await setUp({ ".claude/CLAUDE.md": "Use pnpm.\n" }, [
      "claude",
    ]);

    expect(written.get(".claude/CLAUDE.md")).toBe(
      "Use pnpm.\n\n@../AGENTS.md\n"
    );
  });

  test("leaves a CLAUDE.md that already imports AGENTS.md alone", async () => {
    const { written } = await setUp(
      { "CLAUDE.md": "@AGENTS.md\n\nUse pnpm.\n" },
      ["claude"]
    );

    expect(written.has("CLAUDE.md")).toBe(false);
  });

  test("removes the .claude/CLAUDE.md earlier versions wrote, which would hide AGENTS.md", async () => {
    const { result } = await setUp({ ".claude/CLAUDE.md": legacyRules }, [
      "universal",
    ]);

    expect(removed.has(".claude/CLAUDE.md")).toBe(true);
    expect(result.files).toEqual([".claude/CLAUDE.md"]);
  });

  test("keeps the user's part of an old .claude/CLAUDE.md and imports AGENTS.md there", async () => {
    const { written } = await setUp(
      { ".claude/CLAUDE.md": `# Ours\n\nUse pnpm.\n\n${legacyRules}` },
      ["universal"]
    );

    expect(removed.has(".claude/CLAUDE.md")).toBe(false);
    expect(written.get(".claude/CLAUDE.md")).toBe(
      "# Ours\n\nUse pnpm.\n\n@../AGENTS.md\n"
    );
  });
});

describe("replit", () => {
  test("gets a copy of the rules in replit.md", async () => {
    const { result, written } = await setUp(
      { "replit.md": "# Overview\n\nA todo app.\n" },
      ["replit"]
    );

    expect(written.get("AGENTS.md")).toBe(rules);
    expect(written.get("replit.md")).toBe(
      `# Overview\n\nA todo app.\n\n${rules}`
    );
    expect(result.files).toEqual(["replit.md"]);
  });
});

describe("gemini cli", () => {
  test("lists AGENTS.md in .gemini/settings.json, keeping GEMINI.md", async () => {
    const { written } = await setUp({}, ["gemini"]);

    expect(JSON.parse(written.get(".gemini/settings.json") ?? "{}")).toEqual({
      context: { fileName: ["GEMINI.md", "AGENTS.md"] },
    });
  });

  test("merges into existing settings", async () => {
    const { written } = await setUp(
      {
        ".gemini/settings.json":
          '{\n  // Ours\n  "theme": "Dracula",\n  "context": { "fileName": "CONTEXT.md" }\n}\n',
      },
      ["gemini"]
    );

    const output = written.get(".gemini/settings.json") ?? "";
    expect(output).toContain("// Ours");
    expect(output).toContain('"theme": "Dracula"');
    expect(output).toContain('"CONTEXT.md"');
    expect(output).toContain('"AGENTS.md"');
  });

  test("takes the rules out of the GEMINI.md earlier versions wrote", async () => {
    const { written } = await setUp(
      { "GEMINI.md": `Our notes.\n\n${legacyRules}` },
      ["universal"]
    );

    expect(written.get("GEMINI.md")).toBe("Our notes.\n");
    expect(written.has(".gemini/settings.json")).toBe(true);
  });
});

describe("symbolic links", () => {
  test("leaves a CLAUDE.md that links to AGENTS.md alone", async () => {
    const { result, written } = await setUp(
      { "AGENTS.md": "# Ours\n" },
      ["claude"],
      "npm",
      "biome",
      { "CLAUDE.md": "AGENTS.md" }
    );

    expect([...written.keys()]).toEqual(["AGENTS.md"]);
    expect(written.get("AGENTS.md")).toBe(`# Ours\n\n${rules}`);
    expect(result).toEqual({ created: false, files: [], warnings: [] });
  });

  test("keeps a GEMINI.md that links to an AGENTS.md holding only the rules", async () => {
    const { result } = await setUp(
      { "AGENTS.md": rules },
      ["universal"],
      "npm",
      "biome",
      { "GEMINI.md": "AGENTS.md" }
    );

    expect(removed.size).toBe(0);
    expect(result.files).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  test("keeps the rules in an AGENTS.md that GEMINI.md links to", async () => {
    const { result, written } = await setUp(
      { "AGENTS.md": `Our notes.\n\n${rules}` },
      ["gemini"],
      "npm",
      "biome",
      { "GEMINI.md": "AGENTS.md" }
    );

    expect(removed.size).toBe(0);
    expect(written.has("GEMINI.md")).toBe(false);
    expect(written.get("AGENTS.md")).toBeUndefined();
    expect(result.files).toEqual([".gemini/settings.json"]);
    expect(result.warnings).toEqual([]);
  });

  test("writes the rules into the file AGENTS.md links to, and doesn't import it there", async () => {
    const { result, written } = await setUp(
      { "CLAUDE.md": "# Ours\n" },
      ["claude"],
      "npm",
      "biome",
      { "AGENTS.md": "CLAUDE.md" }
    );

    expect([...written.keys()]).toEqual(["CLAUDE.md"]);
    expect(written.get("CLAUDE.md")).toBe(`# Ours\n\n${rules}`);
    expect(result).toEqual({ created: false, files: [], warnings: [] });
  });

  test("warns instead of writing through an AGENTS.md that links outside the project", async () => {
    const { result, written } = await setUp({}, ["codex"], "npm", "biome", {
      "AGENTS.md": "../shared/AGENTS.md",
    });

    expect(written.size).toBe(0);
    expect(result.created).toBe(false);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toContain("AGENTS.md is a symbolic link");
  });

  test("warns instead of writing through a CLAUDE.md that links to another file", async () => {
    const { result, written } = await setUp(
      { "docs/ai.md": "Use pnpm.\n" },
      ["claude"],
      "npm",
      "biome",
      { "CLAUDE.md": "docs/ai.md" }
    );

    expect([...written.keys()]).toEqual(["AGENTS.md"]);
    expect(result.files).toEqual([]);
    expect(result.warnings).toEqual([
      "CLAUDE.md is a symbolic link, so Ultracite didn't add `@AGENTS.md` to it. Add that import to the file it links to so Claude Code reads AGENTS.md.",
    ]);
  });

  test("warns instead of removing old rules through a link to another file", async () => {
    const { result, written } = await setUp(
      { "docs/gemini.md": legacyRules },
      ["universal"],
      "npm",
      "biome",
      { "GEMINI.md": "docs/gemini.md" }
    );

    expect(removed.size).toBe(0);
    expect(written.has("docs/gemini.md")).toBe(false);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toContain(
      "GEMINI.md is a symbolic link, so Ultracite left the rules"
    );
  });

  test("warns instead of copying the rules through a linked replit.md or settings file", async () => {
    const { result, written } = await setUp(
      { "docs/aider.yml": "read: x.md\n", "docs/replit.md": "# Overview\n" },
      ["replit", "aider"],
      "npm",
      "biome",
      { ".aider.conf.yml": "docs/aider.yml", "replit.md": "docs/replit.md" }
    );

    expect([...written.keys()]).toEqual(["AGENTS.md"]);
    expect(result.warnings).toHaveLength(2);
    expect(result.warnings.join("\n")).toContain(
      "replit.md is a symbolic link"
    );
    expect(result.warnings.join("\n")).toContain(
      "add AGENTS.md to `read` and set `lint-cmd` to `npx ultracite fix`"
    );
  });
});

describe("firebender", () => {
  test("needs only AGENTS.md", async () => {
    const { written } = await setUp({}, ["firebender"]);

    expect([...written.keys()]).toEqual(["AGENTS.md"]);
  });

  test("removes the rule file earlier versions wrote, frontmatter and all", async () => {
    await setUp(
      {
        ".firebender/rules/ultracite.mdc": `---\ndescription: Ultracite code standards for JavaScript and TypeScript\nalwaysApply: true\n---\n\n${legacyRules}`,
        "firebender.json": legacyRules,
      },
      ["universal"]
    );

    expect(removed.has(".firebender/rules/ultracite.mdc")).toBe(true);
    expect(removed.has("firebender.json")).toBe(true);
  });

  test("leaves a real firebender.json alone", async () => {
    const { written } = await setUp(
      { "firebender.json": '{"rules":["Use Kotlin"]}' },
      ["firebender"]
    );

    expect(written.has("firebender.json")).toBe(false);
    expect(removed.has("firebender.json")).toBe(false);
  });
});

describe("aider", () => {
  test("points .aider.conf.yml at AGENTS.md and lints each edit", async () => {
    const { written } = await setUp({}, ["aider"], "pnpm", "oxlint");

    expect(written.get("AGENTS.md")).toContain(RULES_START);
    expect(written.get(".aider.conf.yml")).toBe(
      "read: AGENTS.md\nlint-cmd: pnpm exec ultracite fix\n"
    );
  });

  test("merges into an existing .aider.conf.yml", async () => {
    const { written } = await setUp(
      { ".aider.conf.yml": "# Team settings\nmodel: sonnet\n" },
      ["aider"]
    );

    expect(written.get(".aider.conf.yml")).toBe(
      "# Team settings\nmodel: sonnet\nread: AGENTS.md\nlint-cmd: npx ultracite fix\n"
    );
  });

  test("removes the ultracite.md earlier versions wrote", async () => {
    await setUp(
      {
        ".aider.conf.yml": "read: ultracite.md\n",
        "ultracite.md": legacyRules,
      },
      ["aider"]
    );

    expect(removed.has("ultracite.md")).toBe(true);
  });

  test("keeps an ultracite.md that holds more than the rules", async () => {
    const { written } = await setUp(
      { "ultracite.md": `${legacyRules}\n# Our notes\n\nKeep these.\n` },
      ["aider"]
    );

    expect(removed.has("ultracite.md")).toBe(false);
    expect(written.get("ultracite.md")).toBe("# Our notes\n\nKeep these.\n");
  });
});

describe("getAgentChoices", () => {
  test("offers AGENTS.md first, then the agents that need one more file", () => {
    const choices = getAgentChoices();

    expect(choices[0]).toEqual({
      id: "universal",
      promptLabel:
        "Universal (creates AGENTS.md for Codex, Jules, Devin, and more)",
    });
    expect(choices.map((choice) => choice.id)).toEqual([
      "universal",
      "claude",
      "replit",
      "aider",
      "gemini",
    ]);
    expect(choices.find((choice) => choice.id === "aider")?.promptLabel).toBe(
      "Aider (creates AGENTS.md and .aider.conf.yml)"
    );
  });
});

// A project whose `dir` is a symlink resolving outside it. Returns the
// mkdirSync mock, which must not run before the write is refused.
const mockEscapingDirectory = (dir: string) => {
  const mkdirSync = mock(() => {});

  mock.module("node:fs/promises", () => ({
    readFile: mock(() => Promise.reject(new Error("ENOENT"))),
    writeFile: mock(() => Promise.resolve()),
  }));
  mock.module("node:fs", () => ({
    accessSync: mock(() => {
      throw new Error("ENOENT");
    }),
    existsSync: mock(() => false),
    lstatSync: mock(() => ({ isSymbolicLink: () => false })),
    mkdirSync,
    readFileSync: mock(() => "{}"),
    realpathSync: mock((filePath: string) =>
      String(filePath).includes(dir) ? `/elsewhere/${dir}` : filePath
    ),
  }));

  return mkdirSync;
};

describe("writing outside the project", () => {
  test("refuses before creating the agent's directory", async () => {
    const mkdirSync = mockEscapingDirectory(".gemini");

    try {
      await expect(writeAgentFiles(["gemini"], "npm", "biome")).rejects.toThrow(
        "Refusing to write"
      );
      expect(mkdirSync).not.toHaveBeenCalled();
    } finally {
      restoreFileSystemMock();
    }
  });
});
