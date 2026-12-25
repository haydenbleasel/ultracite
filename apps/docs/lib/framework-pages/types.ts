// The researched content behind one framework's page (pages/presets/<id>.astro),
// with a section for each linter that has rules for it, rendered by
// components/frameworks/framework-page.astro. Rule counts, rule names, the
// reports on the example and the config files come from the generated
// lib/framework-data/<id>.json; everything here is about the framework,
// checked against its docs or source on `checked.date`.
//
// Copy strings may hold `backticks` for inline code (lib/inline-code.ts), and
// name a rule count: `{oxlint}`, `{biome}` or `{eslint}` for the page's own
// copy, and `{rules}`, `{optIn}` or `{core}` inside a linter's.
// After changing `example`, `jsPlugins` or a rule in `catches`, re-run
// scripts/framework-data.ts: the build fails until the data matches.

import type { Framework } from "../../../../packages/cli/src/data/options";
import type { EngineId } from "../framework-data/types";

/** A mistake, and the rule that reports it in each linter that has one. */
export interface Catch {
  /** What goes wrong, in a sentence. */
  body: string;
  /** Rule ids as each linter's config takes them. */
  rules: Partial<Record<EngineId, string>>;
  title: string;
}

/** The copy in one linter's section of the page. */
export interface LinterCopy {
  /** The section's heading: this linter and this framework, under 50 characters. */
  headline: string;
  /** Three things worth knowing about this pairing. */
  highlights: { body: string; title: string }[];
  /** Under the heading, two or three sentences. */
  intro: string;
  /** Pages the facts here came from, beyond the framework's `sources`. */
  sources?: Source[];
}

export interface Source {
  title: string;
  url: string;
}

export interface FrameworkPageContent {
  /** Mistakes in this framework, most useful first. */
  catches: Catch[];
  /** What the facts were checked against, shown on the page. */
  checked: {
    /** ISO date. */
    date: string;
    /** The framework and its version, such as "Next.js 16.5". */
    version: string;
  };
  /** A realistic file with real mistakes, linted for real. */
  example: {
    code: string;
    /** Packages in the example project's package.json. */
    dependencies: string[];
    lang: string;
    path: string;
    /** The presets it's linted with, in the order `init` lists them. */
    presets: [Framework, ...Framework[]];
    /** Other files the linters need to resolve the example, by path. */
    support?: Record<string, string>;
  };
  /** Four to six, about the framework, naming the linter an answer is for. */
  faqs: { answer: string; question: string }[];
  /** The H1, under 50 characters. */
  headline: string;
  /** The hero paragraph, two or three sentences. */
  intro: string;
  /**
   * The Oxlint JS plugin that holds this framework's rules, when Oxlint has
   * none built in. Its section is about the opt-in preset, set up with
   * `init --js-plugins`.
   */
  jsPlugins?: string;
  /** One section per linter whose preset has rules for this framework. */
  linters: Partial<Record<EngineId, LinterCopy>>;
  /** Under 160 characters. */
  metaDescription: string;
  /** The <title>, search term first, 60 characters or fewer. */
  metaTitle: string;
  /** A research post or docs page about this framework's rules. */
  reading: { description: string; href: string; title: string }[];
  /** Other frameworks to link at the bottom. */
  related: Framework[];
  /** Every page the framework's facts came from. */
  sources: Source[];
}
