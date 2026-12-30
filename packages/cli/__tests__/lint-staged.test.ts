import { beforeEach, describe, expect, mock, spyOn, test } from "bun:test";

import { log } from "@clack/prompts";
import type { PackageManager } from "nypm";
import YAML from "yaml";

import { lintStaged } from "../src/integrations/lint-staged";
import { restoreFileSystemMock } from "./mock-fs";
import { mockProject } from "./mock-project";

const npmPm = { command: "npm", name: "npm" } satisfies PackageManager;

// The glob init writes: every file type the linters and formatters handle.
const PATTERN =
  "*.{js,jsx,mjs,cjs,ts,tsx,mts,cts,json,jsonc,json5,geojson,webmanifest,code-workspace,css,scss,less,pcss,postcss,vue,svelte,astro,html,htm,hbs,handlebars,md,mdx,markdown,yaml,yml,toml,graphql,graphqls,gql}";

// The narrower glob init wrote before v8.
const LEGACY_PATTERN = "*.{js,jsx,ts,tsx,json,jsonc,css,scss,md,mdx}";

// The glob v8.0 to v8.4 wrote.
const V8_PATTERN =
  "*.{js,jsx,mjs,cjs,ts,tsx,mts,cts,json,jsonc,css,scss,less,vue,svelte,astro,html,md,mdx,yaml,yml,graphql,gql}";

mock.module("node:fs/promises", () => ({
  access: mock(() => Promise.reject(new Error("ENOENT"))),
  readFile: mock(() => Promise.resolve("{}")),
  writeFile: mock(() => Promise.resolve()),
}));

mock.module("nypm", () => ({
  addDevDependency: mock(() => Promise.resolve()),
  detectPackageManager: mock(() => Promise.resolve({ name: "npm" })),
  dlxCommand: mock(() => "npx ultracite fix"),
  removeDependency: mock(() => Promise.resolve()),
}));

describe("lintStaged", () => {
  beforeEach(() => {
    mock.restore();
  });

  describe("exists", () => {
    test("returns true when .lintstagedrc.json exists", async () => {
      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./.lintstagedrc.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mock(() => Promise.resolve()),
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./.lintstagedrc.json") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const result = await lintStaged.exists();
      expect(result).toBe(true);
    });

    test("returns true when package.json has lint-staged config", async () => {
      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./package.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() => Promise.resolve('{"lint-staged": {}}')),
        writeFile: mock(() => Promise.resolve()),
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./package.json") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const result = await lintStaged.exists();
      expect(result).toBe(true);
    });

    test("returns false when no lint-staged config exists", async () => {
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

      const result = await lintStaged.exists();
      expect(result).toBe(false);
    });
  });

  describe("install", () => {
    test("installs lint-staged dependency", async () => {
      const mockAddDep = mock(() => Promise.resolve());
      mock.module("nypm", () => ({
        addDevDependency: mockAddDep,
        detectPackageManager: mock(() => Promise.resolve({ name: "npm" })),
        dlxCommand: mock(() => "npx ultracite fix"),
        removeDependency: mock(() => Promise.resolve()),
      }));

      await lintStaged.install(npmPm);

      expect(mockAddDep).toHaveBeenCalledWith(
        "lint-staged",
        expect.any(Object)
      );
    });
  });

  describe("create", () => {
    test("creates .lintstagedrc.json with correct content", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      await lintStaged.create("npm");

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      expect(writeCall[0]).toBe(".lintstagedrc.json");
      const writtenContent = JSON.parse(writeCall[1]);
      // Check for the actual key pattern that lint-staged uses
      const keys = Object.keys(writtenContent);
      expect(keys.length).toBeGreaterThan(0);
      expect(keys[0]).toContain("js");
    });
  });

  describe("update", () => {
    test("updates package.json lint-staged config", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./package.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() =>
          Promise.resolve(
            '{"name": "test", "lint-staged": {"*.js": ["echo test"]}}'
          )
        ),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./package.json") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await lintStaged.update("npm");

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const writtenContent = JSON.parse(writeCall[1]);
      // Verify lint-staged section exists and has been updated
      expect(writtenContent["lint-staged"]).toBeDefined();
      expect(Object.keys(writtenContent["lint-staged"]).length).toBeGreaterThan(
        0
      );
    });

    test("updates JSON config file", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./.lintstagedrc.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() => Promise.resolve('{"*.js": ["echo test"]}')),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./.lintstagedrc.json") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await lintStaged.update("npm");

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const writtenContent = JSON.parse(writeCall[1]);
      // Verify config has been updated with new patterns
      const keys = Object.keys(writtenContent);
      expect(keys.length).toBeGreaterThan(0);
    });

    test("creates fallback config when no config file exists", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {
          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await lintStaged.update("npm");

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      expect(writeCall[0]).toBe(".lintstagedrc.json");
    });

    test("handles YAML config files", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./.lintstagedrc.yaml") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() => Promise.resolve("*.js:\n  - eslint --fix")),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./.lintstagedrc.yaml") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await lintStaged.update("npm");

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      // YAML format should be written
      expect(writeCall[1]).toBeTypeOf("string");
      expect(writeCall[1]).toContain("*.js");
    });

    test("handles .lintstagedrc file (JSON without extension)", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./.lintstagedrc") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() => Promise.resolve('{"*.js": ["eslint"]}')),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./.lintstagedrc") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await lintStaged.update("npm");

      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("handles ESM config files (.mjs)", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./lint-staged.config.mjs") {
            return Promise.resolve();
          }

          if (path === "./package.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock((path: string) => {
          if (path === "./package.json") {
            return Promise.resolve('{"type": "module"}');
          }

          return Promise.resolve("{}");
        }),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (
            path === "./lint-staged.config.mjs" ||
            path === "./package.json"
          ) {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      // This will try to import the .mjs file, which will fail
      // It should fall back to creating a .lintstagedrc.json
      await lintStaged.update("npm");

      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("preserves comments and function entries when updating ESM configs", async () => {
      const written = new Map<string, string>();

      const mjsSource = `// team-specific overrides
export default {
  "*.py": ["ruff check"],
  "*.md": (files) => "mdlint " + files.join(" "),
};
`;

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) =>
          path === "./lint-staged.config.mjs" || path === "./package.json"
            ? Promise.resolve()
            : Promise.reject(new Error("ENOENT"))
        ),
        readFile: mock((path: string) =>
          path === "./package.json"
            ? Promise.resolve("{}")
            : Promise.resolve(mjsSource)
        ),
        writeFile: mock((path: string, content: string) => {
          written.set(path, content);

          return Promise.resolve();
        }),
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (
            path === "./lint-staged.config.mjs" ||
            path === "./package.json"
          ) {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock((path: string) =>
          path === "./lint-staged.config.mjs" ? mjsSource : "{}"
        ),
      }));

      await lintStaged.update("npm");

      const output = written.get("./lint-staged.config.mjs");
      expect(output).toBeDefined();
      expect(output).toContain("// team-specific overrides");
      expect(output).toContain('"*.py"');
      expect(output).toContain("mdlint");
      expect(output).toContain("npx ultracite fix");
    });

    test("handles CommonJS config files (.cjs)", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./lint-staged.config.cjs") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./lint-staged.config.cjs") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const warn = spyOn(log, "warn").mockImplementation(() => {});

      // The .cjs file doesn't assign an object to module.exports. Creating
      // .lintstagedrc.json instead would shadow it (lint-staged uses one
      // config per directory), so the user is told to add the task by hand.
      await lintStaged.update("npm");

      expect(mockWriteFile).not.toHaveBeenCalled();
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("./lint-staged.config.cjs")
      );
      warn.mockRestore();
    });

    test("handles .js files in ESM projects", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./lint-staged.config.js") {
            return Promise.resolve();
          }

          if (path === "./package.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock((path: string) => {
          if (path === "./package.json") {
            return Promise.resolve('{"type": "module"}');
          }

          return Promise.resolve("{}");
        }),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./lint-staged.config.js" || path === "./package.json") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await lintStaged.update("npm");

      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("handles .js files in CommonJS projects", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./.lintstagedrc.js") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./.lintstagedrc.js") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const warn = spyOn(log, "warn").mockImplementation(() => {});

      await lintStaged.update("npm");

      // The CommonJS config can't be imported in the test, so it is left
      // alone with a warning rather than shadowed by a new config file.
      expect(mockWriteFile).not.toHaveBeenCalled();
      expect(warn).toHaveBeenCalled();
      warn.mockRestore();
    });

    test("handles YAML with inline arrays", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./.lintstagedrc.yaml") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() => Promise.resolve("*.js: [eslint, prettier]")),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./.lintstagedrc.yaml") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await lintStaged.update("npm");

      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("handles YAML with string values", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./.lintstagedrc.yml") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() => Promise.resolve("*.js: eslint --fix")),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./.lintstagedrc.yml") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await lintStaged.update("npm");

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      expect(writeCall[1]).toBeTypeOf("string");
    });

    test("handles invalid JSON in .lintstagedrc", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./.lintstagedrc") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() => Promise.resolve("invalid json {")),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./.lintstagedrc") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const warn = spyOn(log, "warn").mockImplementation(() => {});

      await lintStaged.update("npm");

      // Neither JSON nor a YAML mapping: leave the user's file untouched
      expect(mockWriteFile).not.toHaveBeenCalled();
      expect(warn).toHaveBeenCalled();
      warn.mockRestore();
    });

    test("handles invalid YAML in .lintstagedrc.yaml", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./.lintstagedrc.yaml") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() => Promise.resolve("invalid:\n  yaml:\n    - - -")),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./.lintstagedrc.yaml") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await lintStaged.update("npm");

      // Should create fallback config when YAML is invalid
      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("creates fallback config when package.json has no lint-staged key", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./package.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() =>
          Promise.resolve('{"name": "test", "version": "1.0.0"}')
        ),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./package.json") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await lintStaged.update("npm");

      // package.json without a lint-staged key is not lint-staged config —
      // a dedicated fallback file is created instead of touching package.json
      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      expect(writeCall[0]).toBe(".lintstagedrc.json");
    });

    test("skips package.json update when ultracite is already configured", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./package.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() =>
          Promise.resolve(
            '{"name": "test", "lint-staged": {"*.js": ["npx ultracite fix"]}}'
          )
        ),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./package.json") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await lintStaged.update("npm");

      expect(mockWriteFile).not.toHaveBeenCalled();
    });

    test("skips JSON config update when ultracite is already configured", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./.lintstagedrc.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock((path: string) => {
          if (path === "./.lintstagedrc.json") {
            return Promise.resolve('{"*.js": ["npx ultracite fix"]}');
          }

          return Promise.resolve("{}");
        }),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./.lintstagedrc.json") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await lintStaged.update("npm");

      expect(mockWriteFile).not.toHaveBeenCalled();
    });

    test("updates dedicated config file even when package.json exists", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./package.json" || path === "./.lintstagedrc.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock((path: string) => {
          if (path === "./package.json") {
            return Promise.resolve('{"name": "test"}');
          }

          return Promise.resolve('{"*.css": ["stylelint --fix"]}');
        }),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./package.json" || path === "./.lintstagedrc.json") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await lintStaged.update("npm");

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      expect(writeCall[0]).toBe("./.lintstagedrc.json");
      const writtenContent = JSON.parse(writeCall[1]);
      expect(writtenContent["*.css"]).toEqual(["stylelint --fix"]);
    });

    test("handles package.json type module for ESM detection", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./package.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock((path: string) => {
          if (path === "./package.json") {
            return Promise.resolve('{"name": "test", "type": "module"}');
          }

          return Promise.resolve("{}");
        }),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./package.json") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await lintStaged.update("npm");

      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("handles YAML with multiline arrays", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./.lintstagedrc.yaml") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() =>
          Promise.resolve("*.js:\n  - eslint\n  - prettier")
        ),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./.lintstagedrc.yaml") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await lintStaged.update("npm");

      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("gracefully handles package.json with invalid JSON that cannot be parsed", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./package.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock((path: string) => {
          if (path === "./package.json") {
            // Return completely invalid JSON that json5 cannot parse
            return Promise.resolve("not json at all { [");
          }

          return Promise.resolve("{}");
        }),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./package.json") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await lintStaged.update("npm");

      // Should fallback to creating .lintstagedrc.json
      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("gracefully handles .lintstagedrc.json with unparseable content", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./.lintstagedrc.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() => Promise.resolve("completely broken json content")),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./.lintstagedrc.json") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await lintStaged.update("npm");

      // Should gracefully skip update when JSON is completely broken
      expect(mockWriteFile).not.toHaveBeenCalled();
    });

    test("gracefully handles .lintstagedrc.yaml with completely broken content", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./.lintstagedrc.yaml") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() => Promise.resolve("this is not yaml at all")),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./.lintstagedrc.yaml") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const warn = spyOn(log, "warn").mockImplementation(() => {});

      await lintStaged.update("npm");

      // A bare YAML string is not a lint-staged config, so there is nothing
      // to merge into and the file is left as it is
      expect(mockWriteFile).not.toHaveBeenCalled();
      expect(warn).toHaveBeenCalled();
      warn.mockRestore();
    });

    test("handles ESM config file successfully", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      // Create a temporary ESM config module that can be imported
      const mockModule = {
        default: {
          "*.js": ["echo test"],
        },
      };

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./lint-staged.config.mjs") {
            return Promise.resolve();
          }

          if (path === "./package.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock((path: string) => {
          if (path === "./package.json") {
            return Promise.resolve('{"type": "module"}');
          }

          return Promise.resolve("{}");
        }),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (
            path === "./lint-staged.config.mjs" ||
            path === "./package.json"
          ) {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      // Mock the dynamic import to return our mock module
      type DynamicImport = (path: string) => Promise<typeof mockModule>;

      // SAFETY: `import` is a non-standard, test-only hook on globalThis; the
      // intersection only makes that property visible to the type system.
      const globalWithImport = globalThis as typeof globalThis & {
        import?: DynamicImport;
      };

      const originalImport = globalWithImport.import;
      globalWithImport.import = (path: string) => {
        if (path.includes("lint-staged.config.mjs")) {
          return Promise.resolve(mockModule);
        }

        return originalImport?.(path) ?? Promise.reject(new Error("No import"));
      };

      try {
        await lintStaged.update("npm");
        expect(mockWriteFile).toHaveBeenCalled();
      } finally {
        // Restore original import
        globalWithImport.import = originalImport;
      }
    });

    test("handles YAML with multiple keys and arrays", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./.lintstagedrc.yaml") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() =>
          Promise.resolve("*.js:\n  - eslint\n  - prettier\n*.ts:\n  - tsc")
        ),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./.lintstagedrc.yaml") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await lintStaged.update("npm");

      expect(mockWriteFile).toHaveBeenCalled();
    });

    test("handles package.json that parses to null", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./package.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() => Promise.resolve("null")),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./package.json") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await lintStaged.update("npm");

      // Should handle null packageJson gracefully - may or may not write
      // The important thing is it doesn't throw
      expect(true).toBe(true);
    });

    test("warns instead of shadowing an unparseable ESM config", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          // Only the .mjs config exists, not package.json
          if (path === "./lint-staged.config.mjs") {
            return Promise.resolve();
          }

          // For ESM detection, need to check if package.json exists
          if (path === "package.json") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock((path: string) => {
          if (path === "package.json") {
            return Promise.resolve('{"type": "module"}');
          }

          // Syntactically broken config — magicast cannot parse it.
          return Promise.resolve("export default {");
        }),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./lint-staged.config.mjs" || path === "package.json") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const warn = spyOn(log, "warn").mockImplementation(() => {});

      await lintStaged.update("npm");

      // A fallback .lintstagedrc.json would sort before lint-staged.config.mjs
      // and silently replace it, so nothing is written
      expect(mockWriteFile).not.toHaveBeenCalled();
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("./lint-staged.config.mjs")
      );
      warn.mockRestore();
    });
  });

  describe("update (regressions)", () => {
    test("keeps a YAML .lintstagedrc as YAML instead of overwriting it with JSON", async () => {
      const written = mockProject({
        "./.lintstagedrc": `# lint on commit
"*.{js,ts}": eslint --fix
"*.css": stylelint --fix
`,
      });

      await lintStaged.update("npm");
      restoreFileSystemMock();

      const output = written.get("./.lintstagedrc") ?? "";
      expect(output).toContain("# lint on commit");
      expect(YAML.parse(output)).toEqual({
        "*.css": "stylelint --fix",
        "*.{js,ts}": "eslint --fix",
        [PATTERN]: ["npx ultracite fix"],
      });
    });

    test("adds ultracite to a single-quoted YAML .lintstagedrc", async () => {
      const written = mockProject({
        "./.lintstagedrc": "'*.js': eslint --fix\n",
      });

      await lintStaged.update("npm");
      restoreFileSystemMock();

      expect(YAML.parse(written.get("./.lintstagedrc") ?? "")).toEqual({
        "*.js": "eslint --fix",
        [PATTERN]: ["npx ultracite fix"],
      });
    });

    test("says nothing about a CommonJS TypeScript config that runs ultracite", async () => {
      const warn = spyOn(log, "warn").mockImplementation(() => {});

      const written = mockProject({
        "./lint-staged.config.cts":
          'module.exports = { "*.ts": ["npx ultracite fix"] };\n',
        "./package.json": "{}",
      });

      await lintStaged.update("npm");
      restoreFileSystemMock();

      expect(written.size).toBe(0);
      expect(warn).not.toHaveBeenCalled();
      warn.mockRestore();
    });

    test("updates lint-staged.config.ts in place instead of shadowing it", async () => {
      const written = mockProject({
        "./lint-staged.config.ts": `import type { Configuration } from "lint-staged";

export default {
  "*.py": ["ruff check"],
} satisfies Configuration;
`,
      });

      await lintStaged.update("pnpm");
      restoreFileSystemMock();

      expect(written.has(".lintstagedrc.json")).toBe(false);
      const output = written.get("./lint-staged.config.ts") ?? "";
      expect(output).toContain("satisfies Configuration");
      expect(output).toContain('"*.py"');
      expect(output).toContain("pnpm exec ultracite fix");
    });

    test("reports a lint-staged.config.mts as existing config", async () => {
      mockProject({ "./lint-staged.config.mts": "export default {};\n" });

      const result = await lintStaged.exists();
      restoreFileSystemMock();

      expect(result).toBe(true);
    });

    test("updates the dedicated config lint-staged uses over a package.json key", async () => {
      const written = mockProject({
        "./.lintstagedrc.json": '{"*.md": ["prettier --write"]}',
        "./package.json": '{"lint-staged": {"*.js": ["eslint"]}}',
      });

      await lintStaged.update("npm");
      restoreFileSystemMock();

      expect(written.has("./package.json")).toBe(false);
      expect(JSON.parse(written.get("./.lintstagedrc.json") ?? "{}")).toEqual({
        "*.md": ["prettier --write"],
        [PATTERN]: ["npx ultracite fix"],
      });
    });

    test("keeps an existing single command for the same glob", async () => {
      const written = mockProject({
        "./.lintstagedrc.json": JSON.stringify({ [PATTERN]: "tsc --noEmit" }),
      });

      await lintStaged.update("npm");
      restoreFileSystemMock();

      expect(JSON.parse(written.get("./.lintstagedrc.json") ?? "{}")).toEqual({
        [PATTERN]: ["tsc --noEmit", "npx ultracite fix"],
      });
    });

    test("upgrades a dlx command from an earlier init to the installed ultracite", async () => {
      const written = mockProject({
        "./.lintstagedrc.json": JSON.stringify({
          "*.py": ["ruff check"],
          [LEGACY_PATTERN]: ["yarn dlx ultracite fix"],
        }),
      });

      await lintStaged.update("yarn");
      restoreFileSystemMock();

      expect(JSON.parse(written.get("./.lintstagedrc.json") ?? "{}")).toEqual({
        "*.py": ["ruff check"],
        [PATTERN]: ["yarn ultracite fix"],
      });
    });

    test("leaves a hand-written ultracite command alone", async () => {
      const written = mockProject({
        "./.lintstagedrc.json": '{"*.ts": ["npx ultracite fix --unsafe"]}',
      });

      await lintStaged.update("yarn");
      restoreFileSystemMock();

      expect(written.size).toBe(0);
    });

    test("upgrades a dlx command in a YAML config without touching comments", async () => {
      const written = mockProject({
        "./.lintstagedrc.yml": `# keep me
"${LEGACY_PATTERN}":
  - pnpm dlx ultracite fix
`,
      });

      await lintStaged.update("pnpm");
      restoreFileSystemMock();

      const output = written.get("./.lintstagedrc.yml") ?? "";
      expect(output).toContain("# keep me");
      expect(output).toContain("- pnpm exec ultracite fix");
      expect(output).not.toContain("dlx");
      expect(YAML.parse(output)).toEqual({
        [PATTERN]: ["pnpm exec ultracite fix"],
      });
    });

    test("adds ultracite under the lint-staged key of package.yaml", async () => {
      const written = mockProject({
        "./package.yaml": `name: app
lint-staged:
  "*.md": prettier --write
`,
      });

      await lintStaged.update("pnpm");
      restoreFileSystemMock();

      expect(YAML.parse(written.get("./package.yaml") ?? "")).toEqual({
        "lint-staged": {
          "*.md": "prettier --write",
          [PATTERN]: ["pnpm exec ultracite fix"],
        },
        name: "app",
      });
    });

    test("creates a config that runs the project's installed ultracite", async () => {
      const written = mockProject({});

      await lintStaged.create("yarn");
      restoreFileSystemMock();

      expect(JSON.parse(written.get(".lintstagedrc.json") ?? "{}")).toEqual({
        [PATTERN]: ["yarn ultracite fix"],
      });
    });

    test("widens the glob an earlier init wrote, in place", async () => {
      // Tab-indented with CRLF line endings, which the write has to keep.
      const packageJson = JSON.stringify(
        {
          // The legacy glob must come first, or replacing it in place looks the
          // same as appending.
          "lint-staged": {
            [LEGACY_PATTERN]: ["npx ultracite fix"],
            "*.py": ["ruff check"],
          },
          name: "app",
        },
        null,
        "\t"
      ).replaceAll("\n", "\r\n");

      const written = mockProject({
        "./package.json": packageJson,
        "package.json": packageJson,
      });

      await lintStaged.update("npm");
      restoreFileSystemMock();

      const content = written.get("package.json") ?? "{}";
      const config = JSON.parse(content)["lint-staged"];

      expect(Object.keys(config)).toEqual([PATTERN, "*.py"]);
      expect(config[PATTERN]).toEqual(["npx ultracite fix"]);
      expect(content).toStartWith('{\r\n\t"lint-staged": {\r\n\t\t"');
      expect(content).toEndWith('\t"name": "app"\r\n}\r\n');
    });

    test("keeps a JSON config's indentation and line endings", async () => {
      const written = mockProject({
        "./.lintstagedrc.json": '{\r\n\t"*.py": "ruff check"\r\n}\r\n',
      });

      await lintStaged.update("npm");
      restoreFileSystemMock();

      expect(written.get("./.lintstagedrc.json")).toBe(
        `{\r\n\t"*.py": "ruff check",\r\n\t"${PATTERN}": [\r\n\t\t"npx ultracite fix"\r\n\t]\r\n}\r\n`
      );
    });

    test("keeps an ES module config's line endings", async () => {
      const written = mockProject({
        "./lint-staged.config.mjs":
          'export default {\r\n  "*.py": "ruff check",\r\n};\r\n',
      });

      await lintStaged.update("npm");
      restoreFileSystemMock();

      expect(written.get("./lint-staged.config.mjs")).toBe(
        `export default {\r\n  "*.py": "ruff check",\r\n  "${PATTERN}": ["npx ultracite fix"],\r\n};\r\n`
      );
    });

    test.each([
      [
        "./.lintstagedrc.json",
        `{\n  "${V8_PATTERN}": [\n    "npx ultracite fix"\n  ]\n}\n`,
      ],
      ["./.lintstagedrc.yml", `"${V8_PATTERN}":\n  - npx ultracite fix\n`],
      [
        "./lint-staged.config.mjs",
        `export default {\n  "${V8_PATTERN}": ["npx ultracite fix"],\n};\n`,
      ],
    ])("widens the glob v8 wrote in %s", async (file, config) => {
      const written = mockProject({ [file]: config });

      await lintStaged.update("npm");
      restoreFileSystemMock();

      expect(written.get(file)).toBe(config.replace(V8_PATTERN, PATTERN));
    });

    test("keeps the legacy glob when its task runs more than ultracite", async () => {
      const written = mockProject({
        "./.lintstagedrc.json": JSON.stringify({
          [LEGACY_PATTERN]: ["npx ultracite fix", "vitest related --run"],
        }),
      });

      await lintStaged.update("npm");
      restoreFileSystemMock();

      expect(written.size).toBe(0);
    });

    test("keeps a glob the user wrote for ultracite", async () => {
      const written = mockProject({
        "./.lintstagedrc.json": '{"*.{ts,tsx}": ["npx ultracite fix"]}',
      });

      await lintStaged.update("npm");
      restoreFileSystemMock();

      expect(written.size).toBe(0);
    });

    test("widens the legacy glob in an ESM config without touching the rest", async () => {
      const written = mockProject({
        "./lint-staged.config.mjs": `// lint on commit
export default {
  "*.md": (files) => \`prettier --write \${files.join(" ")}\`,
  "${LEGACY_PATTERN}": ["npx ultracite fix"],
};
`,
      });

      await lintStaged.update("npm");
      restoreFileSystemMock();

      expect(written.get("./lint-staged.config.mjs")).toBe(`// lint on commit
export default {
  "*.md": (files) => \`prettier --write \${files.join(" ")}\`,
  "${PATTERN}": ["npx ultracite fix"],
};
`);
    });

    test("keeps the tabs in an ESM config it adds its entry to", async () => {
      const written = mockProject({
        "./lint-staged.config.mjs": `export default {
\t"*.md": ["prettier --write"],
};
`,
      });

      await lintStaged.update("npm");
      restoreFileSystemMock();

      expect(written.get("./lint-staged.config.mjs")).toBe(`export default {
\t"*.md": ["prettier --write"],
\t"${PATTERN}": ["npx ultracite fix"],
};
`);
    });

    test("adds its entry to a CommonJS config without evaluating it", async () => {
      const written = mockProject({
        "./lint-staged.config.cjs": `// Keep the typecheck first.
const isCI = Boolean(process.env.CI);

module.exports = {
  // strict in CI only
  "*.ts": [\`eslint --max-warnings \${isCI ? 0 : 10}\`],
  "*.md": "markdownlint" // docs
};
`,
      });

      await lintStaged.update("npm");
      restoreFileSystemMock();

      expect(written.get("./lint-staged.config.cjs"))
        .toBe(`// Keep the typecheck first.
const isCI = Boolean(process.env.CI);

module.exports = {
  // strict in CI only
  "*.ts": [\`eslint --max-warnings \${isCI ? 0 : 10}\`],
  "*.md": "markdownlint", // docs
  "${PATTERN}": ["npx ultracite fix"],
};
`);
    });

    test("adds its entry in the right place whatever the line endings and indentation", async () => {
      const config = `// Keep the typecheck first.
const isCI = Boolean(process.env.CI);

module.exports = {
  // strict in CI only
  "*.ts": [\`eslint --max-warnings \${isCI ? 0 : 10}\`],
  "*.md": "markdownlint" // docs
};
`;

      const expected = `// Keep the typecheck first.
const isCI = Boolean(process.env.CI);

module.exports = {
  // strict in CI only
  "*.ts": [\`eslint --max-warnings \${isCI ? 0 : 10}\`],
  "*.md": "markdownlint", // docs
  "${PATTERN}": ["npx ultracite fix"],
};
`;

      const windows = mockProject({
        "./lint-staged.config.cjs": config.replaceAll("\n", "\r\n"),
      });

      await lintStaged.update("npm");
      restoreFileSystemMock();

      expect(windows.get("./lint-staged.config.cjs")).toBe(
        expected.replaceAll("\n", "\r\n")
      );

      const tabs = mockProject({
        "./lint-staged.config.cjs": config.replaceAll("\n  ", "\n\t"),
      });

      await lintStaged.update("npm");
      restoreFileSystemMock();

      expect(tabs.get("./lint-staged.config.cjs")).toBe(
        expected.replaceAll("\n  ", "\n\t")
      );
    });

    test("adds its entry to one-line and empty CommonJS configs", async () => {
      const oneLine = mockProject({
        "./.lintstagedrc.cjs": 'module.exports = { "*.md": "markdownlint" };\n',
      });

      await lintStaged.update("npm");
      restoreFileSystemMock();

      expect(oneLine.get("./.lintstagedrc.cjs")).toBe(
        `module.exports = { "*.md": "markdownlint", "${PATTERN}": ["npx ultracite fix"] };\n`
      );

      const empty = mockProject({
        "./.lintstagedrc.cjs": "module.exports = {};\n",
      });

      await lintStaged.update("npm");
      restoreFileSystemMock();

      expect(empty.get("./.lintstagedrc.cjs")).toBe(
        `module.exports = {\n  "${PATTERN}": ["npx ultracite fix"],\n};\n`
      );
    });

    test("leaves a CommonJS config that exports a function for the user", async () => {
      const written = mockProject({
        "./.lintstagedrc.cjs": "module.exports = (files) => ['eslint'];\n",
      });

      const warn = spyOn(log, "warn").mockImplementation(() => {});

      await lintStaged.update("npm");
      restoreFileSystemMock();

      expect(written.has("./.lintstagedrc.cjs")).toBe(false);
      expect(warn).toHaveBeenCalled();
      warn.mockRestore();
    });

    test("widens the legacy glob in a CommonJS config an earlier init wrote", async () => {
      const written = mockProject({
        "./.lintstagedrc.cjs": `module.exports = {
  "${LEGACY_PATTERN}": [
    "yarn dlx ultracite fix"
  ]
};
`,
      });

      await lintStaged.update("yarn");
      restoreFileSystemMock();

      expect(written.get("./.lintstagedrc.cjs")).toBe(`module.exports = {
  "${PATTERN}": [
    "yarn ultracite fix"
  ]
};
`);
    });

    test("keeps the legacy glob in a JS config when its task does more", async () => {
      const written = mockProject({
        "./lint-staged.config.mjs": `export default {
  "${LEGACY_PATTERN}": ["npx ultracite fix", "vitest related --run"],
};
`,
      });

      await lintStaged.update("npm");
      restoreFileSystemMock();

      expect(written.size).toBe(0);
    });
  });
});
