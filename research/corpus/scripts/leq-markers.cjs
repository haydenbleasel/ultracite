// Item 7: what each repo says about loose equality.
//   - its own lint config (POLICY, read by hand from the files at the pinned commits; each entry's
//     file and text are checked against the clone when this runs)
//   - when each history clone turned an equality rule on (SINCE), with the number of commits in the
//     history search that came before it
//   - every disable comment in the measured files that names one of the rules
//   - whether a contributor guide or an agent file names the operators or the rules
//
// Usage: node research/corpus/scripts/leq-markers.cjs
// Writes results/loose-equality/markers.json
"use strict";

const { existsSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./leq-lib.cjs");
const { SCOPES } = require("./swe-history.cjs");

const RULES = [
  "eqeqeq",
  "no-eq-null",
  "noDoubleEquals",
  "noEqualsToNull",
  "noUnnecessaryConditions",
  "@typescript-eslint/no-unnecessary-condition",
  "triple-equals",
];
const DIRECTIVE =
  /((?:eslint|oxlint|tslint)[:-]disable(?:-next-line|-line)?|biome-ignore(?:-all|-start)?)\s*:?\s+([^\n]*)/gu;

// `null`: what the config says about `== null`
const POLICY = {
  zod: {
    file: "biome.jsonc",
    text: '"recommended": true',
    rule: "Biome recommended",
    null: "allowed",
    note: "noDoubleEquals comes with Biome's recommended set, which skips null",
  },
  hono: {
    file: null,
    rule: "none",
    null: "allowed",
    note: "Oxlint through Vite+ (vite.config.ts), without eqeqeq",
  },
  trpc: {
    file: null,
    rule: "none",
    null: "allowed",
    note: "typescript-eslint's presets, which leave eqeqeq out",
  },
  vite: {
    file: "eslint.config.js",
    text: "eqeqeq: ['warn', 'always', { null: 'never' }]",
    rule: "eqeqeq",
    null: "required",
    note: "`null: 'never'` asks for `== null` and reports `=== null`",
  },
  astro: {
    file: "biome.jsonc",
    text: '"noDoubleEquals": "error"',
    rule: "noDoubleEquals",
    null: "allowed",
    note: "default options, which skip null",
  },
  excalidraw: {
    file: ".eslintrc.json",
    text: '"react-app"',
    rule: "eqeqeq",
    null: "allowed",
    note: "through eslint-config-react-app, whose source has `eqeqeq: ['warn', 'smart']`; the package isn't in the clone",
  },
  "next.js": {
    file: "eslint.config.mjs",
    text: "eqeqeq: ['error', 'smart']",
    rule: "eqeqeq",
    null: "allowed",
    note: "smart leaves null, typeof and two literals alone",
  },
  vscode: {
    file: "eslint.config.js",
    text: "'eqeqeq': 'warn'",
    rule: "eqeqeq",
    null: "reported",
    note: "always, with no exception",
  },
  shadcn: {
    file: null,
    rule: "none",
    null: "allowed",
    note: "Next.js's config, which leaves eqeqeq out",
  },
  radix: {
    file: null,
    rule: "none",
    null: "allowed",
    note: "nothing in its config names it",
  },
  "react-aria": {
    file: ".oxlintrc.json",
    text: '"eqeqeq": ["error", "smart"]',
    rule: "eqeqeq",
    null: "allowed",
    note: "smart",
  },
  supabase: {
    file: null,
    rule: "none",
    null: "allowed",
    note: "nothing in its config names it",
  },
};
// The first commit with the rule on. Next.js's and VS Code's were read through GitHub's API, since
// their history clones hold no blobs.
const SINCE = {
  zod: {
    date: "2025-05-19",
    sha: "85928549",
    what: "Biome's recommended set, with Zod 4",
  },
  hono: { date: null, sha: null, what: "never" },
  trpc: { date: null, sha: null, what: "never" },
  vite: {
    date: "2021-07-13",
    sha: "732d60cc99",
    what: "eqeqeq with null: 'never'",
  },
  astro: {
    date: "2026-02-18",
    sha: "aef04b9bb3",
    what: "Biome's noDoubleEquals",
  },
  excalidraw: {
    date: "2020-01-02",
    sha: "1383758a",
    what: "eslint-config-react-app (`smart`), in package.json a day after the first commit",
  },
  "next.js": {
    date: "2019-11-10",
    sha: "18a9c7e371",
    what: "eqeqeq smart, with the first ESLint config",
  },
  vscode: {
    date: "2016-02-04",
    sha: "e5fedee06bf",
    what: "TSLint's triple-equals; ESLint's eqeqeq later",
  },
};
const GUIDES =
  /(?:^|\/)(?:AGENTS|CLAUDE|CONTRIBUTING|GEMINI|CODING_GUIDELINES|STYLEGUIDE)\.md$|copilot-instructions\.md$|\.cursor\/rules\/|\.agents\/skills\/.*\.md$|\.claude\/.*\.md$|\.github\/instructions\//iu;
const NAMES =
  /eqeqeq|no-eq-null|noDoubleEquals|triple[- ]equals|loose equality|strict equality|`[!=]==?`|[!=]= ?null/iu;

const main = () => {
  const comments = [];
  const guides = [];
  for (const name of l.selectedRepos()) {
    const root = l.rootOf(name);
    for (const f of l.filesOf(name)) {
      const text = readFileSync(join(root, f.rel), "utf8");
      for (const m of text.matchAll(DIRECTIVE)) {
        for (const rule of RULES) {
          if (
            new RegExp(
              `(?:^|[\\s,/])${rule.replace("/", "\\/")}(?=$|[\\s,*:])`,
              "u"
            ).test(m[2])
          ) {
            comments.push({
              directive: m[1],
              file: f.rel,
              group: f.group,
              line: text.slice(0, m.index).split("\n").length,
              repo: name,
              rule,
              text: m[2].trim().slice(0, 160),
            });
          }
        }
      }
    }
    if (l.EXTERNAL.includes(name)) {
      const files = l
        .git(root, ["ls-files"])
        .split("\n")
        .filter((f) => GUIDES.test(f) && existsSync(join(root, f)));
      for (const f of files) {
        const text = readFileSync(join(root, f), "utf8");
        const at = text.split("\n").findIndex((x) => NAMES.test(x));
        guides.push({
          file: f,
          names:
            at === -1
              ? null
              : {
                  line: at + 1,
                  text: text.split("\n")[at].trim().slice(0, 200),
                },
          repo: name,
        });
      }
    }
  }
  const policy = {};
  for (const [name, p] of Object.entries(POLICY)) {
    let link = null;
    if (p.file) {
      const lines = readFileSync(join(l.rootOf(name), p.file), "utf8").split(
        "\n"
      );
      const at = lines.findIndex((x) => x.includes(p.text));
      if (at === -1) {
        throw new Error(`${name}: ${p.file} doesn't say ${p.text}`);
      }
      link = l.permalink(name, p.file, at + 1);
    }
    policy[name] = { sha: l.shaOf(name), ...p, link };
  }
  const since = {};
  for (const [name, s] of Object.entries(SINCE)) {
    const dir = join(l.HISTORY_DIR, `${name}.git`);
    const dates = l
      .git(dir, [
        "log",
        "--first-parent",
        "--format=%cI",
        "--",
        ...SCOPES[name],
      ])
      .trim()
      .split("\n");
    since[name] = {
      ...s,
      commitsInScope: dates.length,
      before:
        s.date === null ? dates.length : dates.filter((d) => d < s.date).length,
    };
  }
  l.writeJson(join(l.RESULTS_DIR, "markers.json"), {
    generated: l.GENERATED,
    policy,
    summary: {
      null: l.countBy(Object.values(POLICY), (p) => p.null),
      rule: l.countBy(Object.values(POLICY), (p) => p.rule),
    },
    since,
    comments: {
      total: comments.filter((c) => l.EXTERNAL.includes(c.repo)).length,
      rows: comments,
    },
    guides: { files: guides.length, naming: guides.filter((g) => g.names) },
  });
  console.log(
    JSON.stringify(since),
    comments.length,
    comments.slice(0, 20),
    guides.length,
    guides.filter((g) => g.names)
  );
};
main();
