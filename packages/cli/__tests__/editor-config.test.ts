import { afterEach, describe, expect, mock, test } from "bun:test";

import { editors } from "../src/data/editors";
import { createEditorConfig } from "../src/editor-config";
import type { SpawnSyncOptions, SpawnSyncResult } from "../src/spawn-sync";

mock.module("node:fs/promises", () => ({
  access: mock(() => Promise.reject(new Error("ENOENT"))),
  mkdir: mock(() => Promise.resolve()),
  readFile: mock(() => Promise.resolve("{}")),
  writeFile: mock(() => Promise.resolve()),
}));

describe("createEditorConfig", () => {
  describe("invalid editor", () => {
    test("throws error for invalid editor id", () => {
      expect(() => {
        createEditorConfig("invalid-editor-id");
      }).toThrow('Editor "invalid-editor-id" not found');
    });
  });

  describe("update", () => {
    test("creates file when it does not exist", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {
          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        mkdirSync: mock(() => {}),
        readFileSync: mock(() => "{}"),
      }));

      const editorConfig = createEditorConfig("vscode");
      await editorConfig.update();

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      expect(writeCall[0]).toBe(".vscode/settings.json");
      // Should write default content, not merged content
      const writtenContent = JSON.parse(writeCall[1]);
      expect(writtenContent).toBeDefined();
    });

    test("merges with existing config when file exists", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve('{"editor.tabSize": 4}')),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {}),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const editorConfig = createEditorConfig("vscode");
      await editorConfig.update();

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const writtenContent = JSON.parse(writeCall[1]);
      expect(writtenContent["editor.tabSize"]).toBe(4);
    });
  });

  describe("linter configurations", () => {
    test("creates vscode config with eslint linter", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      const editorConfig = createEditorConfig("vscode", "eslint");
      await editorConfig.create();

      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("creates vscode config with oxlint linter", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      const editorConfig = createEditorConfig("vscode", "oxlint");
      await editorConfig.create();

      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("creates zed config with eslint linter", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      const editorConfig = createEditorConfig("zed", "eslint");
      await editorConfig.create();

      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("creates zed config with oxlint linter", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      const editorConfig = createEditorConfig("zed", "oxlint");
      await editorConfig.create();

      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("creates codebuddy config with biome linter", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      const editorConfig = createEditorConfig("codebuddy", "biome");
      await editorConfig.create();

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      expect(writeCall[0]).toBe(".vscode/settings.json");
    });
  });

  describe("devin desktop hooks", () => {
    test("creates devin desktop hooks config", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      const m = await import("../src/hooks");
      const hooks = m.createHooks("devin", "npm");
      await hooks.create();

      expect(mockWriteFile).toHaveBeenCalled();
    });
  });
});

// A settings file at .vscode/settings.json with the given contents. Returns
// the mocks that record writes, warnings and directory creation.
const mockSettingsFile = (
  contents: string,
  { realParent = (filePath: string) => filePath } = {}
) => {
  const writeFile = mock((_path: string, _content: string) =>
    Promise.resolve()
  );

  const mkdirSync = mock(() => {});
  const warn = mock((_message: string) => {});

  mock.module("node:fs/promises", () => ({
    readFile: mock(() => Promise.resolve(contents)),
    writeFile,
  }));
  mock.module("node:fs", () => ({
    accessSync: mock(() => {}),
    existsSync: mock(() => true),
    lstatSync: mock(() => ({ isSymbolicLink: () => false })),
    mkdirSync,
    readFileSync: mock(() => "{}"),
    realpathSync: mock(realParent),
  }));
  mock.module("@clack/prompts", () => ({
    log: { error: mock(), info: mock(), success: mock(), warn },
  }));

  return { mkdirSync, warn, writeFile };
};

describe("updating existing settings", () => {
  test("keeps comments, formatting and unrelated settings", async () => {
    const settings = mockSettingsFile(`{
    // Team settings
    "editor.tabSize": 4,
    "editor.codeActionsOnSave": {
        "source.addMissingImports": "explicit" // keep
    },
}
`);

    await createEditorConfig("vscode", "oxlint").update();

    const [[, written]] = settings.writeFile.mock.calls;
    expect(written).toContain("// Team settings");
    expect(written).toContain('"source.addMissingImports": "explicit"');
    expect(written).toContain("// keep");
    expect(written).toContain('    "editor.tabSize": 4');
    expect(written).toContain('"source.fixAll.oxc": "explicit"');
    expect(written).toContain('"editor.formatOnSave": true');
  });

  test("replaces v7's ESLint formatter in Zed with Prettier", async () => {
    const settings = mockSettingsFile(`{
  "languages": {
    "TypeScript": {
      "formatter": { "language_server": { "name": "eslint" } },
      "tab_size": 4
    }
  }
}
`);

    await createEditorConfig("zed", "eslint").update();

    const [[, written]] = settings.writeFile.mock.calls;
    const { languages } = JSON.parse(written);
    expect(languages.TypeScript.formatter).toBe("prettier");
    expect(languages.TypeScript.tab_size).toBe(4);
    expect(
      languages.TypeScript.code_actions_on_format["source.fixAll.eslint"]
    ).toBe(true);
  });

  test("keeps ESLint's action while the project has an ESLint config", async () => {
    // Every file exists for this mock, also eslint.config.js.
    const settings = mockSettingsFile(
      '{ "editor.codeActionsOnSave": { "source.fixAll.eslint": "explicit" } }'
    );

    await createEditorConfig("vscode", "oxlint").update();

    const [[, written]] = settings.writeFile.mock.calls;
    expect(JSON.parse(written)["editor.codeActionsOnSave"]).toMatchObject({
      "source.fixAll.eslint": "explicit",
      "source.fixAll.oxc": "explicit",
    });
  });

  test("leaves a settings file with a syntax error unchanged", async () => {
    const settings = mockSettingsFile(
      '{ "editor.tabSize": 2, "files.exclude": { "**/.git": true }, "x": '
    );

    await createEditorConfig("vscode", "biome").update();

    expect(settings.writeFile).not.toHaveBeenCalled();
    expect(settings.warn).toHaveBeenCalled();
  });

  test("doesn't create directories through a path outside the project", async () => {
    const settings = mockSettingsFile("{}", {
      // .vscode is a symlink that resolves outside the project.
      realParent: (filePath: string) =>
        String(filePath).includes(".vscode") ? "/elsewhere/.vscode" : filePath,
    });

    await expect(createEditorConfig("vscode").create()).rejects.toThrow(
      "Refusing to write"
    );
    expect(settings.mkdirSync).not.toHaveBeenCalled();
  });
});

// Records each spawn and answers with `results[command]`, or a successful
// install for a command without an entry.
const mockSpawn = (results: Record<string, SpawnSyncResult> = {}) => {
  const spawn = mock(
    (
      command: string,
      _args: string[],
      _options: SpawnSyncOptions
    ): SpawnSyncResult => results[command] ?? { status: 0 }
  );

  mock.module("../src/spawn-sync", () => ({ spawnSync: spawn }));

  return spawn;
};

const missing: SpawnSyncResult = { errorCode: "ENOENT", status: null };

describe("installing editor extensions", () => {
  afterEach(() => {
    mock.module("../src/spawn-sync", () => ({
      spawnSync: globalThis.__realSpawnSync,
    }));
  });

  test.each([
    ["vscode", "code"],
    ["cursor", "grok-build"],
    ["devin", "devin-desktop"],
    ["codebuddy", "buddy"],
    ["antigravity", "antigravity-ide"],
    ["bob", "bobide"],
    ["kiro", "kiro"],
    ["trae", "trae"],
  ])("installs into %s with %s", (editorId, cli) => {
    const spawn = mockSpawn();

    const result = createEditorConfig(editorId).extension?.("biomejs.biome");

    expect(result?.status).toBe(0);
    expect(spawn.mock.calls).toEqual([
      [
        cli,
        ["--install-extension", "biomejs.biome"],
        { stdio: "pipe", timeout: 120_000 },
      ],
    ]);
  });

  test("gives up on a launcher that doesn't finish, so init can't hang", () => {
    mockSpawn({ kiro: { signal: "SIGTERM", status: null } });

    const result = createEditorConfig("kiro").extension?.("biomejs.biome");

    expect(result?.status).not.toBe(0);
  });

  test("only VS Code installs extensions with the code launcher", () => {
    const usingCode = editors
      .filter((editor) => editor.config.extensionClis?.includes("code"))
      .map((editor) => editor.id);

    expect(usingCode).toEqual(["vscode"]);
  });

  test("falls back to the windsurf launcher from before the rename", () => {
    const spawn = mockSpawn({ "devin-desktop": missing });

    const result = createEditorConfig("devin").extension?.("oxc.oxc-vscode");

    expect(result?.status).toBe(0);
    expect(spawn.mock.calls.map(([command]) => command)).toEqual([
      "devin-desktop",
      "windsurf",
    ]);
  });

  test("falls back to the cursor launcher from before the rename", () => {
    const spawn = mockSpawn({ "grok-build": missing });

    const result = createEditorConfig("cursor").extension?.("oxc.oxc-vscode");

    expect(result?.status).toBe(0);
    expect(spawn.mock.calls.map(([command]) => command)).toEqual([
      "grok-build",
      "cursor",
    ]);
  });

  test("reports a failed install when the launcher isn't on PATH", () => {
    const spawn = mockSpawn({ kiro: missing });

    const result = createEditorConfig("kiro").extension?.("biomejs.biome");

    expect(result).toEqual(missing);
    expect(spawn).toHaveBeenCalledTimes(1);
  });

  test("stops at the first launcher that runs, even when it fails", () => {
    const spawn = mockSpawn({ "devin-desktop": { status: 1 } });

    const result = createEditorConfig("devin").extension?.("biomejs.biome");

    expect(result?.status).toBe(1);
    expect(spawn).toHaveBeenCalledTimes(1);
  });

  test("has nothing to install for Zed", () => {
    expect(createEditorConfig("zed").extension).toBeUndefined();
  });
});
