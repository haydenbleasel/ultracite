import { beforeEach, describe, expect, mock, test } from "bun:test";

import {
  getOxfmtFrameworkEntries,
  needsAstroCompiler,
  oxfmt,
} from "../src/linters/oxfmt";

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

describe("oxfmt", () => {
  beforeEach(() => {
    mock.restore();
  });

  describe("exists", () => {
    test("returns true when oxfmt.config.ts exists", async () => {
      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./oxfmt.config.ts") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mock(() => Promise.resolve()),
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./oxfmt.config.ts") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const result = await oxfmt.exists();
      expect(result).toBe(true);
    });

    test("returns false when no oxfmt config exists", async () => {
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

      const result = await oxfmt.exists();
      expect(result).toBe(false);
    });
  });

  describe("create", () => {
    test("creates oxfmt config that imports from ultracite/oxfmt", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      await oxfmt.create();

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, writtenContent] = writeCall;

      expect(writtenContent).toContain('import { defineConfig } from "oxfmt"');
      expect(writtenContent).toContain(
        'import ultracite from "ultracite/oxfmt"'
      );
      expect(writtenContent).toContain("defineConfig");
    });
  });

  describe("update", () => {
    test("writes config that imports from ultracite/oxfmt", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock((path: string) => {
          if (path === "./oxfmt.config.ts") {
            return Promise.resolve();
          }

          return Promise.reject(new Error("ENOENT"));
        }),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock((path: string) => {
          if (path === "./oxfmt.config.ts") {
            return;
          }

          throw new Error("ENOENT");
        }),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await oxfmt.update();

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, writtenContent] = writeCall;

      expect(writtenContent).toContain('import { defineConfig } from "oxfmt"');
      expect(writtenContent).toContain(
        'import ultracite from "ultracite/oxfmt"'
      );
      expect(writtenContent).toContain("defineConfig");
    });
  });
});

// A project whose files are given as path → contents; every other path is
// missing. Returns the mocks that record what update wrote and removed.
const mockOxfmtProject = (files: Record<string, string>) => {
  const writeFile = mock((_path: string, _content: string) =>
    Promise.resolve()
  );

  const rm = mock((_path: string) => Promise.resolve());
  const warn = mock((_message: string) => {});
  const has = (filePath: string) => String(filePath) in files;

  mock.module("node:fs/promises", () => ({
    readFile: mock((filePath: string) =>
      has(filePath)
        ? Promise.resolve(files[String(filePath)])
        : Promise.reject(new Error("ENOENT"))
    ),
    rm,
    writeFile,
  }));
  mock.module("node:fs", () => ({
    accessSync: mock((filePath: string) => {
      if (!has(filePath)) {
        throw new Error("ENOENT");
      }
    }),
    existsSync: mock(() => false),
    // package.json, read synchronously to pick the config's file name.
    readFileSync: mock((filePath: string) =>
      has(filePath) ? files[String(filePath)] : "{}"
    ),
  }));
  mock.module("@clack/prompts", () => ({
    log: { error: mock(), info: mock(), success: mock(), warn },
  }));

  return { rm, warn, writeFile };
};

describe("oxfmt update keeps user content", () => {
  test("keeps what comes before Ultracite's options before them", async () => {
    const config = `import { defineConfig } from "oxfmt";
import ultracite from "ultracite/oxfmt";
import company from "./oxfmt.company.mjs";

export default defineConfig({
  ...company,
  ...ultracite,
  printWidth: 100,
});
`;

    const project = mockOxfmtProject({ "./oxfmt.config.ts": config });

    await oxfmt.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(config);
  });

  test("adds the preset's ignorePatterns to the ones a config had before Ultracite", async () => {
    const project = mockOxfmtProject({
      "./oxfmt.config.ts": `import { defineConfig } from "oxfmt";

export default defineConfig({
  ignorePatterns: ["fixtures/**"],
  semi: false,
});
`,
    });

    await oxfmt.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(`import { defineConfig } from "oxfmt";
import ultracite from "ultracite/oxfmt";

export default defineConfig({
  ...ultracite,
  ignorePatterns: [...ultracite.ignorePatterns, "fixtures/**"],
  semi: false,
});
`);
  });

  test("leaves the ignorePatterns of a config that has the preset as written", async () => {
    const config = `import { defineConfig } from "oxfmt";
import ultracite from "ultracite/oxfmt";

export default defineConfig({
  ...ultracite,
  ignorePatterns: ["fixtures/**"],
});
`;

    const project = mockOxfmtProject({ "./oxfmt.config.ts": config });

    await oxfmt.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(config);
  });

  test("carries over options and imports added to oxfmt.config.ts", async () => {
    const project = mockOxfmtProject({
      "./oxfmt.config.ts": `import { defineConfig } from "oxfmt";
import ultracite from "ultracite/oxfmt";
import { printWidth } from "./shared-format.mjs";

export default defineConfig({
  ...ultracite,
  // wider lines for this repo
  printWidth,
  ignorePatterns: [...ultracite.ignorePatterns, "fixtures/**"],
});
`,
    });

    await oxfmt.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'import { printWidth } from "./shared-format.mjs";'
    );
    expect(content).toContain(
      "  ...ultracite,\n  // wider lines for this repo\n  printWidth,"
    );
    expect(content).toContain(
      'ignorePatterns: [...ultracite.ignorePatterns, "fixtures/**"],'
    );
    expect(project.warn).not.toHaveBeenCalled();
  });

  test("migrates .oxfmtrc.json into the TS config and removes it", async () => {
    const project = mockOxfmtProject({
      "./.oxfmtrc.json": `{
  "$schema": "./node_modules/oxfmt/configuration_schema.json",
  "ignorePatterns": ["vendor/**"],
  "semi": false
}`,
    });

    expect(oxfmt.exists()).toBe(true);
    await oxfmt.update();

    const [[writtenPath, content]] = project.writeFile.mock.calls;
    expect(writtenPath).toBe("./oxfmt.config.mts");
    expect(content).toContain(
      'ignorePatterns: [\n    ...ultracite.ignorePatterns,\n    "vendor/**",\n  ],'
    );
    expect(content).toContain("semi: false,");
    expect(content).not.toContain("$schema");
    expect(project.rm.mock.calls.map(([filePath]) => filePath)).toEqual([
      "./.oxfmtrc.json",
    ]);
  });

  test("drops the empty ignorePatterns oxfmt --init writes", async () => {
    const project = mockOxfmtProject({
      "./.oxfmtrc.jsonc": '{ "ignorePatterns": [] }',
      "./oxfmt.config.ts": `import { defineConfig } from "oxfmt";
import ultracite from "ultracite/oxfmt";

export default defineConfig({
  ...ultracite,
});
`,
    });

    await oxfmt.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).not.toContain("ignorePatterns");
    expect(project.rm).toHaveBeenCalled();
  });

  test("leaves everything unchanged when .oxfmtrc.json can't be parsed", async () => {
    const project = mockOxfmtProject({ "./.oxfmtrc.json": '{ "semi": ' });

    await oxfmt.update();

    expect(project.writeFile).not.toHaveBeenCalled();
    expect(project.rm).not.toHaveBeenCalled();
    expect(project.warn).toHaveBeenCalled();
  });

  test("leaves an oxfmt.config.ts it can't parse unchanged", async () => {
    const project = mockOxfmtProject({
      "./oxfmt.config.ts": "export default defineConfig({",
    });

    await oxfmt.update();

    expect(project.writeFile).not.toHaveBeenCalled();
    expect(project.warn).toHaveBeenCalled();
  });
});

describe("oxfmt framework options", () => {
  test("follows HTML whitespace rules for Astro 6 and earlier", async () => {
    const project = mockOxfmtProject({});

    await oxfmt.create({ astroMajorVersions: [5, 6], frameworks: ["astro"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain('  astro: { compressHTML: "html" },\n');
  });

  // oxfmt formats .astro files without the option, by Astro 7's whitespace
  // rules.
  test.each([[[7]], [[6, 7]], [[]]])(
    "leaves astro unset when the project's Astro versions are %p",
    async (astroMajorVersions) => {
      const project = mockOxfmtProject({});

      await oxfmt.create({ astroMajorVersions, frameworks: ["astro"] });

      const [[, content]] = project.writeFile.mock.calls;
      expect(content).not.toContain("astro");
    }
  );

  test("leaves astro unset for other frameworks", async () => {
    const project = mockOxfmtProject({});

    await oxfmt.create({ astroMajorVersions: [6], frameworks: ["react"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).not.toContain("astro");
  });

  test("adds astro to an existing config once", async () => {
    const project = mockOxfmtProject({
      "./oxfmt.config.ts": `import { defineConfig } from "oxfmt";
import ultracite from "ultracite/oxfmt";

export default defineConfig({
  ...ultracite,
  semi: false,
});
`,
    });

    await oxfmt.update({ astroMajorVersions: [6], frameworks: ["astro"] });
    const [[, first]] = project.writeFile.mock.calls;
    expect(first).toContain(
      '  ...ultracite,\n  astro: { compressHTML: "html" },\n  semi: false,'
    );

    const rerun = mockOxfmtProject({ "./oxfmt.config.ts": first ?? "" });

    await oxfmt.update({ astroMajorVersions: [6], frameworks: ["astro"] });
    const [[, second]] = rerun.writeFile.mock.calls;
    expect(second).toBe(first);
  });

  // `astro: true` is what init wrote for Astro 7 until oxfmt stopped needing
  // it.
  test.each([
    ["astro: false", 6],
    ["astro: true", 7],
  ])("keeps the %s a project on Astro %d set", async (option, version) => {
    const project = mockOxfmtProject({
      "./oxfmt.config.ts": `import { defineConfig } from "oxfmt";
import ultracite from "ultracite/oxfmt";

export default defineConfig({
  ...ultracite,
  ${option},
});
`,
    });

    await oxfmt.update({
      astroMajorVersions: [version],
      frameworks: ["astro"],
    });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content?.match(/astro:.*/gu)).toEqual([`${option},`]);
  });

  test("keeps the astro options an .oxfmtrc.json set", async () => {
    const project = mockOxfmtProject({
      "./.oxfmtrc.json": '{ "astro": { "compressHTML": "none" } }',
    });

    await oxfmt.update({ astroMajorVersions: [6], frameworks: ["astro"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain('"compressHTML": "none"');
    expect(content).not.toContain('"html"');
  });
});

// Vite+ bundles oxfmt, and before 0.83 oxfmt skips .astro files unless the
// config sets `astro`.
test.each<{ astro: number[]; oxfmtVersion: string; text: string[] }>([
  { astro: [7], oxfmtVersion: "0.82.0", text: ["astro: true"] },
  { astro: [7], oxfmtVersion: "0.83.0", text: [] },
  {
    astro: [6],
    oxfmtVersion: "0.82.0",
    text: ['astro: { compressHTML: "html" }'],
  },
  {
    astro: [6],
    oxfmtVersion: "0.84.0",
    text: ['astro: { compressHTML: "html" }'],
  },
])(
  "oxfmt $oxfmtVersion with Astro $astro gets $text",
  ({ astro, oxfmtVersion, text }) => {
    const opts = {
      astroMajorVersions: astro,
      frameworks: ["astro" as const],
      oxfmtVersion,
    };

    const entries = getOxfmtFrameworkEntries(opts, new Set());

    expect(entries.map((entry) => entry.text)).toEqual(text);

    // Without the compiler, the option makes every .mdx file fail.
    expect(needsAstroCompiler(opts)).toBe(text.length > 0);
  }
);

test("init installs the Astro compiler when it can't tell the version yet", () => {
  expect(needsAstroCompiler({ frameworks: ["astro"] })).toBe(true);
  expect(needsAstroCompiler({ frameworks: ["react"] })).toBe(false);
});

describe("oxfmt config for the Bun provider", () => {
  const oxfmtConfig = `import { defineConfig } from "oxfmt";
import ultracite from "ultracite/oxfmt";

export default defineConfig({
  ...ultracite,
  printWidth: 100,
});
`;

  const bunConfig = oxfmtConfig.replace('"oxfmt"', '"ultracite/bun"');

  test("imports defineConfig from ultracite/bun", async () => {
    const project = mockOxfmtProject({ "package.json": '{"type": "module"}' });

    await oxfmt.create({ bun: true });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(`import { defineConfig } from "ultracite/bun";
import ultracite from "ultracite/oxfmt";

export default defineConfig({
  ...ultracite,
});
`);
  });

  test("switches an oxfmt config to Bun and back, keeping its options", async () => {
    const toBun = mockOxfmtProject({ "./oxfmt.config.ts": oxfmtConfig });

    await oxfmt.update({ bun: true });

    expect(toBun.writeFile.mock.calls[0]?.[1]).toBe(bunConfig);

    const toOxfmt = mockOxfmtProject({ "./oxfmt.config.ts": bunConfig });

    await oxfmt.update();

    expect(toOxfmt.writeFile.mock.calls[0]?.[1]).toBe(oxfmtConfig);
  });
});

// The statement is carried over as written, so the name it calls has to
// stay bound, under whichever provider's import.
const aliasedOxfmtConfig = (
  source: string
) => `import { defineConfig, defineConfig as dc } from "${source}";
import ultracite from "ultracite/oxfmt";

const shared = dc({ semi: false });

export default defineConfig({
  ...ultracite,
  ...shared,
});
`;

describe("another name for a Bun config's defineConfig", () => {
  test("moves to oxfmt's import with the config", async () => {
    const project = mockOxfmtProject({
      "./oxfmt.config.ts": aliasedOxfmtConfig("ultracite/bun"),
    });

    await oxfmt.update();

    expect(project.writeFile.mock.calls[0]?.[1]).toBe(
      aliasedOxfmtConfig("oxfmt")
    );
  });

  test("stays on a Bun config that init writes again", async () => {
    const project = mockOxfmtProject({
      "./oxfmt.config.ts": aliasedOxfmtConfig("ultracite/bun"),
    });

    await oxfmt.update({ bun: true });

    expect(project.writeFile.mock.calls[0]?.[1]).toBe(
      aliasedOxfmtConfig("ultracite/bun")
    );
  });

  test("is kept when it is the only name", async () => {
    const project = mockOxfmtProject({
      "./oxfmt.config.ts": aliasedOxfmtConfig("ultracite/bun").replace(
        "{ defineConfig, defineConfig as dc }",
        "{ defineConfig as dc }"
      ),
    });

    await oxfmt.update();

    expect(project.writeFile.mock.calls[0]?.[1]).toStartWith(
      'import { defineConfig, defineConfig as dc } from "oxfmt";\n'
    );
  });
});

// `import * as fmt` binds the module the config reads defineConfig off, so
// it goes where defineConfig goes.
const namespacedOxfmtConfig = (
  source: string
) => `import { defineConfig } from "${source}";
import * as fmt from "${source}";
import ultracite from "ultracite/oxfmt";

const shared = fmt.defineConfig({ semi: false });

export default defineConfig({
  ...ultracite,
  ...shared,
});
`;

describe("a namespace import of the config's defineConfig module", () => {
  test.each([
    ["ultracite/bun", false, "oxfmt"],
    ["ultracite/bun", true, "ultracite/bun"],
    ["oxfmt", true, "ultracite/bun"],
    ["oxfmt", false, "oxfmt"],
  ])("written from %s with bun: %p imports %s", async (from, bun, to) => {
    const project = mockOxfmtProject({
      "./oxfmt.config.ts": namespacedOxfmtConfig(from),
    });

    await oxfmt.update({ bun });

    expect(project.writeFile.mock.calls[0]?.[1]).toBe(
      namespacedOxfmtConfig(to)
    );
  });

  // The export is written again as a call to defineConfig, so a namespace
  // the config only used for that call would be an unused import.
  test("is dropped when only the default export read it", async () => {
    const project = mockOxfmtProject({
      "./oxfmt.config.ts": `import * as bun from "ultracite/bun";
import ultracite from "ultracite/oxfmt";

export default bun.defineConfig({
  ...ultracite,
});
`,
    });

    await oxfmt.update();

    expect(project.writeFile.mock.calls[0]?.[1])
      .toBe(`import { defineConfig } from "oxfmt";
import ultracite from "ultracite/oxfmt";

export default defineConfig({
  ...ultracite,
});
`);
  });
});

// ultracite/bun exports defineConfig and nothing else, so a namespace the
// kept code reads a type from can't move there.
const typedNamespaceOxfmtConfig = (imports: string) => `${imports}
import ultracite from "ultracite/oxfmt";

type Options = fmt.FormatOptions;

const shared: Options = fmt.defineConfig({ semi: false });

export default defineConfig({
  ...ultracite,
  ...shared,
});
`;

const typeOnlyNamespaceOxfmtConfig = (imports: string) => `${imports}
import ultracite from "ultracite/oxfmt";

type Options = fmt.FormatOptions;

const shared: Options = { semi: false };

export default defineConfig({
  ...ultracite,
  ...shared,
});
`;

describe("a namespace import of oxfmt that the config reads a type from", () => {
  test("stays on oxfmt when the config moves to Bun", async () => {
    const project = mockOxfmtProject({
      "./oxfmt.config.ts": typedNamespaceOxfmtConfig(
        'import { defineConfig } from "oxfmt";\nimport * as fmt from "oxfmt";'
      ),
    });

    await oxfmt.update({ bun: true });

    expect(project.writeFile.mock.calls[0]?.[1]).toBe(
      typedNamespaceOxfmtConfig(
        'import * as fmt from "oxfmt";\nimport { defineConfig } from "ultracite/bun";'
      )
    );
  });

  test("stays when a type is all the config reads from it", async () => {
    const project = mockOxfmtProject({
      "./oxfmt.config.ts": typeOnlyNamespaceOxfmtConfig(
        'import { defineConfig } from "oxfmt";\nimport * as fmt from "oxfmt";'
      ),
    });

    await oxfmt.update({ bun: true });

    expect(project.writeFile.mock.calls[0]?.[1]).toBe(
      typeOnlyNamespaceOxfmtConfig(
        'import * as fmt from "oxfmt";\nimport { defineConfig } from "ultracite/bun";'
      )
    );
  });

  test("is written back as it was on Oxlint", async () => {
    const onOxfmt = typedNamespaceOxfmtConfig(
      'import { defineConfig } from "oxfmt";\nimport * as fmt from "oxfmt";'
    );

    const project = mockOxfmtProject({
      "./oxfmt.config.ts": typedNamespaceOxfmtConfig(
        'import * as fmt from "oxfmt";\nimport { defineConfig } from "ultracite/bun";'
      ),
    });

    await oxfmt.update();

    expect(project.writeFile.mock.calls[0]?.[1]).toBe(onOxfmt);
  });
});

describe("another name for an oxfmt config's defineConfig", () => {
  // Left on oxfmt, the config would only type check with oxfmt installed,
  // which a Bun project doesn't need.
  test("moves to Bun's import, and oxfmt's types stay", async () => {
    const project = mockOxfmtProject({
      "./oxfmt.config.ts": aliasedOxfmtConfig("oxfmt").replace(
        "{ defineConfig, defineConfig as dc }",
        "{ defineConfig, type FormatOptions, defineConfig as dc }"
      ),
    });

    await oxfmt.update({ bun: true });

    expect(project.writeFile.mock.calls[0]?.[1])
      .toStartWith(`import { type FormatOptions } from "oxfmt";
import { defineConfig, defineConfig as dc } from "ultracite/bun";
`);
  });
});

describe("oxfmt config file name", () => {
  const config = `import { defineConfig } from "oxfmt";
import ultracite from "ultracite/oxfmt";

export default defineConfig({
  ...ultracite,
});
`;

  test("writes oxfmt.config.mts in a package without a type", async () => {
    const project = mockOxfmtProject({ "package.json": '{"name": "app"}' });

    await oxfmt.create();

    expect(project.writeFile.mock.calls[0]?.[0]).toBe("./oxfmt.config.mts");
  });

  test("writes oxfmt.config.ts in an ES module package", async () => {
    const project = mockOxfmtProject({ "package.json": '{"type": "module"}' });

    await oxfmt.create();

    expect(project.writeFile.mock.calls[0]?.[0]).toBe("./oxfmt.config.ts");
  });

  test("keeps an existing config's name on re-run", async () => {
    const project = mockOxfmtProject({
      "./oxfmt.config.ts": config,
      "package.json": '{"name": "app"}',
    });

    await oxfmt.update();

    expect(project.writeFile.mock.calls[0]?.[0]).toBe("./oxfmt.config.ts");
    expect(project.rm).not.toHaveBeenCalled();
  });

  test("moves a .ts config in a CommonJS package to .mts", async () => {
    const project = mockOxfmtProject({
      "./oxfmt.config.ts": config,
      "package.json": '{"type": "commonjs"}',
    });

    await oxfmt.update();

    expect(project.writeFile.mock.calls[0]?.[0]).toBe("./oxfmt.config.mts");
    expect(project.rm.mock.calls.map(([filePath]) => filePath)).toEqual([
      "./oxfmt.config.ts",
    ]);
  });
});
