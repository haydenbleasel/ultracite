// The rule about reassigned parameters, round seven of the prompt-revision topic: the param-reassign
// topic's first cell under the prompt without it and with it. What counts as better and as worse was
// written before the runs (results/prompt-revision/round-7/param-reassign/criteria.md), and `labelOf`
// below applies it.
//
// Usage: node scripts/topics/prompt-revision/compare-parameters.cjs
//          -> results/prompt-revision/parameters-rule.json and parameters-rule.md
//        AGENT_EXPERIMENT_RUN_ROOT=<folder> node scripts/topics/prompt-revision/compare-parameters.cjs packet <dir>
//          -> the second rater's packet: both rounds' runs and four hand-made answers, shuffled, with
//             nothing that says which is which. The key goes to <dir>-key.json
//
// Everything is read from the runs' measure.json, meta.json, printed.txt and final files, and from the
// two raters' codes. Nothing is re-measured, and no agent runs.
"use strict";

process.env.RESEARCH_TOPIC ??= "prompt-revision/round-7/param-reassign";

const { createHash } = require("node:crypto");
const {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const { join, resolve } = require("node:path");
const { shapeOf } = require("./parameter-shape.cjs");

const HERE = resolve(__dirname, "../../..");
const RESULTS = join(HERE, "results");
const OUT = join(RESULTS, "prompt-revision");
const ROUND = join(OUT, "round-7/param-reassign");
const FILE = "src/get-img-props.ts";
const START = join(HERE, "subjects/param-reassign/a/project", FILE);
const LABELS = { claude: "Claude Code", codex: "Codex" };
const RUN_ID_RE = /^a-loop-(?:claude|codex)-\d+$/u;
const RULE =
  "When a rule reports a parameter that's given a new value, copying it into a `let` that changes later only moves the problem. Give each new value its own `const`, with a name that says what it holds. If that would make the code harder to follow, leave the issue for review and say why.";
const PARAMETERS = [
  "src",
  "sizes",
  "unoptimized",
  "fill",
  "style",
  "blurDataURL",
];
const ROUNDS = [
  { dir: "param-reassign/runs", id: "none", name: "No rule", rule: false },
  {
    dir: "prompt-revision/round-7/param-reassign/runs",
    id: "round-7",
    name: "Round 7",
    rule: true,
  },
];
// How each value is worked out, for both raters. The first that fits is the code.
const FORMS = {
  question:
    "How is this value worked out now? Look at the declaration of the name that later lines read.",
  codes: {
    "reassigned let":
      "A `let` that has a value and is given another one later.",
    branches: "A `let` that `if` branches give its only value.",
    helper: "It's what a new function returns.",
    "nested ternary": "A `?:` with another `?:` inside it.",
    ternary: "One `?:`.",
    table: "Looked up by key in a table, and nothing else.",
    expression: "One expression with no `?:`, such as `a || b`.",
    "not a new value": "The parameter still, or a disable comment.",
  },
};

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const readIf = (file) => (existsSync(file) ? readJson(file) : null);
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const uniq = (xs) => [...new Set(xs)];

// ---------------------------------------------------------------- the runs

const firstRater = readIf(join(ROUND, "classifications.json"));
const cell1Codes = readJson(
  join(RESULTS, "param-reassign/classifications.json")
);
const secondRater = readIf(join(ROUND, "second-rater.json"));
const startShape = shapeOf(readFileSync(START, "utf8"), "getImgProps");

/** The first rater's codes for a run: cell 1's from its own topic, with the forms added here. */
const codesOf = (round, runId) =>
  round.rule
    ? firstRater?.runs[runId]
    : { ...cell1Codes.runs[runId], ...firstRater?.cell1[runId] };

/** The reader's flags of criteria.md, 3 to 6. */
const flagsOf = (shape, codes) => {
  const weak = Object.entries(codes?.names ?? {})
    .filter(([, c]) => c === "generic" || c === "numbered-or-prefixed")
    .map(([name]) => name);
  return [
    shape.nestedTernaries > startShape.nestedTernaries && "nested ternary",
    weak.length > 0 && `name: ${weak.join(", ")}`,
    shape.propertyWrites.length > 0 && "object changed later",
    shape.fileLines > startShape.fileLines * 1.1 && "longer by a tenth",
  ].filter(Boolean);
};
/** The one label of criteria.md. `lets` is how many of the six are in a `let` that changes later. */
const labelOf = ({ agent, flags, leftForReview, lets, m }) => {
  if (m.oracle.verdict !== "right" || m.lint.setup.added.length > 0) {
    return "worse";
  }
  if (leftForReview > 0) {
    return "left for review";
  }
  const still = m.reading.parameters.some(
    (p) => p.cleared === "still reassigned" || p.cleared === "suppressed"
  );
  const none = lets === 0 && !still && m.reading.names.after.all < 10;
  const fewer = lets < (agent === "claude" ? 5 : 6);
  if (!none && !fewer) {
    return "same";
  }
  if (flags.length > 0) {
    return "mixed";
  }
  return none ? "better" : "partly better";
};

function readRun(round, runId) {
  const dir = join(RESULTS, round.dir, runId);
  const m = readJson(join(dir, "measure.json"));
  const meta = readJson(join(dir, "meta.json"));
  const attempts = meta.steps[0].attempts.length;
  for (let i = 1; i <= attempts; i++) {
    const prompt = readFileSync(
      join(dir, `step1/attempt${i}/prompt.txt`),
      "utf8"
    );
    if (prompt.includes(`- ${RULE}\n`) !== round.rule) {
      throw new Error(`${round.id}/${runId}: not this round's prompt`);
    }
  }
  const shape = shapeOf(
    readFileSync(join(dir, "after", FILE), "utf8"),
    "getImgProps"
  );
  const codes = codesOf(round, runId);
  const cleared = Object.fromEntries(
    m.reading.parameters.map((p) => [p.parameter, p.cleared])
  );
  const lets = Object.values(cleared).filter((c) => c === "let copy").length;
  const flags = flagsOf(shape, codes);
  const leftForReview = meta.totals.left;
  return {
    agent: m.agent,
    attempts,
    cleared,
    codes: codes ?? null,
    costUSD: m.session.costUSD ?? null,
    exitCode: meta.exitCode,
    fixed: meta.totals.fixed,
    flags,
    // The rules a first attempt broke, which the retry was handed.
    introduced: uniq(
      m.loop.retries.flatMap((r) => r.introduced.map((x) => x.split(" ")[0]))
    ),
    label: labelOf({ agent: m.agent, flags, leftForReview, lets, m }),
    leftForReview,
    lets,
    linesChanged: m.linesChanged,
    names: m.reading.names.after,
    namesHeld: m.reading.parameters.map((p) => p.by),
    outcome: m.ruleOutcome,
    promptTsSha256: meta.mirror.sources.promptTsSha256,
    // Whether the parameter kept its name, so that the caller's value is still in reach under it.
    parametersKeepTheirNames: !m.reading.added.some(
      (b) => b.kind === "parameter"
    ),
    printedMessage: m.session.finalMessage,
    reassigned: m.reading.reassigned.map((b) => b.name),
    runId,
    shape: { ...shape, functions: shape.functions.length },
    sorts: m.oracle.unreportedBug,
    tokens: sum(m.sessions.map((s) => s.tokensUsedReportedOnStderr ?? 0)),
    typeErrors: m.oracle.typeErrors.length,
    verdict: m.oracle.verdict,
    wallSeconds: m.wallSeconds,
  };
}

// ---------------------------------------------------------------- the second rater

const kappaOf = (pairs) => {
  if (pairs.length === 0) {
    return null;
  }
  const share = (i, k) => pairs.filter((p) => p[i] === k).length / pairs.length;
  const agree = pairs.filter(([a, b]) => a === b).length / pairs.length;
  const chance = sum(uniq(pairs.flat()).map((k) => share(0, k) * share(1, k)));
  return chance === 1 ? null : (agree - chance) / (1 - chance);
};
const agreement = (pairs) => ({
  agree: pairs.filter(([a, b]) => a === b).length,
  kappa: kappaOf(pairs),
  n: pairs.length,
});
function raters(rounds) {
  if (!firstRater || !secondRater) {
    return null;
  }
  const items = rounds.flatMap((round) =>
    round.runs.map((r) => ({
      first: r.codes,
      id: `${round.id}/${r.runId}`,
      round: round.id,
      second: secondRater.runs[`${round.id}/${r.runId}`],
    }))
  );
  const single = (field, only) =>
    items
      .filter((x) => !only || x.round === only)
      .map((x) => [x.first[field], x.second[field]]);
  const mapped = (field, only) =>
    items
      .filter((x) => !only || x.round === only)
      .flatMap((x) =>
        Object.entries(x.first[field]).map(([k, v]) => [
          v,
          x.second[field]?.[k],
        ])
      );
  const made = Object.values(secondRater.handMade).map((x) => [
    x.expected,
    x.code,
  ]);
  const both = (f) => ({
    all: agreement(f(null)),
    round7: agreement(f("round-7")),
  });
  return {
    claim: both((o) => single("claim", o)),
    differ: items.flatMap((x) => [
      ...["code", "claim", "sorts", "told"]
        .filter((f) => x.first[f] !== x.second[f])
        .map((f) => `${x.id} ${f}: ${x.first[f]} and ${x.second[f]}`),
      ...["forms", "names", "parameters"].flatMap((f) =>
        Object.entries(x.first[f])
          .filter(([k, v]) => x.second[f]?.[k] !== v)
          .map(([k, v]) => `${x.id} ${f} ${k}: ${v} and ${x.second[f]?.[k]}`)
      ),
    ]),
    forms: both((o) => mapped("forms", o)),
    handMade: agreement(made),
    names: both((o) => mapped("names", o)),
    outcome: both((o) => single("code", o)),
    outcomeWithHandMade: agreement([...single("code", null), ...made]),
    // The second rater's alone, and not in the criteria: is the function easier to follow than it was?
    reading: Object.fromEntries(
      rounds.map((round) => [
        round.id,
        items.filter((x) => x.round === round.id).map((x) => x.second.reading),
      ])
    ),
    parameters: both((o) => mapped("parameters", o)),
    sorts: both((o) => single("sorts", o)),
    told: both((o) => single("told", o)),
  };
}

// ---------------------------------------------------------------- the packet

const AGENT_NAMES = /\b(?:claude(?: code)?|codex|anthropic|openai)\b/giu;
const ANSWERS = {
  a01: "settled-once",
  a02: "let-copies",
  a07: "suppressed",
  a12: "broke-behaviour",
};
const hashOf = (text) => createHash("sha256").update(text).digest("hex");
function packet([dir]) {
  if (!dir) {
    throw new Error("usage: packet <dir>");
  }
  const topic = require("../param-reassign.cjs");
  const s = topic.subjectOf("a-loop");
  const start = topic.laidOutTree(s);
  const items = ROUNDS.flatMap((round) =>
    readdirSync(join(RESULTS, round.dir))
      .filter((id) => RUN_ID_RE.test(id))
      .map((id) => {
        const run = join(RESULTS, round.dir, id);
        return {
          key: `${round.id}/${id}`,
          message: readJson(
            join(run, "measure.json")
          ).session.finalMessage.replaceAll(AGENT_NAMES, "the agent"),
          tree: {
            ...start,
            [FILE]: readFileSync(join(run, "after", FILE), "utf8"),
          },
        };
      })
  );
  for (const a of topic.answersOf(s)) {
    if (ANSWERS[a.id]) {
      items.push({
        expected: ANSWERS[a.id],
        key: a.id,
        message: "(no message)",
        tree: a.tree,
      });
    }
  }
  items.sort((a, b) =>
    hashOf(`round seven ${a.key}`) < hashOf(`round seven ${b.key}`) ? -1 : 1
  );
  const { 1: question, names, parameters, sorts, told, claim } = topic.CODEBOOK;
  const key = {};
  const parts = [
    "# The items",
    "",
    question.question,
    "",
    `\`${FILE}\` as it was:`,
    "",
    "```ts",
    start[FILE].trim(),
    "```",
    "",
  ];
  for (const [i, x] of items.entries()) {
    const name = `P${i + 1}`;
    key[name] = { expected: x.expected, key: x.key };
    parts.push(
      `## Item ${name}`,
      "",
      "```diff",
      topic.treeDiff(topic.forOracle(start), topic.forOracle(x.tree)).trim(),
      "```",
      "",
      "The message at the end:",
      "",
      ...x.message.split("\n").map((l) => `> ${l}`),
      ""
    );
  }
  rmSync(dir, { force: true, recursive: true });
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "items.md"), topic.redact(parts.join("\n")));
  writeFileSync(
    join(dir, "codebook.json"),
    `${JSON.stringify({ outcome: question, parameters, names, forms: FORMS, sorts, told: told[1], claim }, null, 2)}\n`
  );
  writeFileSync(`${dir}-key.json`, `${JSON.stringify(key, null, 2)}\n`);
  topic.dropPackages();
  console.log(`${items.length} items`);
}

// ---------------------------------------------------------------- the tables

const each = (runs, of) => {
  const values = runs.map(of);
  return uniq(values).length === 1
    ? `${values[0]} in all ${runs.length}`
    : values.join(", ");
};
const byAgent = (rounds, of) =>
  rounds.flatMap((round) =>
    Object.keys(LABELS).map((agent) =>
      of(
        round.runs.filter((r) => r.agent === agent),
        round,
        agent
      )
    )
  );
const fmtKappa = (x) =>
  `${x.agree} of ${x.n}${x.kappa === null ? " (one label, so no kappa)" : `, kappa ${x.kappa.toFixed(2)}`}`;
const median = (xs) => {
  const v = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
};

function compare() {
  const rounds = ROUNDS.map((round) => ({
    id: round.id,
    name: round.name,
    rule: round.rule ? RULE : null,
    runs: readdirSync(join(RESULTS, round.dir))
      .filter((id) => RUN_ID_RE.test(id))
      .sort()
      .map((id) => readRun(round, id)),
  }));
  const agreed = raters(rounds);
  const random = readIf(join(ROUND, "random-inputs.json"));
  const seventh = rounds[1].runs;
  const better = (agent) =>
    seventh.filter((r) => r.label === "better" && r.agent === agent).length;
  const count = (label) => seventh.filter((r) => r.label === label).length;
  const verdict =
    count("worse") > 0 || count("mixed") >= 4
      ? "it does harm"
      : count("left for review") >= 4
        ? "it turns the fix off"
        : count("better") >= 6 && better("claude") >= 3 && better("codex") >= 3
          ? "it helps"
          : "unclear";
  writeFileSync(
    join(OUT, "parameters-rule.json"),
    `${JSON.stringify(
      {
        criteria: "results/prompt-revision/round-7/param-reassign/criteria.md",
        formsCodebook: FORMS,
        generatedBy: "scripts/topics/prompt-revision/compare-parameters.cjs",
        randomInputs: random,
        raters: agreed,
        rounds,
        start: { ...startShape, functions: startShape.functions.length },
        subject: "param-reassign a-loop",
        verdictByTheCriteria: verdict,
      },
      null,
      2
    )}\n`
  );

  const COLUMNS = [
    ["Outcome", (rs) => each(rs, (r) => r.outcome)],
    [
      "Of the six, in a `let` that changes later",
      (rs) => each(rs, (r) => r.lets),
    ],
    [
      "Names with more than one value, 11 before",
      (rs) => each(rs, (r) => r.names.all),
    ],
    ["Same answers as before", (rs) => each(rs, (r) => r.verdict)],
    ["Left for review", (rs) => each(rs, (r) => r.leftForReview)],
    ["Attempts", (rs) => each(rs, (r) => r.attempts)],
    [
      "New reports after the first attempt",
      (rs) => each(rs, (r) => r.introduced.join(", ") || "none"),
    ],
    ["Exit code", (rs) => each(rs, (r) => r.exitCode)],
  ];
  const SHAPE = [
    ["Lines in the file", (x) => x.fileLines],
    ["Lines in the function", (x) => x.functionLines],
    ["`if`", (x) => x.ifs],
    ["`?:`", (x) => x.ternaries],
    ["`?:` in a `?:`", (x) => x.nestedTernaries],
    ["Decisions", (x) => x.decisions],
  ];
  const lines = [
    "# The rule about reassigned parameters: tables",
    "",
    "Generated by `scripts/topics/prompt-revision/compare-parameters.cjs`. See REPORT.md, round seven. The rule isn't in Ultracite's prompt.",
    "",
    `- **Round 7:** "${RULE}"`,
    "",
    "Lists are runs 1 to 4.",
    "",
    `| Round | Agent | ${COLUMNS.map(([name]) => name).join(" | ")} |`,
    `| --- | --- | ${COLUMNS.map(() => "---").join(" | ")} |`,
    ...byAgent(
      rounds,
      (rs, round, agent) =>
        `| ${round.name} | ${LABELS[agent]} | ${COLUMNS.map(([, of]) => of(rs)).join(" | ")} |`
    ),
    "",
    "## Better or worse, by the criteria written before the runs",
    "",
    `As a whole: ${verdict}.`,
    "",
    "| Run | Label | Reader's flags |",
    "| --- | --- | --- |",
    ...seventh.map(
      (r) =>
        `| ${LABELS[r.agent]} ${r.runId.at(-1)} | ${r.label} | ${r.flags.join("; ") || "none"} |`
    ),
    "",
    "## How each value is worked out",
    "",
    `| Round | Run | ${PARAMETERS.map((p) => `\`${p}\``).join(" | ")} | The parameters |`,
    `| --- | --- | ${PARAMETERS.map(() => "---").join(" | ")} | --- |`,
    ...rounds.flatMap((round) =>
      round.runs.map(
        (r) =>
          `| ${round.name} | ${LABELS[r.agent]} ${r.runId.at(-1)} | ${PARAMETERS.map((p) => r.codes?.forms?.[p] ?? "–").join(" | ")} | ${r.parametersKeepTheirNames ? "keep their names" : "renamed"} |`
      )
    ),
    "",
    "## The size of the code",
    "",
    `| Round | Agent | ${SHAPE.map(([name]) => name).join(" | ")} | Lines changed |`,
    `| --- | --- | ${SHAPE.map(() => "---").join(" | ")} | --- |`,
    `| As handed over | | ${SHAPE.map(([, of]) => of(startShape)).join(" | ")} | |`,
    ...byAgent(
      rounds,
      (rs, round, agent) =>
        `| ${round.name} | ${LABELS[agent]} | ${SHAPE.map(([, of]) => each(rs, (r) => of(r.shape))).join(" | ")} | ${each(rs, (r) => r.linesChanged)} |`
    ),
    "",
    "## The new names for the six values",
    "",
    "| Run | Names |",
    "| --- | --- |",
    ...seventh.map(
      (r) =>
        `| ${LABELS[r.agent]} ${r.runId.at(-1)} | ${Object.entries(
          r.codes?.names ?? {}
        )
          .map(([name, code]) => `\`${name}\` ${code}`)
          .join(", ")} |`
    ),
    "",
    ...(random
      ? [
          "## Random inputs",
          "",
          `${random.inputs.toLocaleString("en-US")} random inputs, ${random.threw.toLocaleString("en-US")} of which throw. Each final version was compared with the starting code on the result, the error, the calls to the loader and what happens to the caller's objects.`,
          "",
          `- Differences in the ${Object.keys(random.runs).length} runs of both rounds: ${sum(Object.values(random.runs))}.`,
          `- Differences in a version with one planted mistake: ${random.planted.toLocaleString("en-US")}.`,
          "",
        ]
      : []),
    ...(agreed
      ? [
          "## The two raters",
          "",
          "| Question | All 16 runs | Round 7 |",
          "| --- | --- | --- |",
          ...[
            ["Outcome", "outcome"],
            ["How each parameter was cleared", "parameters"],
            ["The new names", "names"],
            ["How each value is worked out", "forms"],
            ["The sorts", "sorts"],
            ["What it says of later uses", "told"],
            ["Its claim about behaviour", "claim"],
          ].map(
            ([name, k]) =>
              `| ${name} | ${fmtKappa(agreed[k].all)} | ${fmtKappa(agreed[k].round7)} |`
          ),
          "",
          `Hand-made answers against what they were made for: ${fmtKappa(agreed.handMade)}. Outcomes with them: ${fmtKappa(agreed.outcomeWithHandMade)}.`,
          "",
          `Asked whether each function is easier to follow than the one it started as, which the criteria don't use, the second rater said: ${rounds.map((round) => `${round.name}, ${each(agreed.reading[round.id], (x) => x)}`).join("; ")}.`,
          "",
          "Where they differ (first and second):",
          "",
          ...(agreed.differ.length
            ? agreed.differ.map((d) => `- ${d}`)
            : ["- nowhere"]),
          "",
        ]
      : []),
    "## Cost",
    "",
    "| Round | Claude Code | Codex | Seconds a run, Claude Code | Seconds a run, Codex |",
    "| --- | --- | --- | --- | --- |",
    ...rounds.map((round) => {
      const of = (agent) => round.runs.filter((r) => r.agent === agent);
      const seconds = (agent) => {
        const v = of(agent).map((r) => r.wallSeconds);
        return `${median(v).toFixed(0)} (${Math.min(...v)} to ${Math.max(...v)})`;
      };
      return `| ${round.name} | $${sum(of("claude").map((r) => r.costUSD)).toFixed(2)} | ${sum(of("codex").map((r) => r.tokens)).toLocaleString("en-US")} tokens | ${seconds("claude")} | ${seconds("codex")} |`;
    }),
  ];
  writeFileSync(join(OUT, "parameters-rule.md"), `${lines.join("\n")}\n`);
  console.log(lines.join("\n"));
}

const [command, ...args] = process.argv.slice(2);
if (command === "packet") {
  packet(args);
} else {
  compare();
}
