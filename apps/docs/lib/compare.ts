import data from "./compare-data.json";
import { mistakes } from "./compare-mistakes";

export type EngineId = "biome" | "eslint" | "oxlint";

/**
 * How a linter was set up when it read the mistakes. `nursery` is Biome
 * alone: the preset with `--type-aware`, plus the rules for these mistakes
 * that Biome keeps in its nursery until they're ready.
 */
export type Setup = "default" | "nursery" | "preset" | "typeAware";

/** The rule that reported a mistake under each setup, if one did. */
export type CompareFinding = Partial<Record<Setup, string>>;

/** Written by scripts/compare-data.ts to compare-data.json. */
export interface CompareData {
  /** By the mistake's id. */
  findings: Record<string, Record<EngineId, CompareFinding>>;
  versions: Record<EngineId, string>;
}

export const compareData: CompareData = data;

/** The columns of every table and chart on /compare. */
export const compareEngines = ["oxlint", "biome", "eslint"] as const;

export const engineNames: Record<EngineId, string> = {
  biome: "Biome",
  eslint: "ESLint",
  oxlint: "Oxlint",
};

/** The setups in the order a project gets to them. */
export const setups: { id: Setup; label: string }[] = [
  { id: "default", label: "With its own setup" },
  { id: "preset", label: "With Ultracite’s preset" },
  { id: "typeAware", label: "With type-aware rules on" },
  { id: "nursery", label: "In Biome’s nursery, off until it’s ready" },
];

/** What a linter said about a mistake, with the least setup that said it. */
export interface Verdict {
  rule: string;
  setup: Setup;
}

const findingOf = (engine: EngineId, id: string): CompareFinding => {
  const finding = compareData.findings[id]?.[engine];

  if (!finding) {
    throw new Error(
      `No ${engine} result for "${id}": run scripts/compare-data.ts`
    );
  }

  return finding;
};

export const verdictOf = (engine: EngineId, id: string): Verdict | null => {
  const finding = findingOf(engine, id);

  for (const { id: setup } of setups) {
    const rule = finding[setup];

    if (rule) {
      return { rule, setup };
    }
  }

  return null;
};

/** Whether Ultracite's setup, type-aware rules included, reports it too. */
export const ultraciteCatches = (engine: EngineId, id: string): boolean =>
  Boolean(findingOf(engine, id).typeAware);

/** How many of the mistakes a linter reports under a setup. */
export const caught = (engine: EngineId, setup: Setup): number =>
  mistakes.filter(({ id }) => findingOf(engine, id)[setup]).length;

// Each tool on its own over the 420 files of the benchmark fixture
// (BENCH_FIXTURE_COPIES=60), in projects set up by benchmark/setup.ts with
// Ultracite 8.4.2's core preset, on 2026-12-26 on an Apple M1 Pro with the
// 1-minute load average under 3. Medians in ms, all from one session, with
// node_modules/.bin on PATH and no Ultracite around the tools:
// - lint: `oxlint src`, `biome lint src`, `eslint src`. Ten runs after two
//   warmups (ESLint five after one). Ranges: 77.4 to 88.3, 112.6 to 116.1 and
//   5,296.6 to 5,482.2.
// - eslintThreads: `eslint --concurrency=auto src`, five runs, 4,024.5 to
//   4,114.9. ESLint warned that fewer threads might be faster.
// - typeAware: the same commands with the config `init --type-aware` writes.
//   Seven runs (ESLint four): 214.0 to 220.8, 112.9 to 116.4 and 7,904.3 to
//   8,003.3.
// - all: `oxlint src` then `oxfmt --check src`, `biome check src`, and
//   `eslint src`, `prettier --check src` then `stylelint "src/**/*.css"`. Ten
//   runs (ESLint five): 150.0 to 154.8, 120.3 to 123.1 and 7,009.1 to 7,116.3.
// They're lower than lib/benchmarks's, which time `ultracite check` with
// Node and the CLI around the tools, and ESLint's there still had SonarJS in
// the preset.
export const compareTimings = {
  all: { biome: 121.8, eslint: 7045.2, oxlint: 151.9 },
  eslintThreads: 4068.3,
  lint: { biome: 115.1, eslint: 5382.5, oxlint: 80.8 },
  typeAware: { biome: 114.2, eslint: 7923.9, oxlint: 215.6 },
  versions:
    "Oxlint 1.99.0, Oxfmt 0.84.0 and oxlint-tsgolint 7.1.2000; Biome 2.6.12; and ESLint 10.17.0, Prettier 3.10.3 and Stylelint 18.3.0",
};
