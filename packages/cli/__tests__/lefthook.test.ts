import { beforeEach, describe, expect, mock, spyOn, test } from "bun:test";

import { log } from "@clack/prompts";
import type { PackageManager } from "nypm";
import YAML from "yaml";

import { lefthook } from "../src/integrations/lefthook";
import { stagedFileExtensions } from "../src/integrations/staged-files";
import { mockFileSystem, restoreFileSystemMock } from "./mock-fs";

const stagedGlob =
  "*.{js,jsx,mjs,cjs,ts,tsx,mts,cts,json,jsonc,css,scss,less,vue,svelte,astro,html,md,mdx,yaml,yml,graphql,gql}";

// The file types init has written globs for since v8, as it wrote them.
// Configs with these must still be upgraded after a type is added.
const v8Extensions =
  "js,jsx,mjs,cjs,ts,tsx,mts,cts,json,jsonc,css,scss,less,vue,svelte,astro,html,md,mdx,yaml,yml,graphql,gql".split(
    ","
  );

// Every list of file types a release has written a brace glob for, oldest
// first and ending with the current one. Never edit an entry: when
// stagedFileExtensions changes, append the new list. The list it replaces
// then needs a snapshot in lefthook.ts (earlierBraceGlobExtensions), or the
// test that widens each of these fails.
const releasedExtensions = [v8Extensions];

const npmPm: PackageManager = { command: "npm", name: "npm" };

mock.module("../src/spawn-sync", () => ({
  spawnSync: mock(() => ({ status: 0 })),
}));

mock.module("node:fs/promises", () => ({
  access: mock(() => Promise.reject(new Error("ENOENT"))),
  readFile: mock(() => Promise.resolve("")),
  writeFile: mock(() => Promise.resolve()),
}));

mock.module("nypm", () => ({
  addDevDependency: mock(() => Promise.resolve()),
  detectPackageManager: mock(() => Promise.resolve({ name: "npm" })),
  dlxCommand: mock((_pm: string, name: string) => {
    if (name === "ultracite") {
      return "npx ultracite fix";
    }

    return `npx ${name} install`;
  }),
  removeDependency: mock(() => Promise.resolve()),
}));

// A project whose files are exactly `files`; returns what gets written.
const mockProject = (files: Record<string, string>) => {
  const written = new Map<string, string>();

  mock.module("node:fs/promises", () => ({
    access: mock((path: string) =>
      path in files ? Promise.resolve() : Promise.reject(new Error("ENOENT"))
    ),
    readFile: mock((path: string) =>
      path in files
        ? Promise.resolve(files[path])
        : Promise.reject(new Error("ENOENT"))
    ),
    writeFile: mock((path: string, content: string) => {
      written.set(path, content);

      return Promise.resolve();
    }),
  }));
  mockFileSystem(files);

  return written;
};

// The pre-commit jobs of a written lefthook config.
const preCommitJobs = (config: string | undefined) =>
  YAML.parse(config ?? "")["pre-commit"].jobs;

describe("lefthook", () => {
  beforeEach(() => {
    mock.restore();
  });

  describe("exists", () => {
    test("returns true when lefthook.yml exists", async () => {
      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mock(() => Promise.resolve()),
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {}),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const result = await lefthook.exists();
      expect(result).toBe(true);
    });

    test("returns false when lefthook.yml does not exist", async () => {
      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mock(() => Promise.resolve()),
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {
          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const result = await lefthook.exists();
      expect(result).toBe(false);
    });
  });

  describe("install", () => {
    test("installs lefthook dependency", async () => {
      const mockAddDep = mock(() => Promise.resolve());

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve('{"name": "test"}')),
        writeFile: mock(() => Promise.resolve()),
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {}),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      mock.module("nypm", () => ({
        addDevDependency: mockAddDep,
        detectPackageManager: mock(() => Promise.resolve({ name: "npm" })),
        dlxCommand: mock((_pm: string, name: string) => {
          if (name === "lefthook") {
            return "npx lefthook install";
          }

          return "npx ultracite fix";
        }),
        removeDependency: mock(() => Promise.resolve()),
      }));

      await lefthook.install(npmPm);

      expect(mockAddDep).toHaveBeenCalledWith("lefthook", expect.any(Object));
    });

    test("runs lefthook install command", async () => {
      const mockSpawnSync = mock(() => ({ status: 0 }));
      mock.module("../src/spawn-sync", () => ({
        spawnSync: mockSpawnSync,
      }));

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve('{"name": "test"}')),
        writeFile: mock(() => Promise.resolve()),
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {}),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      mock.module("nypm", () => ({
        addDevDependency: mock(() => Promise.resolve()),
        detectPackageManager: mock(() => Promise.resolve({ name: "npm" })),
        dlxCommand: mock((_pm: string, name: string) => {
          if (name === "lefthook") {
            return "npx lefthook install";
          }

          return "npx ultracite fix";
        }),
        removeDependency: mock(() => Promise.resolve()),
      }));

      await lefthook.install(npmPm);

      expect(mockSpawnSync).toHaveBeenCalledWith(
        "npx",
        ["lefthook", "install"],
        {
          stdio: "pipe",
        }
      );
    });

    test("adds prepare script to package.json", async () => {
      const mockReadFile = mock((_path: string) =>
        Promise.resolve('{"name": "test"}')
      );

      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mockReadFile,
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {}),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      mock.module("nypm", () => ({
        addDevDependency: mock(() => Promise.resolve()),
        detectPackageManager: mock(() => Promise.resolve({ name: "npm" })),
        dlxCommand: mock((_pm: string, name: string) => {
          if (name === "lefthook") {
            return "npx lefthook install";
          }

          return "npx ultracite fix";
        }),
        removeDependency: mock(() => Promise.resolve()),
      }));

      await lefthook.install(npmPm);

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const writtenContent = JSON.parse(writeCall[1]);
      expect(writtenContent.scripts?.prepare).toBe("lefthook install");
    });
  });

  describe("create", () => {
    test("creates lefthook.yml with correct content", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      mock.module("nypm", () => ({
        addDevDependency: mock(() => Promise.resolve()),
        detectPackageManager: mock(() => Promise.resolve({ name: "npm" })),
        dlxCommand: mock((_pm: string, name: string) => {
          if (name === "ultracite") {
            return "npx ultracite fix";
          }

          return `npx ${name} install`;
        }),
        removeDependency: mock(() => Promise.resolve()),
      }));

      await lefthook.create("npm");

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      expect(writeCall[0]).toBe("./lefthook.yml");
      expect(writeCall[1]).toContain("pre-commit:");
      expect(writeCall[1]).toContain("jobs:");
      // Only the staged files, which stage_fixed then re-stages
      expect(writeCall[1]).toContain(
        "    - run: npx ultracite fix {staged_files}\n"
      );
      expect(writeCall[1]).toContain("stage_fixed: true");
    });
  });

  describe("update", () => {
    test("skips update if ultracite command already present", async () => {
      const existingContent =
        "pre-commit:\n  jobs:\n    - run: npx ultracite fix {staged_files}";

      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingContent)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {}),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      mock.module("nypm", () => ({
        addDevDependency: mock(() => Promise.resolve()),
        detectPackageManager: mock(() => Promise.resolve({ name: "npm" })),
        dlxCommand: mock((_pm: string, name: string) => {
          if (name === "ultracite") {
            return "npx ultracite fix";
          }

          return `npx ${name} install`;
        }),
        removeDependency: mock(() => Promise.resolve()),
      }));

      await lefthook.update("npm");

      expect(mockWriteFile).not.toHaveBeenCalled();
    });

    test("replaces default template with ultracite config", async () => {
      const existingContent = "# EXAMPLE USAGE:\n# pre-commit:\n#   commands:";

      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingContent)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {}),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      mock.module("nypm", () => ({
        addDevDependency: mock(() => Promise.resolve()),
        detectPackageManager: mock(() => Promise.resolve({ name: "npm" })),
        dlxCommand: mock((_pm: string, name: string) => {
          if (name === "ultracite") {
            return "npx ultracite fix";
          }

          return `npx ${name} install`;
        }),
        removeDependency: mock(() => Promise.resolve()),
      }));

      await lefthook.update("npm");

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      expect(writeCall[1]).toContain("pre-commit:");
      expect(writeCall[1]).not.toContain("# EXAMPLE USAGE:");
    });

    test("adds ultracite job to existing jobs section", async () => {
      const existingContent = 'pre-commit:\n  jobs:\n    - run: echo "test"';

      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingContent)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {}),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      mock.module("nypm", () => ({
        addDevDependency: mock(() => Promise.resolve()),
        detectPackageManager: mock(() => Promise.resolve({ name: "npm" })),
        dlxCommand: mock((_pm: string, name: string) => {
          if (name === "ultracite") {
            return "npx ultracite fix";
          }

          return `npx ${name} install`;
        }),
        removeDependency: mock(() => Promise.resolve()),
      }));

      await lefthook.update("npm");

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      expect(writeCall[1]).toContain("npx ultracite fix");
      expect(writeCall[1]).toContain('echo "test"');
    });

    test("adds jobs section to pre-commit without jobs", async () => {
      const existingContent = "pre-commit:\n  parallel: true";

      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingContent)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(() => {}),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      mock.module("nypm", () => ({
        addDevDependency: mock(() => Promise.resolve()),
        detectPackageManager: mock(() => Promise.resolve({ name: "npm" })),
        dlxCommand: mock((_pm: string, name: string) => {
          if (name === "ultracite") {
            return "npx ultracite fix";
          }

          return `npx ${name} install`;
        }),
        removeDependency: mock(() => Promise.resolve()),
      }));

      await lefthook.update("npm");

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      expect(writeCall[1]).toContain("jobs:");
      expect(writeCall[1]).toContain("npx ultracite fix");
    });
  });

  describe("update (regressions)", () => {
    test("updates an existing .lefthook.yml instead of shadowing it", async () => {
      const written = mockProject({
        "./.lefthook.yml": "pre-push:\n  jobs:\n    - run: npm test\n",
      });

      expect(lefthook.exists()).toBe(true);
      await lefthook.update("npm");
      restoreFileSystemMock();

      expect(written.has("./lefthook.yml")).toBe(false);
      expect(preCommitJobs(written.get("./.lefthook.yml"))[0].run).toBe(
        "npx ultracite fix {staged_files}"
      );
    });

    test("leaves a TOML config alone with instructions", async () => {
      const written = mockProject({
        "./lefthook.toml": "[pre-commit]\n",
      });

      const warn = spyOn(log, "warn").mockImplementation(() => {});

      await lefthook.update("npm");
      restoreFileSystemMock();

      expect(written.size).toBe(0);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("./lefthook.toml")
      );
      // The job as init writes it, not just its command.
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          `  - run: npx ultracite fix {staged_files}\n    glob: "${stagedGlob}"\n    stage_fixed: true`
        )
      );
      warn.mockRestore();
    });

    test.each([
      [
        "TOML",
        "./lefthook.toml",
        'glob_matcher = "doublestar"\n[pre-commit]\n',
      ],
      ["JSON", "./lefthook.json", '{\n  "glob_matcher": "doublestar"\n}\n'],
      [
        "YAML that doesn't parse",
        "./lefthook.yml",
        "glob_matcher: doublestar\npre-commit: [\n",
      ],
    ])(
      "prints the job with a doublestar glob for a %s config that sets the matcher",
      async (_format, file, config) => {
        const written = mockProject({ [file]: config });
        const warn = spyOn(log, "warn").mockImplementation(() => {});

        const updated = await lefthook.update("npm");
        restoreFileSystemMock();

        expect(updated).toBe(false);
        expect(written.size).toBe(0);
        expect(warn).toHaveBeenCalledWith(
          expect.stringContaining(`    glob: "**/${stagedGlob}"\n`)
        );
        warn.mockRestore();
      }
    );

    test("prints the default matcher's glob when the doublestar matcher is commented out", async () => {
      mockProject({
        "./lefthook.toml": '# glob_matcher = "doublestar"\n[pre-commit]\n',
      });

      const warn = spyOn(log, "warn").mockImplementation(() => {});

      await lefthook.update("npm");
      restoreFileSystemMock();

      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(`    glob: "${stagedGlob}"\n`)
      );
      warn.mockRestore();
    });

    test("keeps a four-space indented pre-commit block valid", async () => {
      const written = mockProject({
        "./lefthook.yml": "pre-commit:\n    parallel: true\n",
      });

      await lefthook.update("npm");
      restoreFileSystemMock();

      const config = YAML.parse(written.get("./lefthook.yml") ?? "");
      expect(config["pre-commit"].parallel).toBe(true);
      expect(config["pre-commit"].jobs).toHaveLength(1);
    });

    test("keeps a compact jobs list valid", async () => {
      const written = mockProject({
        "./lefthook.yml": "pre-commit:\n  jobs:\n  - run: npm test\n",
      });

      await lefthook.update("npm");
      restoreFileSystemMock();

      const jobs = preCommitJobs(written.get("./lefthook.yml"));
      expect(jobs.map((job: { run: string }) => job.run)).toEqual([
        "npx ultracite fix {staged_files}",
        "npm test",
      ]);
    });

    test("finds the jobs list past a column-0 comment", async () => {
      const written = mockProject({
        "./lefthook.yml":
          "pre-commit:\n  parallel: true\n# lint things\n  jobs:\n    - run: npm test\n",
      });

      await lefthook.update("npm");
      restoreFileSystemMock();

      const output = written.get("./lefthook.yml") ?? "";
      expect(output).toContain("# lint things");
      expect(preCommitJobs(output)).toHaveLength(2);
    });

    test("adds jobs next to a commands-style hook", async () => {
      const written = mockProject({
        "./lefthook.yml":
          "pre-commit:\n  commands:\n    lint:\n      run: npm run lint\n",
      });

      await lefthook.update("npm");
      restoreFileSystemMock();

      const config = YAML.parse(written.get("./lefthook.yml") ?? "");
      expect(config["pre-commit"].commands.lint.run).toBe("npm run lint");
      expect(config["pre-commit"].jobs[0].run).toBe(
        "npx ultracite fix {staged_files}"
      );
    });

    test("uses one compact glob for all supported file types", async () => {
      const written = mockProject({});

      await lefthook.create("npm");
      restoreFileSystemMock();

      const [job] = preCommitJobs(written.get("./lefthook.yml"));
      expect(job.glob).toBe(stagedGlob);
    });

    test.each(["gobwas", "doublestar"])(
      "compacts the generated v8 glob list under the %s matcher",
      async (matcher) => {
        const prefix = matcher === "doublestar" ? "**/" : "";

        const list = v8Extensions
          .map(
            (extension) =>
              `        - "${prefix}*.${extension}" # ${extension} file`
          )
          .join("\n");

        const written = mockProject({
          "./lefthook.yml": `glob_matcher: ${matcher}
pre-commit:
  jobs:
    - run: bunx ultracite fix {staged_files}
      glob: # Staged file types
${list}
      stage_fixed: true
    # Check the result
    - run: bun test
`,
        });

        await lefthook.update("bun");
        restoreFileSystemMock();

        const config = written.get("./lefthook.yml");
        expect(config).toContain(`glob_matcher: ${matcher}`);
        expect(config).toContain("# Staged file types");
        expect(config).toContain("# ts file");
        expect(config).toContain("    # Check the result\n    - run: bun test");
        expect(preCommitJobs(config)).toEqual([
          {
            glob: `${prefix}${stagedGlob}`,
            run: "bunx ultracite fix {staged_files}",
            stage_fixed: true,
          },
          { run: "bun test" },
        ]);

        const rerun = mockProject({ "./lefthook.yml": config ?? "" });
        await lefthook.update("bun");
        restoreFileSystemMock();

        expect(rerun.size).toBe(0);
      }
    );

    test("widens the glob list a pre-v8 init wrote", async () => {
      const written = mockProject({
        "./lefthook.yml": `pre-commit:
  jobs:
    - run: npx ultracite fix
      glob:
        - "*.js"
        - "*.jsx"
        - "*.ts"
        - "*.tsx"
        - "*.json"
        - "*.jsonc"
        - "*.css"
      stage_fixed: true
`,
      });

      await lefthook.update("npm");
      restoreFileSystemMock();

      const [job] = preCommitJobs(written.get("./lefthook.yml"));
      expect(job.glob).toBe(stagedGlob);
    });

    test.each([
      ["set directly", "glob_matcher: doublestar"],
      [
        "set through an alias",
        "matcher: &matcher doublestar\nglob_matcher: *matcher",
      ],
    ])(
      "widens a pre-v8 glob list under a doublestar matcher %s",
      async (_set, matcher) => {
        const written = mockProject({
          "./lefthook.yml": `${matcher}
pre-commit:
  jobs:
    - run: npx ultracite fix {staged_files}
      glob:
        - "**/*.js"
        - "**/*.jsx"
        - "**/*.ts"
        - "**/*.tsx"
        - "**/*.json"
        - "**/*.jsonc"
        - "**/*.css"
      stage_fixed: true
`,
        });

        await lefthook.update("npm");
        restoreFileSystemMock();

        const [job] = preCommitJobs(written.get("./lefthook.yml"));
        expect(job.glob).toBe(`**/${stagedGlob}`);
      }
    );

    test("leaves a glob list a user edited alone", async () => {
      const written = mockProject({
        "./lefthook.yml": `pre-commit:
  jobs:
    - run: npx ultracite fix {staged_files}
      glob:
        - "*.ts"
        - "*.tsx"
      stage_fixed: true
`,
      });

      await lefthook.update("npm");
      restoreFileSystemMock();

      expect(written.size).toBe(0);
    });

    test("fixes only the matcher of a generated glob list on a job whose command was edited", async () => {
      const written = mockProject({
        "./lefthook.yml": `pre-commit:
  jobs:
    - run: npx ultracite fix --unsafe {staged_files}
      glob:
        - "**/*.js" # js file
        - "**/*.jsx"
        - "**/*.ts"
        - "**/*.tsx"
        - "**/*.json"
        - "**/*.jsonc"
        - "**/*.css"
      stage_fixed: true
`,
      });

      await lefthook.update("npm");
      restoreFileSystemMock();

      const config = written.get("./lefthook.yml");
      const [job] = preCommitJobs(config);
      expect(job.run).toBe("npx ultracite fix --unsafe {staged_files}");
      expect(job.glob).toEqual([
        "*.js",
        "*.jsx",
        "*.ts",
        "*.tsx",
        "*.json",
        "*.jsonc",
        "*.css",
      ]);
      expect(config).toContain("# js file");
    });

    test("keeps the file types of a generated glob list on a job whose command was edited", async () => {
      const written = mockProject({
        "./lefthook.yml": `pre-commit:
  jobs:
    - run: npx ultracite fix --unsafe {staged_files}
      glob:
        - "*.js"
        - "*.jsx"
        - "*.ts"
        - "*.tsx"
        - "*.json"
        - "*.jsonc"
        - "*.css"
      stage_fixed: true
`,
      });

      await lefthook.update("npm");
      restoreFileSystemMock();

      expect(written.size).toBe(0);
    });

    test("leaves a brace glob a user wrote alone", async () => {
      const written = mockProject({
        "./lefthook.yml": `pre-commit:
  jobs:
    - run: npx ultracite fix {staged_files}
      glob: "*.{js,jsx,ts,tsx,json,jsonc,css}"
      stage_fixed: true
`,
      });

      await lefthook.update("npm");
      restoreFileSystemMock();

      expect(written.size).toBe(0);
    });

    test("uses ** globs when the config opts into the doublestar matcher", async () => {
      const written = mockProject({
        "./lefthook.yml": "glob_matcher: doublestar\n",
      });

      await lefthook.update("npm");
      restoreFileSystemMock();

      const [job] = preCommitJobs(written.get("./lefthook.yml"));
      expect(job.glob).toBe(`**/${stagedGlob}`);
    });

    test("updates a generated compact glob when the matcher changes", async () => {
      const written = mockProject({
        "./lefthook.yml": `glob_matcher: doublestar
pre-commit:
  jobs:
    - run: bunx ultracite fix {staged_files}
      glob: "*.{${v8Extensions.join(",")}}" # Managed file types
      stage_fixed: true
`,
      });

      await lefthook.update("bun");
      restoreFileSystemMock();

      const config = written.get("./lefthook.yml");
      const [job] = preCommitJobs(config);
      expect(job.glob).toBe(`**/${stagedGlob}`);
      expect(config).toContain("# Managed file types");
    });

    test.each([
      [
        "list item",
        `[&shared "*.js", "*.jsx", "*.ts", "*.tsx", "*.json", "*.jsonc", "*.css"]`,
      ],
      ["brace glob", `&shared "${stagedGlob}"`],
    ])(
      "leaves an anchored %s another job aliases alone",
      async (_anchored, glob) => {
        const written = mockProject({
          "./lefthook.yml": `glob_matcher: doublestar
pre-commit:
  jobs:
    - run: bunx ultracite fix {staged_files}
      glob: ${glob}
      stage_fixed: true
    - run: bun test {staged_files}
      glob: *shared
`,
        });

        const warn = spyOn(log, "warn").mockImplementation(() => {});

        await lefthook.update("bun");
        restoreFileSystemMock();

        expect(written.size).toBe(0);
        expect(warn).toHaveBeenCalledWith(
          expect.stringContaining(`glob: "**/${stagedGlob}"`)
        );
        warn.mockRestore();
      }
    );

    test("upgrades a job from an earlier init instead of adding a second one", async () => {
      const written = mockProject({
        "./lefthook.yml": `pre-commit:
  jobs:
    - run: yarn dlx ultracite fix
      glob:
        - "**/*.js"
        - "**/*.jsx"
        - "**/*.ts"
        - "**/*.tsx"
        - "**/*.json"
        - "**/*.jsonc"
        - "**/*.css"
      stage_fixed: true
`,
      });

      await lefthook.update("yarn");
      restoreFileSystemMock();

      const jobs = preCommitJobs(written.get("./lefthook.yml"));
      expect(jobs).toHaveLength(1);
      expect(jobs[0].run).toBe("yarn ultracite fix {staged_files}");
      expect(jobs[0].glob).toBe(stagedGlob);
    });

    test("does not add a second job when the package manager changes", async () => {
      const written = mockProject({
        "./lefthook.yml":
          'pre-commit:\n  jobs:\n    - run: npx ultracite fix\n      glob: ["*.js"]\n',
      });

      await lefthook.update("bun");
      restoreFileSystemMock();

      const jobs = preCommitJobs(written.get("./lefthook.yml"));
      expect(jobs).toHaveLength(1);
      expect(jobs[0].run).toBe("bunx ultracite fix {staged_files}");
    });

    test("passes the staged files to a job from before v8", async () => {
      const written = mockProject({
        "./lefthook.yml": `pre-commit:
  jobs:
    - run: pnpm exec ultracite fix
      glob:
        - "*.js"
        - "*.ts"
      stage_fixed: true
`,
      });

      await lefthook.update("pnpm");
      restoreFileSystemMock();

      const jobs = preCommitJobs(written.get("./lefthook.yml"));
      expect(jobs).toHaveLength(1);
      expect(jobs[0]).toEqual({
        glob: ["*.js", "*.ts"],
        run: "pnpm exec ultracite fix {staged_files}",
        stage_fixed: true,
      });
    });

    test("moves a staged-files job onto a new package manager", async () => {
      const written = mockProject({
        "./lefthook.yml":
          "pre-commit:\n  jobs:\n    - run: npx ultracite fix {staged_files}\n",
      });

      await lefthook.update("pnpm");
      restoreFileSystemMock();

      const jobs = preCommitJobs(written.get("./lefthook.yml"));
      expect(jobs).toHaveLength(1);
      expect(jobs[0].run).toBe("pnpm exec ultracite fix {staged_files}");
    });

    test("changes only the job's command, not other fields that repeat it", async () => {
      const written = mockProject({
        "./lefthook.yml": `pre-commit:
  jobs:
    - env:
        CMD: npx ultracite fix {staged_files}
      run: npx ultracite fix {staged_files}
`,
      });

      await lefthook.update("pnpm");
      restoreFileSystemMock();

      const [job] = preCommitJobs(written.get("./lefthook.yml"));
      expect(job.run).toBe("pnpm exec ultracite fix {staged_files}");
      expect(job.env.CMD).toBe("npx ultracite fix {staged_files}");
    });

    const legacyGlobs = `["**/*.js", "**/*.jsx", "**/*.ts", "**/*.tsx", "**/*.json", "**/*.jsonc", "**/*.css"]`;

    test("fixes only the matcher of a job whose outdated command another hook aliases, and gives both values to set", async () => {
      const written = mockProject({
        "./lefthook.yml": `pre-commit:
  jobs:
    - run: &fix yarn dlx ultracite fix
      glob: ${legacyGlobs}
pre-push:
  jobs:
    - run: *fix
`,
      });

      const warn = spyOn(log, "warn").mockImplementation(() => {});

      await lefthook.update("pnpm");
      restoreFileSystemMock();

      // The old command fixes the whole project, so it keeps running for the
      // file types it ran for: only root-level files are added.
      const config = YAML.parse(written.get("./lefthook.yml") ?? "");
      expect(config["pre-commit"].jobs).toEqual([
        {
          glob: [
            "*.js",
            "*.jsx",
            "*.ts",
            "*.tsx",
            "*.json",
            "*.jsonc",
            "*.css",
          ],
          run: "yarn dlx ultracite fix",
        },
      ]);
      expect(config["pre-push"].jobs).toEqual([
        { run: "yarn dlx ultracite fix" },
      ]);
      expect(warn).toHaveBeenCalledTimes(1);

      const [[message]] = warn.mock.calls;
      expect(message).toContain("shares its run with other jobs");
      expect(message).toContain("run: pnpm exec ultracite fix {staged_files}");
      expect(message).toContain(`glob: "${stagedGlob}"`);
      warn.mockRestore();
    });

    test("widens the glob once the aliased command was replaced by hand", async () => {
      const written = mockProject({
        "./lefthook.yml": `pre-commit:
  jobs:
    - run: pnpm exec ultracite fix {staged_files}
      glob: ["*.js", "*.jsx", "*.ts", "*.tsx", "*.json", "*.jsonc", "*.css"]
pre-push:
  jobs:
    - run: &fix yarn dlx ultracite fix
    - run: *fix
`,
      });

      const warn = spyOn(log, "warn").mockImplementation(() => {});

      await lefthook.update("pnpm");
      restoreFileSystemMock();

      const [job] = preCommitJobs(written.get("./lefthook.yml"));
      expect(job.glob).toBe(stagedGlob);
      expect(warn).not.toHaveBeenCalled();
      warn.mockRestore();
    });

    test("gives the glob for a job whose glob is aliased from another job", async () => {
      const written = mockProject({
        "./lefthook.yml": `pre-commit:
  jobs:
    - run: bun test {staged_files}
      glob: &shared ${legacyGlobs}
    - run: bunx ultracite fix {staged_files}
      glob: *shared
`,
      });

      const warn = spyOn(log, "warn").mockImplementation(() => {});

      await lefthook.update("bun");
      restoreFileSystemMock();

      expect(written.size).toBe(0);
      expect(warn).toHaveBeenCalledTimes(1);

      const [[message]] = warn.mock.calls;
      expect(message).toContain("shares its glob with other jobs");
      expect(message).toContain(`glob: "${stagedGlob}"`);
      expect(message).not.toContain("run:");
      warn.mockRestore();
    });

    test.each([
      [
        "job",
        `pre-commit:
  jobs:
    - &fix
      run: npx ultracite fix --unsafe {staged_files}
      glob: ${legacyGlobs}
pre-push:
  jobs:
    - *fix
`,
        // An edited command keeps its file types, so only the matcher changes.
        'glob: ["*.js", "*.jsx", "*.ts", "*.tsx", "*.json", "*.jsonc", "*.css"]',
        "shares the job through a YAML anchor",
        "its own copy of the job,",
      ],
      [
        "jobs list",
        `pre-commit:
  jobs: &jobs
    - run: npx ultracite fix {staged_files}
      glob: ${legacyGlobs}
pre-push:
  jobs: *jobs
`,
        `glob: "${stagedGlob}"`,
        "shares its jobs list through a YAML anchor",
        "its own copy of the jobs list,",
      ],
      [
        "commands map",
        `pre-commit:
  commands: &commands
    fix:
      run: npx ultracite fix {staged_files}
      glob: ${legacyGlobs}
pre-push:
  commands: *commands
`,
        `glob: "${stagedGlob}"`,
        "shares its commands through a YAML anchor",
        "its own copy of the commands,",
      ],
      [
        "hook",
        `pre-commit: &hook
  commands:
    fix:
      run: npx ultracite fix {staged_files}
      glob: ${legacyGlobs}
pre-push: *hook
`,
        `glob: "${stagedGlob}"`,
        "shares the whole hook through a YAML anchor",
        "its own copy of the hook,",
      ],
    ])(
      "leaves a job other hooks share through an anchored %s alone, and says what to copy and change",
      async (_anchored, config, glob, shares, copy) => {
        const written = mockProject({ "./lefthook.yml": config });
        const warn = spyOn(log, "warn").mockImplementation(() => {});

        await lefthook.update("npm");
        restoreFileSystemMock();

        expect(written.size).toBe(0);
        expect(warn).toHaveBeenCalledTimes(1);

        const [[message]] = warn.mock.calls;
        expect(message).toContain(shares);
        expect(message).toContain(`Give pre-commit ${copy}`);
        expect(message).toContain(glob);
        expect(message).not.toContain("run:");
        warn.mockRestore();
      }
    );

    test("gives the command and the anchored glob for a job other hooks share", async () => {
      const written = mockProject({
        "./lefthook.yml": `pre-commit: &hook
  jobs:
    - run: npx ultracite fix
      glob: &globs ${legacyGlobs}
pre-push: *hook
`,
      });

      const warn = spyOn(log, "warn").mockImplementation(() => {});

      await lefthook.update("npm");
      restoreFileSystemMock();

      expect(written.size).toBe(0);
      expect(warn).toHaveBeenCalledTimes(1);

      const [[message]] = warn.mock.calls;
      expect(message).toContain("Give pre-commit its own copy of the hook,");
      expect(message).toContain("run: npx ultracite fix {staged_files}");
      expect(message).toContain(`glob: "${stagedGlob}"`);
      warn.mockRestore();
    });

    test("still asks for the glob after a shared job's command was updated by hand", async () => {
      const config = `pre-commit:
  jobs:
    - &fix
      run: yarn dlx ultracite fix
      glob: ["*.js", "*.jsx", "*.ts", "*.tsx", "*.json", "*.jsonc", "*.css"]
pre-push:
  jobs:
    - *fix
`;

      const warn = spyOn(log, "warn").mockImplementation(() => {});
      const written = mockProject({ "./lefthook.yml": config });
      await lefthook.update("yarn");
      restoreFileSystemMock();

      // Only the command the first warning asked for is changed.
      const edited = config.replace(
        "yarn dlx ultracite fix",
        "yarn ultracite fix {staged_files}"
      );

      const rerun = mockProject({ "./lefthook.yml": edited });
      await lefthook.update("yarn");
      restoreFileSystemMock();

      expect(written.size + rerun.size).toBe(0);
      expect(warn).toHaveBeenCalledTimes(2);

      const [[first], [second]] = warn.mock.calls;
      expect(first).toContain("run: yarn ultracite fix {staged_files}");
      expect(first).toContain(`glob: "${stagedGlob}"`);
      expect(second).toContain(`glob: "${stagedGlob}"`);
      expect(second).not.toContain("run:");
      warn.mockRestore();
    });

    test("says nothing about a shared job that's up to date", async () => {
      const written = mockProject({
        "./lefthook.yml": `pre-commit: &hook
  jobs:
    - run: npx ultracite fix {staged_files}
      glob: "${stagedGlob}"
pre-push: *hook
`,
      });

      const warn = spyOn(log, "warn").mockImplementation(() => {});

      await lefthook.update("npm");
      restoreFileSystemMock();

      expect(written.size).toBe(0);
      expect(warn).not.toHaveBeenCalled();
      warn.mockRestore();
    });

    test("has the current file types as the last released list", () => {
      // When this fails, stagedFileExtensions changed: follow the comment on
      // releasedExtensions.
      expect(releasedExtensions.at(-1)).toEqual(stagedFileExtensions);
    });

    test.each(
      releasedExtensions.map(
        (extensions, index) => [index + 1, extensions] as const
      )
    )(
      "brings the brace glob of released file type list %d up to date",
      async (_release, extensions) => {
        const config = `pre-commit:
  jobs:
    - run: npx ultracite fix {staged_files}
      glob: "*.{${extensions.join(",")}}"
      stage_fixed: true
`;

        const written = mockProject({ "./lefthook.yml": config });

        await lefthook.update("npm");
        restoreFileSystemMock();

        // Nothing is written for the current list.
        const [job] = preCommitJobs(written.get("./lefthook.yml") ?? config);
        expect(job.glob).toBe(`*.{${stagedFileExtensions.join(",")}}`);
      }
    );

    test("reports whether it wrote the config", async () => {
      mockProject({
        "./lefthook.yml":
          "pre-commit:\n  jobs:\n    - run: npx ultracite fix\n",
      });

      const first = await lefthook.update("npm");
      restoreFileSystemMock();

      mockProject({
        "./lefthook.yml":
          "pre-commit:\n  jobs:\n    - run: npx ultracite fix {staged_files}\n",
      });

      const second = await lefthook.update("npm");
      restoreFileSystemMock();

      expect([first, second]).toEqual([true, false]);
    });

    test("upgrades a job whose anchors nothing aliases", async () => {
      const written = mockProject({
        "./lefthook.yml": `pre-commit: &hook
  jobs: &jobs
    - &fix
      run: &command yarn dlx ultracite fix
      glob: &globs
        - "**/*.js"
        - "**/*.jsx"
        - "**/*.ts"
        - "**/*.tsx"
        - "**/*.json"
        - "**/*.jsonc"
        - "**/*.css"
      stage_fixed: true
`,
      });

      const warn = spyOn(log, "warn").mockImplementation(() => {});

      await lefthook.update("yarn");
      restoreFileSystemMock();

      const config = written.get("./lefthook.yml");
      expect(preCommitJobs(config)).toEqual([
        {
          glob: stagedGlob,
          run: "yarn ultracite fix {staged_files}",
          stage_fixed: true,
        },
      ]);
      // The anchors stay, on the values that replace the old ones.
      expect(config).toContain(
        "run: &command yarn ultracite fix {staged_files}\n"
      );
      expect(config).toContain(`glob: &globs "${stagedGlob}"\n`);
      expect(warn).not.toHaveBeenCalled();
      warn.mockRestore();
    });

    test.each([
      [
        "a comment after the list",
        `[${v8Extensions.map((extension) => `"*.${extension}"`).join(", ")}] # all types`,
        `      glob: "${stagedGlob}" # all types\n`,
      ],
      [
        "a blank line above the list",
        `\n\n${v8Extensions.map((extension) => `        - "*.${extension}"`).join("\n")}`,
        `      glob: "${stagedGlob}"\n`,
      ],
    ])(
      "keeps a compacted glob on the glob line with %s",
      async (_layout, glob, line) => {
        const written = mockProject({
          "./lefthook.yml": `pre-commit:
  jobs:
    - run: npx ultracite fix {staged_files}
      glob: ${glob}
      stage_fixed: true
`,
        });

        await lefthook.update("npm");
        restoreFileSystemMock();

        expect(written.get("./lefthook.yml")).toContain(line);
      }
    );

    test.each([
      [
        "its command is an alias",
        `.fix: &fix npx ultracite fix {staged_files}
pre-commit:
  jobs:
    - run: *fix
      glob: "${stagedGlob}"
`,
      ],
      [
        "the job is an alias",
        `pre-push:
  jobs:
    - &fix
      run: npx ultracite fix {staged_files}
      glob: "${stagedGlob}"
pre-commit:
  jobs:
    - *fix
`,
      ],
      [
        "the job merges an anchor",
        `.fix: &fix
  run: npx ultracite fix {staged_files}
  glob: "${stagedGlob}"
pre-commit:
  jobs:
    - <<: *fix
      stage_fixed: true
`,
      ],
      [
        "the jobs list is an alias",
        `pre-push:
  jobs: &jobs
    - run: npx ultracite fix {staged_files}
      glob: "${stagedGlob}"
pre-commit:
  jobs: *jobs
`,
      ],
      [
        "the commands map merges an anchor",
        `.commands: &commands
  fix:
    run: npx ultracite fix {staged_files}
    glob: "${stagedGlob}"
pre-commit:
  commands:
    <<: *commands
    test:
      run: bun test
`,
      ],
      [
        "the hook is an alias",
        `pre-push: &hook
  jobs:
    - run: npx ultracite fix {staged_files}
      glob: "${stagedGlob}"
pre-commit: *hook
`,
      ],
      [
        "a job in a group has an alias for its command",
        `.fix: &fix npx ultracite fix --unsafe {staged_files}
pre-commit:
  jobs:
    - group:
        jobs:
          - run: *fix
`,
      ],
    ])(
      "finds the job when %s, and doesn't add a second one",
      async (_how, config) => {
        const written = mockProject({ "./lefthook.yml": config });
        const warn = spyOn(log, "warn").mockImplementation(() => {});

        const updated = await lefthook.update("npm");
        restoreFileSystemMock();

        expect(updated).toBe(false);
        expect(written.size).toBe(0);
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
      }
    );

    test("upgrades the glob of a job whose current command is an alias", async () => {
      const written = mockProject({
        "./lefthook.yml": `.fix: &fix npx ultracite fix {staged_files}
pre-commit:
  jobs:
    - run: *fix
      glob: ${legacyGlobs}
      stage_fixed: true
`,
      });

      await lefthook.update("npm");
      restoreFileSystemMock();

      const config = written.get("./lefthook.yml");
      expect(config).toContain("    - run: *fix\n");
      expect(preCommitJobs(config)).toEqual([
        {
          glob: stagedGlob,
          run: "npx ultracite fix {staged_files}",
          stage_fixed: true,
        },
      ]);
    });

    test("gives the values for an outdated job the hook gets through an alias", async () => {
      const written = mockProject({
        "./lefthook.yml": `pre-push: &hook
  jobs:
    - run: npx ultracite fix
      glob: ${legacyGlobs}
pre-commit: *hook
`,
      });

      const warn = spyOn(log, "warn").mockImplementation(() => {});

      await lefthook.update("npm");
      restoreFileSystemMock();

      expect(written.size).toBe(0);
      expect(warn).toHaveBeenCalledTimes(1);

      const [[message]] = warn.mock.calls;
      expect(message).toContain("Could not update the Ultracite job");
      expect(message).toContain("shares the whole hook through a YAML anchor");
      expect(message).toContain("run: npx ultracite fix {staged_files}");
      expect(message).toContain(`glob: "${stagedGlob}"`);
      warn.mockRestore();
    });

    test("updates the command of a job that gets its glob from a merge key, and gives the glob", async () => {
      const written = mockProject({
        "./lefthook.yml": `.defaults: &defaults
  glob: ${legacyGlobs}
  stage_fixed: true
pre-commit:
  jobs:
    - <<: *defaults
      run: npx ultracite fix
pre-push:
  jobs:
    - <<: *defaults
      run: bun test
`,
      });

      const warn = spyOn(log, "warn").mockImplementation(() => {});

      await lefthook.update("npm");
      restoreFileSystemMock();

      const config = YAML.parse(written.get("./lefthook.yml") ?? "");
      expect(config["pre-commit"].jobs[0].run).toBe(
        "npx ultracite fix {staged_files}"
      );
      expect(config[".defaults"].glob).toHaveLength(7);
      expect(config[".defaults"].glob[0]).toBe("**/*.js");
      expect(warn).toHaveBeenCalledTimes(1);

      const [[message]] = warn.mock.calls;
      expect(message).toContain("shares its glob with other jobs");
      expect(message).toContain(`glob: "${stagedGlob}"`);
      expect(message).not.toContain("run:");
      warn.mockRestore();
    });

    test("gives the glob for a job whose glob list holds an alias", async () => {
      const written = mockProject({
        "./lefthook.yml": `pre-commit:
  jobs:
    - run: bun test
      glob: [&js "**/*.js"]
    - run: npx ultracite fix {staged_files}
      glob: [*js, "**/*.jsx", "**/*.ts", "**/*.tsx", "**/*.json", "**/*.jsonc", "**/*.css"]
`,
      });

      const warn = spyOn(log, "warn").mockImplementation(() => {});

      await lefthook.update("npm");
      restoreFileSystemMock();

      expect(written.size).toBe(0);
      expect(warn).toHaveBeenCalledTimes(1);

      const [[message]] = warn.mock.calls;
      expect(message).toContain("shares its glob with other jobs");
      expect(message).toContain(`glob: "${stagedGlob}"`);
      warn.mockRestore();
    });

    test.each([
      [
        "hook another hook aliases",
        `pre-commit: &hook
  jobs:
    - run: bun test
pre-push: *hook
`,
        "shares the whole hook through a YAML anchor",
        "its own copy of the hook,",
      ],
      [
        "hook that is an alias",
        `pre-push: &hook
  jobs:
    - run: bun test
pre-commit: *hook
`,
        "shares the whole hook through a YAML anchor",
        "its own copy of the hook,",
      ],
      [
        "jobs list another hook aliases",
        `pre-commit:
  jobs: &jobs
    - run: bun test
pre-push:
  jobs: *jobs
`,
        "shares its jobs list through a YAML anchor",
        "its own copy of the jobs list,",
      ],
      [
        "jobs list from a merge key",
        `.base: &base
  jobs:
    - run: bun test
pre-commit:
  <<: *base
  parallel: true
`,
        "shares its jobs list through a YAML anchor",
        "its own copy of the jobs list,",
      ],
    ])(
      "doesn't add the job to a %s, and says what to copy",
      async (_shared, config, shares, copy) => {
        const written = mockProject({ "./lefthook.yml": config });
        const warn = spyOn(log, "warn").mockImplementation(() => {});

        const updated = await lefthook.update("npm");
        restoreFileSystemMock();

        expect(updated).toBe(false);
        expect(written.size).toBe(0);
        expect(warn).toHaveBeenCalledTimes(1);

        const [[message]] = warn.mock.calls;
        expect(message).toContain("Could not add the Ultracite job");
        expect(message).toContain(shares);
        expect(message).toContain(`Give pre-commit ${copy}`);
        expect(message).toContain(
          `  - run: npx ultracite fix {staged_files}\n    glob: "${stagedGlob}"\n    stage_fixed: true`
        );
        warn.mockRestore();
      }
    );

    test("adds the job to a hook and jobs list whose anchors nothing aliases", async () => {
      const written = mockProject({
        "./lefthook.yml": `pre-commit: &hook
  jobs: &jobs
    - run: bun test
`,
      });

      await lefthook.update("npm");
      restoreFileSystemMock();

      const jobs = preCommitJobs(written.get("./lefthook.yml"));
      expect(jobs.map((job: { run: string }) => job.run)).toEqual([
        "npx ultracite fix {staged_files}",
        "bun test",
      ]);
    });

    test("leaves a hand-written ultracite job alone", async () => {
      const written = mockProject({
        "./lefthook.yml":
          "pre-commit:\n  jobs:\n    - run: npx ultracite fix --unsafe {staged_files}\n",
      });

      await lefthook.update("npm");
      restoreFileSystemMock();

      expect(written.size).toBe(0);
    });
  });

  describe("install (regressions)", () => {
    test("chains onto an existing prepare script", async () => {
      const written = mockProject({
        "package.json": JSON.stringify({ scripts: { prepare: "husky" } }),
      });

      await lefthook.install(npmPm);
      restoreFileSystemMock();

      expect(
        JSON.parse(written.get("package.json") ?? "{}").scripts.prepare
      ).toBe("husky && lefthook install");
    });

    test("runs the installed lefthook with Yarn", async () => {
      const mockSpawn = mock(() => ({ status: 0 }));
      mock.module("../src/spawn-sync", () => ({ spawnSync: mockSpawn }));
      mockProject({ "package.json": "{}" });

      await lefthook.install({ command: "yarn", name: "yarn" });
      restoreFileSystemMock();

      expect(mockSpawn).toHaveBeenCalledWith("yarn", ["lefthook", "install"], {
        stdio: "pipe",
      });
    });
  });
});
