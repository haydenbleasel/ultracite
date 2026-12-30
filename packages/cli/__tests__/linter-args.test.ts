import { describe, expect, mock, test } from "bun:test";
import { statSync as realStatSync } from "node:fs";

import {
  eslintIgnoredFileArgs,
  expandGlobTargets,
  extractAgentFlags,
  extractHookFlag,
  normalizeFileArgs,
  oxlintIgnoredFileArgs,
  splitLinterArgs,
  toOxlintTargets,
  toStylelintTargets,
} from "../src/linter-args";
import { defaultFileSystemMock } from "./mock-fs";

// mock.module rebinds the import, so keep the real function in a const.
const originalStatSync = realStatSync;

describe("linter args", () => {
  test("keeps existing hyphen-prefixed paths as files", () => {
    const result = splitLinterArgs({
      commandName: "fix",
      parsedArgs: ["src/index.ts", "--config=evil.mjs", "-hyphen-file.ts"],
      pathExists: (path) =>
        path === "--config=evil.mjs" || path === "-hyphen-file.ts",
    });

    expect(result).toEqual({
      files: ["src/index.ts", "--config=evil.mjs", "-hyphen-file.ts"],
      passthrough: [],
    });
  });

  test("keeps a flag's space-separated value adjacent to the flag", () => {
    const result = splitLinterArgs({
      commandName: "check",
      parsedArgs: ["src", "--max-warnings", "10"],
      pathExists: (path) => path === "src",
    });

    expect(result).toEqual({
      files: ["src"],
      passthrough: ["--max-warnings", "10"],
    });
  });

  test("keeps a known value flag's value with it even when it looks like a file", () => {
    const cases: [string[], { files: string[]; passthrough: string[] }][] = [
      [
        ["--tsconfig", "tsconfig.json"],
        { files: [], passthrough: ["--tsconfig", "tsconfig.json"] },
      ],
      [
        ["-c", ".oxlintrc.json", "src"],
        { files: ["src"], passthrough: ["-c", ".oxlintrc.json"] },
      ],
      [
        ["--only", "lint/suspicious/noDebugger", "src/index.ts"],
        {
          files: ["src/index.ts"],
          passthrough: ["--only", "lint/suspicious/noDebugger"],
        },
      ],
      [
        ["--since", "origin/main"],
        { files: [], passthrough: ["--since", "origin/main"] },
      ],
    ];

    for (const [args, expected] of cases) {
      expect(
        splitLinterArgs({
          commandName: "check",
          parsedArgs: args,
          pathExists: (path) => path === "src" || path === "tsconfig.json",
        })
      ).toEqual(expected);
    }
  });

  test("never treats the token after a boolean flag as its value", () => {
    expect(
      splitLinterArgs({
        commandName: "fix",
        parsedArgs: ["--hook", "Makefile2", "--unsafe", "app"],
        pathExists: () => false,
      })
    ).toEqual({
      files: ["Makefile2", "app"],
      passthrough: ["--hook", "--unsafe"],
    });
  });

  test("keeps positional files listed before the separator as files", () => {
    const result = splitLinterArgs({
      commandName: "fix",
      parsedArgs: ["src", "other.ts"],
      pathExists: (path) => path === "src",
      rawArgs: ["bun", "ultracite", "fix", "src", "--", "other.ts"],
    });

    expect(result).toEqual({
      files: ["src", "other.ts"],
      passthrough: [],
    });
  });

  test("keeps non-path hyphen-prefixed args as linter passthrough", () => {
    const result = splitLinterArgs({
      commandName: "check",
      parsedArgs: ["--type-aware", "src/index.ts"],
      pathExists: () => false,
    });

    expect(result).toEqual({
      files: ["src/index.ts"],
      passthrough: ["--type-aware"],
    });
  });

  test("uses explicit separator to keep following args as files", () => {
    const result = splitLinterArgs({
      commandName: "fix",
      parsedArgs: ["--type-aware", "--config=evil.mjs"],
      pathExists: () => false,
      rawArgs: [
        "bun",
        "ultracite",
        "fix",
        "--type-aware",
        "--",
        "--config=evil.mjs",
      ],
    });

    expect(result).toEqual({
      files: ["--config=evil.mjs"],
      passthrough: ["--type-aware"],
    });
  });

  test("normalizes hyphen-prefixed file args before linter delegation", () => {
    expect(normalizeFileArgs(["--config=evil.mjs", "-hyphen-file.ts"])).toEqual(
      ["./--config=evil.mjs", "./-hyphen-file.ts"]
    );
  });

  test("returns a style glob when no files are given", () => {
    expect(toStylelintTargets([])).toEqual(["**/*.{css,scss,less}"]);
  });

  test("keeps style files and drops other files", () => {
    expect(
      toStylelintTargets(["src/styles.css", "theme.SCSS", "src/index.ts"])
    ).toEqual(["src/styles.css", "theme.SCSS"]);
  });

  test("maps directories to style-scoped globs", () => {
    expect(toStylelintTargets(["src", "./lib/", "."])).toEqual([
      "src/**/*.{css,scss,less}",
      "./lib/**/*.{css,scss,less}",
      "**/*.{css,scss,less}",
    ]);
  });

  test("escapes glob metacharacters in directory names", () => {
    const directories = new Set(["app/(marketing)", "src/[slug]/"]);

    mock.module("node:fs", () => ({
      ...defaultFileSystemMock(),
      existsSync: mock((filePath: string) => directories.has(filePath)),
      statSync: mock((filePath: string) => {
        if (!directories.has(filePath)) {
          throw new Error("ENOENT");
        }

        return { isDirectory: () => true, isFile: () => false };
      }),
    }));

    try {
      expect(toStylelintTargets(["app/(marketing)", "src/[slug]/"])).toEqual([
        String.raw`app/\(marketing\)/**/*.{css,scss,less}`,
        String.raw`src/\[slug\]/**/*.{css,scss,less}`,
      ]);
    } finally {
      mock.module("node:fs", () => ({
        ...defaultFileSystemMock(),
        statSync: originalStatSync,
      }));
    }
  });

  test("expands a glob that is not limited to style files for stylelint", () => {
    const matches = new Map([
      ["src/**", ["src/index.ts", "src/sub/theme.scss", "src/app.css"]],
      ["**/*.{css,ts}", ["a.ts", "b.css"]],
    ]);

    mock.module("fast-glob", () => ({
      default: { sync: mock((pattern: string) => matches.get(pattern) ?? []) },
    }));

    try {
      expect(
        toStylelintTargets([
          "src/**",
          "**/*.{css,ts}",
          "none/*",
          "styles/**/*.css",
        ])
      ).toEqual([
        "src/app.css",
        "src/sub/theme.scss",
        "b.css",
        "styles/**/*.css",
      ]);
    } finally {
      mock.module("fast-glob", () => ({
        default: Object.assign(
          mock(() => Promise.resolve([])),
          { sync: mock(() => []) }
        ),
      }));
    }
  });

  test("drops extension-less files instead of globbing them as directories", () => {
    const extensionless = new Set(["Dockerfile", "LICENSE", ".gitignore"]);

    mock.module("node:fs", () => ({
      ...defaultFileSystemMock(),
      statSync: mock((filePath: string) => {
        if (!extensionless.has(filePath)) {
          throw new Error("ENOENT");
        }

        return { isDirectory: () => false, isFile: () => true };
      }),
    }));

    try {
      expect(
        toStylelintTargets(["Dockerfile", "LICENSE", ".gitignore", "src"])
      ).toEqual(["src/**/*.{css,scss,less}"]);
    } finally {
      // The preload's mock leaves statSync real, so put that back too.
      mock.module("node:fs", () => ({
        ...defaultFileSystemMock(),
        statSync: originalStatSync,
      }));
    }
  });

  test("drops indented .sass files, which have no maintained parser", () => {
    expect(toStylelintTargets(["theme.sass", "theme.scss"])).toEqual([
      "theme.scss",
    ]);
  });

  test("returns no targets when only non-style files are given", () => {
    expect(toStylelintTargets(["src/index.ts", "package.json"])).toEqual([]);
  });

  test("keeps only the targets oxlint can lint", () => {
    expect(toOxlintTargets([])).toEqual(["."]);
    expect(
      toOxlintTargets([
        "src/index.ts",
        "package.json",
        "App.vue",
        "src/**/*.tsx",
        ".",
      ])
    ).toEqual(["src/index.ts", "App.vue", "src/**/*.tsx", "."]);
    expect(toOxlintTargets(["package.json"])).toEqual([]);
  });

  test("keeps a mistyped path for oxlint to report", () => {
    expect(toOxlintTargets(["srcc", "nope/README.mdd"])).toEqual([
      "srcc",
      "nope/README.mdd",
    ]);
  });

  test("drops an existing file oxlint cannot lint, however glob-like its path", () => {
    const existing = new Set(["app/[slug]/data.json", "app/[slug]/page.tsx"]);

    mock.module("node:fs", () => ({
      ...defaultFileSystemMock(),
      statSync: mock((filePath: string) => ({
        isFile: () => existing.has(filePath),
      })),
    }));

    try {
      expect(
        toOxlintTargets([
          "app/[slug]/data.json",
          "app/[slug]/page.tsx",
          "none/[a-z]*.json",
        ])
      ).toEqual(["app/[slug]/page.tsx", "none/[a-z]*.json"]);
    } finally {
      mock.module("node:fs", () => ({
        ...defaultFileSystemMock(),
        statSync: originalStatSync,
      }));
    }
  });

  test("expands a glob no shell expanded and leaves paths alone", () => {
    const matches = new Map([["src/**/*.ts", ["src/b.ts", "src/a.ts"]]]);

    mock.module("fast-glob", () => ({
      default: { sync: mock((pattern: string) => matches.get(pattern) ?? []) },
    }));

    mock.module("node:fs", () => ({
      ...defaultFileSystemMock(),
      existsSync: mock(
        (filePath: string) => filePath === "app/[slug]/page.tsx"
      ),
      statSync: originalStatSync,
    }));

    try {
      expect(
        expandGlobTargets([
          "src/**/*.ts",
          "app/[slug]/page.tsx",
          "none/*.ts",
          "README.md",
        ])
      ).toEqual([
        "src/a.ts",
        "src/b.ts",
        "app/[slug]/page.tsx",
        "none/*.ts",
        "README.md",
      ]);
    } finally {
      mock.module("fast-glob", () => ({
        default: Object.assign(
          mock(() => Promise.resolve([])),
          { sync: mock(() => []) }
        ),
      }));
      mock.module("node:fs", () => ({
        ...defaultFileSystemMock(),
        statSync: originalStatSync,
      }));
    }
  });

  test("extracts --hook and strips it from passthrough", () => {
    expect(
      extractHookFlag(["--skip=correctness/noUnusedImports", "--hook"])
    ).toEqual({
      hook: true,
      passthrough: ["--skip=correctness/noUnusedImports"],
    });
    expect(extractHookFlag(["--unsafe"])).toEqual({
      hook: false,
      passthrough: ["--unsafe"],
    });
  });

  test("extracts --claude and strips it from passthrough", () => {
    expect(extractAgentFlags(["--claude", "--type-aware"])).toEqual({
      agent: "claude",
      passthrough: ["--type-aware"],
    });
  });

  test("extracts --codex and strips it from passthrough", () => {
    expect(extractAgentFlags(["--unsafe", "--codex"])).toEqual({
      agent: "codex",
      passthrough: ["--unsafe"],
    });
  });

  test("returns no agent when neither flag is present", () => {
    expect(extractAgentFlags(["--type-aware"])).toEqual({
      agent: null,
      passthrough: ["--type-aware"],
    });
  });

  test("deduplicates a repeated agent flag", () => {
    expect(extractAgentFlags(["--claude", "--claude"])).toEqual({
      agent: "claude",
      passthrough: [],
    });
  });

  test("throws when both agent flags are passed", () => {
    expect(() => extractAgentFlags(["--claude", "--codex"])).toThrow(
      "Pass either --claude or --codex, not both."
    );
  });

  test("does not treat inherited object keys as agent flags", () => {
    expect(
      extractAgentFlags(["constructor", "toString", "hasOwnProperty"])
    ).toEqual({
      agent: null,
      passthrough: ["constructor", "toString", "hasOwnProperty"],
    });
  });
});

describe("eslintIgnoredFileArgs", () => {
  test("silences ignored-file warnings for explicit targets", () => {
    expect(eslintIgnoredFileArgs(["README.md", "src/a.ts"], [])).toEqual([
      "--no-warn-ignored",
      "--no-error-on-unmatched-pattern",
    ]);
  });

  test("adds nothing when linting the whole project", () => {
    expect(eslintIgnoredFileArgs([], [])).toEqual([]);
  });

  test("leaves the choice to a user who passes either flag", () => {
    expect(eslintIgnoredFileArgs(["a.ts"], ["--warn-ignored"])).toEqual([
      "--no-error-on-unmatched-pattern",
    ]);
    expect(eslintIgnoredFileArgs(["a.ts"], ["--no-warn-ignored"])).toEqual([
      "--no-error-on-unmatched-pattern",
    ]);
  });
});

describe("oxlintIgnoredFileArgs", () => {
  test("lets a target that exists match nothing, but not a mistyped one", () => {
    mock.module("node:fs", () => ({
      ...defaultFileSystemMock,
      existsSync: (file: string) => file === "gen/a.ts",
    }));

    try {
      expect(oxlintIgnoredFileArgs(["gen/a.ts"])).toEqual([
        "--no-error-on-unmatched-pattern",
      ]);
      expect(oxlintIgnoredFileArgs(["gen/a.ts", "gne/a.ts"])).toEqual([]);
      expect(oxlintIgnoredFileArgs([])).toEqual([]);
    } finally {
      mock.module("node:fs", () => defaultFileSystemMock);
    }
  });
});
