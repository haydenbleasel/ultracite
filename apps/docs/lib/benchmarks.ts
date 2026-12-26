// Every time on the homepage, the provider pages and the docs, from one session
// on 2026-12-26 on an Apple M1 Pro, one command at a time, each group started
// with the 1-minute load average at 3 or under. Ultracite 8.4.2 as published,
// with the versions in toolchainVersions, which are the newest Ultracite
// supports. The projects are the ones the repo's benchmark harness builds
// (benchmark/), plus a Vite+ project it has no path for, set up with
// `init --linter vite-plus`. None sat under a directory with
// tens of thousands of entries, which slows `bun lint` down (macOS's own
// TMPDIR often is one).
//
// Re-run them all together when a version below or a core preset moves, so
// the toolchains stay comparable.
import type { ToolchainId } from "./providers";

export interface BenchmarkRun {
  files: number;
  ms: Record<ToolchainId, number>;
}

// Medians of five runs of `node node_modules/ultracite/dist/index.js check
// src` after one warmup, with node_modules/.bin on PATH and the native
// toolchains interleaved. Ranges, 42 files: Oxlint 329.9 to 333.4, Biome 256.0
// to 270.1, Bun 291.6 to 305.7, Vite+ 506.8 to 523.7, ESLint 2,518.2 to
// 2,614.7. 420 files: Oxlint 346.2 to 351.8, Biome 316.7 to 323.2, Bun 307.1
// to 319.2, Vite+ 550.2 to 557.1, ESLint 7,217.0 to 7,446.8. A second pass
// minutes later had every median within 4% of these: 326.8, 253.9, 289.3,
// 501.4 and 2,614.5, then 347.2, 312.4, 302.4, 547.1 and 7,480.3.
export const benchmarkRuns: BenchmarkRun[] = [
  {
    files: 42,
    ms: {
      biome: 261.7,
      bun: 294.1,
      eslint: 2524.8,
      oxlint: 332.7,
      "vite-plus": 510.9,
    },
  },
  {
    files: 420,
    ms: {
      biome: 320.8,
      bun: 310.3,
      eslint: 7295.9,
      oxlint: 346.4,
      "vite-plus": 553.4,
    },
  },
];

// Two more ESLint timings, invoked the same way: the median of ten checks of
// the ESLint page's components/button.tsx on its own, as `fix` leaves it
// (1,500.5 to 1,567.5), and the median of five checks of the 420-file project
// with ultracite/eslint/type-aware added (10,050.3 to 10,180.3).
export const eslintSingleFileMs = 1512.7;
export const eslintTypeAwareMs = 10_081.4;

// The 420-file project with `typeAware` on, as `init --type-aware` writes it:
// Oxlint with oxlint-tsgolint 7.1.2000, Bun with the types from `bun check`,
// and Vite+ on the engine it bundles, interleaved, medians of five. All three
// reported the same problems, rule for rule and line for line. Ranges: Oxlint
// 477.2 to 489.2, Bun 344.0 to 354.4, Vite+ 573.0 to 583.9. The second pass
// read 482.7, 346.1 and 580.6.
export const typeAware = {
  ms: { bun: 348.7, oxlint: 481, "vite-plus": 576.2 },
  problems: 2460,
};

// What Oxlint and Oxfmt, `bun lint` and `bun fmt`, and `vp lint` and `vp fmt`
// each reported on the 420 files through the same presets: the same problems
// at the same places, and the same unformatted files (checked on 2026-12-26).
export const parity = { lintProblems: 480, unformattedFiles: 240 };

// The tools on their own on the 420 files, without Node or the CLI around
// them, and starting Node and the CLI alone (`ultracite --version`): medians
// of ten runs after two warmups, interleaved. `vp check` is `vp check
// --continue-on-error src`, which is what `ultracite check src` runs; without
// the flag it stops once the formatter finds a file to format. Ranges: `bun
// fmt --check` 47.8 to 50.0, `bun lint` 41.8 to 43.6, startup 182.8 to 193.7,
// `oxfmt --check` 70.4 to 74.7, Oxlint 77.2 to 81.2, `vp check` 345.8 to 419.7.
export const toolOnlyMs = {
  bunFmt: 48.8,
  bunLint: 42.6,
  cliStartup: 189.9,
  oxfmt: 72.8,
  oxlint: 79,
  vpCheck: 349,
};

export const vitePlus = {
  /** The first Vite+ whose bundled Oxlint is one Ultracite supports. */
  minVersion: "1.10.0",
};

export const benchmarkMachine = "an Apple M1 Pro";

export const toolchainVersions: Record<ToolchainId, string> = {
  biome: "Biome 2.6.12",
  bun: "Bun 1.5.0",
  eslint: "ESLint 10.17.0, Prettier 3.10.3 and Stylelint 18.3.0",
  oxlint: "Oxlint 1.99.0 and Oxfmt 0.84.0",
  "vite-plus": "Vite+ 1.12.0, which bundles Oxlint 1.99.0 and Oxfmt 0.84.0",
};

export const toolchainNames: Record<ToolchainId, string> = {
  biome: "Biome",
  bun: "Bun",
  eslint: "ESLint + Prettier + Stylelint",
  oxlint: "Oxlint + Oxfmt",
  "vite-plus": "Vite+",
};

export const MS_PER_SECOND = 1000;
const TEN_SECONDS_MS = 10 * MS_PER_SECOND;

/** Seconds as shown: two decimals under ten seconds, one above. */
export const shownSeconds = (ms: number): number =>
  Number((ms / MS_PER_SECOND).toFixed(ms < TEN_SECONDS_MS ? 2 : 1));

/** "352 ms" under a second, "3.32 s" or "11.2 s" above. */
export const formatMs = (ms: number): string =>
  ms < MS_PER_SECOND ? `${Math.round(ms)} ms` : `${shownSeconds(ms)} s`;

/** A run by its file count. */
export const runFor = (files: number): BenchmarkRun => {
  const run = benchmarkRuns.find((candidate) => candidate.files === files);

  if (!run) {
    throw new Error(`No benchmark run for ${files} files`);
  }

  return run;
};
