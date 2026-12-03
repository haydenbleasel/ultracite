import { describe, expect, spyOn, test } from "bun:test";
import path from "node:path";
import process from "node:process";

import { detectToolchain } from "../src/config-resolution";
import {
  mergeVitePlusConfig,
  vitePlusCompatibilityError,
} from "../src/linters/vite-plus";
import { vitePlusPresetUsage } from "../src/linters/vite-plus-config";
import { runVitePlusCheck } from "../src/linters/vite-plus-runner";
import * as spawnSyncModule from "../src/spawn-sync";
import { mockFileSystem, restoreFileSystemMock } from "./mock-fs";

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

  test.each([
    ["oxlint.config.ts", "oxlint", true],
    ["biome.json", "biome", false],
    ["eslint.config.mjs", "eslint", false],
  ] as const)(
    "selects the active toolchain beside %s",
    (filename, linter, vitePlus) => {
      try {
        mockFileSystem({
          [path.join(project, "package.json")]:
            '{"devDependencies":{"vite-plus":"1.9.0"}}',
          [path.join(project, "vite.config.ts")]: config,
          [path.join(project, filename)]: "{}",
        });

        const active = detectToolchain(project);
        expect(active.linter).toBe(linter);
        expect(Boolean(active.vitePlus)).toBe(vitePlus);
      } finally {
        restoreFileSystemMock();
      }
    }
  );
});

describe("Vite+ check execution", () => {
  const dir = process.cwd();
  const configPath = path.join(dir, "vite.config.ts");
  const setup = { configPath, dir, fmt: true, lint: true };

  test("keeps formatting disabled when a reporter requires split execution", () => {
    const spawn = spyOn(spawnSyncModule, "spawnSync")
      .mockClear()
      .mockReturnValueOnce({ status: 0, stdout: "[false,true,false]" })
      .mockReturnValue({ status: 0 });

    try {
      runVitePlusCheck(setup, ["src/test.ts"], ["-f", "json"], { fix: true });

      expect(spawn.mock.calls.slice(1).map(([, args]) => args)).toEqual([
        [
          "lint",
          "--config",
          configPath,
          "--no-error-on-unmatched-pattern",
          "--fix",
          "-f",
          "json",
          "src/test.ts",
        ],
      ]);
    } finally {
      spawn.mockRestore();
    }
  });

  test("preserves the explicit formatter config when linting is disabled", () => {
    const spawn = spyOn(spawnSyncModule, "spawnSync")
      .mockClear()
      .mockReturnValueOnce({ status: 0, stdout: "[true,true,true]" })
      .mockReturnValue({ status: 0 });

    try {
      runVitePlusCheck(
        setup,
        ["src/test.ts"],
        ["--no-lint", "--config", "other.ts", "-f", "json"],
        {}
      );

      expect(spawn.mock.calls.slice(1).map(([, args]) => args)).toEqual([
        [
          "fmt",
          "--check",
          "--no-error-on-unmatched-pattern",
          "--config",
          "other.ts",
          "src/test.ts",
        ],
        [
          "lint",
          "--config",
          configPath,
          "--no-error-on-unmatched-pattern",
          "--type-check-only",
          "-f",
          "json",
          "src/test.ts",
        ],
      ]);
    } finally {
      spawn.mockRestore();
    }
  });

  test.each([
    ["separate", ["-f", "json"]],
    ["long", ["--format=json"]],
    ["short", ["-fjson"]],
  ] as const)(
    "accepts a %s reporter with both lint and fmt disabled",
    (_name, flags) => {
      const spawn = spyOn(spawnSyncModule, "spawnSync")
        .mockClear()
        .mockReturnValueOnce({ status: 0, stdout: "[true,true,true]" })
        .mockReturnValue({ status: 0 });

      try {
        runVitePlusCheck(
          setup,
          ["src/test.ts"],
          ["--no-lint", "--no-fmt", ...flags],
          {}
        );

        expect(spawn.mock.calls.slice(1).map(([, args]) => args)).toEqual([
          [
            "lint",
            "--config",
            configPath,
            "--no-error-on-unmatched-pattern",
            "--type-check-only",
            ...flags,
            "src/test.ts",
          ],
        ]);
      } finally {
        spawn.mockRestore();
      }
    }
  );

  test("preserves the reporter and skips fixes in type-check-only mode", () => {
    const spawn = spyOn(spawnSyncModule, "spawnSync")
      .mockClear()
      .mockReturnValueOnce({ status: 0, stdout: "[false,false,true]" })
      .mockReturnValue({ status: 0 });

    try {
      runVitePlusCheck(
        setup,
        ["src/test.ts"],
        ["-f", "json", "--fix-dangerously", "--fix-suggestions"],
        {}
      );

      expect(spawn.mock.calls.slice(1).map(([, args]) => args)).toEqual([
        [
          "lint",
          "--config",
          configPath,
          "--no-error-on-unmatched-pattern",
          "--type-check-only",
          "-f",
          "json",
          "src/test.ts",
        ],
      ]);
    } finally {
      spawn.mockRestore();
    }
  });

  test.each([
    ["separate", ["--format", "json"]],
    ["long", ["--format=json"]],
    ["short", ["-fjson"]],
  ] as const)(
    "drops the %s lint reporter when only formatting runs",
    (_name, flags) => {
      const spawn = spyOn(spawnSyncModule, "spawnSync")
        .mockClear()
        .mockReturnValueOnce({ status: 0, stdout: "[true,true,false]" })
        .mockReturnValue({ status: 0 });

      try {
        runVitePlusCheck(setup, ["src/test.ts"], ["--no-lint", ...flags], {});

        expect(spawn.mock.calls.slice(1).map(([, args]) => args)).toEqual([
          [
            "fmt",
            "--config",
            configPath,
            "--check",
            "--no-error-on-unmatched-pattern",
            "src/test.ts",
          ],
        ]);
      } finally {
        spawn.mockRestore();
      }
    }
  );

  test("runs composite checks from the config directory on caller-relative targets", () => {
    const spawn = spyOn(spawnSyncModule, "spawnSync")
      .mockClear()
      .mockReturnValue({ status: 0 });

    const parent = path.dirname(dir);

    try {
      runVitePlusCheck({ ...setup, dir: parent }, ["src/test.ts"], [], {});

      expect(spawn).toHaveBeenCalledWith(
        "vp",
        [
          "check",
          "--continue-on-error",
          "--no-error-on-unmatched-pattern",
          path.join(dir, "src/test.ts"),
        ],
        { cwd: parent }
      );
    } finally {
      spawn.mockRestore();
    }
  });
});
