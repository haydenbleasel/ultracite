import { describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import type { OxlintConfig } from "oxlint";
import { lt } from "semver";

import { defineConfig } from "../config/bun/index.mjs";
import { bunRules } from "../config/bun/rules.mjs";
import oxfmt from "../config/oxfmt/index.mjs";
import antiSlop from "../config/oxlint/anti-slop/index.mjs";
import core from "../config/oxlint/core/index.mjs";
import vue from "../config/oxlint/vue/index.mjs";
import { MIN_BUN_VERSION } from "../src/dependencies";

const oxlintConfigDirectory = path.join(
  import.meta.dirname,
  "../config/oxlint"
);

const childDirectories = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? [entry.name] : []
  );

// Every preset, including the nested add-ons such as next/js-plugins.
const presetNames = childDirectories(oxlintConfigDirectory).flatMap((name) => [
  name,
  ...childDirectories(path.join(oxlintConfigDirectory, name)).map(
    (child) => `${name}/${child}`
  ),
]);

const ruleNames = (config: OxlintConfig): string[] => [
  ...Object.keys(config.rules ?? {}),
  ...(config.overrides ?? []).flatMap((override) =>
    Object.keys(override.rules ?? {})
  ),
];

const forBun = (preset: OxlintConfig): OxlintConfig => {
  const [adapted] = defineConfig({ extends: [preset] }).extends;

  return adapted;
};

// oxlint plugins Bun has no rules for at all, listed as `plugin/*`; any
// other rule Bun lacks is listed by name.
const unsupportedPlugins = new Set(["jsdoc", "vue"]);

const droppedRules = (preset: OxlintConfig): string[] => {
  const kept = new Set(ruleNames(forBun(preset)));

  return [
    ...new Set(
      ruleNames(preset)
        .filter((name) => !kept.has(name))
        .map((name) => {
          const plugin = name.split("/")[0] ?? "";

          return unsupportedPlugins.has(plugin) ? `${plugin}/*` : name;
        })
    ),
  ].toSorted();
};

// The rule at the end of a line of the unix format, as `plugin(rule)`:
// `src/total.ts:1:1: Unexpected var [Error/eslint(no-var)]`.
const REPORTED_RULE_RE = /\[(?:Error|Warning)\/(?<rule>[^\]]+)\]$/u;
const LINE_BREAK_RE = /\r?\n/u;

// The run gives up before the test does, so a hung `bun lint` fails by name
// rather than as a bare test timeout.
const SUBPROCESS_TIMEOUT_MS = 20_000;
const TEST_TIMEOUT_MS = 30_000;

interface BunLintRun {
  // Null when a signal ended the run.
  exitCode: number | null;
  rules: string[];
  stderr: string;
}

// Lints fixtures/bun-lint with the Bun running the tests, the way `ultracite
// check` runs `bun lint`. `bun lint` reads a config as an Oxlint one only
// under Oxlint's own file names, and one of those inside the repo is a nested
// config to the repo's own Oxlint run. So the fixture's sources are copied to
// a project in the system temp directory, whose oxlint.config.ts hands on the
// fixture's entry config.
const runBunLint = async (): Promise<BunLintRun> => {
  // An older Bun takes `lint` for a package.json script and exits 1 with
  // `Script not found "lint"`, which would read as lint problems.
  if (lt(Bun.version, MIN_BUN_VERSION)) {
    throw new Error(
      `These tests run \`bun lint\`, which needs Bun ${MIN_BUN_VERSION} or later, and they are running on Bun ${Bun.version}`
    );
  }

  const fixtureDir = path.join(import.meta.dirname, "fixtures/bun-lint");
  const entry = pathToFileURL(path.join(fixtureDir, "entry.mjs")).href;

  const projectDir = path.join(
    os.tmpdir(),
    `ultracite-bun-lint-${randomUUID()}`
  );

  const sources = [...new Bun.Glob("src/**/*").scanSync({ cwd: fixtureDir })];

  try {
    await Promise.all([
      Bun.write(
        path.join(projectDir, "oxlint.config.ts"),
        `export { default } from ${JSON.stringify(entry)};\n`
      ),
      ...sources.map((file) =>
        Bun.write(
          path.join(projectDir, file),
          Bun.file(path.join(fixtureDir, file))
        )
      ),
    ]);

    const result = Bun.spawnSync(
      [process.execPath, "lint", "--no-script", "--format", "unix", "src"],
      { cwd: projectDir, timeout: SUBPROCESS_TIMEOUT_MS }
    );

    if (result.exitedDueToTimeout) {
      throw new Error(
        `bun lint did not finish linting a copy of fixtures/bun-lint within ${SUBPROCESS_TIMEOUT_MS}ms`
      );
    }

    return {
      exitCode: result.exitCode,
      rules: result.stdout
        .toString()
        .split(LINE_BREAK_RE)
        .flatMap((line) => {
          const rule = REPORTED_RULE_RE.exec(line)?.groups?.rule;

          return rule ? [rule] : [];
        })
        .toSorted(),
      stderr: result.stderr.toString(),
    };
  } finally {
    await Bun.$`rm -rf ${projectDir}`.quiet();
  }
};

let bunLintRun: Promise<BunLintRun> | undefined;

// The fixture doesn't change during a run, so it is linted once.
const lintBunFixture = (): Promise<BunLintRun> => {
  bunLintRun ??= runBunLint();

  return bunLintRun;
};

describe("ultracite/bun defineConfig", () => {
  test("drops the jsdoc rules and plugin from core", () => {
    const adapted = forBun(core);

    expect(ruleNames(adapted).some((name) => name.startsWith("jsdoc/"))).toBe(
      false
    );
    expect(adapted.plugins).not.toContain("jsdoc");
    expect(adapted.plugins).toEqual(
      core.plugins?.filter((plugin) => plugin !== "jsdoc")
    );
    expect(adapted.rules?.eqeqeq).toEqual(core.rules?.eqeqeq);
    expect(adapted.ignorePatterns).toBe(core.ignorePatterns);
  });

  test("keeps the rules of JS plugins, which Bun runs itself", () => {
    expect(forBun(antiSlop).rules).toEqual(antiSlop.rules);
    expect(forBun(antiSlop).jsPlugins).toEqual(antiSlop.jsPlugins);
  });

  test("drops unsupported rules from overrides and nested extends", () => {
    const preset: OxlintConfig = {
      extends: [
        { rules: { "jsdoc/check-access": "error", "no-var": "error" } },
      ],
      overrides: [
        {
          files: ["**/*.vue"],
          plugins: ["vue"],
          rules: { "no-console": "error", "vue/max-props": "error" },
        },
      ],
    };

    expect(forBun(preset)).toEqual({
      extends: [{ rules: { "no-var": "error" } }],
      overrides: [
        {
          files: ["**/*.vue"],
          plugins: [],
          rules: { "no-console": "error" },
        },
      ],
    });
  });

  test("leaves out an option Bun's copy of a rule reads differently", () => {
    expect(core.rules).toMatchObject({
      "preserve-caught-error": ["error", { requireCatchParameter: true }],
    });
    expect(forBun(core).rules?.["preserve-caught-error"]).toBe("error");
  });

  // An unsupported rule the project turns on itself is its own call. Like
  // oxlint, Bun skips it unless the project also lists its plugin, and then
  // reports it as unsupported.
  test("leaves the config's own rules as written", () => {
    const config = defineConfig({
      extends: [core],
      rules: { "jsdoc/check-access": "error" },
    });

    expect(config.rules).toEqual({ "jsdoc/check-access": "error" });
  });

  test("returns a format config unchanged", () => {
    const config = { ...oxfmt, printWidth: 100 };

    expect(defineConfig(config)).toBe(config);
  });

  test("doesn't change the presets it adapts", () => {
    const before = structuredClone(core);

    forBun(core);
    forBun(vue);

    expect(core).toEqual(before);
    expect(Object.keys(vue.rules ?? {}).length).toBeGreaterThan(0);
  });

  test("knows Bun's rules under the names the presets use", () => {
    for (const name of [
      "eqeqeq",
      "typescript/no-explicit-any",
      "@typescript-eslint/no-explicit-any",
      "react/rules-of-hooks",
      "react-perf/jsx-no-new-object-as-prop",
      "jsx-a11y/alt-text",
      "nextjs/no-img-element",
      "unicorn/prefer-node-protocol",
    ]) {
      expect(bunRules).toContain(name);
    }
  });

  // When a toolchain bump enables a rule Bun doesn't have yet, it shows up
  // here: Bun users lose it until scripts/sync-bun-rules.ts picks up a Bun
  // release that has it.
  test("drops only the rules Bun is known not to have", async () => {
    const droppedByPreset = await Promise.all(
      presetNames.map(async (name) => {
        const preset: { default: OxlintConfig } = await import(
          path.join(oxlintConfigDirectory, name, "index.mjs")
        );

        return [name, droppedRules(preset.default)] as const;
      })
    );

    const dropped = Object.fromEntries(
      droppedByPreset.filter(([, rules]) => rules.length > 0)
    );

    expect(dropped).toEqual({
      core: ["jsdoc/*", "typescript/no-unsafe-class-instance-assignment"],
      jest: [
        "jest/padding-around-after-each-blocks",
        "jest/padding-around-all",
        "jest/padding-around-before-all-blocks",
        "jest/padding-around-before-each-blocks",
        "jest/padding-around-describe-blocks",
        "jest/padding-around-expect-groups",
      ],
      vitest: [
        "vitest/padding-around-after-each-blocks",
        "vitest/padding-around-all",
        "vitest/padding-around-before-all-blocks",
        "vitest/padding-around-before-each-blocks",
        "vitest/padding-around-describe-blocks",
        "vitest/padding-around-expect-groups",
      ],
      vue: ["vue/*"],
    });
  });
});

// The fixture's config extends the four presets ultracite/bun drops rules
// from. Given those presets as they are, `bun lint` lints the files, then
// exits 2 and names each rule it doesn't implement, and it warns about an
// unknown rule a preset turns off.
describe("bun lint, on the Bun running the tests", () => {
  test(
    "runs the config init writes without a complaint about it",
    async () => {
      const { exitCode, stderr } = await lintBunFixture();

      expect(stderr).toBe("");
      // 1 is lint problems. 2 is a config Bun can't run in full.
      expect(exitCode).toBe(1);
    },
    TEST_TIMEOUT_MS
  );

  test(
    "reports the core, Jest and Vitest rules the fixture breaks",
    async () => {
      const { rules } = await lintBunFixture();

      expect(rules).toEqual([
        "eslint(eqeqeq)",
        "eslint(no-var)",
        "jest(no-focused-tests)",
        "vitest(no-focused-tests)",
      ]);
    },
    TEST_TIMEOUT_MS
  );
});
