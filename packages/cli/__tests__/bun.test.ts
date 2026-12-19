import { afterEach, describe, expect, mock, test } from "bun:test";

import { UltraciteSetupError } from "../src/config-resolution";
import { MIN_BUN_VERSION } from "../src/dependencies";
import {
  assertBunCanLint,
  bunFileSelectionArgs,
  hasBunLint,
  isBunTooOld,
  readBunVersion,
  resetBunCapabilityCache,
  spawnBun,
} from "../src/linters/bun";
import type { SpawnSyncOptions } from "../src/spawn-sync";

interface SpawnOutput {
  status: number;
  stderr?: string;
  stdout?: string;
}

// The command column of `bun --help` on Bun 1.5.0.
const BUN_HELP = `Usage: bun <command> [...flags] [...args]

Commands:
  run       ./my-script.ts       Execute a file with Bun
  test                           Run unit tests with Bun
  check                          Type check a TypeScript project
  lint                           Lint JavaScript and TypeScript, like ESLint
  fmt                            Format JavaScript and TypeScript, like Prettier
`;

// A Bun from before the linter. The example script under `run` is picked at
// random from the project's scripts, so it can be `lint`.
const BUN_HELP_WITHOUT_LINT = `Usage: bun <command> [...flags] [...args]

Commands:
  run       ./my-script.ts       Execute a file with Bun
            lint                 Run a package.json script
  test                           Run unit tests with Bun
  fmt                            Format JavaScript and TypeScript, like Prettier
`;

// Lines of `bun lint --help --all` on Bun 1.5.0.
const BUN_LINT_HELP = `Usage: bun lint [flags] [...files, directories or patterns]
  Find and fix problems in JavaScript and TypeScript.

      --staged                           Only lint files that are staged in git
      --no-script        Run the linter even if the project has a lint script
`;

const BUN_LINT_HELP_WITHOUT_NO_SCRIPT = `Usage: bun lint [flags] [...files, directories or patterns]
  Find and fix problems in JavaScript and TypeScript.

      --staged                           Only lint files that are staged in git
`;

// A Bun that answers `bun --help`, `bun --version` and `bun lint --help`.
const mockBun = ({
  help = BUN_HELP,
  lintHelp = { status: 0, stdout: BUN_LINT_HELP },
  version = { status: 0, stdout: "1.5.0\n" },
}: {
  help?: string;
  lintHelp?: SpawnOutput;
  version?: SpawnOutput;
} = {}) => {
  const spawn = mock((_command: string, args: string[]): SpawnOutput => {
    if (args[0] === "--help") {
      return { status: 0, stdout: help };
    }

    return args[0] === "--version" ? version : lintHelp;
  });

  mock.module("../src/spawn-sync", () => ({ spawnSync: spawn }));

  return spawn;
};

const commands = (spawn: ReturnType<typeof mockBun>): string[] =>
  spawn.mock.calls.map(([command, args]) => [command, ...args].join(" "));

afterEach(() => {
  resetBunCapabilityCache();
});

describe("spawnBun", () => {
  test("runs Bun's own tool with --no-script ahead of the arguments", () => {
    const result = { status: 0, stdout: "ok" };

    const spawn = mock(
      (_command: string, _args: string[], _options: SpawnSyncOptions) => result
    );

    mock.module("../src/spawn-sync", () => ({ spawnSync: spawn }));

    expect(spawnBun("lint", ["--fix", "."], { stdio: "inherit" })).toBe(result);
    expect(spawnBun("fmt", ["--check"])).toBe(result);
    expect(spawn.mock.calls).toEqual([
      ["bun", ["lint", "--no-script", "--fix", "."], { stdio: "inherit" }],
      ["bun", ["fmt", "--no-script", "--check"], {}],
    ]);
  });
});

describe("bunFileSelectionArgs", () => {
  test("picks the flags that choose files from Git, in the order given", () => {
    expect(
      bunFileSelectionArgs([
        "--staged",
        "--type-aware",
        "--changed=origin/main",
        "-f",
        "json",
        "--changed",
      ])
    ).toEqual(["--staged", "--changed=origin/main", "--changed"]);
  });

  test.each([
    [[]],
    [["--fix", "--type-aware"]],
    // Not Bun's flags, whatever they start with.
    [["--changed-since", "--stagedfiles", "staged"]],
  ])("picks nothing from %j", (passthrough) => {
    expect(bunFileSelectionArgs(passthrough)).toEqual([]);
  });
});

describe("hasBunLint", () => {
  test("accepts a Bun that lists lint and whose lint help lists --no-script", () => {
    const spawn = mockBun();

    expect(hasBunLint()).toBe(true);
    expect(commands(spawn)).toEqual([
      "bun --help",
      "bun lint --no-script --help --all",
    ]);
  });

  // Such a Bun runs the project's `lint` script for `bun lint --help`, so
  // the question is never asked.
  test("rejects a Bun with no lint command without running bun lint", () => {
    const spawn = mockBun({ help: BUN_HELP_WITHOUT_LINT });

    expect(hasBunLint()).toBe(false);
    expect(commands(spawn)).toEqual(["bun --help"]);
  });

  test.each<[name: string, lintHelp: SpawnOutput, expected: boolean]>([
    [
      "a banner ahead of the help",
      { status: 0, stdout: `bun lint v1.5.0 (9749a871a)\n\n${BUN_LINT_HELP}` },
      true,
    ],
    ["the help on stderr", { status: 0, stderr: BUN_LINT_HELP }, true],
    [
      "the usage on stdout and the options on stderr",
      {
        status: 0,
        stderr:
          "      --no-script        Run the linter even if the project has a lint script\n",
        stdout: "Usage: bun lint [flags]\n",
      },
      true,
    ],
    [
      "help with no --no-script option",
      { status: 0, stdout: BUN_LINT_HELP_WITHOUT_NO_SCRIPT },
      false,
    ],
    // The probe passes the flag itself, so a Bun from before it can name the
    // flag back in an error. Only the list of options counts.
    [
      "an error that names the flag beside the usage",
      {
        status: 1,
        stderr: `error: Invalid option '--no-script'\n\n${BUN_LINT_HELP_WITHOUT_NO_SCRIPT}`,
      },
      false,
    ],
    [
      "a flag that only starts with --no-script",
      {
        status: 0,
        stdout:
          "Usage: bun lint [flags]\n      --no-scripts       Something else\n",
      },
      false,
    ],
    // What a package.json script prints when a Bun runs it instead.
    ["a script's output", { status: 0, stdout: "$ next lint\n" }, false],
    ["no output at all", { status: 1 }, false],
  ])("with %s", (_name, lintHelp, expected) => {
    mockBun({ lintHelp });

    expect(hasBunLint()).toBe(expected);
  });

  test("rejects a Bun that doesn't run", () => {
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ error: new Error("ENOENT"), status: null })),
    }));

    expect(hasBunLint()).toBe(false);
  });
});

describe("readBunVersion", () => {
  test.each<[name: string, version: SpawnOutput, expected: string | null]>([
    ["a release", { status: 0, stdout: "1.5.0\n" }, "1.5.0"],
    [
      "a canary",
      { status: 0, stdout: "1.4.6-canary.1+67ca0d85b\n" },
      "1.4.6-canary.1+67ca0d85b",
    ],
    ["a failed run", { status: 1, stdout: "1.5.0\n" }, null],
    ["no output", { status: 0, stdout: "\n" }, null],
    ["a Bun that isn't there", { status: 127 }, null],
  ])("reads %s", (_name, version, expected) => {
    mockBun({ version });

    expect(readBunVersion()).toBe(expected);
  });
});

describe("isBunTooOld", () => {
  test.each([
    ["1.4.5", true],
    ["1.0.0", true],
    // A canary of the minimum comes before it.
    [`${MIN_BUN_VERSION}-canary.1`, true],
    [MIN_BUN_VERSION, false],
    ["1.5.1", false],
    ["2.0.0", false],
    // Not something to compare, so not something to call old.
    ["", false],
    ["latest", false],
  ])("%s -> %s", (version, expected) => {
    expect(isBunTooOld(version)).toBe(expected);
  });
});

describe("assertBunCanLint", () => {
  test("passes on a Bun that can lint, and asks only once", () => {
    const spawn = mockBun();

    expect(() => assertBunCanLint()).not.toThrow();
    expect(() => assertBunCanLint()).not.toThrow();
    expect(commands(spawn)).toEqual([
      "bun --help",
      "bun lint --no-script --help --all",
    ]);
  });

  test("tells a Bun below the minimum to upgrade, and remembers the answer", () => {
    const spawn = mockBun({
      help: BUN_HELP_WITHOUT_LINT,
      version: { status: 0, stdout: "1.4.5\n" },
    });

    expect(() => assertBunCanLint()).toThrow(UltraciteSetupError);
    expect(() => assertBunCanLint()).toThrow(
      `The Bun provider runs \`bun lint\` and \`bun fmt\`, which need Bun ${MIN_BUN_VERSION} or later. Install or upgrade Bun (\`bun upgrade\`) and try again; \`ultracite doctor\` checks the setup.`
    );
    expect(commands(spawn)).toEqual(["bun --help", "bun --version"]);
  });

  test("says the same when Bun's version can't be read", () => {
    mockBun({ help: "", version: { status: 127 } });

    expect(() => assertBunCanLint()).toThrow(
      `which need Bun ${MIN_BUN_VERSION} or later`
    );
  });

  // A release can be cut from the one before with a few fixes picked onto
  // it, as Bun 1.4.5 was, so one at the minimum can still lack the linter.
  test("doesn't call a Bun at the minimum too old", () => {
    mockBun({
      lintHelp: { status: 0, stdout: BUN_LINT_HELP_WITHOUT_NO_SCRIPT },
      version: { status: 0, stdout: `${MIN_BUN_VERSION}\n` },
    });

    expect(() => assertBunCanLint()).toThrow(
      `The Bun provider runs \`bun lint\` and \`bun fmt\`, and Bun ${MIN_BUN_VERSION} has no \`bun lint\` with the \`--no-script\` flag Ultracite runs it with. Switch to a Bun build that has both and try again; \`ultracite doctor\` checks the setup.`
    );
    expect(() => assertBunCanLint()).not.toThrow(/or later/u);
  });

  test("asks again once the cache is reset", () => {
    mockBun({ help: BUN_HELP_WITHOUT_LINT });

    expect(() => assertBunCanLint()).toThrow(UltraciteSetupError);

    // The same process, after Bun was upgraded.
    const spawn = mockBun();

    expect(() => assertBunCanLint()).toThrow(UltraciteSetupError);

    resetBunCapabilityCache();

    expect(() => assertBunCanLint()).not.toThrow();
    expect(commands(spawn)).toEqual([
      "bun --help",
      "bun lint --no-script --help --all",
    ]);
  });
});
