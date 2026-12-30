// What each linter has for each framework, and where to read about it. A
// linter gets a section on a framework's page when its preset has rules for
// it, on by default or opt-in, going by the generated lib/framework-data.
import type { Framework } from "../../../packages/cli/src/data/options";
import type { EngineId, FrameworkData } from "./framework-data/types";
import { frameworkDirectory, frameworkIds } from "./framework-directory";
import { ruleCounts } from "./rule-counts";

export interface Engine {
  core: number;
  id: EngineId;
  name: string;
}

/** Oxlint first: it's the default. */
export const engines: Engine[] = [
  { core: ruleCounts.oxlint.core, id: "oxlint", name: "Oxlint" },
  { core: ruleCounts.biome.core, id: "biome", name: "Biome" },
  { core: ruleCounts.eslint.core, id: "eslint", name: "ESLint" },
];

const dataFiles = import.meta.glob<FrameworkData>("./framework-data/*.json", {
  eager: true,
  import: "default",
});

export const dataFor = (id: Framework): FrameworkData => {
  const data = dataFiles[`./framework-data/${id}.json`];

  if (!data) {
    throw new Error(`No lib/framework-data/${id}.json`);
  }

  return data;
};

export interface Coverage {
  engine: Engine;
  /** The linter's section on the framework's page. */
  href: string;
  id: Framework;
  name: string;
  /** The rules only run once you add an opt-in preset. */
  optIn: boolean;
  /** Rules the framework's preset adds to core. */
  rules: number;
}

/** A framework's page, on every linter. */
export const frameworkHref = (id: Framework): string => `/presets/${id}`;

/** What one linter has for a framework, or undefined when that's nothing. */
export const coverageOf = (
  engine: Engine,
  id: Framework
): Coverage | undefined => {
  const { added, optIn } = dataFor(id)[engine.id];
  const on = added.reduce((sum, group) => sum + group.rules.length, 0);
  const extra = optIn.reduce((sum, preset) => sum + preset.rules.length, 0);

  if (on + extra === 0) {
    return undefined;
  }

  return {
    engine,
    href: `${frameworkHref(id)}#${engine.id}`,
    id,
    name: frameworkDirectory[id].name,
    optIn: on === 0,
    rules: on === 0 ? extra : on,
  };
};

/** What one linter has for every framework, by framework name. */
export const frameworksOf = (engineId: EngineId): Coverage[] =>
  engines
    .filter((engine) => engine.id === engineId)
    .flatMap((engine) => frameworkIds.map((id) => coverageOf(engine, id)))
    .filter((coverage) => coverage !== undefined)
    .toSorted((a, b) => a.name.localeCompare(b.name, "en"));

/**
 * Every linter with rules for a framework, in the order the site lists them.
 * A preset that only turns core rules off has none to compare, so its page
 * covers all of them.
 */
export const lintersOf = (id: Framework): Coverage[] => {
  const linters = engines.flatMap((engine) => coverageOf(engine, id) ?? []);

  return linters.length > 0
    ? linters
    : engines.map((engine) => ({
        engine,
        href: `${frameworkHref(id)}#${engine.id}`,
        id,
        name: frameworkDirectory[id].name,
        optIn: false,
        rules: 0,
      }));
};

// Each page is its own file, because Blume leaves dynamic routes out of the
// sitemap, so the build checks that none is missing.
const pageFiles = new Set(
  Object.keys(import.meta.glob("../pages/presets/*.astro"))
);

const missing = frameworkIds.filter(
  (id) => !pageFiles.has(`../pages/presets/${id}.astro`)
);

if (missing.length > 0) {
  throw new Error(`pages/presets has no page for: ${missing.join(", ")}`);
}

/** "1 rule", "21 rules". */
export const plural = (count: number, noun: string): string =>
  `${count.toLocaleString("en-US")} ${noun}${count === 1 ? "" : "s"}`;
