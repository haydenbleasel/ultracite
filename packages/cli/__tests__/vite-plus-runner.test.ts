import { describe, expect, spyOn, test } from "bun:test";
import path from "node:path";
import process from "node:process";

import { runVitePlusCheck } from "../src/linters/vite-plus-runner";
import * as spawnSyncModule from "../src/spawn-sync";

test.each([
  [{ typeAware: true, typeCheck: true }, true],
  [{ typeAware: false, typeCheck: true }, false],
  [{ typeCheck: true }, false],
] as const)(
  "loads Vite+ check settings for %j through Bun",
  (options, typeCheck) => {
    const runner = path.resolve(
      import.meta.dir,
      "../src/linters/vite-plus-runner.ts"
    );

    const config = { check: { fmt: false }, lint: { options } };

    const result = globalThis.__realSpawnSync(
      process.execPath,
      [
        "--eval",
        `
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const { readVitePlusCheckSettings } = await import(pathToFileURL(process.argv.at(-1)).href);
const dir = mkdtempSync(join(tmpdir(), "ultracite vite plus "));

try {
  const pkg = join(dir, "node_modules", "vite-plus");
  const configPath = join(dir, "vite.config.mjs");
  mkdirSync(pkg, { recursive: true });
  writeFileSync(join(pkg, "package.json"), '{"exports":"./index.mjs"}');
  writeFileSync(join(pkg, "index.mjs"),
    'import { pathToFileURL } from "node:url"; export const resolveConfigFromFile = async (file) => (await import(pathToFileURL(file).href)).default;');
  writeFileSync(configPath, 'export default ${JSON.stringify(config)};');
  console.log(JSON.stringify(readVitePlusCheckSettings({ configPath, dir })));
} finally {
  rmSync(dir, { recursive: true, force: true });
}
`,
        "--",
        runner,
      ],
      { stdio: "pipe" }
    );

    expect(result).toMatchObject({
      status: 0,
      stdout: JSON.stringify({ fmt: false, lint: true, typeCheck }),
    });
  }
);

describe("Vite+ check execution", () => {
  const dir = process.cwd();
  const configPath = path.join(dir, "vite.config.ts");
  const setup = { configPath, dir, fmt: true, lint: true };

  test("rejects lint arguments when the config disables lint and type checks", () => {
    const spawn = spyOn(spawnSyncModule, "spawnSync")
      .mockClear()
      .mockReturnValueOnce({ status: 0, stdout: "[true,false,false]" });

    try {
      expect(() =>
        runVitePlusCheck(setup, ["src/test.ts"], ["--type-aware"], {
          fix: true,
        })
      ).toThrow(
        "Cannot pass lint arguments with linting and type checking disabled: --type-aware"
      );
      expect(spawn).toHaveBeenCalledTimes(1);
    } finally {
      spawn.mockRestore();
    }
  });

  test("keeps formatting disabled when a reporter requires split execution", () => {
    const spawn = spyOn(spawnSyncModule, "spawnSync")
      .mockClear()
      .mockReturnValueOnce({ status: 0, stdout: "[false,true,false]" })
      .mockReturnValue({ status: 0 });

    try {
      runVitePlusCheck(setup, ["src/test.ts"], ["-f", "json"], { fix: true });

      expect(spawn.mock.calls.slice(1).map(([, args]) => args)).toEqual([
        [
          "lint",
          "--config",
          configPath,
          "--no-error-on-unmatched-pattern",
          "--fix",
          "-f",
          "json",
          "src/test.ts",
        ],
      ]);
    } finally {
      spawn.mockRestore();
    }
  });

  test("preserves the explicit formatter config when linting is disabled", () => {
    const spawn = spyOn(spawnSyncModule, "spawnSync")
      .mockClear()
      .mockReturnValueOnce({ status: 0, stdout: "[true,true,true]" })
      .mockReturnValue({ status: 0 });

    try {
      runVitePlusCheck(
        setup,
        ["src/test.ts"],
        ["--no-lint", "--config", "other.ts", "-f", "json"],
        {}
      );

      expect(spawn.mock.calls.slice(1).map(([, args]) => args)).toEqual([
        [
          "fmt",
          "--check",
          "--no-error-on-unmatched-pattern",
          "--config",
          "other.ts",
          "src/test.ts",
        ],
        [
          "lint",
          "--config",
          configPath,
          "--no-error-on-unmatched-pattern",
          "--type-check-only",
          "-f",
          "json",
          "src/test.ts",
        ],
      ]);
    } finally {
      spawn.mockRestore();
    }
  });

  test.each([
    ["separate", ["-f", "json"]],
    ["long", ["--format=json"]],
    ["short", ["-fjson"]],
  ] as const)(
    "accepts a %s reporter with both lint and fmt disabled",
    (_name, flags) => {
      const spawn = spyOn(spawnSyncModule, "spawnSync")
        .mockClear()
        .mockReturnValueOnce({ status: 0, stdout: "[true,true,true]" })
        .mockReturnValue({ status: 0 });

      try {
        runVitePlusCheck(
          setup,
          ["src/test.ts"],
          ["--no-lint", "--no-fmt", ...flags],
          {}
        );

        expect(spawn.mock.calls.slice(1).map(([, args]) => args)).toEqual([
          [
            "lint",
            "--config",
            configPath,
            "--no-error-on-unmatched-pattern",
            "--type-check-only",
            ...flags,
            "src/test.ts",
          ],
        ]);
      } finally {
        spawn.mockRestore();
      }
    }
  );

  test("preserves the reporter and skips fixes in type-check-only mode", () => {
    const spawn = spyOn(spawnSyncModule, "spawnSync")
      .mockClear()
      .mockReturnValueOnce({ status: 0, stdout: "[false,false,true]" })
      .mockReturnValue({ status: 0 });

    try {
      runVitePlusCheck(
        setup,
        ["src/test.ts"],
        ["-f", "json", "--fix-dangerously", "--fix-suggestions"],
        {}
      );

      expect(spawn.mock.calls.slice(1).map(([, args]) => args)).toEqual([
        [
          "lint",
          "--config",
          configPath,
          "--no-error-on-unmatched-pattern",
          "--type-check-only",
          "-f",
          "json",
          "src/test.ts",
        ],
      ]);
    } finally {
      spawn.mockRestore();
    }
  });

  test.each([
    ["separate", ["--format", "json"]],
    ["long", ["--format=json"]],
    ["short", ["-fjson"]],
  ] as const)(
    "drops the %s lint reporter when only formatting runs",
    (_name, flags) => {
      const spawn = spyOn(spawnSyncModule, "spawnSync")
        .mockClear()
        .mockReturnValueOnce({ status: 0, stdout: "[true,true,false]" })
        .mockReturnValue({ status: 0 });

      try {
        runVitePlusCheck(setup, ["src/test.ts"], ["--no-lint", ...flags], {});

        expect(spawn.mock.calls.slice(1).map(([, args]) => args)).toEqual([
          [
            "fmt",
            "--config",
            configPath,
            "--check",
            "--no-error-on-unmatched-pattern",
            "src/test.ts",
          ],
        ]);
      } finally {
        spawn.mockRestore();
      }
    }
  );

  test("runs composite checks from the config directory on caller-relative targets", () => {
    const spawn = spyOn(spawnSyncModule, "spawnSync")
      .mockClear()
      .mockReturnValue({ status: 0 });

    const parent = path.dirname(dir);

    try {
      runVitePlusCheck({ ...setup, dir: parent }, ["src/test.ts"], [], {});

      expect(spawn).toHaveBeenCalledWith(
        "vp",
        [
          "check",
          "--continue-on-error",
          "--no-error-on-unmatched-pattern",
          path.join(dir, "src/test.ts"),
        ],
        { cwd: parent }
      );
    } finally {
      spawn.mockRestore();
    }
  });
});
