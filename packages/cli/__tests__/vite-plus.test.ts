import { describe, expect, test } from "bun:test";
import path from "node:path";
import process from "node:process";

import { ignorePatterns as coreIgnorePatterns } from "../config/shared/ignores.mjs";
import {
  mergeVitePlusConfig,
  planVitePlusConfig,
  vitePlusCompatibilityError,
} from "../src/linters/vite-plus";
import { mockFileSystem, restoreFileSystemMock } from "./mock-fs";

test.each(["biome.json", "eslint.config.mjs"])(
  "Vite+ init reports a root %s before merging presets",
  (file) => {
    const dir = process.cwd();

    try {
      mockFileSystem({
        [path.join(dir, "package.json")]:
          '{"devDependencies":{"vite-plus":"1.9.0"}}',
        [path.join(dir, "vite.config.ts")]: "export default {};",
        [path.join(dir, file)]: "{}",
      });

      expect(() => planVitePlusConfig({}, {})).toThrow(
        `${file} takes precedence over Vite+`
      );
    } finally {
      restoreFileSystemMock();
    }
  }
);

describe("Vite+ config merge", () => {
  test.each(["sharedOptions", "{ ...sharedOptions }"])(
    "reports when lint.options %s blocks --type-aware",
    (options) => {
      const source = `const sharedOptions = { typeAware: false };
export default { lint: { options: ${options} } };`;

      expect(() =>
        mergeVitePlusConfig(source, { typeAware: true }, {})
      ).toThrow("lint.options must be an object literal with static keys");
    }
  );

  test("enables type-aware linting while keeping other options", () => {
    const source =
      "export default { lint: { options: { typeAware: false, typeCheck: true } } };";

    expect(mergeVitePlusConfig(source, { typeAware: true }, {})).toContain(
      "options: { typeAware: true, typeCheck: true }"
    );
  });

  // Oxlint only skips node_modules through a .gitignore, so losing core's
  // ignore list to the project's own makes `fix` rewrite installed packages
  // in a project without one (issue #737).
  test("keeps **/node_modules ignored when the project has its own ignore lists", () => {
    const source = `import { defineConfig } from "vite-plus";

export default defineConfig({
  fmt: { ignorePatterns: ["CHANGELOG.md"], printWidth: 100 },
  lint: { env: { node: true }, ignorePatterns: ["dist/**"] },
});
`;

    const merged = mergeVitePlusConfig(source, {}, {});

    if (!merged) {
      throw new Error("expected an updated config");
    }

    expect(coreIgnorePatterns).toContain("**/node_modules");
    expect(merged).toContain(
      'ignorePatterns: [...core.ignorePatterns, "dist/**"]'
    );
    expect(merged).toContain("env: { ...core.env, node: true }");
    expect(merged).toContain(
      'fmt: { ...ultraciteFmt, ignorePatterns: [...ultraciteFmt.ignorePatterns, "CHANGELOG.md"], printWidth: 100 }'
    );
    expect(mergeVitePlusConfig(merged, {}, {})).toBe(merged);
  });

  test("adds Ultracite's ignore list to a multi-line or computed one", () => {
    const source = `import shared from "./shared";

export default {
  lint: {
    env: shared.env,
    ignorePatterns: [
      "dist/**",
      "coverage/**",
    ],
  },
  fmt: {
    ignorePatterns: shared.ignores,
  },
};
`;

    const merged = mergeVitePlusConfig(source, {}, {});

    expect(merged).toContain("env: { ...core.env, ...(shared.env) }");
    expect(merged).toContain(
      'ignorePatterns: [\n      ...core.ignorePatterns,\n      "dist/**",\n      "coverage/**",\n    ]'
    );
    expect(merged).toContain(
      "ignorePatterns: [...ultraciteFmt.ignorePatterns, ...(shared.ignores)]"
    );
  });

  test("leaves an ignore list as written once the presets are applied", () => {
    const source = `import core from "ultracite/oxlint/core";
import ultraciteFmt from "ultracite/oxfmt";

export default {
  fmt: { ...ultraciteFmt, ignorePatterns: ["CHANGELOG.md"] },
  lint: { env: { node: true }, extends: [core], ignorePatterns: ["dist/**"] },
};
`;

    expect(mergeVitePlusConfig(source, {}, {})).toBe(source);
  });

  test("removes comments attached to replaced plugin properties", () => {
    const source = `
import core from "ultracite/oxlint/core";
import { selectJsPlugins, jsPluginSettings } from "ultracite/oxlint/js-plugins";
const jsPlugins = selectJsPlugins(["react-doctor"]);
export default {
  lint: {
    extends: [core, jsPlugins],
    // Generated plugins
    jsPlugins: jsPlugins.jsPlugins, // Used by older Oxlint
    // Generated settings
    settings: jsPluginSettings,
    // Project rules
    rules: { "no-console": "off" },
  },
};`;

    const merged = mergeVitePlusConfig(
      source,
      { jsPlugins: ["anti-slop"] },
      {}
    );

    expect(merged).not.toContain("Generated plugins");
    expect(merged).not.toContain("Used by older Oxlint");
    expect(merged).not.toContain("Generated settings");
    expect(merged).toContain(
      '    // Project rules\n    rules: { "no-console": "off" },'
    );
  });

  test("keeps the settings a selection of the project's own may need", () => {
    const source = `
import core from "ultracite/oxlint/core";
import { selectJsPlugins, jsPluginSettings } from "ultracite/oxlint/js-plugins";
const names = ["react-doctor"];
const jsPlugins = selectJsPlugins(names);
export default {
  lint: {
    extends: [core, jsPlugins],
    settings: jsPluginSettings,
  },
};`;

    const merged = mergeVitePlusConfig(source, {}, {});

    expect(merged).toContain("const jsPlugins = selectJsPlugins(names);");
    expect(merged).toContain("extends: [core, jsPlugins]");
    expect(merged).toContain("settings: jsPluginSettings");
  });

  test("adds defaults when removing the first property in a compact lint object", () => {
    const source = `
import jsPlugins from "ultracite/oxlint/js-plugins";
export default { lint: {jsPlugins: jsPlugins.jsPlugins, rules: { "no-console": "off" }} };
`;

    const merged = mergeVitePlusConfig(source, {}, {});

    if (!merged) {
      throw new Error("expected an updated config");
    }

    expect(merged).toContain("extends: [core]");
    expect(merged).not.toContain("jsPlugins:");
    expect(merged).toContain('rules: { "no-console": "off" }');
    expect(mergeVitePlusConfig(merged, {}, {})).toBe(merged);
  });

  test("preserves Vite settings, project overrides and preset aliases on reruns", () => {
    const source = [
      'import { defineConfig as config } from "vite-plus";',
      'import baseline from "ultracite/oxlint/core"; // Existing alias',
      'import antiSlop from "ultracite/oxlint/anti-slop";',
      'import custom from "./local-lint";',
      "",
      "export default config({",
      "\tserver: { port: 4173 },",
      '\tstaged: { "*": "vp check --fix" },',
      "\tlint: {",
      "\t\textends: [",
      "\t\t\tbaseline, // Ultracite defaults",
      "\t\t\tantiSlop,",
      "\t\t\tcustom,",
      "\t\t],",
      "\t\trules: { 'no-console': 'off' },",
      "\t\toptions: { typeCheck: true },",
      "\t},",
      "\tfmt: { singleQuote: true },",
      "});",
      "",
    ].join("\r\n");

    const merged = mergeVitePlusConfig(
      source,
      { frameworks: ["solid"], typeAware: true },
      {}
    );

    if (!merged) {
      throw new Error("expected an updated config");
    }

    expect(merged).toContain(
      'import baseline from "ultracite/oxlint/core"; // Existing alias'
    );
    expect(merged.match(/ultracite\/oxlint\/core/gu)).toHaveLength(1);
    expect(merged).toMatch(
      /baseline, \/\/ Ultracite defaults\s+solid,\s+antiSlop,\s+custom/u
    );
    expect(merged).toContain("\r\n\tserver: { port: 4173 },\r\n");
    expect(merged).toContain('\tstaged: { "*": "vp check --fix" },');
    expect(merged).toContain("rules: { 'no-console': 'off' }");
    expect(merged).toContain("options: { typeAware: true, typeCheck: true }");
    expect(merged).toContain("fmt: { ...ultraciteFmt, singleQuote: true }");
    expect(merged.replaceAll("\r\n", "")).not.toContain("\n");
    expect(mergeVitePlusConfig(merged, {}, {})).toBe(merged);
  });

  test("keeps a formatter preset referenced directly and reuses selected JS plugins", () => {
    const source = `
import { defineConfig } from "vite-plus";
import formatPreset from "ultracite/oxfmt";

const core = "project binding";

export default defineConfig({
  fmt: formatPreset,
  server: { host: core },
});
`;

    const merged = mergeVitePlusConfig(
      source,
      {
        frameworks: ["next"],
        jsPlugins: ["oxlint-plugin-react-doctor", "anti-slop"],
      },
      {}
    );

    if (!merged) {
      throw new Error("expected an updated config");
    }

    expect(merged).toContain(
      'import ultraciteCore from "ultracite/oxlint/core";'
    );
    expect(merged).toContain("fmt: formatPreset");
    expect(merged).toContain(
      'const jsPlugins = selectJsPlugins(["react-doctor"]);'
    );
    expect(merged).toMatch(
      /extends: \[ultraciteCore, next, jsPlugins, nextJsPlugins, antiSlop\]/u
    );
    expect(merged).toContain("settings: jsPluginSettings");
    expect(mergeVitePlusConfig(merged, {}, {})).toBe(merged);
  });

  test("preserves project JS plugins and adds settings for React Doctor", () => {
    const source = `
import localLint from "./lint.local";

export default {
  lint: {
    jsPlugins: localLint.jsPlugins,
    settings: { react: { version: "19" } },
  },
};
`;

    const merged = mergeVitePlusConfig(
      source,
      {
        jsPlugins: ["oxlint-plugin-react-doctor"],
      },
      {}
    );

    expect(merged).toContain("jsPlugins: localLint.jsPlugins");
    expect(merged).toContain(
      'settings: { ...jsPluginSettings, react: { version: "19" } }'
    );
  });

  test("a plain rerun does not recover a superseded generated plugin selection", () => {
    const first = mergeVitePlusConfig(
      "export default {};",
      {
        jsPlugins: ["oxlint-plugin-react-doctor"],
      },
      {}
    );

    if (!first) {
      throw new Error("expected a config with React Doctor");
    }

    const updated = mergeVitePlusConfig(
      first,
      { jsPlugins: ["anti-slop"] },
      {}
    );

    if (!updated) {
      throw new Error("expected a config with anti-slop");
    }

    expect(updated).not.toContain("selectJsPlugins");
    expect(updated).not.toContain("jsPluginSettings");
    expect(updated).toContain("extends: [core, antiSlop]");
    expect(mergeVitePlusConfig(updated, {}, {})).toBe(updated);
  });

  // Ultracite's Oxfmt preset sorts imports by source, so a merged config
  // whose preset imports sit after `vite-plus` fails `ultracite check` until
  // `ultracite fix` moves them.
  test("writes the preset imports where the formatter sorts them", () => {
    const source = `import path from "node:path";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";

import { shared } from "./shared";

export default defineConfig({ plugins: [react()], resolve: shared });
`;

    const merged = mergeVitePlusConfig(
      source,
      { frameworks: ["react", "next"] },
      {}
    );

    expect(merged?.slice(0, merged.indexOf("export default"))).toBe(
      `import path from "node:path";

import react from "@vitejs/plugin-react";
import ultraciteFmt from "ultracite/oxfmt";
import core from "ultracite/oxlint/core";
import next from "ultracite/oxlint/next";
import ultraciteReact from "ultracite/oxlint/react";
import { defineConfig } from "vite-plus";

import { shared } from "./shared";

`
    );
  });

  test("writes a preset import that sorts last after the last package import", () => {
    const source = `import react from "@vitejs/plugin-react";

import { shared } from "./shared";

export default { plugins: [react()], resolve: shared };
`;

    expect(mergeVitePlusConfig(source, {}, {})).toStartWith(
      `import react from "@vitejs/plugin-react";
import ultraciteFmt from "ultracite/oxfmt";
import core from "ultracite/oxlint/core";

import { shared } from "./shared";
`
    );
  });

  test.each([
    [
      "imports that are out of order",
      'import { defineConfig } from "vite-plus";\nimport react from "@vitejs/plugin-react";',
    ],
    [
      "a comment above the import they sort before",
      '/// <reference types="vitest/config" />\nimport { defineConfig } from "vite-plus";',
    ],
    ["no package import", 'import { shared } from "./shared";'],
  ])("adds the preset imports after the last import with %s", (_, imports) => {
    const source = `${imports}\n\nexport default { server: {} };\n`;

    expect(mergeVitePlusConfig(source, {}, {})).toStartWith(
      `${imports}
import ultraciteFmt from "ultracite/oxfmt";
import core from "ultracite/oxlint/core";

export default {`
    );
  });

  test("does not rewrite a manually configured callback", () => {
    const source = `
import core from "ultracite/oxlint/core";
import fmt from "ultracite/oxfmt";

export default () => ({ lint: { extends: [core] }, fmt });
`;

    expect(mergeVitePlusConfig(source, {}, {})).toBeNull();
  });

  test("scopes the Playwright preset to the tests init read, and keeps it on a rerun", () => {
    const merged = mergeVitePlusConfig(
      `import { defineConfig } from "vite-plus";

export default defineConfig({});
`,
      {
        frameworks: ["playwright"],
        jsPlugins: ["eslint-plugin-playwright"],
        playwrightFiles: ["e2e/**/*.spec.ts"],
      },
      {}
    );

    if (!merged) {
      throw new Error("expected a config with the Playwright preset");
    }

    expect(merged).toContain(
      'import { scopePlaywright } from "ultracite/oxlint/playwright/js-plugins";'
    );
    expect(merged).toContain(
      'const playwrightJsPlugins = scopePlaywright({ files: ["e2e/**/*.spec.ts"] });'
    );
    expect(merged).toContain(
      "extends: [core, playwright, playwrightJsPlugins]"
    );

    // A rerun reads no tests of its own, and keeps the scope as written.
    const edited = merged.replace("e2e/**/*.spec.ts", "tests/**/*.e2e.ts");

    expect(
      mergeVitePlusConfig(edited, { frameworks: ["playwright"] }, {})
    ).toBe(edited);
  });

  test("adds the Drizzle JS-plugin preset, and keeps it on a rerun", () => {
    const merged = mergeVitePlusConfig(
      "export default {};",
      { frameworks: ["drizzle"], jsPlugins: ["eslint-plugin-drizzle"] },
      {}
    );

    if (!merged) {
      throw new Error("expected a config with the Drizzle preset");
    }

    expect(merged).toContain("extends: [core, drizzle, drizzleJsPlugins]");
    expect(mergeVitePlusConfig(merged, { frameworks: ["drizzle"] }, {})).toBe(
      merged
    );
  });

  test("extends the whole Playwright preset without the tests", () => {
    const merged = mergeVitePlusConfig(
      "export default {};",
      { jsPlugins: ["eslint-plugin-playwright"] },
      {}
    );

    expect(merged).toContain(
      'import playwrightJsPlugins from "ultracite/oxlint/playwright/js-plugins";'
    );
    expect(merged).toContain("extends: [core, playwrightJsPlugins]");
    expect(merged).not.toContain("scopePlaywright");
  });

  test.each([
    "export default defineConfig(() => ({ lint: {} }));",
    "export default { ...shared, lint: {} };",
    "export default { lint: { extends: makePresets() } };",
    "export default { fmt: customFormat };",
  ])("refuses a config it cannot safely merge: %s", (source) => {
    expect(mergeVitePlusConfig(source, {}, {})).toBeNull();
  });
});

test("a re-run doesn't repeat the comment above the scoped Playwright preset", () => {
  const options = {
    frameworks: ["playwright" as const],
    jsPlugins: ["eslint-plugin-playwright" as const],
    playwrightFiles: ["e2e/**/*.spec.ts"],
  };

  const merged = mergeVitePlusConfig(
    'import { defineConfig } from "vite-plus";\n\n// https://vite.dev/config/\nexport default defineConfig({});\n',
    options,
    {}
  );

  expect(merged).toContain("scopePlaywright({");
  expect(mergeVitePlusConfig(merged ?? "", options, {})).toBe(merged);
});

describe("Vite+ toolchain compatibility", () => {
  const project = path.resolve("workspace", "project");

  test("validates a project tool override ahead of the Vite+ dependency", () => {
    const vitePlus = path.join(project, "node_modules", "vite-plus");

    const files = {
      [path.join(vitePlus, "package.json")]: '{"version":"1.10.0"}',
      [path.join(vitePlus, "node_modules", "oxfmt", "package.json")]:
        '{"version":"0.82.0"}',
      [path.join(vitePlus, "node_modules", "oxlint", "package.json")]:
        '{"version":"1.97.0"}',
    };

    try {
      mockFileSystem(files);
      expect(vitePlusCompatibilityError(project)).toBeNull();

      mockFileSystem({
        ...files,
        [path.join(project, "node_modules", "oxlint", "package.json")]:
          '{"version":"1.94.0"}',
      });
      expect(vitePlusCompatibilityError(project)).toContain("oxlint 1.94.0");
    } finally {
      restoreFileSystemMock();
    }
  });
});
