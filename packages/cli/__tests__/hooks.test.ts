import { describe, expect, mock, spyOn, test } from "bun:test";

import { log } from "@clack/prompts";

import { createHooks } from "../src/hooks";
import { mockFileSystem, restoreFileSystemMock } from "./mock-fs";

mock.module("node:fs/promises", () => ({
  access: mock(() => Promise.reject(new Error("ENOENT"))),
  mkdir: mock(() => Promise.resolve()),
  readFile: mock(() => Promise.resolve("")),
  writeFile: mock(() => Promise.resolve()),
}));

const npmBiomeCommand =
  "npx ultracite fix --skip=correctness/noUnusedImports --hook";

// The `fix` script command 7.x wrote, before hooks ran ultracite directly.
const npmScriptBiomeCommand =
  "npm run fix -- --skip=correctness/noUnusedImports --hook";

const npmBiomeCommandWithoutHook =
  "npm run fix -- --skip=correctness/noUnusedImports";

// Updates a hooks file holding `existing`; returns what's written, if anything.
const runUpdateText = async (
  hook: "claude" | "copilot" | "cursor",
  existing: string,
  packageManager: "bun" | "npm" | "pnpm" = "npm"
) => {
  const mockWriteFile = mock((_path: string, _content: string) =>
    Promise.resolve()
  );

  mock.module("node:fs/promises", () => ({
    access: mock(() => Promise.resolve()),
    mkdir: mock(() => Promise.resolve()),
    readFile: mock(() => Promise.resolve(existing)),
    writeFile: mockWriteFile,
  }));

  mock.module("node:fs", () => ({
    accessSync: mock(() => {}),
    existsSync: mock(() => false),
    readFileSync: mock(() => "{}"),
  }));

  await createHooks(hook, packageManager).update();

  return mockWriteFile.mock.calls[0]?.[1];
};

const runUpdate = async (...args: Parameters<typeof runUpdateText>) => {
  const written = await runUpdateText(...args);

  return written === undefined ? undefined : JSON.parse(written);
};

const claudeCommands = (settings: {
  hooks: { PostToolUse: { hooks: { command: string }[] }[] };
}) =>
  settings.hooks.PostToolUse.flatMap((entry) =>
    entry.hooks.map((hook) => hook.command)
  );

describe("createHooks", () => {
  // Note: We don't call mock.restore() here because it causes issues
  // with module re-loading when the tests transition between each other

  describe("a settings file that doesn't parse", () => {
    test("is left unchanged, with a warning", async () => {
      const warn = spyOn(log, "warn").mockImplementation(() => {});

      const written = await runUpdate(
        "claude",
        `{
  "permissions": {
<<<<<<< HEAD
    "deny": ["Bash(rm:*)"]
=======
    "deny": ["Bash(curl:*)"]
>>>>>>> theirs
  }
}`
      );

      expect(written).toBeUndefined();
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("Could not parse")
      );
      warn.mockRestore();
    });

    test("is left unchanged when it holds a list instead of an object", async () => {
      const warn = spyOn(log, "warn").mockImplementation(() => {});

      expect(await runUpdate("claude", '[{ "mine": true }]')).toBeUndefined();
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("Could not parse")
      );
      warn.mockRestore();
    });

    test("still takes comments and trailing commas", async () => {
      const written = await runUpdate(
        "claude",
        '{\n  // mine\n  "permissions": { "deny": ["Bash(rm:*)"], },\n}'
      );

      expect(written.permissions.deny).toEqual(["Bash(rm:*)"]);
      expect(written.hooks.PostToolUse).toHaveLength(1);
    });
  });

  test("keeps the settings file's indentation and line endings", async () => {
    const written = await runUpdateText(
      "claude",
      '{\r\n\t"model": "opus"\r\n}\r\n'
    );

    expect(written).toStartWith('{\r\n\t"model": "opus",\r\n\t"hooks": {\r\n');
    expect(written?.replaceAll("\r\n", "")).not.toContain("\n");
  });

  describe("invalid editor or hook integration", () => {
    test("throws error for invalid editor or hook integration name", () => {
      expect(() => {
        createHooks("invalid-editor-name", "npm");
      }).toThrow('Hook integration "invalid-editor-name" not found');
    });

    test("throws error for editor without hooks support", () => {
      expect(() => {
        createHooks("zed", "npm");
      }).toThrow('Hook integration "zed" not found');
    });

    test("throws error for unsupported package manager names", () => {
      expect(() => {
        // SAFETY: deliberately bypasses the PackageManagerName union to
        // exercise the runtime validation error for unsupported names.
        createHooks("claude", "node" as never);
      }).toThrow('Unsupported package manager "node"');
    });
  });

  describe("cursor hooks", () => {
    test("exists returns true when hooks.json exists", async () => {
      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === ".cursor/hooks.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mock(() => Promise.resolve()),
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === ".cursor/hooks.json") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const hooks = createHooks("cursor", "npm");
      const result = await hooks.exists();
      expect(result).toBe(true);
    });

    test("create creates directory and hooks.json file", async () => {
      const mockMkdirSync = mock((_path: string) => {});

      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {
          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        mkdirSync: mockMkdirSync,
        readFileSync: mock(() => "{}"),
      }));

      const hooks = createHooks("cursor", "npm");
      await hooks.create();

      expect(mockMkdirSync).toHaveBeenCalled();
      expect(mockWriteFile).toHaveBeenCalledTimes(1);
    });

    test("create writes hooks.json with correct structure", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      const hooks = createHooks("cursor", "npm");
      await hooks.create();

      const [writeCall] = mockWriteFile.mock.calls;
      expect(writeCall[0]).toBe(".cursor/hooks.json");
      const content = JSON.parse(writeCall[1]);
      expect(content.version).toBe(1);
      expect(content.hooks).toEqual({
        postToolUse: [
          {
            command: npmBiomeCommand,
            matcher: "^(Write|StrReplace|EditNotebook)$",
          },
        ],
      });
    });

    test("update creates hooks.json if it doesn't exist", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      const hooks = createHooks("cursor", "npm");
      await hooks.update();

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      expect(writeCall[0]).toBe(".cursor/hooks.json");
    });

    test("update adds ultracite hook when not present in hooks.json", async () => {
      const existingHooks =
        '{"version": 1, "hooks": {"postToolUse": [{"command": "echo test"}]}}';

      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingHooks)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {}),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const hooks = createHooks("cursor", "npm");
      await hooks.update();

      expect(mockWriteFile).toHaveBeenCalled();
      const [hooksWrite] = mockWriteFile.mock.calls;
      expect(hooksWrite[0]).toBe(".cursor/hooks.json");
      const hooksContent = JSON.parse(hooksWrite[1]);
      expect(hooksContent.hooks.postToolUse.length).toBe(2);
      expect(hooksContent.hooks.postToolUse[1].command).toBe(npmBiomeCommand);
    });

    test("update skips adding hook when ultracite hook already exists in hooks.json", async () => {
      const existingHooks = `{"version": 1, "hooks": {"postToolUse": [{"command": "${npmBiomeCommand}", "matcher": "Write"}]}}`;

      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingHooks)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {}),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const hooks = createHooks("cursor", "npm");
      await hooks.update();

      // Should not write anything since hook already exists
      expect(mockWriteFile).not.toHaveBeenCalled();
    });

    test.each([npmBiomeCommand, npmScriptBiomeCommand])(
      "update moves an afterFileEdit hook to postToolUse (%s)",
      async (command) => {
        const written = await runUpdate(
          "cursor",
          JSON.stringify({
            hooks: { afterFileEdit: [{ command }] },
            version: 1,
          })
        );

        expect(written).toEqual({
          hooks: {
            postToolUse: [
              {
                command: npmBiomeCommand,
                matcher: "^(Write|StrReplace|EditNotebook)$",
              },
            ],
          },
          version: 1,
        });
      }
    );

    test("update keeps the project's own afterFileEdit hooks", async () => {
      const written = await runUpdate(
        "cursor",
        JSON.stringify({
          hooks: {
            afterFileEdit: [
              { command: "./audit.sh" },
              { command: npmBiomeCommand },
            ],
          },
          version: 1,
        })
      );

      expect(written.hooks.afterFileEdit).toEqual([{ command: "./audit.sh" }]);
      expect(written.hooks.postToolUse).toHaveLength(1);
    });
  });

  describe("copilot hooks", () => {
    test("create writes .github/hooks/ultracite.json with correct structure", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      const hooks = createHooks("copilot", "npm");
      await hooks.create();

      const [writeCall] = mockWriteFile.mock.calls;
      expect(writeCall[0]).toBe(".github/hooks/ultracite.json");

      const content = JSON.parse(writeCall[1]);
      // The Copilot CLI and cloud agent only read this format.
      expect(content.version).toBe(1);
      expect(content.hooks.postToolUse).toHaveLength(1);
      expect(content.hooks.postToolUse[0].type).toBe("command");
      expect(content.hooks.postToolUse[0].command).toBe(npmBiomeCommand);
    });

    test("update merges hooks into existing config when ultracite not present", async () => {
      const existingConfig =
        '{"version":1,"hooks":{"postToolUse":[{"type":"command","command":"echo test"}]}}';

      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingConfig)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {}),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const hooks = createHooks("copilot", "npm");
      await hooks.update();

      expect(mockWriteFile).toHaveBeenCalled();
      const [hooksWrite] = mockWriteFile.mock.calls;
      expect(hooksWrite[0]).toBe(".github/hooks/ultracite.json");

      const merged = JSON.parse(hooksWrite[1]);
      expect(merged.hooks.postToolUse.length).toBe(2);
      expect(merged.hooks.postToolUse[1].command).toBe(npmBiomeCommand);
    });

    test("update skips when ultracite hook already exists", async () => {
      const existingConfig = `{"hooks":{"postToolUse":[{"type":"command","command":"${npmBiomeCommand}"}]},"version":1}`;

      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingConfig)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {}),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const hooks = createHooks("copilot", "npm");
      await hooks.update();

      expect(mockWriteFile).not.toHaveBeenCalled();
    });
  });

  describe("codebuddy hooks", () => {
    test("create writes .codebuddy/settings.json with PostToolUse hooks", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      const hooks = createHooks("codebuddy", "npm");
      await hooks.create();

      const [writeCall] = mockWriteFile.mock.calls;
      expect(writeCall[0]).toBe(".codebuddy/settings.json");

      const content = JSON.parse(writeCall[1]);
      expect(content.hooks.PostToolUse).toHaveLength(1);
      expect(content.hooks.PostToolUse[0].matcher).toBe("Write|Edit");
      expect(content.hooks.PostToolUse[0].hooks[0].type).toBe("command");
      expect(content.hooks.PostToolUse[0].hooks[0].timeout).toBe(20);
      expect(content.hooks.PostToolUse[0].hooks[0].command).toBe(
        npmBiomeCommand
      );
    });

    test("update merges hooks into existing settings when ultracite is not present", async () => {
      const existingSettings =
        '{"model":"yuanbao-code","permissions":{"bash":true}}';

      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingSettings)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {}),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const hooks = createHooks("codebuddy", "npm");
      await hooks.update();

      expect(mockWriteFile).toHaveBeenCalled();
      const [hooksWrite] = mockWriteFile.mock.calls;
      expect(hooksWrite[0]).toBe(".codebuddy/settings.json");

      const merged = JSON.parse(hooksWrite[1]);
      expect(merged.model).toBe("yuanbao-code");
      expect(merged.permissions.bash).toBe(true);
      expect(merged.hooks.PostToolUse).toHaveLength(1);
      expect(merged.hooks.PostToolUse[0].hooks[0].command).toBe(
        npmBiomeCommand
      );
    });

    test("update skips when ultracite hook already exists in settings", async () => {
      const existingSettings = `{"hooks":{"PostToolUse":[{"matcher":"Write|Edit","hooks":[{"type":"command","timeout":20,"command":"${npmBiomeCommand}"}]}]}}`;

      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingSettings)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {}),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const hooks = createHooks("codebuddy", "npm");
      await hooks.update();

      expect(mockWriteFile).not.toHaveBeenCalled();
    });

    // The pre-`--hook` command, and commands from an earlier init with a
    // different linter or package manager, are all rewritten to the current
    // command rather than kept or joined by a second hook.
    const outdatedCommands = [
      npmScriptBiomeCommand,
      npmBiomeCommandWithoutHook,
      "npm run fix",
      "npm run fix -- --hook",
      "pnpm run fix --skip=correctness/noUnusedImports",
      "bun run fix --hook",
      "npx ultracite fix",
      "pnpm dlx ultracite fix",
    ];

    test("update leaves a user's own hook alone while upgrading the generated one", async () => {
      const userHook = `{"hooks":[{"type":"command","command":"npm run fix"}]}`;
      const existingSettings = `{"hooks":{"Stop":[${userHook}],"PostToolUse":[{"matcher":"Write|Edit","hooks":[{"type":"command","timeout":20,"command":"${npmBiomeCommandWithoutHook}"}]}]}}`;

      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingSettings)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {}),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const hooks = createHooks("codebuddy", "npm");
      await hooks.update();

      expect(mockWriteFile).toHaveBeenCalledTimes(1);
      const [hooksWrite] = mockWriteFile.mock.calls;
      const upgraded = JSON.parse(hooksWrite[1]);
      expect(upgraded.hooks.Stop).toEqual([JSON.parse(userHook)]);
      expect(upgraded.hooks.PostToolUse).toHaveLength(1);
      expect(upgraded.hooks.PostToolUse[0].hooks[0].command).toBe(
        npmBiomeCommand
      );
    });

    test("update adds the hook next to a user's own hook that runs the fix script", async () => {
      const userHook = `{"hooks":[{"type":"command","command":"npm run fix"}]}`;
      const existingSettings = `{"hooks":{"Stop":[${userHook}]}}`;

      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingSettings)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {}),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const hooks = createHooks("codebuddy", "npm");
      await hooks.update();

      expect(mockWriteFile).toHaveBeenCalledTimes(1);
      const [hooksWrite] = mockWriteFile.mock.calls;
      const merged = JSON.parse(hooksWrite[1]);
      expect(merged.hooks.Stop).toEqual([JSON.parse(userHook)]);
      expect(merged.hooks.PostToolUse).toHaveLength(1);
      expect(merged.hooks.PostToolUse[0].hooks[0].command).toBe(
        npmBiomeCommand
      );
    });

    for (const outdatedCommand of outdatedCommands) {
      test(`update upgrades an outdated hook command (${outdatedCommand})`, async () => {
        const existingSettings = `{"hooks":{"PostToolUse":[{"matcher":"Write|Edit","hooks":[{"type":"command","timeout":20,"command":"${outdatedCommand}"}]}]}}`;

        const mockWriteFile = mock((_path: string, _content: string) =>
          Promise.resolve()
        );

        mock.module("node:fs/promises", () => ({
          access: mock(() => Promise.resolve()),
          mkdir: mock(() => Promise.resolve()),
          readFile: mock(() => Promise.resolve(existingSettings)),
          writeFile: mockWriteFile,
        }));

        mock.module("node:fs", () => ({
          accessSync: mock(() => {}),
          existsSync: mock(() => false),
          readFileSync: mock(() => "{}"),
        }));

        const hooks = createHooks("codebuddy", "npm");
        await hooks.update();

        expect(mockWriteFile).toHaveBeenCalledTimes(1);
        const [hooksWrite] = mockWriteFile.mock.calls;
        expect(hooksWrite[0]).toBe(".codebuddy/settings.json");

        const upgraded = JSON.parse(hooksWrite[1]);
        expect(upgraded.hooks.PostToolUse).toHaveLength(1);
        expect(upgraded.hooks.PostToolUse[0].hooks[0]).toEqual({
          command: npmBiomeCommand,
          timeout: 20,
          type: "command",
        });
      });
    }
  });

  describe("claude hooks", () => {
    test("create runs nub exec for nub projects", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      const hooks = createHooks("claude", "nub");
      await hooks.create();

      const [writeCall] = mockWriteFile.mock.calls;
      const content = JSON.parse(writeCall[1]);
      expect(content.hooks.PostToolUse[0].hooks[0].command).toBe(
        "nub exec ultracite fix --skip=correctness/noUnusedImports --hook"
      );
    });

    test("create runs aube exec for aube projects", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      const hooks = createHooks("claude", "aube");
      await hooks.create();

      const [writeCall] = mockWriteFile.mock.calls;
      const content = JSON.parse(writeCall[1]);
      expect(content.hooks.PostToolUse[0].hooks[0].command).toBe(
        "aube exec ultracite fix --skip=correctness/noUnusedImports --hook"
      );
    });

    test("create runs upm exec for upm projects", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      const hooks = createHooks("claude", "upm");
      await hooks.create();

      const [writeCall] = mockWriteFile.mock.calls;
      const content = JSON.parse(writeCall[1]);
      expect(content.hooks.PostToolUse[0].hooks[0].command).toBe(
        "upm exec ultracite fix --skip=correctness/noUnusedImports --hook"
      );
    });

    test("create writes .claude/settings.json with correct structure", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      const hooks = createHooks("claude", "npm");
      await hooks.create();

      const [writeCall] = mockWriteFile.mock.calls;
      expect(writeCall[0]).toBe(".claude/settings.json");

      const content = JSON.parse(writeCall[1]);
      expect(content.hooks.PostToolUse).toHaveLength(1);
      expect(content.hooks.PostToolUse[0].matcher).toBe("Write|Edit");
      expect(content.hooks.PostToolUse[0].hooks[0].type).toBe("command");
      expect(content.hooks.PostToolUse[0].hooks[0].command).toBe(
        npmBiomeCommand
      );
    });

    test("update merges hooks into existing settings when ultracite not present", async () => {
      const existingSettings = '{"model": "claude-3-5-sonnet"}';

      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingSettings)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {}),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const hooks = createHooks("claude", "npm");
      await hooks.update();

      expect(mockWriteFile).toHaveBeenCalled();
      const [hooksWrite] = mockWriteFile.mock.calls;
      expect(hooksWrite[0]).toBe(".claude/settings.json");

      const merged = JSON.parse(hooksWrite[1]);
      expect(merged.model).toBe("claude-3-5-sonnet");
      expect(merged.hooks.PostToolUse).toHaveLength(1);
    });

    test("update skips when ultracite hook already exists in settings", async () => {
      const existingSettings = `{"hooks":{"PostToolUse":[{"matcher":"Write|Edit","hooks":[{"type":"command","command":"${npmBiomeCommand}"}]}]}}`;

      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        mkdir: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingSettings)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {}),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const hooks = createHooks("claude", "npm");
      await hooks.update();

      expect(mockWriteFile).not.toHaveBeenCalled();
    });
  });

  describe("regressions", () => {
    test("adds the hook when ultracite is only mentioned outside a hook", async () => {
      const written = await runUpdate(
        "claude",
        '{"permissions":{"allow":["Bash(npx ultracite check)"]}}'
      );

      expect(written.permissions.allow).toEqual(["Bash(npx ultracite check)"]);
      expect(claudeCommands(written)).toEqual([npmBiomeCommand]);
    });

    for (const [packageManager, legacy, current] of [
      [
        "pnpm",
        "pnpm fix --skip=correctness/noUnusedImports",
        "pnpm exec ultracite fix --skip=correctness/noUnusedImports --hook",
      ],
      [
        "bun",
        "bun fix --skip=correctness/noUnusedImports",
        "bunx ultracite fix --skip=correctness/noUnusedImports --hook",
      ],
      [
        "npm",
        "npm run fix --skip=correctness/noUnusedImports",
        npmBiomeCommand,
      ],
    ] as const) {
      test(`upgrades a hook written before 7.8.3 (${legacy})`, async () => {
        const written = await runUpdate(
          "claude",
          `{"hooks":{"PostToolUse":[{"matcher":"Write|Edit","hooks":[{"type":"command","command":"${legacy}"}]}]}}`,
          packageManager
        );

        expect(claudeCommands(written)).toEqual([current]);
      });
    }

    test("moves a Cursor hook written before 7.3 to the current event", async () => {
      const written = await runUpdate(
        "cursor",
        '{"version":1,"hooks":{"afterFileEdit":[{"command":"npx ultracite fix"}]}}'
      );

      expect(Object.keys(written.hooks)).toEqual(["postToolUse"]);
      expect(written.hooks.postToolUse).toHaveLength(1);
      expect(written.hooks.postToolUse[0].command).toBe(npmBiomeCommand);
    });

    test("moves a Copilot hook from the old format instead of running it twice", async () => {
      const written = await runUpdate(
        "copilot",
        `{"hooks":{"PostToolUse":[{"type":"command","command":"npm run fix -- --skip=correctness/noUnusedImports"},{"type":"command","command":"echo mine"}]}}`
      );

      expect(written).toEqual({
        hooks: {
          PostToolUse: [{ command: "echo mine", type: "command" }],
          postToolUse: [{ command: npmBiomeCommand, type: "command" }],
        },
        version: 1,
      });
    });

    test("drops the old Copilot event entirely when only ultracite used it", async () => {
      const written = await runUpdate(
        "copilot",
        `{"hooks":{"PostToolUse":[{"type":"command","command":"${npmBiomeCommand}"}]}}`
      );

      expect(written).toEqual({
        hooks: {
          postToolUse: [{ command: npmBiomeCommand, type: "command" }],
        },
        version: 1,
      });
    });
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
  test("refuses before creating the hook's directory", async () => {
    const mkdirSync = mockEscapingDirectory(".cursor");

    try {
      await expect(createHooks("cursor", "npm").create()).rejects.toThrow(
        "Refusing to write"
      );
      expect(mkdirSync).not.toHaveBeenCalled();
    } finally {
      restoreFileSystemMock();
    }
  });
});

// A project whose files start as `initial` and change as they're written and
// removed. Returns the files afterwards and the paths removed.
const runInProject = async (
  hook: "codex" | "deepagents" | "devin" | "grok",
  initial: Record<string, string>
) => {
  const files = { ...initial };
  const removed = new Set<string>();

  mock.module("node:fs/promises", () => ({
    access: mock((path: string) =>
      path in files ? Promise.resolve() : Promise.reject(new Error("ENOENT"))
    ),
    mkdir: mock(() => Promise.resolve()),
    readFile: mock((path: string) =>
      path in files
        ? Promise.resolve(files[path])
        : Promise.reject(new Error("ENOENT"))
    ),
    rm: mock((path: string) => {
      removed.add(path);
      Reflect.deleteProperty(files, path);

      return Promise.resolve();
    }),
    writeFile: mock((path: string, content: string) => {
      files[path] = content;

      return Promise.resolve();
    }),
  }));
  mockFileSystem(files);

  try {
    const hooks = createHooks(hook, "npm", "oxlint");
    await (hooks.exists() ? hooks.update() : hooks.create());
  } finally {
    restoreFileSystemMock();
  }

  return { files, removed };
};

const windsurfHook = (command: string) =>
  JSON.stringify({
    hooks: { post_write_code: [{ command, show_output: true }] },
  });

describe("devin desktop (formerly Windsurf) hooks", () => {
  test("go in .devin/hooks.v1.json in Claude Code's format, for Devin Local", async () => {
    const { files } = await runInProject("devin", {});

    expect(JSON.parse(files[".devin/hooks.v1.json"] ?? "{}")).toEqual({
      PostToolUse: [
        {
          hooks: [{ command: "npx ultracite fix --hook", type: "command" }],
          matcher: "^(write|edit|apply_patch)$",
        },
      ],
    });
    expect(files[".devin/hooks.json"]).toBeUndefined();
    expect(files[".windsurf/hooks.json"]).toBeUndefined();
  });

  test("take Cascade's hook out of .devin/hooks.json and .windsurf/hooks.json, removing them once empty", async () => {
    const { files, removed } = await runInProject("devin", {
      ".devin/hooks.json": windsurfHook("npx ultracite fix --hook"),
      ".windsurf/hooks.json": windsurfHook("npm run fix -- --hook"),
    });

    expect(removed.has(".devin/hooks.json")).toBe(true);
    expect(removed.has(".windsurf/hooks.json")).toBe(true);
    expect(files[".devin/hooks.v1.json"]).toContain("npx ultracite fix --hook");
  });

  test("leave the user's own hooks in .devin/hooks.json, which Devin Desktop still reads", async () => {
    const { files, removed } = await runInProject("devin", {
      ".devin/hooks.json": JSON.stringify({
        hooks: {
          post_setup_worktree: [{ command: "npm install" }],
          post_write_code: [
            { command: "./notify.sh" },
            { command: "npx ultracite fix --hook", show_output: true },
          ],
        },
      }),
    });

    expect(removed.has(".devin/hooks.json")).toBe(false);
    expect(JSON.parse(files[".devin/hooks.json"] ?? "{}")).toEqual({
      hooks: {
        post_setup_worktree: [{ command: "npm install" }],
        post_write_code: [{ command: "./notify.sh" }],
      },
    });
    // Nothing in the old format is copied into the new file.
    expect(
      Object.keys(JSON.parse(files[".devin/hooks.v1.json"] ?? "{}"))
    ).toEqual(["PostToolUse"]);
  });
});

describe("grok build hooks", () => {
  test("go in .grok/hooks/ultracite.json in Claude Code's format", async () => {
    const { files } = await runInProject("grok", {});

    expect(JSON.parse(files[".grok/hooks/ultracite.json"] ?? "{}")).toEqual({
      hooks: {
        PostToolUse: [
          {
            hooks: [
              {
                command: "npx ultracite fix --hook",
                timeout: 30,
                type: "command",
              },
            ],
            matcher: "Write|Edit",
          },
        ],
      },
    });
  });
});

describe("deep agents hooks", () => {
  test("go in .deepagents/hooks.json in Claude Code's format", async () => {
    const { files } = await runInProject("deepagents", {});

    expect(JSON.parse(files[".deepagents/hooks.json"] ?? "{}")).toEqual({
      hooks: {
        PostToolUse: [
          {
            hooks: [{ command: "npx ultracite fix --hook", type: "command" }],
            matcher: "Write|Edit",
          },
        ],
      },
    });
  });
});

describe("codex hooks", () => {
  test("go in .codex/hooks.json, matching Codex's apply_patch tool", async () => {
    const { files } = await runInProject("codex", {});

    expect(JSON.parse(files[".codex/hooks.json"] ?? "{}")).toEqual({
      hooks: {
        PostToolUse: [
          {
            hooks: [{ command: "npx ultracite fix --hook", type: "command" }],
            matcher: "apply_patch",
          },
        ],
      },
    });
  });

  test("keep the project's own Codex hooks", async () => {
    const ownHook = {
      hooks: [{ command: "./check-bash.sh", type: "command" }],
      matcher: "Bash",
    };

    const { files } = await runInProject("codex", {
      ".codex/hooks.json": JSON.stringify({
        hooks: { PostToolUse: [ownHook], PreToolUse: [ownHook] },
      }),
    });

    const codex = JSON.parse(files[".codex/hooks.json"] ?? "{}");
    expect(codex.hooks.PreToolUse).toEqual([ownHook]);
    expect(codex.hooks.PostToolUse).toEqual([
      ownHook,
      {
        hooks: [{ command: "npx ultracite fix --hook", type: "command" }],
        matcher: "apply_patch",
      },
    ]);
  });
});
