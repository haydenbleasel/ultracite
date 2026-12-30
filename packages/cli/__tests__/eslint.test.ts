import { afterEach, describe, expect, mock, test } from "bun:test";
import nodePath from "node:path";

import { eslint } from "../src/linters/eslint";
import { mockConfigProject } from "./mock-project";

mock.module("node:fs/promises", () => ({
  access: mock(() => Promise.reject(new Error("ENOENT"))),
  readFile: mock(() => Promise.resolve("{}")),
  writeFile: mock(() => Promise.resolve()),
}));

describe("eslint linter", () => {
  describe("exists", () => {
    test("returns true when eslint config exists", async () => {
      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./eslint.config.mjs") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mock(() => Promise.resolve()),
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./eslint.config.mjs") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const result = await eslint.exists();
      expect(result).toBe(true);
    });

    test("returns false when no eslint config exists", async () => {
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

      const result = await eslint.exists();
      expect(result).toBe(false);
    });
  });

  describe("create", () => {
    test("creates eslint config file", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      await eslint.create();

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      expect(writeCall[0]).toBe("./eslint.config.mjs");
      expect(writeCall[1]).toContain("ultracite");
    });

    test("creates eslint config with frameworks", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      await eslint.create({ frameworks: ["react", "next", "tanstack"] });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      expect(writeCall[1]).toContain(
        'import react from "ultracite/eslint/react"'
      );
      expect(writeCall[1]).toContain(
        'import next from "ultracite/eslint/next"'
      );
      expect(writeCall[1]).toContain(
        'import tanstack from "ultracite/eslint/tanstack"'
      );
      expect(writeCall[1]).toContain("...react");
      expect(writeCall[1]).toContain("...next");
      expect(writeCall[1]).toContain("...tanstack");
    });
  });

  describe("update", () => {
    test("updates eslint config file", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("{}")),
        writeFile: mockWriteFile,
      }));

      await eslint.update();

      expect(mockWriteFile).toHaveBeenCalled();
    });
  });
});

describe("eslint update keeps user content", () => {
  test("keeps existing presets, extra config objects and imports", async () => {
    const project = mockConfigProject({
      "./eslint.config.mjs": `import core from "ultracite/eslint/core";
import react from "ultracite/eslint/react";
import storybook from "eslint-plugin-storybook";

export default [
  ...core,
  ...react,
  ...storybook.configs["flat/recommended"],
  // generated code
  { ignores: ["generated/**"] },
];
`,
      "package.json": '{"type": "module"}',
    });

    await eslint.update({ frameworks: ["vitest"] });

    const [[writtenPath, content]] = project.writeFile.mock.calls;
    expect(writtenPath).toBe("./eslint.config.mjs");
    expect(content).toBe(`import core from "ultracite/eslint/core";
import react from "ultracite/eslint/react";
import vitest from "ultracite/eslint/vitest";
import storybook from "eslint-plugin-storybook";

export default [
  ...core,
  ...react,
  ...vitest,
  ...storybook.configs["flat/recommended"],
  // generated code
  { ignores: ["generated/**"] },
];
`);
    expect(project.warn).not.toHaveBeenCalled();
  });

  test("keeps a defineConfig wrapper", async () => {
    const project = mockConfigProject({
      "./eslint.config.mjs": `import { defineConfig } from "eslint/config";
import core from "ultracite/eslint/core";

export default defineConfig([...core, { rules: { eqeqeq: "off" } }]);
`,
    });

    await eslint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain('import { defineConfig } from "eslint/config";');
    expect(content).toContain(
      'export default defineConfig([\n  ...core,\n  { rules: { eqeqeq: "off" } },\n]);'
    );
  });

  test("reads presets passed to defineConfig without a spread", async () => {
    const project = mockConfigProject({
      "./eslint.config.mjs": `import { defineConfig, globalIgnores } from "eslint/config";
import core from "ultracite/eslint/core";
import react from "ultracite/eslint/react";

export default defineConfig(core, react, globalIgnores(["generated/**"]), { rules: { "no-console": "off" } });
`,
    });

    await eslint.update({ frameworks: ["vitest"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(`import core from "ultracite/eslint/core";
import react from "ultracite/eslint/react";
import vitest from "ultracite/eslint/vitest";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig(
  ...core,
  ...react,
  ...vitest,
  globalIgnores(["generated/**"]),
  { rules: { "no-console": "off" } },
);
`);
    expect(project.warn).not.toHaveBeenCalled();
  });

  test("keeps the order of the presets and leaves a scoped preset scoped", async () => {
    const source = `import core from "ultracite/eslint/core";
import next from "ultracite/eslint/next";
import react from "ultracite/eslint/react";
import vitest from "ultracite/eslint/vitest";

export default [
  ...core,
  ...react,
  ...next,
  { files: ["**/*.test.ts"], extends: [vitest] },
];
`;

    const project = mockConfigProject({ "./eslint.config.mjs": source });

    await eslint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(`import core from "ultracite/eslint/core";
import react from "ultracite/eslint/react";
import next from "ultracite/eslint/next";
import vitest from "ultracite/eslint/vitest";

export default [
  ...core,
  ...react,
  ...next,
  { files: ["**/*.test.ts"], extends: [vitest] },
];
`);
  });

  test("leaves a config that uses the presets in a form it can't regenerate", async () => {
    const sources = [
      `import core from "ultracite/eslint/core";

const config = [...core, { rules: { "no-console": "off" } }];

export default config;
`,
      `const core = require("ultracite/eslint/core");

module.exports = [...core.default];
`,
      `import { defineConfig } from "eslint/config";
import core from "ultracite/eslint/core";

export default defineConfig([{ extends: [core], rules: { eqeqeq: "off" } }]);
`,
    ];

    for (const source of sources) {
      const project = mockConfigProject({ "./eslint.config.mjs": source });

      // oxlint-disable-next-line no-await-in-loop -- each shape is checked in turn against its own mock project
      await eslint.update({ frameworks: ["react"] });

      expect(project.writeFile).not.toHaveBeenCalled();
      expect(project.warn.mock.calls[0]?.[0]).toContain("left unchanged");
    }
  });

  test("keeps a TypeScript config in its file in a CommonJS package", async () => {
    const project = mockConfigProject({
      "./eslint.config.ts": `import type { Linter } from "eslint";
import core from "ultracite/eslint/core";

const overrides: Linter.Config = { rules: { "no-console": "off" } };

export default [...core, overrides];
`,
    });

    await eslint.update();

    const [[writtenPath, content]] = project.writeFile.mock.calls;
    expect(writtenPath).toBe("./eslint.config.ts");
    expect(content).toContain("const overrides: Linter.Config");
    expect(project.rm).not.toHaveBeenCalled();
  });

  test("replaces a config that doesn't use Ultracite and says so", async () => {
    const project = mockConfigProject({
      "./eslint.config.mjs": "export default [{ rules: {} }];\n",
    });

    await eslint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(
      'import core from "ultracite/eslint/core";\n\nexport default [...core];\n'
    );
    expect(project.warn.mock.calls[0]?.[0]).toContain(
      "Replaced eslint.config.mjs"
    );
  });

  test("leaves a config it can't parse unchanged", async () => {
    const project = mockConfigProject({
      "./eslint.config.mjs": "export default [...core,",
    });

    await eslint.update();

    expect(project.writeFile).not.toHaveBeenCalled();
    expect(project.warn).toHaveBeenCalled();
  });
});

describe("eslint config precedence", () => {
  test("updates the config ESLint loads when several exist", async () => {
    const config =
      'import core from "ultracite/eslint/core";\n\nexport default [\n  ...core,\n];\n';

    const project = mockConfigProject({
      "./eslint.config.js": config,
      "./eslint.config.mjs": config,
      "package.json": '{"type": "module"}',
    });

    await eslint.update();

    expect(project.writeFile.mock.calls[0]?.[0]).toBe("./eslint.config.js");
  });
});

describe("eslint type-aware presets", () => {
  test("adds the type-aware preset after core and add-ons after their frameworks", async () => {
    const project = mockConfigProject({});

    await eslint.create({ frameworks: ["react", "jest"], typeAware: true });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(`import core from "ultracite/eslint/core";
import typeAware from "ultracite/eslint/type-aware";
import react from "ultracite/eslint/react";
import jest from "ultracite/eslint/jest";
import jestTypeAware from "ultracite/eslint/jest/type-aware";

export default [...core, ...typeAware, ...react, ...jest, ...jestTypeAware];
`);
  });

  test("adds the turborepo preset without a type-aware add-on", async () => {
    const project = mockConfigProject({});

    await eslint.create({ frameworks: ["turborepo"], typeAware: true });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(`import core from "ultracite/eslint/core";
import typeAware from "ultracite/eslint/type-aware";
import turborepo from "ultracite/eslint/turborepo";

export default [...core, ...typeAware, ...turborepo];
`);
  });

  // The preset turns off a rule the type-aware preset turns on, so it has to
  // come after it.
  test("adds the vessel preset after the type-aware preset", async () => {
    const project = mockConfigProject({});

    await eslint.create({ frameworks: ["vessel"], typeAware: true });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(`import core from "ultracite/eslint/core";
import typeAware from "ultracite/eslint/type-aware";
import vessel from "ultracite/eslint/vessel";

export default [...core, ...typeAware, ...vessel];
`);
  });

  test("leaves type-aware presets out by default", async () => {
    const project = mockConfigProject({});

    await eslint.create({ frameworks: ["vitest"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).not.toContain("type-aware");
  });

  test("keeps a type-aware config type-aware without the option", async () => {
    const project = mockConfigProject({
      "./eslint.config.mjs": `import core from "ultracite/eslint/core";
import typeAware from "ultracite/eslint/type-aware";
import vitest from "ultracite/eslint/vitest";
import vitestTypeAware from "ultracite/eslint/vitest/type-aware";

export default [
  ...core,
  ...typeAware,
  ...vitest,
  ...vitestTypeAware,
];
`,
      "package.json": '{"type": "module"}',
    });

    await eslint.update({ frameworks: ["nestjs"], typeAware: false });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(`import core from "ultracite/eslint/core";
import typeAware from "ultracite/eslint/type-aware";
import vitest from "ultracite/eslint/vitest";
import vitestTypeAware from "ultracite/eslint/vitest/type-aware";
import nestjs from "ultracite/eslint/nestjs";
import nestjsTypeAware from "ultracite/eslint/nestjs/type-aware";

export default [
  ...core,
  ...typeAware,
  ...vitest,
  ...vitestTypeAware,
  ...nestjs,
  ...nestjsTypeAware,
];
`);
  });

  test("keeps the SonarJS preset and gives it its type-aware add-on", async () => {
    const project = mockConfigProject({
      "./eslint.config.mjs": `import core from "ultracite/eslint/core";
import sonarjs from "ultracite/eslint/sonarjs";

export default [
  ...core,
  ...sonarjs,
];
`,
      "package.json": '{"type": "module"}',
    });

    await eslint.update({ typeAware: true });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(`import core from "ultracite/eslint/core";
import typeAware from "ultracite/eslint/type-aware";
import sonarjs from "ultracite/eslint/sonarjs";
import sonarjsTypeAware from "ultracite/eslint/sonarjs/type-aware";

export default [...core, ...typeAware, ...sonarjs, ...sonarjsTypeAware];
`);
  });

  test("makes an existing config type-aware when asked", async () => {
    const project = mockConfigProject({
      "./eslint.config.mjs": `import core from "ultracite/eslint/core";
import angular from "ultracite/eslint/angular";

export default [
  ...core,
  ...angular,
  { rules: { eqeqeq: "off" } },
];
`,
      "package.json": '{"type": "module"}',
    });

    await eslint.update({ typeAware: true });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(`import core from "ultracite/eslint/core";
import typeAware from "ultracite/eslint/type-aware";
import angular from "ultracite/eslint/angular";
import angularTypeAware from "ultracite/eslint/angular/type-aware";

export default [
  ...core,
  ...typeAware,
  ...angular,
  ...angularTypeAware,
  { rules: { eqeqeq: "off" } },
];
`);
  });

  test("gives a workspace config the add-ons of a type-aware root config", async () => {
    const project = mockConfigProject({
      "./eslint.config.mjs": `import core from "ultracite/eslint/core";
import typeAware from "ultracite/eslint/type-aware";

export default [
  ...core,
  ...typeAware,
];
`,
    });

    await eslint.createWorkspace({
      dir: "apps/api",
      frameworks: ["nestjs", "react"],
    });

    const [[writtenPath, content]] = project.writeFile.mock.calls;
    expect(writtenPath).toBe("./apps/api/eslint.config.mjs");
    expect(content).toContain(
      'import nestjsTypeAware from "ultracite/eslint/nestjs/type-aware";'
    );
    // On one line when it fits, under a comment that isn't wrapped, so
    // `ultracite check` passes on the file.
    expect(content).toEndWith(`
// ESLint lints each file with its nearest config alone, so this spreads the root config before the workspace's presets.
export default [...root, ...nestjs, ...nestjsTypeAware, ...react];
`);
    expect(content).not.toContain("react/type-aware");
  });

  test("recognises a type-aware root config written with single quotes", async () => {
    const project = mockConfigProject({
      "./eslint.config.mjs": `import core from 'ultracite/eslint/core';
import typeAware from 'ultracite/eslint/type-aware';

export default [...core, ...typeAware];
`,
    });

    await eslint.createWorkspace({ dir: "apps/api", frameworks: ["nestjs"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'import nestjsTypeAware from "ultracite/eslint/nestjs/type-aware";'
    );
  });
});

// Playwright configs at the given paths, relative to the project root, for
// the Playwright preset's file detection to find.
const mockPlaywrightConfigs = (configs: string[]) => {
  const glob = mock((_patterns: string[], _options: { cwd: string }) =>
    Promise.resolve(configs)
  );

  mock.module("fast-glob", () => ({ default: glob }));

  return glob;
};

const restoreFastGlob = () => {
  // The preload's mock: no files.
  mock.module("fast-glob", () => ({
    default: Object.assign(
      mock(() => Promise.resolve([])),
      { sync: mock(() => []) }
    ),
  }));
};

const PLAYWRIGHT_CONFIG = nodePath.join(".", "playwright.config.ts");

describe("eslint scopes the Playwright preset", () => {
  afterEach(restoreFastGlob);

  test("scopes it to the files playwright.config tests", async () => {
    const project = mockConfigProject({
      [PLAYWRIGHT_CONFIG]: `import { defineConfig } from "@playwright/test";

export default defineConfig({ testDir: "./e2e" });
`,
    });

    mockPlaywrightConfigs(["playwright.config.ts"]);

    await eslint.create({ frameworks: ["vitest", "playwright"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(`import core from "ultracite/eslint/core";
import vitest from "ultracite/eslint/vitest";
import { scopePlaywright } from "ultracite/eslint/playwright";

export default [
  ...core,
  ...vitest,
  ...scopePlaywright({
    basePath: import.meta.dirname,
    files: ["e2e/**/*.{test,spec}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}"],
  }),
];
`);
    expect(project.warn).not.toHaveBeenCalled();
  });

  test("puts each pattern on its own line when they don't fit on one", async () => {
    const project = mockConfigProject({
      [PLAYWRIGHT_CONFIG]: `export default {
  testDir: "e2e",
  projects: [{ name: "chromium" }, { name: "mobile", testMatch: "**/*.mobile.ts" }],
};
`,
    });

    mockPlaywrightConfigs(["playwright.config.ts"]);

    await eslint.create({ frameworks: ["playwright"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(`  ...scopePlaywright({
    basePath: import.meta.dirname,
    files: [
      "e2e/**/*.{test,spec}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}",
      "e2e/**/*.mobile.ts",
    ],
  }),
`);
  });

  test("keeps the whole preset when there's no playwright.config", async () => {
    const project = mockConfigProject({});

    mockPlaywrightConfigs([]);

    await eslint.create({ frameworks: ["playwright"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'import playwright from "ultracite/eslint/playwright";'
    );
    expect(content).toContain("export default [...core, ...playwright];");
    expect(project.warn).not.toHaveBeenCalled();
  });

  test("keeps the whole preset and says so when playwright.config can't be read", async () => {
    const project = mockConfigProject({
      [PLAYWRIGHT_CONFIG]: `export default defineConfig({ testDir: path.join(__dirname, "e2e") });`,
    });

    mockPlaywrightConfigs(["playwright.config.ts"]);

    await eslint.create({ frameworks: ["playwright"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain("export default [...core, ...playwright];");
    expect(project.warn.mock.calls[0]?.[0]).toContain(
      "Couldn't tell from playwright.config.ts which files are Playwright tests, so eslint.config.mjs runs Playwright's rules on every .test and .spec file"
    );
  });

  test("scopes the whole preset in an existing config", async () => {
    const project = mockConfigProject({
      "./eslint.config.mjs": `import core from "ultracite/eslint/core";
import playwright from "ultracite/eslint/playwright";

export default [...core, ...playwright, { rules: { "no-console": "off" } }];
`,
      [PLAYWRIGHT_CONFIG]: `export default { testDir: "tests" };`,
    });

    mockPlaywrightConfigs(["playwright.config.ts"]);

    await eslint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(`import core from "ultracite/eslint/core";
import { scopePlaywright } from "ultracite/eslint/playwright";

export default [
  ...core,
  ...scopePlaywright({
    basePath: import.meta.dirname,
    files: ["tests/**/*.{test,spec}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}"],
  }),
  { rules: { "no-console": "off" } },
];
`);
  });

  test("keeps a scoped entry as written and doesn't add the preset again", async () => {
    const source = `import core from "ultracite/eslint/core";
import { scopePlaywright } from "ultracite/eslint/playwright";

export default [
  ...core,
  ...scopePlaywright({
    basePath: import.meta.dirname,
    files: ["e2e/**/*.spec.ts", "smoke/**"],
  }),
];
`;

    const project = mockConfigProject({ "./eslint.config.mjs": source });
    const glob = mockPlaywrightConfigs(["playwright.config.ts"]);

    await eslint.update({ frameworks: ["playwright"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(source);
    expect(glob).not.toHaveBeenCalled();
  });

  test("leaves a config that imports the preset and scopePlaywright together", async () => {
    const project = mockConfigProject({
      "./eslint.config.mjs": `import core from "ultracite/eslint/core";
import playwright, { scopePlaywright } from "ultracite/eslint/playwright";

export default [...core, ...scopePlaywright({ files: ["e2e/**"] })];
`,
    });

    await eslint.update({ frameworks: ["react"] });

    expect(project.writeFile).not.toHaveBeenCalled();
    expect(project.warn.mock.calls[0]?.[0]).toContain("left unchanged");
  });

  test("scopes a workspace's preset to its own tests", async () => {
    const project = mockConfigProject({
      "./eslint.config.mjs": `import core from "ultracite/eslint/core";

export default [...core];
`,
      [nodePath.join("apps/web", "playwright.config.ts")]:
        `export default { testDir: "e2e" };`,
    });

    const glob = mockPlaywrightConfigs(["playwright.config.ts"]);

    await eslint.createWorkspace({
      dir: "apps/web",
      frameworks: ["playwright"],
    });

    const [[writtenPath, content]] = project.writeFile.mock.calls;
    expect(writtenPath).toBe("./apps/web/eslint.config.mjs");
    expect(glob.mock.calls[0]?.[1].cwd).toBe("apps/web");
    expect(content).toContain(
      'import { scopePlaywright } from "ultracite/eslint/playwright";'
    );
    expect(content).toContain(`  ...root,
  ...scopePlaywright({
    basePath: import.meta.dirname,
    files: ["e2e/**/*.{test,spec}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}"],
  }),
`);
  });
});
