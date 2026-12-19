import { afterEach, describe, expect, mock, spyOn, test } from "bun:test";
import path from "node:path";
import process from "node:process";

import { log } from "@clack/prompts";

import { check } from "../src/commands/check";
import { UltraciteSetupError } from "../src/config-resolution";
import { MIN_BUN_VERSION } from "../src/dependencies";
import { resetBunCapabilityCache } from "../src/linters/bun";
import { STYLELINT_MISSING_MESSAGE } from "../src/run-command";
import type { SpawnSyncOptions } from "../src/spawn-sync";
import { mockFileSystem, restoreFileSystemMock } from "./mock-fs";

// A Bun with `bun lint` lists the command in `bun --help`, and prints its
// usage, `--no-script` among its flags, for `bun lint --help --all`.
const BUN_HELP =
  "Commands:\n  check    Type check a TypeScript project\n  lint     Lint JavaScript and TypeScript, like ESLint\n  fmt      Format JavaScript and TypeScript, like Prettier";

// A release build, such as Bun 1.4.4, has `bun fmt` but no `bun lint`. The
// example script under `run` is picked at random.
const BUN_HELP_WITHOUT_LINT =
  "Commands:\n  run      ./my-script.ts   Execute a file with Bun\n           lint             Run a package.json script\n  fmt      Format JavaScript and TypeScript, like Prettier";

const BUN_LINT_HELP =
  "Usage: bun lint [flags]\n      --no-script  Run the linter even if the project has a lint script";

const mockBunSpawn = (
  run: (args: string[]) => { status: number } = () => ({ status: 0 })
) => {
  resetBunCapabilityCache();

  const mockSpawn = mock(
    (_cmd: string, args: string[], _opts: SpawnSyncOptions) => {
      if (args[0] === "--help") {
        return { status: 0, stdout: BUN_HELP };
      }

      return args.includes("--help")
        ? { status: 0, stdout: BUN_LINT_HELP }
        : run(args);
    }
  );

  mock.module("../src/spawn-sync", () => ({
    spawnSync: mockSpawn,
  }));
  mock.module("../src/utils", () => ({
    detectLinter: mock(() => "bun"),
  }));

  return mockSpawn;
};

describe("check", () => {
  afterEach(() => {
    mock.restore();
  });

  test("runs biome check with default options", () => {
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

    check();

    expect(mockSpawn).toHaveBeenCalled();
    const [callArgs] = mockSpawn.mock.calls;
    expect(callArgs[0]).toBe("biome");
    expect(callArgs[1]).toContain("check");
    expect(callArgs[1]).toContain("--no-errors-on-unmatched");
    expect(callArgs[1]).toContain("./");
  });

  test("runs biome check with specific files", () => {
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

    check(["src/index.ts", "src/test.ts"]);

    expect(mockSpawn).toHaveBeenCalled();
    const [callArgs] = mockSpawn.mock.calls;
    expect(callArgs[1]).toContain("src/index.ts");
    expect(callArgs[1]).toContain("src/test.ts");
  });

  test("passes through unknown options to biome", () => {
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

    check([], ["--diagnostic-level=error", "--error-on-warnings"]);

    expect(mockSpawn).toHaveBeenCalled();
    const [callArgs] = mockSpawn.mock.calls;
    expect(callArgs[1]).toContain("--diagnostic-level=error");
    expect(callArgs[1]).toContain("--error-on-warnings");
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

    check(["src/my file.ts"]);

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

    check([routeGroupFile]);

    expect(mockSpawn).toHaveBeenCalled();
    const [callArgs] = mockSpawn.mock.calls;
    expect(callArgs[1]).toContain(routeGroupFile);
  });

  test("throws LinterExitError when biome check finds errors", () => {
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

    expect(() => check()).toThrow("Biome exited with code 1");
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

    expect(() => check()).toThrow("Failed to run Biome: spawn failed");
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

    expect(() => check()).toThrow(
      new UltraciteSetupError(
        "No linter configuration found. Run `ultracite init` to set up a linter."
      )
    );
  });

  test("handles files the tools don't support the way fix does", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "oxlint"),
    }));

    check(["README.md", "Dockerfile", "src/index.ts"]);

    const calls = new Map(
      mockSpawn.mock.calls.map(([command, args]) => [command, args])
    );

    expect(calls.get("oxfmt")).toContain("--no-error-on-unmatched-pattern");
    expect(calls.get("oxlint")).toEqual(["src/index.ts"]);

    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "eslint"),
    }));
    mockSpawn.mockClear();
    check(["Dockerfile"]);

    const prettierArgs = mockSpawn.mock.calls.find(
      ([command]) => command === "prettier"
    )?.[1];

    expect(prettierArgs).toContain("--ignore-unknown");
  });

  test("skips Oxlint when no file is one it lints", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
      })
    );

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "oxlint"),
    }));

    check(["README.md"]);

    expect(mockSpawn.mock.calls.map(([command]) => command)).toEqual(["oxfmt"]);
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
    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "eslint"),
    }));

    expect(() => check()).not.toThrow();
    expect(warn).toHaveBeenCalledWith(STYLELINT_MISSING_MESSAGE);
  });

  test("fails when Stylelint exits non-zero", () => {
    const mockSpawn = mock(
      (cmd: string, _args: string[], _opts: SpawnSyncOptions) =>
        cmd === "stylelint" ? { status: 1 } : { status: 0 }
    );

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "eslint"),
    }));

    expect(() => check()).toThrow("Stylelint exited with code 1");
  });

  test("reports a missing tool after running the others", () => {
    const mockSpawn = mock(
      (cmd: string, _args: string[], _opts: SpawnSyncOptions) =>
        cmd === "oxfmt"
          ? {
              error: new Error("Command failed with ENOENT: oxfmt"),
              errorCode: "ENOENT",
              status: null,
            }
          : { status: 0 }
    );

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "oxlint"),
    }));

    expect(() => check()).toThrow(UltraciteSetupError);
    expect(mockSpawn.mock.calls.map(([command]) => command)).toEqual([
      "oxfmt",
      "oxlint",
    ]);
  });

  test("runs eslint check when linter is eslint (runs prettier, eslint, stylelint)", () => {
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

    check();

    expect(mockSpawn).toHaveBeenCalledTimes(3);
    const [prettierCall, eslintCall, stylelintCall] = mockSpawn.mock.calls;
    expect(prettierCall[0]).toBe("prettier");
    expect(prettierCall[1]).toContain("--check");
    expect(eslintCall[0]).toBe("eslint");
    expect(stylelintCall[0]).toBe("stylelint");
  });

  test("runs eslint check with specific files", () => {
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

    check(["src/index.ts"]);

    // stylelint is skipped because no CSS-like targets remain after filtering
    expect(mockSpawn).toHaveBeenCalledTimes(2);
    const [, eslintCall] = mockSpawn.mock.calls;
    expect(eslintCall[1]).toContain("src/index.ts");
  });

  test("eslint check scopes stylelint to style files and directories", () => {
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

    check(["src/styles.css", "src/index.ts", "lib"]);

    expect(mockSpawn).toHaveBeenCalledTimes(3);
    const [prettierCall, eslintCall, stylelintCall] = mockSpawn.mock.calls;
    expect(prettierCall[0]).toBe("prettier");
    expect(eslintCall[0]).toBe("eslint");
    expect(stylelintCall[0]).toBe("stylelint");
    expect(stylelintCall[1]).toContain("--allow-empty-input");
    expect(stylelintCall[1]).toContain("src/styles.css");
    expect(stylelintCall[1]).toContain("lib/**/*.{css,scss,less}");
    expect(stylelintCall[1]).not.toContain("src/index.ts");
  });

  test("eslint check runs stylelint with a style glob when no files given", () => {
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

    check();

    expect(mockSpawn).toHaveBeenCalledTimes(3);
    const [prettierCall, eslintCall, stylelintCall] = mockSpawn.mock.calls;
    expect(prettierCall[0]).toBe("prettier");
    expect(eslintCall[0]).toBe("eslint");
    expect(stylelintCall[0]).toBe("stylelint");
    expect(stylelintCall[1]).toEqual([
      "--allow-empty-input",
      "**/*.{css,scss,less}",
    ]);
  });

  test("eslint check throws on spawn error", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        error: new Error("prettier spawn failed"),
        status: null,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "eslint"),
    }));

    expect(() => check()).toThrow(
      "Failed to run Prettier: prettier spawn failed"
    );
  });

  test("eslint check throws on eslint spawn error", () => {
    let callCount = 0;

    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => {
        callCount += 1;

        // prettier succeeds
        if (callCount === 1) {
          return { status: 0 };
        }

        return {
          error: new Error("eslint spawn failed"),
          status: null,
        };
      }
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "eslint"),
    }));

    expect(() => check()).toThrow("Failed to run ESLint: eslint spawn failed");
  });

  test("eslint check throws on stylelint spawn error", () => {
    let callCount = 0;

    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => {
        callCount += 1;

        // prettier and eslint succeed
        if (callCount <= 2) {
          return { status: 0 };
        }

        return {
          error: new Error("stylelint spawn failed"),
          status: null,
        };
      }
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "eslint"),
    }));

    expect(() => check()).toThrow(
      "Failed to run Stylelint: stylelint spawn failed"
    );
  });

  test("runs oxlint check when linter is oxlint (runs oxfmt, oxlint)", () => {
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

    check();

    expect(mockSpawn).toHaveBeenCalledTimes(2);
    const [oxfmtCall, oxlintCall] = mockSpawn.mock.calls;
    expect(oxfmtCall[0]).toBe("oxfmt");
    expect(oxfmtCall[1]).toContain("--check");
    expect(oxlintCall[0]).toBe("oxlint");
  });

  test("runs oxlint check with specific files", () => {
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

    check(["src/index.ts"]);

    expect(mockSpawn).toHaveBeenCalledTimes(2);
    const [, oxlintCall] = mockSpawn.mock.calls;
    expect(oxlintCall[1]).toContain("src/index.ts");
  });

  test("oxlint check throws on spawn error", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        error: new Error("oxfmt spawn failed"),
        status: null,
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "oxlint"),
    }));

    expect(() => check()).toThrow("Failed to run oxfmt: oxfmt spawn failed");
  });

  test("eslint check throws LinterExitError on failure", () => {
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

    expect(() => check()).toThrow("Prettier exited with code 1");
  });

  test("oxlint check throws LinterExitError on failure", () => {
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

    expect(() => check()).toThrow("oxfmt exited with code 1");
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

    check([], ["--type-aware"]);

    expect(mockSpawn).toHaveBeenCalledTimes(2);
    const [, oxlintCall] = mockSpawn.mock.calls;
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

    check([], ["--type-check"]);

    expect(mockSpawn).toHaveBeenCalledTimes(2);
    const [, oxlintCall] = mockSpawn.mock.calls;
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

    check([], ["--type-aware", "--type-check"]);

    expect(mockSpawn).toHaveBeenCalledTimes(2);
    const [, oxlintCall] = mockSpawn.mock.calls;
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

    check([], []);

    expect(mockSpawn).toHaveBeenCalledTimes(2);
    const [, oxlintCall] = mockSpawn.mock.calls;
    expect(oxlintCall[1]).not.toContain("--type-aware");
    expect(oxlintCall[1]).not.toContain("--type-check");
  });

  test("oxlint check still runs oxlint when oxfmt reports formatting issues", () => {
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

    expect(() => check()).toThrow("oxfmt exited with code 1");
    expect(mockSpawn).toHaveBeenCalledTimes(2);
    const [, oxlintCall] = mockSpawn.mock.calls;
    expect(oxlintCall[0]).toBe("oxlint");
  });

  test("eslint check still runs eslint and stylelint when prettier reports issues", () => {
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

    expect(() => check()).toThrow("Prettier exited with code 1");
    expect(mockSpawn).toHaveBeenCalledTimes(3);
    const [, eslintCall, stylelintCall] = mockSpawn.mock.calls;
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

    check(["src/my file.ts"]);

    // Shell interpretation is disabled inside the spawn-sync adapter (see
    // spawn-sync.test.ts), so a spaced filename must survive as one argument.
    const [firstCall] = mockSpawn.mock.calls;
    const [command, args] = firstCall;
    expect(command).toBe("biome");
    expect(args).toContain("src/my file.ts");
  });

  test("runs bun fmt --check, then bun lint, when the linter is bun", () => {
    const mockSpawn = mockBunSpawn();

    check(["src/index.ts", "README.md"], ["--type-aware"]);

    expect(mockSpawn.mock.calls.map(([cmd, args]) => [cmd, ...args])).toEqual([
      ["bun", "--help"],
      ["bun", "lint", "--no-script", "--help", "--all"],
      [
        "bun",
        "fmt",
        "--no-script",
        "--check",
        "--no-error-on-unmatched-pattern",
        "src/index.ts",
        "README.md",
      ],
      // Like Oxlint, bun lint fails on a file it doesn't lint.
      ["bun", "lint", "--no-script", "--type-aware", "src/index.ts"],
    ]);
  });

  // Other flags only reach bun lint, so bun fmt would otherwise check the
  // whole project.
  test("checks the same Git-selected files with both Bun tools", () => {
    const mockSpawn = mockBunSpawn();

    check([], ["--changed=origin/dev", "--type-aware"]);

    expect(mockSpawn.mock.calls.map(([, args]) => args)).toEqual([
      ["--help"],
      ["lint", "--no-script", "--help", "--all"],
      [
        "fmt",
        "--no-script",
        "--check",
        "--no-error-on-unmatched-pattern",
        "--changed=origin/dev",
        ".",
      ],
      ["lint", "--no-script", "--changed=origin/dev", "--type-aware", "."],
    ]);
  });

  // Without --no-script, `bun lint` runs a package.json "lint" script
  // instead of linting.
  test("runs Bun's own tools whatever scripts the project has", () => {
    const mockSpawn = mockBunSpawn();

    check();

    // The first two calls are the capability probe.
    const toolCalls = mockSpawn.mock.calls.slice(2);
    expect(toolCalls.map(([, args]) => args.slice(0, 2))).toEqual([
      ["fmt", "--no-script"],
      ["lint", "--no-script"],
    ]);
  });

  test("bun check still runs bun lint when bun fmt reports issues", () => {
    const mockSpawn = mockBunSpawn((args) => ({
      status: args[0] === "fmt" ? 1 : 0,
    }));

    expect(() => check()).toThrow("bun fmt exited with code 1");
    expect(mockSpawn.mock.calls.at(-1)?.[1][0]).toBe("lint");
  });

  // The help is found wherever Bun prints it, so a release that leads with
  // a banner, or prints help to stderr, is still one Ultracite can run.
  test.each<[name: string, help: { stderr?: string; stdout?: string }]>([
    [
      "after a banner",
      { stdout: `bun lint v1.6.0 (abc1234)\n\n${BUN_LINT_HELP}` },
    ],
    ["on stderr", { stderr: BUN_LINT_HELP, stdout: "" }],
  ])("accepts bun lint's help %s", (_name, help) => {
    resetBunCapabilityCache();

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock((_cmd: string, args: string[]) => {
        if (args[0] === "--help") {
          return { status: 0, stdout: BUN_HELP };
        }

        return args.includes("--help") ? { status: 0, ...help } : { status: 0 };
      }),
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "bun"),
    }));

    expect(() => check()).not.toThrow();
  });

  // The probe passes --no-script itself, so a Bun without the flag can name
  // it in an error. Only the help's list of options counts.
  test("fails with a setup error when Bun only names --no-script in an error", () => {
    resetBunCapabilityCache();

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock((_cmd: string, args: string[]) =>
        args[0] === "--help"
          ? { status: 0, stdout: BUN_HELP }
          : {
              status: 1,
              stderr:
                "error: Invalid option '--no-script'\n\nUsage: bun lint [flags]\n      --threads <n>",
              stdout: "",
            }
      ),
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "bun"),
    }));

    expect(() => check()).toThrow(UltraciteSetupError);
  });

  // spawnBun relies on --no-script, which came after bun lint itself.
  test("fails with a setup error when Bun's bun lint has no --no-script", () => {
    resetBunCapabilityCache();

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock((_cmd: string, args: string[]) => ({
        status: 0,
        stdout:
          args[0] === "--help"
            ? BUN_HELP
            : "Usage: bun lint [flags]\n      --threads <n>",
      })),
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "bun"),
    }));

    expect(() => check()).toThrow(UltraciteSetupError);
  });

  // Such a Bun runs the project's `lint` script for any `bun lint`, so the
  // probe must never get that far.
  test("fails with a setup error, and runs no lint script, when Bun has no bun lint", () => {
    resetBunCapabilityCache();

    const mockSpawn = mock((_cmd: string, args: string[]) => {
      if (args[0] === "--help") {
        return { status: 0, stdout: BUN_HELP_WITHOUT_LINT };
      }

      return args[0] === "--version"
        ? { status: 0, stdout: "1.4.2\n" }
        : { status: 0, stdout: "$ next lint" };
    });

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "bun"),
    }));

    expect(() => check()).toThrow(UltraciteSetupError);
    expect(() => check()).toThrow(
      `which need Bun ${MIN_BUN_VERSION} or later. Install or upgrade Bun`
    );
    // `bun --help`, then `bun --version` for the message, once: the answer
    // is cached.
    expect(mockSpawn.mock.calls.map(([cmd, args]) => [cmd, ...args])).toEqual([
      ["bun", "--help"],
      ["bun", "--version"],
    ]);
  });

  // A release can be cut from the one before with a few fixes picked onto
  // it, as Bun 1.4.5 was, so a Bun at the minimum can still lack bun lint.
  // Telling it that it needs a version it already has would contradict
  // itself.
  test("says a Bun at the minimum has no bun lint instead of calling it too old", () => {
    resetBunCapabilityCache();

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock((_cmd: string, args: string[]) => ({
        status: 0,
        stdout:
          args[0] === "--version"
            ? `${MIN_BUN_VERSION}\n`
            : BUN_HELP_WITHOUT_LINT,
      })),
    }));
    mock.module("../src/utils", () => ({
      detectLinter: mock(() => "bun"),
    }));

    expect(() => check()).toThrow(
      `The Bun provider runs \`bun lint\` and \`bun fmt\`, and Bun ${MIN_BUN_VERSION} has no \`bun lint\` with the \`--no-script\` flag Ultracite runs it with.`
    );
    expect(() => check()).not.toThrow(/or later/u);
  });

  // A biome.jsonc extending ultracite, with no ultracite in node_modules: Biome
  // would fail here with an opaque "module not found", so we stop first.
  //
  // Keep this the last test in the block. It is the first here to mock
  // node:fs, and Bun 1.5.0 can then unload utils.ts when an earlier test file
  // had loaded it (it does in CI on Windows), so a later mock of utils no
  // longer reaches check.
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
      expect(() => check()).toThrow(/could not be resolved/u);
      expect(mockSpawn).not.toHaveBeenCalled();
    } finally {
      restoreFileSystemMock();
    }
  });
});

const vitePlusProject = (extra: Record<string, string> = {}) => ({
  [path.join(process.cwd(), "package.json")]:
    '{"devDependencies":{"vite-plus":"1.9.0"}}',
  [path.join(process.cwd(), "vite.config.ts")]: `
import core from "ultracite/oxlint/core";
import fmt from "ultracite/oxfmt";

export default { fmt, lint: { env: core.env, extends: [core] } };
`,
  ...extra,
});

const runCheck = (
  files: Record<string, string>,
  targets: string[],
  passthrough: string[]
) => {
  const mockSpawn = mock(
    (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
      status: 0,
    })
  );

  mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));
  mockFileSystem(files);

  try {
    check(targets, passthrough);
  } finally {
    restoreFileSystemMock();
  }

  return mockSpawn.mock.calls;
};

// A Vite+ project with Ultracite's presets in vite.config.ts: `vp` runs the
// config's lint and fmt blocks, so Oxlint and oxfmt aren't spawned themselves.
describe("check on a Vite+ setup", () => {
  test("runs vp check once, from the directory of the Vite+ config", () => {
    expect(runCheck(vitePlusProject(), ["src/index.ts"], ["--quiet"])).toEqual([
      [
        "vp",
        [
          "check",
          "--continue-on-error",
          "--no-error-on-unmatched-pattern",
          "--quiet",
          "src/index.ts",
        ],
        { cwd: process.cwd(), stdio: "inherit" },
      ],
    ]);
  });

  test("leaves the files to vp when none are named", () => {
    const [[command, args]] = runCheck(vitePlusProject(), [], []);

    expect(command).toBe("vp");
    expect(args).toEqual([
      "check",
      "--continue-on-error",
      "--no-error-on-unmatched-pattern",
    ]);
  });

  // Vite+ only reads the lint block when no Biome or ESLint config sits
  // beside it, and init refuses to merge the presets next to one.
  test("runs Biome, not vp, for a Biome config beside the Vite+ config", () => {
    const calls = runCheck(
      vitePlusProject({ [path.join(process.cwd(), "biome.json")]: "{}" }),
      [],
      []
    );

    expect(calls.map(([command]) => command)).toEqual(["biome"]);
  });
});
