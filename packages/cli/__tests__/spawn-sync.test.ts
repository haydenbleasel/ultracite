import { describe, expect, test } from "bun:test";
import os from "node:os";
import path from "node:path";
import process from "node:process";

// Other test files mock ../src/spawn-sync globally, so the real
// implementation is captured (and typed via `declare global`) by preload.ts
// before any mock is registered.
const spawnSync = globalThis.__realSpawnSync;

const node = process.execPath;

// The launchers package managers write to node_modules/.bin, each running the
// script beside .bin with the arguments it was given. The Windows ones are the
// lines of npm's and pnpm's that run it. cmd.exe reads the arguments again
// where they say `%*`, and pnpm's is inside a block that a bare `)` would end.
const binShims = (runtime: string): [name: string, lines: string[]][] =>
  process.platform === "win32"
    ? [
        [
          "npm",
          [
            "@ECHO off",
            "GOTO start",
            ":find_dp0",
            "SET dp0=%~dp0",
            "EXIT /b",
            ":start",
            "SETLOCAL",
            "CALL :find_dp0",
            `SET "_prog=${runtime}"`,
            String.raw`endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\..\print-args.js" %*`,
          ],
        ],
        [
          "pnpm",
          [
            "@SETLOCAL",
            String.raw`@IF EXIST "%~dp0\node.exe" (`,
            String.raw`  "%~dp0\node.exe"  "%~dp0\..\print-args.js" %*`,
            ") ELSE (",
            "  @SET PATHEXT=%PATHEXT:;.JS;=;%",
            String.raw`  "${runtime}"  "%~dp0\..\print-args.js" %*`,
            ")",
          ],
        ],
      ]
    : [
        [
          "shell",
          [
            "#!/bin/sh",
            `exec "${runtime}" "$(dirname "$0")/../print-args.js" "$@"`,
          ],
        ],
      ];

describe("spawnSync", () => {
  test("maps a clean exit to status 0 with captured stdout", () => {
    const result = spawnSync(node, ["-e", "console.log('hello')"]);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("hello");
  });

  test("maps a non-zero exit to its status code", () => {
    const result = spawnSync(node, ["-e", "process.exit(3)"]);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(3);
  });

  // On Windows execa would run an unresolvable command through cmd.exe, which
  // exits 1 instead of failing to spawn; spawnSync resolves it first so every
  // platform reports the same spawn failure.
  test("reports a missing command as ENOENT on every platform", () => {
    const result = spawnSync("definitely-not-a-real-command", []);

    expect(result.error).toBeInstanceOf(Error);
    expect(result.errorCode).toBe("ENOENT");
    expect(result.status).toBeNull();
  });

  // Running `./node_modules/.bin/ultracite check` directly (or from a global
  // install) doesn't put the project's .bin on PATH; the linters must still
  // be found there.
  test("finds binaries in the project's node_modules/.bin without PATH", () => {
    const originalPath = process.env.PATH;
    // Keep only the directory Node lives in: the bin shims run through it.
    process.env.PATH = path.dirname(Bun.which("node") ?? node);

    try {
      const result = spawnSync("oxlint", ["--version"]);

      expect(result.error).toBeUndefined();
      expect(result.status).toBe(0);
    } finally {
      process.env.PATH = originalPath;
    }
  });

  // cmd.exe skips the current directory when this is set, but the
  // node_modules/.bin directories execa prepends to PATH still count.
  test("finds project binaries when NODEFAULTCURRENTDIRECTORYINEXEPATH is set", () => {
    process.env.NODEFAULTCURRENTDIRECTORYINEXEPATH = "1";

    try {
      const result = spawnSync("oxlint", ["--version"]);

      expect(result.error).toBeUndefined();
      expect(result.status).toBe(0);
    } finally {
      delete process.env.NODEFAULTCURRENTDIRECTORYINEXEPATH;
    }
  });

  test("maps process termination according to the host platform", () => {
    const result = spawnSync(node, [
      "-e",
      "process.kill(process.pid, 'SIGKILL')",
    ]);

    if (process.platform === "win32") {
      // Windows does not expose POSIX signals through child_process.
      expect(result.status).not.toBe(0);
      expect(result.signal).toBeUndefined();

      return;
    }

    expect(result.status).toBeNull();
    expect(result.signal).toBe("SIGKILL");
  });

  // The Windows-compatibility guarantee the callers rely on: arguments are
  // passed to the executable verbatim, never interpreted by a shell.
  test("passes shell metacharacters through as literal arguments", () => {
    const tricky = "src/my file.ts; echo pwned $HOME";

    const result = spawnSync(node, [
      "-e",
      "console.log(process.argv[1])",
      tricky,
    ]);

    expect(result.status).toBe(0);
    expect(result.stdout?.trim()).toBe(tricky);
  });

  // The linters are started through these launchers, so a file path or a flag's
  // value has to survive one, whatever characters it has.
  test.each(binShims(Bun.which("node") ?? node))(
    "passes arguments through the %s launcher as they are",
    (_name, lines) => {
      const { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } =
        globalThis.__realFileSystem;

      const isWindows = process.platform === "win32";
      const cwd = mkdtempSync(path.join(os.tmpdir(), "ultracite launcher "));
      const bin = path.join(cwd, "node_modules", ".bin");

      const launcher = path.join(
        bin,
        isWindows ? "print-args.cmd" : "print-args"
      );

      const args = [
        "src/my page.tsx",
        "app/[id]/(group)/@modal/page.tsx",
        "src/a&b|c.ts",
        "src/%PATH%/100%.ts",
        "src/x^y!z.ts",
        "a;b,c=d.ts",
        '{"no-console":"error"}',
        "my folder\\",
        "",
        "src/last.ts",
      ];

      try {
        mkdirSync(bin, { recursive: true });
        writeFileSync(
          path.join(cwd, "node_modules", "print-args.js"),
          "console.log(JSON.stringify(process.argv.slice(2)));"
        );

        writeFileSync(launcher, `${lines.join(isWindows ? "\r\n" : "\n")}\n`);
        chmodSync(launcher, 0o755);

        const result = spawnSync("print-args", args, { cwd });

        expect(result.stderr).toBe("");
        expect(result.status).toBe(0);
        expect(JSON.parse(result.stdout ?? "")).toEqual(args);
      } finally {
        rmSync(cwd, { force: true, recursive: true });
      }
    }
  );

  test("does not capture stdout when stdio is ignore", () => {
    const result = spawnSync(node, ["-e", "process.exit(0)"], {
      stdio: "ignore",
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toBeUndefined();
  });

  // Callers such as `skills list --json` don't set maxBuffer and rely on
  // execa's 100 MB default rather than Node's 1 MiB.
  test("captures more than Node's 1 MiB default maxBuffer", () => {
    const result = spawnSync(node, [
      "-e",
      "process.stdout.write('x'.repeat(2 * 1024 * 1024))",
    ]);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout?.length).toBe(2 * 1024 * 1024);
  });
});
