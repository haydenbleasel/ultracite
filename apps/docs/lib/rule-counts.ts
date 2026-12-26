// How many rules each linter has and each Ultracite preset turns on, for the
// provider pages. Recount them together after a toolchain bump; the comments
// in components/providers say how and when each figure was last counted. The
// few that appear only in one component's table stay there.
export const ruleCounts = {
  biome: { catalog: 903, core: 349, defaults: 218, next: 7, react: 17 },
  // What `bun lint` runs of each Oxlint preset.
  bun: { core: 455, next: 21, react: 106 },
  eslint: { core: 687, next: 47, react: 542, typeAware: 68, vue: 233 },
  oxlint: {
    catalog: 889,
    core: 478,
    defaults: 111,
    jest: 61,
    next: 21,
    react: 106,
    vitest: 67,
    vue: 45,
  },
};

/** The presets the provider pages' example configs extend. */
export const examplePresets = ["core", "react", "next"] as const;

/** The rules an example config turns on. */
export const exampleTotal = (counts: ExampleCounts): number =>
  counts.core + counts.react + counts.next;

type ExampleCounts = Record<(typeof examplePresets)[number], number>;

/**
 * A note for each line of an example config that names a preset, with the
 * rules it turns on, keyed by line index for AnnotatedCode.
 */
export const presetNotes = (
  code: string,
  linter: "biome" | "eslint" | "oxlint",
  counts: ExampleCounts
): Map<number, string> =>
  new Map(
    code.split("\n").flatMap((line, index): [number, string][] => {
      const preset = examplePresets.find((name) =>
        line.includes(`"ultracite/${linter}/${name}"`)
      );

      return preset
        ? [[index, `${counts[preset].toLocaleString("en-US")} rules`]]
        : [];
    })
  );
