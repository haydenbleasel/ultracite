import { afterEach, describe, expect, mock, test } from "bun:test";
import nodePath from "node:path";

import { format } from "oxfmt";

import oxfmtPreset from "../config/oxfmt/index.mjs";
import { frameworks } from "../src/data/options";
import { oxlintJsPlugins } from "../src/dependencies";
import {
  addMissingOxlintEnv,
  findLoadedJsPlugins,
  lacksCoreEnv,
  oxlint,
  readCoreEnv,
} from "../src/linters/oxlint";
import { mockFileSystem, restoreFileSystemMock } from "./mock-fs";

// Helper to generate the expected oxlint config path
const getOxlintConfigPath = (name: string) => `ultracite/oxlint/${name}`;

// The node:fs/promises every test starts from: no config exists yet.
const defaultFsPromisesMock = () => ({
  access: mock(() => Promise.reject(new Error("ENOENT"))),
  readFile: mock(() => Promise.resolve("")),
  rm: mock(() => Promise.resolve()),
  writeFile: mock(() => Promise.resolve()),
});

mock.module("node:fs/promises", defaultFsPromisesMock);

// mock.module is global and never undone, so each test's file system mocks
// are put back before the next test (or the next test file) runs.
afterEach(() => {
  restoreFileSystemMock();
  mock.module("node:fs/promises", defaultFsPromisesMock);
});

// Every path exists except an .oxlintrc.json, which init would migrate, and
// an oxlint.config.mts, which would sit next to the oxlint.config.ts.
const onlyOxlintConfig = (filePath: string) => {
  if (
    String(filePath).includes("oxlintrc") ||
    String(filePath).endsWith(".mts")
  ) {
    throw new Error("ENOENT");
  }
};

describe("oxlint linter", () => {
  describe("exists", () => {
    test("returns true when oxlint config exists", async () => {
      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mock(() => Promise.resolve()),
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(onlyOxlintConfig),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      const result = await oxlint.exists();
      expect(result).toBe(true);
    });

    test("returns false when no oxlint config exists", async () => {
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

      const result = await oxlint.exists();
      expect(result).toBe(false);
    });
  });

  describe("create", () => {
    test("creates oxlint config file", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      await oxlint.create();

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      // No "type": "module" in package.json, so the config is .mts.
      expect(writeCall[0]).toBe("./oxlint.config.mts");
      const [, content] = writeCall;
      expect(content).toContain('import { defineConfig } from "oxlint"');
      // oxlint carries neither through `extends`, so both are re-declared.
      expect(content).toContain("env: core.env,");
      expect(content).toContain("ignorePatterns: core.ignorePatterns,");
      expect(content).toContain(getOxlintConfigPath("core"));
      expect(content).not.toContain(getOxlintConfigPath("github"));
      expect(content).not.toContain(getOxlintConfigPath("sonarjs"));
    });

    test("creates oxlint config with frameworks", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      await oxlint.create({ frameworks: ["react", "next"] });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain(getOxlintConfigPath("react"));
      expect(content).toContain(getOxlintConfigPath("next"));
    });

    test("adds framework js-plugins add-ons when react-doctor is selected", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      await oxlint.create({
        frameworks: ["react", "next", "tanstack"],
        jsPlugins: ["oxlint-plugin-react-doctor"],
      });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain(
        'import nextJsPlugins from "ultracite/oxlint/next/js-plugins";'
      );
      expect(content).toContain(
        'import tanstackJsPlugins from "ultracite/oxlint/tanstack/js-plugins";'
      );
      expect(content).toContain(
        'const jsPlugins = selectJsPlugins(["react-doctor"]);'
      );
      // The selection takes the full preset's place, ahead of the add-ons.
      expect(content).toMatch(
        /extends: \[[\s\S]*jsPlugins,\s*nextJsPlugins,\s*tanstackJsPlugins,?\s*\]/u
      );
    });

    test("applies jsPluginSettings on the root config when react-doctor is selected", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      await oxlint.create({
        jsPlugins: ["oxlint-plugin-react-doctor"],
      });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      // oxlint does not merge `settings` from extended configs, so the
      // react-doctor settings must be emitted on the root config (#771).
      expect(content).toContain(
        'import { jsPluginSettings, selectJsPlugins } from "ultracite/oxlint/js-plugins";'
      );
      expect(content).toContain("settings: jsPluginSettings,");
    });

    test("wraps a subset selection in selectJsPlugins", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      await oxlint.create({
        jsPlugins: ["eslint-plugin-github", "eslint-plugin-sonarjs"],
      });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain(
        'import { selectJsPlugins } from "ultracite/oxlint/js-plugins";'
      );
      expect(content).toContain(
        'const jsPlugins = selectJsPlugins(["github", "sonarjs"]);'
      );
      expect(content).toContain("extends: [core, jsPlugins],");
      // Knip and similar tools only read `jsPlugins` off the root config, so
      // the selection is hoisted there too (#784).
      expect(content).toContain("jsPlugins: jsPlugins.jsPlugins,");
      // The filtering logic lives inside ultracite, not the generated file,
      // so user-side lint presets (e.g. anti-slop) cannot flag it — see #770.
      expect(content).not.toContain("typeof");
      // Blank lines must separate the imports, the selection, and the config
      // so the file is born compliant with import/newline-after-import.
      expect(content).toContain('";\n\nconst jsPlugins = ');
      expect(content).toContain(");\n\nexport default defineConfig({");
    });

    test("maps TSDoc package selections to their Oxlint plugin aliases", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      await oxlint.create({
        jsPlugins: ["eslint-plugin-jsdoc", "eslint-plugin-tsdoc"],
      });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain(
        'const jsPlugins = selectJsPlugins(["jsdoc-js", "tsdoc"]);'
      );
      expect(content).toContain(
        'import { selectJsPlugins } from "ultracite/oxlint/js-plugins";'
      );
    });

    test("does not hoist jsPlugins without a js-plugins preset", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      await oxlint.create({ jsPlugins: ["anti-slop"] });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).not.toContain("jsPlugins:");
    });

    test("adds the vendored anti-slop preset as a plain extend", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      await oxlint.create({
        jsPlugins: ["anti-slop"],
      });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain(
        'import antiSlop from "ultracite/oxlint/anti-slop";'
      );
      expect(content).toMatch(/extends: \[[\s\S]*antiSlop[\s\S]*\]/u);
      // anti-slop is vendored, not an npm plugin — it must not pull in the
      // selectJsPlugins machinery on its own.
      expect(content).not.toContain("selectJsPlugins");
      expect(content).not.toContain('"ultracite/oxlint/js-plugins"');
    });

    test("combines anti-slop with npm js-plugins", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      await oxlint.create({
        jsPlugins: ["anti-slop", "eslint-plugin-github"],
      });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain(
        'import antiSlop from "ultracite/oxlint/anti-slop";'
      );
      expect(content).toContain('selectJsPlugins(["github"])');
      expect(content).not.toContain('selectJsPlugins(["anti-slop"');
    });

    test("adds the shadcn preset as a plain extend and hoists its jsPlugins", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      await oxlint.create({
        jsPlugins: ["@shadcn/lint"],
      });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain(
        'import shadcn from "ultracite/oxlint/shadcn";'
      );
      expect(content).toContain("extends: [core, shadcn],");
      // The preset declares the @shadcn/lint package itself, so it is
      // re-declared on the root config for dependency analyzers (#784).
      expect(content).toContain("jsPlugins: shadcn.jsPlugins,");
      // @shadcn/lint is not part of the ESLint-parity js-plugins preset.
      expect(content).not.toContain("selectJsPlugins");
      expect(content).not.toContain('"ultracite/oxlint/js-plugins"');
      expect(content).not.toContain("jsPluginSettings");
    });

    test("adds the Drizzle JS-plugin preset after the drizzle preset and hoists its jsPlugins", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      await oxlint.create({
        frameworks: ["drizzle"],
        jsPlugins: ["eslint-plugin-drizzle"],
      });

      const [[, content]] = mockWriteFile.mock.calls;

      expect(content).toContain(
        'import drizzleJsPlugins from "ultracite/oxlint/drizzle/js-plugins";'
      );
      expect(content).toContain("extends: [core, drizzle, drizzleJsPlugins],");
      expect(content).toContain("jsPlugins: drizzleJsPlugins.jsPlugins,");
      expect(content).not.toContain("selectJsPlugins");
    });

    test("adds the landmines preset as a plain extend and hoists its jsPlugins", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      await oxlint.create({
        jsPlugins: ["@interfere/landmines"],
      });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain(
        'import landmines from "ultracite/oxlint/landmines";'
      );
      expect(content).toContain("extends: [core, landmines],");
      // The preset declares the @interfere/landmines plugin itself, so it is
      // re-declared on the root config for dependency analyzers (#784).
      expect(content).toContain("jsPlugins: landmines.jsPlugins,");
      expect(content).not.toContain("selectJsPlugins");
      expect(content).not.toContain('"ultracite/oxlint/js-plugins"');
    });

    test("combines the landmines preset with shadcn, npm js-plugins and anti-slop", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      await oxlint.create({
        jsPlugins: [
          "@interfere/landmines",
          "@shadcn/lint",
          "anti-slop",
          "eslint-plugin-github",
        ],
      });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain('selectJsPlugins(["github"])');
      // anti-slop still comes last, so its core-rule overrides win.
      expect(content).toContain(
        "extends: [core, jsPlugins, shadcn, landmines, antiSlop],"
      );
      expect(content).toContain("...jsPlugins.jsPlugins,");
      expect(content).toContain("...shadcn.jsPlugins,");
      expect(content).toContain("...landmines.jsPlugins,");
    });

    test("combines the shadcn preset with npm js-plugins and anti-slop", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      await oxlint.create({
        jsPlugins: ["@shadcn/lint", "anti-slop", "eslint-plugin-github"],
      });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain(
        'import shadcn from "ultracite/oxlint/shadcn";'
      );
      expect(content).toContain('selectJsPlugins(["github"])');
      expect(content).not.toContain('selectJsPlugins(["shadcn"');
      // The js-plugins selection takes the full preset's place and anti-slop
      // comes last, so its core-rule overrides win.
      expect(content).toContain(
        "extends: [core, jsPlugins, shadcn, antiSlop],"
      );
      expect(content).toContain(
        "jsPlugins: [...jsPlugins.jsPlugins, ...shadcn.jsPlugins],"
      );
    });

    test("does not add framework js-plugins add-ons without react-doctor", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      await oxlint.create({
        frameworks: ["react", "next"],
        jsPlugins: ["eslint-plugin-github", "eslint-plugin-sonarjs"],
      });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).not.toContain("ultracite/oxlint/next/js-plugins");
      expect(content).not.toContain("ultracite/oxlint/tanstack/js-plugins");
    });

    test("does not add framework js-plugins add-ons without the framework", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      await oxlint.create({
        frameworks: ["react"],
        jsPlugins: ["oxlint-plugin-react-doctor"],
      });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).not.toContain("ultracite/oxlint/next/js-plugins");
      expect(content).not.toContain("ultracite/oxlint/tanstack/js-plugins");
    });

    test("creates oxlint config with test framework", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      await oxlint.create({ frameworks: ["vitest"] });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain(getOxlintConfigPath("vitest"));
      expect(content).not.toContain(getOxlintConfigPath("jest"));
    });

    test("creates oxlint config with the turborepo preset", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      await oxlint.create({ frameworks: ["turborepo"] });

      const [[, content]] = mockWriteFile.mock.calls;
      expect(content).toContain(
        'import turborepo from "ultracite/oxlint/turborepo";'
      );
      expect(content).toContain("extends: [core, turborepo],");
    });

    test("creates oxlint config with the vessel preset", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.reject(new Error("ENOENT"))),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      await oxlint.create({ frameworks: ["react", "vessel"] });

      const [[, content]] = mockWriteFile.mock.calls;
      expect(content).toContain(
        'import vessel from "ultracite/oxlint/vessel";'
      );
      expect(content).toContain("extends: [core, react, vessel],");
    });
  });

  describe("update", () => {
    test("updates oxlint config file with existing extends", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      const existingConfig = `import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [
    "some-other-config",
  ],
});
`;

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingConfig)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(onlyOxlintConfig),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await oxlint.update();

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain(getOxlintConfigPath("core"));
      expect(content).not.toContain(getOxlintConfigPath("github"));
      expect(content).not.toContain(getOxlintConfigPath("sonarjs"));
      expect(content).toContain("some-other-config");
    });

    test("updates oxlint config with empty file", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve("")),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(onlyOxlintConfig),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await oxlint.update();

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain(getOxlintConfigPath("core"));
      expect(content).not.toContain(getOxlintConfigPath("github"));
      expect(content).not.toContain(getOxlintConfigPath("sonarjs"));
    });

    test("skips adding ultracite config if already present", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      const existingConfig = `import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [
    "${getOxlintConfigPath("core")}",
  ],
});
`;

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingConfig)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(onlyOxlintConfig),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await oxlint.update();

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;

      // Should only appear once
      const coreMatches = content.match(
        new RegExp(
          getOxlintConfigPath("core").replaceAll(
            /[.*+?^${}()|[\]\\]/gu,
            "\\$&"
          ),
          "gu"
        )
      );

      expect(coreMatches?.length).toBe(1);
    });

    test("adds framework configs during update", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      const existingConfig = `import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [
    "${getOxlintConfigPath("core")}",
  ],
});
`;

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingConfig)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(onlyOxlintConfig),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await oxlint.update({ frameworks: ["react"] });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain(getOxlintConfigPath("react"));
    });

    test("adds test framework configs during update", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      const existingConfig = `import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [
    "${getOxlintConfigPath("core")}",
  ],
});
`;

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingConfig)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(onlyOxlintConfig),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await oxlint.update({ frameworks: ["jest"] });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain(getOxlintConfigPath("jest"));
      expect(content).not.toContain(getOxlintConfigPath("vitest"));
    });

    test("parses JS import statements for ultracite configs", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      const existingConfig = `import { defineConfig } from "oxlint";

import core from "ultracite/oxlint/core";
import react from "ultracite/oxlint/react";

export default defineConfig({
  extends: [
    core,
    react,
  ],
});
`;

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingConfig)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(onlyOxlintConfig),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await oxlint.update({ frameworks: ["next"] });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      // Should preserve existing imports and add next
      expect(content).toContain(getOxlintConfigPath("core"));
      expect(content).not.toContain(getOxlintConfigPath("github"));
      expect(content).not.toContain(getOxlintConfigPath("sonarjs"));
      expect(content).toContain(getOxlintConfigPath("react"));
      expect(content).toContain(getOxlintConfigPath("next"));
    });

    test("does not duplicate js-plugins import when updating a config that already has it", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      const existingConfig = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import next from "ultracite/oxlint/next";
import nextJsPlugins from "ultracite/oxlint/next/js-plugins";
import jsPlugins from "ultracite/oxlint/js-plugins";

export default defineConfig({
  extends: [core, next, nextJsPlugins, jsPlugins],
  ignorePatterns: core.ignorePatterns,
});
`;

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingConfig)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(onlyOxlintConfig),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await oxlint.update({
        frameworks: ["next"],
        jsPlugins: ["oxlint-plugin-react-doctor"],
      });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      // The legacy full-preset default import is migrated to the named
      // selectJsPlugins helper rather than kept alongside it.
      expect(content).not.toContain(
        'import jsPlugins from "ultracite/oxlint/js-plugins";'
      );

      const selectImports = content.match(
        /import \{ jsPluginSettings, selectJsPlugins \} from "ultracite\/oxlint\/js-plugins";/gu
      );

      expect(selectImports?.length).toBe(1);

      const nextAddOnImports = content.match(
        /import nextJsPlugins from "ultracite\/oxlint\/next\/js-plugins";/gu
      );

      expect(nextAddOnImports?.length).toBe(1);
    });

    test("preserves an existing shadcn extend during update and keeps its jsPlugins hoisted", async () => {
      const existingConfig = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import shadcn from "ultracite/oxlint/shadcn";

export default defineConfig({
  extends: [core, shadcn],
  ignorePatterns: core.ignorePatterns,
  jsPlugins: shadcn.jsPlugins,
});
`;

      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingConfig)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(onlyOxlintConfig),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      // No explicit selection: the previously enabled preset must survive.
      await oxlint.update({ frameworks: ["react"] });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(
        content.match(/import shadcn from "ultracite\/oxlint\/shadcn";/gu)
          ?.length
      ).toBe(1);
      expect(content).toContain("extends: [core, react, shadcn],");
      expect(content).toContain("jsPlugins: shadcn.jsPlugins,");
    });

    test("preserves an existing anti-slop extend during update without duplicating it", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      const existingConfig = `import { defineConfig } from "oxlint";
import antiSlop from "ultracite/oxlint/anti-slop";
import core from "ultracite/oxlint/core";

export default defineConfig({
  extends: [core, antiSlop],
  ignorePatterns: core.ignorePatterns,
});
`;

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingConfig)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(onlyOxlintConfig),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      // Re-running with an explicit anti-slop selection (e.g. re-selecting it
      // in the init prompt) must not add the extend a second time.
      await oxlint.update({ jsPlugins: ["anti-slop"] });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;

      const antiSlopImports = content.match(
        /import antiSlop from "ultracite\/oxlint\/anti-slop";/gu
      );

      expect(antiSlopImports?.length).toBe(1);
      const antiSlopExtends = content.match(/antiSlop/gu);
      // One import identifier plus one extends entry.
      expect(antiSlopExtends?.length).toBe(2);
      // The fixture's imports are sorted, as `ultracite fix` leaves them;
      // anti-slop still comes after core (#863).
      expect(content).toContain("extends: [core, antiSlop],");
    });

    test("preserves a legacy inline js-plugins selection during update", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      const existingConfig = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import jsPlugins from "ultracite/oxlint/js-plugins";
const selectedJsPluginNames = new Set(["github","sonarjs"]);
const selectedJsPluginRulePrefixes = new Set(["github","sonarjs"]);

const selectedJsPlugins = {
  ...jsPlugins,
  jsPlugins: jsPlugins.jsPlugins?.filter((plugin) =>
    selectedJsPluginNames.has(typeof plugin === "string" ? plugin : plugin.name)
  ),
};

export default defineConfig({
  extends: [core, selectedJsPlugins],
  ignorePatterns: core.ignorePatterns,
});
`;

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingConfig)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(onlyOxlintConfig),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await oxlint.update();

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain('selectJsPlugins(["github", "sonarjs"])');
      expect(content).not.toContain("selectedJsPluginNames");
      expect(content).not.toContain("typeof");
      // The full preset's import fed only the legacy consts, which are gone.
      expect(content).toContain(
        'import { selectJsPlugins } from "ultracite/oxlint/js-plugins";'
      );
      expect(content).toContain(
        'const jsPlugins = selectJsPlugins(["github", "sonarjs"]);'
      );
    });

    test("hoists jsPlugins when the full js-plugins preset is extended", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      const existingConfig = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import jsPlugins from "ultracite/oxlint/js-plugins";

export default defineConfig({
  extends: [core, jsPlugins],
  ignorePatterns: core.ignorePatterns,
});
`;

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingConfig)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(onlyOxlintConfig),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await oxlint.update();

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain(
        'import jsPlugins, { jsPluginSettings } from "ultracite/oxlint/js-plugins";'
      );
      expect(content).toContain("extends: [core, jsPlugins],");
      expect(content).toContain("jsPlugins: jsPlugins.jsPlugins,");
      // The full preset includes react-doctor, so its settings must be
      // applied on the root config (#771).
      expect(content).toContain("settings: jsPluginSettings,");
      expect(content).not.toContain("selectJsPlugins");
    });

    test("recognises a default-plus-named js-plugins import during update", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      // The documented manual form. Previously the import parser only
      // matched `import x from`, so the preset was silently dropped from
      // extends on update.
      const existingConfig = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import next from "ultracite/oxlint/next";
import jsPlugins, { jsPluginSettings } from "ultracite/oxlint/js-plugins";
import nextJsPlugins from "ultracite/oxlint/next/js-plugins";

export default defineConfig({
  extends: [core, next, jsPlugins, nextJsPlugins],
  ignorePatterns: core.ignorePatterns,
  settings: jsPluginSettings,
});
`;

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingConfig)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(onlyOxlintConfig),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await oxlint.update();

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain(
        'import jsPlugins, { jsPluginSettings } from "ultracite/oxlint/js-plugins";'
      );
      expect(content).toContain(
        'import nextJsPlugins from "ultracite/oxlint/next/js-plugins";'
      );
      expect(content).toContain(
        "extends: [core, next, jsPlugins, nextJsPlugins],"
      );
      expect(content).toContain("jsPlugins: jsPlugins.jsPlugins,");
      expect(content).toContain("settings: jsPluginSettings,");
      expect(content).not.toContain("selectJsPlugins");
    });

    test("adds a selection on top of the full js-plugins preset", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      const existingConfig = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import jsPlugins, { jsPluginSettings } from "ultracite/oxlint/js-plugins";

export default defineConfig({
  extends: [core, jsPlugins],
  ignorePatterns: core.ignorePatterns,
  jsPlugins: jsPlugins.jsPlugins,
  settings: jsPluginSettings,
});
`;

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingConfig)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(onlyOxlintConfig),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await oxlint.update({
        jsPlugins: ["eslint-plugin-tsdoc", "eslint-plugin-jsdoc"],
      });

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      // The preset's plugins and react-doctor's settings survive the new
      // selection instead of being replaced by it.
      expect(content).toContain(`const jsPlugins = selectJsPlugins([
  "github",
  "sonarjs",
  "react-doctor",
  "tsdoc",
  "jsdoc-js",
]);`);
      expect(content).toContain("settings: jsPluginSettings,");
    });

    test("preserves a selectJsPlugins selection during update", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      const existingConfig = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import { selectJsPlugins } from "ultracite/oxlint/js-plugins";

export default defineConfig({
  extends: [core, selectJsPlugins(["react-doctor", "jsdoc-js", "tsdoc"])],
  ignorePatterns: core.ignorePatterns,
});
`;

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingConfig)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(onlyOxlintConfig),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await oxlint.update();

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain(
        'selectJsPlugins(["react-doctor", "jsdoc-js", "tsdoc"])'
      );
    });

    test("preserves a selection reformatted across multiple lines", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      const existingConfig = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import { selectJsPlugins } from "ultracite/oxlint/js-plugins";

export default defineConfig({
  extends: [
    core,
    selectJsPlugins([
      "github",
      "sonarjs",
      "react-doctor",
    ]),
  ],
  ignorePatterns: core.ignorePatterns,
});
`;

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingConfig)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(onlyOxlintConfig),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await oxlint.update();

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain(
        'selectJsPlugins(["github", "sonarjs", "react-doctor"])'
      );
    });

    test("keeps unrelated statements in a config without Ultracite presets", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      const existingConfig = `// This config references ultracite/oxlint but has no valid imports or extends
const config = "ultracite/oxlint";
export default {};
`;

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingConfig)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(onlyOxlintConfig),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await oxlint.update();

      const [[, content]] = mockWriteFile.mock.calls;
      expect(content).toContain('const config = "ultracite/oxlint";');
      expect(content).toContain(
        `import core from "${getOxlintConfigPath("core")}";`
      );
    });

    test("adds ignorePatterns when migrating old config", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      const existingConfig = `import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [
    "${getOxlintConfigPath("core")}",
  ],
});
`;

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingConfig)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(onlyOxlintConfig),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await oxlint.update();

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain("ignorePatterns: core.ignorePatterns,");
    });

    test("handles config without extends array", async () => {
      const mockWriteFile = mock((_path: string, _content: string) =>
        Promise.resolve()
      );

      const existingConfig = `import { defineConfig } from "oxlint";

export default defineConfig({});
`;

      mock.module("node:fs/promises", () => ({
        access: mock(() => Promise.resolve()),
        readFile: mock(() => Promise.resolve(existingConfig)),
        writeFile: mockWriteFile,
      }));

      mock.module("node:fs", () => ({
        accessSync: mock(onlyOxlintConfig),
        existsSync: mock(() => false),
        readFileSync: mock(() => "{}"),
      }));

      await oxlint.update();

      expect(mockWriteFile).toHaveBeenCalled();
      const [writeCall] = mockWriteFile.mock.calls;
      const [, content] = writeCall;
      expect(content).toContain(getOxlintConfigPath("core"));
      expect(content).not.toContain(getOxlintConfigPath("github"));
      expect(content).not.toContain(getOxlintConfigPath("sonarjs"));
    });
  });
});

// A project whose files are given as path → contents; every other path is
// missing. Returns the mocks that record what update wrote and removed.
const mockProject = (files: Record<string, string>) => {
  const writeFile = mock((_path: string, _content: string) =>
    Promise.resolve()
  );

  const rm = mock((_path: string) => Promise.resolve());
  const warn = mock((_message: string) => {});
  const info = mock((_message: string) => {});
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
  mockFileSystem(files);
  mock.module("@clack/prompts", () => ({
    log: { error: mock(), info, success: mock(), warn },
  }));

  return { info, rm, warn, writeFile };
};

// The project files init writes for several jsPlugins sources. Updates must
// recognise the combined jsPlugins value it generates, or they keep it as a
// user override.
const createCombinedJsPluginsConfig = async () => {
  const created = mockProject({});
  await oxlint.create({
    jsPlugins: ["@shadcn/lint", "eslint-plugin-github"],
  });
  const [[configPath, content]] = created.writeFile.mock.calls;

  return { [configPath]: content };
};

// What update writes for an oxlint.config.ts when it adds the vitest preset.
const updateWithVitest = async (config: string) => {
  const project = mockProject({ "./oxlint.config.ts": config });

  await oxlint.update({ frameworks: ["vitest"] });

  const [[, written]] = project.writeFile.mock.calls;

  return written;
};

describe("oxlint update keeps user content", () => {
  // The parser's positions used to be read as positions in the file, which
  // they aren't once it has Windows line endings or tabs: update wrote back
  // text cut from the wrong places.
  test("carries a config over intact whatever its line endings and indentation", async () => {
    const config = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import react from "ultracite/oxlint/react";
import effect from "@effect/tsgo/oxlint"; // Effect diagnostics

const localRules = { "no-console": "off" };

export default defineConfig({
  extends: [core, react, effect],
  // generated code lives in generated/
  ignorePatterns: [...core.ignorePatterns, "generated/**"],
  rules: {
    ...localRules,
    "eqeqeq": "off",
  },
});
`;

    const expected = await updateWithVitest(config);
    const windows = await updateWithVitest(config.replaceAll("\n", "\r\n"));

    const tabs = await updateWithVitest(
      config.replaceAll("\n    ", "\n\t\t").replaceAll("\n  ", "\n\t")
    );

    expect(expected).toContain('    "eqeqeq": "off",\n  },\n});\n');
    expect(windows).toContain("rules: {\r\n    ...localRules,\r\n");
    expect(windows.replaceAll("\r", "")).toBe(expected);
    expect(tabs).toContain("rules: {\n\t\t...localRules,\n");
    expect(tabs.replaceAll("\t", "  ")).toBe(expected);
  });

  test("carries over custom rules, extends, imports and comments", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import react from "ultracite/oxlint/react";
import effect from "@effect/tsgo/oxlint"; // Effect diagnostics

const localRules = { "no-console": "off" };

export default defineConfig({
  extends: [core, react, effect],
  // generated code lives in generated/
  ignorePatterns: [...core.ignorePatterns, "generated/**"],
  rules: {
    ...localRules,
    "eqeqeq": "off",
  },
});
`,
    });

    await oxlint.update({ frameworks: ["vitest"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'import effect from "@effect/tsgo/oxlint"; // Effect diagnostics'
    );
    expect(content).toContain('const localRules = { "no-console": "off" };');
    expect(content).toContain("  extends: [core, react, vitest, effect],");
    expect(content).toContain("// generated code lives in generated/");
    expect(content).toContain(
      'ignorePatterns: [...core.ignorePatterns, "generated/**"],'
    );
    expect(content).not.toContain("ignorePatterns: core.ignorePatterns");
    expect(content).toContain('"eqeqeq": "off",');
    expect(project.warn).not.toHaveBeenCalled();
  });

  test("keeps every comment on a rerun", async () => {
    const configPath = "./oxlint.config.ts";

    const config = `// @ts-check
import { defineConfig } from "oxlint"; // the tool
// the preset
import core from "ultracite/oxlint/core";
import { jsPluginSettings, selectJsPlugins } from "ultracite/oxlint/js-plugins"; // slow
import react from "ultracite/oxlint/react"; // the framework

// only the one we need
const jsPlugins = selectJsPlugins(["react-doctor"]); // see #12

// the config
export default defineConfig({
  env: core.env,
  extends: [
    core,
    react,
    jsPlugins,
    // vue,
  ],
  ignorePatterns: core.ignorePatterns,
  jsPlugins: jsPlugins.jsPlugins,
  settings: jsPluginSettings,
});
// the end
`;

    const project = mockProject({ [configPath]: config });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(config);
  });

  test("leaves a config it can't parse unchanged", async () => {
    const project = mockProject({
      "./oxlint.config.ts": "export default defineConfig({ extends: [core,",
    });

    await oxlint.update();

    expect(project.writeFile).not.toHaveBeenCalled();
    expect(project.warn).toHaveBeenCalled();
  });

  test("migrates .oxlintrc.json into the TS config and removes it", async () => {
    const project = mockProject({
      "./.oxlintrc.json": `{
  // from oxlint --init
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "extends": ["./node_modules/ultracite/config/oxlint/react/.oxlintrc.json", "./base.json"],
  "ignorePatterns": ["vendor/**"],
  "rules": { "no-console": "off" },
  "settings": { "react": { "version": "19" } },
  "env": { "builtin": true },
}`,
    });

    expect(oxlint.exists()).toBe(true);
    await oxlint.update();

    const [[writtenPath, content]] = project.writeFile.mock.calls;
    expect(writtenPath).toBe("./oxlint.config.mts");
    expect(content).toContain('import react from "ultracite/oxlint/react";');
    expect(content).toContain("...core.ignorePatterns,");
    expect(content).toContain('"vendor/**",');
    expect(content).toContain('rules: {\n    "no-console": "off"\n  },');
    expect(content).toContain("settings: {");
    expect(content).toContain('"version": "19"');
    expect(content).toContain("env: {");
    expect(content).not.toContain("$schema");
    expect(project.rm.mock.calls.map(([filePath]) => filePath)).toEqual([
      "./.oxlintrc.json",
    ]);
    expect(project.warn.mock.calls.at(-1)?.[0]).toContain("./base.json");
  });

  test("migrates the .oxlintrc.jsonc form too", async () => {
    const project = mockProject({
      "./.oxlintrc.jsonc": `{
  // mine
  "rules": { "no-console": "off" },
}`,
    });

    expect(oxlint.exists()).toBe(true);
    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain('rules: {\n    "no-console": "off"\n  },');
    expect(project.rm.mock.calls.map(([filePath]) => filePath)).toEqual([
      "./.oxlintrc.jsonc",
    ]);
    expect(project.info.mock.calls.at(-1)?.[0]).toContain(".oxlintrc.jsonc");
  });

  test("merges .oxlintrc.json settings with the react-doctor settings", async () => {
    const project = mockProject({
      "./.oxlintrc.json": '{ "settings": { "next": { "rootDir": "app" } } }',
    });

    await oxlint.update({ jsPlugins: ["oxlint-plugin-react-doctor"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain("settings: {\n    ...jsPluginSettings,");
    expect(content).toContain('"rootDir": "app"');
  });

  test("keeps oxlint.config.ts settings over .oxlintrc.json when both exist", async () => {
    const project = mockProject({
      "./.oxlintrc.json":
        '{ "rules": { "eqeqeq": "error" }, "env": { "node": true } }',
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

export default defineConfig({
  extends: [core],
  ignorePatterns: core.ignorePatterns,
  rules: { "eqeqeq": "off" },
});
`,
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain('rules: { "eqeqeq": "off" },');
    expect(content).not.toContain('"eqeqeq": "error"');
    expect(content).toContain(
      "env: {\n    ...core.env,\n    node: true,\n  },"
    );
    expect(project.rm).toHaveBeenCalled();
  });

  test.each([
    '"rules": { "eqeqeq": "off" },',
    '// ours\n  rules: { "eqeqeq": "off" },',
  ])(
    "keeps a quoted or commented oxlint.config.ts key over .oxlintrc.json",
    async (rules) => {
      const project = mockProject({
        "./.oxlintrc.json": '{ "rules": { "eqeqeq": "error" } }',
        "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

export default defineConfig({
  extends: [core],
  ignorePatterns: core.ignorePatterns,
  ${rules}
});
`,
      });

      await oxlint.update();

      const [[, content]] = project.writeFile.mock.calls;
      expect(content).toContain(rules);
      expect(content).not.toContain('"eqeqeq": "error"');
    }
  );

  test("regenerates a combined jsPlugins value when the selection shrinks", async () => {
    const project = mockProject(await createCombinedJsPluginsConfig());

    await oxlint.update({ jsPlugins: ["@shadcn/lint"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain("jsPlugins: shadcn.jsPlugins,");
    expect(content).not.toContain("selectJsPlugins");
    expect(content).not.toContain("jsPlugins.jsPlugins");
  });

  test("adds .oxlintrc.json jsPlugins to a combined jsPlugins value", async () => {
    const project = mockProject({
      ...(await createCombinedJsPluginsConfig()),
      "./.oxlintrc.json": '{ "jsPlugins": ["eslint-plugin-foo"] }',
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'jsPlugins: [\n    ...jsPlugins.jsPlugins,\n    ...shadcn.jsPlugins,\n    "eslint-plugin-foo",\n  ],'
    );
    expect(project.rm).toHaveBeenCalled();
  });

  test("leaves everything unchanged when .oxlintrc.json can't be parsed", async () => {
    const project = mockProject({ "./.oxlintrc.json": '{ "rules": ' });

    await oxlint.update();

    expect(project.writeFile).not.toHaveBeenCalled();
    expect(project.rm).not.toHaveBeenCalled();
    expect(project.warn.mock.calls[0]?.[0]).toContain(".oxlintrc.json");
  });

  test("keeps the name a preset is imported under", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import ultraciteCore from "ultracite/oxlint/core";

export default defineConfig({
  env: ultraciteCore.env,
  extends: [ultraciteCore],
  ignorePatterns: [...ultraciteCore.ignorePatterns, "generated/**"],
});
`,
    });

    await oxlint.update({ frameworks: ["react"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'import ultraciteCore from "ultracite/oxlint/core";'
    );
    expect(content).not.toContain("import core from");
    expect(content).toContain("env: ultraciteCore.env,");
    expect(content).toContain("extends: [ultraciteCore, react],");
    expect(content).toContain(
      'ignorePatterns: [...ultraciteCore.ignorePatterns, "generated/**"],'
    );
  });

  test("leaves a preset that is imported but not extended out of extends", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import antiSlop from "ultracite/oxlint/anti-slop";
import core from "ultracite/oxlint/core";

export default defineConfig({
  env: core.env,
  extends: [core],
  ignorePatterns: core.ignorePatterns,
  rules: { ...antiSlop.rules },
});
`,
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'import antiSlop from "ultracite/oxlint/anti-slop";'
    );
    expect(content).toContain("extends: [core],");
    expect(content).toContain("rules: { ...antiSlop.rules },");
  });

  test("leaves a config that imports a preset as a namespace unchanged", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import * as core from "ultracite/oxlint/core";

export default defineConfig({
  extends: [core.default],
  ignorePatterns: core.default.ignorePatterns,
});
`,
    });

    await oxlint.update();

    expect(project.writeFile).not.toHaveBeenCalled();
    expect(project.warn.mock.calls[0]?.[0]).toContain("import * as core");
  });

  test("migrates .oxlintrc.json onto the name core is imported under", async () => {
    const project = mockProject({
      "./.oxlintrc.json":
        '{ "env": { "node": true }, "ignorePatterns": ["dist/**"] }',
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import ultraciteCore from "ultracite/oxlint/core";

export default defineConfig({
  env: ultraciteCore.env,
  extends: [ultraciteCore],
  ignorePatterns: ultraciteCore.ignorePatterns,
});
`,
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain("...ultraciteCore.env,");
    expect(content).toContain("...ultraciteCore.ignorePatterns,");
    expect(content).not.toMatch(/\bcore\./u);
  });

  test("keeps an imported full js-plugins preset next to a new selection", async () => {
    const githubRules = `// The full preset's github rules, without extending the whole preset.
const githubRules = Object.fromEntries(
  Object.entries(jsPlugins.rules ?? {}).filter(([rule]) =>
    rule.startsWith("github/")
  )
);`;

    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import jsPlugins from "ultracite/oxlint/js-plugins";

${githubRules}

export default defineConfig({
  env: core.env,
  extends: [core],
  ignorePatterns: core.ignorePatterns,
  rules: githubRules,
});
`,
    });

    await oxlint.update({ jsPlugins: ["eslint-plugin-github"] });

    const [[configPath, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'import jsPlugins, { selectJsPlugins } from "ultracite/oxlint/js-plugins";'
    );
    expect(content).toContain(githubRules);
    // The project's binding keeps `jsPlugins`, so the selection takes
    // another name.
    expect(content).toContain(
      'const ultraciteJsPlugins = selectJsPlugins(["github"]);'
    );
    expect(content).toContain("extends: [core, ultraciteJsPlugins],");
    expect(content).toContain("jsPlugins: ultraciteJsPlugins.jsPlugins,");

    const rerun = mockProject({ [configPath]: content });

    await oxlint.update();

    const [[, rerunContent]] = rerun.writeFile.mock.calls;
    expect(rerunContent).toBe(content);
  });

  test("keeps an extended full js-plugins preset the project's code uses", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import fullPlugins, { jsPluginSettings } from "ultracite/oxlint/js-plugins";

export default defineConfig({
  env: core.env,
  extends: [core, fullPlugins],
  ignorePatterns: core.ignorePatterns,
  jsPlugins: fullPlugins.jsPlugins,
  rules: { ...fullPlugins.rules },
  settings: jsPluginSettings,
});
`,
    });

    await oxlint.update({ jsPlugins: ["eslint-plugin-jsdoc"] });

    const [[configPath, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'import fullPlugins, { jsPluginSettings, selectJsPlugins } from "ultracite/oxlint/js-plugins";'
    );
    expect(content).toContain("const jsPlugins = selectJsPlugins([");
    expect(content).toContain("extends: [core, jsPlugins],");
    expect(content).toContain("rules: { ...fullPlugins.rules },");

    const rerun = mockProject({ [configPath]: content });

    await oxlint.update();

    const [[, rerunContent]] = rerun.writeFile.mock.calls;
    expect(rerunContent).toBe(content);
  });

  test("drops an extended full js-plugins preset a new selection replaces", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import fullPlugins, { jsPluginSettings } from "ultracite/oxlint/js-plugins";

export default defineConfig({
  env: core.env,
  extends: [core, fullPlugins],
  ignorePatterns: core.ignorePatterns,
  jsPlugins: fullPlugins.jsPlugins,
  settings: jsPluginSettings,
});
`,
    });

    await oxlint.update({ jsPlugins: ["eslint-plugin-jsdoc"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'import { jsPluginSettings, selectJsPlugins } from "ultracite/oxlint/js-plugins";'
    );
    expect(content).not.toContain("fullPlugins");
  });

  test("doesn't count property keys, comments or strings as uses of a preset", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import jsPlugins, { jsPluginSettings } from "ultracite/oxlint/js-plugins";

export default defineConfig({
  env: core.env,
  extends: [core, jsPlugins],
  ignorePatterns: core.ignorePatterns,
  // Loaded next to jsPlugins and selectJsPlugins.
  jsPlugins: ["./local-plugin.js", "jsPlugins"],
  settings: jsPluginSettings,
});
`,
    });

    await oxlint.update({ jsPlugins: ["eslint-plugin-jsdoc"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'import { jsPluginSettings, selectJsPlugins } from "ultracite/oxlint/js-plugins";'
    );
    expect(content).toContain("const jsPlugins = selectJsPlugins([");
    expect(content).toContain('jsPlugins: ["./local-plugin.js", "jsPlugins"],');
    expect(content).not.toContain("ultraciteJsPlugins");
  });

  test("doesn't keep a replaced preset's import for a parameter with its name", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import fullPlugins, { jsPluginSettings } from "ultracite/oxlint/js-plugins";

const off = (names) => Object.fromEntries(names.map((fullPlugins) => [fullPlugins, "off"]));

export default defineConfig({
  env: core.env,
  extends: [core, fullPlugins],
  ignorePatterns: core.ignorePatterns,
  jsPlugins: fullPlugins.jsPlugins,
  rules: off(["github/no-then"]),
  settings: jsPluginSettings,
});
`,
    });

    await oxlint.update({ jsPlugins: ["eslint-plugin-jsdoc"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'import { jsPluginSettings, selectJsPlugins } from "ultracite/oxlint/js-plugins";'
    );
    expect(content).not.toContain("import fullPlugins");
  });

  test("doesn't select a plugin that's commented out", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import { selectJsPlugins } from "ultracite/oxlint/js-plugins";

const jsPlugins = selectJsPlugins([
  "github",
  // "sonarjs",
]);

export default defineConfig({
  env: core.env,
  extends: [core, jsPlugins],
  ignorePatterns: core.ignorePatterns,
  jsPlugins: jsPlugins.jsPlugins,
});
`,
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain('const jsPlugins = selectJsPlugins(["github"]);');
  });

  test("doesn't import a helper a comment names", async () => {
    const config = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import { selectJsPlugins } from "ultracite/oxlint/js-plugins";

const jsPlugins = selectJsPlugins(["github"]);

export default defineConfig({
  env: core.env,
  extends: [core, jsPlugins],
  ignorePatterns: core.ignorePatterns,
  jsPlugins: jsPlugins.jsPlugins,
  // No jsPluginSettings without react-doctor.
  rules: { "github/no-then": "off" },
});
`;

    const project = mockProject({ "./oxlint.config.ts": config });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(config);
  });

  test("keeps the full preset an older release's selection spread when the project's code uses it", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import jsPlugins from "ultracite/oxlint/js-plugins";
const selectedJsPluginNames = new Set(["github"]);

const selectedJsPlugins = {
  ...jsPlugins,
  jsPlugins: jsPlugins.jsPlugins?.filter((plugin) =>
    selectedJsPluginNames.has(typeof plugin === "string" ? plugin : plugin.name)
  ),
};

export default defineConfig({
  extends: [core, selectedJsPlugins],
  ignorePatterns: core.ignorePatterns,
  rules: { ...jsPlugins.rules },
});
`,
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'import jsPlugins, { selectJsPlugins } from "ultracite/oxlint/js-plugins";'
    );
    expect(content).toContain(
      'const ultraciteJsPlugins = selectJsPlugins(["github"]);'
    );
    expect(content).toContain("rules: { ...jsPlugins.rules },");
  });

  // What each selects is only known once the config loads, so init can't
  // write it again and has to keep the code.
  test.each([
    ["a ternary", 'process.env.CI ? ["github", "react-doctor"] : ["github"]'],
    ["a variable", "names"],
    ["a spread", '[...names, "react-doctor"]'],
    ["an `as const`", '["github", "react-doctor"] as const'],
  ])("keeps a selection made with %s as written", async (_case, argument) => {
    const config = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import { jsPluginSettings, selectJsPlugins } from "ultracite/oxlint/js-plugins";

const names = ["github", "react-doctor"];

const jsPlugins = selectJsPlugins(${argument});

export default defineConfig({
  env: core.env,
  extends: [core, jsPlugins],
  ignorePatterns: core.ignorePatterns,
  jsPlugins: jsPlugins.jsPlugins,
  settings: jsPluginSettings,
});
`;

    const project = mockProject({ "./oxlint.config.ts": config });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(config);
    expect(findLoadedJsPlugins(config)).toEqual([
      "eslint-plugin-github",
      "oxlint-plugin-react-doctor",
    ]);
  });

  test("adds a requested plugin beside a selection of the project's own", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import { selectJsPlugins } from "ultracite/oxlint/js-plugins";

const names = ["github"];
const jsPlugins = selectJsPlugins(names);

export default defineConfig({
  extends: [core, jsPlugins],
});
`,
    });

    await oxlint.update({ jsPlugins: ["eslint-plugin-tsdoc"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain("const jsPlugins = selectJsPlugins(names);");
    expect(content).toContain(
      'const ultraciteJsPlugins = selectJsPlugins(["tsdoc"]);'
    );
    expect(content).toContain(
      "extends: [core, ultraciteJsPlugins, jsPlugins],"
    );
  });

  test.each([
    ["written into extends", "", 'selectJsPlugins(["github"])'],
    [
      "under a name of its own",
      'const picked = selectJsPlugins(["github"]);\n',
      "picked",
    ],
  ])("doesn't copy a selection %s", async (_case, statement, entry) => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import { selectJsPlugins } from "ultracite/oxlint/js-plugins";

${statement}
export default defineConfig({
  extends: [core, ${entry}],
});
`,
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content?.match(/selectJsPlugins\(/gu)).toHaveLength(1);
  });

  test("keeps a jsPlugins const the project's own selectJsPlugins declares", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

import { selectJsPlugins } from "./oxlint.plugins.ts";

const jsPlugins = selectJsPlugins(["custom"]);

export default defineConfig({
  env: core.env,
  extends: [core, jsPlugins],
  ignorePatterns: core.ignorePatterns,
});
`,
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'import { selectJsPlugins } from "./oxlint.plugins.ts";'
    );
    expect(content).toContain('const jsPlugins = selectJsPlugins(["custom"]);');
    expect(content).toContain("  extends: [core, jsPlugins],");
    expect(content).not.toContain("ultracite/oxlint/js-plugins");
  });

  test("keeps a jsPlugins list that comes from the project's own config", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

import shared from "./oxlint.shared.ts";

export default defineConfig({
  env: core.env,
  extends: [core],
  ignorePatterns: core.ignorePatterns,
  jsPlugins: shared.jsPlugins,
  rules: { "acme/no-foo": "error" },
});
`,
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain("  jsPlugins: shared.jsPlugins,\n");
  });

  test("gives a preset another name when the project's code uses its own", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

import react from "./oxlint.react.ts";

export default defineConfig({
  env: core.env,
  extends: [core, react],
  ignorePatterns: core.ignorePatterns,
});
`,
    });

    await oxlint.update({ frameworks: ["react"] });

    const [[configPath, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'import ultraciteReact from "ultracite/oxlint/react";'
    );
    expect(content).toContain('import react from "./oxlint.react.ts";');
    expect(content).toContain("  extends: [core, ultraciteReact, react],");

    const rerun = mockProject({ [configPath]: content });

    await oxlint.update({ frameworks: ["react"] });

    const [[, rerunContent]] = rerun.writeFile.mock.calls;
    expect(rerunContent).toBe(content);
  });

  test("doesn't reuse the name another preset is imported under", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import react from "ultracite/oxlint/core";

export default defineConfig({
  env: react.env,
  extends: [react],
  ignorePatterns: react.ignorePatterns,
});
`,
    });

    await oxlint.update({ frameworks: ["react"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain('import react from "ultracite/oxlint/core";');
    expect(content).toContain(
      'import ultraciteReact from "ultracite/oxlint/react";'
    );
    expect(content).toContain("extends: [react, ultraciteReact],");
  });

  test("keeps the project's own extend named like a legacy selection", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

import selectedJsPlugins from "./oxlint.plugins.ts";

export default defineConfig({
  env: core.env,
  extends: [core, selectedJsPlugins],
  ignorePatterns: core.ignorePatterns,
});
`,
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'import selectedJsPlugins from "./oxlint.plugins.ts";'
    );
    expect(content).toContain("  extends: [core, selectedJsPlugins],");
  });

  test("keeps a const of the project's own named like a legacy selection", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

import shared from "./oxlint.shared.ts";

const selectedJsPlugins = shared.plugins;

export default defineConfig({
  env: core.env,
  extends: [core, selectedJsPlugins],
  ignorePatterns: core.ignorePatterns,
});
`,
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain("const selectedJsPlugins = shared.plugins;");
    expect(content).toContain("  extends: [core, selectedJsPlugins],");
  });

  test("keeps a second import of a preset under its own name", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import base from "ultracite/oxlint/core";

export default defineConfig({
  env: core.env,
  extends: [core],
  ignorePatterns: core.ignorePatterns,
  rules: { ...base.rules },
});
`,
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain('import core from "ultracite/oxlint/core";');
    expect(content).toContain('import base from "ultracite/oxlint/core";');
    expect(content).toContain("extends: [core],");
    expect(content).toContain("rules: { ...base.rules },");
  });

  // A selectJsPlugins helper of the project's own, not Ultracite's.
  const ownSelectJsPluginsConfig = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

import { selectJsPlugins } from "./oxlint.helpers.ts";

const jsPlugins = selectJsPlugins(["github"]);

export default defineConfig({
  env: core.env,
  extends: [core, jsPlugins],
  ignorePatterns: core.ignorePatterns,
});
`;

  test("doesn't read a selectJsPlugins of the project's own as a selection", async () => {
    const project = mockProject({
      "./oxlint.config.ts": ownSelectJsPluginsConfig,
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'import { selectJsPlugins } from "./oxlint.helpers.ts";'
    );
    expect(content).toContain('const jsPlugins = selectJsPlugins(["github"]);');
    expect(content).toContain("  extends: [core, jsPlugins],");
    expect(content).not.toContain("ultracite/oxlint/js-plugins");
  });

  test("leaves a config unchanged when it declares a name the Ultracite config needs", async () => {
    const project = mockProject({
      "./oxlint.config.ts": ownSelectJsPluginsConfig,
    });

    await oxlint.update({ jsPlugins: ["eslint-plugin-github"] });

    expect(project.writeFile).not.toHaveBeenCalled();
    expect(project.warn.mock.calls[0]?.[0]).toContain(
      "declares its own `selectJsPlugins`"
    );
  });

  test("leaves a config unchanged when it spreads in an object ahead of what it writes", async () => {
    // init writes `extends` ahead of what it carries over, so the spread
    // would come after it and override it.
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

import shared from "./oxlint.shared.ts";

export default defineConfig({
  ...shared,
  extends: [core],
});
`,
    });

    await expect(oxlint.update({ frameworks: ["react"] })).resolves.toBe(false);
    expect(project.writeFile).not.toHaveBeenCalled();
    expect(project.warn.mock.calls[0]?.[0]).toContain(
      "has `...shared` ahead of `extends`"
    );
  });

  test("adds core's ignorePatterns and env to the ones a config had before Ultracite", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";

export default defineConfig({
  env: { node: true },
  // Written by the API client generator
  ignorePatterns: ["src/client/**"],
});
`,
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(`import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

export default defineConfig({
  env: { ...core.env, node: true },
  extends: [core],
  // Written by the API client generator
  ignorePatterns: [...core.ignorePatterns, "src/client/**"],
});
`);
  });

  test("leaves the ignorePatterns of a config that extends core as written", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

export default defineConfig({
  env: core.env,
  extends: [core],
  ignorePatterns: ["**/node_modules", "src/client/**"],
});
`,
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      '  ignorePatterns: ["**/node_modules", "src/client/**"],'
    );
  });

  test("keeps the env of a `core` that isn't the core preset", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";

import shared from "./oxlint.shared.ts";

const core = shared.core;

export default defineConfig({
  env: core.env,
  extends: [shared],
});
`,
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'import ultraciteCore from "ultracite/oxlint/core";'
    );
    expect(content).toContain("env: { ...ultraciteCore.env, ...core.env },");
  });

  test("keeps the js-plugins helpers the project's own code uses", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import jsPlugins, { jsPluginSettings } from "ultracite/oxlint/js-plugins";

export default defineConfig({
  env: core.env,
  extends: [core],
  ignorePatterns: core.ignorePatterns,
  settings: { ...jsPluginSettings },
});
`,
    });

    await oxlint.update();

    const [[configPath, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'import jsPlugins, { jsPluginSettings } from "ultracite/oxlint/js-plugins";'
    );
    expect(content).toContain("settings: { ...jsPluginSettings },");

    const rerun = mockProject({ [configPath]: content });

    await oxlint.update();

    const [[, rerunContent]] = rerun.writeFile.mock.calls;
    expect(rerunContent).toBe(content);
  });
});

const importSource = (line: string) => line.slice(line.lastIndexOf(" from "));

// What `ultracite fix` does to a config's imports: sorts them by source.
const sortImports = (content: string): string => {
  const lines = content.split("\n");
  const importCount = lines.findIndex((line) => !line.startsWith("import "));

  const sorted = lines
    .slice(0, importCount)
    .toSorted((left, right) =>
      importSource(left).localeCompare(importSource(right))
    );

  return [...sorted, ...lines.slice(importCount)].join("\n");
};

describe("oxlint preset order", () => {
  // A config init wrote, once `ultracite fix` has sorted its imports.
  const sortedConfig = `import { defineConfig } from "oxlint";
import antiSlop from "ultracite/oxlint/anti-slop";
import astro from "ultracite/oxlint/astro";
import core from "ultracite/oxlint/core";

export default defineConfig({
  env: core.env,
  extends: [core, astro, antiSlop],
  ignorePatterns: core.ignorePatterns,
});
`;

  test("follows extends rather than the sorted imports on update (#863)", async () => {
    const project = mockProject({ "./oxlint.config.ts": sortedConfig });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain("extends: [core, astro, antiSlop],");
    expect(project.info).not.toHaveBeenCalled();
  });

  test("keeps anti-slop last when it is selected again", async () => {
    const project = mockProject({ "./oxlint.config.ts": sortedConfig });

    await oxlint.update({ jsPlugins: ["anti-slop"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain("extends: [core, astro, antiSlop],");
    expect(project.info).not.toHaveBeenCalled();
  });

  test("puts presets that are out of order back in order, and says so", async () => {
    const project = mockProject({
      "./oxlint.config.ts": sortedConfig.replace(
        "extends: [core, astro, antiSlop],",
        "extends: [antiSlop, astro, core],"
      ),
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain("extends: [core, astro, antiSlop],");
    expect(project.info.mock.calls[0]?.[0]).toContain(
      "to [core, astro, antiSlop]"
    );
  });

  test("leaves its own config unchanged once the imports are sorted", async () => {
    const created = mockProject({});

    await oxlint.create({
      frameworks: ["react", "next"],
      jsPlugins: ["oxlint-plugin-react-doctor", "anti-slop"],
    });

    const [[configPath, content]] = created.writeFile.mock.calls;
    const project = mockProject({ [configPath]: sortImports(content) });

    await oxlint.update();

    const [[, updated]] = project.writeFile.mock.calls;
    expect(updated).toBe(content);
    expect(project.info).not.toHaveBeenCalled();
  });

  test("keeps the project's own extends entries where they were", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import effect from "@effect/tsgo/oxlint";
import core from "ultracite/oxlint/core";
import react from "ultracite/oxlint/react";

import base from "./oxlint.base.ts";
import local from "./oxlint.local.ts";

export default defineConfig({
  env: core.env,
  extends: [base, core, effect, react, local],
  ignorePatterns: core.ignorePatterns,
});
`,
    });

    await oxlint.update({ frameworks: ["next"], jsPlugins: ["anti-slop"] });

    const [[, content]] = project.writeFile.mock.calls;
    // base stays under the presets and local over them; effect stays right
    // after core.
    expect(content).toContain(
      "  extends: [base, core, effect, react, next, antiSlop, local],"
    );
  });

  test("puts the js-plugins selection ahead of anti-slop", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import antiSlop from "ultracite/oxlint/anti-slop";
import core from "ultracite/oxlint/core";
import { selectJsPlugins } from "ultracite/oxlint/js-plugins";

const jsPlugins = selectJsPlugins(["github"]);

export default defineConfig({
  env: core.env,
  extends: [core, antiSlop, jsPlugins],
  ignorePatterns: core.ignorePatterns,
  jsPlugins: jsPlugins.jsPlugins,
});
`,
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain("extends: [core, jsPlugins, antiSlop],");
    expect(project.info.mock.calls[0]?.[0]).toContain(
      "to [core, jsPlugins, antiSlop]"
    );
  });

  test("doesn't count .oxlintrc.json presets as part of the config's order", async () => {
    const project = mockProject({
      "./.oxlintrc.json":
        '{ "extends": ["./node_modules/ultracite/config/oxlint/react/.oxlintrc.json"] }',
      "./oxlint.config.ts": sortedConfig,
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain("extends: [core, react, astro, antiSlop],");
    expect(
      project.info.mock.calls.some(([message]) => message.includes("Reordered"))
    ).toBe(false);
  });
});

// Init asks this before it sets up a project that is on the other of Oxlint
// and Bun, so the answer has to be the one update gives, with nothing done.
describe("oxlint.leavesRootConfig", () => {
  test.each([
    [
      "takes a preset through a namespace",
      {
        "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import * as core from "ultracite/oxlint/core";

export default defineConfig({ extends: [core.default] });
`,
      },
    ],
    [
      "doesn't parse",
      { "./oxlint.config.ts": "export default defineConfig({\n" },
    ],
    [
      "is there under both names",
      {
        "./oxlint.config.mts": "export default {};\n",
        "./oxlint.config.ts": "export default {};\n",
      },
    ],
    [
      "sits beside an .oxlintrc.json that doesn't parse",
      {
        "./.oxlintrc.json": "{ rules: ",
        "./oxlint.config.ts": "export default {};\n",
      },
    ],
  ])(
    "is true for a config that %s, as update is false",
    async (_name, files) => {
      const project = mockProject({
        "package.json": '{ "type": "module" }',
        ...files,
      });

      expect(await oxlint.leavesRootConfig({ bun: true })).toBe(true);
      // Asking changes nothing and says nothing.
      expect(project.writeFile).not.toHaveBeenCalled();
      expect(project.rm).not.toHaveBeenCalled();
      expect(project.warn).not.toHaveBeenCalled();

      expect(await oxlint.update({ bun: true })).toBe(false);
      expect(project.warn).toHaveBeenCalledTimes(1);
    }
  );

  test("is false for a config update rewrites", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

export default defineConfig({ extends: [core] });
`,
      "package.json": '{ "type": "module" }',
    });

    expect(await oxlint.leavesRootConfig({ bun: true })).toBe(false);
    expect(project.writeFile).not.toHaveBeenCalled();
    expect(await oxlint.update({ bun: true })).toBe(true);
  });
});

describe("oxlint config for the Bun provider", () => {
  const oxlintConfig = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import react from "ultracite/oxlint/react";

export default defineConfig({
  env: core.env,
  extends: [core, react],
  ignorePatterns: core.ignorePatterns,
  rules: {
    eqeqeq: "off",
  },
});
`;

  test("imports defineConfig from ultracite/bun", async () => {
    const project = mockProject({ "package.json": '{"type": "module"}' });

    await oxlint.create({ bun: true, frameworks: ["react"] });

    const [[filePath, content]] = project.writeFile.mock.calls;
    expect(filePath).toBe("./oxlint.config.ts");
    expect(content).toStartWith(`import { defineConfig } from "ultracite/bun";
import core from "ultracite/oxlint/core";
import react from "ultracite/oxlint/react";
`);
    expect(content).not.toContain('from "oxlint"');
  });

  test("switches an Oxlint config to Bun, keeping what the project added", async () => {
    const project = mockProject({
      "./oxlint.config.ts": oxlintConfig.replace(
        "import core",
        'import type { OxlintConfig } from "oxlint";\nimport core'
      ),
      "package.json": '{"type": "module"}',
    });

    await oxlint.update({ bun: true });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain('import { defineConfig } from "ultracite/bun";');
    expect(content).toContain('import type { OxlintConfig } from "oxlint";');
    expect(content).not.toContain('import { defineConfig } from "oxlint";');
    expect(content).toContain("extends: [core, react],");
    expect(content).toContain('eqeqeq: "off",');
  });

  test("switches a Bun config back to Oxlint", async () => {
    const bunConfig = mockProject({
      "./oxlint.config.ts": oxlintConfig,
      "package.json": '{"type": "module"}',
    });

    await oxlint.update({ bun: true });
    const [[, bunContent]] = bunConfig.writeFile.mock.calls;

    const project = mockProject({
      "./oxlint.config.ts": bunContent,
      "package.json": '{"type": "module"}',
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(oxlintConfig);
  });

  test("keeps the project's other oxlint imports on their own import", async () => {
    const project = mockProject({
      "./oxlint.config.ts": oxlintConfig.replace(
        "import { defineConfig } from",
        "import { defineConfig, type DummyRule } from"
      ),
      "package.json": '{"type": "module"}',
    });

    await oxlint.update({ bun: true });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toStartWith(`import { type DummyRule } from "oxlint";
import { defineConfig } from "ultracite/bun";
`);
  });
});

// The statement is carried over as written, so the name it calls has to
// stay bound, under whichever provider's import.
const aliasedOxlintConfig = (
  source: string
) => `import { defineConfig, defineConfig as dc } from "${source}";
import core from "ultracite/oxlint/core";

const shared = dc({ rules: { eqeqeq: "off" } });

export default defineConfig({
  env: core.env,
  extends: [core, shared],
  ignorePatterns: core.ignorePatterns,
});
`;

describe("another name for a Bun config's defineConfig", () => {
  test("moves to oxlint's import with the config", async () => {
    const project = mockProject({
      "./oxlint.config.ts": aliasedOxlintConfig("ultracite/bun"),
      "package.json": '{"type": "module"}',
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(aliasedOxlintConfig("oxlint"));
  });

  test("stays on a Bun config that init writes again", async () => {
    const project = mockProject({
      "./oxlint.config.ts": aliasedOxlintConfig("ultracite/bun"),
      "package.json": '{"type": "module"}',
    });

    await oxlint.update({ bun: true });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(aliasedOxlintConfig("ultracite/bun"));
  });

  test("stays beside the project's other oxlint imports", async () => {
    const project = mockProject({
      "./oxlint.config.ts": aliasedOxlintConfig("ultracite/bun").replace(
        "import core",
        'import { type DummyRule } from "oxlint";\nimport core'
      ),
      "package.json": '{"type": "module"}',
    });

    await oxlint.update({ bun: true });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toStartWith(`import { type DummyRule } from "oxlint";
import { defineConfig, defineConfig as dc } from "ultracite/bun";
`);
  });
});

// `import * as ox` binds the module the config reads defineConfig off, so it
// goes where defineConfig goes.
const namespacedOxlintConfig = (
  source: string
) => `import { defineConfig } from "${source}";
import * as ox from "${source}";
import core from "ultracite/oxlint/core";

const shared = ox.defineConfig({ rules: { eqeqeq: "off" } });

export default defineConfig({
  env: core.env,
  extends: [core, shared],
  ignorePatterns: core.ignorePatterns,
});
`;

describe("a namespace import of the config's defineConfig module", () => {
  test.each([
    ["ultracite/bun", false, "oxlint"],
    ["ultracite/bun", true, "ultracite/bun"],
    ["oxlint", true, "ultracite/bun"],
    ["oxlint", false, "oxlint"],
  ])("written from %s with bun: %p imports %s", async (from, bun, to) => {
    const project = mockProject({
      "./oxlint.config.ts": namespacedOxlintConfig(from),
      "package.json": '{"type": "module"}',
    });

    await oxlint.update({ bun });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(namespacedOxlintConfig(to));
  });

  // The export is written again as a call to defineConfig, so a namespace
  // the config only used for that call would be an unused import.
  test("is dropped when only the default export read it", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import * as bun from "ultracite/bun";
import core from "ultracite/oxlint/core";

export default bun.defineConfig({
  extends: [core],
});
`,
      "package.json": '{"type": "module"}',
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toStartWith(`import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

export default defineConfig({
`);
  });
});

describe("another name for an Oxlint config's defineConfig", () => {
  // Left on oxlint, the config would only type check with oxlint installed,
  // which a Bun project doesn't need.
  test("moves to Bun's import, and oxlint's types stay", async () => {
    const project = mockProject({
      "./oxlint.config.ts": aliasedOxlintConfig("oxlint").replace(
        "{ defineConfig, defineConfig as dc }",
        "{ defineConfig, type OxlintConfig, defineConfig as dc }"
      ),
      "package.json": '{"type": "module"}',
    });

    await oxlint.update({ bun: true });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toStartWith(`import { type OxlintConfig } from "oxlint";
import { defineConfig, defineConfig as dc } from "ultracite/bun";
`);
  });
});

describe("oxlint config file name", () => {
  const config = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

export default defineConfig({
  extends: [core],
  ignorePatterns: core.ignorePatterns,
});
`;

  test("writes oxlint.config.mts in a package without a type", async () => {
    const project = mockProject({ "package.json": '{"name": "app"}' });

    await oxlint.create();

    expect(project.writeFile.mock.calls[0]?.[0]).toBe("./oxlint.config.mts");
  });

  test("writes oxlint.config.ts in an ES module package", async () => {
    const project = mockProject({ "package.json": '{"type": "module"}' });

    await oxlint.create();

    expect(project.writeFile.mock.calls[0]?.[0]).toBe("./oxlint.config.ts");
  });

  test("keeps an existing config's name on re-run", async () => {
    const typeless = mockProject({
      "./oxlint.config.ts": config,
      "package.json": '{"name": "app"}',
    });

    await oxlint.update();
    expect(typeless.writeFile.mock.calls[0]?.[0]).toBe("./oxlint.config.ts");
    expect(typeless.rm).not.toHaveBeenCalled();

    const esm = mockProject({
      "./oxlint.config.mts": config,
      "package.json": '{"type": "module"}',
    });

    await oxlint.update();
    expect(esm.writeFile.mock.calls[0]?.[0]).toBe("./oxlint.config.mts");
  });

  test("moves a .ts config in a CommonJS package to .mts", async () => {
    const project = mockProject({
      "./oxlint.config.ts": config,
      "package.json": '{"type": "commonjs"}',
    });

    await oxlint.update();

    expect(project.writeFile.mock.calls[0]?.[0]).toBe("./oxlint.config.mts");
    expect(project.rm.mock.calls.map(([filePath]) => filePath)).toEqual([
      "./oxlint.config.ts",
    ]);
    expect(project.info.mock.calls[0]?.[0]).toContain(
      "Renamed oxlint.config.ts to oxlint.config.mts"
    );
  });

  test("leaves both names alone when .ts and .mts exist", async () => {
    const project = mockProject({
      "./oxlint.config.mts": config,
      "./oxlint.config.ts": config,
    });

    await oxlint.update();

    expect(project.writeFile).not.toHaveBeenCalled();
    expect(project.warn).toHaveBeenCalled();
  });
});

describe("oxlint type-aware option", () => {
  const plainConfig = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

export default defineConfig({
  extends: [core],
  ignorePatterns: core.ignorePatterns,
});
`;

  test("create turns type-aware linting on in the config", async () => {
    const project = mockProject({});

    await oxlint.create({ typeAware: true });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain("  options: { typeAware: true },");
  });

  test("create leaves it off by default", async () => {
    const project = mockProject({});

    await oxlint.create();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).not.toContain("typeAware");
  });

  test("update adds it to a config without options", async () => {
    const project = mockProject({ "./oxlint.config.ts": plainConfig });

    await oxlint.update({ typeAware: true });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain("  options: { typeAware: true },");
    expect(project.warn).not.toHaveBeenCalled();
  });

  test.each([
    ["after the options init wrote", "  settings:", "  settings:"],
    [
      "after the project's rules",
      "  settings:",
      '  rules: { eqeqeq: "off" },\n  settings:',
    ],
    [
      "ahead of the project's rules",
      "settings: jsPluginSettings,",
      'settings: jsPluginSettings,\n  rules: { eqeqeq: "off" },',
    ],
  ])("a rerun leaves settings %s", async (_where, written, edited) => {
    const project = mockProject({});

    await oxlint.create({
      jsPlugins: ["oxlint-plugin-react-doctor"],
      typeAware: true,
    });

    const [[, created = ""]] = project.writeFile.mock.calls;
    expect(created).toContain("options: { typeAware: true },\n  settings:");

    const config = created.replace(written, edited);
    const rerun = mockProject({ "./oxlint.config.ts": config });

    await oxlint.update({ typeAware: true });

    const [[, content]] = rerun.writeFile.mock.calls;
    expect(content).toBe(config);
  });

  test("update keeps it when re-run without the flag", async () => {
    const project = mockProject({
      "./oxlint.config.ts": plainConfig.replace(
        "  ignorePatterns",
        "  options: { typeAware: true },\n  ignorePatterns"
      ),
    });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain("options: { typeAware: true }");
  });

  test("update leaves a project's own options as written and says so", async () => {
    const project = mockProject({
      "./oxlint.config.ts": plainConfig.replace(
        "  ignorePatterns",
        "  options: { reportUnusedDisableDirectives: true },\n  ignorePatterns"
      ),
    });

    await oxlint.update({ typeAware: true });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      "options: { reportUnusedDisableDirectives: true }"
    );
    expect(content).not.toContain("typeAware");
    expect(project.warn).toHaveBeenCalled();
  });

  test.each([
    "  // lint options\n  options: { reportUnusedDisableDirectives: true },",
    '  "options": { reportUnusedDisableDirectives: true },',
  ])(
    "update finds a project's own options under a comment or in quotes",
    async (options) => {
      const project = mockProject({
        "./oxlint.config.ts": plainConfig.replace(
          "  ignorePatterns",
          `${options}\n  ignorePatterns`
        ),
      });

      await oxlint.update({ typeAware: true });

      const [[, content]] = project.writeFile.mock.calls;
      expect(content).toContain(options);
      expect(content).not.toContain("typeAware");
      expect(project.warn).toHaveBeenCalled();
    }
  );
});

// An oxlint.config.ts that extends core plus the given lines.
const coreConfigWith = (...lines: string[]): string =>
  ['import core from "ultracite/oxlint/core";', ...lines].join("\n");

// What init wrote before it declared `env` on the root config.
const configWithoutEnv = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import react from "ultracite/oxlint/react";

export default defineConfig({
  extends: [core, react],
  ignorePatterns: [...core.ignorePatterns, "generated/**"],
  rules: { "no-console": "off" },
});
`;

// The project's own `jsPluginSettings` clashes with the generated one.
const clashingJsPluginSettings = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import jsPlugins from "ultracite/oxlint/js-plugins";

const jsPluginSettings = {};

export default defineConfig({
  extends: [core, jsPlugins],
  settings: jsPluginSettings,
});
`;

describe("oxlint env", () => {
  test("a config that extends core without env lacks it", () => {
    expect(lacksCoreEnv(configWithoutEnv)).toBe(true);
  });

  test("a config that declares env, its own or core's, doesn't", () => {
    expect(
      lacksCoreEnv(
        configWithoutEnv.replace("extends:", "env: core.env,\n  extends:")
      )
    ).toBe(false);
    expect(
      lacksCoreEnv(
        configWithoutEnv.replace(
          "extends:",
          "env: { browser: true },\n  extends:"
        )
      )
    ).toBe(false);
  });

  test("a config that doesn't extend core, or doesn't parse, is left alone", () => {
    expect(
      lacksCoreEnv(`import { defineConfig } from "oxlint";

export default defineConfig({ rules: {} });
`)
    ).toBe(false);
    expect(lacksCoreEnv("export default defineConfig({")).toBe(false);
    expect(readCoreEnv("export default defineConfig({")).toBeNull();
    expect(
      readCoreEnv(
        'import core from "ultracite/oxlint/core";\nexport default [core];'
      )
    ).toBeNull();
  });

  test("a config that spreads in another object may set env through it", () => {
    const ahead = configWithoutEnv.replace(
      "extends:",
      "...shared,\n  extends:"
    );

    // update would move the spread after `extends`, so upgrade can't.
    expect(readCoreEnv(ahead)).toEqual({
      blocker: { key: "extends", kind: "spread", spreadOf: "shared" },
      kind: "missing",
      spreads: true,
    });
    expect(lacksCoreEnv(ahead)).toBe(false);
    expect(
      readCoreEnv(ahead.replace("...shared,", "...shared,\n  env: core.env,"))
    ).toEqual({ kind: "declared" });

    // After everything update writes, the spread stays where it is.
    const after = configWithoutEnv.replace("rules:", "...shared,\n  rules:");

    expect(readCoreEnv(after)).toEqual({
      blocker: null,
      kind: "missing",
      spreads: true,
    });
    expect(lacksCoreEnv(after)).toBe(true);
  });

  test("a config update can't rewrite lacks env that upgrade can't add", () => {
    // Core through a const of the project's own.
    const throughConst = configWithoutEnv
      .replace("export default", "const base = { ...core };\n\nexport default")
      .replace("extends: [core, react]", "extends: [base, react]");

    // An `import * as` of a preset.
    const namespaceImport = configWithoutEnv
      .replace(
        'import react from "ultracite/oxlint/react";',
        'import * as react from "ultracite/oxlint/react";'
      )
      .replace("[core, react]", "[core, react.default]");

    for (const [config, blocker] of [
      [throughConst, { kind: "reached" }],
      [
        namespaceImport,
        {
          kind: "namespace",
          local: "react",
          source: "ultracite/oxlint/react",
        },
      ],
      [clashingJsPluginSettings, { kind: "clash", name: "jsPluginSettings" }],
    ] as const) {
      expect(readCoreEnv(config)).toEqual({
        blocker,
        kind: "missing",
        spreads: false,
      });
      expect(lacksCoreEnv(config)).toBe(false);
    }
  });

  test("adds env and keeps everything else in the config", async () => {
    const project = mockProject({ "./oxlint.config.ts": configWithoutEnv });

    await expect(addMissingOxlintEnv()).resolves.toBe("oxlint.config.ts");

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain("env: core.env,");
    expect(content).toContain("extends: [core, react],");
    expect(content).toContain(
      'ignorePatterns: [...core.ignorePatterns, "generated/**"],'
    );
    expect(content).toContain('rules: { "no-console": "off" },');
    expect(lacksCoreEnv(content)).toBe(false);
  });

  // `ultracite upgrade` on a Bun project: the config is the same file with
  // `defineConfig` from ultracite/bun, and has to stay that way, or the
  // project is detected as an Oxlint one from then on.
  test("adds env to a Bun config and leaves it a Bun config", async () => {
    const bunConfig = configWithoutEnv.replace(
      'import { defineConfig } from "oxlint";',
      'import { defineConfig } from "ultracite/bun";'
    );

    const project = mockProject({ "./oxlint.config.ts": bunConfig });

    expect(bunConfig).not.toBe(configWithoutEnv);

    await expect(addMissingOxlintEnv({ bun: true })).resolves.toBe(
      "oxlint.config.ts"
    );

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain("env: core.env,");
    expect(content).toContain('import { defineConfig } from "ultracite/bun";');
    expect(content).not.toContain('from "oxlint"');
    expect(content).toContain("extends: [core, react],");
  });

  test("writes nothing when env is already declared", async () => {
    const project = mockProject({
      "./oxlint.config.ts": configWithoutEnv.replace(
        "extends:",
        "env: core.env,\n  extends:"
      ),
    });

    await expect(addMissingOxlintEnv()).resolves.toBeNull();
    expect(project.writeFile).not.toHaveBeenCalled();
  });

  test("leaves a project with an .oxlintrc.json for init to migrate", async () => {
    const project = mockProject({
      "./.oxlintrc.json": "{}",
      "./oxlint.config.ts": configWithoutEnv,
    });

    await expect(addMissingOxlintEnv()).resolves.toBeNull();
    expect(project.writeFile).not.toHaveBeenCalled();
    expect(project.rm).not.toHaveBeenCalled();
  });

  test.each([
    ["declares a name the Ultracite config declares", clashingJsPluginSettings],
    [
      "spreads in an object ahead of what update writes",
      configWithoutEnv.replace("extends:", "...shared,\n  extends:"),
    ],
  ])("leaves a config that %s to doctor's advice", async (_, config) => {
    const project = mockProject({ "./oxlint.config.ts": config });

    await expect(addMissingOxlintEnv()).resolves.toBeNull();
    expect(project.writeFile).not.toHaveBeenCalled();
    expect(project.warn).not.toHaveBeenCalled();
  });

  test("adds env ahead of a spread that comes after what update writes", async () => {
    const project = mockProject({
      "./oxlint.config.ts": configWithoutEnv.replace(
        "rules:",
        "...shared,\n  rules:"
      ),
    });

    await expect(addMissingOxlintEnv()).resolves.toBe("oxlint.config.ts");

    const [[, content]] = project.writeFile.mock.calls;
    const spread = content.indexOf("...shared,");

    // So whatever the spread sets still wins.
    expect(content.indexOf("env: core.env,")).toBeLessThan(spread);
    expect(content.indexOf("ignorePatterns:")).toBeLessThan(spread);
    expect(content.indexOf("rules:")).toBeGreaterThan(spread);
  });
});

describe("findLoadedJsPlugins", () => {
  test("finds nothing in a config that extends core alone", () => {
    expect(findLoadedJsPlugins(coreConfigWith())).toEqual([]);
  });

  test("reads a selectJsPlugins selection", () => {
    expect(
      findLoadedJsPlugins(
        coreConfigWith(
          'import { jsPluginSettings, selectJsPlugins } from "ultracite/oxlint/js-plugins";',
          'const jsPlugins = selectJsPlugins(["react-doctor", "tsdoc"]);'
        )
      )
    ).toEqual(["oxlint-plugin-react-doctor", "eslint-plugin-tsdoc"]);
  });

  test("leaves out the plugins a selection has commented out", () => {
    expect(
      findLoadedJsPlugins(
        coreConfigWith(
          'import { selectJsPlugins } from "ultracite/oxlint/js-plugins";',
          `// const jsPlugins = selectJsPlugins(["github", "tsdoc"]);
const jsPlugins = selectJsPlugins([
  "github",
  // "sonarjs",
]);`
        )
      )
    ).toEqual(["eslint-plugin-github"]);
  });

  test("reads a selection written with single quotes", () => {
    expect(
      findLoadedJsPlugins(
        coreConfigWith(
          "import { jsPluginSettings, selectJsPlugins } from 'ultracite/oxlint/js-plugins';",
          "const jsPlugins = selectJsPlugins(['sonarjs', 'github']);"
        )
      )
    ).toEqual(["eslint-plugin-sonarjs", "eslint-plugin-github"]);
  });

  test("expands the full js-plugins preset", () => {
    expect(
      findLoadedJsPlugins(
        coreConfigWith(
          'import jsPlugins, { jsPluginSettings } from "ultracite/oxlint/js-plugins";'
        )
      )
    ).toEqual([
      "eslint-plugin-github",
      "eslint-plugin-sonarjs",
      "oxlint-plugin-react-doctor",
    ]);
  });

  test("counts the React Doctor add-ons and the shadcn preset", () => {
    expect(
      findLoadedJsPlugins(
        coreConfigWith(
          'import nextJsPlugins from "ultracite/oxlint/next/js-plugins";',
          'import shadcn from "ultracite/oxlint/shadcn";'
        )
      )
    ).toEqual(["oxlint-plugin-react-doctor", "@shadcn/lint"]);
  });

  test("counts the Drizzle JS-plugin preset, but not the drizzle preset", () => {
    expect(
      findLoadedJsPlugins(
        coreConfigWith('import drizzle from "ultracite/oxlint/drizzle";')
      )
    ).toEqual([]);
    expect(
      findLoadedJsPlugins(
        coreConfigWith(
          'import drizzleJsPlugins from "ultracite/oxlint/drizzle/js-plugins";'
        )
      )
    ).toEqual(["eslint-plugin-drizzle"]);
  });

  test("counts the landmines preset and its entry points", () => {
    expect(
      findLoadedJsPlugins(
        coreConfigWith('import landmines from "ultracite/oxlint/landmines";')
      )
    ).toEqual(["@interfere/landmines"]);
    expect(
      findLoadedJsPlugins(
        coreConfigWith(
          "export default {",
          '  jsPlugins: [{ name: "landmines", specifier: "@interfere/landmines" }],',
          "};"
        )
      )
    ).toEqual(["@interfere/landmines"]);
    expect(
      findLoadedJsPlugins(
        coreConfigWith(
          "export default {",
          '  extends: ["./node_modules/@interfere/landmines/configs/recommended.json"],',
          "};"
        )
      )
    ).toEqual(["@interfere/landmines"]);
    expect(
      findLoadedJsPlugins(
        coreConfigWith(
          "export default {",
          '  jsPlugins: [{ name: "landmines-testing", specifier: "@interfere/landmines/testing" }],',
          "};"
        )
      )
    ).toEqual(["@interfere/landmines"]);
  });

  test("finds plugin packages a config names itself", () => {
    expect(
      findLoadedJsPlugins(
        coreConfigWith(
          "export default {",
          "  jsPlugins: [{ name: 'sonarjs', specifier: 'eslint-plugin-sonarjs' }],",
          "};"
        )
      )
    ).toEqual(["eslint-plugin-sonarjs"]);
  });

  test("doesn't count a plugin only a comment names", () => {
    expect(
      findLoadedJsPlugins(`// See @interfere/landmines/configs/recommended.json for upstream's set.
import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core"; // not "eslint-plugin-github"

export default defineConfig({
  extends: [core],
  // jsPlugins: [{ name: "landmines", specifier: "@interfere/landmines" }],
  jsPlugins: [
    /* "eslint-plugin-sonarjs", */
  ],
});
// "@shadcn/lint"
`)
    ).toEqual([]);
  });

  // With Windows line endings and tabs too, where the parser's positions
  // don't line up with the text.
  test("counts a plugin named beside a comment, whatever the formatting", () => {
    const config = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

const docs = "https://github.com/interfere-inc/landmines"; // "eslint-plugin-github"

export default defineConfig({
  extends: [core],
  // jsPlugins: ["eslint-plugin-tsdoc"],
  jsPlugins: [{ name: "landmines", specifier: "@interfere/landmines" } /* 0.4 */],
});
`;

    expect(findLoadedJsPlugins(config)).toEqual(["@interfere/landmines"]);
    expect(findLoadedJsPlugins(config.replaceAll("\n", "\r\n"))).toEqual([
      "@interfere/landmines",
    ]);
    expect(findLoadedJsPlugins(config.replaceAll("\n  ", "\n\t"))).toEqual([
      "@interfere/landmines",
    ]);
  });

  test("reads an .oxlintrc.jsonc without its comments", () => {
    expect(
      findLoadedJsPlugins(`{
  // "extends": ["./node_modules/@interfere/landmines/configs/recommended.json"],
  "jsPlugins": ["eslint-plugin-sonarjs"] /* "eslint-plugin-github" */
}`)
    ).toEqual(["eslint-plugin-sonarjs"]);
    expect(
      findLoadedJsPlugins(`{
  "extends": ["./node_modules/@interfere/landmines/configs/recommended.json"]
}`)
    ).toEqual(["@interfere/landmines"]);
  });

  // Nothing says which of its quoted names are in comments.
  test("counts every quoted name in a config that doesn't parse", () => {
    expect(
      findLoadedJsPlugins(`// "@interfere/landmines"
export default {`)
    ).toEqual(["@interfere/landmines"]);
  });

  test("ignores a selectJsPlugins of the project's own", () => {
    expect(
      findLoadedJsPlugins(`import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

import { selectJsPlugins } from "./lint.ts";

const plugins = selectJsPlugins(["react-doctor"]);

export default defineConfig({ extends: [core, plugins] });
`)
    ).toEqual([]);
  });

  test("counts a preset extended through a const of the project's own", () => {
    expect(
      findLoadedJsPlugins(`import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import jsPlugins from "ultracite/oxlint/js-plugins";

const rules = { "sonarjs/todo-tag": "off" };
const plugins = { ...jsPlugins, rules: { ...jsPlugins.rules, ...rules } };

export default defineConfig({ extends: [core, plugins] });
`)
    ).toEqual([
      "eslint-plugin-github",
      "eslint-plugin-sonarjs",
      "oxlint-plugin-react-doctor",
    ]);
  });

  test("counts a preset extended through an `import * as`", () => {
    expect(
      findLoadedJsPlugins(`import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import * as nextPlugins from "ultracite/oxlint/next/js-plugins";

export default defineConfig({ extends: [core, nextPlugins.default] });
`)
    ).toEqual(["oxlint-plugin-react-doctor"]);
  });

  test("doesn't count a preset only the project's other properties use", () => {
    expect(
      findLoadedJsPlugins(`import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import jsPlugins from "ultracite/oxlint/js-plugins";

const githubRules = { ...jsPlugins.rules };

export default defineConfig({ extends: [core], rules: githubRules });
`)
    ).toEqual([]);
  });

  test("doesn't count a preset an extends entry only reads a property of", () => {
    expect(
      findLoadedJsPlugins(`import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import jsPlugins from "ultracite/oxlint/js-plugins";

const mine = { rules: { ...jsPlugins.rules } };

export default defineConfig({ extends: [core, mine] });
`)
    ).toEqual([]);
  });

  test("follows only the const an extends entry names", () => {
    expect(
      findLoadedJsPlugins(`import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import jsPlugins from "ultracite/oxlint/js-plugins";

const mine = {}, other = jsPlugins;
const rules = Object.fromEntries([other].map((jsPlugins) => [jsPlugins, 1]));

export default defineConfig({ extends: [core, mine, { rules }] });
`)
    ).toEqual([]);
  });

  test("never reports the vendored anti-slop plugin", () => {
    expect(
      findLoadedJsPlugins(
        coreConfigWith('import antiSlop from "ultracite/oxlint/anti-slop";')
      )
    ).toEqual([]);
  });
});

// A config as `ultracite fix` would leave it: formatted for real with the
// Oxfmt preset init sets up. A config that comes back unchanged passes
// `ultracite check` as written.
const formatConfig = async (content: string): Promise<string> => {
  const { code } = await format("oxlint.config.ts", content, oxfmtPreset);

  return code;
};

type CreateOptions = NonNullable<Parameters<typeof oxlint.create>[0]>;

const everyFramework = [...frameworks];
const everyJsPlugin = [...oxlintJsPlugins];

const formattedCases: [string, CreateOptions][] = [
  ["core alone", {}],
  ...everyFramework.map((framework): [string, CreateOptions] => [
    framework,
    { frameworks: [framework] },
  ]),
  ["every framework", { frameworks: everyFramework }],
  ...everyJsPlugin.map((jsPlugin): [string, CreateOptions] => [
    jsPlugin,
    { jsPlugins: [jsPlugin] },
  ]),
  ["every JS plugin", { jsPlugins: everyJsPlugin }],
  [
    "everything at once",
    { frameworks: everyFramework, jsPlugins: everyJsPlugin, typeAware: true },
  ],
];

describe("oxlint generated config formatting", () => {
  test.each(formattedCases)(
    "writes a formatted config for %s",
    async (_name, createOptions) => {
      const project = mockProject({});

      await oxlint.create(createOptions);

      const [[, content]] = project.writeFile.mock.calls;
      expect(await formatConfig(content)).toBe(content);
    }
  );

  test("writes a formatted workspace config", async () => {
    const created = mockProject({});

    await oxlint.create({
      frameworks: everyFramework,
      jsPlugins: ["oxlint-plugin-react-doctor"],
    });

    const [[rootPath, rootContent]] = created.writeFile.mock.calls;
    const project = mockProject({ [rootPath]: rootContent });

    await oxlint.createWorkspace({
      dir: "apps/web",
      frameworks: everyFramework,
    });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain("nextJsPlugins");
    expect(await formatConfig(content)).toBe(content);
  });

  test("leaves a formatted config formatted when upgrade adds env", async () => {
    // As an older init wrote it, once `ultracite fix` had sorted its imports.
    const config = `import { defineConfig } from "oxlint";
import antiSlop from "ultracite/oxlint/anti-slop";
import astro from "ultracite/oxlint/astro";
import core from "ultracite/oxlint/core";
import react from "ultracite/oxlint/react";

export default defineConfig({
  extends: [core, react, astro, antiSlop],
  ignorePatterns: core.ignorePatterns,
});
`;

    const project = mockProject({ "./oxlint.config.ts": config });

    await expect(addMissingOxlintEnv()).resolves.toBe("oxlint.config.ts");

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(
      config.replace("  extends:", "  env: core.env,\n  extends:")
    );
    expect(await formatConfig(content)).toBe(content);
  });

  test("reads back a selection it wrote one name per line", async () => {
    const created = mockProject({});

    await oxlint.create({
      jsPlugins: everyJsPlugin.filter((jsPlugin) =>
        jsPlugin.includes("-plugin-")
      ),
    });

    const [[configPath, content]] = created.writeFile.mock.calls;
    expect(content).toContain('selectJsPlugins([\n  "github",\n');

    const project = mockProject({ [configPath]: content });

    await oxlint.update();

    const [[, updated]] = project.writeFile.mock.calls;
    expect(updated).toBe(content);
  });
});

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

const E2E_PLAYWRIGHT_CONFIG = `import { defineConfig } from "@playwright/test";

export default defineConfig({ testDir: "./e2e" });
`;

const SCOPED_PLAYWRIGHT_CONFIG = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import playwright from "ultracite/oxlint/playwright";
import { scopePlaywright } from "ultracite/oxlint/playwright/js-plugins";

const playwrightJsPlugins = scopePlaywright({
  files: ["e2e/**/*.{test,spec}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}"],
});

export default defineConfig({
  env: core.env,
  extends: [core, playwright, playwrightJsPlugins],
  ignorePatterns: core.ignorePatterns,
  jsPlugins: playwrightJsPlugins.jsPlugins,
});
`;

describe("oxlint scopes the Playwright JS-plugin preset", () => {
  afterEach(restoreFastGlob);

  test("scopes it to the files playwright.config tests", async () => {
    const project = mockProject({ [PLAYWRIGHT_CONFIG]: E2E_PLAYWRIGHT_CONFIG });

    mockPlaywrightConfigs(["playwright.config.ts"]);

    await oxlint.create({
      frameworks: ["playwright"],
      jsPlugins: ["eslint-plugin-playwright"],
    });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(SCOPED_PLAYWRIGHT_CONFIG);
    expect(project.warn).not.toHaveBeenCalled();
    expect(await formatConfig(content)).toBe(content);
  });

  test("writes each pattern on a line of its own once they don't fit on one", async () => {
    const project = mockProject({
      [PLAYWRIGHT_CONFIG]: `export default {
  projects: [
    { name: "web", testDir: "./apps/web/e2e" },
    { name: "docs", testDir: "./apps/docs/e2e" },
  ],
};
`,
    });

    mockPlaywrightConfigs(["playwright.config.ts"]);

    await oxlint.create({ jsPlugins: ["eslint-plugin-playwright"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(`const playwrightJsPlugins = scopePlaywright({
  files: [
    "apps/web/e2e/**/*.{test,spec}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}",
    "apps/docs/e2e/**/*.{test,spec}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}",
  ],
});`);
    expect(await formatConfig(content)).toBe(content);
  });

  test("extends the whole preset when the project has no Playwright config", async () => {
    const project = mockProject({});

    await oxlint.create({ jsPlugins: ["eslint-plugin-playwright"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'import playwrightJsPlugins from "ultracite/oxlint/playwright/js-plugins";'
    );
    expect(content).toContain("extends: [core, playwrightJsPlugins],");
    expect(content).toContain("jsPlugins: playwrightJsPlugins.jsPlugins,");
    expect(content).not.toContain("scopePlaywright");
    expect(project.warn).not.toHaveBeenCalled();
  });

  test("extends the whole preset and says so for a config it can't read", async () => {
    const project = mockProject({
      [PLAYWRIGHT_CONFIG]: `import path from "node:path";

export default { testDir: path.join(import.meta.dirname, "e2e") };
`,
    });

    mockPlaywrightConfigs(["playwright.config.ts"]);

    await oxlint.create({ jsPlugins: ["eslint-plugin-playwright"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain("extends: [core, playwrightJsPlugins],");
    expect(content).not.toContain("scopePlaywright");
    expect(project.warn).toHaveBeenCalledWith(
      expect.stringContaining(
        "Couldn't tell from playwright.config.ts which files are Playwright tests, so oxlint.config.mts runs Playwright's rules on every .test and .spec file"
      )
    );
  });

  test("doesn't read playwright.config without the Playwright plugin", async () => {
    mockProject({});
    const glob = mockPlaywrightConfigs(["playwright.config.ts"]);

    await oxlint.create({ frameworks: ["playwright"] });

    expect(glob).not.toHaveBeenCalled();
  });

  test("keeps a scoped preset as written when init runs again", async () => {
    const config = SCOPED_PLAYWRIGHT_CONFIG.replace(
      "e2e/**/*.{test,spec}.{ts,tsx,js,jsx,mts,cts,mjs,cjs}",
      "tests/e2e/**/*.spec.ts"
    );

    const project = mockProject({ "./oxlint.config.ts": config });
    const glob = mockPlaywrightConfigs(["playwright.config.ts"]);

    await oxlint.update({ frameworks: ["vitest"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(
      config
        .replace(
          'import { scopePlaywright } from "ultracite/oxlint/playwright/js-plugins";',
          'import { scopePlaywright } from "ultracite/oxlint/playwright/js-plugins";\nimport vitest from "ultracite/oxlint/vitest";'
        )
        .replace(
          "extends: [core, playwright, playwrightJsPlugins]",
          "extends: [core, vitest, playwright, playwrightJsPlugins]"
        )
    );
    expect(glob).not.toHaveBeenCalled();
  });

  test("scopes a preset the config extends whole when init runs again", async () => {
    const project = mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import playwright from "ultracite/oxlint/playwright";
import playwrightJsPlugins from "ultracite/oxlint/playwright/js-plugins";

export default defineConfig({
  env: core.env,
  extends: [core, playwright, playwrightJsPlugins],
  ignorePatterns: core.ignorePatterns,
  jsPlugins: playwrightJsPlugins.jsPlugins,
});
`,
      [PLAYWRIGHT_CONFIG]: E2E_PLAYWRIGHT_CONFIG,
    });

    mockPlaywrightConfigs(["playwright.config.ts"]);

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(SCOPED_PLAYWRIGHT_CONFIG);
  });

  test("keeps a scoped preset the config doesn't extend as the project's own", async () => {
    const config = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import { scopePlaywright } from "ultracite/oxlint/playwright/js-plugins";

const e2e = scopePlaywright({ files: ["e2e/**/*.spec.ts"] });

export default defineConfig({
  env: core.env,
  extends: [core],
  ignorePatterns: core.ignorePatterns,
  overrides: e2e.overrides,
});
`;

    const project = mockProject({ "./oxlint.config.ts": config });

    await oxlint.update();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toBe(config);
  });

  test.each(["extends: [core, playwrightJsPlugins]", "extends: [core]"])(
    "keeps a scope below the const it reads, with %s",
    async (extended) => {
      const project = mockProject({
        "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import { scopePlaywright } from "ultracite/oxlint/playwright/js-plugins";

const e2eFiles = ["e2e/**/*.spec.ts"];

const playwrightJsPlugins = scopePlaywright({ files: e2eFiles });

const last = playwrightJsPlugins.overrides;

export default defineConfig({
  env: core.env,
  ${extended},
  ignorePatterns: core.ignorePatterns,
});
`,
      });

      await oxlint.update();

      const [[, content]] = project.writeFile.mock.calls;
      expect(content).toContain(`const e2eFiles = ["e2e/**/*.spec.ts"];

const playwrightJsPlugins = scopePlaywright({ files: e2eFiles });

const last = playwrightJsPlugins.overrides;
`);
    }
  );

  test("scopes a workspace's preset to its own tests", async () => {
    const created = mockProject({
      [PLAYWRIGHT_CONFIG]: E2E_PLAYWRIGHT_CONFIG,
    });

    mockPlaywrightConfigs(["playwright.config.ts"]);

    await oxlint.create({
      frameworks: ["playwright"],
      jsPlugins: ["eslint-plugin-playwright"],
    });

    const [[rootPath, rootContent]] = created.writeFile.mock.calls;

    const project = mockProject({
      [rootPath]: rootContent,
      [nodePath.join("apps/web", "playwright.config.ts")]:
        'export default { testDir: "tests", testMatch: "**/*.e2e.ts" };\n',
    });

    const glob = mockPlaywrightConfigs(["playwright.config.ts"]);

    await oxlint.createWorkspace({ dir: "apps/web", frameworks: ["react"] });

    expect(glob.mock.calls[0]?.[1]).toMatchObject({ cwd: "apps/web" });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'import { scopePlaywright } from "ultracite/oxlint/playwright/js-plugins";'
    );
    expect(content).toContain(
      'const playwrightJsPlugins = scopePlaywright({ files: ["tests/**/*.e2e.ts"] });'
    );
    expect(content).toContain("extends: [root, react, playwrightJsPlugins],");
    expect(await formatConfig(content)).toBe(content);
  });

  test("leaves the preset out of a workspace with no Playwright config", async () => {
    const project = mockProject({
      "./oxlint.config.ts": SCOPED_PLAYWRIGHT_CONFIG,
    });

    const glob = mockPlaywrightConfigs([]);

    await oxlint.createWorkspace({ dir: "apps/web", frameworks: ["react"] });

    expect(glob).toHaveBeenCalled();

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).not.toContain("playwright");
  });

  test("extends the whole preset in a workspace whose config it can't read", async () => {
    const project = mockProject({
      "./oxlint.config.ts": SCOPED_PLAYWRIGHT_CONFIG,
      [nodePath.join("apps/web", "playwright.config.ts")]:
        "export default makeConfig();\n",
    });

    mockPlaywrightConfigs(["playwright.config.ts"]);

    await oxlint.createWorkspace({ dir: "apps/web", frameworks: ["react"] });

    const [[, content]] = project.writeFile.mock.calls;
    expect(content).toContain(
      'import playwrightJsPlugins from "ultracite/oxlint/playwright/js-plugins";'
    );
    expect(content).toContain("extends: [root, react, playwrightJsPlugins],");
    expect(project.warn).toHaveBeenCalledWith(
      expect.stringContaining(
        "Couldn't tell from apps/web/playwright.config.ts which files are Playwright tests"
      )
    );
  });

  test("doesn't scope a workspace whose root doesn't load the plugin", async () => {
    mockProject({
      "./oxlint.config.ts": `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import playwright from "ultracite/oxlint/playwright";

export default defineConfig({
  env: core.env,
  extends: [core, playwright],
  ignorePatterns: core.ignorePatterns,
});
`,
    });

    const glob = mockPlaywrightConfigs(["playwright.config.ts"]);

    await oxlint.createWorkspace({
      dir: "apps/web",
      frameworks: ["playwright"],
    });

    expect(glob).not.toHaveBeenCalled();
  });

  test("counts the plugin as loaded, scoped or whole", () => {
    expect(findLoadedJsPlugins(SCOPED_PLAYWRIGHT_CONFIG)).toEqual([
      "eslint-plugin-playwright",
    ]);
    expect(
      findLoadedJsPlugins(`import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import playwrightJsPlugins from "ultracite/oxlint/playwright/js-plugins";

export default defineConfig({ extends: [core, playwrightJsPlugins] });
`)
    ).toEqual(["eslint-plugin-playwright"]);
  });
});
