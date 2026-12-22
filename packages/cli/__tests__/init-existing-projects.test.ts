import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { tmpdir } from "node:os";
import path from "node:path";

// Run init in a separate process, on real files, so each test covers what a
// project that already has a setup ends up with.
const fs = globalThis.__realFileSystem;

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
      { cwd: project, env: { ...process.env, ULTRACITE_TEST: "" } }
    );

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
