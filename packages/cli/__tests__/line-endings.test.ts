import { afterEach, describe, expect, test } from "bun:test";

import { eolOf, withLineEndingsOf } from "../src/line-endings";
import { eslint } from "../src/linters/eslint";
import { oxfmt } from "../src/linters/oxfmt";
import { oxlint } from "../src/linters/oxlint";
import { prettier } from "../src/linters/prettier";
import { restoreFileSystemMock } from "./mock-fs";
import { mockProject } from "./mock-project";

const toCrlf = (text: string): string => text.replaceAll("\n", "\r\n");

describe("line endings", () => {
  test("reads a file's line ending", () => {
    expect(eolOf("a\nb\n")).toBe("\n");
    expect(eolOf("a\r\nb\r\n")).toBe("\r\n");
    expect(eolOf("")).toBe("\n");
  });

  test("gives text the line endings of the file it goes in", () => {
    expect(withLineEndingsOf("a\nb\r\nc", "x\r\n")).toBe("a\r\nb\r\nc");
    expect(withLineEndingsOf("a\nb", "x\n")).toBe("a\nb");
  });
});

describe("config updates", () => {
  afterEach(() => {
    restoreFileSystemMock();
  });

  // Each config has a line of the project's own, which an update carries over
  // as written, between lines init generates.
  const configs = [
    {
      name: "oxlint.config.ts",
      source: `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

const ours = {
  eqeqeq: "off",
};

export default defineConfig({ extends: [core], rules: ours });
`,
      update: () => oxlint.update({ frameworks: ["react"] }),
    },
    {
      name: "oxfmt.config.ts",
      source: `import { defineConfig } from "oxfmt";
import ultracite from "ultracite/oxfmt";

const ours = {
  semi: false,
};

export default defineConfig({ ...ultracite, ...ours });
`,
      update: () => oxfmt.update(),
    },
    {
      name: "eslint.config.mjs",
      source: `import core from "ultracite/eslint/core";

const ours = {
  rules: { eqeqeq: "off" },
};

export default [...core, ours];
`,
      update: () => eslint.update({ frameworks: ["react"] }),
    },
    {
      name: "prettier.config.mjs",
      source: `import ultracite from "ultracite/prettier";

const ours = {
  semi: false,
};

export default { ...ultracite, ...ours };
`,
      update: () => prettier.update(),
    },
  ];

  const updateConfig = async (
    { name, update }: Pick<(typeof configs)[number], "name" | "update">,
    source: string
  ): Promise<string | undefined> => {
    const written = mockProject({
      [`./${name}`]: source,
      "./package.json": '{ "type": "module" }',
    });

    await update();

    return written.get(`./${name}`);
  };

  test.each(configs)("keep the CRLF line endings of $name", async (config) => {
    const expected = await updateConfig(config, config.source);

    expect(expected).toContain("const ours = {\n");
    expect(await updateConfig(config, toCrlf(config.source))).toBe(
      toCrlf(expected ?? "")
    );
  });

  test("keep them when a workspace config's import is split in two", async () => {
    const written = mockProject({
      "./apps/web/oxlint.config.ts":
        'import { defineConfig, type OxlintConfig } from "oxlint";\r\n\r\nexport default defineConfig({});\r\n',
    });

    await oxlint.retargetWorkspaceConfig("apps/web/oxlint.config.ts", {
      bun: true,
    });

    const output = written.get("./apps/web/oxlint.config.ts") ?? "";
    expect(output).toContain("ultracite/bun");
    expect(output.replaceAll("\r\n", "")).not.toContain("\n");
  });
});
