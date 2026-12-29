import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import type { readdirSync as nodeReaddirSync } from "node:fs";
import nodePath from "node:path";

import type { JsonObject, JsonValue } from "../src/data/types";
import {
  assertWritableProjectPath,
  addEslintPeerOverrides,
  addTypescriptPeerOverrides,
  detectFrameworks,
  ensureDirectory,
  exists,
  isMonorepo,
  updatePackageJson,
  validateFrameworkName,
  writeProjectFile,
  removeTypescriptPeerOverrides,
} from "../src/utils";
import { defaultFileSystemMock, restoreFileSystemMock } from "./mock-fs";

// SAFETY: preload.ts stashes the unmocked node:fs readdirSync on globalThis
// under this key before installing the fs mock.
const realReaddirSync = (
  globalThis as { __realReaddirSync: typeof nodeReaddirSync }
).__realReaddirSync;

mock.module("node:fs/promises", () => ({
  access: mock(() => Promise.resolve()),
  readFile: mock(() => Promise.resolve("{}")),
  writeFile: mock(() => Promise.resolve()),
}));

mock.module("node:fs", () => ({
  accessSync: mock(() => {}),
  existsSync: mock(() => false),
  readFileSync: mock(() => "{}"),
}));

const mockDetectFrameworkFs = (
  files: Record<string, string>,
  workspacePackageJsonPaths: string[] = []
) => {
  mock.module("node:fs/promises", () => ({
    access: mock((path: string) =>
      path in files ? Promise.resolve() : Promise.reject(new Error("ENOENT"))
    ),
    readFile: mock((path: string) =>
      path in files
        ? Promise.resolve(files[path])
        : Promise.reject(new Error("ENOENT"))
    ),
    writeFile: mock(() => Promise.resolve()),
  }));
  mock.module("node:fs", () => ({
    accessSync: mock((path: string) => {
      if (!(path in files)) {
        throw new Error("ENOENT");
      }
    }),
    existsSync: mock((path: string) => path in files),
    readFileSync: mock((path: string) => {
      if (path in files) {
        return files[path];
      }

      throw new Error("ENOENT");
    }),
  }));
  // detectFrameworks reads workspace packages through find-workspaces, so the
  // helper maps the given package.json paths onto the library's Workspace
  // shape instead of mocking the filesystem it scans.
  mock.module("find-workspaces", () => ({
    findWorkspacesRoot: mock(() => null),
    findWorkspaces: mock(() =>
      workspacePackageJsonPaths.map((pkgPath) => ({
        location: pkgPath.replace(/\/package\.json$/u, ""),
        package: JSON.parse(files[pkgPath] ?? "{}"),
      }))
    ),
  }));
};

describe("exists", () => {
  beforeEach(() => {
    mock.restore();
  });

  test("returns true when file exists", async () => {
    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve("{}")),
      writeFile: mock(() => Promise.resolve()),
    }));

    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock(() => false),
      readFileSync: mock(() => "{}"),
    }));

    const result = await exists("./test.txt");
    expect(result).toBe(true);
  });

  test("returns false when file does not exist", async () => {
    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      readFile: mock(() => Promise.resolve("{}")),
      writeFile: mock(() => Promise.resolve()),
    }));

    mock.module("node:fs", () => ({
      accessSync: mock(() => {
        throw new Error("ENOENT");
      }),
      existsSync: mock(() => false),
      readFileSync: mock(() => "{}"),
    }));

    const result = await exists("./nonexistent.txt");
    expect(result).toBe(false);
  });
});

describe("isMonorepo", () => {
  beforeEach(() => {
    mock.restore();
  });

  test("returns true when pnpm-workspace.yaml exists", async () => {
    mock.module("node:fs/promises", () => ({
      access: mock((path: string) => {
        if (path === "pnpm-workspace.yaml") {
          return Promise.resolve();
        }

        return Promise.reject(new Error("ENOENT"));
      }),
      readFile: mock(() => Promise.resolve("{}")),
      writeFile: mock(() => Promise.resolve()),
    }));

    mock.module("node:fs", () => ({
      accessSync: mock((path: string) => {
        if (path === "pnpm-workspace.yaml") {
          return;
        }

        throw new Error("ENOENT");
      }),
      existsSync: mock(() => false),
      readFileSync: mock(() => "{}"),
    }));

    const result = await isMonorepo();
    expect(result).toBe(true);
  });

  test("returns true when package.json has workspaces", async () => {
    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      readFile: mock(() => Promise.resolve('{"workspaces": ["packages/*"]}')),
      writeFile: mock(() => Promise.resolve()),
    }));

    mock.module("node:fs", () => ({
      accessSync: mock(() => {
        throw new Error("ENOENT");
      }),
      existsSync: mock(() => false),
      readFileSync: mock(() => '{"workspaces": ["packages/*"]}'),
    }));

    const result = await isMonorepo();
    expect(result).toBe(true);
  });

  test("returns true when package.json has workspace field", async () => {
    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      readFile: mock(() => Promise.resolve('{"workspace": true}')),
      writeFile: mock(() => Promise.resolve()),
    }));

    mock.module("node:fs", () => ({
      accessSync: mock(() => {
        throw new Error("ENOENT");
      }),
      existsSync: mock(() => false),
      readFileSync: mock(() => '{"workspace": true}'),
    }));

    const result = await isMonorepo();
    expect(result).toBe(true);
  });

  test("returns false for non-monorepo", async () => {
    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      readFile: mock(() => Promise.resolve('{"name": "test"}')),
      writeFile: mock(() => Promise.resolve()),
    }));

    mock.module("node:fs", () => ({
      accessSync: mock(() => {
        throw new Error("ENOENT");
      }),
      existsSync: mock(() => false),
      readFileSync: mock(() => "{}"),
    }));

    const result = await isMonorepo();
    expect(result).toBe(false);
  });

  test("returns false when package.json parses to null", async () => {
    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      readFile: mock(() => Promise.resolve("null")),
      writeFile: mock(() => Promise.resolve()),
    }));

    mock.module("node:fs", () => ({
      accessSync: mock(() => {
        throw new Error("ENOENT");
      }),
      existsSync: mock(() => false),
      readFileSync: mock(() => "{}"),
    }));

    const result = await isMonorepo();
    expect(result).toBe(false);
  });
});

describe("updatePackageJson", () => {
  test("updates devDependencies", async () => {
    const mockWriteFile = mock((_path: string, _content: string) =>
      Promise.resolve()
    );

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.resolve()),
      readFile: mock(() =>
        Promise.resolve('{"name": "test", "devDependencies": {"old": "1.0.0"}}')
      ),
      writeFile: mockWriteFile,
    }));

    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock(() => false),
      readFileSync: mock(() => "{}"),
    }));

    await updatePackageJson({
      devDependencies: {
        "new-package": "2.0.0",
      },
    });

    expect(mockWriteFile).toHaveBeenCalled();
    const [writeCall] = mockWriteFile.mock.calls;
    const writtenContent = JSON.parse(writeCall[1]);
    expect(writtenContent.devDependencies).toEqual({
      "new-package": "2.0.0",
      old: "1.0.0",
    });
  });

  test("updates dependencies", async () => {
    const mockWriteFile = mock((_path: string, _content: string) =>
      Promise.resolve()
    );

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.resolve()),
      readFile: mock(() =>
        Promise.resolve('{"name": "test", "dependencies": {"old": "1.0.0"}}')
      ),
      writeFile: mockWriteFile,
    }));

    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock(() => false),
      readFileSync: mock(() => "{}"),
    }));

    await updatePackageJson({
      dependencies: {
        "new-package": "2.0.0",
      },
    });

    expect(mockWriteFile).toHaveBeenCalled();
    const [writeCall] = mockWriteFile.mock.calls;
    const writtenContent = JSON.parse(writeCall[1]);
    expect(writtenContent.dependencies).toEqual({
      "new-package": "2.0.0",
      old: "1.0.0",
    });
  });

  test("updates type field", async () => {
    const mockWriteFile = mock((_path: string, _content: string) =>
      Promise.resolve()
    );

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve('{"name": "test"}')),
      writeFile: mockWriteFile,
    }));

    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock(() => false),
      readFileSync: mock(() => "{}"),
    }));

    await updatePackageJson({ type: "module" });

    expect(mockWriteFile).toHaveBeenCalled();
    const [writeCall] = mockWriteFile.mock.calls;
    const writtenContent = JSON.parse(writeCall[1]);
    expect(writtenContent.type).toBe("module");
  });

  test("updates scripts", async () => {
    const mockWriteFile = mock((_path: string, _content: string) =>
      Promise.resolve()
    );

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.resolve()),
      readFile: mock(() =>
        Promise.resolve('{"name": "test", "scripts": {"test": "echo test"}}')
      ),
      writeFile: mockWriteFile,
    }));

    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock(() => false),
      readFileSync: mock(() => "{}"),
    }));

    await updatePackageJson({
      scripts: {
        build: "tsc",
      },
    });

    expect(mockWriteFile).toHaveBeenCalled();
    const [writeCall] = mockWriteFile.mock.calls;
    const writtenContent = JSON.parse(writeCall[1]);
    expect(writtenContent.scripts).toEqual({
      build: "tsc",
      test: "echo test",
    });
  });
});

describe("updatePackageJson formatting", () => {
  test("keeps key order, tab indentation and CRLF line endings", async () => {
    const mockWriteFile = mock((_path: string, _content: string) =>
      Promise.resolve()
    );

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.resolve()),
      readFile: mock(() =>
        Promise.resolve(
          '{\r\n\t"name": "app",\r\n\t"version": "1.0.0",\r\n\t"private": true,\r\n\t"devDependencies": {\r\n\t\t"typescript": "^5"\r\n\t},\r\n\t"main": "index.js"\r\n}\r\n'
        )
      ),
      writeFile: mockWriteFile,
    }));

    await updatePackageJson({
      devDependencies: { ultracite: "7.0.0" },
      scripts: { check: "ultracite check" },
    });

    const [[, written]] = mockWriteFile.mock.calls;
    expect(written).toBe(
      '{\r\n\t"name": "app",\r\n\t"version": "1.0.0",\r\n\t"private": true,\r\n\t"devDependencies": {\r\n\t\t"typescript": "^5",\r\n\t\t"ultracite": "7.0.0"\r\n\t},\r\n\t"main": "index.js",\r\n\t"scripts": {\r\n\t\t"check": "ultracite check"\r\n\t}\r\n}\r\n'
    );
  });
});

describe("isMonorepo error handling", () => {
  test("returns false when readFile throws an error", async () => {
    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.reject(new Error("ENOENT"))),
      readFile: mock(() => Promise.reject(new Error("ENOENT"))),
      writeFile: mock(() => Promise.resolve()),
    }));

    mock.module("node:fs", () => ({
      accessSync: mock(() => {
        throw new Error("ENOENT");
      }),
      existsSync: mock(() => false),
      readFileSync: mock(() => "{}"),
    }));

    const result = await isMonorepo();
    expect(result).toBe(false);
  });
});

const mockPackageJson = (content: string) => {
  const writeFile = mock((_path: string, _content: string) =>
    Promise.resolve()
  );

  mock.module("node:fs/promises", () => ({
    access: mock(() => Promise.resolve()),
    readFile: mock(() => Promise.resolve(content)),
    writeFile,
  }));

  return writeFile;
};

const writtenOverrides = (
  writeFile: ReturnType<typeof mockPackageJson>
): JsonValue | undefined => {
  const [[, written]] = writeFile.mock.calls;
  const packageJson: { overrides?: JsonValue } = JSON.parse(written);

  return packageJson.overrides;
};

describe("addEslintPeerOverrides", () => {
  test("points each package's eslint peer at the project's ESLint", async () => {
    const writeFile = mockPackageJson('{"name": "app"}');

    await addEslintPeerOverrides([
      "eslint-plugin-react",
      "eslint-plugin-jsx-a11y",
    ]);

    expect(writtenOverrides(writeFile)).toEqual({
      "eslint-plugin-jsx-a11y": { eslint: "$eslint" },
      "eslint-plugin-react": { eslint: "$eslint" },
    });
  });

  test("keeps the project's own overrides", async () => {
    const writeFile = mockPackageJson(
      JSON.stringify({
        name: "app",
        overrides: {
          "eslint-plugin-jsx-a11y": "6.10.1",
          "eslint-plugin-react": { "object.assign": "4.1.5" },
          semver: "7.7.0",
        },
      })
    );

    await addEslintPeerOverrides([
      "eslint-plugin-react",
      "eslint-plugin-jsx-a11y",
    ]);

    expect(writtenOverrides(writeFile)).toEqual({
      "eslint-plugin-jsx-a11y": { ".": "6.10.1", eslint: "$eslint" },
      "eslint-plugin-react": { eslint: "$eslint", "object.assign": "4.1.5" },
      semver: "7.7.0",
    });
  });

  test("leaves package.json alone when every override is there", async () => {
    const writeFile = mockPackageJson(
      JSON.stringify({
        overrides: { "eslint-plugin-react": { eslint: "^10.0.0" } },
      })
    );

    await addEslintPeerOverrides(["eslint-plugin-react"]);
    await addEslintPeerOverrides([]);

    expect(writeFile).not.toHaveBeenCalled();
  });
});

describe("addTypescriptPeerOverrides", () => {
  const packages = ["@typescript-eslint/utils"];

  test("points the package's typescript peer at the project's TypeScript", async () => {
    const writeFile = mockPackageJson(
      JSON.stringify({
        devDependencies: { typescript: "^7.1.0" },
        overrides: { "@typescript-eslint/utils": "8.75.0" },
      })
    );

    await addTypescriptPeerOverrides(packages);

    expect(writtenOverrides(writeFile)).toEqual({
      "@typescript-eslint/utils": { ".": "8.75.0", typescript: "$typescript" },
    });
  });

  // npm can't resolve "$typescript" in a project that doesn't depend on it.
  test("leaves a project that doesn't depend on TypeScript alone", async () => {
    const writeFile = mockPackageJson('{"name": "app"}');

    await addTypescriptPeerOverrides(packages);

    expect(writeFile).not.toHaveBeenCalled();
  });
});

describe("removeTypescriptPeerOverrides", () => {
  test("removes only the given packages' reference to the project's TypeScript", () => {
    const manifest: JsonObject = {
      overrides: {
        "@typescript-eslint/parser": { typescript: "$typescript" },
        "@typescript-eslint/utils": {
          ".": "8.75.0",
          typescript: "$typescript",
        },
        semver: "7.7.0",
      },
    };

    expect(removeTypescriptPeerOverrides(manifest, [])).toBe(false);
    expect(
      removeTypescriptPeerOverrides(manifest, ["@typescript-eslint/utils"])
    ).toBe(true);
    expect(manifest.overrides).toEqual({
      "@typescript-eslint/parser": { typescript: "$typescript" },
      "@typescript-eslint/utils": "8.75.0",
      semver: "7.7.0",
    });
  });
});

describe("ensureDirectory", () => {
  beforeEach(() => {
    mock.restore();
  });

  test("creates parent directory for nested paths", async () => {
    const mockMkdirSync = mock(() => {});
    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.resolve()),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve("{}")),
      writeFile: mock(() => Promise.resolve()),
    }));

    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock(() => false),
      mkdirSync: mockMkdirSync,
      readFileSync: mock(() => "{}"),
    }));

    await ensureDirectory("some/nested/file.txt");
    expect(mockMkdirSync).toHaveBeenCalledWith("some/nested", {
      recursive: true,
    });
  });

  test("strips leading ./ from directory path", async () => {
    const mockMkdirSync = mock(() => {});
    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.resolve()),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve("{}")),
      writeFile: mock(() => Promise.resolve()),
    }));

    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock(() => false),
      mkdirSync: mockMkdirSync,
      readFileSync: mock(() => "{}"),
    }));

    await ensureDirectory("./some/file.txt");
    expect(mockMkdirSync).toHaveBeenCalledWith("some", { recursive: true });
  });

  test("does not create directory for root-level files", async () => {
    const mockMkdirSync = mock(() => {});
    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.resolve()),
      mkdir: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve("{}")),
      writeFile: mock(() => Promise.resolve()),
    }));

    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock(() => false),
      mkdirSync: mockMkdirSync,
      readFileSync: mock(() => "{}"),
    }));

    await ensureDirectory("file.txt");
    expect(mockMkdirSync).not.toHaveBeenCalled();
  });
});

describe("writeProjectFile", () => {
  beforeEach(() => {
    mock.restore();
  });

  afterEach(() => {
    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock(() => false),
      lstatSync: mock(() => ({
        isSymbolicLink: () => false,
      })),
      mkdirSync: mock(() => {}),
      readFileSync: mock(() => "{}"),
      readdirSync: realReaddirSync,
      realpathSync: mock((path: string) => path),
      writeFileSync: mock(() => {}),
    }));
  });

  test("rejects symbolic link targets before writing", async () => {
    const mockWriteFile = mock((_path: string, _content: string) =>
      Promise.resolve()
    );

    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve("{}")),
      writeFile: mockWriteFile,
    }));

    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock(() => false),
      lstatSync: mock(() => ({
        isSymbolicLink: () => true,
      })),
      mkdirSync: mock(() => {}),
      readFileSync: mock(() => "{}"),
      realpathSync: mock((path: string) => path),
    }));

    await expect(
      writeProjectFile(".vscode/settings.json", "{}")
    ).rejects.toThrow("Refusing to write through symbolic link");
    expect(mockWriteFile).not.toHaveBeenCalled();
  });
});

describe("assertWritableProjectPath", () => {
  afterEach(() => {
    restoreFileSystemMock();
  });

  test("tells a directory named with leading dots from a path that leaves the project", () => {
    mock.module("node:fs", () => ({
      ...defaultFileSystemMock(),
      lstatSync: mock(() => ({ isSymbolicLink: () => false })),
      realpathSync: mock((filePath: string) => filePath),
    }));

    expect(() => {
      assertWritableProjectPath(nodePath.join("..apps", "oxlint.config.ts"));
    }).not.toThrow();
    expect(() => {
      assertWritableProjectPath(nodePath.join("..", "oxlint.config.ts"));
    }).toThrow("Refusing to write outside project");
    expect(() => {
      assertWritableProjectPath("..");
    }).toThrow("Refusing to write outside project");
  });
});

describe("updatePackageJson error handling", () => {
  test("throws when readPackageJson returns null", () => {
    mock.module("node:fs/promises", () => ({
      access: mock(() => Promise.resolve()),
      readFile: mock(() => Promise.resolve("null")),
      writeFile: mock(() => Promise.resolve()),
    }));

    mock.module("node:fs", () => ({
      accessSync: mock(() => {}),
      existsSync: mock(() => false),
      readFileSync: mock(() => "null"),
    }));

    expect(
      updatePackageJson({ devDependencies: { test: "1.0.0" } })
    ).rejects.toThrow("Failed to parse package.json");
  });
});

describe("validateFrameworkName", () => {
  test("returns valid framework names", () => {
    expect(validateFrameworkName("react")).toBe("react");
    expect(validateFrameworkName("next")).toBe("next");
    expect(validateFrameworkName("solid-js")).toBe("solid-js");
  });

  test("throws for names with uppercase characters", () => {
    expect(() => validateFrameworkName("React")).toThrow(
      "Invalid framework name"
    );
  });

  test("throws for names starting with a number", () => {
    expect(() => validateFrameworkName("123start")).toThrow(
      "Invalid framework name"
    );
  });

  test("throws for names with special characters", () => {
    expect(() => validateFrameworkName("react@latest")).toThrow(
      "Invalid framework name"
    );
  });
});

describe("detectFrameworks", () => {
  beforeEach(() => {
    mock.restore();
  });

  test("detects frameworks from root package.json deps", async () => {
    mockDetectFrameworkFs({
      "package.json": JSON.stringify({
        dependencies: { next: "^15.0.0" },
        devDependencies: { vitest: "^2.0.0" },
      }),
    });

    const result = await detectFrameworks();
    expect(new Set(result)).toEqual(new Set(["next", "react", "vitest"]));
  });

  test("detects Cypress and Storybook", async () => {
    mockDetectFrameworkFs({
      "package.json": JSON.stringify({
        devDependencies: {
          "@storybook/react-vite": "^10.0.0",
          cypress: "^15.0.0",
          storybook: "^10.0.0",
        },
      }),
    });

    const result = await detectFrameworks();
    expect(new Set(result)).toEqual(new Set(["cypress", "storybook"]));
  });

  test("detects Playwright, React Native and Drizzle", async () => {
    mockDetectFrameworkFs({
      "package.json": JSON.stringify({
        dependencies: { "drizzle-orm": "^0.44.0", "react-native": "^0.81.0" },
        devDependencies: { "@playwright/test": "^1.56.0" },
      }),
    });

    const result = await detectFrameworks();
    expect(new Set(result)).toEqual(
      new Set(["drizzle", "playwright", "react", "react-native"])
    );
  });

  test("detects Turborepo from turbo and a turbo.json", async () => {
    mockDetectFrameworkFs({
      "package.json": JSON.stringify({
        devDependencies: { turbo: "^2.11.0" },
      }),
      "turbo.json": '{ "tasks": {} }',
    });

    const result = await detectFrameworks();
    expect(result).toEqual(["turborepo"]);
  });

  test("detects Turborepo from a workspace's turbo and a turbo.jsonc", async () => {
    mockDetectFrameworkFs(
      {
        "package.json": JSON.stringify({ workspaces: ["tooling/*"] }),
        "tooling/scripts/package.json": JSON.stringify({
          devDependencies: { turbo: "catalog:" },
        }),
        "turbo.jsonc": '{ "tasks": {} }',
      },
      ["tooling/scripts/package.json"]
    );

    const result = await detectFrameworks();
    expect(result).toEqual(["turborepo"]);
  });

  test("leaves Turborepo out without a turbo.json", async () => {
    mockDetectFrameworkFs({
      "package.json": JSON.stringify({
        devDependencies: { turbo: "^2.11.0" },
      }),
    });

    const result = await detectFrameworks();
    expect(result).toEqual([]);
  });

  test("leaves Turborepo out for a turbo eslint-plugin-turbo's peer range excludes", async () => {
    for (const turbo of ["^1.13.0", "2.0.0"]) {
      mockDetectFrameworkFs({
        "package.json": JSON.stringify({ devDependencies: { turbo } }),
        "turbo.json": '{ "tasks": {} }',
      });

      // oxlint-disable-next-line no-await-in-loop -- each range needs its own mocked project
      const result = await detectFrameworks();
      expect({ result, turbo }).toEqual({ result: [], turbo });
    }
  });

  test("expands meta-framework deps to implied frameworks", async () => {
    mockDetectFrameworkFs({
      "package.json": JSON.stringify({
        dependencies: { "@remix-run/react": "^2.0.0" },
      }),
    });

    const result = await detectFrameworks();
    expect(new Set(result)).toEqual(new Set(["react", "remix"]));
  });

  test("maps TanStack deps to the tanstack preset", async () => {
    mockDetectFrameworkFs({
      "package.json": JSON.stringify({
        dependencies: {
          "@tanstack/react-query": "^5.0.0",
          "@tanstack/react-router": "^1.0.0",
          "@tanstack/react-start": "^1.0.0",
        },
      }),
    });

    const result = await detectFrameworks();
    expect(new Set(result)).toEqual(new Set(["react", "tanstack"]));
  });

  test("detects Vessel from vessel-react", async () => {
    mockDetectFrameworkFs({
      "package.json": JSON.stringify({
        dependencies: { "vessel-react": "0.2.0-alpha.27" },
      }),
    });

    const result = await detectFrameworks();
    expect(result).toEqual(["react", "vessel"]);
  });

  test("detects Vessel from a workspace's vessel-react", async () => {
    mockDetectFrameworkFs(
      {
        "apps/web/package.json": JSON.stringify({
          dependencies: { "vessel-react": "0.2.0-alpha.27" },
        }),
        "package.json": JSON.stringify({ workspaces: ["apps/*"] }),
      },
      ["apps/web/package.json"]
    );

    const result = await detectFrameworks();
    expect(result).toEqual(["react", "vessel"]);
  });

  test("handles peerDependencies", async () => {
    mockDetectFrameworkFs({
      "package.json": JSON.stringify({
        peerDependencies: { svelte: "^5.0.0" },
      }),
    });

    const result = await detectFrameworks();
    expect(result).toEqual(["svelte"]);
  });

  test("returns empty array when no known framework deps present", async () => {
    mockDetectFrameworkFs({
      "package.json": JSON.stringify({
        dependencies: { lodash: "^4.0.0" },
      }),
    });

    const result = await detectFrameworks();
    expect(result).toEqual([]);
  });

  test("returns empty array when package.json is missing", async () => {
    mockDetectFrameworkFs({});
    const result = await detectFrameworks();
    expect(result).toEqual([]);
  });

  test("scans workspace package.jsons in npm/yarn/bun monorepos", async () => {
    mockDetectFrameworkFs(
      {
        "apps/web/package.json": JSON.stringify({
          dependencies: { next: "^15.0.0" },
        }),
        "package.json": JSON.stringify({ workspaces: ["apps/*"] }),
        "packages/ui/package.json": JSON.stringify({
          devDependencies: { vitest: "^2.0.0" },
        }),
      },
      ["apps/web/package.json", "packages/ui/package.json"]
    );

    const result = await detectFrameworks();
    expect(new Set(result)).toEqual(new Set(["next", "react", "vitest"]));
  });

  test("handles workspaces declared as object form (yarn classic)", async () => {
    mockDetectFrameworkFs(
      {
        "apps/web/package.json": JSON.stringify({
          dependencies: { astro: "^4.0.0" },
        }),
        "package.json": JSON.stringify({
          workspaces: { packages: ["apps/*"] },
        }),
      },
      ["apps/web/package.json"]
    );

    const result = await detectFrameworks();
    expect(result).toEqual(["astro"]);
  });

  test("scans workspace package.jsons in pnpm monorepos", async () => {
    mockDetectFrameworkFs(
      {
        "apps/web/package.json": JSON.stringify({
          dependencies: { vue: "^3.0.0" },
        }),
        "package.json": JSON.stringify({ name: "root" }),
        "pnpm-workspace.yaml": "packages:\n  - apps/*\n",
      },
      ["apps/web/package.json"]
    );

    const result = await detectFrameworks();
    expect(result).toEqual(["vue"]);
  });

  test("deduplicates frameworks across workspaces", async () => {
    mockDetectFrameworkFs(
      {
        "apps/a/package.json": JSON.stringify({
          dependencies: { next: "^15.0.0" },
        }),
        "apps/b/package.json": JSON.stringify({
          dependencies: { next: "^15.0.0" },
        }),
        "package.json": JSON.stringify({ workspaces: ["apps/*"] }),
      },
      ["apps/a/package.json", "apps/b/package.json"]
    );

    const result = await detectFrameworks();
    expect(new Set(result)).toEqual(new Set(["next", "react"]));
  });
});

// Note: detectLinter tests live in detect-linter.test.ts to avoid mock leaking
// from fix.test.ts and check.test.ts which replace the ../src/utils module.
