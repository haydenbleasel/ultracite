import { afterEach, describe, expect, mock, test } from "bun:test";
import path from "node:path";

import {
  defaultTestMatch,
  findPlaywrightTestFiles,
  readPlaywrightTestFiles,
} from "../src/playwright-test-files";

const read = (source: string, configPath = "playwright.config.ts") =>
  readPlaywrightTestFiles(configPath, source);

describe("readPlaywrightTestFiles", () => {
  test("reads testDir, with Playwright's default testMatch", () => {
    expect(
      read(`import { defineConfig } from "@playwright/test";

export default defineConfig({ testDir: "./e2e", retries: 2 });
`)
    ).toEqual([`e2e/${defaultTestMatch}`]);
  });

  test("puts **/ in front of a testMatch, as Playwright does", () => {
    expect(
      read(`export default { testMatch: ["e2e/*.test.ts", "**/*.e2e.ts"] };`)
    ).toEqual(["**/e2e/*.test.ts", "**/*.e2e.ts"]);
  });

  test("writes extglob options as braces, which Oxlint matches too", () => {
    expect(
      read(`export default {
  testMatch: ["**/*.@(spec|test).?(c|m)[jt]s?(x)", "*.@(e2e).ts", "@(a|b?(c)).ts"],
};`)
    ).toEqual([
      "**/*.{spec,test}.{,c,m}[jt]s{,x}",
      "**/*.e2e.ts",
      "**/{a,b{,c}}.ts",
    ]);
  });

  test("starts from the config's folder", () => {
    expect(
      read(
        `export default { testDir: "tests/", testMatch: "*.pw.ts" };`,
        "apps/web/playwright.config.ts"
      )
    ).toEqual(["apps/web/tests/**/*.pw.ts"]);
    expect(read(`export default {};`, "apps/web/playwright.config.ts")).toEqual(
      [`apps/web/${defaultTestMatch}`]
    );
    expect(
      read(
        `export default { testDir: "../e2e" };`,
        "config/playwright.config.ts"
      )
    ).toEqual([`e2e/${defaultTestMatch}`]);
  });

  test("gives each project the top-level values it doesn't set", () => {
    expect(
      read(`export default defineConfig({
  testDir: "e2e",
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", testDir: "mobile", testMatch: ["**/*.mobile.ts"] },
    { name: "smoke", testMatch: "**/*.smoke.ts" },
  ],
});
`)
    ).toEqual([
      `e2e/${defaultTestMatch}`,
      "mobile/**/*.mobile.ts",
      "e2e/**/*.smoke.ts",
    ]);
  });

  test("puts Playwright's default pattern in a RegExp's place", () => {
    // The setup project from Playwright's authentication guide.
    expect(
      read(`export default defineConfig({
  testDir: "./tests",
  projects: [
    { name: "setup", testMatch: /.*\\.setup\\.ts/ },
    { name: "chromium", dependencies: ["setup"] },
  ],
});
`)
    ).toEqual([`tests/${defaultTestMatch}`]);
  });

  test("reads a config held in a const, a CommonJS export and a satisfies", () => {
    const sources = [
      `import type { PlaywrightTestConfig } from "@playwright/test";

const config: PlaywrightTestConfig = { testDir: "e2e" };

export default config;
`,
      `const config = defineConfig({ testDir: "e2e" });

export default config;
`,
      "module.exports = defineConfig({ testDir: `e2e` });",
      `export default { testDir: "e2e" } satisfies PlaywrightTestConfig;`,
      `import { test } from "@playwright/test";

export default test.defineConfig({ testDir: "e2e" });
`,
    ];

    for (const source of sources) {
      expect(read(source)).toEqual([`e2e/${defaultTestMatch}`]);
    }
  });

  test("gives up on a config it can't read without running it", () => {
    const sources = [
      `export default defineConfig({ testDir: path.join(__dirname, "e2e") });`,
      `export default defineConfig({
  ...nxE2EPreset(__filename, { testDir: "./src" }),
  testMatch: "**/*.test.ts",
});
`,
      `export default defineConfig(base, { testDir: "e2e" });`,
      `export default createConfig({ testDir: "e2e" });`,
      `export default { projects: [...projects] };`,
      `export default { projects: [{ ...chromium, name: "chromium" }] };`,
      `export default { projects };`,
      `export default { testMatch: patterns };`,
      `export default { ["testDir"]: "e2e" };`,
      `export default { testDir: \`\${root}/e2e\` };`,
      `export default { testDir: "/repo/e2e" };`,
      `export default { testDir: "../e2e" };`,
      `const config = config;

export default config;
`,
      `export const config = { testDir: "e2e" };`,
      "export default {",
    ];

    for (const source of sources) {
      expect(read(source)).toBeNull();
    }
  });
});

const restoreFastGlob = () => {
  // The preload's mock: no files.
  mock.module("fast-glob", () => ({
    default: Object.assign(
      mock(() => Promise.resolve([])),
      { sync: mock(() => []) }
    ),
  }));
};

// A project whose playwright.config files are given as path → contents, with
// paths relative to `dir`.
const mockConfigs = (configs: Record<string, string>, dir = ".") => {
  const glob = mock((_patterns: string[], _options: { cwd: string }) =>
    Promise.resolve(Object.keys(configs))
  );

  const sources = new Map(
    Object.entries(configs).map(([config, source]) => [
      path.join(dir, config),
      source,
    ])
  );

  mock.module("fast-glob", () => ({ default: glob }));
  mock.module("node:fs/promises", () => ({
    readFile: mock((filePath: string) => {
      const source = sources.get(String(filePath));

      return source === undefined
        ? Promise.reject(new Error("ENOENT"))
        : Promise.resolve(source);
    }),
  }));

  return glob;
};

describe("findPlaywrightTestFiles", () => {
  afterEach(restoreFastGlob);

  test("combines the test files of every config, in path order", async () => {
    mockConfigs({
      // The glob's order, which the result doesn't follow.
      "playwright.config.ts": `export default { testDir: "e2e" };`,
      "apps/web/playwright-ct.config.ts": `export default { testDir: "src", testMatch: "**/*.ct.tsx" };`,
      "apps/web/playwright.config.ts": `export default { testDir: "e2e" };`,
    });

    expect(await findPlaywrightTestFiles()).toEqual({
      files: [
        "apps/web/src/**/*.ct.tsx",
        `apps/web/e2e/${defaultTestMatch}`,
        `e2e/${defaultTestMatch}`,
      ],
      kind: "found",
    });
  });

  test("searches a workspace's folder, relative to it", async () => {
    const glob = mockConfigs(
      { "playwright.config.ts": `export default { testDir: "e2e" };` },
      "apps/web"
    );

    expect(await findPlaywrightTestFiles("apps/web")).toEqual({
      files: [`e2e/${defaultTestMatch}`],
      kind: "found",
    });
    expect(glob.mock.calls[0]?.[1].cwd).toBe("apps/web");
  });

  test("names the config it can't read", async () => {
    mockConfigs({
      "apps/web/playwright.config.ts": `export default { testDir: path.resolve("e2e") };`,
      "playwright.config.ts": `export default { testDir: "e2e" };`,
    });

    expect(await findPlaywrightTestFiles()).toEqual({
      config: "apps/web/playwright.config.ts",
      kind: "unreadable",
    });
  });

  test("reads a pattern only extglob can match for a linter that has it", async () => {
    mockConfigs({
      "playwright.config.ts": `export default { testMatch: "**/!(*.unit).spec.ts" };`,
    });

    expect(await findPlaywrightTestFiles()).toEqual({
      config: "playwright.config.ts",
      kind: "unreadable",
    });
    expect(await findPlaywrightTestFiles(".", { extglob: true })).toEqual({
      files: ["**/!(*.unit).spec.ts"],
      kind: "found",
    });
  });

  test("finds none in a project without a config", async () => {
    mockConfigs({});

    expect(await findPlaywrightTestFiles()).toEqual({ kind: "none" });
  });
});
