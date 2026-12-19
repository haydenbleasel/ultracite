import { describe, expect, mock, test } from "bun:test";
import path from "node:path";

import type * as utilsModule from "../src/utils";
import { mockFileSystem, restoreFileSystemMock } from "./mock-fs";

// We must re-register ../src/utils with real implementations because
// fix.test.ts and check.test.ts mock the entire module and bun shares
// module state across test files in the same process.

let mockAccess: ReturnType<typeof mock>;

mockAccess = mock(() => Promise.reject(new Error("ENOENT")));

const realExists = async (filePath: string) => {
  try {
    await mockAccess(filePath);

    return true;
  } catch {
    return false;
  }
};

const biomeConfigNames = [
  "biome.json",
  "biome.jsonc",
  ".biome.json",
  ".biome.jsonc",
];

const eslintConfigNames = [
  "eslint.config.mjs",
  "eslint.config.js",
  "eslint.config.cjs",
  "eslint.config.ts",
  "eslint.config.mts",
  "eslint.config.cts",
];

const oxlintConfigNames = [
  ".oxlintrc.json",
  "oxlint.config.ts",
  "oxlint.config.mts",
];

type Linter = "biome" | "eslint" | "oxlint";

const realDetectLinter = async (): Promise<Linter | null> => {
  // Collect ancestor directories from cwd up to the filesystem root.
  const dirs: string[] = [];
  let dir = process.cwd();

  while (true) {
    dirs.push(dir);
    const parent = path.dirname(dir);

    if (parent === dir) {
      break;
    }

    dir = parent;
  }

  // Linters in precedence order; the nearest directory's first match wins.
  const linterConfigs = [
    { linter: "biome" as const, names: biomeConfigNames },
    { linter: "eslint" as const, names: eslintConfigNames },
    { linter: "oxlint" as const, names: oxlintConfigNames },
  ];

  // Probe every directory/config-name combination concurrently. The flat order
  // (dir-by-dir, then biome → eslint → oxlint, then by name) matches the
  // original sequential walk, so the first existing config still wins.
  const checks = dirs.flatMap((currentDir) =>
    linterConfigs.flatMap(({ linter, names }) =>
      names.map(async (name) => ({
        found: await realExists(path.join(currentDir, name)),
        linter,
      }))
    )
  );

  const results = await Promise.all(checks);

  for (const { linter, found } of results) {
    if (found) {
      return linter;
    }
  }

  return null;
};

const cwd = process.cwd();

describe("detectLinter", () => {
  test("returns biome when biome.json exists in cwd", async () => {
    const targetPath = path.join(cwd, "biome.json");
    mockAccess = mock((filePath: string) => {
      if (filePath === targetPath) {
        return Promise.resolve();
      }

      return Promise.reject(new Error("ENOENT"));
    });

    const result = await realDetectLinter();
    expect(result).toBe("biome");
  });

  test("returns biome when .biome.json exists in cwd", async () => {
    const targetPath = path.join(cwd, ".biome.json");
    mockAccess = mock((filePath: string) => {
      if (filePath === targetPath) {
        return Promise.resolve();
      }

      return Promise.reject(new Error("ENOENT"));
    });

    const result = await realDetectLinter();
    expect(result).toBe("biome");
  });

  test("returns biome when .biome.jsonc exists in cwd", async () => {
    const targetPath = path.join(cwd, ".biome.jsonc");
    mockAccess = mock((filePath: string) => {
      if (filePath === targetPath) {
        return Promise.resolve();
      }

      return Promise.reject(new Error("ENOENT"));
    });

    const result = await realDetectLinter();
    expect(result).toBe("biome");
  });

  test("returns eslint when eslint config exists in cwd", async () => {
    const targetPath = path.join(cwd, "eslint.config.js");
    mockAccess = mock((filePath: string) => {
      if (filePath === targetPath) {
        return Promise.resolve();
      }

      return Promise.reject(new Error("ENOENT"));
    });

    const result = await realDetectLinter();
    expect(result).toBe("eslint");
  });

  test("returns oxlint when oxlint config exists in cwd", async () => {
    const targetPath = path.join(cwd, "oxlint.config.ts");
    mockAccess = mock((filePath: string) => {
      if (filePath === targetPath) {
        return Promise.resolve();
      }

      return Promise.reject(new Error("ENOENT"));
    });

    const result = await realDetectLinter();
    expect(result).toBe("oxlint");
  });

  test("returns null when no linter config exists", async () => {
    mockAccess = mock(() => Promise.reject(new Error("ENOENT")));

    const result = await realDetectLinter();
    expect(result).toBeNull();
  });
});

// Other suites replace utils.detectLinter with stubs that outlive them, so
// load a separate copy of the module to exercise the real implementation.
const loadRealUtils = async (): Promise<typeof utilsModule> =>
  await import(`../src/utils.ts?real=${Date.now()}`);

describe("detectLinter (real implementation)", () => {
  test("detects Oxlint from oxlint.config.mts", async () => {
    const { detectLinter } = await loadRealUtils();
    mockFileSystem({ [path.join(cwd, "oxlint.config.mts")]: "" });

    try {
      expect(detectLinter()).toBe("oxlint");
    } finally {
      restoreFileSystemMock();
    }
  });

  test("still detects Oxlint from oxlint.config.ts", async () => {
    const { detectLinter } = await loadRealUtils();
    mockFileSystem({ [path.join(cwd, "oxlint.config.ts")]: "" });

    try {
      expect(detectLinter()).toBe("oxlint");
    } finally {
      restoreFileSystemMock();
    }
  });

  // The Bun provider writes the Oxlint provider's files; only the import of
  // defineConfig tells them apart.
  test("detects Bun from an oxlint config that imports ultracite/bun", async () => {
    const { detectLinter } = await loadRealUtils();
    mockFileSystem({
      [path.join(cwd, "oxlint.config.ts")]:
        `import { defineConfig } from "ultracite/bun";
import core from "ultracite/oxlint/core";

export default defineConfig({ extends: [core] });
`,
    });

    try {
      expect(detectLinter()).toBe("bun");
    } finally {
      restoreFileSystemMock();
    }
  });

  test("detects Oxlint from an oxlint config that imports oxlint", async () => {
    const { detectLinter } = await loadRealUtils();
    mockFileSystem({
      [path.join(cwd, "oxlint.config.mts")]:
        `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

export default defineConfig({ extends: [core] });
`,
    });

    try {
      expect(detectLinter()).toBe("oxlint");
    } finally {
      restoreFileSystemMock();
    }
  });

  // A config switched by hand often keeps the other import, commented out.
  test.each([
    ["after //", '// import { defineConfig } from "ultracite/bun";'],
    [
      "after an indented //",
      '  // import { defineConfig } from "ultracite/bun";',
    ],
    [
      "in a one-line block comment",
      '/* import { defineConfig } from "ultracite/bun"; */',
    ],
    [
      "in a starred block comment",
      '/**\n * import { defineConfig } from "ultracite/bun";\n */',
    ],
    [
      "over several commented lines",
      '// import {\n//   defineConfig,\n// } from "ultracite/bun";',
    ],
    [
      "in a block comment without stars",
      '/*\nimport { defineConfig } from "ultracite/bun";\n*/',
    ],
    [
      "in a block comment that opens after code",
      'const docs = "https://bun.com/docs/lint"; /*\nimport { defineConfig } from "ultracite/bun";\n*/',
    ],
    // The words of an import inside a string import nothing.
    ["written out in a string", "const example = 'from \"ultracite/bun\"';"],
    [
      "written out in a string with escaped quotes",
      String.raw`const example = "import { defineConfig } from \"ultracite/bun\";";`,
    ],
    [
      "written out in a template literal",
      'const example = `import { defineConfig } from "ultracite/bun";`;',
    ],
    [
      "as the value of a `from` key",
      'const example = { from: "ultracite/bun" };',
    ],
    // A template literal is never a module name: this calls a function.
    [
      "in a template a `from` function tags",
      "const example = from`ultracite/bun`;",
    ],
    // A type is gone by the time the config runs, so it says nothing about
    // whose defineConfig the config calls.
    [
      "that only brings in a type",
      'import type { defineConfig as BunDefineConfig } from "ultracite/bun";',
    ],
    [
      "of the module's types",
      'import type * as BunTypes from "ultracite/bun";',
    ],
    ["of a default type", 'import type Bun from "ultracite/bun";'],
    [
      "of a type, with a comment in it",
      'import type /* Bun\'s */ { defineConfig as D } from "ultracite/bun";',
    ],
    [
      "that re-exports a type",
      'export type { defineConfig as BunDefineConfig } from "ultracite/bun";',
    ],
    ["that re-exports its types", 'export type * from "ultracite/bun";'],
  ])(
    "doesn't take a Bun import %s for a Bun config",
    async (_name, comment) => {
      const { detectLinter, isBunConfig } = await loadRealUtils();
      const configPath = path.join(cwd, "oxlint.config.ts");

      mockFileSystem({
        [configPath]: `${comment}
import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

export default defineConfig({ extends: [core] });
`,
      });

      try {
        expect(isBunConfig(configPath)).toBe(false);
        expect(detectLinter()).toBe("oxlint");
      } finally {
        restoreFileSystemMock();
      }
    }
  );

  test.each([
    ["on one line", 'import { defineConfig } from "ultracite/bun";'],
    ["with single quotes", "import { defineConfig } from 'ultracite/bun';"],
    [
      "over several lines",
      'import {\n  defineConfig,\n} from "ultracite/bun";',
    ],
    [
      "with CRLF line endings",
      'import {\r\n  defineConfig,\r\n} from "ultracite/bun";\r\n',
    ],
    [
      "under another name",
      'import { defineConfig as dc } from "ultracite/bun";',
    ],
    [
      "with a comment after it",
      'import { defineConfig } from "ultracite/bun"; // not from "oxlint"',
    ],
    [
      "with a comment inside it",
      'import { defineConfig /* Bun\'s */ } from "ultracite/bun";',
    ],
    [
      "after a closed comment on its line",
      '/* Bun */ import { defineConfig } from "ultracite/bun";',
    ],
    [
      "below the Oxlint import it replaced",
      '// import { defineConfig } from "oxlint";\nimport { defineConfig } from "ultracite/bun";',
    ],
    [
      "after another statement on its line",
      'import core from "ultracite/oxlint/core"; import { defineConfig } from "ultracite/bun";',
    ],
    // The `//` and `/*` are inside strings, so no comment hides the import.
    [
      "after a URL in a string",
      'const docs = "https://bun.com/docs/lint"; import { defineConfig } from "ultracite/bun";',
    ],
    [
      "below a glob in a string",
      "const files = ['src/**/*.ts'];\nimport { defineConfig } from \"ultracite/bun\";",
    ],
    [
      "below a template literal with a comment opener in it",
      'const note = `a /* b`;\nimport { defineConfig } from "ultracite/bun";',
    ],
    [
      "below an apostrophe in a comment",
      '// Bun\'s config\nimport { defineConfig } from "ultracite/bun";',
    ],
    [
      "below a string left open on its line",
      'const broken = "oops;\nimport { defineConfig } from "ultracite/bun";',
    ],
    // A lone carriage return and the two Unicode separators end a line, and
    // with it a `//` comment, as much as a line feed does.
    [
      "below a comment a lone carriage return ends",
      '// note\rimport { defineConfig } from "ultracite/bun";',
    ],
    [
      "below a comment a line separator ends",
      '// note\u2028import { defineConfig } from "ultracite/bun";',
    ],
    [
      "below a comment a paragraph separator ends",
      '// note\u2029import { defineConfig } from "ultracite/bun";',
    ],
    [
      "with a comment before the module name",
      'import { defineConfig } from /* Bun */ "ultracite/bun";',
    ],
    // `type` is the name of a value here, not the keyword.
    [
      "of a value named type",
      'import type, { defineConfig } from "ultracite/bun";',
    ],
    ["of nothing but a value named type", 'import type from "ultracite/bun";'],
    // The type is beside a value the config runs.
    [
      "beside a type from Oxlint",
      'import type { OxlintConfig } from "oxlint";\nimport { defineConfig } from "ultracite/bun";',
    ],
    [
      "with a type among its names",
      'import { defineConfig, type defineConfig as D } from "ultracite/bun";',
    ],
  ])("takes a Bun import %s for a Bun config", async (_name, source) => {
    const { detectLinter, isBunConfig } = await loadRealUtils();
    const configPath = path.join(cwd, "oxlint.config.ts");

    mockFileSystem({
      [configPath]: `${source}\n\nexport default defineConfig({});\n`,
    });

    try {
      expect(isBunConfig(configPath)).toBe(true);
      expect(detectLinter()).toBe("bun");
    } finally {
      restoreFileSystemMock();
    }
  });

  test("a config that can't be read isn't a Bun config", async () => {
    const { isBunConfig } = await loadRealUtils();

    mockFileSystem({});

    try {
      expect(isBunConfig(path.join(cwd, "oxlint.config.ts"))).toBe(false);
    } finally {
      restoreFileSystemMock();
    }
  });

  test.each([
    ['import { defineConfig } from "oxfmt";\n', true],
    [
      'import {\n  defineConfig,\n  type FormatOptions,\n} from "oxfmt";\n',
      true,
    ],
    [
      '// import { defineConfig } from "oxfmt";\nimport { defineConfig } from "ultracite/bun";\n',
      false,
    ],
    [
      'import ultracite from "ultracite/oxfmt";\n\nexport default { ...ultracite };\n',
      false,
    ],
    [
      '/*\nimport { defineConfig } from "oxfmt";\n*/\nexport default {};\n',
      false,
    ],
    [
      "const example = 'import { format } from \"oxfmt\";';\nexport default {};\n",
      false,
    ],
    ['{ "semi": false }\n', false],
  ])("importsOxfmt(%j) is %s", async (source, expected) => {
    const { importsOxfmt } = await loadRealUtils();
    const configPath = path.join(cwd, "oxfmt.config.ts");

    mockFileSystem({ [configPath]: source });

    try {
      expect(importsOxfmt(configPath)).toBe(expected);
    } finally {
      restoreFileSystemMock();
    }
  });

  // bunfig.toml configures Bun's installer and test runner too, so it never
  // says which linter a project uses.
  test("doesn't take a bunfig.toml for a linter config", async () => {
    const { detectLinter } = await loadRealUtils();
    mockFileSystem({
      [path.join(cwd, "bunfig.toml")]: "[lint]\n[fmt]\n",
    });

    try {
      expect(detectLinter()).toBeNull();
    } finally {
      restoreFileSystemMock();
    }
  });
});
