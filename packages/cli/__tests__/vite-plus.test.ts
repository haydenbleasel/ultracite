import { describe, expect, test } from "bun:test";
import path from "node:path";

import { detectToolchain } from "../src/config-resolution";
import {
  mergeVitePlusConfig,
  vitePlusCompatibilityError,
} from "../src/linters/vite-plus";
import { vitePlusPresetUsage } from "../src/linters/vite-plus-config";
import { mockFileSystem, restoreFileSystemMock } from "./mock-fs";

describe("Vite+ config merge", () => {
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
    expect(vitePlusPresetUsage(merged)).toEqual({ fmt: true, lint: true });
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

  test("recognizes a manually configured callback without rewriting it", () => {
    const source = `
import core from "ultracite/oxlint/core";
import fmt from "ultracite/oxfmt";

export default () => ({ lint: { extends: [core] }, fmt });
`;

    expect(vitePlusPresetUsage(source)).toEqual({ fmt: true, lint: true });
    expect(mergeVitePlusConfig(source, {}, {})).toBeNull();
  });

  test.each([
    "export default defineConfig(() => ({ lint: {} }));",
    "export default { ...shared, lint: {} };",
    "export default { lint: { extends: makePresets() } };",
    "export default { fmt: customFormat };",
  ])("refuses a config it cannot safely merge: %s", (source) => {
    expect(mergeVitePlusConfig(source, {}, {})).toBeNull();
  });

  test("detects applied presets rather than imports or comments alone", () => {
    const source = `
import core from "ultracite/oxlint/core";
import fmt from "ultracite/oxfmt";
export default { lint: { rules: {} }, fmt: { /* ...fmt */ } };
`;

    expect(vitePlusPresetUsage(source)).toEqual({ fmt: false, lint: false });
  });
});

describe("Vite+ toolchain discovery", () => {
  const workspace = path.resolve("workspace");
  const project = path.join(workspace, "project");

  const config = `
import core from "ultracite/oxlint/core";
import fmt from "ultracite/oxfmt";
export default { lint: { extends: [core] }, fmt };
`;

  test("uses the nearest active config and honors Vite's filename precedence", () => {
    const files = {
      [path.join(workspace, "biome.json")]: "{}",
      [path.join(project, "package.json")]:
        '{"devDependencies":{"vite-plus":"catalog:"}}',
      [path.join(project, "vite.config.ts")]: config,
    };

    try {
      mockFileSystem(files);
      expect(detectToolchain(project)).toEqual({
        linter: "oxlint",
        vitePlus: {
          configPath: path.join(project, "vite.config.ts"),
          dir: project,
          fmt: true,
          lint: true,
        },
      });

      mockFileSystem({
        ...files,
        [path.join(project, "vite.config.js")]: "export default {};",
      });
      expect(detectToolchain(project)).toEqual({
        linter: "biome",
        vitePlus: null,
      });
    } finally {
      restoreFileSystemMock();
    }
  });

  test("validates a project tool override ahead of the Vite+ dependency", () => {
    const vitePlus = path.join(project, "node_modules", "vite-plus");

    const files = {
      [path.join(vitePlus, "package.json")]: '{"version":"1.9.0"}',
      [path.join(vitePlus, "node_modules", "oxfmt", "package.json")]:
        '{"version":"0.81.0"}',
      [path.join(vitePlus, "node_modules", "oxlint", "package.json")]:
        '{"version":"1.96.0"}',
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
