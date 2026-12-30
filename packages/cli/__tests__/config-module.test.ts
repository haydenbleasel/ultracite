import { describe, expect, test } from "bun:test";

import {
  arrayEntries,
  parseConfigModule,
  readModuleStrings,
  renderEntries,
  renderImport,
  renderJsonProperty,
  stringArrayValues,
  restoreComments,
} from "../src/linters/config-module";

const source = `// Oxlint config
import { defineConfig, type OxlintConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import effect from "@effect/tsgo/oxlint"; // Effect diagnostics

const jsPlugins = selectJsPlugins(["github"]);

export default defineConfig({
  extends: [core, effect],
  // project-specific
  rules: { "no-console": "off" }, // noisy
  ...shared,
  // plugins: [],
} satisfies OxlintConfig);
`;

const commentsOf = (contents: string) => {
  const parsed = parseConfigModule(contents);

  if (parsed.kind !== "module") {
    throw new Error(`expected a module, got ${parsed.kind}`);
  }

  return parsed.module;
};

describe("restoreComments", () => {
  test("puts comments back on the imports and consts still there", () => {
    const comments = commentsOf(`// header
import { defineConfig } from "oxlint"; // the tool
// the preset
import core from "ultracite/oxlint/core"; // core
// gone with its import
import react from "ultracite/oxlint/react";

// the plugins
const jsPlugins = selectJsPlugins(["github"]); // slow

export default defineConfig({ extends: [core, react, jsPlugins] }); // the end
// footer
`);

    expect(
      restoreComments(
        comments,
        `import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import vue from "ultracite/oxlint/vue";

const jsPlugins = selectJsPlugins(["github"]);

export default defineConfig({ extends: [core, vue, jsPlugins] });
`
      )
    ).toBe(`// header
import { defineConfig } from "oxlint"; // the tool
// the preset
import core from "ultracite/oxlint/core"; // core
import vue from "ultracite/oxlint/vue";

// the plugins
const jsPlugins = selectJsPlugins(["github"]); // slow

export default defineConfig({ extends: [core, vue, jsPlugins] }); // the end
// footer
`);
  });

  test("keeps the header first when its import has moved down", () => {
    const first = '// @ts-check\nimport { defineConfig } from "eslint/config";';

    const comments = commentsOf(
      `${first}\n\nexport default defineConfig([]);\n`
    );

    expect(
      restoreComments(
        comments,
        `import core from "ultracite/eslint/core";\n${first}\n\nexport default defineConfig([...core]);\n`
      )
    ).toBe(
      '// @ts-check\nimport core from "ultracite/eslint/core";\nimport { defineConfig } from "eslint/config";\n\nexport default defineConfig([...core]);\n'
    );
  });
});

describe("parseConfigModule", () => {
  test("splits imports, statements and the exported config", () => {
    const parsed = parseConfigModule(source);

    if (parsed.kind !== "module") {
      throw new Error(`expected a module, got ${parsed.kind}`);
    }

    const { module } = parsed;
    expect(module.callee).toBe("defineConfig");
    expect(module.container).toBe("object");
    expect(module.imports.map((item) => item.source)).toEqual([
      "oxlint",
      "ultracite/oxlint/core",
      "@effect/tsgo/oxlint",
    ]);
    expect(module.imports[0]?.text).toBe(
      '// Oxlint config\nimport { defineConfig, type OxlintConfig } from "oxlint";'
    );
    expect(module.imports[0]?.namedSpecifiers.map((item) => item.text)).toEqual(
      ["defineConfig", "type OxlintConfig"]
    );
    expect(module.imports[2]?.text).toBe(
      'import effect from "@effect/tsgo/oxlint"; // Effect diagnostics'
    );
    expect(
      module.statements.map(({ start, end, ...statement }) => ({
        ...statement,
        source: source.slice(start, end),
      }))
    ).toEqual([
      {
        comments: { leading: "", trailing: "" },
        declaredNames: ["jsPlugins"],
        initCallee: "selectJsPlugins",
        names: ["selectJsPlugins"],
        sources: new Map([["jsPlugins", []]]),
        source: 'const jsPlugins = selectJsPlugins(["github"]);',
        text: 'const jsPlugins = selectJsPlugins(["github"]);',
      },
    ]);
    expect(
      module.entries.map(({ comment, key, spreadOf, text }) => ({
        comment,
        key,
        spreadOf,
        text,
      }))
    ).toEqual([
      {
        comment: null,
        key: "extends",
        spreadOf: null,
        text: "extends: [core, effect]",
      },
      {
        comment: "// noisy",
        key: "rules",
        spreadOf: null,
        text: '// project-specific\n  rules: { "no-console": "off" }',
      },
      { comment: null, key: null, spreadOf: "shared", text: "...shared" },
    ]);
    expect(module.danglingComments).toEqual(["// plugins: [],"]);
  });

  test("reads array and argument-list configs", () => {
    const array = parseConfigModule("export default [...core, { rules: {} }];");

    const args = parseConfigModule(
      "export default tseslint.config(...core, { rules: {} });"
    );

    expect(array.kind === "module" && array.module.container).toBe("array");
    expect(args.kind === "module" && args.module.container).toBe("arguments");
    expect(
      args.kind === "module" &&
        args.module.entries.map((entry) => entry.spreadOf)
    ).toEqual(["core", null]);
  });

  test("tells syntax errors apart from configs without a default export", () => {
    expect(parseConfigModule("export default {").kind).toBe("unparseable");
    expect(parseConfigModule("module.exports = {};").kind).toBe("unrecognized");
  });

  test("reads the names code uses, not property keys, comments or strings", () => {
    const parsed =
      parseConfigModule(`const local = { ...shared, rules: base.rules };

export default defineConfig({
  // Not selectJsPlugins.
  jsPlugins: ["jsPluginSettings"],
  rules: { ...local, [key]: \`\${level}\` },
  settings,
});
`);

    if (parsed.kind !== "module") {
      throw new Error(`expected a module, got ${parsed.kind}`);
    }

    expect(parsed.module.statements.map((item) => item.names)).toEqual([
      ["shared", "base"],
    ]);
    expect(parsed.module.entries.map((entry) => entry.names)).toEqual([
      [],
      ["local", "key", "level"],
      ["settings"],
    ]);
  });

  test("doesn't read the names code declares or the keys of types and classes", () => {
    const parsed =
      parseConfigModule(`const pick = (list, { core } = defaults) =>
  list.map((jsPlugins) => [jsPlugins, core, outer]);
type Options = { fullPlugins(): void; rules: Linter.Rules };
enum Level { jsPluginSettings }
class Cache { #core = 1; read() { return this.#core; } }
function wrap(config) { try { return config; } catch (error) { return error; } }

export default {};
`);

    if (parsed.kind !== "module") {
      throw new Error(`expected a module, got ${parsed.kind}`);
    }

    expect(parsed.module.statements.map((item) => item.names)).toEqual([
      ["defaults", "outer"],
      ["Linter"],
      [],
      [],
      [],
    ]);
  });

  test("reads what each const and entry takes its whole value from", () => {
    const config = `const a = [], b = core, c = { ...jsPlugins, rules: react.rules };

export default defineConfig({
  extends: [b, jp.default, { ...c }, preset.rules],
});
`;

    const parsed = parseConfigModule(config);

    if (parsed.kind !== "module") {
      throw new Error(`expected a module, got ${parsed.kind}`);
    }

    expect(parsed.module.statements[0]?.sources).toEqual(
      new Map([
        ["a", []],
        ["b", ["core"]],
        ["c", ["jsPlugins"]],
      ])
    );

    const [extendsEntry] = parsed.module.entries;

    expect(
      arrayEntries(config, extendsEntry?.value ?? null)?.map(
        (entry) => entry.sources
      )
    ).toEqual([["b"], ["jp.default"], ["c"], []]);
  });
});

// What a formatter set to Windows line endings, or to tabs, makes of a text.
const withWindowsLineEndings = (text: string) => text.replaceAll("\n", "\r\n");

const withTabs = (text: string) => text.replaceAll("\n  ", "\n\t");

const readModule = (text: string) => {
  const parsed = parseConfigModule(text);

  return parsed.kind === "module" ? parsed.module : null;
};

describe("positions in the source", () => {
  // The parser counts positions through its own copy of the text, where a
  // line break is one character and a tab is several spaces.
  test.each([
    ["Windows line endings", withWindowsLineEndings],
    ["tabs", withTabs],
    [
      "tabs and Windows line endings",
      (text: string) => withWindowsLineEndings(withTabs(text)),
    ],
    ["a byte order mark", (text: string) => `\uFEFF${text}`],
  ])("reads the same text from a file with %s", (_name, convert) => {
    const multiLine = source.replace(
      'rules: { "no-console": "off" }, // noisy',
      'rules: {\n    "no-console": "off", // noisy\n  },'
    );

    const expected = readModule(multiLine);
    const module = readModule(convert(multiLine));

    const converted = (text: string) => convert(text).replace("\uFEFF", "");

    expect(expected).not.toBeNull();
    expect(module?.imports.map(({ text }) => text)).toEqual(
      expected?.imports.map(({ text }) => converted(text))
    );
    expect(module?.statements.map(({ text }) => text)).toEqual(
      expected?.statements.map(({ text }) => converted(text))
    );
    expect(module?.entries.map(({ text }) => text)).toEqual(
      expected?.entries.map(({ text }) => converted(text))
    );
    expect(module?.entries.map(({ comment }) => comment)).toEqual(
      expected?.entries.map(({ comment }) => comment)
    );
    expect(module?.danglingComments).toEqual(expected?.danglingComments);
  });
});

describe("readModuleStrings", () => {
  test("reads the strings code holds and none a comment mentions", () => {
    expect(
      readModuleStrings(`// "top"
import core from "ultracite/oxlint/core"; // "trailing"

/** "docs" */
export default {
  extends: [core /* "inner" */],
  // jsPlugins: ["commented-out"],
  jsPlugins: ['single', \`template\`],
  rules: { "no-console": "off" },
};
/* "closing" */`)
    ).toEqual([
      "ultracite/oxlint/core",
      "single",
      "template",
      "no-console",
      "off",
    ]);
  });

  test("keeps a string that only looks like a comment", () => {
    expect(
      readModuleStrings(
        'export default ["https://example.com/* not a comment */"];'
      )
    ).toEqual(["https://example.com/* not a comment */"]);
  });

  // The strings are the values the parsed code holds, not slices of the
  // text, so how the file is formatted doesn't change them.
  test("reads the same strings whatever the line endings and indentation", () => {
    const strings = readModuleStrings(source);

    expect(strings).toContain("@effect/tsgo/oxlint");
    expect(strings).not.toContain("plugins: []");
    expect(readModuleStrings(withWindowsLineEndings(source))).toEqual(strings);
    expect(readModuleStrings(withTabs(source))).toEqual(strings);
  });

  test("returns null for a source that isn't a module", () => {
    expect(readModuleStrings("export default {")).toBeNull();
    expect(readModuleStrings('{ "extends": ["core"] }')).toBeNull();
  });
});

describe("rendering", () => {
  test("renders entries with their comments", () => {
    expect(
      renderEntries(
        [
          { comment: null, text: "...core" },
          { comment: "// noisy", text: '\n  rules: { "a": "off" }' },
        ],
        ["// dangling"]
      )
    ).toBe('  ...core,\n  rules: { "a": "off" }, // noisy\n  // dangling');
  });

  test("renders imports and JSON properties", () => {
    expect(renderImport("oxlint", ["defineConfig", "type X"])).toBe(
      'import { defineConfig, type X } from "oxlint";'
    );
    expect(renderJsonProperty("no-console", "off").text).toBe(
      '"no-console": "off"'
    );
    expect(renderJsonProperty("rules", { a: 1 }).text).toBe(
      'rules: {\n    "a": 1\n  }'
    );
  });

  test("reads string arrays only when every element is a string", () => {
    const parsed = parseConfigModule(
      'export default { a: ["x", "y"], b: ["x", y] };'
    );

    const values =
      parsed.kind === "module"
        ? parsed.module.entries.map((entry) => stringArrayValues(entry.value))
        : [];

    expect(values).toEqual([["x", "y"], null]);
  });
});
