import { afterEach, describe, expect, mock, test } from "bun:test";

import { biome } from "../src/linters/biome";
import { eslint } from "../src/linters/eslint";
import { oxlint } from "../src/linters/oxlint";
import {
  parseWorkspaceFrameworks,
  pathToRoot,
} from "../src/workspace-frameworks";
import { mockFileSystem, restoreFileSystemMock } from "./mock-fs";

// A project with the given files, keyed by the paths the code reads them at
// (`./` prefixed for existence checks and async reads). Returns the files
// written.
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

afterEach(() => {
  restoreFileSystemMock();
});

// What fast-glob is asked for, and what it answers.
const mockGlob = (find: () => Promise<string[]>) => {
  const glob = mock(
    (
      _patterns: string[],
      _options: { followSymbolicLinks: boolean; ignore: string[] }
    ) => find()
  );

  mock.module("fast-glob", () => ({ default: glob }));

  return glob;
};

describe("oxlint.findNestedConfigs", () => {
  afterEach(() => {
    mockGlob(() => Promise.resolve([]));
  });

  // A nested config is read by the linter wherever it is: in a workspace
  // package, or in a folder that isn't one.
  test("finds the config modules in every folder below the root", async () => {
    const glob = mockGlob(() =>
      Promise.resolve([
        "packages/ui/oxlint.config.mts",
        "apps/web/oxlint.config.ts",
        "scripts/oxlint.config.ts",
      ])
    );

    expect(await oxlint.findNestedConfigs()).toEqual([
      "apps/web/oxlint.config.ts",
      "packages/ui/oxlint.config.mts",
      "scripts/oxlint.config.ts",
    ]);

    const [[patterns, options]] = glob.mock.calls;

    // `*/` keeps the root config out, and installed packages aren't read.
    expect(patterns).toEqual([
      "*/**/oxlint.config.ts",
      "*/**/oxlint.config.mts",
    ]);
    expect(options.ignore).toContain("**/node_modules/**");
    // A linked folder can be another checkout, whose config isn't this
    // project's to rewrite.
    expect(options.followSymbolicLinks).toBe(false);
  });

  test("gives none for a project that can't be scanned", async () => {
    mockGlob(() => Promise.reject(new Error("EACCES")));

    expect(await oxlint.findNestedConfigs()).toEqual([]);
  });
});

describe("parseWorkspaceFrameworks", () => {
  test("groups frameworks by normalized directory", () => {
    mockProject({ "./apps/docs": "", "./apps/web": "" });

    expect(
      parseWorkspaceFrameworks([
        "apps/web=react",
        "./apps/web/=tanstack",
        "apps\\web=react",
        "apps/docs=astro",
      ])
    ).toEqual([
      { dir: "apps/web", frameworks: ["react", "tanstack"] },
      { dir: "apps/docs", frameworks: ["astro"] },
    ]);
  });

  test("returns nothing without the flag", () => {
    expect(parseWorkspaceFrameworks()).toEqual([]);
  });

  test.each([
    "apps/web",
    "apps/web=",
    "=react",
    "apps/web=react=next",
    ".=react",
    "../outside=react",
    "apps/../../outside=react",
    "/abs/path=react",
    "C:\\outside=react",
  ])("rejects %s", (value) => {
    mockProject({ "./apps/web": "" });

    expect(() => parseWorkspaceFrameworks([value])).toThrow(
      `Invalid --workspace-framework value "${value}"`
    );
  });

  test("rejects an unknown framework", () => {
    mockProject({ "./apps/web": "" });

    expect(() => parseWorkspaceFrameworks(["apps/web=nextjs"])).toThrow(
      'Unknown framework "nextjs" in --workspace-framework "apps/web=nextjs".'
    );
  });

  test("rejects a directory that doesn't exist", () => {
    mockProject({});

    expect(() => parseWorkspaceFrameworks(["apps/wbe=react"])).toThrow(
      "points at apps/wbe, which doesn't exist"
    );
  });
});

describe("pathToRoot", () => {
  test("climbs one level per segment", () => {
    expect(pathToRoot("apps/web")).toBe("../..");
    expect(pathToRoot("packages/ui/src")).toBe("../../..");
  });
});

describe("biome workspace config", () => {
  test("repeats the root's extends, then extends the root config", async () => {
    const written = mockProject({
      "./biome.jsonc": JSON.stringify({
        extends: [
          "ultracite/biome/core",
          "ultracite/biome/vitest",
          "./biome/shared.json",
        ],
      }),
    });

    const configPath = await biome.createWorkspace({
      dir: "apps/web",
      frameworks: ["react"],
    });

    expect(configPath).toBe("apps/web/biome.jsonc");
    expect(JSON.parse(written.get("./apps/web/biome.jsonc") ?? "")).toEqual({
      $schema: "../../node_modules/@biomejs/biome/configuration_schema.json",
      extends: [
        "ultracite/biome/core",
        "ultracite/biome/vitest",
        "../../biome/shared.json",
        "../../biome.jsonc",
        "ultracite/biome/react",
      ],
      root: false,
    });
  });

  test("falls back to core without a readable root config", async () => {
    const written = mockProject({});

    await biome.createWorkspace({ dir: "apps/web", frameworks: ["react"] });

    expect(
      JSON.parse(written.get("./apps/web/biome.jsonc") ?? "").extends
    ).toEqual([
      "ultracite/biome/core",
      "../../biome.jsonc",
      "ultracite/biome/react",
    ]);
  });

  test("finds an existing workspace config", () => {
    mockProject({ "./apps/web/biome.json": "{}" });

    expect(biome.findWorkspaceConfig("apps/web")).toBe("apps/web/biome.json");
    expect(biome.findWorkspaceConfig("apps/docs")).toBeNull();
  });
});

describe("oxlint workspace config", () => {
  test("extends the root config and repeats what extends doesn't carry", async () => {
    const written = mockProject({
      "./oxlint.config.ts":
        "export default { env: {}, extends: [], ignorePatterns: [], settings: {} };",
      "package.json": '{ "type": "module" }',
    });

    const configPath = await oxlint.createWorkspace({
      dir: "apps/web",
      frameworks: ["react"],
    });

    expect(configPath).toBe("apps/web/oxlint.config.ts");
    expect(written.get("./apps/web/oxlint.config.ts"))
      .toBe(`import { defineConfig } from "oxlint";
import react from "ultracite/oxlint/react";

import root from "../../oxlint.config.ts";

// Oxlint lints each file with its nearest config alone, so this extends the
// root config and repeats the properties that extends doesn't carry over.
export default defineConfig({
  env: root.env,
  extends: [root, react],
  ignorePatterns: root.ignorePatterns,
  settings: root.settings,
});
`);
  });

  test("repeats only the properties the root config sets", async () => {
    const written = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

export default defineConfig({
  env: core.env,
  extends: [core],
  ignorePatterns: core.ignorePatterns,
});
`,
      "package.json": '{ "type": "module" }',
    });

    await oxlint.createWorkspace({ dir: "apps/web", frameworks: ["react"] });

    const content = written.get("./apps/web/oxlint.config.ts") ?? "";
    expect(content).toContain("  env: root.env,\n  extends: [root, react],");
    expect(content).toContain("  ignorePatterns: root.ignorePatterns,\n});");
    expect(content).not.toContain("settings");
  });

  test("repeats all of them when the root config spreads in an object", async () => {
    const written = mockProject({
      "./oxlint.config.ts": "export default { ...shared, extends: [] };",
      "package.json": '{ "type": "module" }',
    });

    await oxlint.createWorkspace({ dir: "apps/web", frameworks: ["react"] });

    expect(written.get("./apps/web/oxlint.config.ts")).toContain(
      "settings: root.settings,"
    );
  });

  test("writes .mts outside an ES module workspace package", async () => {
    const written = mockProject({
      "./oxlint.config.mts": "export default {};",
      "apps/web/package.json": '{ "name": "web" }',
      "package.json": '{ "type": "module" }',
    });

    const configPath = await oxlint.createWorkspace({
      dir: "apps/web",
      frameworks: ["vue"],
    });

    expect(configPath).toBe("apps/web/oxlint.config.mts");
    expect(written.get("./apps/web/oxlint.config.mts")).toContain(
      'import root from "../../oxlint.config.mts";'
    );
  });

  test("leaves out react-doctor add-ons for a root selectJsPlugins of the project's own", async () => {
    const written = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

import { selectJsPlugins } from "./lint.ts";

const plugins = selectJsPlugins(["react-doctor"]);

export default defineConfig({ extends: [core, plugins] });
`,
      "package.json": '{ "type": "module" }',
    });

    await oxlint.createWorkspace({ dir: "apps/web", frameworks: ["next"] });

    expect(written.get("./apps/web/oxlint.config.ts")).not.toContain(
      "next/js-plugins"
    );
  });

  test("leaves out react-doctor add-ons when the root only imports js-plugins", async () => {
    const written = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import jsPlugins from "ultracite/oxlint/js-plugins";

// The full preset's github rules, without extending the whole preset.
const githubRules = Object.fromEntries(
  Object.entries(jsPlugins.rules ?? {}).filter(([rule]) =>
    rule.startsWith("github/")
  )
);

export default defineConfig({
  extends: [core],
  rules: githubRules,
});
`,
      "package.json": '{ "type": "module" }',
    });

    await oxlint.createWorkspace({ dir: "apps/web", frameworks: ["next"] });

    expect(written.get("./apps/web/oxlint.config.ts")).not.toContain(
      "next/js-plugins"
    );
  });

  test("adds react-doctor add-ons when the root extends js-plugins through a const", async () => {
    const written = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import jsPlugins from "ultracite/oxlint/js-plugins";

const plugins = { ...jsPlugins, rules: { ...jsPlugins.rules } };

export default defineConfig({ extends: [core, plugins] });
`,
      "package.json": '{ "type": "module" }',
    });

    await oxlint.createWorkspace({ dir: "apps/web", frameworks: ["next"] });

    expect(written.get("./apps/web/oxlint.config.ts")).toContain(
      'import nextJsPlugins from "ultracite/oxlint/next/js-plugins";'
    );
  });

  test("imports defineConfig from ultracite/bun for the Bun provider", async () => {
    const written = mockProject({
      "./oxlint.config.ts": "export default {};",
      "package.json": '{ "type": "module" }',
    });

    await oxlint.createWorkspace(
      { dir: "apps/web", frameworks: ["react"] },
      { bun: true }
    );

    expect(written.get("./apps/web/oxlint.config.ts")).toStartWith(
      `import { defineConfig } from "ultracite/bun";
import react from "ultracite/oxlint/react";

import root from "../../oxlint.config.ts";
`
    );
  });

  test("points a kept workspace config at Bun's defineConfig, and back", async () => {
    const oxlintConfig = `import { defineConfig } from "oxlint";
import react from "ultracite/oxlint/react";

import root from "../../oxlint.config.ts";

export default defineConfig({ extends: [root, react], rules: { eqeqeq: "off" } });
`;

    const written = mockProject({
      "./apps/web/oxlint.config.ts": oxlintConfig,
    });

    expect(
      await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts", {
        bun: true,
      })
    ).toBe(true);

    const bunConfig = written.get("./apps/web/oxlint.config.ts");
    expect(bunConfig).toBe(oxlintConfig.replace('"oxlint"', '"ultracite/bun"'));

    const writtenBack = mockProject({
      "./apps/web/oxlint.config.ts": bunConfig ?? "",
    });

    expect(
      await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts")
    ).toBe(true);
    expect(writtenBack.get("./apps/web/oxlint.config.ts")).toBe(oxlintConfig);
  });

  // The rest of the file is kept as written, so the name it calls
  // defineConfig by has to survive the move.
  test("keeps the name a workspace config gives defineConfig", async () => {
    const bunConfig = `import { defineConfig as dc } from "ultracite/bun";
import react from "ultracite/oxlint/react";

import root from "../../oxlint.config.ts";

export default dc({ extends: [root, react] });
`;

    const written = mockProject({ "./apps/web/oxlint.config.ts": bunConfig });

    expect(
      await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts")
    ).toBe(true);

    const oxlintConfig = written.get("./apps/web/oxlint.config.ts");
    expect(oxlintConfig).toBe(bunConfig.replace('"ultracite/bun"', '"oxlint"'));

    const writtenBack = mockProject({
      "./apps/web/oxlint.config.ts": oxlintConfig ?? "",
    });

    expect(
      await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts", {
        bun: true,
      })
    ).toBe(true);
    expect(writtenBack.get("./apps/web/oxlint.config.ts")).toBe(bunConfig);
  });

  test("moves every name for defineConfig and leaves oxlint's other imports", async () => {
    const written = mockProject({
      "./apps/web/oxlint.config.ts": `import { defineConfig, type OxlintConfig, defineConfig as dc } from "oxlint";

export default defineConfig(dc({}) satisfies OxlintConfig);
`,
    });

    expect(
      await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts", {
        bun: true,
      })
    ).toBe(true);
    expect(written.get("./apps/web/oxlint.config.ts"))
      .toBe(`import { type OxlintConfig } from "oxlint";
import { defineConfig, defineConfig as dc } from "ultracite/bun";

export default defineConfig(dc({}) satisfies OxlintConfig);
`);
  });

  // `import * as` binds the module, and the config reads defineConfig off it.
  test("moves a workspace config's namespace import with it, and back", async () => {
    const bunConfig = `import * as bun from "ultracite/bun";
import react from "ultracite/oxlint/react";

import root from "../../oxlint.config.ts";

export default bun.defineConfig({ extends: [root, react] });
`;

    const written = mockProject({ "./apps/web/oxlint.config.ts": bunConfig });

    expect(
      await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts")
    ).toBe(true);

    const oxlintConfig = written.get("./apps/web/oxlint.config.ts");
    expect(oxlintConfig).toBe(bunConfig.replace('"ultracite/bun"', '"oxlint"'));

    const writtenBack = mockProject({
      "./apps/web/oxlint.config.ts": oxlintConfig ?? "",
    });

    expect(
      await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts", {
        bun: true,
      })
    ).toBe(true);
    expect(writtenBack.get("./apps/web/oxlint.config.ts")).toBe(bunConfig);
  });

  // One left behind would still mark the file as the other provider's.
  test("moves a namespace import beside a named one", async () => {
    const written = mockProject({
      "./apps/web/oxlint.config.ts": `import * as bun from "ultracite/bun";
import { defineConfig } from "ultracite/bun";

const shared = bun.defineConfig({ rules: { eqeqeq: "off" } });

export default defineConfig({ extends: [shared] });
`,
    });

    expect(
      await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts")
    ).toBe(true);
    expect(written.get("./apps/web/oxlint.config.ts"))
      .toStartWith(`import * as bun from "oxlint";
import { defineConfig } from "oxlint";
`);
  });

  test("leaves a workspace config that already targets the provider alone", async () => {
    const written = mockProject({
      "./apps/web/.oxlintrc.json": "{}",
      "./apps/web/oxlint.config.ts":
        'import { defineConfig } from "ultracite/bun";\nexport default defineConfig({});\n',
    });

    expect(
      await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts", {
        bun: true,
      })
    ).toBe(false);
    expect(
      await oxlint.retargetWorkspaceConfig("apps/web/.oxlintrc.json", {
        bun: true,
      })
    ).toBe(false);
    expect(written.size).toBe(0);
  });

  // The import is replaced where it stands, so what sits around it stays.
  test("keeps the comments above and beside a retargeted import", async () => {
    const config = `// The web app's rules.
import { defineConfig } from "oxlint"; // from the root's provider

import root from "../../oxlint.config.ts";

export default defineConfig({ extends: [root] });
`;

    const written = mockProject({ "./apps/web/oxlint.config.ts": config });

    expect(
      await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts", {
        bun: true,
      })
    ).toBe(true);
    expect(written.get("./apps/web/oxlint.config.ts")).toBe(
      config.replace('"oxlint"', '"ultracite/bun"')
    );
  });

  // `$$` in a replacement is how String.replace spells one `$`, and it is a
  // name a binding can have.
  test("keeps a namespace named $$ under that name", async () => {
    const config = `import * as $$ from "oxlint";

export default $$.defineConfig({});
`;

    const written = mockProject({ "./apps/web/oxlint.config.ts": config });

    expect(
      await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts", {
        bun: true,
      })
    ).toBe(true);
    expect(written.get("./apps/web/oxlint.config.ts")).toBe(
      `import * as $$ from "ultracite/bun";

export default $$.defineConfig({});
`
    );
  });

  test("retargets the import, not the same words in a string above it", async () => {
    const config = `const note = \`import { defineConfig } from "oxlint";\`;
import { defineConfig } from "oxlint";

export default defineConfig({ rules: {} });
`;

    const written = mockProject({ "./apps/web/oxlint.config.ts": config });

    expect(
      await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts", {
        bun: true,
      })
    ).toBe(true);
    expect(written.get("./apps/web/oxlint.config.ts")).toBe(
      `const note = \`import { defineConfig } from "oxlint";\`;
import { defineConfig } from "ultracite/bun";

export default defineConfig({ rules: {} });
`
    );
  });

  // Only the imports are read, so a config init couldn't rewrite as a whole
  // still follows the provider.
  test.each([
    [
      "exports a name",
      `import { defineConfig as dc } from "oxlint";

import root from "../../oxlint.config.ts";

const config = dc({ extends: [root] });

export default config;
`,
    ],
    [
      "has no default export",
      `import { defineConfig } from "oxlint";

export const config = defineConfig({});
`,
    ],
  ])("retargets a config that %s", async (_name, config) => {
    const written = mockProject({ "./apps/web/oxlint.config.ts": config });

    expect(
      await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts", {
        bun: true,
      })
    ).toBe(true);
    expect(written.get("./apps/web/oxlint.config.ts")).toBe(
      config.replace('"oxlint"', '"ultracite/bun"')
    );
  });

  test("leaves a config that doesn't parse alone", async () => {
    const written = mockProject({
      "./apps/web/oxlint.config.ts":
        'import { defineConfig } from "oxlint";\nexport default defineConfig({\n',
    });

    expect(
      await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts", {
        bun: true,
      })
    ).toBe(false);
    expect(written.size).toBe(0);
  });

  // init moves a root oxlint.config.ts in a "commonjs" package to .mts, and
  // a nested config that extends the root imports it by that file name.
  const nestedConfig = `import { defineConfig } from "oxlint";

// The root's rules come first.
import root from "../../oxlint.config.ts"; // the project's
import shared from "../oxlint.config.ts";

export default defineConfig({ extends: [root, shared] });
`;

  test("follows a root config that was renamed to .mts", async () => {
    const written = mockProject({
      "./apps/web/oxlint.config.ts": nestedConfig,
      "./oxlint.config.mts": "export default {};\n",
    });

    expect(
      await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts")
    ).toBe(true);
    // The import of apps/oxlint.config.ts is someone else's file.
    expect(written.get("./apps/web/oxlint.config.ts")).toBe(
      nestedConfig.replace(
        '"../../oxlint.config.ts"',
        '"../../oxlint.config.mts"'
      )
    );
  });

  test("moves the root import and the defineConfig import in one go", async () => {
    const written = mockProject({
      "./apps/web/oxlint.config.ts": nestedConfig,
      "./oxlint.config.mts": "export default {};\n",
    });

    expect(
      await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts", {
        bun: true,
      })
    ).toBe(true);
    expect(written.get("./apps/web/oxlint.config.ts")).toBe(
      nestedConfig
        .replace('"oxlint"', '"ultracite/bun"')
        .replace('"../../oxlint.config.ts"', '"../../oxlint.config.mts"')
    );
  });

  // The edits are made from the end of the file back, whichever kind comes
  // first in it: one made ahead of another would move what the other points
  // at.
  test("moves both when the root import is above the defineConfig import", async () => {
    const config = `import root from "../../oxlint.config.ts";
import { defineConfig } from "oxlint";

export default defineConfig({ extends: [root] });
`;

    const written = mockProject({
      "./apps/web/oxlint.config.ts": config,
      "./oxlint.config.mts": "export default {};\n",
    });

    await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts", {
      bun: true,
    });

    expect(written.get("./apps/web/oxlint.config.ts")).toBe(
      config
        .replace('"oxlint"', '"ultracite/bun"')
        .replace('"../../oxlint.config.ts"', '"../../oxlint.config.mts"')
    );
  });

  // The name is replaced where the parser found it, so the same words in a
  // comment beside it stay, and so do the quotes it was written in.
  test("moves the root's name and not a comment that repeats it", async () => {
    const config = `import { defineConfig } from 'oxlint';
import root from '../../oxlint.config.ts' /* ../../oxlint.config.ts */;

export default defineConfig({ extends: [root] });
`;

    const written = mockProject({
      "./apps/web/oxlint.config.ts": config,
      "./oxlint.config.mts": "export default {};\n",
    });

    await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts", {
      bun: true,
    });

    expect(written.get("./apps/web/oxlint.config.ts")).toBe(
      config
        .replace("'oxlint'", "'ultracite/bun'")
        .replace("'../../oxlint.config.ts' /*", "'../../oxlint.config.mts' /*")
    );
  });

  // A config can take the root's without an import declaration.
  test.each([
    [
      "an import() of it",
      'const root = (await import("../../oxlint.config.ts")).default;',
    ],
    [
      "a re-export of it",
      'export { default as root } from "../../oxlint.config.ts";',
    ],
    ["a re-export of all of it", 'export * from "../../oxlint.config.ts";'],
    [
      "its type",
      'type Root = typeof import("../../oxlint.config.ts").default;',
    ],
    [
      "its name written with an escape",
      String.raw`import root from "../../oxlint.config\u002ets";`,
    ],
  ])("follows a renamed root config through %s", async (_name, line) => {
    const config = `import { defineConfig } from "oxlint";

${line}

export default defineConfig({});
`;

    const written = mockProject({
      "./apps/web/oxlint.config.ts": config,
      "./oxlint.config.mts": "export default {};\n",
    });

    expect(
      await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts")
    ).toBe(true);
    expect(written.get("./apps/web/oxlint.config.ts")).toBe(
      config.replace(
        /"\.\.\/\.\.\/oxlint\.config(?:\.|\\u002e)ts"/u,
        '"../../oxlint.config.mts"'
      )
    );
  });

  // A name that is built isn't one init can rewrite.
  test("leaves an import() of a root config named in a template", async () => {
    const written = mockProject({
      "./apps/web/oxlint.config.ts":
        "const root = (await import(`../../oxlint.config.ts`)).default;\n\nexport default root;\n",
      "./oxlint.config.mts": "export default {};\n",
    });

    expect(
      await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts")
    ).toBe(false);
    expect(written.size).toBe(0);
  });

  // Only the module's name changes when every name the import has moves, so
  // a comment among those names is still there afterwards.
  test.each([
    [
      "among its names",
      'import { /* used by the workspace */ defineConfig } from "oxlint";',
    ],
    [
      "before the module",
      'import { defineConfig } from /* Oxlint */ "oxlint";',
    ],
    [
      "in a namespace import",
      'import * as /* all of it */ ox from "oxlint";\nconst defineConfig = ox.defineConfig;',
    ],
    [
      "across its lines",
      'import {\n  // the one function\n  defineConfig,\n} from "oxlint";',
    ],
  ])("keeps a comment %s of an import it retargets", async (_name, line) => {
    const config = `${line}

export default defineConfig({});
`;

    const written = mockProject({ "./apps/web/oxlint.config.ts": config });

    await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts", {
      bun: true,
    });

    expect(written.get("./apps/web/oxlint.config.ts")).toBe(
      config.replace('"oxlint"', '"ultracite/bun"')
    );
  });

  // Oxlint's own types can't come from ultracite/bun, so they stay behind on
  // an import of their own.
  test("splits an import that takes a type from Oxlint too", async () => {
    const written = mockProject({
      "./apps/web/oxlint.config.ts": `import { defineConfig, type OxlintConfig } from "oxlint";

const config: OxlintConfig = {};

export default defineConfig(config);
`,
    });

    await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts", {
      bun: true,
    });

    expect(written.get("./apps/web/oxlint.config.ts"))
      .toBe(`import { type OxlintConfig } from "oxlint";
import { defineConfig } from "ultracite/bun";

const config: OxlintConfig = {};

export default defineConfig(config);
`);
  });

  test.each([
    ["is still there", { "./oxlint.config.ts": "export default {};\n" }],
    ["has no .mts beside it", {}],
    [
      "is there under both names",
      {
        "./oxlint.config.mts": "export default {};\n",
        "./oxlint.config.ts": "export default {};\n",
      },
    ],
  ])(
    "leaves the import of a root oxlint.config.ts that %s",
    async (_name, root) => {
      const written = mockProject({
        "./apps/web/oxlint.config.ts": nestedConfig,
        ...root,
      });

      expect(
        await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts")
      ).toBe(false);
      expect(written.size).toBe(0);
    }
  );

  test("adds react-doctor add-ons when the root config selects it", async () => {
    const written = mockProject({
      "./oxlint.config.ts":
        'const jsPlugins = selectJsPlugins(["react-doctor"]);',
      "package.json": '{ "type": "module" }',
    });

    await oxlint.createWorkspace({
      dir: "apps/web",
      frameworks: ["react", "next"],
    });

    const contents = written.get("./apps/web/oxlint.config.ts") ?? "";
    expect(contents).toContain(
      'import nextJsPlugins from "ultracite/oxlint/next/js-plugins";'
    );
    expect(contents).toContain("extends: [root, react, next, nextJsPlugins],");
  });

  test("breaks a long extends list over several lines", async () => {
    const written = mockProject({
      "./oxlint.config.ts": "export default {};",
      "package.json": '{ "type": "module" }',
    });

    await oxlint.createWorkspace({
      dir: "apps/web",
      frameworks: [
        "react",
        "next",
        "tanstack",
        "vitest",
        "remix",
        "angular",
        "astro",
        "solid",
        "nestjs",
      ],
    });

    expect(written.get("./apps/web/oxlint.config.ts")).toContain(
      "  extends: [\n    root,\n    react,\n    next,\n"
    );
  });

  test("finds an existing workspace config", () => {
    mockProject({ "./apps/web/.oxlintrc.json": "{}" });

    expect(oxlint.findWorkspaceConfig("apps/web")).toBe(
      "apps/web/.oxlintrc.json"
    );
  });
});

describe("eslint workspace config", () => {
  test("disables the import rules a workspace package trips", async () => {
    const written = mockProject({
      "./eslint.config.mjs": "export default [];",
      "apps/web/package.json": '{ "name": "web" }',
    });

    const configPath = await eslint.createWorkspace({
      dir: "apps/web",
      frameworks: ["react", "tanstack"],
    });

    expect(configPath).toBe("apps/web/eslint.config.mjs");
    expect(written.get("./apps/web/eslint.config.mjs"))
      .toBe(`/* eslint-disable import-x/no-extraneous-dependencies, import-x/no-relative-packages -- imports the presets and config of the root package */
import react from "ultracite/eslint/react";
import tanstack from "ultracite/eslint/tanstack";

import root from "../../eslint.config.mjs";

// ESLint lints each file with its nearest config alone, so this spreads the
// root config before the workspace's presets.
export default [
  ...root,
  ...react,
  ...tanstack,
];
`);
  });

  test("keeps the dependency rule when the workspace declares ultracite", async () => {
    const written = mockProject({
      "./eslint.config.js": "export default [];",
      "apps/web/package.json": '{ "devDependencies": { "ultracite": "*" } }',
    });

    await eslint.createWorkspace({ dir: "apps/web", frameworks: ["react"] });

    const contents = written.get("./apps/web/eslint.config.mjs") ?? "";
    expect(contents.split("\n")[0]).toBe(
      "/* eslint-disable import-x/no-relative-packages -- imports the presets and config of the root package */"
    );
    expect(contents).toContain('import root from "../../eslint.config.js";');
  });

  test("adds no directive for a directory of the root package", async () => {
    const written = mockProject({
      "./eslint.config.mjs": "export default [];",
    });

    await eslint.createWorkspace({ dir: "src/legacy", frameworks: ["react"] });

    expect(written.get("./src/legacy/eslint.config.mjs")).toStartWith(
      'import react from "ultracite/eslint/react";'
    );
  });

  test("finds an existing workspace config", () => {
    mockProject({ "./apps/web/eslint.config.ts": "export default [];" });

    expect(eslint.findWorkspaceConfig("apps/web")).toBe(
      "apps/web/eslint.config.ts"
    );
  });
});
