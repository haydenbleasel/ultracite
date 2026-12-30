// Item 6: what each repository says about reassigning and changing parameters.
//   - every lint config it commits, and whether one names a rule about this (POLICY holds what was
//     read by hand; its text is checked against the clone when this runs)
//   - every disable comment in the measured files that names one of the rules
//   - what its contributor guides and agent instructions say
//   - what the inventory measured beside it: parameters and variables given a new value, copies made
//     with `let`, and parameters typed readonly
//
// Usage: node research/corpus/scripts/pr-markers.cjs
// Writes results/param-reassign/policy.json
"use strict";

const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./pr-lib.cjs");

const RULES =
  /no-param-reassign|noParameterAssign|no-parameter-reassignment|prefer-readonly-parameter-types|(?:functional|immutable)\/(?:no-let|immutable-data|prefer-immutable-types|no-mutation)/u;
const CONFIG =
  /(?:^|\/)(?:\.?eslintrc(?:\.[\w-]+)?|eslint\.config\.[cm]?[jt]s|\.?oxlintrc\.jsonc?|oxlint\.config\.[cm]?[jt]s|biome\.jsonc?|tslint\.json|vite\.config\.[cm]?[jt]s)$|eslint-config[\w-]*\/[^/]+\.[cm]?js$/u;
const SKIP =
  /(?:^|\/)(?:node_modules|dist|fixtures?|__fixtures__|test|tests|examples?|playground|templates?|e2e|smoke|bench\w*)\//u;
const GUIDES =
  /(?:^|\/)(?:AGENTS|CLAUDE|CONTRIBUTING|GEMINI|CODING_GUIDELINES|STYLEGUIDE|copilot-instructions)\.md$|\.cursor\/rules\/|\.agents\/skills\/.*\.md$|\.claude\/.*\.md$|\.github\/instructions\//iu;
const DIRECTIVE =
  /((?:eslint|oxlint|tslint)[:-]disable(?:-next-line|-line)?|biome-ignore(?:-all|-start)?)\s*:?\s+([^\n]*)/gu;
// Read by hand from the files at the pinned commits.
const SAYS = [
  {
    repo: "zod",
    file: "biome.jsonc",
    text: '"noParameterAssign": "off", // required for performant coercion in _parse',
    about: "reassigning",
    says: "the rule is turned off for speed",
  },
  {
    repo: "zod",
    file: "AGENTS.md",
    text: "Performance is critical - parameter reassignment is allowed for optimization",
    about: "reassigning",
    says: "agents may reassign parameters",
  },
  {
    repo: "excalidraw",
    file: ".github/copilot-instructions.md",
    text: "Prefer immutable data (const, readonly)",
    about: "both",
    says: "immutable data preferred",
  },
  {
    repo: "astro",
    file: ".agents/skills/astro-developer/testing.md",
    text: "#### Pattern 4: Return Data, Don't Mutate",
    about: "changing",
    says: "return data instead of changing what was passed",
  },
];
const inv = l.readJson(join(l.RESULTS_DIR, "inventory.json"));
const repos = [];
for (const repo of [...l.EXTERNAL, "ultracite"]) {
  const root = l.rootOf(repo);
  const files = l.git(root, ["ls-files"]).split("\n").filter(Boolean);
  const read = (f) => {
    try {
      return readFileSync(join(root, f), "utf8");
    } catch {
      return "";
    }
  };
  const configs = files.filter(
    (f) => CONFIG.test(f) && !SKIP.test(f) && !f.startsWith("research/")
  );
  const named = configs.flatMap((f) =>
    read(f)
      .split("\n")
      .flatMap((text, i) =>
        RULES.test(text)
          ? [{ file: f, line: i + 1, text: text.trim().slice(0, 160) }]
          : []
      )
  );
  const guides = files.filter((f) => GUIDES.test(f));
  repos.push({
    repo,
    configsRead: configs.length,
    rootConfigs: configs.filter((f) => !f.includes("/")),
    namesARule:
      repo === "ultracite"
        ? []
        : named.map((n) => ({ ...n, link: l.permalink(repo, n.file, n.line) })),
    guidesRead: guides.length,
  });
}
for (const s of SAYS) {
  const at = readFileSync(join(l.rootOf(s.repo), s.file), "utf8")
    .split("\n")
    .findIndex((x) => x.includes(s.text));
  if (at === -1) {
    throw new Error(`${s.repo}/${s.file} no longer says: ${s.text}`);
  }
  s.line = at + 1;
  s.link = l.permalink(s.repo, s.file, s.line);
}
// Disable comments, in the files every other item measures.
const disables = [];
let filesRead = 0;
for (const repo of l.EXTERNAL) {
  for (const { rel } of l.filesOf(repo)) {
    filesRead += 1;
    const text = readFileSync(join(l.rootOf(repo), rel), "utf8");
    for (const m of text.matchAll(DIRECTIVE)) {
      if (RULES.test(m[2])) {
        disables.push({ repo, file: rel, text: m[0].slice(0, 160) });
      }
    }
  }
}
// What was measured beside the policy.
const measured = Object.fromEntries(
  [...l.EXTERNAL, "ultracite"].map((repo) => {
    const s = inv.perRepo[repo].source;
    const v = s.locals.variablesThatStartWithAValue;
    return [
      repo,
      {
        lines: s.lines,
        params: s.params,
        reassignedParams: s.reassign.params,
        reassignedParamsShare: s.reassign.paramsShare,
        reassignedPer10kLines: s.reassign.per10kLines,
        variablesReassigned: v.names,
        variableWritesPer10kLines: s.locals.per10kLines.variables,
        letCopiesOfAParameter: s.locals.copiesOfAParameter.names,
        changedParamsShare: s.change.paramsShare,
        readonlyParams: s.readonlyParams,
        readonlyShareOfAnnotated: s.readonlyShareOfAnnotated,
      },
    ];
  })
);
l.writeJson(join(l.RESULTS_DIR, "policy.json"), {
  generated: l.GENERATED,
  how: "namesARule lists every line of a committed lint config (fixtures, tests and examples left out) that names a rule about reassigning or changing parameters. A preset a repository extends from npm isn't in its clone: none of the presets these configs name turns either rule on, as far as their documentation says.",
  repos,
  enforced: [],
  turnedOff: ["zod"],
  neverNamed: repos
    .filter((r) => r.namesARule.length === 0 && r.repo !== "ultracite")
    .map((r) => r.repo),
  biome: {
    note: "Biome 1 had noParameterAssign in its recommended set, so a project on it had to turn the rule off by name, as Zod does (its config names the 1.9.4 schema). Biome 2 leaves it out of the set and lowers it to a warning.",
    source: [
      "https://github.com/biomejs/biome/blob/cli/v1.9.4/crates/biome_js_analyze/src/lint/style/no_parameter_assign.rs",
      "https://github.com/biomejs/biome/blob/main/crates/biome_js_analyze/src/lint/style/no_parameter_assign.rs",
    ],
  },
  says: SAYS,
  disableComments: { filesRead, found: disables },
  measured,
});
console.log(
  repos
    .map(
      (r) =>
        `${r.repo}: ${r.configsRead} configs (${r.rootConfigs}), names it ${r.namesARule.length}, guides ${r.guidesRead}`
    )
    .join("\n")
);
console.log("disable comments", disables.length);
