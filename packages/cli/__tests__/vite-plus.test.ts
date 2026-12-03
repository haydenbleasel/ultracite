import { describe, expect, test } from "bun:test";

import { mergeVitePlusConfig } from "../src/linters/vite-plus";
import { vitePlusPresetUsage } from "../src/linters/vite-plus-config";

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
