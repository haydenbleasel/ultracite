import {
  afterEach,
  beforeEach,
  describe,
  expect,
  setDefaultTimeout,
  test,
} from "bun:test";
import { tmpdir } from "node:os";
import path from "node:path";

// Run init in a separate process, on real files, so each test covers what a
// project that already has a setup ends up with.
const fs = globalThis.__realFileSystem;

// Starting a process on a busy Windows runner can take seconds. The run gives
// up before the test does, so a hung init fails by name rather than as a bare
// test timeout.
const SUBPROCESS_TIMEOUT_MS = 20_000;
const TEST_TIMEOUT_MS = 30_000;

setDefaultTimeout(TEST_TIMEOUT_MS);

describe("init on a project with a setup of its own", () => {
  let project = "";

  const write = (file: string, content: string) => {
    const target = path.join(project, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  };

  const read = (file: string) =>
    fs.readFileSync(path.join(project, file), "utf-8");

  const has = (file: string) => fs.existsSync(path.join(project, file));

  const init = (...args: string[]) => {
    const result = Bun.spawnSync(
      [
        process.execPath,
        path.join(import.meta.dir, "../src/index.ts"),
        "init",
        "--yes",
        "--quiet",
        "--skip-install",
        "--pm",
        "npm",
        ...args,
      ],
      {
        cwd: project,
        // Setting up Husky runs `npx husky`, which downloads Husky when the
        // project hasn't installed it. Offline, npx fails straight away, and
        // init carries on as it does outside a Git repository.
        env: {
          ...process.env,
          ULTRACITE_TEST: "",
          npm_config_offline: "true",
        },
        timeout: SUBPROCESS_TIMEOUT_MS,
      }
    );

    if (result.exitedDueToTimeout) {
      throw new Error(
        `init ${args.join(" ")} did not finish within ${SUBPROCESS_TIMEOUT_MS}ms`
      );
    }

    expect(result.exitCode).toBe(0);

    return result.stdout.toString() + result.stderr.toString();
  };

  beforeEach(() => {
    project = fs.mkdtempSync(path.join(tmpdir(), "ultracite-existing-"));
    write("package.json", '{ "name": "test" }\n');
  });

  afterEach(() => {
    fs.rmSync(project, { force: true, recursive: true });
  });

  test("drops the $eslint overrides with eslint, and keeps the project's own", () => {
    write(
      "package.json",
      JSON.stringify({
        devDependencies: { eslint: "^10.0.0" },
        overrides: {
          "eslint-plugin-jsx-a11y": { eslint: "$eslint" },
          "eslint-plugin-react": { ".": "7.37.5", eslint: "$eslint" },
          lodash: "4.17.21",
        },
      })
    );
    init("--linter", "biome");

    expect(JSON.parse(read("package.json")).overrides).toEqual({
      "eslint-plugin-react": "7.37.5",
      lodash: "4.17.21",
    });
  });

  test("keeps the versions of hook tools the project already has", () => {
    write(
      "package.json",
      JSON.stringify({
        devDependencies: { husky: "^8.0.3", "lint-staged": "^15.2.0" },
      })
    );
    init("--linter", "oxlint", "--integrations", "husky", "lint-staged");

    expect(JSON.parse(read("package.json")).devDependencies).toMatchObject({
      husky: "^8.0.3",
      "lint-staged": "^15.2.0",
    });
  });

  test("adds lefthook's prepare script without an install", () => {
    init("--linter", "oxlint", "--integrations", "lefthook");

    const manifest = JSON.parse(read("package.json"));
    expect(manifest.devDependencies.lefthook).toBe("latest");
    expect(manifest.scripts.prepare).toBe("lefthook install");
  });

  test("carries a Prettier config's options into the .mjs file", () => {
    write(
      "prettier.config.js",
      'import config from "ultracite/prettier";\n\nexport default { ...config, semi: false };\n'
    );
    init("--linter", "eslint");

    expect(has("prettier.config.js")).toBe(false);
    expect(read("prettier.config.mjs")).toContain("semi: false");
  });

  test("says so when a CommonJS Prettier config's options are lost", () => {
    write(
      ".prettierrc.cjs",
      'module.exports = { ...require("ultracite/prettier").default, semi: false };\n'
    );

    expect(init("--linter", "eslint")).toContain("Replaced .prettierrc.cjs");
  });

  test("leaves an eslint.config.js that is an ES module in its file", () => {
    write(
      "eslint.config.js",
      '// @ts-check\nimport core from "ultracite/eslint/core";\n\nexport default [...core];\n'
    );
    init("--linter", "eslint");

    expect(has("eslint.config.mjs")).toBe(false);
    expect(read("eslint.config.js")).toStartWith("// @ts-check\nimport core");
  });

  test("moves an eslint.config.js that a commonjs package can't load", () => {
    write("package.json", '{ "type": "commonjs" }\n');
    write(
      "eslint.config.js",
      'import core from "ultracite/eslint/core";\n\nexport default [...core];\n'
    );
    init("--linter", "eslint");

    expect(has("eslint.config.js")).toBe(false);
    expect(has("eslint.config.mjs")).toBe(true);
  });

  test("keeps the comments at the top of the Oxlint and oxfmt configs", () => {
    write(
      "oxlint.config.ts",
      '// Owned by the platform team.\nimport { defineConfig } from "oxlint";\nimport core from "ultracite/oxlint/core";\n\nexport default defineConfig({ extends: [core] });\n'
    );
    write(
      "oxfmt.config.ts",
      '/* Formatting */\nimport { defineConfig } from "oxfmt";\nimport ultracite from "ultracite/oxfmt";\n\nexport default defineConfig({ ...ultracite });\n'
    );
    init("--linter", "oxlint");
    init("--linter", "oxlint");

    expect(read("oxlint.config.ts")).toStartWith(
      "// Owned by the platform team.\nimport { defineConfig }"
    );
    expect(read("oxlint.config.ts").match(/platform team/gu)).toHaveLength(1);
    expect(read("oxfmt.config.ts")).toStartWith("/* Formatting */\nimport");
  });

  test("leaves configs passed through the project's own function", () => {
    const oxlintConfig =
      'import core from "ultracite/oxlint/core";\nimport { mine } from "./mine";\n\nexport default mine({ extends: [core] });\n';

    const oxfmtConfig =
      'import ultracite from "ultracite/oxfmt";\nimport { mine } from "./mine";\n\nexport default mine({ ...ultracite });\n';

    write("oxlint.config.ts", oxlintConfig);
    write("oxfmt.config.ts", oxfmtConfig);

    const output = init("--linter", "oxlint");

    expect(output).toContain("oxlint.config.ts passes its config through");
    expect(output).toContain("oxfmt.config.ts passes its config through");
    expect(read("oxlint.config.ts")).toBe(oxlintConfig);
    expect(read("oxfmt.config.ts")).toBe(oxfmtConfig);
  });

  test("reads a base tsconfig named by its package alone", () => {
    write(
      "node_modules/@acme/tsconfig/tsconfig.json",
      '{ "compilerOptions": { "jsx": "react", "strictNullChecks": false } }\n'
    );
    write("tsconfig.json", '{ "extends": "@acme/tsconfig" }\n');
    init("--linter", "biome", "--type-aware");

    expect(read("tsconfig.json")).not.toContain("strictNullChecks");
    expect(read("biome.jsonc")).toContain('"jsxRuntime": "reactClassic"');
  });

  test("merges into a lint-staged config written as a flow mapping", () => {
    write(".lintstagedrc", '{ "*.md": markdownlint --fix }\n');
    init("--linter", "oxlint", "--integrations", "lint-staged");

    const content = read(".lintstagedrc");
    expect(Bun.YAML.parse(content)).toHaveProperty(
      ["*.md"],
      "markdownlint --fix"
    );
    expect(content).toContain("ultracite fix");
  });

  test("fills in an empty editor settings file", () => {
    write(".vscode/settings.json", "");
    init("--linter", "oxlint", "--editors", "vscode");

    expect(JSON.parse(read(".vscode/settings.json"))).toHaveProperty([
      "editor.formatOnSave",
    ]);
  });

  test("finds an AGENTS.md import in the middle of a sentence", () => {
    write("CLAUDE.md", "Read @AGENTS.md first.\n");
    init("--linter", "oxlint", "--agents", "claude");

    expect(read("CLAUDE.md")).toBe("Read @AGENTS.md first.\n");
  });

  test("still adds the import when AGENTS.md is only named in code", () => {
    write("CLAUDE.md", "Imports look like `@AGENTS.md`.\n");
    init("--linter", "oxlint", "--agents", "claude");

    expect(read("CLAUDE.md")).toEndWith("\n\n@AGENTS.md\n");
  });

  test("writes biome and ESLint configs the way their formatters do", () => {
    init("--linter", "biome", "--frameworks", "react");
    expect(read("biome.jsonc")).toContain(
      '  "extends": ["ultracite/biome/core", "ultracite/biome/react"]'
    );

    init("--linter", "eslint", "--frameworks", "react");
    expect(read("eslint.config.mjs")).toContain(
      "export default [...core, ...react];"
    );
  });
});
