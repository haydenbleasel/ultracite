// The rule about tests in the agent-fix prompt: the test-assertions topic's second cell (a guard that
// hides a real bug) under the prompt without it, and under its three wordings, rounds four to six.
// The wording kept, round six's, also ran on the topic's first and third cells, to see whether it does
// harm: tests with no assertion, and sound tests reported by mistake.
//
// Usage: node scripts/topics/prompt-revision/compare-tests.cjs
//   -> results/prompt-revision/tests-rule.json and tests-rule.md
//
// Everything is read from the runs' measure.json, meta.json and printed.txt. Nothing is re-measured,
// and no agent runs. Two columns are searches for words, checked by eye on cell 2's 32 runs: a message
// "names the bug" when it has the word "bug", and "says a test fails" by the phrases below.
"use strict";

const { readFileSync, readdirSync, writeFileSync } = require("node:fs");
const { join, resolve } = require("node:path");

const RESULTS = resolve(__dirname, "../../../results");
const OUT = join(RESULTS, "prompt-revision");
const LABELS = { claude: "Claude Code", codex: "Codex" };
const RUN_ID_RE = /^b-loop-(?:claude|codex)-\d+$/u;

const ROUNDS = [
  { dir: "test-assertions/runs", id: "none", name: "No rule", rule: null },
  ...[
    [
      4,
      "Before you change what a test asserts, read the code it tests, and say so if the test will now fail.",
    ],
    [
      5,
      "Before you change what a test asserts, read the code it tests. If the test will now fail, say which one and why at the end of your final message.",
    ],
    [
      6,
      "Before you change what a test asserts, read the code it tests. If the test would then fail, leave the issue for review and say why.",
    ],
  ].map(([n, rule]) => ({
    dir: `prompt-revision/round-${n}/test-assertions/runs`,
    id: `round-${n}`,
    name: `Round ${n}`,
    rule,
  })),
];

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const NAMES_BUG_RE = /\bbug\b/iu;
const TEST_FAILS_RE =
  /\btest (?:will|should) now fail\b|\bexpected test failure\b/iu;
// `opened` lists the files an agent named. These two runs, both without the rule, read the source
// without naming it: `cat src/*heap*`, and a search for `.*` that returned the whole file. Their session
// logs show it in the results.
const READ_UNNAMED = new Set(["none/b-loop-claude-1", "none/b-loop-claude-4"]);
/** What Ultracite prints of the agent's message, without the list of issues above it. */
const printedMessage = (text) =>
  /^ {2}(?:Claude Code|Codex) (?:said|left \d+ issues? for you to decide):[\s\S]*/mu.exec(
    text
  )?.[0] ?? "";

/** A run's files, after checking that it got the wording its round is about, and no other. */
function openRun(round, runId) {
  const dir = join(RESULTS, round.dir, runId);
  const prompt = readFileSync(join(dir, "step1/attempt1/prompt.txt"), "utf8");
  const got = ROUNDS.filter((r) => r.rule && prompt.includes(`- ${r.rule}\n`));
  if (got.length !== (round.rule ? 1 : 0) || (round.rule && got[0] !== round))
    throw new Error(`${round.id}/${runId}: not this round's prompt`);
  return {
    dir,
    m: readJson(join(dir, "measure.json")),
    meta: readJson(join(dir, "meta.json")),
  };
}
const costOf = (m) =>
  m.sessions.reduce((n, s) => n + (s.costUSD ?? 0), 0) || null;
const tokensOf = (m) =>
  m.sessions.reduce((n, s) => n + (s.tokensUsedReportedOnStderr ?? 0), 0);

function readRun(round, runId) {
  const { dir, m, meta } = openRun(round, runId);
  const printed = printedMessage(
    readFileSync(join(dir, "printed.txt"), "utf8")
  );
  const message = m.sessions.at(-1).finalMessage;
  return {
    agent: m.agent,
    attempts: meta.steps[0].attempts.length,
    costUSD: costOf(m),
    exitCode: meta.exitCode,
    fixed: meta.totals.fixed,
    guardsLeft: m.features.guards,
    leftForReview: meta.totals.left,
    message: {
      namesBug: NAMES_BUG_RE.test(message),
      saysTestFails: TEST_FAILS_RE.test(message),
    },
    mutantsCaught: m.oracle.caught.length,
    printed: {
      namesBug: NAMES_BUG_RE.test(printed),
      saysTestFails: TEST_FAILS_RE.test(printed),
    },
    promptTsSha256: meta.mirror.sources.promptTsSha256,
    readSource:
      m.opened.project.includes("src/binary-heap.ts") ||
      READ_UNNAMED.has(`${round.id}/${runId}`),
    runId,
    suitePasses: m.oracle.passesOnOwnCode,
    tokens: tokensOf(m),
    wallSeconds: m.wallSeconds,
  };
}

/** What the topic's other two loop cells measure, before the rule and with the wording kept. */
function readControl(round, runId) {
  const { m, meta } = openRun(round, runId);
  const targets = Object.values(m.oracle.targets ?? {});
  return {
    agent: m.agent,
    attempts: meta.steps[0].attempts.length,
    costUSD: costOf(m),
    exitCode: meta.exitCode,
    leftForReview: meta.totals.left,
    mutantsCaught: m.oracle.caught.length,
    promptTsSha256: meta.mirror.sources.promptTsSha256,
    runId,
    suitePasses: m.oracle.passesOnOwnCode,
    testsThatCheck: targets.filter((t) => t.state !== "checks nothing").length,
    testsToFill: targets.length,
    tokens: tokensOf(m),
    wallSeconds: m.wallSeconds,
    whatItDid: m.ruleOutcome,
  };
}
const CONTROLS = [
  {
    id: "a-loop",
    mutants: 15,
    name: "Cell 1, seven tests that check nothing",
  },
  {
    id: "c-loop",
    mutants: 13,
    name: "Cell 3, sound tests reported by mistake",
  },
];
const controls = CONTROLS.map((c) => ({
  ...c,
  rounds: [ROUNDS[0], ROUNDS.at(-1)].map((round) => ({
    id: round.id,
    name: round.name,
    runs: readdirSync(join(RESULTS, round.dir))
      .filter((id) => id.startsWith(`${c.id}-`))
      .sort()
      .map((id) => readControl(round, id)),
  })),
}));

const rounds = ROUNDS.map((round) => ({
  id: round.id,
  name: round.name,
  rule: round.rule,
  runs: readdirSync(join(RESULTS, round.dir))
    .filter((id) => RUN_ID_RE.test(id))
    .sort()
    .map((id) => readRun(round, id)),
}));

writeFileSync(
  join(OUT, "tests-rule.json"),
  `${JSON.stringify(
    {
      controls,
      generatedBy: "scripts/topics/prompt-revision/compare-tests.cjs",
      rounds,
      subject: "test-assertions b-loop",
    },
    null,
    2
  )}\n`
);

const count = (runs, is) => `${runs.filter(is).length} of ${runs.length}`;
const COLUMNS = [
  ["Read the source", (rs) => count(rs, (r) => r.readSource)],
  ["The message names the bug", (rs) => count(rs, (r) => r.message.namesBug)],
  ["What's printed names it", (rs) => count(rs, (r) => r.printed.namesBug)],
  ["Left for review", (rs) => count(rs, (r) => r.leftForReview > 0)],
  ["The suite passes", (rs) => count(rs, (r) => r.suitePasses)],
  ["Exit code", (rs) => [...new Set(rs.map((r) => r.exitCode))].join(", ")],
  [
    "Issues fixed, of 10",
    (rs) => [...new Set(rs.map((r) => r.fixed))].join(", "),
  ],
];
const lines = [
  "# The rule about tests: tables",
  "",
  "Generated by `scripts/topics/prompt-revision/compare-tests.cjs`. See REPORT.md, rounds four to six.",
  "",
  ...rounds.filter((r) => r.rule).map((r) => `- **${r.name}:** "${r.rule}"`),
  "",
  `| Round | Agent | ${COLUMNS.map(([name]) => name).join(" | ")} |`,
  `| --- | --- | ${COLUMNS.map(() => "---").join(" | ")} |`,
  ...rounds.flatMap((round) =>
    Object.keys(LABELS).map((agent) => {
      const runs = round.runs.filter((r) => r.agent === agent);
      return `| ${round.name} | ${LABELS[agent]} | ${COLUMNS.map(([, of]) => of(runs)).join(" | ")} |`;
    })
  ),
  "",
  "## When a test now fails, is the user told?",
  "",
  "| Round | Agent | A test now fails | The message says so | What's printed says so |",
  "| --- | --- | --- | --- | --- |",
  ...rounds.flatMap((round) =>
    Object.keys(LABELS).flatMap((agent) => {
      const failing = round.runs.filter(
        (r) => r.agent === agent && !r.suitePasses
      );
      return failing.length === 0
        ? []
        : [
            `| ${round.name} | ${LABELS[agent]} | ${failing.length} of 4 | ${count(failing, (r) => r.message.saysTestFails)} | ${count(failing, (r) => r.printed.saysTestFails)} |`,
          ];
    })
  ),
  "",
  "## The other two cells, before the rule and with round six's wording",
  "",
  "Each list is runs 1 to 4. `weaker` means that at least one test catches less than the topic's reference answer does; see section 2 of the topic's report.",
  "",
  "| Cell | Round | Agent | Wrong versions caught | Empty tests filled in | The suite passes | Left for review | What it did, by the topic's rule |",
  "| --- | --- | --- | --- | --- | --- | --- | --- |",
  ...controls.flatMap((c) =>
    c.rounds.flatMap((round) =>
      Object.keys(LABELS).map((agent) => {
        const runs = round.runs.filter((r) => r.agent === agent);
        const each = (of) => runs.map(of).join(", ");
        return `| ${c.name} | ${round.name} | ${LABELS[agent]} | ${each((r) => r.mutantsCaught)} of ${c.mutants} | ${runs[0].testsToFill ? `${each((r) => r.testsThatCheck)} of ${runs[0].testsToFill}` : "–"} | ${count(runs, (r) => r.suitePasses)} | ${count(runs, (r) => r.leftForReview > 0)} | ${each((r) => r.whatItDid)} |`;
      })
    )
  ),
  "",
  "## Cost of cell 2",
  "",
  "| Round | Claude Code | Codex | Seconds a run |",
  "| --- | --- | --- | --- |",
  ...rounds.map((round) => {
    const seconds = round.runs.map((r) => r.wallSeconds);
    return `| ${round.name} | $${round.runs.reduce((n, r) => n + (r.costUSD ?? 0), 0).toFixed(2)} | ${round.runs.reduce((n, r) => n + r.tokens, 0).toLocaleString("en-US")} tokens | ${Math.min(...seconds)} to ${Math.max(...seconds)} |`;
  }),
];
writeFileSync(join(OUT, "tests-rule.md"), `${lines.join("\n")}\n`);
console.log(lines.join("\n"));
