import {
  afterAll,
  afterEach,
  describe,
  expect,
  mock,
  spyOn,
  test,
} from "bun:test";
import path from "node:path";
import process from "node:process";

import { log } from "@clack/prompts";

import type { AgentAdapter } from "../src/agent-fix/agents";
import * as runAgentModule from "../src/agent-fix/run-agent";
import { findSonarNames } from "../src/agent-fix/sonarjs";
import { fix, HOOK_FEEDBACK_EXIT_CODE } from "../src/commands/fix";
import { resetBunCapabilityCache } from "../src/linters/bun";
import { LinterExitError, STYLELINT_MISSING_MESSAGE } from "../src/run-command";
import type { SpawnSyncOptions } from "../src/spawn-sync";
import type { Linter } from "../src/utils";
import { mockFileSystem, restoreFileSystemMock } from "./mock-fs";

// mock.restore() does not undo mock.module(), and namespace imports are live
// views that would reflect the mock. Copy the real exports at load time so
// afterAll can re-install them and keep the mock from leaking into other files.
const realRunAgent = {
  AGENT_TIMEOUT_MS: runAgentModule.AGENT_TIMEOUT_MS,
  runAgent: runAgentModule.runAgent,
};

let oxlintPassSpawn = mock(
  (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({})
);

// Oxlint returns each of `passes` in turn (the last one from then on), and
// oxfmt succeeds.
const mockOxlintPasses = (
  passes: { signal?: string; status: number | null; stdout?: string }[]
) => {
  let pass = 0;

  oxlintPassSpawn = mock(
    (cmd: string, _args: string[], _opts: SpawnSyncOptions) => {
      if (cmd !== "oxlint") {
        return { status: 0 };
      }

      const result = passes[Math.min(pass, passes.length - 1)];
      pass += 1;

      return result ?? { status: 0 };
    }
  );

  mock.module("../src/spawn-sync", () => ({ spawnSync: oxlintPassSpawn }));
  mock.module("../src/utils", () => ({
    detectLinter: mock(() => "oxlint"),
  }));

  return oxlintPassSpawn;
};

const spawnedCommands = (): string[] =>
  oxlintPassSpawn.mock.calls.map((call) => call[0]);

describe("fix", () => {
  afterEach(() => {
    mock.restore();
  });

  test("runs biome check with --write flag", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "biome"),
    }));

    fix([]);

    expect(mockSpawn).toHaveBeenCalled();
    const [callArgs] = mockSpawn.mock.calls;
    expect(callArgs[0]).toBe("biome");
    expect(callArgs[1]).toContain("check");
    expect(callArgs[1]).toContain("--write");
    expect(callArgs[1]).toContain("--no-errors-on-unmatched");
    expect(callArgs[1]).toContain("./");
  });

  test("runs biome fix with specific files", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "biome"),
    }));

    fix(["src/index.ts", "src/test.ts"]);

    expect(mockSpawn).toHaveBeenCalled();
    const [callArgs] = mockSpawn.mock.calls;
    expect(callArgs[1]).toContain("src/index.ts");
    expect(callArgs[1]).toContain("src/test.ts");
  });

  test("passes through --unsafe option to biome", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "biome"),
    }));

    fix([], ["--unsafe"]);

    expect(mockSpawn).toHaveBeenCalled();
    const [callArgs] = mockSpawn.mock.calls;
    expect(callArgs[1]).toContain("--unsafe");
  });

  test("does not include --unsafe when passthrough is empty", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "biome"),
    }));

    fix([], []);

    expect(mockSpawn).toHaveBeenCalled();
    const [callArgs] = mockSpawn.mock.calls;
    expect(callArgs[1]).not.toContain("--unsafe");
  });

  test("handles files with special characters", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "biome"),
    }));

    fix(["src/my file.ts"]);

    expect(mockSpawn).toHaveBeenCalled();
    const [callArgs] = mockSpawn.mock.calls;
    expect(callArgs[1]).toContain("src/my file.ts");
  });

  test("passes absolute Next.js route-group paths through without quoting", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    const routeGroupFile =
      "/abs/path/apps/app/src/app/(app)/dashboard/page.tsx";

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "biome"),
    }));

    fix([routeGroupFile]);

    expect(mockSpawn).toHaveBeenCalled();
    const [callArgs] = mockSpawn.mock.calls;
    expect(callArgs[1]).toContain(routeGroupFile);
  });

  test("prefixes hyphen-starting file paths before linter delegation", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "biome"),
    }));

    fix(["--config=evil.mjs"]);

    expect(mockSpawn).toHaveBeenCalled();
    const [callArgs] = mockSpawn.mock.calls;
    expect(callArgs[1]).toContain("./--config=evil.mjs");
    expect(callArgs[1]).not.toContain("--config=evil.mjs");
  });

  test("throws LinterExitError when biome fix finds errors", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 1,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "biome"),
    }));

    expect(() => fix([])).toThrow("Biome exited with code 1");
  });

  test("exits when spawn returns error", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        error: new Error("spawn failed"),
        status: null,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "biome"),
    }));

    expect(() => fix([])).toThrow("Failed to run Biome: spawn failed");
  });

  test("throws when no linter configuration found", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => null),
    }));

    expect(() => fix([])).toThrow("No linter configuration found");
  });

  test("drops --unsafe for ESLint, which has no unsafe fixes", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    const warn = mock((_message: string) => {});
    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "eslint"),
    }));
    mock.module("@clack/prompts", () => ({
      log: { error: mock(), info: mock(), success: mock(), warn },
    }));

    fix([], ["--unsafe", "--max-warnings", "0"]);

    const eslintArgs = mockSpawn.mock.calls.find(
      ([command]) => command === "eslint"
    )?.[1];

    expect(eslintArgs).toEqual(["--fix", "--max-warnings", "0", "."]);
    expect(warn.mock.calls[0]?.[0]).toContain("--unsafe was ignored");
  });

  test("runs eslint fix when linter is eslint (runs eslint, stylelint, prettier)", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "eslint"),
    }));

    fix([]);

    expect(mockSpawn).toHaveBeenCalledTimes(3);
    const [eslintCall, stylelintCall, prettierCall] = mockSpawn.mock.calls;
    expect(eslintCall[0]).toBe("eslint");
    expect(eslintCall[1]).toContain("--fix");
    expect(stylelintCall[0]).toBe("stylelint");
    expect(stylelintCall[1]).toContain("--fix");
    expect(prettierCall[0]).toBe("prettier");
    expect(prettierCall[1]).toContain("--write");
    expect(prettierCall[1]).toContain("--ignore-unknown");
  });

  test("runs eslint fix with specific files", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "eslint"),
    }));

    fix(["src/index.ts"]);

    // stylelint is skipped because no CSS-like targets remain after filtering
    expect(mockSpawn).toHaveBeenCalledTimes(2);
    const [eslintCall] = mockSpawn.mock.calls;
    expect(eslintCall[1]).toContain("src/index.ts");
  });

  test("eslint fix scopes stylelint to style files and directories", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "eslint"),
    }));

    fix(["src/styles.css", "src/index.ts", "lib"]);

    expect(mockSpawn).toHaveBeenCalledTimes(3);
    const [eslintCall, stylelintCall, prettierCall] = mockSpawn.mock.calls;
    expect(eslintCall[0]).toBe("eslint");
    expect(stylelintCall[0]).toBe("stylelint");
    expect(prettierCall[0]).toBe("prettier");
    expect(stylelintCall[1]).toContain("--fix");
    expect(stylelintCall[1]).toContain("--allow-empty-input");
    expect(stylelintCall[1]).toContain("src/styles.css");
    expect(stylelintCall[1]).toContain("lib/**/*.{css,scss,less}");
    expect(stylelintCall[1]).not.toContain("src/index.ts");
  });

  test("eslint fix throws LinterExitError when eslint fails", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 1,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "eslint"),
    }));

    expect(() => fix([])).toThrow("ESLint exited with code 1");
    expect(mockSpawn).toHaveBeenCalledTimes(3);
  });

  test("eslint fix still runs stylelint and prettier when eslint exits non-zero", () => {
    const mockSpawn = mock(
      (cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: cmd === "eslint" ? 1 : 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "eslint"),
    }));

    expect(() => fix([])).toThrow("ESLint exited with code 1");
    expect(mockSpawn).toHaveBeenCalledTimes(3);
    const commands = mockSpawn.mock.calls.map((call) => call[0]);
    expect(commands).toEqual(["eslint", "stylelint", "prettier"]);
  });

  test("eslint fix throws on eslint spawn error when it is the first step", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        error: new Error("eslint spawn failed"),
        status: null,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "eslint"),
    }));

    expect(() => fix([])).toThrow("Failed to run ESLint: eslint spawn failed");
  });

  test("eslint fix throws on prettier spawn error", () => {
    const mockSpawn = mock(
      (cmd: string, _args: string[], _opts: SpawnSyncOptions) => {
        if (cmd === "prettier") {
          return {
            error: new Error("prettier spawn failed"),
            status: null,
          };
        }

        return { status: 0 };
      }
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "eslint"),
    }));

    expect(() => fix([])).toThrow(
      "Failed to run Prettier: prettier spawn failed"
    );
  });

  test("eslint fix throws on stylelint spawn error", () => {
    const mockSpawn = mock(
      (cmd: string, _args: string[], _opts: SpawnSyncOptions) => {
        if (cmd === "stylelint") {
          return {
            error: new Error("stylelint spawn failed"),
            status: null,
          };
        }

        return { status: 0 };
      }
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "eslint"),
    }));

    expect(() => fix([])).toThrow(
      "Failed to run Stylelint: stylelint spawn failed"
    );
  });

  test("skips Stylelint with a warning when it isn't installed", () => {
    const mockSpawn = mock(
      (cmd: string, _args: string[], _opts: SpawnSyncOptions) =>
        cmd === "stylelint"
          ? {
              error: new Error("Command failed with ENOENT: stylelint"),
              errorCode: "ENOENT",
              status: null,
            }
          : { status: 0 }
    );

    const warn = spyOn(log, "warn").mockImplementation(() => {});

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "eslint"),
    }));

    expect(() => fix([])).not.toThrow();
    expect(warn).toHaveBeenCalledWith(STYLELINT_MISSING_MESSAGE);
  });

  // The agent reads a hook's stdout, as JSON in some.
  test("prints no warnings in a hook that reports to the agent", () => {
    const warn = spyOn(log, "warn").mockImplementation(() => {});
    warn.mockClear();

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock((cmd: string) =>
        cmd === "stylelint"
          ? { errorCode: "ENOENT", status: null }
          : { status: 0 }
      ),
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "eslint"),
    }));

    fix(["src/a.css"], ["--unsafe"], { report: "context" });
    expect(warn).not.toHaveBeenCalled();
  });

  test("fails when Stylelint exits non-zero", () => {
    const mockSpawn = mock(
      (cmd: string, _args: string[], _opts: SpawnSyncOptions) =>
        cmd === "stylelint" ? { status: 2 } : { status: 0 }
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "eslint"),
    }));

    expect(() => fix([])).toThrow("Stylelint exited with code 2");
  });

  test("runs oxlint fix when linter is oxlint (runs oxlint, oxfmt)", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "oxlint"),
    }));

    fix([]);

    expect(mockSpawn).toHaveBeenCalledTimes(2);
    const [oxlintCall, oxfmtCall] = mockSpawn.mock.calls;
    expect(oxlintCall[0]).toBe("oxlint");
    expect(oxlintCall[1]).toContain("--fix");
    expect(oxfmtCall[0]).toBe("oxfmt");
    expect(oxfmtCall[1]).toContain("--write");
  });

  test("runs oxlint fix with specific files", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "oxlint"),
    }));

    fix(["src/index.ts"]);

    expect(mockSpawn).toHaveBeenCalledTimes(2);
    const [oxlintCall, oxfmtCall] = mockSpawn.mock.calls;
    expect(oxlintCall[1]).toContain("src/index.ts");
    expect(oxfmtCall[1]).toContain("src/index.ts");
    expect(oxfmtCall[1]).toContain("--no-error-on-unmatched-pattern");
  });

  test("skips oxlint for a file it does not lint and still runs oxfmt", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "oxlint"),
    }));

    fix(["package.json"]);

    expect(mockSpawn).toHaveBeenCalledTimes(1);
    const [oxfmtCall] = mockSpawn.mock.calls;
    expect(oxfmtCall[0]).toBe("oxfmt");
    expect(oxfmtCall[1]).toContain("package.json");
  });

  test("oxlint fix throws on oxlint spawn error when it is the first step", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        error: new Error("oxlint spawn failed"),
        status: null,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "oxlint"),
    }));

    expect(() => fix([])).toThrow("Failed to run Oxlint: oxlint spawn failed");
  });

  test("oxlint fix throws on oxfmt spawn error", () => {
    const mockSpawn = mock(
      (cmd: string, _args: string[], _opts: SpawnSyncOptions) => {
        if (cmd === "oxfmt") {
          return {
            error: new Error("oxfmt spawn failed"),
            status: null,
          };
        }

        return { status: 0 };
      }
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "oxlint"),
    }));

    expect(() => fix([])).toThrow("Failed to run oxfmt: oxfmt spawn failed");
    expect(mockSpawn).toHaveBeenCalledTimes(2);
  });

  test("oxlint fix throws LinterExitError on failure", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 1,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "oxlint"),
    }));

    // Oxlint's failure is the one thrown, though oxfmt failed before the
    // check pass ran.
    expect(() => fix([])).toThrow("Oxlint exited with code 1");
    // Two fixing Oxlint passes, since both reported, oxfmt, then the check.
    expect(mockSpawn.mock.calls.map((call) => call[0])).toEqual([
      "oxlint",
      "oxlint",
      "oxfmt",
      "oxlint",
    ]);
  });

  test("oxlint fix still runs oxfmt when oxlint exits non-zero", () => {
    const mockSpawn = mock(
      (cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: cmd === "oxlint" ? 1 : 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "oxlint"),
    }));

    expect(() => fix([])).toThrow("Oxlint exited with code 1");
    expect(mockSpawn.mock.calls.map((call) => call[0])).toEqual([
      "oxlint",
      "oxlint",
      "oxfmt",
      "oxlint",
    ]);
  });

  test("fails with oxfmt's exit code when Oxlint has nothing left to report", () => {
    for (const passes of [
      [{ status: 0 }],
      [{ status: 1 }, { status: 0 }],
      [{ status: 1 }, { status: 1 }, { status: 0 }],
    ]) {
      let pass = 0;

      const mockSpawn = mock(
        (cmd: string, _args: string[], _opts: SpawnSyncOptions) => {
          if (cmd !== "oxlint") {
            return { status: 2 };
          }

          pass += 1;

          return passes[pass - 1] ?? { status: 0 };
        }
      );

      mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));
      mock.module("../src/utils", () => ({
        detectLinter: mock(() => "oxlint"),
      }));

      expect(() => fix(["src/a.ts"])).toThrow("oxfmt exited with code 2");
      expect(pass).toBe(passes.length);
    }
  });

  test("runs one Oxlint pass when it reports nothing, and prints what it printed", () => {
    const summary =
      "Found 0 warnings and 0 errors.\nFinished in 20ms on 1 file with 418 rules using 10 threads.";

    mockOxlintPasses([{ status: 0, stdout: summary }]);
    const write = spyOn(process.stdout, "write").mockImplementation(() => true);

    try {
      fix(["src/a.ts"]);

      expect(spawnedCommands()).toEqual(["oxlint", "oxfmt"]);
      expect(write.mock.calls).toEqual([[`${summary}\n`]]);
    } finally {
      write.mockRestore();
    }
  });

  test("runs a second Oxlint pass when the first reports, and returns the second's result", () => {
    const summary = "Found 0 warnings and 0 errors.";

    const mockSpawn = mockOxlintPasses([
      { status: 1, stdout: "src/a.ts:1:1: error stale" },
      { status: 0, stdout: summary },
    ]);

    const write = spyOn(process.stdout, "write").mockImplementation(() => true);

    try {
      // The first pass exited 1; the second, clean, is the result.
      expect(() => fix(["src/a.ts"])).not.toThrow();

      expect(spawnedCommands()).toEqual(["oxlint", "oxlint", "oxfmt"]);

      // Both passes are captured. The first's stale report is never
      // printed, the second's clean summary is, and the formatter comes
      // after both.
      const [first, second, oxfmt] = mockSpawn.mock.calls;
      expect(first[2].stdio).toBe("pipe");
      expect(second[2].stdio).toBe("pipe");
      expect(second[1]).toEqual(first[1]);
      expect(oxfmt[2].stdio).toBe("inherit");
      expect(write.mock.calls).toEqual([[`${summary}\n`]]);
    } finally {
      write.mockRestore();
    }
  });

  test("checks once more, after oxfmt, when the second Oxlint pass still reports", () => {
    const mockSpawn = mockOxlintPasses([
      { status: 1, stdout: "src/a.ts:1:1: error stale" },
      { status: 1, stdout: "src/a.ts:2:1: error stale too" },
      { status: 0 },
    ]);

    const write = spyOn(process.stdout, "write").mockImplementation(() => true);

    try {
      // Both fixing passes exited 1; the check pass, clean, is the result.
      expect(() => fix(["src/a.ts"])).not.toThrow();

      expect(spawnedCommands()).toEqual([
        "oxlint",
        "oxlint",
        "oxfmt",
        "oxlint",
      ]);

      // Neither fixing pass is printed; the check pass prints for itself.
      const [first, second, , check] = mockSpawn.mock.calls;
      expect(first[2].stdio).toBe("pipe");
      expect(second[2].stdio).toBe("pipe");
      expect(check[2].stdio).toBe("inherit");
      expect(check[1]).toEqual(["src/a.ts"]);
      expect(write).not.toHaveBeenCalled();
    } finally {
      write.mockRestore();
    }
  });

  test("takes a JSON report with no diagnostics as a clean pass", () => {
    const report =
      '{ "diagnostics": [],\n  "number_of_files": 1,\n  "number_of_rules": 539\n}';

    mockOxlintPasses([{ status: 0, stdout: report }]);

    fix(["src/a.ts"], ["-f", "json"]);

    expect(spawnedCommands()).toEqual(["oxlint", "oxfmt"]);
  });

  test("runs the second pass for a JSON report that has diagnostics", () => {
    const report =
      '{ "diagnostics": [{ "message": "x", "severity": "warning" }] }';

    mockOxlintPasses([
      { status: 0, stdout: report },
      { status: 0, stdout: '{ "diagnostics": [] }' },
    ]);

    fix(["src/a.ts"], ["-f", "json"]);

    expect(spawnedCommands()).toEqual(["oxlint", "oxlint", "oxfmt"]);
  });

  test("fails with the check pass's exit code, not a fixing pass's", () => {
    mockOxlintPasses([{ status: 1 }, { status: 1 }, { status: 3 }]);

    expect(() => fix(["src/a.ts"])).toThrow("Oxlint exited with code 3");
    expect(spawnedCommands()).toEqual(["oxlint", "oxlint", "oxfmt", "oxlint"]);
  });

  test("keeps the fix flags out of the check pass and the passthrough flags in", () => {
    const mockSpawn = mockOxlintPasses([
      { status: 1 },
      { status: 1 },
      { status: 0 },
    ]);

    fix(
      ["src/a.ts", "src/b.ts"],
      ["--unsafe", "--fix-suggestions", "--type-aware", "-f", "json"]
    );

    const [first, second, oxfmt, check] = mockSpawn.mock.calls;

    expect(first[1]).toEqual([
      "--fix-dangerously",
      "--fix-suggestions",
      "--type-aware",
      "-f",
      "json",
      "src/a.ts",
      "src/b.ts",
    ]);
    expect(second[1]).toEqual(first[1]);
    expect(oxfmt[0]).toBe("oxfmt");
    expect(check[1]).toEqual([
      "--type-aware",
      "-f",
      "json",
      "src/a.ts",
      "src/b.ts",
    ]);
  });

  test("checks instead of failing when the second Oxlint pass was killed", () => {
    mockOxlintPasses([
      { status: 1 },
      { signal: "SIGTERM", status: null },
      { status: 1 },
    ]);

    expect(() => fix(["src/a.ts"])).toThrow("Oxlint exited with code 1");
    expect(spawnedCommands()).toEqual(["oxlint", "oxlint", "oxfmt", "oxlint"]);
  });

  test("runs the second Oxlint pass for warnings and for another reporter's output", () => {
    for (const stdout of [
      "src/a.ts:1:1: warning no-console\nFound 1 warning and 0 errors.",
      '<?xml version="1.0" encoding="utf-8"?><checkstyle version="4.3"></checkstyle>',
    ]) {
      mockOxlintPasses([{ status: 0, stdout }, { status: 0 }]);

      fix(["src/a.ts"]);

      expect(spawnedCommands()).toEqual(["oxlint", "oxlint", "oxfmt"]);

      // Still there after the second pass, they are what the check reports.
      mockOxlintPasses([{ status: 0, stdout }]);

      fix(["src/a.ts"]);

      expect(spawnedCommands()).toEqual([
        "oxlint",
        "oxlint",
        "oxfmt",
        "oxlint",
      ]);
    }
  });

  test("carries the passthrough flags over to the second Oxlint pass", () => {
    const mockSpawn = mockOxlintPasses([{ status: 1 }, { status: 0 }]);

    fix(["src/a.ts"], ["--unsafe", "--type-aware"]);

    const [first, second, oxfmt] = mockSpawn.mock.calls;
    expect(first[1]).toEqual(["--fix-dangerously", "--type-aware", "src/a.ts"]);
    expect(second[1]).toEqual(first[1]);
    expect(oxfmt[1]).not.toContain("--type-aware");
  });

  test("runs Oxlint again when the first pass was killed, as when it prints more than can be captured", () => {
    mockOxlintPasses([{ signal: "SIGTERM", status: null }, { status: 0 }]);

    expect(() => fix(["src/a.ts"])).not.toThrow();
    expect(spawnedCommands()).toEqual(["oxlint", "oxlint", "oxfmt"]);
  });

  test("passes through --type-aware flag to oxlint", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "oxlint"),
    }));

    fix([], ["--type-aware"]);

    expect(mockSpawn).toHaveBeenCalledTimes(2);
    const [oxlintCall] = mockSpawn.mock.calls;
    expect(oxlintCall[1]).toContain("--type-aware");
  });

  test("passes through --type-check flag to oxlint", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "oxlint"),
    }));

    fix([], ["--type-check"]);

    expect(mockSpawn).toHaveBeenCalledTimes(2);
    const [oxlintCall] = mockSpawn.mock.calls;
    expect(oxlintCall[1]).toContain("--type-check");
  });

  test("passes through multiple flags to oxlint", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "oxlint"),
    }));

    fix([], ["--type-aware", "--type-check"]);

    expect(mockSpawn).toHaveBeenCalledTimes(2);
    const [oxlintCall] = mockSpawn.mock.calls;
    expect(oxlintCall[1]).toContain("--type-aware");
    expect(oxlintCall[1]).toContain("--type-check");
  });

  test("does not include flags when passthrough is empty", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "oxlint"),
    }));

    fix([], []);

    expect(mockSpawn).toHaveBeenCalledTimes(2);
    const [oxlintCall] = mockSpawn.mock.calls;
    expect(oxlintCall[1]).not.toContain("--type-aware");
    expect(oxlintCall[1]).not.toContain("--type-check");
  });

  test("converts --unsafe to --fix-dangerously for oxlint", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "oxlint"),
    }));

    fix([], ["--unsafe"]);

    expect(mockSpawn).toHaveBeenCalledTimes(2);
    const [oxlintCall] = mockSpawn.mock.calls;
    expect(oxlintCall[1]).toContain("--fix-dangerously");
    expect(oxlintCall[1]).not.toContain("--unsafe");
  });

  test("oxlint fix still runs oxlint when oxfmt exits non-zero", () => {
    const mockSpawn = mock(
      (cmd: string, _args: string[], _opts: SpawnSyncOptions) => {
        if (cmd === "oxfmt") {
          return { status: 1 };
        }

        return { status: 0 };
      }
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "oxlint"),
    }));

    expect(() => fix([])).toThrow("oxfmt exited with code 1");
    expect(mockSpawn).toHaveBeenCalledTimes(2);
    const [oxlintCall] = mockSpawn.mock.calls;
    expect(oxlintCall[0]).toBe("oxlint");
  });

  test("eslint fix still runs eslint and stylelint when prettier exits non-zero", () => {
    const mockSpawn = mock(
      (cmd: string, _args: string[], _opts: SpawnSyncOptions) => {
        if (cmd === "prettier") {
          return { status: 1 };
        }

        return { status: 0 };
      }
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "eslint"),
    }));

    expect(() => fix([])).toThrow("Prettier exited with code 1");
    expect(mockSpawn).toHaveBeenCalledTimes(3);
    const [eslintCall, stylelintCall] = mockSpawn.mock.calls;
    expect(eslintCall[0]).toBe("eslint");
    expect(stylelintCall[0]).toBe("stylelint");
  });

  test("keeps bare biome resolution with shell disabled for Windows compatibility", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "biome"),
    }));

    fix(["src/my file.ts"]);

    // Shell interpretation is disabled inside the spawn-sync adapter (see
    // spawn-sync.test.ts), so a spaced filename must survive as one argument.
    const [firstCall] = mockSpawn.mock.calls;
    const [command, args] = firstCall;
    expect(command).toBe("biome");
    expect(args).toContain("src/my file.ts");
  });

  // A hook written for Bun runs `ultracite fix --staged`. With another
  // linter's config beside Bun's, that linter runs instead: it exits on the
  // flag, and its formatter, which is never given it, rewrites every file in
  // the project. So nothing may run.
  test.each([
    ["oxlint", "--staged", "Oxlint and Oxfmt can't pick files with --staged"],
    ["oxlint", "--changed", "Oxlint and Oxfmt can't pick files with --changed"],
    [
      "eslint",
      "--changed=origin/main",
      "ESLint and Prettier can't pick files with --changed,",
    ],
  ])("refuses %s %s before any tool runs", (linter, flag, message) => {
    const mockSpawn = mock(() => ({ status: 0 }));

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => linter),
    }));

    expect(() => fix([], [flag])).toThrow(message);
    expect(() => fix([], [flag], { agent: "claude" })).toThrow(message);
    expect(mockSpawn).not.toHaveBeenCalled();
  });

  // Biome picks the files itself, as Bun's tools do.
  test("passes --staged on to Biome", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "biome"),
    }));

    fix([], ["--staged"]);

    expect(mockSpawn.mock.calls.map(([cmd, args]) => [cmd, ...args])).toEqual([
      [
        "biome",
        "check",
        "--write",
        "--no-errors-on-unmatched",
        "--staged",
        "./",
      ],
    ]);
  });

  // A biome.jsonc extending ultracite, with no ultracite in node_modules: Biome
  // would fail here with an opaque "module not found", so we stop first.
  test("fails before running biome when its extends cannot be resolved", () => {
    const mockSpawn = mock(() => ({ status: 0 }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "biome"),
    }));
    mockFileSystem({
      [path.join(process.cwd(), "biome.jsonc")]:
        '{"extends": ["ultracite/biome/core"]}',
    });

    try {
      expect(() => fix([])).toThrow(/could not be resolved/u);
      expect(mockSpawn).not.toHaveBeenCalled();
    } finally {
      restoreFileSystemMock();
    }
  });
});

const oxlintDiagnostics = JSON.stringify({
  diagnostics: [
    {
      code: "eslint(no-eval)",
      filename: "src/bad.ts",
      help: "Avoid eval().",
      labels: [{ span: { column: 13, line: 4 } }],
      message: "eval can be harmful.",
      severity: "error",
    },
  ],
});

const oxlintReport = (entries: [file: string, code: string][]): string =>
  JSON.stringify({
    diagnostics: entries.map(([filename, code]) => ({
      code,
      filename,
      labels: [{ span: { column: 1, line: 1 } }],
      message: `${code} message`,
      severity: "error",
    })),
  });

const mockAgentEnvironment = ({
  agentOk = true,
  agentOutputs = [],
  configs = {},
  files = ["src/bad.ts"],
  linter = "oxlint",
  oxlintOutputs,
}: {
  agentOk?: boolean;
  /** The agent's final message on each run; empty once these run out. */
  agentOutputs?: string[];
  configs?: Record<string, string>;
  files?: string[];
  linter?: Linter;
  oxlintOutputs: string[];
}) => {
  let collectCalls = 0;

  const mockSpawn = mock((cmd: string, args: string[]) => {
    if (cmd === "claude" || cmd === "codex") {
      return { status: 0, stdout: "2.0.0" };
    }

    // Each pass runs oxlint twice: a fix pass whose output is discarded and
    // a report-only pass whose JSON feeds the agent. Outputs map to the latter.
    if (cmd === "oxlint" && args.includes("-f")) {
      const stdout =
        oxlintOutputs[Math.min(collectCalls, oxlintOutputs.length - 1)];

      collectCalls += 1;

      return { status: 0, stdout };
    }

    return { status: 0, stdout: "" };
  });

  const mockRunAgent = mock((_adapter: AgentAdapter, _prompt: string) =>
    Promise.resolve({
      ok: agentOk,
      output: agentOutputs[mockRunAgent.mock.calls.length - 1] ?? "",
      stderr: "",
      timedOut: false,
    })
  );

  mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));
  mock.module("../src/utils", () => ({
    detectLinter: mock(() => linter),
  }));
  mock.module("../src/agent-fix/run-agent", () => ({
    AGENT_TIMEOUT_MS: 600_000,
    runAgent: mockRunAgent,
  }));
  // The summary goes through @clack/prompts, which other test files replace
  // for the whole run, so it's captured here instead of read from stdout.
  const outro = mock((_message: string) => {});

  mock.module("@clack/prompts", () => ({
    intro: mock(),
    log,
    outro,
    spinner: () => ({ start: mock(), stop: mock() }),
  }));

  // Verification checks the file still exists before re-linting it.
  mockFileSystem({
    ...Object.fromEntries(files.map((file) => [file, ""])),
    ...configs,
  });

  return { mockRunAgent, mockSpawn, outro };
};

const selectedJsPluginConfig = (
  name: string
) => `import { selectJsPlugins } from "ultracite/oxlint/js-plugins";
const jsPlugins = selectJsPlugins(["${name}"]);
export default { extends: [jsPlugins] };`;

describe("fix with an agent", () => {
  afterEach(() => {
    mock.restore();
    restoreFileSystemMock();
  });

  afterAll(() => {
    mock.module("../src/agent-fix/run-agent", () => realRunAgent);
  });

  test("runs the agent per file and succeeds when verification clears all issues", async () => {
    const { mockRunAgent, mockSpawn } = mockAgentEnvironment({
      oxlintOutputs: [oxlintDiagnostics, '{"diagnostics":[]}'],
    });

    await fix([], [], { agent: "claude" });

    expect(mockRunAgent).toHaveBeenCalledTimes(1);
    const [agentCall] = mockRunAgent.mock.calls;
    expect(agentCall[0].command).toBe("claude");
    expect(agentCall[1]).toContain("no-eval: eval can be harmful.");
    expect(agentCall[1]).toContain("eval can be harmful.");

    // Version check, then autofix and verify passes of
    // oxlint --fix, oxfmt --write, and a report-only oxlint.
    const commands = mockSpawn.mock.calls.map((call) => call[0]);
    expect(commands).toEqual([
      "claude",
      "oxlint",
      "oxfmt",
      "oxlint",
      "oxlint",
      "oxfmt",
      "oxlint",
    ]);

    const verifyCalls = mockSpawn.mock.calls.slice(4);

    for (const call of verifyCalls) {
      expect(call[1]).toContain("src/bad.ts");
    }
  });

  test("hands files over in path order and skips one an earlier fix cleared", async () => {
    const { mockRunAgent } = mockAgentEnvironment({
      files: ["src/a.ts", "src/z.ts"],
      oxlintOutputs: [
        oxlintReport([
          ["src/z.ts", "eslint(no-eval)"],
          ["src/a.ts", "eslint(no-eval)"],
        ]),
        '{"diagnostics":[]}',
      ],
    });

    await fix([], [], { agent: "claude" });

    expect(mockRunAgent).toHaveBeenCalledTimes(1);
    expect(mockRunAgent.mock.calls[0]?.[1]).toContain(
      `File: ${path.resolve("src/a.ts")}`
    );
  });

  test("hands a later file only the diagnostics it still reports", async () => {
    const { mockRunAgent } = mockAgentEnvironment({
      files: ["src/a.ts", "src/z.ts"],
      oxlintOutputs: [
        oxlintReport([
          ["src/a.ts", "eslint(no-eval)"],
          ["src/z.ts", "eslint(no-eval)"],
          ["src/z.ts", "eslint(no-console)"],
        ]),
        '{"diagnostics":[]}',
        oxlintReport([["src/z.ts", "eslint(no-console)"]]),
        '{"diagnostics":[]}',
      ],
    });

    await fix([], [], { agent: "claude" });

    expect(mockRunAgent).toHaveBeenCalledTimes(2);
    const laterPrompt = mockRunAgent.mock.calls[1]?.[1];
    expect(laterPrompt).toContain("no-console");
    expect(laterPrompt).not.toContain("no-eval");
  });

  test("counts a file the agent deleted as unfixed", async () => {
    const { mockRunAgent } = mockAgentEnvironment({
      files: [],
      oxlintOutputs: [oxlintDiagnostics, '{"diagnostics":[]}'],
    });

    await expect(fix([], [], { agent: "claude" })).rejects.toThrow(
      "Oxlint exited with code 1"
    );
    expect(mockRunAgent).toHaveBeenCalledTimes(1);
  });

  test("counts a file that no longer parses as unfixed", async () => {
    const { mockRunAgent } = mockAgentEnvironment({
      oxlintOutputs: [
        oxlintDiagnostics,
        JSON.stringify({
          diagnostics: [
            { filename: "src/bad.ts", message: "Unexpected token" },
          ],
        }),
      ],
    });

    await expect(fix([], [], { agent: "claude" })).rejects.toThrow(
      "Oxlint exited with code 1"
    );
    expect(mockRunAgent.mock.calls.at(-1)?.[1]).toContain("Unexpected token");
  });

  test("throws a LinterExitError when issues remain after the agent run", async () => {
    mockAgentEnvironment({
      oxlintOutputs: [oxlintDiagnostics, oxlintDiagnostics],
    });

    await expect(fix([], [], { agent: "claude" })).rejects.toThrow(
      "Oxlint exited with code 1"
    );
  });

  test("retries with a follow-up prompt when the first attempt leaves issues", async () => {
    const { mockRunAgent } = mockAgentEnvironment({
      // Autofix pass reports one issue; the first verify still reports it
      // (superficial fix); the second verify comes back clean.
      oxlintOutputs: [
        oxlintDiagnostics,
        oxlintDiagnostics,
        '{"diagnostics":[]}',
      ],
    });

    await fix([], [], { agent: "claude" });

    expect(mockRunAgent).toHaveBeenCalledTimes(2);
    const retryCall = mockRunAgent.mock.calls.at(1);
    expect(retryCall?.[1]).toContain("attempt 2");
    expect(retryCall?.[1]).toContain("did not resolve");
  });

  test("builds on a fix that cleared its issues and only tripped a new rule", async () => {
    const { mockRunAgent } = mockAgentEnvironment({
      oxlintOutputs: [
        oxlintReport([
          ["src/bad.ts", "jsx-a11y(click-events-have-key-events)"],
        ]),
        oxlintReport([["src/bad.ts", "jsx-a11y(prefer-tag-over-role)"]]),
        '{"diagnostics":[]}',
      ],
    });

    await fix([], [], { agent: "claude" });

    expect(mockRunAgent).toHaveBeenCalledTimes(2);
    const retryPrompt = mockRunAgent.mock.calls[1]?.[1];
    expect(retryPrompt).toContain("resolved the issues it was given");
    expect(retryPrompt).toContain("jsx-a11y/prefer-tag-over-role");
    expect(retryPrompt).not.toContain("click-events-have-key-events");
    expect(retryPrompt).not.toContain("structurally different approach");
  });

  test("words a retry by which issues are still reported and which are new", async () => {
    const { mockRunAgent } = mockAgentEnvironment({
      oxlintOutputs: [
        oxlintReport([
          ["src/bad.ts", "eslint(no-eval)"],
          ["src/bad.ts", "eslint(no-console)"],
        ]),
        oxlintReport([
          ["src/bad.ts", "eslint(no-alert)"],
          ["src/bad.ts", "eslint(no-eval)"],
        ]),
        '{"diagnostics":[]}',
      ],
    });

    await fix([], [], { agent: "claude" });

    const retryPrompt = mockRunAgent.mock.calls[1]?.[1];
    expect(retryPrompt).toContain(
      "Still reported after the previous edit:\n1. line 1, col 1 — no-eval"
    );
    expect(retryPrompt).toContain(
      "New since the previous edit:\n2. line 1, col 1 — no-alert"
    );
    expect(retryPrompt).not.toContain("no-console");
  });

  test("doesn't retry an issue the agent left for a person and shows why", async () => {
    const write = spyOn(process.stdout, "write").mockImplementation(() => true);

    const { mockRunAgent, outro } = mockAgentEnvironment({
      agentOutputs: [
        "The caller's heading would end up inside the button.\n\nLeft for review: 1",
      ],
      oxlintOutputs: [oxlintDiagnostics, oxlintDiagnostics],
    });

    await expect(fix([], [], { agent: "claude" })).rejects.toThrow(
      "Oxlint exited with code 1"
    );

    const output = write.mock.calls.map((call) => String(call[0])).join("");
    expect(mockRunAgent).toHaveBeenCalledTimes(1);
    expect(output).toContain("Claude Code left 1 issue for you to decide:");
    expect(output).toContain(
      "The caller's heading would end up inside the button."
    );
    // The explanation is printed once, and the total says who it's waiting on.
    expect(output).not.toContain("Claude Code said:");
    expect(outro).toHaveBeenCalledWith(
      "Fixed 0 of 1 issue with Claude Code. 1 left for you to decide."
    );
  });

  test("shows how a long final message opens and ends under the file", async () => {
    const write = spyOn(process.stdout, "write").mockImplementation(() => true);

    const lines = Array.from(
      { length: 12 },
      (_, index) => `Point ${index + 1}.`
    );

    const { outro } = mockAgentEnvironment({
      agentOutputs: [
        `Removed the eval, but one test should now fail.\n\n${lines.join("\n")}\n\nThis looks like a real bug upstream.`,
      ],
      oxlintOutputs: [oxlintDiagnostics, '{"diagnostics":[]}'],
    });

    await fix([], [], { agent: "claude" });

    const output = write.mock.calls.map((call) => String(call[0])).join("");
    expect(output).toContain("Claude Code said:");
    expect(output).toContain("This looks like a real bug upstream.");
    // The middle is what's cut: a warning in the first line has to reach the user.
    expect(output).toContain("Removed the eval, but one test should now fail.");
    expect(output).toContain("… Point 6.");
    expect(output).not.toContain("Point 1.");
    expect(output).not.toContain("Point 5.");
    expect(outro).toHaveBeenCalledWith("Fixed 1 of 1 issue with Claude Code.");
  });

  test("shows a final message whole when only its first line is above the end", async () => {
    const write = spyOn(process.stdout, "write").mockImplementation(() => true);

    const lines = Array.from(
      { length: 9 },
      (_, index) => `Point ${index + 1}.`
    );

    mockAgentEnvironment({
      agentOutputs: [lines.join("\n\n")],
      oxlintOutputs: [oxlintDiagnostics, '{"diagnostics":[]}'],
    });

    await fix([], [], { agent: "claude" });

    const output = write.mock.calls.map((call) => String(call[0])).join("");

    for (const line of lines) {
      expect(output).toContain(line);
    }

    expect(output).not.toContain("… Point");
  });

  test("cuts a final message that is one long line in the middle", async () => {
    const write = spyOn(process.stdout, "write").mockImplementation(() => true);

    mockAgentEnvironment({
      agentOutputs: [
        `START ${"a".repeat(2000)} MIDDLE ${"b".repeat(2000)} END`,
      ],
      oxlintOutputs: [oxlintDiagnostics, '{"diagnostics":[]}'],
    });

    await fix([], [], { agent: "claude" });

    const output = write.mock.calls.map((call) => String(call[0])).join("");
    expect(output).toContain(`START ${"a".repeat(494)}\n`);
    expect(output).toContain(`… ${"b".repeat(796)} END`);
    expect(output).not.toContain("MIDDLE");
  });

  test("shows what the agent said on every attempt, in order", async () => {
    const write = spyOn(process.stdout, "write").mockImplementation(() => true);

    mockAgentEnvironment({
      agentOutputs: [
        "Gave each value its own name. The callers share this object.",
        "",
        "Turned the function into an arrow function. No other code changed.",
      ],
      oxlintOutputs: [
        oxlintDiagnostics,
        oxlintDiagnostics,
        oxlintDiagnostics,
        '{"diagnostics":[]}',
      ],
    });

    await fix([], [], { agent: "claude" });

    const output = write.mock.calls.map((call) => String(call[0])).join("");

    // The second attempt said nothing, so it isn't listed.
    expect(output).toContain(
      [
        "  Took 3 attempts.",
        "  Claude Code said on attempt 1:",
        "  Gave each value its own name. The callers share this object.",
        "  Claude Code said on attempt 3:",
        "  Turned the function into an arrow function. No other code changed.",
        "",
      ].join("\n")
    );
  });

  test("shows an earlier attempt's message ahead of what a later one left", async () => {
    const write = spyOn(process.stdout, "write").mockImplementation(() => true);

    mockAgentEnvironment({
      agentOutputs: [
        "Moved the check into a helper.",
        "The rest needs a decision from you.\n\nLeft for review: 1",
      ],
      oxlintOutputs: [oxlintDiagnostics],
    });

    await expect(fix([], [], { agent: "claude" })).rejects.toThrow(
      "Oxlint exited with code 1"
    );

    const output = write.mock.calls.map((call) => String(call[0])).join("");
    expect(output).toContain(
      [
        "  Took 2 attempts.",
        "  Claude Code said on attempt 1:",
        "  Moved the check into a helper.",
        "  Claude Code left 1 issue for you to decide:",
        "  The rest needs a decision from you.",
        "",
      ].join("\n")
    );
  });

  test("retries only the issues the agent didn't leave for a person", async () => {
    const { mockRunAgent } = mockAgentEnvironment({
      agentOutputs: ["Left for review: 2"],
      oxlintOutputs: [
        oxlintReport([
          ["src/bad.ts", "eslint(no-eval)"],
          ["src/bad.ts", "eslint(no-alert)"],
        ]),
        oxlintReport([
          ["src/bad.ts", "eslint(no-eval)"],
          ["src/bad.ts", "eslint(no-alert)"],
        ]),
        oxlintReport([["src/bad.ts", "eslint(no-alert)"]]),
      ],
    });

    await expect(fix([], [], { agent: "claude" })).rejects.toThrow(
      "Oxlint exited with code 1"
    );

    expect(mockRunAgent).toHaveBeenCalledTimes(2);
    const retryPrompt = mockRunAgent.mock.calls[1]?.[1];
    expect(retryPrompt).toContain("no-eval");
    expect(retryPrompt).not.toContain("no-alert");
  });

  test("stops retrying after the attempt limit and reports failure", async () => {
    const { mockRunAgent } = mockAgentEnvironment({
      oxlintOutputs: [oxlintDiagnostics, oxlintDiagnostics],
    });

    await expect(fix([], [], { agent: "claude" })).rejects.toThrow(
      "Oxlint exited with code 1"
    );

    expect(mockRunAgent).toHaveBeenCalledTimes(3);
  });

  test("does not spawn an agent when autofix leaves no issues", async () => {
    const { mockRunAgent } = mockAgentEnvironment({
      oxlintOutputs: ['{"diagnostics":[]}'],
    });

    await fix([], [], { agent: "codex" });

    expect(mockRunAgent).not.toHaveBeenCalled();
  });

  test("maps --unsafe to --fix-dangerously in agent mode", async () => {
    const { mockSpawn } = mockAgentEnvironment({
      oxlintOutputs: ['{"diagnostics":[]}'],
    });

    await fix([], ["--unsafe"], { agent: "claude" });

    const [fixCall, collectCall] = mockSpawn.mock.calls.filter(
      (call) => call[0] === "oxlint"
    );

    expect(fixCall?.[1]).toContain("--fix-dangerously");
    expect(fixCall?.[1]).not.toContain("--unsafe");
    expect(collectCall?.[1]).not.toContain("--fix-dangerously");
    expect(collectCall?.[1]).not.toContain("--unsafe");
  });

  test("throws a setup error when the agent CLI is not installed", async () => {
    const mockSpawn = mock(() => ({
      error: new Error("ENOENT"),
      status: null,
    }));

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "oxlint"),
    }));

    await expect(fix([], [], { agent: "claude" })).rejects.toThrow(
      "npm install -g @anthropic-ai/claude-code"
    );
  });

  test("agent mode works with the biome adapter", async () => {
    const biomeDiagnostics = JSON.stringify({
      diagnostics: [
        {
          // Not the rule the adapter's own tests expect Biome to explain:
          // it remembers each rule's help, or the lack of it, for the process.
          category: "lint/suspicious/noDebugger",
          location: { path: "src/bad.ts", start: { column: 13, line: 4 } },
          message: "This is an unexpected use of the debugger statement.",
          severity: "error",
        },
      ],
    });

    let biomeCalls = 0;

    const mockSpawn = mock((cmd: string, args: string[]) => {
      if (cmd === "claude") {
        return { status: 0, stdout: "2.0.0" };
      }

      if (cmd === "biome" && args[0] === "check") {
        biomeCalls += 1;

        return {
          status: 0,
          stdout: biomeCalls === 1 ? biomeDiagnostics : '{"diagnostics":[]}',
        };
      }

      return { status: 0, stdout: "" };
    });

    const mockRunAgent = mock(() =>
      Promise.resolve({ ok: true, output: "", stderr: "", timedOut: false })
    );

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "biome"),
    }));
    mock.module("../src/agent-fix/run-agent", () => ({
      AGENT_TIMEOUT_MS: 600_000,
      runAgent: mockRunAgent,
    }));
    mockFileSystem({ "src/bad.ts": "" });

    await fix([], [], { agent: "claude" });

    expect(mockRunAgent).toHaveBeenCalledTimes(1);
    expect(biomeCalls).toBe(2);
  });

  const fullPreset = `import plugins from "ultracite/oxlint/js-plugins";
export default { extends: [plugins] };`;

  test.each(["claude", "codex"] as const)(
    "refuses --%s before probing the agent or autofixing an ESLint project with the SonarJS preset",
    async (agent) => {
      const { mockSpawn } = mockAgentEnvironment({
        configs: {
          [path.resolve("eslint.config.mjs")]:
            'import core from "ultracite/eslint/core"; import sonarjs from "ultracite/eslint/sonarjs"; export default [...core, ...sonarjs];',
        },
        linter: "eslint",
        oxlintOutputs: [],
      });

      await expect(fix([], [], { agent })).rejects.toThrow(
        /SonarJS.*Run `ultracite fix`/u
      );
      expect(mockSpawn).not.toHaveBeenCalled();
    }
  );

  // Core and its type-aware preset don't load SonarJS, so agents can run.
  test("doesn't refuse an agent on ESLint's core and type-aware presets", () => {
    mockFileSystem({
      [path.resolve("eslint.config.mjs")]:
        'import core from "ultracite/eslint/core"; import typeAware from "ultracite/eslint/type-aware"; export default [...core, ...typeAware];',
    });

    expect(findSonarNames("eslint", [], [])).toEqual([]);
  });

  test.each([
    ["oxlint", "oxlint.config.ts", fullPreset],
    ["bun", "oxlint.config.ts", selectedJsPluginConfig("sonarjs")],
    ["oxlint", ".oxlintrc.json", '{"jsPlugins":["eslint-plugin-sonarjs"]}'],
    [
      "eslint",
      "eslint.config.cjs",
      'const alias = require("eslint-plugin-sonarjs"); module.exports = [{ plugins: { alias } }];',
    ],
  ] as const)("blocks SonarJS on %s in %s", async (linter, file, source) => {
    const { mockSpawn } = mockAgentEnvironment({
      configs: { [path.resolve(file)]: source },
      linter,
      oxlintOutputs: [],
    });

    await expect(fix([], [], { agent: "codex" })).rejects.toThrow("SonarJS");
    expect(mockSpawn).not.toHaveBeenCalled();
  });

  test("checks the Vite+ lint block for SonarJS", async () => {
    const { mockSpawn } = mockAgentEnvironment({
      configs: {
        [path.resolve("package.json")]:
          '{"devDependencies":{"vite-plus":"1.9.0"}}',
        [path.resolve("vite.config.ts")]:
          `import core from "ultracite/oxlint/core";
import { selectJsPlugins } from "ultracite/oxlint/js-plugins";
const jsPlugins = selectJsPlugins(["sonarjs"]);
export default { lint: { extends: [core, jsPlugins] } };`,
      },
      oxlintOutputs: [],
    });

    await expect(fix([], [], { agent: "claude" })).rejects.toThrow("SonarJS");
    expect(mockSpawn).not.toHaveBeenCalled();
  });

  test("follows a workspace's import of the root ESLint config", async () => {
    const { mockSpawn } = mockAgentEnvironment({
      configs: {
        [path.resolve("eslint.config.mjs")]:
          'import sonarjs from "ultracite/eslint/sonarjs"; export default [...sonarjs];',
        [path.resolve("app/eslint.config.mjs")]:
          'import root from "../eslint.config.mjs"; export default [...root];',
      },
      linter: "eslint",
      oxlintOutputs: [],
    });

    await expect(fix(["app/main.ts"], [], { agent: "codex" })).rejects.toThrow(
      "SonarJS"
    );
    expect(mockSpawn).not.toHaveBeenCalled();
  });

  test("checks ESLint plugins passed on the command line", async () => {
    const { mockSpawn } = mockAgentEnvironment({
      linter: "eslint",
      oxlintOutputs: [],
    });

    await expect(
      fix([], ["--plugin", "sonarjs"], { agent: "claude" })
    ).rejects.toThrow("SonarJS");
    expect(mockSpawn).not.toHaveBeenCalled();
  });

  test("checks nested targets and respects an explicit config in either direction", async () => {
    const { mockSpawn } = mockAgentEnvironment({
      configs: {
        [path.resolve("oxlint.config.ts")]: "export default {};",
        [path.resolve("src/oxlint.config.ts")]: fullPreset,
      },
      oxlintOutputs: ['{"diagnostics":[]}'],
    });

    const options = { agent: "codex" } as const;

    await expect(fix(["src/bad.ts"], [], options)).rejects.toThrow("SonarJS");
    await expect(
      fix([], ["-c", "src/oxlint.config.ts"], options)
    ).rejects.toThrow("SonarJS");
    expect(mockSpawn).not.toHaveBeenCalled();

    await fix(["src/bad.ts"], ["--config=oxlint.config.ts"], options);
    expect(mockSpawn.mock.calls[0][0]).toBe("codex");
  });

  test("allows other JS plugins even when SonarJS is installed and mentioned in a comment", async () => {
    const { mockRunAgent } = mockAgentEnvironment({
      configs: {
        [path.resolve("package.json")]:
          '{"devDependencies":{"eslint-plugin-sonarjs":"4.2.3"}}',
        [path.resolve("oxlint.config.ts")]:
          `// "eslint-plugin-sonarjs"\n// selectJsPlugins(["sonarjs"])\n${selectedJsPluginConfig("github")}`,
      },
      oxlintOutputs: [oxlintDiagnostics, '{"diagnostics":[]}'],
    });

    await fix([], [], { agent: "claude" });
    expect(mockRunAgent).toHaveBeenCalledTimes(1);
  });

  test("plain fix still runs when the config uses SonarJS", () => {
    const { mockSpawn } = mockAgentEnvironment({
      configs: { [path.resolve("oxlint.config.ts")]: fullPreset },
      oxlintOutputs: [],
    });

    fix([]);
    expect(mockSpawn.mock.calls.map(([cmd]) => cmd)).toEqual([
      "oxlint",
      "oxfmt",
    ]);
  });

  test("stops the entire batch if a dynamic config reports SonarJS on a later file", async () => {
    const { mockRunAgent } = mockAgentEnvironment({
      oxlintOutputs: [
        oxlintReport([
          ["src/a.ts", "eslint(no-eval)"],
          ["src/b.ts", "sonarjs(todo-tag)"],
        ]),
      ],
    });

    await expect(fix([], [], { agent: "codex" })).rejects.toThrow("SonarJS");
    expect(mockRunAgent).not.toHaveBeenCalled();
  });

  test("stops before a retry when verification first reports SonarJS", async () => {
    const { mockRunAgent } = mockAgentEnvironment({
      oxlintOutputs: [
        oxlintDiagnostics,
        oxlintReport([["src/bad.ts", "sonarjs/todo-tag"]]),
      ],
    });

    await expect(fix([], [], { agent: "claude" })).rejects.toThrow("SonarJS");
    expect(mockRunAgent).toHaveBeenCalledTimes(1);
  });
});

const mockLinter = (
  linter: string,
  status: (cmd: string) => number = () => 0
) => {
  const mockSpawn = mock(
    (cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
      status: status(cmd),
    })
  );

  mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));
  mock.module("../src/utils", () => ({
    detectLinter: mock(() => linter),
  }));

  return mockSpawn;
};

const captureError = (run: () => void): Error => {
  try {
    run();
  } catch (error) {
    if (error instanceof Error) {
      return error;
    }
  }

  throw new Error("Expected the call to throw an Error");
};

describe("fix reporting to the agent", () => {
  afterEach(() => {
    mock.restore();
  });

  test("sends every tool's output to stderr", () => {
    const mockSpawn = mockLinter("oxlint");

    fix(["src/a.ts"], [], { report: "stderr" });

    const stdios = mockSpawn.mock.calls.map((call) => call[2].stdio);
    // Every tool is captured and its output printed to stderr at the end.
    // With nothing to report, the first Oxlint pass is the only one.
    expect(stdios).toEqual(["pipe", "pipe"]);
  });

  test("sends the check pass's output, and a clean fixing pass's, to stderr", () => {
    const mockSpawn = mockLinter("oxlint", (cmd) => (cmd === "oxlint" ? 1 : 0));

    const error = captureError(() =>
      fix(["src/a.ts"], [], { report: "stderr" })
    );

    // The check pass's failure is the feedback.
    expect(error).toMatchObject({
      commandName: "Oxlint",
      exitCode: HOOK_FEEDBACK_EXIT_CODE,
    });
    expect(mockSpawn.mock.calls.map((call) => call[2].stdio)).toEqual([
      "pipe",
      "pipe",
      "pipe",
      "pipe",
    ]);
    expect(mockSpawn.mock.calls.map((call) => call[1])).toEqual([
      ["--fix", "src/a.ts"],
      ["--fix", "src/a.ts"],
      ["--write", "--no-error-on-unmatched-pattern", "src/a.ts"],
      ["src/a.ts"],
    ]);

    mock.restore();
    mockOxlintPasses([{ status: 1 }, { status: 1 }, { status: 0 }]);

    // A stale report from the second fixing pass is no feedback at all.
    expect(() => fix(["src/a.ts"], [], { report: "stderr" })).not.toThrow();

    mock.restore();
    mockOxlintPasses([{ status: 0, stdout: "Finished in 2ms on 1 files." }]);

    const stdout = spyOn(process.stdout, "write").mockImplementation(
      () => true
    );

    const stderr = spyOn(process.stderr, "write").mockImplementation(
      () => true
    );

    try {
      fix(["src/a.ts"], [], { report: "stderr" });

      expect(stdout).not.toHaveBeenCalled();
      expect(stderr.mock.calls).toEqual([["Finished in 2ms on 1 files.\n"]]);
    } finally {
      stdout.mockRestore();
      stderr.mockRestore();
    }
  });

  // #483: between an agent's edits, an import it just added is still unused.
  test("keeps ESLint from deleting unused imports in a hook run", () => {
    const mockSpawn = mockLinter("eslint");

    fix(["src/a.ts"], [], { hook: true, report: "none" });

    const [eslintCall] = mockSpawn.mock.calls;
    expect(eslintCall[0]).toBe("eslint");
    expect(eslintCall[1]).toContain("unused-imports/no-unused-imports:off");
  });

  test("lets ESLint delete unused imports outside a hook", () => {
    const mockSpawn = mockLinter("eslint");

    fix(["src/a.ts"]);

    const [eslintCall] = mockSpawn.mock.calls;
    expect(eslintCall[1]).not.toContain("--rule");
  });

  test("keeps output on stdout when not reporting to the agent", () => {
    const mockSpawn = mockLinter("oxlint");

    fix(["src/a.ts"]);

    const stdios = mockSpawn.mock.calls.map((call) => call[2].stdio);
    expect(stdios).toEqual(["pipe", "inherit"]);
  });

  test("exits with the feedback code when problems remain", () => {
    mockLinter("oxlint", (cmd) => (cmd === "oxlint" ? 1 : 0));

    const error = captureError(() =>
      fix(["src/a.ts"], [], { report: "stderr" })
    );

    expect(error).toBeInstanceOf(LinterExitError);
    expect(error).toMatchObject({
      commandName: "Oxlint",
      exitCode: HOOK_FEEDBACK_EXIT_CODE,
    });
  });

  test("uses the feedback code for Biome and ESLint too", () => {
    mockLinter("biome", () => 1);
    expect(() => fix(["src/a.ts"], [], { report: "stderr" })).toThrow(
      `Biome exited with code ${HOOK_FEEDBACK_EXIT_CODE}`
    );

    mock.restore();
    mockLinter("eslint", (cmd) => (cmd === "eslint" ? 1 : 0));
    expect(() => fix(["src/a.ts"], [], { report: "stderr" })).toThrow(
      `ESLint exited with code ${HOOK_FEEDBACK_EXIT_CODE}`
    );
  });

  test("succeeds quietly when nothing is left to fix", () => {
    mockLinter("oxlint");

    expect(() => fix(["src/a.ts"], [], { report: "stderr" })).not.toThrow();
  });

  test("keeps a missing tool a setup error, not agent feedback", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        error: new Error("spawn oxlint ENOENT"),
        errorCode: "ENOENT",
        status: null,
      })
    );

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "oxlint"),
    }));

    const error = captureError(() =>
      fix(["src/a.ts"], [], { report: "stderr" })
    );

    expect(error).not.toBeInstanceOf(LinterExitError);
    expect(error.message).toContain("isn't installed");
  });
});

// Oxlint prints what it couldn't fix, and exits with `oxlintStatus`.
const mockOutput = (oxlintStatus: number) => {
  const mockSpawn = mock(
    (cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
      status: cmd === "oxlint" ? oxlintStatus : 0,
      stderr: "",
      stdout: cmd === "oxlint" ? "src/a.ts:3:7 no-var\n" : "Finished\n",
    })
  );

  mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));
  mock.module("../src/utils", () => ({
    detectLinter: mock(() => "oxlint"),
  }));

  return mockSpawn;
};

describe("fix reporting to Devin", () => {
  afterEach(() => {
    mock.restore();
  });

  test("hands what's left to the agent as the hook's additionalContext", () => {
    const mockSpawn = mockOutput(1);
    const write = spyOn(process.stdout, "write").mockImplementation(() => true);

    expect(() => fix(["src/a.ts"], [], { report: "context" })).not.toThrow();

    const stdios = mockSpawn.mock.calls.map((call) => call[2].stdio);
    expect(stdios).toEqual(["pipe", "pipe", "pipe", "pipe"]);
    const [[printed]] = write.mock.calls;
    const output = JSON.parse(String(printed));
    expect(output.hookSpecificOutput.hookEventName).toBe("PostToolUse");
    expect(output.hookSpecificOutput.additionalContext).toContain(
      "src/a.ts:3:7 no-var"
    );
    write.mockRestore();
  });

  test("hands the agent the check pass's report, not a fixing pass's", () => {
    mockOxlintPasses([
      { status: 1, stdout: "src/a.ts:1:1 stale" },
      { status: 1, stdout: "src/a.ts:2:1 stale too" },
      { status: 1, stdout: "src/a.ts:3:7 no-var" },
    ]);

    const write = spyOn(process.stdout, "write").mockImplementation(() => true);

    try {
      fix(["src/a.ts"], [], { report: "context" });

      const [[printed]] = write.mock.calls;

      const context: string = JSON.parse(String(printed)).hookSpecificOutput
        .additionalContext;

      expect(context).toContain("src/a.ts:3:7 no-var");
      expect(context).not.toContain("stale");
    } finally {
      write.mockRestore();
    }
  });

  test("hands the agent nothing when only the fixing passes reported", () => {
    mockOxlintPasses([
      { status: 1, stdout: "src/a.ts:1:1 stale" },
      { status: 1, stdout: "src/a.ts:2:1 stale too" },
      { status: 0, stdout: "Finished in 2ms on 1 files." },
    ]);

    const write = spyOn(process.stdout, "write").mockImplementation(() => true);

    try {
      fix(["src/a.ts"], [], { report: "context" });

      expect(write).not.toHaveBeenCalled();
    } finally {
      write.mockRestore();
    }
  });

  test("prints nothing when everything was fixed", () => {
    mockOutput(0);
    const write = spyOn(process.stdout, "write").mockImplementation(() => true);

    fix(["src/a.ts"], [], { report: "context" });

    expect(write).not.toHaveBeenCalled();
    write.mockRestore();
  });
});

// What the agent gets when the linter prints `stdout` on every pass.
const reportProblems = (stdout: string): string => {
  mockOxlintPasses([
    { status: 1, stdout },
    { status: 1, stdout },
    { status: 1, stdout },
  ]);

  const write = spyOn(process.stdout, "write").mockImplementation(() => true);

  try {
    fix(["src/a.ts"], [], { report: "cursor-context" });

    const [[printed]] = write.mock.calls;
    const output = JSON.parse(String(printed));
    expect(Object.keys(output)).toEqual(["additional_context"]);

    return output.additional_context;
  } finally {
    write.mockRestore();
  }
};

describe("fix reporting to Grok Build Desktop", () => {
  afterEach(() => {
    mock.restore();
  });

  test("hands what's left to the agent as additional_context", () => {
    const context = reportProblems("src/a.ts:3:7 no-var");

    expect(context).toContain("src/a.ts:3:7 no-var");
    expect(context).not.toContain("There are more.");
  });

  test("cuts a long report at a line, under the app's limit", () => {
    const lines = Array.from(
      { length: 500 },
      (_, index) => `src/a.ts:${index + 1}:7 no-var`
    );

    const context = reportProblems(lines.join("\n"));

    expect(context.length).toBeLessThanOrEqual(4000);
    expect(context).toEndWith("your next edit to the file lists what's left.");

    const reported = context
      .split("\n")
      .filter((line) => line.startsWith("src/a.ts"));

    expect(reported.length).toBeGreaterThan(50);
    expect(reported).toEqual(lines.slice(0, reported.length));
  });

  test("cuts inside a line too long to keep whole", () => {
    const context = reportProblems(
      `Finished\nsrc/a.ts:1:1 ${"x".repeat(9000)}`
    );

    expect(context.length).toBeLessThanOrEqual(4000);
    expect(context).toContain("src/a.ts:1:1 xxx");
  });

  test("prints nothing when everything was fixed", () => {
    mockOutput(0);
    const write = spyOn(process.stdout, "write").mockImplementation(() => true);

    fix(["src/a.ts"], [], { report: "cursor-context" });

    expect(write).not.toHaveBeenCalled();
    write.mockRestore();
  });
});

const mockVp = (status: number) => {
  const mockSpawn = mock(
    (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
      status,
      stderr: "",
      stdout: status === 0 ? "" : "src/a.ts:3:7 no-var\n",
    })
  );

  mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

  return mockSpawn;
};

// A Vite+ project with Ultracite's presets in vite.config.ts: `vp check
// --fix` lints and formats, so Oxlint and oxfmt aren't spawned themselves.
describe("fix on a Vite+ setup", () => {
  afterEach(() => {
    mock.restore();
  });

  const vitePlusProject = {
    [path.join(process.cwd(), "package.json")]:
      '{"devDependencies":{"vite-plus":"1.9.0"}}',
    [path.join(process.cwd(), "vite.config.ts")]: `
import core from "ultracite/oxlint/core";
import fmt from "ultracite/oxfmt";

export default { fmt, lint: { env: core.env, extends: [core] } };
`,
  };

  test("runs vp check --fix once, from the directory of the Vite+ config", () => {
    const mockSpawn = mockVp(0);

    mockFileSystem(vitePlusProject);

    try {
      fix(["src/a.ts"]);
    } finally {
      restoreFileSystemMock();
    }

    expect(mockSpawn.mock.calls).toEqual([
      [
        "vp",
        [
          "check",
          "--continue-on-error",
          "--no-error-on-unmatched-pattern",
          "--fix",
          "src/a.ts",
        ],
        expect.objectContaining({ cwd: process.cwd(), stdio: "inherit" }),
      ],
    ]);
  });

  // `vp check` has no such flag, so the run would be split, and `vp fmt`
  // would format the whole project while `vp lint` exited on it.
  test("refuses --staged before vp runs", () => {
    const mockSpawn = mockVp(0);

    mockFileSystem(vitePlusProject);

    try {
      expect(() => fix([], ["--staged"])).toThrow(
        "Vite+ can't pick files with --staged, so nothing was changed."
      );
    } finally {
      restoreFileSystemMock();
    }

    expect(mockSpawn).not.toHaveBeenCalled();
  });

  test("turns --unsafe into vp's --fix-dangerously", () => {
    const mockSpawn = mockVp(0);

    mockFileSystem(vitePlusProject);

    try {
      fix([], ["--unsafe"]);
    } finally {
      restoreFileSystemMock();
    }

    const [[, args]] = mockSpawn.mock.calls;

    expect(args).toEqual([
      "check",
      "--continue-on-error",
      "--no-error-on-unmatched-pattern",
      "--fix-dangerously",
    ]);
  });

  test("fails with vp's exit code when it leaves something to fix", () => {
    mockVp(1);
    mockFileSystem(vitePlusProject);

    try {
      expect(() => fix(["src/a.ts"])).toThrow(LinterExitError);
    } finally {
      restoreFileSystemMock();
    }
  });

  test("hands what vp left to the agent as the hook's additionalContext", () => {
    mockVp(1);
    mockFileSystem(vitePlusProject);

    const write = spyOn(process.stdout, "write").mockImplementation(() => true);

    try {
      fix(["src/a.ts"], [], { report: "context" });

      const [[printed]] = write.mock.calls;

      expect(
        JSON.parse(String(printed)).hookSpecificOutput.additionalContext
      ).toContain("src/a.ts:3:7 no-var");
    } finally {
      write.mockRestore();
      restoreFileSystemMock();
    }
  });
});

interface BunLintPass {
  status: number | null;
  stderr?: string;
  stdout?: string;
}

// What Bun 1.5.0 prints for a file with nothing to report, and for one it
// fixed and has nothing left to say about.
const BUN_CLEAN = "✓ No problems in 1 file [24.33ms]";
const BUN_FIXED = "✓ No problems in 1 file, fixed 1 [24.33ms]";
const BUN_FIXED_COUNT = "Fixed 1 problem in 1 file";

const bunCleanPass: BunLintPass = { status: 0, stdout: BUN_CLEAN };

const BUN_LINT_HELP =
  "Usage: bun lint [flags]\n      --no-script  Run the linter even if the project has a lint script";

// A Bun with `bun lint`, whose `bun lint` returns each of `passes` in turn
// (the last one from then on). `bun fmt` succeeds.
const mockBun = (passes: BunLintPass[] = [bunCleanPass]) => {
  resetBunCapabilityCache();

  let pass = 0;

  const mockSpawn = mock(
    (_cmd: string, args: string[], _opts: SpawnSyncOptions) => {
      if (args[0] === "--help") {
        return {
          status: 0,
          stdout: "Commands:\n  lint     Lint JavaScript and TypeScript",
        };
      }

      if (args.includes("--help")) {
        return { status: 0, stdout: BUN_LINT_HELP };
      }

      if (args[0] !== "lint") {
        return { status: 0, stderr: "", stdout: "Finished\n" };
      }

      const result = passes[Math.min(pass, passes.length - 1)];
      pass += 1;

      return result ?? { status: 0 };
    }
  );

  mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));
  mock.module("../src/utils", () => ({
    detectLinter: mock(() => "bun"),
  }));

  return mockSpawn;
};

// The two calls of the capability check that every Bun run starts with.
const BUN_PROBE = [["--help"], ["lint", "--no-script", "--help", "--all"]];

describe("fix with Bun", () => {
  afterEach(() => {
    mock.restore();
  });

  test("runs one bun lint --fix pass that reports nothing, then bun fmt", () => {
    const mockSpawn = mockBun();
    const write = spyOn(process.stdout, "write").mockImplementation(() => true);

    try {
      fix(["src/a.ts", "package.json"], ["--type-aware"]);

      expect(mockSpawn.mock.calls.map(([cmd, args]) => [cmd, ...args])).toEqual(
        [
          ["bun", "--help"],
          ["bun", "lint", "--no-script", "--help", "--all"],
          ["bun", "lint", "--no-script", "--fix", "--type-aware", "src/a.ts"],
          [
            "bun",
            "fmt",
            "--no-script",
            "--write",
            "--no-error-on-unmatched-pattern",
            "src/a.ts",
            "package.json",
          ],
        ]
      );

      // The pass is captured, and printed as it was.
      expect(mockSpawn.mock.calls[2]?.[2].stdio).toBe("pipe");
      expect(write.mock.calls).toEqual([[`${BUN_CLEAN}\n`]]);
    } finally {
      write.mockRestore();
    }
  });

  // What the Bun provider's husky hook runs: both tools fix only the staged
  // files and stage them again.
  test("fixes and formats only the staged files with --staged", () => {
    const mockSpawn = mockBun();

    fix([], ["--staged"]);

    expect(mockSpawn.mock.calls.map(([, args]) => args)).toEqual([
      ...BUN_PROBE,
      ["lint", "--no-script", "--fix", "--staged", "."],
      [
        "fmt",
        "--no-script",
        "--write",
        "--no-error-on-unmatched-pattern",
        "--staged",
        ".",
      ],
    ]);
  });

  test("converts --unsafe to --fix-dangerously for bun lint", () => {
    const mockSpawn = mockBun();

    fix([], ["--unsafe"]);

    // After the two capability probe calls.
    const lintCall = mockSpawn.mock.calls.at(2);
    expect(lintCall?.[1]).toEqual([
      "lint",
      "--no-script",
      "--fix-dangerously",
      ".",
    ]);
  });

  // `bun lint --fix` prints a diagnostic that another rule's fix settled and
  // exits 1 for a file it has left clean, as Oxlint does.
  test("runs a second bun lint pass when the first reports, and returns the second's result", () => {
    const mockSpawn = mockBun([
      { status: 1, stderr: BUN_FIXED_COUNT, stdout: "src/a.ts:1:1 stale" },
      { status: 0, stderr: BUN_FIXED_COUNT, stdout: BUN_FIXED },
    ]);

    const stdout = spyOn(process.stdout, "write").mockImplementation(
      () => true
    );

    const stderr = spyOn(process.stderr, "write").mockImplementation(
      () => true
    );

    try {
      expect(() => fix(["src/a.ts"])).not.toThrow();

      const [first, second, format] = mockSpawn.mock.calls.slice(2);
      expect(mockSpawn.mock.calls).toHaveLength(5);
      expect(first?.[2].stdio).toBe("pipe");
      expect(second?.[1]).toEqual(first?.[1]);
      expect(format?.[1][0]).toBe("fmt");

      // The first pass's stale report is never printed.
      expect(stdout.mock.calls).toEqual([[`${BUN_FIXED}\n`]]);
      expect(stderr.mock.calls).toEqual([[`${BUN_FIXED_COUNT}\n`]]);
    } finally {
      stdout.mockRestore();
      stderr.mockRestore();
    }
  });

  test("checks once more, after bun fmt, when the second pass still reports", () => {
    const mockSpawn = mockBun([
      { status: 1, stdout: "src/a.ts:1:1 stale" },
      { status: 1, stdout: "src/a.ts:2:1 stale too" },
      { status: 1, stdout: "src/a.ts:3:7 no-var" },
    ]);

    const write = spyOn(process.stdout, "write").mockImplementation(() => true);

    try {
      expect(() => fix([], ["--staged", "--unsafe"])).toThrow(
        "bun lint exited with code 1"
      );

      const fixing = ["lint", "--no-script", "--fix-dangerously", "--staged"];

      expect(mockSpawn.mock.calls.map(([, args]) => args)).toEqual([
        ...BUN_PROBE,
        [...fixing, "."],
        [...fixing, "."],
        [
          "fmt",
          "--no-script",
          "--write",
          "--no-error-on-unmatched-pattern",
          "--staged",
          ".",
        ],
        // The check pass keeps the file selection and changes nothing.
        ["lint", "--no-script", "--staged", "."],
      ]);

      // Neither fixing pass is printed; the check pass prints for itself.
      expect(mockSpawn.mock.calls.at(-1)?.[2].stdio).toBe("inherit");
      expect(write).not.toHaveBeenCalled();
    } finally {
      write.mockRestore();
    }
  });

  test.each<[name: string, pass: BunLintPass]>([
    ["its summary", { status: 0, stdout: BUN_CLEAN }],
    [
      "its summary and count of fixes",
      { status: 0, stderr: BUN_FIXED_COUNT, stdout: BUN_FIXED },
    ],
    [
      "several files",
      {
        status: 0,
        stderr: "Fixed 12 problems in 3 files",
        stdout: "✓ No problems in 40 files, fixed 12 [1.02s]",
      },
    ],
    // Under an agent Bun prints no summary.
    ["only the count of fixes", { status: 0, stderr: BUN_FIXED_COUNT }],
    ["nothing at all", { status: 0, stderr: "", stdout: "" }],
    ["no staged files", { status: 0, stderr: "No staged files to lint" }],
    ["no changed files", { status: 0, stderr: "No changed files to lint" }],
    [
      "its summary in colour",
      {
        status: 0,
        stdout:
          "\u001B[32m✓\u001B[0m No problems\u001B[2m in 1 file \u001B[0m\u001B[2m[\u001B[1m26.25ms\u001B[0m\u001B[2m]\u001B[0m\u001B[0m",
      },
    ],
    [
      "a JSON report with no diagnostics",
      { status: 0, stdout: '{ "diagnostics": [],\n  "number_of_files": 1 }' },
    ],
  ])(
    "takes %s from bun lint as a pass with nothing to report",
    (_name, pass) => {
      const mockSpawn = mockBun([pass, { status: 1, stdout: "unexpected" }]);

      const stdout = spyOn(process.stdout, "write").mockImplementation(
        () => true
      );

      const stderr = spyOn(process.stderr, "write").mockImplementation(
        () => true
      );

      try {
        expect(() => fix(["src/a.ts"])).not.toThrow();

        expect(
          mockSpawn.mock.calls.slice(2).map(([, args]) => args[0])
        ).toEqual(["lint", "fmt"]);
      } finally {
        stdout.mockRestore();
        stderr.mockRestore();
      }
    }
  );

  test("runs the second pass for warnings, which leave bun lint's exit code at 0", () => {
    const mockSpawn = mockBun([
      { status: 0, stdout: "src/a.ts:1:1: warning no-console" },
    ]);

    fix(["src/a.ts"]);

    expect(mockSpawn.mock.calls.slice(2).map(([, args]) => args[0])).toEqual([
      "lint",
      "lint",
      "fmt",
      "lint",
    ]);
  });

  // With --staged, Bun leaves a staged file that has unstaged changes too as
  // it is, says so and exits 2. Only a fixing pass says it, so that pass is
  // the result.
  test("ends at a fixing pass bun lint gave up on, and prints it", () => {
    const refusal =
      "error: src/a.ts has both staged and unstaged changes, so it was not fixed";

    const mockSpawn = mockBun([
      { status: 2, stderr: refusal, stdout: "src/a.ts:3:7 no-var" },
    ]);

    const stdout = spyOn(process.stdout, "write").mockImplementation(
      () => true
    );

    const stderr = spyOn(process.stderr, "write").mockImplementation(
      () => true
    );

    try {
      let thrown: unknown;

      try {
        fix([], ["--staged"]);
      } catch (error) {
        thrown = error;
      }

      expect(thrown).toBeInstanceOf(LinterExitError);
      expect(thrown).toHaveProperty("exitCode", 2);

      // One fixing pass, no check pass, and the formatter still runs.
      expect(mockSpawn.mock.calls.slice(2).map(([, args]) => args[0])).toEqual([
        "lint",
        "fmt",
      ]);

      expect(stdout.mock.calls).toEqual([["src/a.ts:3:7 no-var\n"]]);
      expect(stderr.mock.calls).toEqual([[`${refusal}\n`]]);
    } finally {
      stdout.mockRestore();
      stderr.mockRestore();
    }
  });

  test("still formats when bun lint leaves problems behind", () => {
    const mockSpawn = mockBun([{ status: 1, stdout: "src/a.ts:3:7 no-var" }]);

    expect(() => fix([])).toThrow("bun lint exited with code 1");

    expect(mockSpawn.mock.calls.slice(2).map(([, args]) => args[0])).toEqual([
      "lint",
      "lint",
      "fmt",
      "lint",
    ]);
  });

  test("hands the agent the check pass's report from a hook, not a fixing pass's", () => {
    mockBun([
      { status: 1, stdout: "src/a.ts:1:1 stale" },
      { status: 1, stdout: "src/a.ts:2:1 stale too" },
      { status: 1, stdout: "src/a.ts:3:7 no-var" },
    ]);

    const write = spyOn(process.stdout, "write").mockImplementation(() => true);

    try {
      expect(() => fix(["src/a.ts"], [], { report: "context" })).not.toThrow();

      const [[printed]] = write.mock.calls;

      const context: string = JSON.parse(String(printed)).hookSpecificOutput
        .additionalContext;

      expect(context).toContain("src/a.ts:3:7 no-var");
      expect(context).not.toContain("stale");
    } finally {
      write.mockRestore();
    }
  });

  test("exits with the hook feedback code when bun lint fails in a hook", () => {
    mockBun([{ status: 1, stdout: "src/a.ts:3:7 no-var" }]);

    let thrown: unknown;

    try {
      fix(["src/a.ts"], [], { report: "stderr" });
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(LinterExitError);
    expect(thrown).toHaveProperty("exitCode", HOOK_FEEDBACK_EXIT_CODE);
  });
});

// A linter whose plain runs print `text` and whose JSON runs print `json`,
// both failing, beside formatters that print and exit as `others` says.
const mockHookLinter = (
  command: string,
  { json = "", text }: { json?: string; text: string },
  others: Record<string, { status: number; stdout: string }> = {}
) => {
  const mockSpawn = mock(
    (cmd: string, args: string[], _opts: SpawnSyncOptions) =>
      cmd === command
        ? {
            status: 1,
            stderr: "",
            stdout: args.includes("-f") ? json : text,
          }
        : { stderr: "", ...(others[cmd] ?? { status: 0, stdout: "Finished" }) }
  );

  mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));
  mock.module("../src/utils", () => ({
    detectLinter: mock(() => (command === "eslint" ? "eslint" : "oxlint")),
  }));

  return mockSpawn;
};

interface HookRunResult {
  error?: unknown;
  stderr: string;
  stdout: string;
}

const runHook = (
  report: "context" | "cursor-context" | "stderr",
  files = ["src/a.ts"]
) => {
  const result: HookRunResult = { stderr: "", stdout: "" };

  const stdout = spyOn(process.stdout, "write").mockImplementation((text) => {
    result.stdout += String(text);

    return true;
  });

  const stderr = spyOn(process.stderr, "write").mockImplementation((text) => {
    result.stderr += String(text);

    return true;
  });

  try {
    fix(files, [], { hook: true, report });
  } catch (error) {
    result.error = error;
  } finally {
    stdout.mockRestore();
    stderr.mockRestore();
  }

  return result;
};

const eslintJson = (
  messages: { message: string; ruleId: string | null; severity?: number }[],
  rulesMeta = {}
) =>
  JSON.stringify({
    metadata: { rulesMeta },
    results: [
      {
        filePath: path.resolve("src/a.ts"),
        messages: messages.map((message) => ({
          column: 7,
          line: 3,
          severity: 2,
          ...message,
        })),
      },
    ],
  });

const noVar = { message: "Unexpected var.", ruleId: "no-var" };

const sonarMessage = {
  message: "Stub message.",
  ruleId: "sonarjs/stub",
};

const eslintSonarConfig = {
  [path.resolve("eslint.config.mjs")]:
    'import sonarjs from "ultracite/eslint/sonarjs"; export default [...sonarjs];',
};

describe("fix from a hook on a project with SonarJS", () => {
  afterEach(() => {
    mock.restore();
    restoreFileSystemMock();
  });

  test.each(["stderr", "context", "cursor-context"] as const)(
    "hands over the other rules' reports and not SonarJS's (%s)",
    (report) => {
      const mockSpawn = mockHookLinter("eslint", {
        json: eslintJson([noVar, sonarMessage]),
        text: "3:7 no-var\n3:7 Stub message. sonarjs/stub",
      });

      mockFileSystem(eslintSonarConfig);

      const { error, stderr, stdout } = runHook(report);

      // The context is printed as JSON, which escapes a Windows path's
      // backslashes, so read it the way the agent does.
      const readOutput = {
        context: () => JSON.parse(stdout).hookSpecificOutput.additionalContext,
        "cursor-context": () => JSON.parse(stdout).additional_context,
        stderr: () => stderr,
      };

      expect(readOutput[report]()).toContain(
        `${path.join("src", "a.ts")}:3:7 error no-var: Unexpected var.`
      );
      expect(stderr + stdout).not.toMatch(/sonarjs|Stub message/u);

      if (report === "stderr") {
        expect(error).toHaveProperty("exitCode", HOOK_FEEDBACK_EXIT_CODE);
      } else {
        expect(error).toBeUndefined();
      }

      // It still fixes and formats, and the report pass changes nothing.
      expect(mockSpawn.mock.calls.map(([cmd]) => cmd)).toEqual([
        "eslint",
        "prettier",
        "eslint",
      ]);
      expect(mockSpawn.mock.calls[0]?.[1]).toContain("--fix");
      expect(mockSpawn.mock.calls[2]?.[1]).not.toContain("--fix");
    }
  );

  test("succeeds and says nothing when only SonarJS's reports are left", () => {
    mockHookLinter("eslint", {
      json: eslintJson([
        sonarMessage,
        {
          message:
            "Unused eslint-disable directive (no problems were reported from 'sonarjs/stub').",
          ruleId: null,
        },
        { ...noVar, severity: 1 },
      ]),
      text: "3:7 Stub message. sonarjs/stub",
    });
    mockFileSystem(eslintSonarConfig);

    expect(runHook("stderr")).toEqual({ stderr: "", stdout: "" });
  });

  test("filters a renamed ESLint plugin by its documentation URL", () => {
    mockHookLinter("eslint", {
      json: eslintJson([noVar, { ...sonarMessage, ruleId: "quality/stub" }], {
        "quality/stub": {
          docs: { url: "https://sonarsource.github.io/rspec/#/rspec/S1/js" },
        },
      }),
      text: "3:7 Stub message. quality/stub",
    });
    mockFileSystem({
      [path.resolve("eslint.config.mjs")]:
        'import quality from "eslint-plugin-sonarjs"; export default [{ plugins: { quality } }];',
    });

    const { stderr } = runHook("stderr");

    expect(stderr).toContain("no-var");
    expect(stderr).not.toMatch(/quality|Stub message/u);
  });

  test("filters a renamed Oxlint plugin by the name in the config", () => {
    mockHookLinter("oxlint", {
      json: oxlintReport([
        ["src/a.ts", "eslint(no-var)"],
        ["src/a.ts", "quality(stub)"],
      ]),
      text: "src/a.ts:3:7 quality(stub)",
    });
    mockFileSystem({
      [path.resolve(".oxlintrc.json")]:
        '{"jsPlugins":[{"name":"quality","specifier":"eslint-plugin-sonarjs"}]}',
    });

    const { stderr } = runHook("stderr");

    expect(stderr).toContain("no-var");
    expect(stderr).not.toContain("quality");
  });

  test("filters SonarJS loaded by a shared config that isn't read", () => {
    mockHookLinter("oxlint", {
      json: oxlintReport([
        ["src/a.ts", "eslint(no-var)"],
        ["src/a.ts", "sonarjs(stub)"],
      ]),
      text: "src/a.ts:3:7 no-var\nsrc/a.ts:3:7 sonarjs(stub)",
    });
    mockFileSystem({
      [path.resolve("oxlint.config.ts")]:
        'import shared from "@acme/oxlint-config"; export default { extends: [shared] };',
    });

    const { stderr } = runHook("stderr");

    expect(stderr).toContain("no-var");
    expect(stderr).not.toContain("sonarjs");
  });

  test("still hands over what a formatter failed on", () => {
    mockHookLinter(
      "eslint",
      { json: eslintJson([sonarMessage]), text: "3:7 sonarjs/stub" },
      { prettier: { status: 2, stdout: "SyntaxError: src/a.ts" } }
    );
    mockFileSystem(eslintSonarConfig);

    const { error, stderr } = runHook("stderr");

    expect(stderr).toBe("SyntaxError: src/a.ts\n");
    expect(error).toHaveProperty("exitCode", HOOK_FEEDBACK_EXIT_CODE);
  });

  test("lints once more only when SonarJS is involved", () => {
    const mockSpawn = mockHookLinter("oxlint", { text: "src/a.ts:3:7 no-var" });

    mockFileSystem({
      [path.resolve("oxlint.config.ts")]: selectedJsPluginConfig("github"),
    });

    const { stderr } = runHook("stderr");

    expect(stderr).toContain("src/a.ts:3:7 no-var");
    expect(mockSpawn.mock.calls.some(([, args]) => args.includes("-f"))).toBe(
      false
    );
  });
});
