import { afterEach, describe, expect, mock, spyOn, test } from "bun:test";
import path from "node:path";
import process from "node:process";

import { getLinterAdapter } from "../src/agent-fix/linters";
import { UltraciteSetupError } from "../src/config-resolution";
import { resetBunCapabilityCache } from "../src/linters/bun";
import type { SpawnSyncOptions } from "../src/spawn-sync";
import { mockFileSystem, restoreFileSystemMock } from "./mock-fs";

const oxlintJson = JSON.stringify({
  diagnostics: [
    {
      code: "eslint(no-eval)",
      filename: "src/bad.ts",
      help: "Avoid eval().",
      labels: [{ span: { column: 13, length: 4, line: 4, offset: 103 } }],
      message: "eval can be harmful.",
      severity: "error",
      url: "https://oxc.rs/docs/guide/usage/linter/rules/eslint/no-eval.html",
    },
  ],
  number_of_files: 1,
});

interface ToolOutput {
  status: number;
  stderr?: string;
  stdout: string;
}

// A Bun that passes the capability check, with the given result for each
// `bun fmt` and `bun lint` run.
const mockBunTools = (tools: { fmt: ToolOutput; lint: ToolOutput }) => {
  resetBunCapabilityCache();

  const spawn = mock(
    (_cmd: string, args: string[], _opts: SpawnSyncOptions): ToolOutput => {
      if (args[0] === "--help") {
        return {
          status: 0,
          stdout: "Commands:\n  lint     Lint JavaScript and TypeScript",
        };
      }

      if (args.includes("--help")) {
        return {
          status: 0,
          stdout:
            "Usage: bun lint [flags]\n      --no-script  Run the linter even if the project has a lint script",
        };
      }

      return args[0] === "fmt" ? tools.fmt : tools.lint;
    }
  );

  mock.module("../src/spawn-sync", () => ({ spawnSync: spawn }));

  return spawn;
};

const biomeJson = JSON.stringify({
  command: "check",
  diagnostics: [
    {
      category: "lint/security/noGlobalEval",
      location: {
        end: { column: 17, line: 4 },
        path: "src/bad.ts",
        start: { column: 13, line: 4 },
      },
      message: "eval() exposes to security risks and performance issues.",
      severity: "error",
    },
  ],
  summary: { errors: 1 },
});

const eslintJson = JSON.stringify({
  metadata: {
    rulesMeta: {
      "no-eval": {
        docs: {
          description: "Disallow the use of `eval()`",
          url: "https://eslint.org/docs/latest/rules/no-eval",
        },
      },
    },
  },
  results: [
    {
      filePath: "/project/src/bad.ts",
      messages: [
        {
          column: 13,
          line: 4,
          message: "eval can be harmful.",
          ruleId: "no-eval",
          severity: 2,
        },
        {
          column: 1,
          fatal: true,
          line: 9,
          message: "Parsing error: Unexpected token",
          ruleId: null,
          severity: 2,
        },
      ],
    },
  ],
});

const biomeExplainOutput = `Summary

- Name: noGlobalEval
- Diagnostic category: lint/security/noGlobalEval

Description

 Disallow the use of global \`eval()\`.

 The \`eval()\` function evaluates the passed string as a _JavaScript_ code.

Examples

Invalid
`;

describe("agent-fix linter adapters", () => {
  afterEach(() => {
    mock.restore();
  });

  test("Vite+ agent fix reports parse errors and retries formatting every original target", () => {
    const spawn = mock((cmd: string, args: string[]) => {
      if (cmd !== "vp") {
        return { status: 0, stdout: "[true,true,false]" };
      }

      if (args[0] === "fmt") {
        return { status: 2 };
      }

      return {
        status: 1,
        stdout:
          '{"diagnostics":[{"filename":"src/bad.ts","message":"Unexpected token"}]}',
      };
    });

    mock.module("../src/spawn-sync", () => ({ spawnSync: spawn }));

    const dir = process.cwd();

    const adapter = getLinterAdapter("oxlint", {
      configPath: path.join(dir, "vite.config.ts"),
      dir,
      fmt: true,
      lint: true,
    });

    const files = ["src/bad.ts", "format-error.json"];

    expect(adapter.fixAndCollect(files, [])).toEqual([
      expect.objectContaining({
        fatal: true,
        file: "src/bad.ts",
        message: "Unexpected token",
      }),
    ]);
    expect(() => adapter.retryFormatting?.(files, [])).toThrow(
      "vp fmt exited with code 2"
    );
    expect(
      spawn.mock.calls
        .filter(([, args]) => args[0] === "fmt")
        .map(([, args]) => args.slice(-2))
    ).toEqual([files, files]);
  });

  test("Vite+ agent type checks keep the config override and force a single JSON reporter", () => {
    const spawn = mock((cmd: string, _args: string[]) => ({
      status: 0,
      stdout: cmd === "vp" ? oxlintJson : "[false,false,true]",
    }));

    mock.module("../src/spawn-sync", () => ({ spawnSync: spawn }));

    const dir = process.cwd();

    const adapter = getLinterAdapter("oxlint", {
      configPath: path.join(dir, "vite.config.ts"),
      dir,
      fmt: true,
      lint: true,
    });

    expect(
      adapter.fixAndCollect(
        ["src/bad.ts"],
        ["--config", "other.ts", "--format", "stylish", "--fix-dangerously"]
      )
    ).toHaveLength(1);
    expect(spawn.mock.calls.slice(1).map(([, args]) => args)).toEqual([
      [
        "lint",
        "--no-error-on-unmatched-pattern",
        "--type-check-only",
        "--config",
        "other.ts",
        "-f",
        "json",
        "src/bad.ts",
      ],
    ]);
  });

  test("reuses Vite+ check settings in each agent verification", () => {
    const spawn = mock((cmd: string, _args: string[]) => ({
      status: 0,
      stdout: cmd === "vp" ? oxlintJson : "[true,true,false]",
    }));

    mock.module("../src/spawn-sync", () => ({ spawnSync: spawn }));

    const dir = process.cwd();

    const adapter = getLinterAdapter("oxlint", {
      configPath: path.join(dir, "vite.config.ts"),
      dir,
      fmt: true,
      lint: true,
    });

    adapter.fixAndCollect(["src/bad.ts"], ["--no-fmt"]);
    adapter.verify("src/bad.ts", []);

    expect(spawn.mock.calls.map(([, args]) => args[0])).toEqual([
      "--input-type=module",
      "lint",
      "lint",
      "lint",
      "fmt",
      "lint",
    ]);
  });

  test.each([0, 1])(
    "Vite+ agent fix preserves format-only exit status %i",
    (status) => {
      const spawn = mock((cmd: string, _args: string[]) =>
        cmd === "vp" ? { status } : { status: 0, stdout: "[true,false,false]" }
      );

      mock.module("../src/spawn-sync", () => ({ spawnSync: spawn }));

      const dir = process.cwd();

      const adapter = getLinterAdapter("oxlint", {
        configPath: path.join(dir, "vite.config.ts"),
        dir,
        fmt: true,
        lint: true,
      });

      const run = () => adapter.fixAndCollect(["src/test.ts"], []);

      if (status === 0) {
        expect(run()).toEqual([]);
      } else {
        expect(run).toThrow("vp fmt exited with code 1");
      }

      expect(spawn.mock.calls.map(([, args]) => args[0])).toEqual([
        "--input-type=module",
        "fmt",
      ]);
    }
  );

  test.each([
    ["[true,true,false]", ["--no-fmt"]],
    ["[false,true,false]", []],
  ] as const)(
    "Vite+ agent fix honors disabled formatting (%s, %j)",
    (settings, flags) => {
      const spawn = mock((cmd: string, _args: string[]) => ({
        status: 0,
        stdout: cmd === "vp" ? oxlintJson : settings,
      }));

      mock.module("../src/spawn-sync", () => ({ spawnSync: spawn }));

      const dir = process.cwd();
      const configPath = path.join(dir, "vite.config.ts");

      const adapter = getLinterAdapter("oxlint", {
        configPath,
        dir,
        fmt: true,
        lint: true,
      });

      expect(adapter.fixAndCollect(["src/bad.ts"], [...flags])).toHaveLength(1);
      expect(spawn.mock.calls.slice(1).map(([, args]) => args)).toEqual([
        [
          "lint",
          "--config",
          configPath,
          "--no-error-on-unmatched-pattern",
          "--fix",
          "src/bad.ts",
        ],
        [
          "lint",
          "--config",
          configPath,
          "--no-error-on-unmatched-pattern",
          "-f",
          "json",
          "src/bad.ts",
        ],
      ]);
    }
  );

  test("oxlint adapter runs oxlint --fix, oxfmt, then a report-only oxlint pass and parses its diagnostics", () => {
    const mockSpawn = mock((cmd: string, args: string[]) => ({
      // The fix pass has nothing left to report; the report pass does.
      status: cmd === "oxlint" && args.includes("-f") ? 1 : 0,
      stdout: cmd === "oxlint" ? oxlintJson : "",
    }));

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    const diagnostics = getLinterAdapter("oxlint").fixAndCollect([], []);

    expect(mockSpawn).toHaveBeenCalledTimes(3);
    const [fixCall, oxfmtCall, collectCall] = mockSpawn.mock.calls;
    expect(fixCall[0]).toBe("oxlint");
    expect(fixCall[1]).toEqual(["--fix", "."]);
    expect(oxfmtCall[0]).toBe("oxfmt");
    expect(oxfmtCall[1]).toEqual([
      "--write",
      "--no-error-on-unmatched-pattern",
      ".",
    ]);
    expect(collectCall[0]).toBe("oxlint");
    expect(collectCall[1]).toEqual(["-f", "json", "."]);

    expect(diagnostics).toEqual([
      {
        column: 13,
        fatal: false,
        file: "src/bad.ts",
        help: "Avoid eval().",
        line: 4,
        message: "eval can be harmful.",
        raw: expect.objectContaining({ code: "eslint(no-eval)" }),
        rule: "no-eval",
        severity: "error",
        url: "https://oxc.rs/docs/guide/usage/linter/rules/eslint/no-eval.html",
      },
    ]);
  });

  test("oxlint adapter runs a second fix pass when the first reports, before the formatter", () => {
    const mockSpawn = mock((cmd: string, _args: string[]) => ({
      status: cmd === "oxlint" ? 1 : 0,
      stdout: cmd === "oxlint" ? oxlintJson : "",
    }));

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    const diagnostics = getLinterAdapter("oxlint").fixAndCollect(
      ["src/bad.ts"],
      ["--unsafe", "--type-aware"]
    );

    const fixArgs = ["--fix-dangerously", "--type-aware", "src/bad.ts"];

    expect(mockSpawn.mock.calls.map(([cmd, args]) => [cmd, args])).toEqual([
      ["oxlint", fixArgs],
      ["oxlint", fixArgs],
      ["oxfmt", ["--write", "--no-error-on-unmatched-pattern", "src/bad.ts"]],
      ["oxlint", ["--type-aware", "-f", "json", "src/bad.ts"]],
    ]);
    // What's handed to the agent still comes from the report-only pass.
    expect(diagnostics).toHaveLength(1);
  });

  test("oxlint adapter names plugin rules as the config does and flags parse errors", () => {
    const stdout = JSON.stringify({
      diagnostics: [
        {
          code: "typescript(no-explicit-any)",
          filename: "src/a.ts",
          message: "Unexpected any.",
        },
        {
          code: "react-doctor(no-barrel-import)",
          filename: "src/a.ts",
          message: "Import directly.",
        },
        { filename: "src/a.ts", message: "Unexpected token" },
        {
          filename: "src/a.ts",
          message:
            "Unused oxlint-disable directive (no problems were reported).",
        },
      ],
    });

    const mockSpawn = mock((cmd: string) => ({
      status: cmd === "oxlint" ? 1 : 0,
      stdout: cmd === "oxlint" ? stdout : "",
    }));

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    const diagnostics = getLinterAdapter("oxlint").fixAndCollect([], []);

    expect(diagnostics.map(({ fatal, rule }) => ({ fatal, rule }))).toEqual([
      { fatal: false, rule: "typescript/no-explicit-any" },
      { fatal: false, rule: "react-doctor/no-barrel-import" },
      { fatal: true, rule: "oxlint" },
      { fatal: false, rule: "oxlint" },
    ]);
  });

  test("oxlint adapter fills help and URL for JS-plugin rules from the plugin", () => {
    // Oxlint's JSON has neither for a rule that comes from a JS plugin. The
    // plugins are loaded for real, from the workspace's own node_modules.
    const stdout = JSON.stringify({
      diagnostics: [
        {
          code: "github(a11y-no-generic-link-text)",
          filename: "src/a.ts",
          message: "Use descriptive link text.",
        },
        {
          code: "react-doctor(no-barrel-import)",
          filename: "src/a.ts",
          message: "Import from a barrel file",
        },
        {
          code: "github(not-a-rule)",
          filename: "src/a.ts",
          message: "unknown rule",
        },
        {
          code: "jsx-a11y(alt-text)",
          filename: "src/a.ts",
          message: "a plugin Ultracite doesn't load",
        },
        {
          code: "jsdoc-js(require-jsdoc)",
          filename: "src/a.ts",
          message: "Missing JSDoc comment.",
        },
        {
          code: "tsdoc(syntax)",
          filename: "src/a.ts",
          message: "tsdoc-undefined-tag",
        },
      ],
    });

    const mockSpawn = mock((cmd: string) => ({
      status: cmd === "oxlint" ? 1 : 0,
      stdout: cmd === "oxlint" ? stdout : "",
    }));

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    // The documentation plugins are installed in the CLI package alone, so
    // the config is named there for `bun test` at the repo root to find them.
    const config = path.join(import.meta.dir, "..", "oxlint.config.ts");

    const [link, barrel, unknownRule, otherPlugin, jsdoc, tsdoc] =
      getLinterAdapter("oxlint").fixAndCollect([], ["-c", config]);

    expect(link.help).toBe("disallow generic link text");
    expect(link.url).toContain("github/eslint-plugin-github");
    expect(barrel.help).toContain("Import from the direct path");
    expect(barrel.url).toBeUndefined();
    expect(unknownRule.help).toBeUndefined();
    expect(unknownRule.url).toBeUndefined();
    expect(otherPlugin.help).toBeUndefined();
    // The documentation plugins are selected separately, and bridged too.
    expect(jsdoc.help).toContain("JSDoc comments");
    expect(jsdoc.url).toContain("eslint-plugin-jsdoc");
    expect(tsdoc.help).toContain("TSDoc standard");
    // Loading four real plugins takes about 20 seconds on a cold Windows
    // runner, well past the default five.
  }, 60_000);

  test("oxlint adapter loads JS plugins from the config that lints the file", () => {
    // Oxlint resolves `jsPlugins` from the config file. This one sits where
    // the plugin isn't installed, so the workspace's own copy doesn't count.
    const elsewhere = path.join(
      path.parse(process.cwd()).root,
      "ultracite-without-plugins"
    );

    const link = {
      code: "github(a11y-no-generic-link-text)",
      message: "Use descriptive link text.",
    };

    const stdout = JSON.stringify({
      diagnostics: [
        { ...link, filename: path.join(elsewhere, "src", "a.ts") },
        { ...link, filename: "src/a.ts" },
      ],
    });

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock((cmd: string) => ({
        status: cmd === "oxlint" ? 1 : 0,
        stdout: cmd === "oxlint" ? stdout : "",
      })),
    }));
    mockFileSystem({
      [path.join(elsewhere, "oxlint.config.ts")]: "",
      [path.join(process.cwd(), "oxlint.config.ts")]: "",
    });

    try {
      const [far, near] = getLinterAdapter("oxlint").fixAndCollect([], []);

      expect(far.help).toBeUndefined();
      expect(near.help).toBe("disallow generic link text");

      // `-c` makes Oxlint lint every file with that config.
      const [farNamed, nearNamed] = getLinterAdapter("oxlint").fixAndCollect(
        [],
        ["-c", path.join(elsewhere, "oxlint.config.ts")]
      );

      expect(farNamed.help).toBeUndefined();
      expect(nearNamed.help).toBeUndefined();
    } finally {
      restoreFileSystemMock();
    }
  });

  test("oxlint adapter maps --unsafe to --fix-dangerously", () => {
    const mockSpawn = mock((cmd: string, _args: string[]) => ({
      status: 0,
      stdout: cmd === "oxlint" ? '{"diagnostics":[]}' : "",
    }));

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    getLinterAdapter("oxlint").fixAndCollect(
      ["src/a.ts"],
      ["--unsafe", "--type-aware"]
    );

    const [fixCall, , collectCall] = mockSpawn.mock.calls;
    expect(fixCall[1]).toContain("--fix-dangerously");
    expect(fixCall[1]).not.toContain("--unsafe");
    expect(fixCall[1]).toContain("--type-aware");
    expect(fixCall[1]).toContain("src/a.ts");
    expect(collectCall[1]).toEqual(["--type-aware", "-f", "json", "src/a.ts"]);
  });

  test("oxlint adapter verify targets the single file", () => {
    const mockSpawn = mock((cmd: string, _args: string[]) => ({
      status: 0,
      stdout: cmd === "oxlint" ? '{"diagnostics":[]}' : "",
    }));

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    getLinterAdapter("oxlint").verify("src/a.ts", []);

    const [fixCall, oxfmtCall, collectCall] = mockSpawn.mock.calls;
    expect(fixCall[1]).toEqual(["--fix", "src/a.ts"]);
    expect(oxfmtCall[1]).toEqual([
      "--write",
      "--no-error-on-unmatched-pattern",
      "src/a.ts",
    ]);
    expect(collectCall[1]).toEqual(["-f", "json", "src/a.ts"]);
  });

  test("oxlint adapter throws on spawn failure", () => {
    const mockSpawn = mock(() => ({ error: new Error("spawn failed") }));
    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    expect(() => getLinterAdapter("oxlint").fixAndCollect([], [])).toThrow(
      "Failed to run oxlint: spawn failed"
    );
  });

  test("oxlint adapter throws on malformed JSON output", () => {
    const mockSpawn = mock((cmd: string) => ({
      status: 0,
      stdout: cmd === "oxlint" ? '{ "diagnostics": [' : "",
    }));

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    expect(() => getLinterAdapter("oxlint").fixAndCollect([], [])).toThrow(
      "Failed to parse JSON output from oxlint"
    );
  });

  test("shows the linter's own error when it couldn't run", () => {
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({
        status: 1,
        stderr: "Found an unknown key `nope`.\n",
        stdout: "",
      })),
    }));

    expect(() => getLinterAdapter("biome").fixAndCollect([], [])).toThrow(
      "biome couldn't run:\n\nFound an unknown key `nope`."
    );
  });

  test("shows the error Oxlint prints for a config it can't load", () => {
    // Oxlint quotes the config, braces and all, where the report would be.
    const stdout =
      "Failed to parse oxlint configuration file.\n\n  x Failed to load config\n  | export default { rules:\n";

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock((cmd: string) =>
        cmd === "oxlint" ? { status: 1, stdout } : { status: 0, stdout: "" }
      ),
    }));

    expect(() => getLinterAdapter("oxlint").fixAndCollect([], [])).toThrow(
      `oxlint couldn't run:\n\n${stdout.trim()}`
    );
  });

  test("oxlint adapter fails when Oxlint fails with nothing to report", () => {
    const report = '{ "diagnostics": [],\n  "number_of_files": 0 }\n';
    const notice = "No files found to lint. Please check your paths.";

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock((cmd: string) =>
        cmd === "oxlint"
          ? { status: 1, stdout: `${notice}\n${report}` }
          : { status: 0, stdout: "" }
      ),
    }));

    expect(() =>
      getLinterAdapter("oxlint").fixAndCollect(["nope.ts"], [])
    ).toThrow(`oxlint couldn't run:\n\n${notice}`);

    const stderr = "error: 1 rule in oxlint.config.ts is not supported";

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock((cmd: string) =>
        cmd === "oxlint"
          ? { status: 2, stderr, stdout: report }
          : { status: 0, stdout: "" }
      ),
    }));

    expect(() => getLinterAdapter("oxlint").fixAndCollect([], [])).toThrow(
      `oxlint couldn't run:\n\n${stderr}`
    );
  });

  test("oxlint adapter reports no issues for a path it has no files to lint", () => {
    // A Markdown file, or one the config ignores, can get a notice ahead of
    // the JSON.
    const mockSpawn = mock(() => ({
      status: 0,
      stdout:
        'No files found to lint. Please check your paths and ignore patterns.\n{ "diagnostics": [],\n  "number_of_files": 0 }\n',
    }));

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    expect(getLinterAdapter("oxlint").fixAndCollect(["notes.md"], [])).toEqual(
      []
    );
    expect(getLinterAdapter("oxlint").verify("notes.md", [])).toEqual([]);
  });

  // bun lint reads the Oxlint config and prints oxlint's JSON report.
  test("bun adapter runs the Oxlint passes through bun lint and bun fmt", () => {
    resetBunCapabilityCache();

    const mockSpawn = mock(
      (_cmd: string, args: string[], _opts: SpawnSyncOptions) => {
        if (args[0] === "--help") {
          return {
            status: 0,
            stdout: "Commands:\n  lint     Lint JavaScript and TypeScript",
          };
        }

        if (args.includes("--help")) {
          return {
            status: 0,
            stdout:
              "Usage: bun lint [flags]\n      --no-script  Run the linter even if the project has a lint script",
          };
        }

        return args[0] === "lint"
          ? { status: 1, stdout: oxlintJson }
          : { status: 0, stdout: "" };
      }
    );

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    const diagnostics = getLinterAdapter("bun").fixAndCollect(
      ["src/bad.ts"],
      ["--unsafe"]
    );

    expect(mockSpawn.mock.calls.map(([cmd, args]) => [cmd, ...args])).toEqual([
      ["bun", "--help"],
      ["bun", "lint", "--no-script", "--help", "--all"],
      // The first fix pass reports, so a second follows, as with Oxlint.
      ["bun", "lint", "--no-script", "--fix-dangerously", "src/bad.ts"],
      ["bun", "lint", "--no-script", "--fix-dangerously", "src/bad.ts"],
      [
        "bun",
        "fmt",
        "--no-script",
        "--write",
        "--no-error-on-unmatched-pattern",
        "src/bad.ts",
      ],
      ["bun", "lint", "--no-script", "-f", "json", "src/bad.ts"],
    ]);

    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatchObject({
      file: "src/bad.ts",
      line: 4,
      rule: "no-eval",
    });
    expect(getLinterAdapter("bun").name).toBe("Bun");
  });

  // `fix --claude --staged`: bun lint gets the flag with the passthrough,
  // and bun fmt has to get it too, or it formats every file in the project.
  test("bun adapter formats only the files bun lint was pointed at", () => {
    resetBunCapabilityCache();

    const mockSpawn = mock(
      (_cmd: string, args: string[], _opts: SpawnSyncOptions) => {
        if (args[0] === "--help") {
          return {
            status: 0,
            stdout: "Commands:\n  lint     Lint JavaScript and TypeScript",
          };
        }

        if (args.includes("--help")) {
          return {
            status: 0,
            stdout:
              "Usage: bun lint [flags]\n      --no-script  Run the linter even if the project has a lint script",
          };
        }

        // A clean report from the linter, and nothing from the formatter.
        return {
          status: 0,
          stdout: args[0] === "lint" ? '{ "diagnostics": [] }' : "",
        };
      }
    );

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    getLinterAdapter("bun").fixAndCollect([], ["--staged", "--type-aware"]);
    getLinterAdapter("bun").fixAndCollect([], ["--changed=origin/main"]);

    const formatCalls = mockSpawn.mock.calls
      .map(([, args]) => args)
      .filter(([tool]) => tool === "fmt");

    // The flags that pick files, and none of the linter's own.
    expect(formatCalls).toEqual([
      [
        "fmt",
        "--no-script",
        "--staged",
        "--write",
        "--no-error-on-unmatched-pattern",
        ".",
      ],
      [
        "fmt",
        "--no-script",
        "--changed=origin/main",
        "--write",
        "--no-error-on-unmatched-pattern",
        ".",
      ],
    ]);
  });

  // The formatter's exit code is kept until the linter has reported. With a
  // config it can't load, `bun fmt` exits 1 and the linter finds nothing, and
  // the run must not end as "no issues remaining".
  test("bun adapter stops on a bun fmt failure the linter doesn't explain", () => {
    mockBunTools({
      fmt: {
        status: 1,
        stderr: "error: Cannot load the configuration file oxfmt.config.ts",
        stdout: "",
      },
      lint: { status: 0, stdout: '{ "diagnostics": [] }' },
    });

    const written: string[] = [];

    const stderr = spyOn(process.stderr, "write").mockImplementation(
      (chunk) => {
        written.push(String(chunk));

        return true;
      }
    );

    try {
      expect(() =>
        getLinterAdapter("bun").fixAndCollect(["src/a.ts"], [])
      ).toThrow("bun fmt exited with code 1");
    } finally {
      stderr.mockRestore();
    }

    expect(written.join("")).toContain("Cannot load the configuration file");
  });

  // A file that doesn't parse fails both tools. The linter reports it as a
  // fatal diagnostic, which is the agent's to repair, so the pass goes on.
  test("bun adapter hands a file bun fmt couldn't parse to the agent", () => {
    mockBunTools({
      fmt: { status: 2, stderr: "error: Unexpected token", stdout: "" },
      lint: {
        status: 1,
        stdout: JSON.stringify({
          diagnostics: [
            {
              filename: "src/broken.ts",
              labels: [
                { span: { column: 24, length: 1, line: 1, offset: 23 } },
              ],
              message: "Unexpected token",
              severity: "error",
            },
          ],
        }),
      },
    });

    const diagnostics = getLinterAdapter("bun").fixAndCollect(
      ["src/broken.ts"],
      []
    );

    expect(diagnostics).toMatchObject([
      { fatal: true, file: "src/broken.ts", message: "Unexpected token" },
    ]);
  });

  // After the agent's repairs, the formatter runs once more over the same
  // files, and whatever it still fails on ends the run.
  test.each([
    [0, []],
    [2, ["--staged"]],
  ])("bun adapter formats again after a repair (exit %i)", (status, flags) => {
    const spawn = mockBunTools({
      fmt: { status, stdout: "" },
      lint: { status: 0, stdout: '{ "diagnostics": [] }' },
    });

    const stderr = spyOn(process.stderr, "write").mockImplementation(
      () => true
    );

    const retry = () =>
      getLinterAdapter("bun").retryFormatting?.(["src/broken.ts"], flags);

    try {
      if (status === 0) {
        expect(retry).not.toThrow();
      } else {
        expect(retry).toThrow(`bun fmt exited with code ${status}`);
      }
    } finally {
      stderr.mockRestore();
    }

    expect(spawn.mock.calls.map(([, args]) => args)).toEqual([
      [
        "fmt",
        "--no-script",
        ...flags,
        "--write",
        "--no-error-on-unmatched-pattern",
        "src/broken.ts",
      ],
    ]);
  });

  test("bun adapter fails with a setup error when Bun has no bun lint", () => {
    resetBunCapabilityCache();

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 1, stderr: "Script not found" })),
    }));

    expect(() => getLinterAdapter("bun").verify("src/bad.ts", [])).toThrow(
      UltraciteSetupError
    );
  });

  test("biome adapter runs check --write with the JSON reporter and parses diagnostics", () => {
    const mockSpawn = mock((_cmd: string, args: string[]) =>
      args[0] === "explain"
        ? { status: 0, stdout: biomeExplainOutput }
        : { status: 1, stdout: biomeJson }
    );

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    const diagnostics = getLinterAdapter("biome").fixAndCollect([], []);

    const [biomeCall, explainCall] = mockSpawn.mock.calls;
    expect(biomeCall[0]).toBe("biome");
    expect(biomeCall[1]).toEqual([
      "check",
      "--write",
      "--no-errors-on-unmatched",
      "--reporter=json",
      "./",
    ]);
    // Biome's JSON reporter carries no help text, so the rule's
    // documentation stands in for it.
    expect(explainCall[1]).toEqual(["explain", "noGlobalEval"]);

    expect(diagnostics).toEqual([
      {
        column: 13,
        fatal: false,
        file: "src/bad.ts",
        help: "Disallow the use of global `eval()`.\n\nThe `eval()` function evaluates the passed string as a _JavaScript_ code.",
        line: 4,
        message: "eval() exposes to security risks and performance issues.",
        raw: expect.objectContaining({
          category: "lint/security/noGlobalEval",
        }),
        rule: "lint/security/noGlobalEval",
        severity: "error",
        url: "https://biomejs.dev/linter/rules/no-global-eval",
      },
    ]);
  });

  test("biome adapter flags parse errors and goes without help Biome can't explain", () => {
    const stdout = JSON.stringify({
      diagnostics: [
        {
          category: "parse",
          location: { path: "src/a.ts" },
          message: "Expected an expression.",
        },
        {
          category: "lint/nursery/noUnknownRuleForTest",
          location: { path: "src/a.ts" },
          message: "message",
        },
      ],
    });

    const mockSpawn = mock((_cmd: string, args: string[]) =>
      args[0] === "explain" ? { status: 1, stdout: "" } : { status: 1, stdout }
    );

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    const [parseError, lint] = getLinterAdapter("biome").fixAndCollect([], []);

    expect(parseError).toMatchObject({ fatal: true, rule: "parse" });
    expect(parseError.url).toBeUndefined();
    expect(lint).toMatchObject({
      fatal: false,
      url: "https://biomejs.dev/linter/rules/no-unknown-rule-for-test",
    });
    expect(lint.help).toBeUndefined();
  });

  test("biome adapter asks once about a rule Biome can't explain", () => {
    const diagnostic = {
      category: "lint/nursery/noUnexplainedRuleForTest",
      location: { path: "src/a.ts" },
      message: "message",
    };

    const stdout = JSON.stringify({ diagnostics: [diagnostic, diagnostic] });

    const mockSpawn = mock((_cmd: string, args: string[]) =>
      args[0] === "explain" ? { status: 1, stdout: "" } : { status: 1, stdout }
    );

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    const diagnostics = getLinterAdapter("biome").fixAndCollect([], []);

    expect(diagnostics).toHaveLength(2);
    expect(
      mockSpawn.mock.calls.filter(([, args]) => args[0] === "explain")
    ).toHaveLength(1);
  });

  test("biome adapter explains a11y rules and links their docs", () => {
    const stdout = JSON.stringify({
      diagnostics: [
        {
          category: "lint/a11y/useKeyWithClickEvents",
          location: { path: "src/card.tsx", start: { column: 3, line: 7 } },
          message:
            "Enforce to have the onClick mouse event with the onKeyUp, the onKeyDown, or the onKeyPress keyboard event.",
          severity: "error",
        },
      ],
    });

    const mockSpawn = mock((_cmd: string, args: string[]) =>
      args[0] === "explain"
        ? {
            status: 0,
            stdout:
              "Summary\n\nDescription\n\n Enforce elements with a click event handler to also have at least one keyboard event handler.\n\nExamples\n",
          }
        : { status: 1, stdout }
    );

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    const [diagnostic] = getLinterAdapter("biome").fixAndCollect([], []);

    expect(mockSpawn.mock.calls.at(-1)?.[1]).toEqual([
      "explain",
      "useKeyWithClickEvents",
    ]);
    expect(diagnostic).toMatchObject({
      help: "Enforce elements with a click event handler to also have at least one keyboard event handler.",
      rule: "lint/a11y/useKeyWithClickEvents",
      url: "https://biomejs.dev/linter/rules/use-key-with-click-events",
    });
  });

  test("biome adapter leaves files Biome couldn't process out of the handoff", () => {
    const stdout = JSON.stringify({
      diagnostics: [
        {
          category: "internalError/io",
          location: { path: "src/read-only.ts" },
          message: "Permission denied (os error 13)",
          severity: "error",
        },
        {
          category: "fs/io",
          location: { path: "src/latin1.ts" },
          message: "stream did not contain valid UTF-8",
          severity: "error",
        },
        {
          category: "check",
          location: { path: "src/data.json" },
          message: "The size of the file is 3.5 MiB, which exceeds the limit",
          severity: "warning",
        },
        {
          category: "lint/suspicious/noDebugger",
          location: { path: "src/a.ts" },
          message: "This is an unexpected use of the debugger statement.",
          severity: "error",
        },
      ],
    });

    const mockSpawn = mock((_cmd: string, args: string[]) =>
      args[0] === "explain" ? { status: 1, stdout: "" } : { status: 1, stdout }
    );

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    const diagnostics = getLinterAdapter("biome").fixAndCollect([], []);

    expect(diagnostics.map(({ file, rule }) => ({ file, rule }))).toEqual([
      { file: "src/a.ts", rule: "lint/suspicious/noDebugger" },
    ]);
  });

  test("biome adapter fails on a path that isn't there", () => {
    const stdout = JSON.stringify({
      diagnostics: [
        {
          category: "fs/cantRead",
          location: { path: "src/nope.ts" },
          message: "Cannot read file.",
          severity: "error",
        },
      ],
    });

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 1, stdout })),
    }));

    expect(() =>
      getLinterAdapter("biome").fixAndCollect(["src/nope.ts"], [])
    ).toThrow("biome couldn't run:\n\nsrc/nope.ts: Cannot read file.");
  });

  test("biome adapter reads path from an object location shape", () => {
    const objectPathJson = JSON.stringify({
      diagnostics: [
        {
          category: "lint/a/b",
          location: { path: { file: "src/other.ts" } },
          message: "message",
          severity: "warning",
        },
      ],
    });

    const mockSpawn = mock(() => ({ status: 0, stdout: objectPathJson }));
    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    const [diagnostic] = getLinterAdapter("biome").fixAndCollect([], []);
    expect(diagnostic.file).toBe("src/other.ts");
    expect(diagnostic.line).toBe(1);
    expect(diagnostic.column).toBe(1);
  });

  test("eslint adapter runs eslint --fix, stylelint, prettier, then a report-only eslint pass", () => {
    const mockSpawn = mock((cmd: string, _args: string[]) => ({
      status: 0,
      stdout: cmd === "eslint" ? eslintJson : "",
    }));

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    const diagnostics = getLinterAdapter("eslint").fixAndCollect([], []);

    const commands = mockSpawn.mock.calls.map((call) => call[0]);
    expect(commands).toEqual(["eslint", "stylelint", "prettier", "eslint"]);

    const [fixCall] = mockSpawn.mock.calls;
    const collectCall = mockSpawn.mock.calls.at(-1);
    expect(fixCall[1]).toEqual(["--fix", "."]);
    expect(collectCall?.[1]).toEqual(["-f", "json-with-metadata", "."]);

    expect(diagnostics).toEqual([
      {
        column: 13,
        fatal: false,
        file: "/project/src/bad.ts",
        help: "Disallow the use of `eval()`",
        line: 4,
        message: "eval can be harmful.",
        raw: expect.objectContaining({ ruleId: "no-eval" }),
        rule: "no-eval",
        severity: "error",
        url: "https://eslint.org/docs/latest/rules/no-eval",
      },
      {
        column: 1,
        fatal: true,
        file: "/project/src/bad.ts",
        help: undefined,
        line: 9,
        message: "Parsing error: Unexpected token",
        raw: expect.objectContaining({ fatal: true }),
        rule: "eslint",
        severity: "error",
        url: undefined,
      },
    ]);
  });

  test("eslint adapter verify skips stylelint for non-style files", () => {
    const mockSpawn = mock((cmd: string) => ({
      status: 0,
      stdout: cmd === "eslint" ? "[]" : "",
    }));

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    getLinterAdapter("eslint").verify("src/a.ts", []);

    const commands = mockSpawn.mock.calls.map((call) => call[0]);
    expect(commands).toEqual(["eslint", "prettier", "eslint"]);
  });

  test("eslint adapter skips Stylelint when it isn't installed", () => {
    const mockSpawn = mock((cmd: string) =>
      cmd === "stylelint"
        ? {
            error: new Error("Command failed with ENOENT: stylelint"),
            errorCode: "ENOENT",
            status: null,
          }
        : { status: 0, stdout: cmd === "eslint" ? "[]" : "" }
    );

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    expect(getLinterAdapter("eslint").fixAndCollect([], [])).toEqual([]);

    const commands = mockSpawn.mock.calls.map((call) => call[0]);
    expect(commands).toEqual(["eslint", "stylelint", "prettier", "eslint"]);
  });

  test("eslint adapter still fails when a required tool isn't installed", () => {
    const mockSpawn = mock((cmd: string) =>
      cmd === "prettier"
        ? {
            error: new Error("Command failed with ENOENT: prettier"),
            errorCode: "ENOENT",
            status: null,
          }
        : { status: 0, stdout: cmd === "eslint" ? "[]" : "" }
    );

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    expect(() => getLinterAdapter("eslint").fixAndCollect([], [])).toThrow(
      "prettier isn't installed in this project"
    );
  });

  test.each([
    ["oxlint", "oxfmt"],
    ["eslint", "prettier"],
  ] as const)("%s adapter stops when %s fails", (linter, formatter) => {
    const mockSpawn = mock((cmd: string) =>
      cmd === formatter
        ? { status: 2, stderr: "bad.json: unexpected end", stdout: "" }
        : { status: 0, stdout: "{}" }
    );

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));

    const stderr = spyOn(process.stderr, "write").mockReturnValue(true);

    try {
      expect(() => getLinterAdapter(linter).fixAndCollect([], [])).toThrow(
        `${formatter} exited with code 2`
      );
    } finally {
      stderr.mockRestore();
    }
  });

  test.each([
    ["oxlint", ["-f", "unix"]],
    ["oxlint", ["--format=unix"]],
    ["biome", ["--reporter=summary"]],
    ["biome", ["--reporter", "summary"]],
  ] as const)("%s adapter drops %j from the JSON report", (linter, flags) => {
    const mockSpawn = mock((_cmd: string, _args: string[]) => ({
      status: 0,
      stdout: "{}",
    }));

    mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));
    getLinterAdapter(linter).fixAndCollect([], [...flags]);

    const report = mockSpawn.mock.calls.at(-1)?.[1] ?? [];

    for (const flag of flags) {
      expect(report.filter((arg) => arg === flag && arg !== "-f")).toEqual([]);
    }

    expect(report.join(" ")).toContain("json");
  });
});
