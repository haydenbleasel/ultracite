// What the framework presets do in each linter, written by
// scripts/framework-data.ts from the presets, from running the linters and
// from running `ultracite init`. The JSON files beside this one are its
// output: re-run it, don't edit them.

export type EngineId = "biome" | "eslint" | "oxlint";

export interface RuleGroup {
  /** The plugin (`react`, `@next/next`), or Biome's group (`style`). */
  name: string;
  /** Rule ids as the linter's config takes them, sorted. */
  rules: string[];
}

/** One report on a page's example file. */
export interface Finding {
  column: number;
  /** One-based, in the example's code. */
  line: number;
  /** The first line of what the linter says about it. */
  message: string;
  rule: string;
}

/** A preset `init` doesn't add by itself, such as `next/js-plugins`. */
export interface OptInPreset {
  name: string;
  /** Rules it turns on beyond core and the framework preset. */
  rules: string[];
}

export interface EngineData {
  /** Rules the preset turns on that core leaves off. */
  added: RuleGroup[];
  /** The linter config `init` writes for the example's frameworks. */
  config: { code: string; path: string };
  /** What the linter reports on the example, with core and the presets. */
  findings: Finding[];
  /** Core rules the preset turns off, everywhere or in some files. */
  off: string[];
  optIn: OptInPreset[];
  /** The linter version all of this was read from. */
  version: string;
}

export interface FrameworkData extends Record<EngineId, EngineData> {
  /** How many of the preset's Oxlint rules `bun lint` has too. */
  bunRules: number;
  /** Hash of the content this was generated from (see lib/frameworks.ts). */
  source: string;
}
