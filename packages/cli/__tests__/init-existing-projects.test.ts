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

  test("leaves the Biome config as written when init runs again", () => {
    init("--linter", "biome", "--frameworks", "react");
    const written = read("biome.jsonc");

    init("--linter", "biome", "--frameworks", "react");
    expect(read("biome.jsonc")).toBe(written);
  });

  test("leaves a config that exports a const as written", () => {
    const configs = {
      "oxfmt.config.mts":
        'import { defineConfig } from "oxfmt";\nimport ultracite from "ultracite/oxfmt";\n\nconst config = defineConfig({ ...ultracite, semi: false });\n\nexport default config;\n',
      "oxlint.config.mts":
        'import { defineConfig } from "oxlint";\nimport core from "ultracite/oxlint/core";\n\nconst config = defineConfig({ extends: [core], rules: { "no-eval": "off" } });\n\nexport default config;\n',
      "prettier.config.mjs":
        'import ultracite from "ultracite/prettier";\n\nconst config = { ...ultracite, semi: false };\n\nexport default config;\n',
    };

    for (const [file, content] of Object.entries(configs)) {
      write(file, content);
    }

    expect(init("--linter", "oxlint", "--agents", "claude")).toContain(
      "left unchanged"
    );
    expect(read("oxlint.config.mts")).toBe(configs["oxlint.config.mts"]);
    expect(read("oxfmt.config.mts")).toBe(configs["oxfmt.config.mts"]);

    write("prettier.config.mjs", configs["prettier.config.mjs"]);
    init("--linter", "eslint");
    expect(read("prettier.config.mjs")).toBe(configs["prettier.config.mjs"]);
  });

  test("keeps the comments and types around a config's export", () => {
    const eslintConfig = `import core from "ultracite/eslint/core";
import react from "ultracite/eslint/react";
import type { Linter } from "eslint";

/** The project's config. */
export default [
  // the base
  ...core,
  ...react, // for the app
] satisfies Linter.Config[];
`;

    const prettierConfig = `import ultracite from "ultracite/prettier";
import type { Config } from "prettier";

// Why semi is off
export default {
  // the base
  ...ultracite,
  plugins: ["prettier-plugin-tailwindcss"],
  semi: false,
} satisfies Config;
`;

    write("eslint.config.ts", eslintConfig);
    write("prettier.config.mts", prettierConfig);
    init("--linter", "eslint");
    expect(read("eslint.config.ts")).toBe(eslintConfig);
    expect(read("prettier.config.mts")).toBe(prettierConfig);
  });

  test("keeps the comments in Oxlint and oxfmt configs", () => {
    const oxlintConfig = `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

// Shared with the editor
export default defineConfig({
  // extends doesn't carry env
  env: core.env,
  // the base
  extends: [core],
  ignorePatterns: core.ignorePatterns, // the defaults
});
`;

    const oxfmtConfig = `import { defineConfig } from "oxfmt";
import ultracite from "ultracite/oxfmt";

// Why semi is off
export default defineConfig({
  // the base
  ...ultracite,
  semi: false,
});
`;

    write("oxlint.config.mts", oxlintConfig);
    write("oxfmt.config.mts", oxfmtConfig);
    init("--linter", "oxlint");
    expect(read("oxlint.config.mts")).toBe(oxlintConfig);
    expect(read("oxfmt.config.mts")).toBe(oxfmtConfig);
  });

  test("keeps a scoped Playwright preset in its place on a rerun", () => {
    const frameworks = ["react", "playwright", "astro"];
    write("playwright.config.ts", 'export default { testDir: "e2e" };\n');
    init("--linter", "eslint", "--frameworks", ...frameworks);

    const first = read("eslint.config.mjs");
    expect(first).toContain("scopePlaywright(");
    init("--linter", "eslint", "--frameworks", ...frameworks);
    expect(read("eslint.config.mjs")).toBe(first);
  });

  test("keeps the classic JSX runtime in a Biome workspace config", () => {
    write("apps/web/package.json", '{ "name": "web" }\n');
    write(
      "apps/web/tsconfig.json",
      '{ "compilerOptions": { "jsx": "react" } }'
    );
    init("--linter", "biome", "--workspace-framework", "apps/web=react");
    expect(JSON.parse(read("apps/web/biome.jsonc"))).toMatchObject({
      javascript: { jsxRuntime: "reactClassic" },
      root: false,
    });
  });

  test("nests a Biome config below the repository's own", () => {
    fs.mkdirSync(path.join(project, ".git"));
    write("biome.jsonc", '{ "extends": ["ultracite/biome/core"] }\n');
    write("apps/web/package.json", '{ "name": "web" }\n');

    const root = project;
    project = path.join(root, "apps", "web");

    try {
      init("--linter", "biome", "--frameworks", "react");
      expect(JSON.parse(read("biome.jsonc"))).toMatchObject({
        extends: [
          "ultracite/biome/core",
          "../../biome.jsonc",
          "ultracite/biome/react",
        ],
        root: false,
      });
    } finally {
      project = root;
    }
  });

  test.each(["// options: { typeAware: true },\n  rules: {}", "rules: {}"])(
    "doesn't turn on type-aware linting for a config with %j",
    (setting) => {
      write(
        "oxlint.config.ts",
        `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

export default defineConfig({
  env: core.env,
  extends: [core],
  ignorePatterns: core.ignorePatterns,
  ${setting},
});
`
      );
      init("--linter", "oxlint");

      expect(read("package.json")).not.toContain("oxlint-tsgolint");
    }
  );

  test("sees type-aware linting turned on in a migrated .oxlintrc.json", () => {
    write(".oxlintrc.json", '{ "options": { "typeAware": true } }\n');
    write(
      "tsconfig.json",
      '{\n\t"compilerOptions": {\n\t\t"module": "esnext"\n\t}\n}\n'
    );
    expect(init("--linter", "oxlint", "--type-aware")).not.toContain(
      "type-aware linting wasn't turned on"
    );
    expect(read("tsconfig.json")).toBe(
      '{\n\t"compilerOptions": {\n\t\t"module": "esnext",\n\t\t"strictNullChecks": true\n\t}\n}\n'
    );
  });

  test("moves the editor off the previous linter's formatter", () => {
    init("--linter", "oxlint", "--editors", "vscode");

    const before = JSON.parse(read(".vscode/settings.json"));
    write(
      ".vscode/settings.json",
      JSON.stringify({
        ...before,
        "[python]": { "editor.defaultFormatter": "charliermarsh.ruff" },
      })
    );
    init("--linter", "eslint", "--editors", "vscode");

    const settings = read(".vscode/settings.json");
    expect(settings).not.toContain("oxc");
    expect(settings).toContain("charliermarsh.ruff");
    expect(settings).toContain("source.fixAll.eslint");
  });

  test("takes ESLint's actions out when moving off ESLint", () => {
    init("--linter", "eslint", "--editors", "vscode", "zed");
    init("--linter", "oxlint", "--editors", "vscode", "zed");

    const vscode = JSON.parse(read(".vscode/settings.json"));
    expect(vscode["editor.codeActionsOnSave"]).toEqual({
      "source.fixAll.oxc": "explicit",
      "source.organizeImports": "explicit",
    });

    const { languages } = JSON.parse(read(".zed/settings.json"));
    expect(languages.TypeScript.code_actions_on_format).toEqual({
      "source.fixAll.oxc": true,
    });
  });

  test.each([
    [
      "a workspace's config",
      "apps/legacy/eslint.config.mjs",
      "export default [];\n",
    ],
    ["a workspace's legacy config", "apps/legacy/.eslintrc.json", "{}\n"],
    [
      "a config in a dot folder",
      ".storybook/eslint.config.mjs",
      "export default [];\n",
    ],
    [
      "a workspace's package.json",
      "apps/legacy/package.json",
      '{ "name": "legacy", "eslintConfig": {} }\n',
    ],
    [
      "the root package.json",
      "package.json",
      '{ "name": "test", "eslintConfig": {} }\n',
    ],
  ])("keeps ESLint's actions while %s sets ESLint up", (_, file, content) => {
    write(file, content);
    write(
      ".vscode/settings.json",
      '{ "editor.codeActionsOnSave": { "source.fixAll.eslint": "explicit" } }\n'
    );
    write(
      ".zed/settings.json",
      '{ "languages": { "TSX": { "code_actions_on_format": { "source.fixAll.eslint": true } } } }\n'
    );
    init("--linter", "oxlint", "--editors", "vscode", "zed");

    const vscode = JSON.parse(read(".vscode/settings.json"));
    expect(vscode["editor.codeActionsOnSave"]).toEqual({
      "source.fixAll.eslint": "explicit",
      "source.fixAll.oxc": "explicit",
    });

    const { languages } = JSON.parse(read(".zed/settings.json"));
    expect(languages.TSX.code_actions_on_format).toEqual({
      "source.fixAll.eslint": true,
      "source.fixAll.oxc": true,
    });
  });

  test.each([
    ["a dependency", "node_modules/dependency/.eslintrc"],
    ["another checkout", ".claude/worktrees/feature/.eslintrc"],
  ])(
    "takes ESLint's actions out when only %s has an ESLint config",
    (_, file) => {
      write(file, "{}\n");
      write(
        ".vscode/settings.json",
        '{ "editor.codeActionsOnSave": { "source.fixAll.eslint": "explicit" } }\n'
      );
      init("--linter", "oxlint", "--editors", "vscode");
      expect(
        JSON.parse(read(".vscode/settings.json"))["editor.codeActionsOnSave"]
      ).toEqual({ "source.fixAll.oxc": "explicit" });
    }
  );

  test("takes the previous linter's actions on save out of Zed's settings", () => {
    init("--linter", "biome", "--editors", "zed");

    const before = JSON.parse(read(".zed/settings.json"));
    before.languages.TSX.code_actions_on_format["source.addMissingImports"] =
      true;
    write(".zed/settings.json", JSON.stringify(before));
    init("--linter", "oxlint", "--editors", "zed");

    const { languages } = JSON.parse(read(".zed/settings.json"));
    expect(languages.TypeScript.code_actions_on_format).toEqual({
      "source.fixAll.oxc": true,
    });
    expect(languages.TSX.code_actions_on_format).toEqual({
      "source.addMissingImports": true,
      "source.fixAll.oxc": true,
    });
  });

  test("keeps a list of code actions on save", () => {
    write(
      ".vscode/settings.json",
      '{ "editor.codeActionsOnSave": ["source.fixAll.stylelint"] }\n'
    );
    init("--linter", "oxlint", "--editors", "vscode");
    expect(
      JSON.parse(read(".vscode/settings.json"))["editor.codeActionsOnSave"]
    ).toEqual({
      "source.fixAll.oxc": "explicit",
      "source.fixAll.stylelint": "explicit",
    });
  });

  test("carries on past an agent settings file it can't parse", () => {
    write(".gemini/settings.json", '{ "context": ');
    expect(
      init("--linter", "oxlint", "--agents", "gemini", "--hooks", "claude")
    ).toContain("Couldn't parse .gemini/settings.json");
    expect(read(".gemini/settings.json")).toBe('{ "context": ');
    expect(has(".claude/settings.json")).toBe(true);
  });

  test("keeps the flags on an Aider lint command", () => {
    write(".aider.conf.yml", 'lint-cmd: "js: npx ultracite fix --unsafe"\n');
    init("--linter", "oxlint", "--agents", "aider");
    expect(read(".aider.conf.yml")).toContain("js: npx ultracite fix --unsafe");
  });
});
