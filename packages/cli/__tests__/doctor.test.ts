import { describe, expect, mock, spyOn, test } from "bun:test";
import nodePath from "node:path";
import process from "node:process";

import { minVersion } from "semver";

import { version as runningVersion } from "../package.json";
import { doctor, runDiagnostics } from "../src/commands/doctor";
import type { DiagnosticCheck } from "../src/commands/doctor";
import {
  eslintCoreDevDependencies,
  eslintFrameworkDevDependencies,
  MIN_BUN_VERSION,
  toolchainPeerRanges,
} from "../src/dependencies";
import type { SpawnSyncOptions } from "../src/spawn-sync";
import { mockFileSystem, restoreFileSystemMock } from "./mock-fs";

mock.module("../src/spawn-sync", () => ({
  spawnSync: mock(() => ({ status: 0, stdout: "v1.0.0" })),
}));

// Doctor resolves ultracite out of node_modules, so the fs mocks below have to
// describe it. Tests exercising the "not installed" state omit it instead.
const ULTRACITE_PACKAGE_JSON = JSON.stringify({
  exports: {
    "./biome/*": "./config/biome/*/biome.jsonc",
    "./bun": { default: "./config/bun/index.mjs" },
    "./eslint/*": "./config/eslint/*/eslint.config.mjs",
    "./oxlint/*": { default: "./config/oxlint/*/index.mjs" },
  },
  name: "ultracite",
});

// The CLI builds paths with path.join, so on Windows they arrive with
// backslashes. Normalise before matching so the mocks work on every OS.
const toPosixPath = (filePath: string): string =>
  String(filePath).replaceAll("\\", "/");

const isNodeModulesPath = (filePath: string): boolean =>
  filePath.includes("node_modules");

mock.module("node:fs", () => ({
  accessSync: mock(() => {
    throw new Error("ENOENT");
  }),
  existsSync: mock(() => false),
  readFileSync: mock(() => "{}"),
}));

mock.module("node:fs/promises", () => ({
  access: mock(() => Promise.resolve()),
  readFile: mock(() => Promise.resolve("{}")),
  writeFile: mock(() => Promise.resolve()),
}));

// Describe a project where every path exists, the linter config extends
// ultracite, and node_modules holds the given tool manifests.
const mockInstalledVersions = (versions: Record<string, string>) => {
  mock.module("../src/spawn-sync", () => ({
    spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
  }));
  mock.module("node:fs", () => ({
    accessSync: mock((path: string) => {
      const p = toPosixPath(path);

      const match =
        /node_modules\/(?<name>@?[^/]+(?:\/[^/]+)?)\/package\.json$/u.exec(p);

      const name = match?.groups?.name;

      if (name && name !== "ultracite" && !(name in versions)) {
        throw new Error("ENOENT");
      }
    }),
    existsSync: mock(() => true),
    readFileSync: mock((path: string) => {
      const p = toPosixPath(path);

      for (const [name, version] of Object.entries(versions)) {
        if (p.includes(`node_modules/${name}/package.json`)) {
          return JSON.stringify({ name, version });
        }
      }

      if (isNodeModulesPath(p)) {
        return ULTRACITE_PACKAGE_JSON;
      }

      if (p.includes("biome.json")) {
        return '{"extends": ["ultracite/biome/core"]}';
      }

      if (p.includes("eslint.config")) {
        return 'import core from "ultracite/eslint/core";';
      }

      if (p.includes("oxlint.config.ts")) {
        return 'import core from "ultracite/oxlint/core";';
      }

      if (p.includes("oxfmt.config.ts")) {
        return 'import ultracite from "ultracite/oxfmt";';
      }

      return '{"devDependencies": {"ultracite": "1.0.0"}}';
    }),
  }));
};

const versionCheck = (linter: "biome" | "eslint" | "oxlint", name: string) =>
  runDiagnostics(linter).find((check) => check.name === `${name} version`);

const cwdPath = (...segments: string[]): string =>
  nodePath.join(process.cwd(), ...segments);

const manifest = (name: string, version: string): string =>
  JSON.stringify({ name, version });

// Every package in a dependency table, at the lowest version its range
// allows.
const pinnedPlugins = (
  dependencies: Record<string, string>
): Record<string, string> =>
  Object.fromEntries(
    Object.entries(dependencies).map(([name, range]) => [
      name,
      minVersion(range)?.version ?? range,
    ])
  );

const eslintConfig = (...presets: string[]): [string, string] => [
  "eslint.config.mjs",
  presets
    .map((preset) => `import ${preset} from "ultracite/eslint/${preset}";`)
    .join("\n"),
];

// "full" extends the whole js-plugins preset, a selectJsPlugins(...) call
// selects some of it, and leaving it out extends core alone.
const oxlintConfig = (jsPlugins?: string): [string, string] => [
  "oxlint.config.ts",
  [
    'import core from "ultracite/oxlint/core";',
    ...(jsPlugins === "full"
      ? ['import jsPlugins from "ultracite/oxlint/js-plugins";']
      : []),
    ...(jsPlugins && jsPlugins !== "full"
      ? [
          'import { selectJsPlugins } from "ultracite/oxlint/js-plugins";',
          `const jsPlugins = ${jsPlugins};`,
        ]
      : []),
  ].join("\n"),
];

// A project with the given linter config and node_modules holding Ultracite
// plus `installed` (package name -> version).
const pluginProject = (
  [configFile, config]: [string, string],
  installed: Record<string, string>
) => ({
  [cwdPath(configFile)]: config,
  [cwdPath("package.json")]: '{"devDependencies": {"ultracite": "1.0.0"}}',
  [cwdPath("node_modules", "ultracite", "package.json")]:
    ULTRACITE_PACKAGE_JSON,
  ...Object.fromEntries(
    Object.entries(installed).map(([name, version]) => [
      cwdPath("node_modules", name, "package.json"),
      manifest(name, version),
    ])
  ),
});

const toolVersionChecks = new Set(
  ["eslint", "oxfmt", "oxlint", "prettier", "stylelint"].map(
    (tool) => `${tool} version`
  )
);

// The plugin results among the diagnostics for a project laid out as `files`.
const pluginChecks = (
  linter: "eslint" | "oxlint",
  files: Record<string, string>,
  links: Record<string, string> = {}
): DiagnosticCheck[] => {
  mockFileSystem(files, links);

  try {
    return runDiagnostics(linter).filter(
      ({ name }) =>
        name === "Plugin versions" ||
        (name.endsWith(" version") && !toolVersionChecks.has(name))
    );
  } finally {
    restoreFileSystemMock();
  }
};

const findCheck = (checks: DiagnosticCheck[], name: string) =>
  checks.find((check) => check.name === name);

const oxlintConfigWithEnv = (
  env: string
) => `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

export default defineConfig({${env}
  extends: [core],
});
`;

// Doctor's env check for a project whose only file is this oxlint.config.ts.
const checkOxlintEnv = (contents: string) => {
  mockFileSystem({
    [nodePath.join(process.cwd(), "oxlint.config.ts")]: contents,
  });

  try {
    return runDiagnostics("oxlint").find(
      (result) => result.name === "Oxlint environment"
    );
  } finally {
    restoreFileSystemMock();
  }
};

// Doctor's JSX runtime check for a Biome project made of these files.
const checkBiomeJsxRuntime = (files: Record<string, string>) => {
  mockFileSystem(
    Object.fromEntries(
      Object.entries(files).map(([file, content]) => [
        nodePath.join(process.cwd(), file),
        content,
      ])
    )
  );

  try {
    return runDiagnostics("biome").find(
      (result) => result.name === "Biome JSX runtime"
    );
  } finally {
    restoreFileSystemMock();
  }
};

const classicTsConfig =
  '{\n  // React 16\n  "compilerOptions": { "jsx": "react", },\n}\n';

const biomeCoreConfig = '{ "extends": ["ultracite/biome/core"] }';

// The two ways the CLI asks node:fs whether a file is there, which agree.
const filesAt = (isThere: (filePath: string) => boolean) => ({
  accessSync: mock((filePath: string) => {
    if (!isThere(String(filePath))) {
      throw new Error("ENOENT");
    }
  }),
  existsSync: mock((filePath: string) => isThere(String(filePath))),
});

describe("doctor", () => {
  // ---------------------------------------------------------------------------
  // No linter detected
  // ---------------------------------------------------------------------------

  test("fails when no linter configuration is detected", () => {
    mock.module("../src/utils", () => ({
      detectLinter: () => null,
    }));

    expect(() => doctor()).toThrow("Doctor checks failed");
  });

  // ---------------------------------------------------------------------------
  // Biome linter
  // ---------------------------------------------------------------------------

  test("passes when biome is fully configured", () => {
    const consoleLogSpy = spyOn(console, "log").mockImplementation(() => {});

    mock.module("../src/utils", () => ({
      detectLinter: () => "biome",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((path: string) => {
        const p = String(path);

        return p.includes("biome.json") || p.includes("package.json");
      }),
      readFileSync: mock((path: string) => {
        const p = String(path);

        if (isNodeModulesPath(p)) {
          return ULTRACITE_PACKAGE_JSON;
        }

        if (p.includes("biome.json")) {
          return '{"extends": ["ultracite/biome/core"]}';
        }

        return '{"devDependencies": {"ultracite": "1.0.0"}}';
      }),
    }));

    doctor();
    consoleLogSpy.mockRestore();
  });

  test("passes when biome is configured via a .biome.jsonc dotfile", () => {
    const consoleLogSpy = spyOn(console, "log").mockImplementation(() => {});

    mock.module("../src/utils", () => ({
      detectLinter: () => "biome",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((path: string) => {
        const p = String(path);

        return p.endsWith(".biome.jsonc") || p.endsWith("package.json");
      }),
      readFileSync: mock((path: string) => {
        const p = String(path);

        if (isNodeModulesPath(p)) {
          return ULTRACITE_PACKAGE_JSON;
        }

        if (p.endsWith(".biome.jsonc")) {
          return '{"extends": ["ultracite/biome/core"]}';
        }

        return '{"devDependencies": {"ultracite": "1.0.0"}}';
      }),
    }));

    doctor();
    consoleLogSpy.mockRestore();
  });

  test("fails when biome is not installed", () => {
    mock.module("../src/utils", () => ({
      detectLinter: () => "biome",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 1, stdout: "" })),
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock(() => false),
      readFileSync: mock((path: string) =>
        isNodeModulesPath(String(path)) ? ULTRACITE_PACKAGE_JSON : "{}"
      ),
    }));

    expect(() => doctor()).toThrow("Doctor checks failed");
  });

  test("fails when biome config cannot be parsed", () => {
    mock.module("../src/utils", () => ({
      detectLinter: () => "biome",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    mock.module("node:fs", () => ({
      ...filesAt((filePath) => filePath.includes("biome.jsonc")),
      readFileSync: mock((path: string) => {
        if (String(path).includes("biome.jsonc")) {
          throw new Error("Read error");
        }

        return "{}";
      }),
    }));

    expect(() => doctor()).toThrow("Doctor checks failed");
  });

  test("checks the root config when a nested biome config extends //", () => {
    const nestedDir = process.cwd();

    const rootConfig = nodePath.join(
      nodePath.dirname(nestedDir),
      "biome.jsonc"
    );

    mock.module("node:fs", () => ({
      ...filesAt(
        (filePath) =>
          filePath === nodePath.join(nestedDir, "biome.json") ||
          filePath === rootConfig
      ),
      readFileSync: mock((filePath: string) => {
        if (filePath === rootConfig) {
          return '{"extends": ["ultracite/biome/core"]}';
        }

        if (String(filePath).includes("biome.json")) {
          return '{"root": false, "extends": "//"}';
        }

        if (isNodeModulesPath(String(filePath))) {
          return ULTRACITE_PACKAGE_JSON;
        }

        return '{"devDependencies": {"ultracite": "1.0.0"}}';
      }),
    }));

    const checks = runDiagnostics("biome");

    const biomeCheck = checks.find(
      (check) => check.name === "Biome configuration"
    );

    expect(biomeCheck?.status).toBe("pass");
    expect(biomeCheck?.message).toBe(
      "biome.jsonc extends ultracite/biome/core"
    );
  });

  test("fails a biome config with a syntax error", () => {
    const config = nodePath.join(process.cwd(), "biome.jsonc");

    mock.module("node:fs", () => ({
      ...filesAt((filePath) => filePath === config),
      readFileSync: mock((filePath: string) => {
        if (filePath === config) {
          return '{ "extends": ["ultracite/biome/core"], "linter": { "rules": {';
        }

        if (isNodeModulesPath(String(filePath))) {
          return ULTRACITE_PACKAGE_JSON;
        }

        return '{"devDependencies": {"ultracite": "1.0.0"}}';
      }),
    }));

    const biomeCheck = runDiagnostics("biome").find(
      (check) => check.name === "Biome configuration"
    );

    expect(biomeCheck?.status).toBe("fail");
    expect(biomeCheck?.message).toContain("Could not parse biome.jsonc");
  });

  // Biome reads a biome.json as strict JSON and a biome.jsonc with comments
  // and trailing commas, and skips a byte order mark in either.
  test.each([
    [
      "biome.jsonc",
      '{ // core\n"extends": ["ultracite/biome/core"], }',
      "pass",
    ],
    ["biome.jsonc", '\uFEFF{ "extends": ["ultracite/biome/core"] }', "pass"],
    ["biome.json", '\uFEFF{ "extends": ["ultracite/biome/core"] }', "pass"],
    ["biome.json", '{ "extends": ["ultracite/biome/core"], }', "fail"],
    ["biome.json", '{ // core\n"extends": ["ultracite/biome/core"] }', "fail"],
  ])("reads %s as Biome does: %j", (name, content, status) => {
    const config = nodePath.join(process.cwd(), name);

    mock.module("node:fs", () => ({
      ...filesAt((filePath) => filePath === config),
      readFileSync: mock((filePath: string) => {
        if (filePath === config) {
          return content;
        }

        if (isNodeModulesPath(String(filePath))) {
          return ULTRACITE_PACKAGE_JSON;
        }

        return '{"devDependencies": {"ultracite": "1.0.0"}}';
      }),
    }));

    const biomeCheck = runDiagnostics("biome").find(
      (check) => check.name === "Biome configuration"
    );

    expect<string | undefined>(biomeCheck?.status).toBe(status);
  });

  test("warns when biome config does not extend ultracite", () => {
    const consoleLogSpy = spyOn(console, "log").mockImplementation(() => {});

    mock.module("../src/utils", () => ({
      detectLinter: () => "biome",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((path: string) => {
        const p = String(path);

        return p.includes("biome.json") || p.includes("package.json");
      }),
      readFileSync: mock((path: string) => {
        const p = String(path);

        if (isNodeModulesPath(p)) {
          return ULTRACITE_PACKAGE_JSON;
        }

        if (p.includes("biome.json")) {
          return '{"formatter": {"indentStyle": "space"}}';
        }

        return '{"devDependencies": {"ultracite": "1.0.0"}}';
      }),
    }));

    // Should complete without throwing (warnings only)
    doctor();
    consoleLogSpy.mockRestore();
  });

  test("checks biome using the bare executable with shell disabled", () => {
    const mockSpawn = mock(
      (_cmd: string, _args: string[], _opts: SpawnSyncOptions) => ({
        status: 0,
        stdout: "1.0.0",
      })
    );

    mock.module("../src/spawn-sync", () => ({
      spawnSync: mockSpawn,
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock(() => false),
      readFileSync: mock((path: string) =>
        isNodeModulesPath(String(path)) ? ULTRACITE_PACKAGE_JSON : "{}"
      ),
    }));

    runDiagnostics("biome");

    // Shell interpretation is disabled inside the spawn-sync adapter (see
    // spawn-sync.test.ts), so the bare executable name is spawned directly.
    const [firstCall] = mockSpawn.mock.calls;
    const [command, args] = firstCall;
    expect(command).toBe("biome");
    expect(args).toEqual(["--version"]);
  });

  test("warns about conflicting prettier for biome users", () => {
    const consoleLogSpy = spyOn(console, "log").mockImplementation(() => {});

    mock.module("../src/utils", () => ({
      detectLinter: () => "biome",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((path: string) => {
        const p = String(path);

        return (
          p.includes(".prettierrc") ||
          p.includes("biome.json") ||
          p.includes("package.json")
        );
      }),
      readFileSync: mock((path: string) => {
        const p = String(path);

        if (isNodeModulesPath(p)) {
          return ULTRACITE_PACKAGE_JSON;
        }

        if (p.includes("biome.json")) {
          return '{"extends": ["ultracite/biome/core"]}';
        }

        return '{"devDependencies": {"ultracite": "1.0.0"}}';
      }),
    }));

    doctor();
    consoleLogSpy.mockRestore();
  });

  // ---------------------------------------------------------------------------
  // ESLint linter
  // ---------------------------------------------------------------------------

  test("does not warn about prettier for eslint users", () => {
    const consoleLogSpy = spyOn(console, "log").mockImplementation(() => {});

    mock.module("../src/utils", () => ({
      detectLinter: () => "eslint",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((path: string) => {
        const p = String(path);

        return (
          p.includes(".prettierrc") ||
          p.includes("eslint.config.mjs") ||
          p.includes("prettier.config.mjs") ||
          p.includes("package.json")
        );
      }),
      readFileSync: mock((path: string) => {
        const p = String(path);

        if (isNodeModulesPath(p)) {
          return ULTRACITE_PACKAGE_JSON;
        }

        if (p.includes("eslint.config")) {
          return "import ultracite/eslint";
        }

        return '{"devDependencies": {"ultracite": "1.0.0"}}';
      }),
    }));

    doctor();
    consoleLogSpy.mockRestore();
  });

  test("checks eslint config imports ultracite", () => {
    const consoleLogSpy = spyOn(console, "log").mockImplementation(() => {});

    mock.module("../src/utils", () => ({
      detectLinter: () => "eslint",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((path: string) => {
        const p = String(path);

        return (
          p.includes("eslint.config.mjs") ||
          p.includes("prettier.config.mjs") ||
          p.includes("package.json")
        );
      }),
      readFileSync: mock((path: string) => {
        const p = String(path);

        if (isNodeModulesPath(p)) {
          return ULTRACITE_PACKAGE_JSON;
        }

        if (p.includes("eslint.config")) {
          return 'import core from "ultracite/eslint/core";';
        }

        return '{"devDependencies": {"ultracite": "1.0.0"}}';
      }),
    }));

    doctor();
    consoleLogSpy.mockRestore();
  });

  test("handles eslint config read error", () => {
    mock.module("../src/utils", () => ({
      detectLinter: () => "eslint",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((path: string) => {
        const p = String(path);

        return p.includes("eslint.config.mjs");
      }),
      readFileSync: mock((path: string) => {
        if (String(path).includes("eslint.config")) {
          throw new Error("Read error");
        }

        return "{}";
      }),
    }));

    expect(() => doctor()).toThrow("Doctor checks failed");
  });

  // ---------------------------------------------------------------------------
  // Oxlint linter
  // ---------------------------------------------------------------------------

  test("checks oxlint config extends ultracite", () => {
    const consoleLogSpy = spyOn(console, "log").mockImplementation(() => {});

    mock.module("../src/utils", () => ({
      detectLinter: () => "oxlint",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((path: string) => {
        const p = String(path);

        return (
          p.includes("oxlint.config.ts") ||
          p.includes("oxfmt.config.ts") ||
          p.includes("package.json")
        );
      }),
      readFileSync: mock((path: string) => {
        const p = String(path);

        if (isNodeModulesPath(p)) {
          return ULTRACITE_PACKAGE_JSON;
        }

        if (p.includes("oxlint.config.ts")) {
          return 'import core from "ultracite/oxlint/core";';
        }

        if (p.includes("oxfmt.config.ts")) {
          return 'import ultracite from "ultracite/oxfmt";';
        }

        return '{"devDependencies": {"ultracite": "1.0.0"}}';
      }),
    }));

    doctor();
    consoleLogSpy.mockRestore();
  });

  test("fails when JSON and TS oxc configs sit side by side", () => {
    const present = new Set([
      ".oxlintrc.json",
      "oxlint.config.ts",
      ".oxfmtrc.json",
      "oxfmt.config.ts",
    ]);

    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((filePath: string) =>
        present.has(nodePath.basename(String(filePath)))
      ),
      readFileSync: mock((filePath: string) => {
        const p = String(filePath);

        if (p.includes("oxlint.config.ts")) {
          return 'import core from "ultracite/oxlint/core";';
        }

        if (p.includes("oxfmt.config.ts")) {
          return 'import ultracite from "ultracite/oxfmt";';
        }

        return "{}";
      }),
    }));

    const checks = runDiagnostics("oxlint");

    expect(
      checks.find((check) => check.name === "Oxlint configuration")
    ).toMatchObject({
      message: expect.stringContaining(
        ".oxlintrc.json and oxlint.config.ts are both present"
      ),
      status: "fail",
    });
    expect(
      checks.find((check) => check.name === "oxfmt configuration")
    ).toMatchObject({
      message: expect.stringContaining(
        "oxfmt.config.ts and .oxfmtrc.json are both present"
      ),
      status: "fail",
    });
  });

  test("points a .jsonc oxc config next to a TS one at init too", () => {
    const present = new Set([
      ".oxlintrc.jsonc",
      "oxlint.config.ts",
      ".oxfmtrc.json",
      ".oxfmtrc.jsonc",
      "oxfmt.config.ts",
    ]);

    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((filePath: string) =>
        present.has(nodePath.basename(String(filePath)))
      ),
      readFileSync: mock(() => "{}"),
    }));

    try {
      const checks = runDiagnostics("oxlint");

      const oxlintCheck = checks.find(
        (check) => check.name === "Oxlint configuration"
      );

      const oxfmtCheck = checks.find(
        (check) => check.name === "oxfmt configuration"
      );

      expect(oxlintCheck?.message).toContain(
        ".oxlintrc.jsonc and oxlint.config.ts are both present"
      );
      expect(oxlintCheck?.message).toContain("run `ultracite init`");
      expect(oxfmtCheck?.message).toContain("are all present");
      expect(oxfmtCheck?.message).toContain("won't load any of them");
    } finally {
      restoreFileSystemMock();
    }
  });

  test("warns when the oxlint config extends core without env", () => {
    const missing = checkOxlintEnv(oxlintConfigWithEnv(""));

    expect(missing).toMatchObject({ status: "warn" });
    expect(missing?.message).toContain("sets no `env`");
    expect(missing?.message).toContain("ultracite upgrade");
    expect(
      checkOxlintEnv(oxlintConfigWithEnv("\n  env: core.env,"))
    ).toMatchObject({ status: "pass" });
    // Not a config that extends core, so there's nothing to check.
    expect(
      checkOxlintEnv('import next from "ultracite/oxlint/next";')
    ).toBeUndefined();
  });

  test("doesn't pass an oxlint config it can't read", () => {
    // It doesn't parse, or exports an array.
    for (const contents of [
      'import core from "ultracite/oxlint/core";\nexport default defineConfig({',
      'import core from "ultracite/oxlint/core";\nexport default [core];',
    ]) {
      expect(checkOxlintEnv(contents)).toBeUndefined();
    }
  });

  test("warns that it can't tell about an oxlint config that spreads in an object", () => {
    // update would move the spread after `extends`, so upgrade can't add it.
    const ahead = checkOxlintEnv(oxlintConfigWithEnv("\n  ...shared,"));

    expect(ahead).toMatchObject({ status: "warn" });
    expect(ahead?.message).toContain(
      "can't tell whether an object it spreads in"
    );
    expect(ahead?.message).toContain(
      "`ultracite upgrade` can't, since the config has `...shared` ahead of `extends`"
    );
    expect(ahead?.message).not.toContain("Run `ultracite upgrade`");
    expect(
      checkOxlintEnv(oxlintConfigWithEnv("\n  ...shared,\n  env: core.env,"))
    ).toMatchObject({ status: "pass" });

    // After `extends`, upgrade adds `env` ahead of it.
    const after = checkOxlintEnv(
      oxlintConfigWithEnv("").replace(
        "extends: [core],",
        "extends: [core],\n  ...shared,"
      )
    );

    expect(after?.message).toContain("can't tell whether");
    expect(after?.message).toContain("Run `ultracite upgrade`");
  });

  test("leaves the env of an oxlint config Oxlint can't load to the configuration check", () => {
    const configPath = nodePath.join(process.cwd(), "oxlint.config.ts");

    // Next to an oxlint.config.mts, or a .ts one in a CommonJS package:
    // upgrade can't add env to either until it's sorted out.
    for (const beside of [
      { [nodePath.join(process.cwd(), "oxlint.config.mts")]: "" },
      {
        [nodePath.join(process.cwd(), "package.json")]: JSON.stringify({
          type: "commonjs",
        }),
      },
    ]) {
      mockFileSystem({ [configPath]: oxlintConfigWithEnv(""), ...beside });

      try {
        const checks = runDiagnostics("oxlint");

        expect(findCheck(checks, "Oxlint configuration")).toMatchObject({
          status: "fail",
        });
        expect(findCheck(checks, "Oxlint environment")).toBeUndefined();
      } finally {
        restoreFileSystemMock();
      }
    }
  });

  test("warns about a config upgrade can't add env to, without suggesting upgrade", () => {
    const throughConst = oxlintConfigWithEnv("")
      .replace("export default", "const base = { ...core };\n\nexport default")
      .replace("extends: [core]", "extends: [base]");

    // The project's own `jsPluginSettings` clashes with the generated one.
    const clash = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import jsPlugins from "ultracite/oxlint/js-plugins";

const jsPluginSettings = {};

export default defineConfig({
  extends: [core, jsPlugins],
  settings: jsPluginSettings,
});
`;

    for (const [config, reason] of [
      [throughConst, "takes the core preset through a name of its own"],
      [clash, "declares its own `jsPluginSettings`"],
    ]) {
      const missing = checkOxlintEnv(config);

      expect(missing).toMatchObject({ status: "warn" });
      expect(missing?.message).toContain("sets no `env`");
      expect(missing?.message).toContain(
        `\`ultracite upgrade\` can't, since the config ${reason}`
      );
      expect(missing?.message).not.toContain("Run `ultracite upgrade`");
    }
  });

  test("says where to run upgrade for an oxlint config in a parent directory", () => {
    mockFileSystem({
      [nodePath.join(nodePath.dirname(process.cwd()), "oxlint.config.ts")]:
        oxlintConfigWithEnv(""),
    });

    try {
      const missing = findCheck(runDiagnostics("oxlint"), "Oxlint environment");

      expect(missing).toMatchObject({ status: "warn" });
      expect(missing?.message).toContain("`ultracite init` from .. to add it");
    } finally {
      restoreFileSystemMock();
    }
  });

  test("finds the Ultracite a workspace's root lists", () => {
    const root = nodePath.dirname(process.cwd());

    const messageFor = (rootPackage: string) => {
      mockFileSystem({
        [nodePath.join(process.cwd(), "package.json")]: '{ "name": "web" }',
        [nodePath.join(root, "package.json")]: rootPackage,
        [nodePath.join(root, "oxlint.config.ts")]: oxlintConfigWithEnv(""),
      });

      return findCheck(runDiagnostics("oxlint"), "Ultracite dependency")
        ?.message;
    };

    try {
      expect(
        messageFor('{ "devDependencies": { "ultracite": "8.4.0" } }')
      ).toContain("8.4.0");
      expect(messageFor("{}")).not.toContain("8.4.0");
    } finally {
      restoreFileSystemMock();
    }
  });

  test("finds .mts configs", () => {
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((filePath: string) =>
        ["oxlint.config.mts", "oxfmt.config.mts"].includes(
          nodePath.basename(String(filePath))
        )
      ),
      readFileSync: mock((filePath: string) =>
        String(filePath).includes("oxfmt")
          ? 'import ultracite from "ultracite/oxfmt";'
          : 'import core from "ultracite/oxlint/core";'
      ),
    }));

    const checks = runDiagnostics("oxlint");

    expect(
      checks.find((check) => check.name === "Oxlint configuration")
    ).toMatchObject({
      message: "oxlint.config.mts extends ultracite oxlint config",
      status: "pass",
    });
    expect(
      checks.find((check) => check.name === "oxfmt configuration")
    ).toMatchObject({
      message: "oxfmt.config.mts extends ultracite oxfmt config",
      status: "pass",
    });
  });

  test("fails a .ts config in a CommonJS package, which can't load it", () => {
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((filePath: string) =>
        ["oxlint.config.ts", "oxfmt.config.mts", "package.json"].includes(
          nodePath.basename(String(filePath))
        )
      ),
      readFileSync: mock((filePath: string) => {
        const p = String(filePath);

        if (p.endsWith("package.json")) {
          return '{"type": "commonjs"}';
        }

        return p.includes("oxfmt")
          ? 'import ultracite from "ultracite/oxfmt";'
          : 'import core from "ultracite/oxlint/core";';
      }),
    }));

    const checks = runDiagnostics("oxlint");

    expect(
      checks.find((check) => check.name === "Oxlint configuration")
    ).toMatchObject({
      message: expect.stringContaining(
        'oxlint.config.ts can\'t load because package.json sets "type": "commonjs"'
      ),
      status: "fail",
    });
  });

  test("only warns about unverifiable packages in a Yarn Plug'n'Play project", () => {
    mock.module("node:fs", () => ({
      accessSync: mock((filePath: string) => {
        if (!String(filePath).endsWith(".pnp.cjs")) {
          throw new Error("ENOENT");
        }
      }),
      existsSync: mock((filePath: string) =>
        ["oxlint.config.ts", "oxfmt.config.ts", "package.json"].includes(
          nodePath.basename(String(filePath))
        )
      ),
      readFileSync: mock((filePath: string) => {
        const p = String(filePath);

        if (p.includes("oxlint.config.ts")) {
          return 'import core from "ultracite/oxlint/core";';
        }

        if (p.includes("oxfmt.config.ts")) {
          return 'import ultracite from "ultracite/oxfmt";';
        }

        return '{"devDependencies": {"ultracite": "7.0.0"}}';
      }),
    }));

    const checks = runDiagnostics("oxlint");

    expect(
      checks.find((check) => check.name === "Ultracite dependency")
    ).toMatchObject({
      message: expect.stringContaining("Yarn Plug'n'Play"),
      status: "warn",
    });
    expect(
      checks.find((check) => check.name === "oxlint version")
    ).toMatchObject({
      message: expect.stringContaining("yarn why oxlint"),
      status: "warn",
    });
    expect(checks.some((check) => check.status === "fail")).toBe(false);
  });

  test("suggests migrating a lone .oxfmtrc.json", () => {
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((filePath: string) =>
        [".oxfmtrc.json", "oxlint.config.ts"].includes(
          nodePath.basename(String(filePath))
        )
      ),
      readFileSync: mock(() => 'import core from "ultracite/oxlint/core";'),
    }));

    const checks = runDiagnostics("oxlint");

    expect(
      checks.find((check) => check.name === "oxfmt configuration")
    ).toMatchObject({
      message:
        ".oxfmtrc.json found — run `ultracite init` to migrate to oxfmt.config.mts",
      status: "warn",
    });
  });

  test("warns when oxlint config does not extend ultracite", () => {
    const consoleLogSpy = spyOn(console, "log").mockImplementation(() => {});

    mock.module("../src/utils", () => ({
      detectLinter: () => "oxlint",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((path: string) => {
        const p = String(path);

        return (
          p.includes("oxlint.config.ts") ||
          p.includes("oxfmt.config.ts") ||
          p.includes("package.json")
        );
      }),
      readFileSync: mock((path: string) => {
        const p = String(path);

        if (isNodeModulesPath(p)) {
          return ULTRACITE_PACKAGE_JSON;
        }

        if (p.includes("oxlint.config.ts")) {
          return 'import core from "some-other-config";';
        }

        if (p.includes("oxfmt.config.ts")) {
          return 'import config from "some-other-config";';
        }

        return '{"devDependencies": {"ultracite": "1.0.0"}}';
      }),
    }));

    // Should complete without throwing (warnings only)
    doctor();
    consoleLogSpy.mockRestore();
  });

  test("warns when oxfmt config does not extend ultracite", () => {
    const consoleLogSpy = spyOn(console, "log").mockImplementation(() => {});

    mock.module("../src/utils", () => ({
      detectLinter: () => "oxlint",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((path: string) => {
        const p = String(path);

        return (
          p.includes("oxlint.config.ts") ||
          p.includes("oxfmt.config.ts") ||
          p.includes("package.json")
        );
      }),
      readFileSync: mock((path: string) => {
        const p = String(path);

        if (isNodeModulesPath(p)) {
          return ULTRACITE_PACKAGE_JSON;
        }

        if (p.includes("oxlint.config.ts")) {
          return 'import core from "ultracite/oxlint/core";';
        }

        if (p.includes("oxfmt.config.ts")) {
          return 'import config from "some-other-oxfmt";';
        }

        return '{"devDependencies": {"ultracite": "1.0.0"}}';
      }),
    }));

    doctor();
    consoleLogSpy.mockRestore();
  });

  test("fails when oxfmt config cannot be read", () => {
    mock.module("../src/utils", () => ({
      detectLinter: () => "oxlint",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((path: string) => {
        const p = String(path);

        return p.includes("oxlint.config.ts") || p.includes("oxfmt.config.ts");
      }),
      readFileSync: mock((path: string) => {
        const p = String(path);

        if (isNodeModulesPath(p)) {
          return ULTRACITE_PACKAGE_JSON;
        }

        if (p.includes("oxlint.config.ts")) {
          return 'import core from "ultracite/oxlint/core";';
        }

        if (p.includes("oxfmt.config.ts")) {
          throw new Error("Read error");
        }

        return "{}";
      }),
    }));

    expect(() => doctor()).toThrow("Doctor checks failed");
  });

  test("fails when oxlint config is missing", () => {
    mock.module("../src/utils", () => ({
      detectLinter: () => "oxlint",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock(() => false),
      readFileSync: mock((path: string) =>
        isNodeModulesPath(String(path)) ? ULTRACITE_PACKAGE_JSON : "{}"
      ),
    }));

    expect(() => doctor()).toThrow("Doctor checks failed");
  });

  test("handles oxlint config read error", () => {
    mock.module("../src/utils", () => ({
      detectLinter: () => "oxlint",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((path: string) => {
        const p = String(path);

        return p.includes("oxlint.config.ts");
      }),
      readFileSync: mock((path: string) => {
        if (String(path).includes("oxlint.config.ts")) {
          throw new Error("Read error");
        }

        return "{}";
      }),
    }));

    expect(() => doctor()).toThrow("Doctor checks failed");
  });

  // ---------------------------------------------------------------------------
  // Shared checks
  // ---------------------------------------------------------------------------

  test("fails when eslint config is missing", () => {
    mock.module("../src/utils", () => ({
      detectLinter: () => "eslint",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock(() => false),
      readFileSync: mock((path: string) =>
        isNodeModulesPath(String(path)) ? ULTRACITE_PACKAGE_JSON : "{}"
      ),
    }));

    expect(() => doctor()).toThrow("Doctor checks failed");
  });

  test("warns when eslint config does not import ultracite", () => {
    const consoleLogSpy = spyOn(console, "log").mockImplementation(() => {});

    mock.module("../src/utils", () => ({
      detectLinter: () => "eslint",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((path: string) => {
        const p = String(path);

        return (
          p.includes("eslint.config.mjs") ||
          p.includes("prettier.config.mjs") ||
          p.includes("package.json")
        );
      }),
      readFileSync: mock((path: string) => {
        const p = String(path);

        if (isNodeModulesPath(p)) {
          return ULTRACITE_PACKAGE_JSON;
        }

        if (p.includes("eslint.config")) {
          return 'import something from "some-other-config";';
        }

        return '{"devDependencies": {"ultracite": "1.0.0"}}';
      }),
    }));

    doctor();
    consoleLogSpy.mockRestore();
  });

  test("warns about legacy eslint configs", () => {
    const consoleLogSpy = spyOn(console, "log").mockImplementation(() => {});

    mock.module("../src/utils", () => ({
      detectLinter: () => "biome",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((path: string) => {
        const p = String(path);

        return (
          p.includes("biome.json") ||
          p.includes(".eslintrc.json") ||
          p.includes("package.json")
        );
      }),
      readFileSync: mock((path: string) => {
        const p = String(path);

        if (isNodeModulesPath(p)) {
          return ULTRACITE_PACKAGE_JSON;
        }

        if (p.includes("biome.json")) {
          return '{"extends": ["ultracite/biome/core"]}';
        }

        return '{"devDependencies": {"ultracite": "1.0.0"}}';
      }),
    }));

    doctor();
    consoleLogSpy.mockRestore();
  });

  test("warns when package.json parses to null", () => {
    const consoleLogSpy = spyOn(console, "log").mockImplementation(() => {});

    mock.module("../src/utils", () => ({
      detectLinter: () => "biome",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((path: string) => {
        const p = String(path);

        return p.includes("biome.json") || p.includes("package.json");
      }),
      readFileSync: mock((path: string) => {
        const p = String(path);

        if (isNodeModulesPath(p)) {
          return ULTRACITE_PACKAGE_JSON;
        }

        if (p.includes("biome.json")) {
          return '{"extends": ["ultracite/biome/core"]}';
        }

        return "null";
      }),
    }));

    doctor();
    consoleLogSpy.mockRestore();
  });

  test("warns when package.json is missing", () => {
    const consoleLogSpy = spyOn(console, "log").mockImplementation(() => {});

    mock.module("../src/utils", () => ({
      detectLinter: () => "biome",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((path: string) => String(path).includes("biome.json")),
      readFileSync: mock((path: string) => {
        if (String(path).includes("biome.json")) {
          return '{"extends": ["ultracite/biome/core"]}';
        }

        if (String(path).includes("package.json")) {
          throw new Error("File not found");
        }

        return "{}";
      }),
    }));

    doctor();
    consoleLogSpy.mockRestore();
  });

  test("warns when ultracite is not in package.json", () => {
    const consoleLogSpy = spyOn(console, "log").mockImplementation(() => {});

    mock.module("../src/utils", () => ({
      detectLinter: () => "biome",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((path: string) => {
        const p = String(path);

        return p.includes("biome.json") || p.includes("package.json");
      }),
      readFileSync: mock((path: string) => {
        const p = String(path);

        if (isNodeModulesPath(p)) {
          return ULTRACITE_PACKAGE_JSON;
        }

        if (p.includes("biome.json")) {
          return '{"extends": ["ultracite/biome/core"]}';
        }

        return '{"name": "test", "dependencies": {}, "devDependencies": {}}';
      }),
    }));

    doctor();
    consoleLogSpy.mockRestore();
  });

  test("fails when ultracite is in package.json but not installed", () => {
    const consoleLogSpy = spyOn(console, "log").mockImplementation(() => {});

    mock.module("../src/utils", () => ({
      detectLinter: () => "biome",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    // Nothing under node_modules (and no Plug'n'Play manifest): ultracite is
    // declared but never installed, which is the state Biome fails on.
    mock.module("node:fs", () => ({
      accessSync: mock((path: string) => {
        if (isNodeModulesPath(String(path)) || String(path).includes(".pnp.")) {
          throw new Error("ENOENT");
        }
      }),
      existsSync: mock((path: string) => {
        const p = String(path);

        if (isNodeModulesPath(p)) {
          return false;
        }

        return p.includes("biome.json") || p.includes("package.json");
      }),
      readFileSync: mock((path: string) => {
        const p = String(path);

        if (p.includes("biome.json")) {
          return '{"extends": ["ultracite/biome/core"]}';
        }

        return '{"devDependencies": {"ultracite": "1.0.0"}}';
      }),
    }));

    try {
      expect(() => doctor()).toThrow("Doctor checks failed");
    } finally {
      consoleLogSpy.mockRestore();
    }
  });

  test("warns when package.json cannot be parsed", () => {
    const consoleLogSpy = spyOn(console, "log").mockImplementation(() => {});

    mock.module("../src/utils", () => ({
      detectLinter: () => "biome",
    }));
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({ status: 0, stdout: "1.0.0" })),
    }));
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock((path: string) => {
        const p = String(path);

        return p.includes("biome.json") || p.includes("package.json");
      }),
      readFileSync: mock((path: string) => {
        const p = String(path);

        if (isNodeModulesPath(p)) {
          return ULTRACITE_PACKAGE_JSON;
        }

        if (p.includes("biome.json")) {
          return '{"extends": ["ultracite/biome/core"]}';
        }

        return "invalid json {";
      }),
    }));

    doctor();
    consoleLogSpy.mockRestore();
  });

  // ---------------------------------------------------------------------------
  // Toolchain version checks
  // ---------------------------------------------------------------------------

  test("passes when the installed biome satisfies the supported range", () => {
    mockInstalledVersions({ "@biomejs/biome": "2.6.12" });

    expect(versionCheck("biome", "@biomejs/biome")).toMatchObject({
      message: "@biomejs/biome 2.6.12 satisfies ^2.6.11",
      status: "pass",
    });
  });

  test("fails when the installed biome is older than the presets require", () => {
    mock.module("../src/utils", () => ({
      detectLinter: () => "biome",
    }));
    mockInstalledVersions({ "@biomejs/biome": "2.5.15" });

    expect(versionCheck("biome", "@biomejs/biome")).toMatchObject({
      message: expect.stringContaining(
        "@biomejs/biome 2.5.15 is older than Ultracite"
      ),
      status: "fail",
    });
    expect(versionCheck("biome", "@biomejs/biome")?.message).toContain(
      "run `ultracite upgrade`"
    );
    expect(() => doctor()).toThrow("Doctor checks failed");
  });

  test("warns when the installed biome is newer than the verified range", () => {
    mockInstalledVersions({ "@biomejs/biome": "3.0.0" });

    expect(versionCheck("biome", "@biomejs/biome")).toMatchObject({
      message: expect.stringContaining("is newer than Ultracite"),
      status: "warn",
    });
  });

  test("warns when a required tool's version cannot be determined", () => {
    mockInstalledVersions({});

    expect(versionCheck("biome", "@biomejs/biome")).toMatchObject({
      message: expect.stringContaining(
        "Could not determine the installed @biomejs/biome version"
      ),
      status: "warn",
    });
  });

  test("checks eslint, prettier and stylelint versions for eslint setups", () => {
    mockInstalledVersions({
      eslint: "10.9.1",
      prettier: "2.8.8",
      stylelint: "18.0.0",
    });

    expect(versionCheck("eslint", "eslint")).toMatchObject({ status: "pass" });
    expect(versionCheck("eslint", "prettier")).toMatchObject({
      message: expect.stringContaining("prettier 2.8.8 is older"),
      status: "fail",
    });
    expect(versionCheck("eslint", "stylelint")).toMatchObject({
      status: "pass",
    });
  });

  test("fails Stylelint 17, which the preset's packages no longer support", () => {
    mockInstalledVersions({
      eslint: "10.9.1",
      prettier: "3.8.1",
      stylelint: "17.16.0",
    });

    expect(versionCheck("eslint", "stylelint")).toMatchObject({
      message: expect.stringContaining("stylelint 17.16.0 is older"),
      status: "fail",
    });
    expect(versionCheck("eslint", "stylelint")?.message).toContain(
      "(^18.0.0) — run `ultracite upgrade`"
    );
  });

  test("fails a TypeScript that typescript-eslint can't load", () => {
    mockInstalledVersions({ eslint: "10.9.1", typescript: "7.1.2" });

    expect(versionCheck("eslint", "typescript")).toBeUndefined();
    expect(
      findCheck(runDiagnostics("eslint"), "TypeScript version")
    ).toMatchObject({
      message: expect.stringContaining("npm:@typescript/typescript6"),
      status: "fail",
    });
    expect(
      findCheck(runDiagnostics("oxlint"), "TypeScript version")
    ).toBeUndefined();

    mockInstalledVersions({ eslint: "10.9.1", typescript: "6.0.2" });

    expect(
      findCheck(runDiagnostics("eslint"), "TypeScript version")
    ).toBeUndefined();
  });

  test("fails eslint releases that can't load the presets", () => {
    mockInstalledVersions({ eslint: "10.8.1", prettier: "3.8.1" });

    expect(versionCheck("eslint", "eslint")).toMatchObject({
      message: expect.stringContaining("eslint 10.8.1 is older"),
      status: "fail",
    });
  });

  test("skips the optional stylelint version check when it isn't installed", () => {
    mockInstalledVersions({ eslint: "10.9.1", prettier: "3.8.1" });

    expect(versionCheck("eslint", "stylelint")).toBeUndefined();
  });

  test("checks oxlint and oxfmt versions for oxlint setups", () => {
    mockInstalledVersions({ oxfmt: "0.30.0", oxlint: "1.97.0" });

    expect(versionCheck("oxlint", "oxlint")).toMatchObject({ status: "pass" });
    expect(versionCheck("oxlint", "oxfmt")).toMatchObject({
      message: expect.stringContaining("oxfmt 0.30.0 is older"),
      status: "fail",
    });
  });

  test("fails oxlint releases that can't load the presets", () => {
    mockInstalledVersions({ oxlint: "1.96.0" });

    expect(versionCheck("oxlint", "oxlint")).toMatchObject({
      message: expect.stringContaining("oxlint 1.96.0 is older"),
      status: "fail",
    });
  });

  test("fails a plugin the config loads that's older than the version Ultracite installs", () => {
    const checks = pluginChecks(
      "eslint",
      pluginProject(eslintConfig("core", "react"), {
        ...pinnedPlugins(eslintCoreDevDependencies),
        ...pinnedPlugins(eslintFrameworkDevDependencies.react),
        "eslint-plugin-react-doctor": "0.9.18",
      })
    );

    expect(findCheck(checks, "eslint-plugin-react-doctor version")).toEqual({
      message: `eslint-plugin-react-doctor 0.9.18 is older than Ultracite ${runningVersion} requires (${eslintFrameworkDevDependencies.react["eslint-plugin-react-doctor"]}) — run \`ultracite upgrade\``,
      name: "eslint-plugin-react-doctor version",
      status: "fail",
    });
    // Every other plugin the core and React presets load is checked too.
    expect(findCheck(checks, "Plugin versions")).toMatchObject({
      message: expect.stringContaining("lint plugins the config loads satisfy"),
      status: "pass",
    });
    expect(checks.filter((check) => check.status === "fail")).toHaveLength(1);
  });

  test("ignores plugins the config doesn't load, wherever they came from", () => {
    // The react-doctor CLI pins oxlint-plugin-react-doctor exactly, and a
    // React app in a monorepo can hoist an old ESLint plugin to the root.
    const installed = {
      ...pinnedPlugins(eslintCoreDevDependencies),
      "eslint-plugin-react-doctor": "0.9.18",
      "oxlint-plugin-react-doctor": "0.9.18",
    };

    const eslintChecks = pluginChecks(
      "eslint",
      pluginProject(eslintConfig("core", "vue"), {
        ...installed,
        ...pinnedPlugins(eslintFrameworkDevDependencies.vue),
      })
    );

    const oxlintChecks = pluginChecks(
      "oxlint",
      pluginProject(oxlintConfig(), installed)
    );

    expect(
      findCheck(eslintChecks, "eslint-plugin-react-doctor version")
    ).toBeUndefined();
    expect(eslintChecks.filter((check) => check.status === "fail")).toEqual([]);
    expect(oxlintChecks).toEqual([]);
  });

  test("fails a plugin the config loads that isn't installed", () => {
    const { "eslint-plugin-react-doctor": _, ...installed } = {
      ...pinnedPlugins(eslintCoreDevDependencies),
      ...pinnedPlugins(eslintFrameworkDevDependencies.react),
    };

    const checks = pluginChecks(
      "eslint",
      pluginProject(eslintConfig("core", "react"), installed)
    );

    expect(findCheck(checks, "eslint-plugin-react-doctor version")).toEqual({
      message:
        "eslint-plugin-react-doctor isn't installed, but the config loads it — run `ultracite upgrade`",
      name: "eslint-plugin-react-doctor version",
      status: "fail",
    });
  });

  test("warns about a plugin release newer than the range Ultracite installs", () => {
    const checks = pluginChecks(
      "oxlint",
      pluginProject(oxlintConfig('selectJsPlugins(["react-doctor"])'), {
        "oxlint-plugin-react-doctor": "0.10.0",
      })
    );

    expect(
      findCheck(checks, "oxlint-plugin-react-doctor version")
    ).toMatchObject({
      message: expect.stringContaining(
        "oxlint-plugin-react-doctor 0.10.0 is newer than"
      ),
      status: "warn",
    });
  });

  test("checks only the JS plugins the Oxlint config selects", () => {
    const checks = pluginChecks(
      "oxlint",
      pluginProject(oxlintConfig('selectJsPlugins(["react-doctor"])'), {
        "eslint-plugin-github": "1.0.0",
        "oxlint-plugin-react-doctor": "0.9.18",
      })
    );

    expect(
      findCheck(checks, "oxlint-plugin-react-doctor version")
    ).toMatchObject({
      message: expect.stringContaining(
        "oxlint-plugin-react-doctor 0.9.18 is older"
      ),
      status: "fail",
    });
    expect(findCheck(checks, "eslint-plugin-github version")).toBeUndefined();
  });

  test("checks the package a wrapper plugin takes its rules from", () => {
    // pnpm links each package out of its store, next to its own
    // dependencies, so the wrapper's copy isn't in the project's node_modules.
    const store = cwdPath(
      "node_modules",
      ".pnpm",
      "eslint-plugin-react-doctor@0.9.23",
      "node_modules"
    );

    const files = pluginProject(eslintConfig("core", "react"), {
      ...pinnedPlugins(eslintCoreDevDependencies),
      ...pinnedPlugins(eslintFrameworkDevDependencies.react),
    });

    files[nodePath.join(store, "oxlint-plugin-react-doctor", "package.json")] =
      manifest("oxlint-plugin-react-doctor", "0.9.18");

    const checks = pluginChecks("eslint", files, {
      [cwdPath("node_modules", "eslint-plugin-react-doctor")]: nodePath.join(
        store,
        "eslint-plugin-react-doctor"
      ),
    });

    expect(
      findCheck(checks, "oxlint-plugin-react-doctor version")
    ).toMatchObject({
      message: expect.stringContaining(
        "loads its rules from oxlint-plugin-react-doctor 0.9.18"
      ),
      status: "fail",
    });
  });

  test("fails eslint-plugin-drizzle without the package it requires undeclared", () => {
    const config: [string, string] = [
      "oxlint.config.ts",
      `import core from "ultracite/oxlint/core";
import drizzleJsPlugins from "ultracite/oxlint/drizzle/js-plugins";

export default { extends: [core, drizzleJsPlugins] };
`,
    ];

    const plugin = { "eslint-plugin-drizzle": "0.2.3" };

    expect(
      findCheck(
        pluginChecks("oxlint", pluginProject(config, plugin)),
        "eslint-plugin-drizzle version"
      )
    ).toEqual({
      message:
        "eslint-plugin-drizzle needs @typescript-eslint/utils, which isn't installed, so the linter can't load it — run `ultracite upgrade`",
      name: "eslint-plugin-drizzle version",
      status: "fail",
    });

    // Any version Node finds from the plugin will do.
    const checks = pluginChecks(
      "oxlint",
      pluginProject(config, { ...plugin, "@typescript-eslint/utils": "8.0.0" })
    );

    expect(checks.filter((check) => check.status === "fail")).toEqual([]);
  });

  test("only warns about plugin versions it can't read under Yarn Plug'n'Play", () => {
    const files = pluginProject(oxlintConfig("full"), {});

    files[cwdPath(".pnp.cjs")] = "";

    const checks = pluginChecks("oxlint", files);

    expect(findCheck(checks, "Plugin versions")).toMatchObject({
      message: expect.stringContaining("Yarn Plug'n'Play"),
      status: "warn",
    });
    expect(checks.filter((check) => check.status === "fail")).toEqual([]);
  });

  test("warns about a Biome config that doesn't set the classic JSX runtime the tsconfig uses", () => {
    const check = checkBiomeJsxRuntime({
      "biome.jsonc": biomeCoreConfig,
      "tsconfig.json": classicTsConfig,
    });

    expect(check?.status).toBe("warn");
    expect(check?.message).toContain(
      '`ultracite fix` removes the `import React from "react"` that JSX needs'
    );
    expect(check?.message).toContain(
      'Set `"javascript": { "jsxRuntime": "reactClassic" }` in biome.jsonc'
    );
    expect(check?.message).toContain("run `ultracite upgrade`");
  });

  test("warns about a jsxRuntime that contradicts the tsconfig, without suggesting upgrade", () => {
    const check = checkBiomeJsxRuntime({
      "biome.jsonc":
        '{ "extends": ["ultracite/biome/core"], "javascript": { "jsxRuntime": "transparent" } }',
      "tsconfig.json": classicTsConfig,
    });

    expect(check?.status).toBe("warn");
    // upgrade leaves a jsxRuntime the config sets alone.
    expect(check?.message).not.toContain("ultracite upgrade");
  });

  test("passes a Biome config that sets the classic JSX runtime", () => {
    expect(
      checkBiomeJsxRuntime({
        "biome.jsonc":
          '{\n  // classic\n  "extends": ["ultracite/biome/core"],\n  "javascript": { "jsxRuntime": "reactClassic" }\n}\n',
        "tsconfig.json": classicTsConfig,
      })
    ).toMatchObject({ status: "pass" });
  });

  test("reads the classic JSX runtime from a jsconfig.json and through extends", () => {
    expect(
      checkBiomeJsxRuntime({
        "biome.jsonc": biomeCoreConfig,
        "jsconfig.json": '{ "compilerOptions": { "jsx": "react" } }',
      })
    ).toMatchObject({ status: "warn" });
    expect(
      checkBiomeJsxRuntime({
        "biome.jsonc": biomeCoreConfig,
        "tsconfig.base.json": '{ "compilerOptions": { "jsx": "react" } }',
        "tsconfig.json": '{ "extends": "./tsconfig.base.json" }',
      })
    ).toMatchObject({ status: "warn" });
  });

  test("skips the JSX runtime check without a classic jsx in the tsconfig", () => {
    const projects: Record<string, string>[] = [
      { "biome.jsonc": biomeCoreConfig },
      { "biome.jsonc": biomeCoreConfig, "tsconfig.json": "{}" },
      {
        "biome.jsonc": biomeCoreConfig,
        "tsconfig.json": '{ "compilerOptions": { "jsx": "react-jsx" } }',
      },
      {
        "biome.jsonc": biomeCoreConfig,
        "tsconfig.json": '{ "compilerOptions": { "jsx": "preserve" } }',
      },
    ];

    for (const files of projects) {
      expect(checkBiomeJsxRuntime(files)).toBeUndefined();
    }
  });

  test("skips the JSX runtime check for other linters and for a Biome config that doesn't parse", () => {
    mockFileSystem({
      [nodePath.join(process.cwd(), "oxlint.config.ts")]: "",
      [nodePath.join(process.cwd(), "tsconfig.json")]: classicTsConfig,
    });

    try {
      for (const linter of ["oxlint", "eslint"] as const) {
        expect(
          findCheck(runDiagnostics(linter), "Biome JSX runtime")
        ).toBeUndefined();
      }
    } finally {
      restoreFileSystemMock();
    }

    expect(
      checkBiomeJsxRuntime({
        "biome.jsonc": '{ "extends": [',
        "tsconfig.json": classicTsConfig,
      })
    ).toBeUndefined();
  });
});

const viteConfig = (lint: string) => `
import core from "ultracite/oxlint/core";
import fmt from "ultracite/oxfmt";

export default { fmt, lint: { ${lint} } };
`;

describe("doctor on a Vite+ setup", () => {
  const project = nodePath.resolve("workspace", "project");
  const configPath = nodePath.join(project, "vite.config.ts");
  const setup = { configPath, dir: project, fmt: true, lint: true };
  const modules = nodePath.join(project, "node_modules");
  const vitePlus = nodePath.join(modules, "vite-plus");

  // Vite+ bundling the lowest Oxlint and oxfmt this release supports.
  const projectFiles = (lint = "env: core.env, extends: [core]") => ({
    [configPath]: viteConfig(lint),
    [nodePath.join(project, "package.json")]:
      '{"devDependencies":{"ultracite":"1.0.0","vite-plus":"1.9.0"}}',
    [nodePath.join(vitePlus, "package.json")]: '{"version":"1.9.0"}',
    ...Object.fromEntries(
      (["oxfmt", "oxlint"] as const).map((tool) => [
        nodePath.join(vitePlus, "node_modules", tool, "package.json"),
        JSON.stringify({
          version: minVersion(toolchainPeerRanges[tool])?.version,
        }),
      ])
    ),
    [nodePath.join(modules, "ultracite", "package.json")]:
      ULTRACITE_PACKAGE_JSON,
    [nodePath.join(
      modules,
      "ultracite",
      "config",
      "oxlint",
      "core",
      "index.mjs"
    )]: "",
  });

  const diagnose = (files: Record<string, string>) => {
    mockFileSystem(files);

    try {
      return runDiagnostics("oxlint", setup);
    } finally {
      restoreFileSystemMock();
    }
  };

  test("checks the Vite+ toolchain, config, env, dependency and leftover tools", () => {
    mock.module("../src/spawn-sync", () => ({
      spawnSync: mock(() => ({
        status: 0,
        stdout: "vp v1.9.0\n\nLocal vite-plus:\n  vite-plus  v1.9.0\n",
      })),
    }));

    const checks = diagnose(projectFiles());

    expect(checks.map(({ name, status }) => [name, status])).toEqual([
      ["vp installation", "pass"],
      ["Vite+ toolchain", "pass"],
      ["Vite+ configuration", "pass"],
      ["Oxlint environment", "pass"],
      ["Ultracite dependency", "pass"],
      ["Conflicting tools", "pass"],
    ]);
    // `vp --version` lists every bundled tool after its own version.
    expect(findCheck(checks, "vp installation")?.message).toBe(
      "vp is installed (vp v1.9.0)"
    );
  });

  test("warns when the lint block extends core without an env", () => {
    const missing = findCheck(
      diagnose(projectFiles("extends: [core]")),
      "Oxlint environment"
    );

    expect(missing).toMatchObject({ status: "warn" });
    expect(missing?.message).toContain("The `lint` block in vite.config.ts");
    // init has to run where the config is, which isn't the directory here.
    expect(missing?.message).toContain(
      `Run \`ultracite init --linter vite-plus\` from ${nodePath.join("workspace", "project")} to add it`
    );

    // init refuses a block with a spread, so it isn't the advice there.
    const spread = findCheck(
      diagnose(projectFiles("...shared, extends: [core]")),
      "Oxlint environment"
    );

    expect(spread?.message).toContain("Add an `env` to the block");
    expect(spread?.message).not.toContain("ultracite init");
  });

  test("warns about a Prettier config left beside the Vite+ config", () => {
    const checks = diagnose({
      ...projectFiles(),
      [nodePath.join(project, ".prettierrc")]: "{}",
    });

    expect(findCheck(checks, "Conflicting tools")).toMatchObject({
      message: "Found potentially conflicting tools: Prettier",
      status: "warn",
    });
  });

  test("fails when Vite+ bundles an Oxlint older than this release supports", () => {
    const checks = diagnose({
      ...projectFiles(),
      [nodePath.join(vitePlus, "node_modules", "oxlint", "package.json")]:
        '{"version":"1.0.0"}',
    });

    const toolchain = findCheck(checks, "Vite+ toolchain");

    expect(toolchain).toMatchObject({ status: "fail" });
    expect(toolchain?.message).toContain("oxlint 1.0.0");
  });
});

// A Bun project: `files` maps the project files that exist (relative to the
// project root) to their contents, `bunLint` is whether the Bun on PATH has
// `bun lint`, and `bunVersion` what it says its version is. node_modules holds
// ultracite and `installed`.
const mockBunProject = ({
  bunLint = true,
  files,
  installed = {},
  bunVersion = bunLint ? "1.4.4-canary.1" : "1.4.4",
}: {
  bunLint?: boolean;
  files: Record<string, string>;
  installed?: Record<string, string>;
  bunVersion?: string;
}) => {
  mock.module("../src/spawn-sync", () => ({
    spawnSync: mock((_cmd: string, args: string[], _opts: SpawnSyncOptions) => {
      if (args[0] === "--version") {
        return { status: 0, stdout: `${bunVersion}\n` };
      }

      // Bun 1.4.4 has `bun fmt` but no `bun lint`.
      if (args[0] === "--help") {
        return {
          status: 0,
          stdout: bunLint
            ? "Commands:\n  lint     Lint JavaScript and TypeScript\n  fmt      Format"
            : "Commands:\n  fmt      Format",
        };
      }

      return bunLint
        ? {
            status: 0,
            stdout:
              "Usage: bun lint [flags]\n      --no-script  Run the linter even if the project has a lint script",
          }
        : { status: 1, stderr: 'error: Script not found "lint"' };
    }),
  }));

  const projectFile = (path: string): string | undefined => {
    const p = toPosixPath(path);

    const name = Object.keys(files).find(
      (file) => p === toPosixPath(nodePath.join(process.cwd(), file))
    );

    return name === undefined ? undefined : files[name];
  };

  const installedManifest = (path: string): string | undefined => {
    const p = toPosixPath(path);

    for (const [name, version] of Object.entries(installed)) {
      if (p.endsWith(`node_modules/${name}/package.json`)) {
        return JSON.stringify({ name, version });
      }
    }

    return p.endsWith("node_modules/ultracite/package.json")
      ? ULTRACITE_PACKAGE_JSON
      : undefined;
  };

  // The installed ultracite has every file its exports point at.
  const exists = (path: string): boolean =>
    projectFile(path) !== undefined ||
    installedManifest(path) !== undefined ||
    toPosixPath(path).includes("node_modules/ultracite/");

  mock.module("node:fs", () => ({
    accessSync: mock((path: string) => {
      if (!exists(path)) {
        throw new Error("ENOENT");
      }
    }),
    existsSync: mock(exists),
    readFileSync: mock((path: string) => {
      const contents = projectFile(path) ?? installedManifest(path);

      if (contents === undefined) {
        throw new Error("ENOENT");
      }

      return contents;
    }),
  }));
};

const bunOxlintConfig = `import { defineConfig } from "ultracite/bun";
import core from "ultracite/oxlint/core";

export default defineConfig({
  env: core.env,
  extends: [core],
  ignorePatterns: core.ignorePatterns,
});
`;

const bunOxfmtConfig = `import { defineConfig } from "ultracite/bun";
import ultracite from "ultracite/oxfmt";

export default defineConfig({ ...ultracite });
`;

const bunProjectFiles = {
  "oxfmt.config.ts": bunOxfmtConfig,
  "oxlint.config.ts": bunOxlintConfig,
  "package.json": JSON.stringify({
    devDependencies: { ultracite: "1.0.0" },
    scripts: { check: "ultracite check" },
    type: "module",
  }),
};

const checkNamed = (name: string) =>
  runDiagnostics("bun").find((check) => check.name === name);

test("doctor finds the Prettier and Stylelint keys of a parent package.json", () => {
  const root = nodePath.dirname(process.cwd());

  mockFileSystem({
    [nodePath.join(process.cwd(), "package.json")]: "{}",
    [nodePath.join(root, "package.json")]: '{"prettier":{},"stylelint":{}}',
  });

  try {
    const messages = runDiagnostics("eslint").map(({ message }) => message);
    expect(messages).toContain("Prettier configuration found (package.json)");
    expect(messages).toContain("Stylelint configuration found (package.json)");
  } finally {
    restoreFileSystemMock();
  }
});

const oxlintIgnoring = (
  ignores: string,
  local = "core"
) => `import { defineConfig } from "oxlint";
import ${local} from "ultracite/oxlint/core";

export default defineConfig({
  env: ${local}.env,
  extends: [${local}],
${ignores}});
`;

const oxfmtWith = (options: string) => `import { defineConfig } from "oxfmt";
import ultracite from "ultracite/oxfmt";

export default defineConfig({
${options}});
`;

const biomeIncluding = (includes: string[]) =>
  JSON.stringify({ extends: ["ultracite/biome/core"], files: { includes } });

describe("doctor on ignore lists", () => {
  const checkNames = new Set([
    "Oxlint ignore patterns",
    "oxfmt ignore patterns",
    "Biome files.includes",
  ]);

  // Doctor's warnings about ignore lists for a project made of this config.
  const ignoreWarnings = (
    linter: "biome" | "oxlint",
    fileName: string,
    contents: string
  ) => {
    mockFileSystem({ [nodePath.join(process.cwd(), fileName)]: contents });

    try {
      return runDiagnostics(linter).filter(({ name }) => checkNames.has(name));
    } finally {
      restoreFileSystemMock();
    }
  };

  test.each([
    [
      "lists only its own",
      oxlintIgnoring('  ignorePatterns: ["fixtures/**"],\n'),
      "Add `...core.ignorePatterns` to the list",
    ],
    [
      "sets none",
      oxlintIgnoring("", "base"),
      "Add `ignorePatterns: base.ignorePatterns`",
    ],
  ])("warns about an Oxlint config that %s", (_what, contents, advice) => {
    const [warning, ...others] = ignoreWarnings(
      "oxlint",
      "oxlint.config.ts",
      contents
    );

    expect(others).toEqual([]);
    expect(warning).toMatchObject({
      name: "Oxlint ignore patterns",
      status: "warn",
    });
    expect(warning?.message).toContain(advice);
  });

  test.each([
    ["takes core's", "  ignorePatterns: core.ignorePatterns,\n"],
    [
      "adds to core's",
      '  ignorePatterns: [...core.ignorePatterns, "fixtures/**"],\n',
    ],
    [
      "has a full list of its own",
      '  ignorePatterns: ["**/node_modules", "dist"],\n',
    ],
    ["takes its list from elsewhere", "  ignorePatterns: shared,\n"],
    [
      "may be given one by a spread",
      '  ignorePatterns: ["fixtures/**"],\n  ...shared,\n',
    ],
  ])("says nothing of an Oxlint config that %s", (_what, ignores) => {
    expect(
      ignoreWarnings("oxlint", "oxlint.config.ts", oxlintIgnoring(ignores))
    ).toEqual([]);
  });

  test("warns about an Oxfmt list that replaces the preset's", () => {
    const [warning] = ignoreWarnings(
      "oxlint",
      "oxfmt.config.ts",
      oxfmtWith('  ...ultracite,\n  ignorePatterns: ["fixtures/**"],\n')
    );

    expect(warning).toMatchObject({
      name: "oxfmt ignore patterns",
      status: "warn",
    });
    expect(warning?.message).toContain("Add `...ultracite.ignorePatterns`");
  });

  test.each([
    ["has none of its own", "  ...ultracite,\n"],
    [
      "has the preset's win",
      '  ignorePatterns: ["fixtures/**"],\n  ...ultracite,\n',
    ],
    [
      "adds to the preset's",
      '  ...ultracite,\n  ignorePatterns: [...ultracite.ignorePatterns, "a"],\n',
    ],
  ])("says nothing of an Oxfmt config that %s", (_what, options) => {
    expect(
      ignoreWarnings("oxlint", "oxfmt.config.ts", oxfmtWith(options))
    ).toEqual([]);
  });

  test.each(["**", "**/*", "*", "src/**", "src/*", "packages/*/src/**"])(
    "warns about %s in Biome's files.includes",
    (pattern) => {
      const [warning] = ignoreWarnings(
        "biome",
        "biome.jsonc",
        biomeIncluding([pattern, "!components/ui/**"])
      );

      expect(warning).toMatchObject({
        name: "Biome files.includes",
        status: "warn",
      });
      expect(warning?.message).toContain(`Remove "${pattern}":`);
    }
  );

  test("says nothing of Biome patterns that bring no excluded files back", () => {
    for (const contents of [
      biomeIncluding(["!components/ui/**", "!!**/vendor", "!**"]),
      biomeIncluding(["src/generated/**", ".github/**", "src/index.ts"]),
      '{ "extends": ["ultracite/biome/core"] }',
      '{ "extends": ["ultracite/biome/core"], "files": { "includes": 1 } }',
      '{ "files": { "includes": ["**"] } }',
    ]) {
      expect(ignoreWarnings("biome", "biome.jsonc", contents)).toEqual([]);
    }
  });
});

describe("doctor for Bun", () => {
  test("passes a Bun project set up by init", () => {
    mockBunProject({ files: bunProjectFiles });

    const checks = runDiagnostics("bun");

    expect(checks.filter((check) => check.status !== "pass")).toEqual([]);
    expect(checks.map((check) => check.name)).toEqual([
      "Bun installation",
      "Oxlint configuration",
      "Oxlint environment",
      "oxfmt configuration",
      "Bun formatter configuration",
      "Ultracite dependency",
      "Conflicting tools",
    ]);
  });

  // `bun lint` doesn't carry `env` through `extends` any more than Oxlint
  // does: without it, on Bun 1.5.0, `no-implied-eval` and `no-eval` report
  // nothing for a string timer and `window.eval`.
  test("warns about a Bun config that extends core without env", () => {
    mockBunProject({
      files: {
        ...bunProjectFiles,
        "oxlint.config.ts": bunOxlintConfig.replace("  env: core.env,\n", ""),
      },
    });

    const check = checkNamed("Oxlint environment");

    expect(check?.status).toBe("warn");
    expect(check?.message).toContain(
      "sets no `env` of its own, which `bun lint` doesn't inherit through `extends`"
    );
    expect(check?.message).toContain("Run `ultracite upgrade`");
  });

  test("fails a Bun without bun lint", () => {
    mockBunProject({ bunLint: false, files: bunProjectFiles });

    expect(checkNamed("Bun installation")).toMatchObject({
      message: expect.stringContaining(
        "Bun 1.4.4 is too old for the Bun provider"
      ),
      status: "fail",
    });
  });

  // Bun 1.4.5 was cut from 1.4.4 with a few fixes picked onto it, and has no
  // bun lint, so a version at the minimum doesn't prove the linter is there.
  test("fails a Bun at the minimum without bun lint without calling it too old", () => {
    mockBunProject({
      bunLint: false,
      bunVersion: MIN_BUN_VERSION,
      files: bunProjectFiles,
    });

    const check = checkNamed("Bun installation");

    expect(check?.status).toBe("fail");
    expect(check?.message).toContain(
      `Bun ${MIN_BUN_VERSION} has no \`bun lint\` with the \`--no-script\` flag`
    );
    expect(check?.message).not.toContain("too old");
  });

  // Measured on Bun 1.5.0: `bun lint` and `bun fmt` load a .ts config with ES
  // module syntax whatever "type" package.json sets. Node doesn't, so the
  // Oxlint provider fails this check, and here it is a warning for the tools
  // an editor extension starts.
  test("warns, rather than fails, about .ts configs in a CommonJS package", () => {
    mockBunProject({
      files: {
        ...bunProjectFiles,
        "package.json": JSON.stringify({
          devDependencies: { ultracite: "1.0.0" },
          scripts: { check: "ultracite check" },
          type: "commonjs",
        }),
      },
    });

    expect(checkNamed("Oxlint configuration")).toEqual({
      message:
        'oxlint.config.ts loads in `bun lint`, but not in the oxlint an editor extension runs, because package.json sets "type": "commonjs" — run `ultracite init` to rename it to oxlint.config.mts',
      name: "Oxlint configuration",
      status: "warn",
    });
    expect(checkNamed("oxfmt configuration")).toEqual({
      message:
        'oxfmt.config.ts loads in `bun fmt`, but not in the oxfmt an editor extension runs, because package.json sets "type": "commonjs" — run `ultracite init` to rename it to oxfmt.config.mts',
      name: "oxfmt configuration",
      status: "warn",
    });
    // The config loads, so what it declares is still checked.
    expect(checkNamed("Oxlint environment")?.status).toBe("pass");
  });

  // Measured on Bun 1.5.0: `bun fmt` loads this config with no oxfmt in
  // node_modules, and tsc reports TS2307 for the import.
  test("warns when the oxfmt config only type checks with oxfmt installed", () => {
    mockBunProject({
      files: {
        ...bunProjectFiles,
        "oxfmt.config.ts": bunOxfmtConfig.replace("ultracite/bun", "oxfmt"),
      },
    });

    expect(checkNamed("Bun formatter configuration")).toEqual({
      message:
        "oxfmt.config.ts imports from oxfmt instead of ultracite/bun. `bun fmt` loads it, but it only type checks with oxfmt installed — run `ultracite init` to update it",
      name: "Bun formatter configuration",
      status: "warn",
    });
  });

  // init keeps what else a config imports from oxfmt when it moves
  // defineConfig to ultracite/bun, and a Bun project has no oxfmt unless it
  // was installed for an editor.
  const bunOxfmtConfigWithType = `import type { FormatOptions } from "oxfmt";
${bunOxfmtConfig}`;

  test("warns about an import kept from an oxfmt that isn't installed", () => {
    mockBunProject({
      files: { ...bunProjectFiles, "oxfmt.config.ts": bunOxfmtConfigWithType },
    });

    expect(checkNamed("Bun formatter configuration")).toEqual({
      message:
        "oxfmt.config.ts imports defineConfig from ultracite/bun and something else from oxfmt, which isn't installed. `bun fmt` loads it, but it only type checks with oxfmt installed — install oxfmt, or take that import out",
      name: "Bun formatter configuration",
      status: "warn",
    });
  });

  test("passes an import kept from an oxfmt that is installed", () => {
    mockBunProject({
      files: { ...bunProjectFiles, "oxfmt.config.ts": bunOxfmtConfigWithType },
      installed: { oxfmt: "0.82.0" },
    });

    expect(checkNamed("Bun formatter configuration")).toEqual({
      message: "oxfmt.config.ts imports defineConfig from ultracite/bun",
      name: "Bun formatter configuration",
      status: "pass",
    });
  });

  // A workspace that inherits the root's formatter config: the import is
  // resolved from the root, where the config is, whatever the workspace has
  // installed for itself.
  test.each([
    ["only the workspace has", "node_modules/oxfmt/package.json", "warn"],
    ["the root has", "../node_modules/oxfmt/package.json", "pass"],
  ] as const)(
    "resolves a kept oxfmt import from the config's folder when %s oxfmt",
    (_name, oxfmtManifest, status) => {
      const { "oxfmt.config.ts": _generated, ...rest } = bunProjectFiles;

      mockBunProject({
        files: {
          ...rest,
          "../oxfmt.config.ts": bunOxfmtConfigWithType,
          [oxfmtManifest]: '{ "name": "oxfmt", "version": "0.82.0" }',
        },
      });

      expect(checkNamed("Bun formatter configuration")?.status).toBe(status);
    }
  );

  // None imports from oxfmt, so none has an import the type checker can't
  // resolve. The second takes Ultracite's preset, which does import oxfmt,
  // and `bun fmt` loads it all the same. Whether a config has the preset is
  // the oxfmt configuration check's to say.
  test.each([
    [".oxfmtrc.json", "{}"],
    [
      "oxfmt.config.ts",
      'import ultracite from "ultracite/oxfmt";\n\nexport default { ...ultracite };\n',
    ],
    [
      "oxfmt.config.ts",
      '// import { defineConfig } from "oxfmt";\nexport default { semi: false };\n',
    ],
  ])(
    "has nothing to say about an %s without an oxfmt import",
    (fileName, contents) => {
      const { "oxfmt.config.ts": _generated, ...rest } = bunProjectFiles;

      mockBunProject({ files: { ...rest, [fileName]: contents } });

      const names = runDiagnostics("bun").map((check) => check.name);

      expect(names).toContain("oxfmt configuration");
      expect(names).not.toContain("Bun formatter configuration");
    }
  );

  test("warns about bunfig.toml settings the editors don't see", () => {
    mockBunProject({
      files: {
        ...bunProjectFiles,
        "bunfig.toml":
          '[install]\nexact = true\n\n[lint.rules]\n"no-console" = "off"\n\n[fmt]\nsemi = false\n',
      },
    });

    expect(checkNamed("bunfig.toml")).toMatchObject({
      message: expect.stringContaining("[lint] and [fmt]"),
      status: "warn",
    });
  });

  test("warns about a lint script that bun lint would run instead", () => {
    mockBunProject({
      files: {
        ...bunProjectFiles,
        "package.json": JSON.stringify({
          devDependencies: { ultracite: "1.0.0" },
          scripts: { fmt: "bun fmt", lint: "next lint" },
        }),
      },
    });

    expect(checkNamed("Bun scripts")).toMatchObject({
      message: expect.stringContaining(
        '`bun lint` runs the package.json "lint" script (`next lint`) instead'
      ),
      status: "warn",
    });
  });

  test("checks the oxlint and oxfmt the editors use only when installed", () => {
    mockBunProject({
      files: bunProjectFiles,
      installed: { oxlint: "1.85.0" },
    });

    expect(checkNamed("oxlint version")).toMatchObject({ status: "fail" });
    expect(checkNamed("oxfmt version")).toBeUndefined();
  });

  // Bun loads the config's JS plugins from node_modules like Oxlint does.
  test("checks the JS plugins the Bun config loads", () => {
    mockBunProject({
      files: {
        ...bunProjectFiles,
        "oxlint.config.ts": bunOxlintConfig.replace(
          'import core from "ultracite/oxlint/core";',
          [
            'import core from "ultracite/oxlint/core";',
            'import { selectJsPlugins } from "ultracite/oxlint/js-plugins";',
            'const jsPlugins = selectJsPlugins(["react-doctor"]);',
          ].join("\n")
        ),
      },
      installed: { "oxlint-plugin-react-doctor": "0.9.18" },
    });

    expect(checkNamed("oxlint-plugin-react-doctor version")).toMatchObject({
      message: expect.stringContaining(
        "oxlint-plugin-react-doctor 0.9.18 is older"
      ),
      status: "fail",
    });
  });
});
