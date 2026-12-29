/**
 * Writes the data behind the framework pages (pages/presets/<id>.astro):
 * which rules each framework preset turns on and off in Oxlint, Biome and
 * ESLint, what the three report on the page's example file, and the config
 * `ultracite init` writes. Everything comes from the presets in
 * packages/cli/config, the linters and the CLI, so nothing here is counted or
 * copied by hand.
 *
 *   bun run apps/docs/scripts/framework-data.ts [id…]
 *
 * Re-run it when a preset or a linter version changes, or when an example in
 * lib/framework-pages changes, and read the diff: the copy around the figures
 * may need to follow. It fails when a page names a rule that isn't on.
 */
import {
  mkdir,
  mkdtemp,
  readdir,
  realpath,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

import type { ESLint as ESLintClass, Linter } from "eslint";

import { bunRules } from "../../../packages/cli/config/bun/rules.mjs";
import { frameworks } from "../../../packages/cli/src/data/options";
import type { Framework } from "../../../packages/cli/src/data/options";
import type {
  EngineData,
  EngineId,
  Finding,
  FrameworkData,
  OptInPreset,
  RuleGroup,
} from "../lib/framework-data/types";
import { frameworkDirectory } from "../lib/framework-directory";
import type { FrameworkPageContent } from "../lib/framework-pages/types";
import { contentOf, sourceHash } from "../lib/frameworks";

type PresetData = Pick<EngineData, "added" | "off" | "optIn" | "version">;

type Example = FrameworkPageContent["example"];

const docsDir = path.join(import.meta.dirname, "..");
const cliDir = path.join(docsDir, "../../packages/cli");
const configDir = path.join(cliDir, "config");
const dataDir = path.join(docsDir, "lib/framework-data");
const cliRequire = createRequire(path.join(cliDir, "package.json"));

const packageVersion = (name: string): string =>
  // SAFETY: every package.json has a version string.
  (cliRequire(`${name}/package.json`) as { version: string }).version;

/** A rule's setting: a severity, or one with options after it. */
type RuleEntry = Linter.RuleEntry | undefined;

const isOn = (entry: RuleEntry): boolean => {
  const severity = Array.isArray(entry) ? entry[0] : entry;

  return severity === "error" || severity === 2;
};

const isOff = (entry: RuleEntry): boolean => {
  const severity = Array.isArray(entry) ? entry[0] : entry;

  return severity === "off" || severity === 0;
};

// `react/jsx-key` → `react`, `@next/next/no-img-element` → `@next/next`,
// `astro/jsx-a11y/alt-text` → `astro/jsx-a11y`, `no-var` → `eslint`.
const pluginOf = (rule: string): string =>
  rule.includes("/") ? rule.slice(0, rule.lastIndexOf("/")) : "eslint";

const groupRules = (
  rules: Iterable<string>,
  groupOf: (rule: string) => string
): RuleGroup[] => {
  const groups = new Map<string, string[]>();

  for (const rule of [...new Set(rules)].toSorted()) {
    const name = groupOf(rule);
    groups.set(name, [...(groups.get(name) ?? []), rule]);
  }

  return [...groups]
    .map(([name, names]) => ({ name, rules: names }))
    .toSorted((a, b) => b.rules.length - a.rules.length);
};

// --- Oxlint ---------------------------------------------------------------

interface OxlintConfig {
  overrides?: { rules?: Record<string, Linter.RuleEntry> }[];
  rules?: Record<string, Linter.RuleEntry>;
}

const loadOxlint = async (preset: string): Promise<OxlintConfig> => {
  // SAFETY: every preset's default export is the config it hands to Oxlint.
  const module = (await import(
    path.join(configDir, "oxlint", preset, "index.mjs")
  )) as { default: OxlintConfig };

  return module.default;
};

const oxlintEntries = (config: OxlintConfig): [string, Linter.RuleEntry][] => [
  ...Object.entries(config.rules ?? {}),
  ...(config.overrides ?? []).flatMap((override) =>
    Object.entries(override.rules ?? {})
  ),
];

const oxlintOn = async (presets: string[]): Promise<Set<string>> => {
  const configs = await Promise.all(presets.map(loadOxlint));

  return new Set(
    configs
      .flatMap(oxlintEntries)
      .filter(([, entry]) => isOn(entry))
      .map(([rule]) => rule)
  );
};

const hasOxlintPreset = (name: string): Promise<boolean> =>
  Bun.file(path.join(configDir, "oxlint", name, "index.mjs")).exists();

const oxlintOptIn = async (id: Framework): Promise<OptInPreset[]> => {
  const name = `${id}/js-plugins`;

  if (!(await hasOxlintPreset(name))) {
    return [];
  }

  const before = await oxlintOn(["core", id]);

  const rules = [...(await oxlintOn([name]))].filter(
    (rule) => !before.has(rule)
  );

  return [{ name, rules: rules.toSorted() }];
};

/** The presets a page's Oxlint config extends, its JS plugins' included. */
const oxlintPresets = async ({
  example,
  jsPlugins,
}: FrameworkPageContent): Promise<string[]> => {
  if (!jsPlugins) {
    return ["core", ...example.presets];
  }

  const optIn = await Promise.all(
    ["js-plugins", ...example.presets.map((id) => `${id}/js-plugins`)].map(
      async (name) => ((await hasOxlintPreset(name)) ? [name] : [])
    )
  );

  return ["core", ...example.presets, ...optIn.flat()];
};

const oxlintData = async (id: Framework): Promise<PresetData> => {
  const core = await loadOxlint("core");

  const coreOn = new Set(
    Object.entries(core.rules ?? {})
      .filter(([, entry]) => isOn(entry))
      .map(([rule]) => rule)
  );

  const entries = oxlintEntries(await loadOxlint(id));

  return {
    added: groupRules(
      entries
        .filter(([rule, entry]) => isOn(entry) && !coreOn.has(rule))
        .map(([rule]) => rule),
      pluginOf
    ),
    off: [
      ...new Set(
        entries
          .filter(([rule, entry]) => isOff(entry) && coreOn.has(rule))
          .map(([rule]) => rule)
      ),
    ].toSorted(),
    optIn: await oxlintOptIn(id),
    version: packageVersion("oxlint"),
  };
};

// --- Biome ----------------------------------------------------------------

// The severities the presets write. Biome also takes "on", "warn" and "info",
// which none of them use.
const biomeSeverities = ["error", "off"] as const;

type BiomeSeverity = (typeof biomeSeverities)[number];

type BiomeEntry = BiomeSeverity | { level: BiomeSeverity };

interface BiomeRules {
  linter?: { rules?: Record<string, Record<string, BiomeEntry>> };
}

type BiomeConfig = BiomeRules & { overrides?: BiomeRules[] };

const loadBiome = async (preset: string): Promise<BiomeConfig> => {
  const file = path.join(configDir, "biome", preset, "biome.jsonc");

  // SAFETY: the presets are Biome configs, checked against its schema by
  // validate:configs.
  return Bun.JSONC.parse(await Bun.file(file).text()) as BiomeConfig;
};

const isBiomeSeverity = (entry: BiomeEntry): entry is BiomeSeverity =>
  biomeSeverities.some((severity) => severity === entry);

const biomeEntries = (config: BiomeRules): [string, BiomeSeverity][] =>
  Object.entries(config.linter?.rules ?? {}).flatMap(([group, rules]) =>
    Object.entries(rules).map(([rule, entry]): [string, BiomeSeverity] => [
      `${group}/${rule}`,
      isBiomeSeverity(entry) ? entry : entry.level,
    ])
  );

const biomeAllEntries = async (
  preset: string
): Promise<[string, BiomeSeverity][]> => {
  const config = await loadBiome(preset);

  return [
    ...biomeEntries(config),
    ...(config.overrides ?? []).flatMap(biomeEntries),
  ];
};

const biomeOn = async (presets: string[]): Promise<Set<string>> => {
  const entries = await Promise.all(presets.map(biomeAllEntries));

  return new Set(
    entries
      .flat()
      .filter(([, severity]) => severity === "error")
      .map(([rule]) => rule)
  );
};

const biomeData = async (id: Framework): Promise<PresetData> => {
  const coreOn = new Set(
    biomeEntries(await loadBiome("core"))
      .filter(([, severity]) => severity === "error")
      .map(([rule]) => rule)
  );

  const entries = await biomeAllEntries(id);

  return {
    added: groupRules(
      entries
        .filter(([rule, severity]) => severity === "error" && !coreOn.has(rule))
        .map(([rule]) => rule),
      pluginOf
    ),
    off: [
      ...new Set(
        entries
          .filter(([rule, severity]) => severity === "off" && coreOn.has(rule))
          .map(([rule]) => rule)
      ),
    ].toSorted(),
    optIn: [],
    version: packageVersion("@biomejs/biome"),
  };
};

// --- ESLint ---------------------------------------------------------------

// SAFETY: this is the eslint package itself, resolved from the CLI, whose
// presets load their plugins from there.
const { ESLint } = cliRequire("eslint") as { ESLint: typeof ESLintClass };

const loadEslint = async (preset: string): Promise<Linter.Config[]> => {
  // SAFETY: every preset's default export is a flat config array.
  const module = (await import(
    path.join(configDir, "eslint", preset, "eslint.config.mjs")
  )) as { default: Linter.Config[] };

  return module.default;
};

const eslintFor = (cwd: string, configs: Linter.Config[]): ESLintClass =>
  new ESLint({ cwd, overrideConfig: configs, overrideConfigFile: true });

const eslintRules = async (
  cwd: string,
  configs: Linter.Config[],
  file: string
): Promise<Map<string, RuleEntry>> => {
  // SAFETY: calculateConfigForFile returns the merged config, or undefined
  // for a file no block matches.
  const config = (await eslintFor(cwd, configs).calculateConfigForFile(
    file
  )) as Linter.Config | undefined;

  return new Map(Object.entries(config?.rules ?? {}));
};

// The files each preset applies to, one per kind, where a plain component
// isn't enough.
const eslintProbes: Partial<Record<Framework, string[]>> = {
  angular: ["src/user-card.component.ts", "src/user-card.component.html"],
  astro: ["src/pages/index.astro"],
  cypress: ["cypress/e2e/checkout.cy.ts"],
  jest: ["src/cart.test.ts"],
  nestjs: ["src/users.controller.ts"],
  playwright: ["e2e/checkout.spec.ts"],
  remix: ["app/routes/posts.tsx"],
  storybook: ["src/button.stories.tsx"],
  svelte: ["src/counter.svelte"],
  tanstack: ["src/routes/posts.tsx"],
  vessel: ["app/page.tsx"],
  vitest: ["src/cart.test.ts"],
  vue: ["src/user-card.vue"],
};

const probesFor = (id: Framework): string[] =>
  eslintProbes[id] ?? ["src/user-card.tsx"];

// Core has no block for a component file such as .vue, so compare those
// against what it runs on TypeScript.
const coreProbe = (probe: string): string =>
  /\.tsx?$/u.test(probe) ? probe : "src/user-card.ts";

const eslintConfigs = async (presets: string[]): Promise<Linter.Config[]> => {
  const configs = await Promise.all(presets.map(loadEslint));

  return configs.flat();
};

const eslintOn = async (
  cwd: string,
  presets: string[],
  probes: string[]
): Promise<Set<string>> => {
  const configs = await eslintConfigs(presets);

  const rules = await Promise.all(
    probes.map((probe) => eslintRules(cwd, configs, probe))
  );

  return new Set(
    rules.flatMap((entries) =>
      [...entries].flatMap(([rule, entry]) => (isOn(entry) ? [rule] : []))
    )
  );
};

const eslintOptIn = async (
  cwd: string,
  id: Framework
): Promise<OptInPreset[]> => {
  const name = `${id}/type-aware`;

  if (
    !(await Bun.file(
      path.join(configDir, "eslint", name, "eslint.config.mjs")
    ).exists())
  ) {
    return [];
  }

  const before = await eslintOn(cwd, ["core", id], probesFor(id));
  const after = await eslintOn(cwd, ["core", id, name], probesFor(id));

  return [
    { name, rules: [...after].filter((rule) => !before.has(rule)).toSorted() },
  ];
};

const eslintData = async (cwd: string, id: Framework): Promise<PresetData> => {
  const core = await loadEslint("core");
  const preset = await loadEslint(id);
  const added = new Set<string>();
  const off = new Set<string>();

  await Promise.all(
    probesFor(id).map(async (probe) => {
      const before = await eslintRules(cwd, core, coreProbe(probe));
      const after = await eslintRules(cwd, [...core, ...preset], probe);

      for (const [rule, entry] of after) {
        if (isOn(entry) && !isOn(before.get(rule))) {
          added.add(rule);
        }

        // An HTML template turns off every JavaScript rule, which says
        // nothing about the preset.
        if (
          !probe.endsWith(".html") &&
          isOff(entry) &&
          isOn(before.get(rule))
        ) {
          off.add(rule);
        }
      }
    })
  );

  return {
    added: groupRules(added, pluginOf),
    off: [...off].toSorted(),
    optIn: await eslintOptIn(cwd, id),
    version: packageVersion("eslint"),
  };
};

// --- The example project --------------------------------------------------

const writeFiles = async (
  dir: string,
  files: Record<string, string>
): Promise<void> => {
  await Promise.all(
    Object.entries(files).map(async ([name, contents]) => {
      const file = path.join(dir, name);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, contents);
    })
  );
};

const exampleFiles = (example: Example) => ({
  ".gitignore": "node_modules\n",
  "package.json": `${JSON.stringify(
    {
      dependencies: Object.fromEntries(
        example.dependencies.map((name) => [name, "*"])
      ),
      name: "example",
      private: true,
      type: "module",
      version: "0.0.0",
    },
    null,
    2
  )}\n`,
  "tsconfig.json": `${JSON.stringify({
    compilerOptions: {
      experimentalDecorators: true,
      jsx: "preserve",
      module: "esnext",
      moduleResolution: "bundler",
      paths: { "@/*": ["./*"] },
      strict: true,
      target: "es2022",
    },
    include: ["**/*"],
  })}\n`,
  ...example.support,
  [example.path]: example.code,
});

const run = async (
  command: string[],
  cwd: string
): Promise<{ stderr: string; stdout: string }> => {
  const child = Bun.spawn(command, { cwd, stderr: "pipe", stdout: "pipe" });

  const [stdout, stderr] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);

  await child.exited;

  return { stderr, stdout };
};

const configPaths = {
  biome: "biome.jsonc",
  eslint: "eslint.config.mjs",
  oxlint: "oxlint.config.ts",
} satisfies Record<EngineId, string>;

/** The config `init` writes in a project of its own, so no run sees another's. */
const initConfig = async (
  engine: EngineId,
  { example, jsPlugins }: FrameworkPageContent
): Promise<EngineData["config"]> => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "framework-init-"));

  try {
    await writeFiles(dir, exampleFiles(example));

    const { stderr, stdout } = await run(
      [
        "bun",
        path.join(cliDir, "src/index.ts"),
        "init",
        "--yes",
        "--skip-install",
        "--pm",
        "npm",
        "--linter",
        engine,
        "--frameworks",
        ...example.presets,
        ...(engine === "oxlint" && jsPlugins
          ? ["--js-plugins", jsPlugins]
          : []),
      ],
      dir
    );

    const file = Bun.file(path.join(dir, configPaths[engine]));

    if (!(await file.exists())) {
      throw new Error(
        `init wrote no ${configPaths[engine]}: ${stdout}${stderr}`
      );
    }

    const code = await file.text();

    return { code: code.trimEnd(), path: configPaths[engine] };
  } finally {
    await rm(dir, { force: true, recursive: true });
  }
};

// Linters word a report over several lines: what's wrong first, then why.
const firstLine = (message: string): string =>
  message.trim().split("\n")[0]?.trim() ?? "";

const byPosition = (a: Finding, b: Finding): number =>
  a.line - b.line || a.column - b.column || a.rule.localeCompare(b.rule);

// Oxlint names a rule by plugin and rule, `eslint-plugin-react(jsx-key)`. The
// page shows the key its config takes, `react/jsx-key`.
const OXLINT_CODE = /^(?<plugin>.+)\((?<name>.+)\)$/u;

const oxlintRule = (code: string, on: Set<string>): string => {
  const { name, plugin } = OXLINT_CODE.exec(code)?.groups ?? {};
  const matches = [...on].filter((rule) => rule.split("/").at(-1) === name);
  const scope = plugin?.replaceAll(/^eslint-plugin-|-eslint$/gu, "");

  const [match] =
    matches.length > 1
      ? matches.filter((rule) =>
          scope === "eslint"
            ? !rule.includes("/")
            : rule.replaceAll("_", "-").startsWith(`${scope}/`)
        )
      : matches;

  if (!match) {
    throw new Error(`No rule in the presets for Oxlint's ${code}`);
  }

  return match;
};

const lintOxlint = async (
  cwd: string,
  content: FrameworkPageContent
): Promise<Finding[]> => {
  const { example } = content;

  const { stderr, stdout } = await run(
    [
      path.join(cliDir, "node_modules/.bin/oxlint"),
      "--format=json",
      example.path,
    ],
    cwd
  );

  if (!stdout.startsWith("{")) {
    throw new Error(`Oxlint: ${stdout}${stderr}`);
  }

  // SAFETY: Oxlint's documented JSON format.
  const { diagnostics } = JSON.parse(stdout) as {
    diagnostics: {
      code: string;
      labels: { span: { column: number; line: number } }[];
      message: string;
    }[];
  };

  const on = await oxlintOn(await oxlintPresets(content));

  return diagnostics
    .map(({ code, labels: [label], message }) => {
      if (!label) {
        throw new Error(`Oxlint: ${message}`);
      }

      return {
        column: label.span.column,
        line: label.span.line,
        message: firstLine(message),
        rule: oxlintRule(code, on),
      };
    })
    .toSorted(byPosition);
};

const lintBiome = async (cwd: string, example: Example): Promise<Finding[]> => {
  const { stderr, stdout } = await run(
    [
      path.join(cliDir, "node_modules/.bin/biome"),
      "lint",
      "--reporter=json",
      "--max-diagnostics=500",
      example.path,
    ],
    cwd
  );

  if (!stdout.startsWith("{")) {
    throw new Error(`Biome: ${stdout}${stderr}`);
  }

  // SAFETY: Biome's JSON reporter.
  const { diagnostics } = JSON.parse(stdout) as {
    diagnostics: {
      category: string;
      location: { start: { column: number; line: number } };
      message: string;
    }[];
  };

  return diagnostics
    .map(({ category, location, message }) => {
      if (!category.startsWith("lint/")) {
        throw new Error(`Biome reported ${category} in ${example.path}`);
      }

      return {
        column: location.start.column,
        line: location.start.line,
        message: firstLine(message),
        rule: category.slice("lint/".length),
      };
    })
    .toSorted(byPosition);
};

const lintEslint = async (
  cwd: string,
  example: Example
): Promise<Finding[]> => {
  const configs = await eslintConfigs(["core", ...example.presets]);
  const [result] = await eslintFor(cwd, configs).lintFiles([example.path]);

  return (result?.messages ?? [])
    .map(({ column, line, message, ruleId }) => {
      if (!ruleId) {
        throw new Error(`ESLint: ${message}`);
      }

      return { column, line, message: firstLine(message), rule: ruleId };
    })
    .toSorted(byPosition);
};

// --- One page -------------------------------------------------------------

const assertCatches = async (
  cwd: string,
  content: FrameworkPageContent
): Promise<void> => {
  const { catches, example } = content;
  const presets = ["core", ...example.presets];

  const on = {
    biome: await biomeOn(presets),
    eslint: await eslintOn(cwd, presets, [
      example.path,
      ...example.presets.flatMap(probesFor),
    ]),
    oxlint: await oxlintOn(await oxlintPresets(content)),
  } satisfies Record<EngineId, Set<string>>;

  const unknown = catches.flatMap(({ rules }) =>
    // SAFETY: `rules` is keyed by engine.
    (Object.entries(rules) as [EngineId, string][])
      .filter(([engine, rule]) => !on[engine].has(rule))
      .map(([engine, rule]) => `${engine} ${rule}`)
  );

  if (unknown.length > 0) {
    throw new Error(`Rules that aren't on: ${unknown.join(", ")}`);
  }
};

// The linters' packages, where the example's configs and plugins look for
// them, with the presets from this checkout.
const linkModules = async (dir: string): Promise<void> => {
  const source = path.join(cliDir, "node_modules");
  await mkdir(path.join(dir, "node_modules"));
  const names = await readdir(source);
  await Promise.all(
    names
      .filter((name) => name !== "ultracite")
      .map((name) =>
        symlink(path.join(source, name), path.join(dir, "node_modules", name))
      )
  );
  await symlink(cliDir, path.join(dir, "node_modules/ultracite"));
};

const generate = async (cwd: string, id: Framework): Promise<void> => {
  // SAFETY: a content module's one export is its FrameworkPageContent.
  const content = contentOf(
    (await import(
      path.join(docsDir, `lib/framework-pages/${id}.ts`)
    )) as Record<string, FrameworkPageContent>,
    id
  );

  const { example } = content;

  const [biomeConfig, eslintConfig, oxlintConfig] = await Promise.all([
    initConfig("biome", content),
    initConfig("eslint", content),
    initConfig("oxlint", content),
  ]);

  await writeFiles(cwd, {
    ...exampleFiles(example),
    [biomeConfig.path]: biomeConfig.code,
    [oxlintConfig.path]: oxlintConfig.code,
  });
  await Promise.all([assertCatches(cwd, content), assertDetected(id)]);

  const oxlintPreset = await oxlintData(id);
  const bunNames = new Set<string>(bunRules);

  const data: FrameworkData = {
    biome: {
      ...(await biomeData(id)),
      config: biomeConfig,
      findings: await lintBiome(cwd, example),
    },
    bunRules: oxlintPreset.added
      .flatMap((group) => group.rules)
      .filter((rule) => bunNames.has(rule)).length,
    eslint: {
      ...(await eslintData(cwd, id)),
      config: eslintConfig,
      findings: await lintEslint(cwd, example),
    },
    oxlint: {
      ...oxlintPreset,
      config: oxlintConfig,
      findings: await lintOxlint(cwd, content),
    },
    source: sourceHash(content),
  };

  await writeFile(
    path.join(dataDir, `${id}.json`),
    `${JSON.stringify(data, null, 2)}\n`
  );

  const summary = (["oxlint", "biome", "eslint"] as const)
    .map((engine) => {
      const { added, findings } = data[engine];
      const count = added.reduce((sum, group) => sum + group.rules.length, 0);

      return `${engine} +${count} rules, ${findings.length} reports`;
    })
    .join("; ");

  console.log(`${id}: ${summary}`);
};

// The CLI caches what it reads about a project, so each check gets a process.
const DETECT = `
const { detectFrameworks } = await import(process.argv[1]);
console.log(JSON.stringify(await detectFrameworks()));
`;

/** Checks that `init` picks the preset for each package the page names. */
const assertDetected = async (id: Framework): Promise<void> => {
  const { detectedBy } = frameworkDirectory[id];

  await Promise.all(
    detectedBy.map(async (dependency) => {
      const dir = await mkdtemp(path.join(os.tmpdir(), "framework-detect-"));

      try {
        await writeFiles(dir, {
          "package.json": JSON.stringify({
            dependencies: { [dependency]: "^2.9.0" },
            name: "example",
          }),
          "turbo.json": "{}",
        });

        const { stderr, stdout } = await run(
          ["bun", "-e", DETECT, path.join(cliDir, "src/utils.ts")],
          dir
        );

        if (!stdout.includes(`"${id}"`)) {
          throw new Error(
            `init doesn't pick ${id} for ${dependency}: ${stdout}${stderr}`
          );
        }
      } finally {
        await rm(dir, { force: true, recursive: true });
      }
    })
  );
};

const isFramework = (value: string): value is Framework =>
  frameworks.some((framework) => framework === value);

/** Writes a framework's data, from its example in a project of its own. */
const generateInProject = async (id: Framework): Promise<void> => {
  const project = await realpath(
    await mkdtemp(path.join(os.tmpdir(), "framework-data-"))
  );

  try {
    await linkModules(project);
    await run(["git", "init", "--quiet"], project);
    process.chdir(project);
    await generate(project, id);
  } finally {
    process.chdir(docsDir);
    await rm(project, { force: true, recursive: true });
  }
};

// Each one runs several linters at once.
const PROCESSES = 4;

/**
 * Runs this script once per framework. ESLint's plugins cache the
 * tsconfig.json and package.json they find for the whole process, so an
 * example linted after another would be checked against the wrong one.
 */
const generateEach = async (ids: Framework[]): Promise<void> => {
  const queue = [...ids];
  const failed: Framework[] = [];

  const work = async (): Promise<void> => {
    const id = queue.shift();

    if (!id) {
      return;
    }

    const child = Bun.spawn([process.execPath, import.meta.path, id], {
      stderr: "inherit",
      stdout: "inherit",
    });

    if ((await child.exited) !== 0) {
      failed.push(id);
    }

    await work();
  };

  await Promise.all(Array.from({ length: PROCESSES }, work));

  if (failed.length > 0) {
    throw new Error(`No data written for ${failed.join(", ")}`);
  }
};

const requested = process.argv.slice(2);
const unknownIds = requested.filter((id) => !isFramework(id));

if (unknownIds.length > 0) {
  throw new Error(`No framework preset for ${unknownIds.join(", ")}`);
}

const ids = requested.length > 0 ? requested.filter(isFramework) : frameworks;
const [first, ...others] = ids;

await (first && others.length === 0
  ? generateInProject(first)
  : generateEach([...ids]));
