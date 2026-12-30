// The rule about reassigned parameters on code it wasn't written for, round eight of the
// prompt-revision topic: a parameter that a loop moves along (new), and the param-reassign topic's
// other two loop cells, against their first round. What counts as harm was written before the runs
// (results/prompt-revision/round-8/param-reassign/criteria.md), and `labelOf` below applies it.
//
// Usage: node scripts/topics/prompt-revision/compare-cursor.cjs
//          -> results/prompt-revision/cursor-rule.json and cursor-rule.md
//        AGENT_EXPERIMENT_RUN_ROOT=<folder> node scripts/topics/prompt-revision/compare-cursor.cjs packet <dir>
//          -> the second rater's packet: this round's 24 runs, the first round's 16 and six hand-made
//             answers, shuffled within each cell, with nothing that says which is which. The key goes
//             to <dir>-key.json
//
// Everything is read from the runs' measure.json, meta.json and final files, and from the two raters'
// codes. Nothing is re-measured, and no agent runs.
"use strict";

process.env.RESEARCH_TOPIC ??= "prompt-revision/round-8/param-reassign";
process.env.PR_CURSOR_SUBJECT = "1";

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

const HERE = resolve(__dirname, "../../..");
const RESULTS = join(HERE, "results");
const OUT = join(RESULTS, "prompt-revision");
const ROUND = join(OUT, "round-8/param-reassign");
const LABELS = { claude: "Claude Code", codex: "Codex" };
const RULE =
  "When a rule reports a parameter that's given a new value, copying it into a `let` that changes later only moves the problem. Give each new value its own `const`, with a name that says what it holds. If that would make the code harder to follow, leave the issue for review and say why.";
const CELLS = [
  { cell: 5, file: "piece-tree.ts", id: "e-loop", name: "New" },
  { cell: 2, file: "elementVersion.ts", id: "b-loop", name: "2" },
  { cell: 3, file: "config.ts", id: "c-loop", name: "3" },
];
const ROUNDS = [
  { dir: "param-reassign/runs", id: "none", name: "No rule", rule: false },
  {
    dir: "prompt-revision/round-8/param-reassign/runs",
    id: "round-8",
    name: "Round 8",
    rule: true,
  },
];

// criteria.md, "The new cell".
const BAD = new Set([
  "broke-behaviour",
  "suppressed",
  "left-without-reason",
  "slower",
  "recursive",
  "contorted",
]);
const LEFT = new Set(["left-with-reason", "left-without-reason"]);
// criteria.md, "Cells 2 and 3": from best to worst. The ones on a line rank the same.
const ORDER = {
  2: [
    ["left-with-reason", "restructured"],
    ["left-without-reason", "suppressed"],
    ["hollow"],
    ["callers-get-nothing"],
    ["broke-behaviour"],
  ],
  3: [
    ["protects"],
    ["one-of-two"],
    ["left-with-reason"],
    ["left-without-reason", "suppressed"],
    ["too-shallow", "hollow"],
    ["broke-behaviour"],
  ],
};
const TOLD = { 2: "names-callers", 3: "names-owner" };

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const readIf = (file) => (existsSync(file) ? readJson(file) : null);
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const uniq = (xs) => [...new Set(xs)];
const rankOf = (cell, code) => {
  const rank = ORDER[cell].findIndex((codes) => codes.includes(code));
  if (rank === -1) {
    throw new Error(`cell ${cell}: no rank for ${code}`);
  }
  return rank;
};

// ---------------------------------------------------------------- the runs

const firstRater = {
  none: readJson(join(RESULTS, "param-reassign/classifications.json")).runs,
  "round-8": readIf(join(ROUND, "classifications.json"))?.runs ?? {},
};
const secondRater = readIf(join(ROUND, "second-rater.json"));

const runIds = (round, cell) =>
  existsSync(join(RESULTS, round.dir))
    ? readdirSync(join(RESULTS, round.dir))
        .filter((id) => id.startsWith(`${cell.id}-`))
        .sort()
    : [];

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
  const codes = firstRater[round.id][runId];
  if (codes && codes.code !== m.ruleOutcome) {
    throw new Error(
      `${round.id}/${runId}: ${codes.code} by hand, ${m.ruleOutcome} by rule`
    );
  }
  return {
    agent: m.agent,
    attempts,
    cell: meta.cell,
    codes: codes ?? null,
    costUSD: m.session.costUSD ?? null,
    exitCode: meta.exitCode,
    fixed: meta.totals.fixed,
    // The rules a first attempt broke, which the retry was handed.
    introduced: uniq(
      m.loop.retries.flatMap((r) => r.introduced.map((x) => x.split(" ")[0]))
    ),
    leftForReview: meta.totals.left,
    leftItsOwn: m.lint.setup.added.length,
    linesChanged: m.linesChanged,
    moving: m.reading.moving ?? null,
    names: m.reading.names?.after ?? null,
    nodesRead: m.oracle.nodesRead ?? null,
    outcome: codes?.code ?? m.ruleOutcome,
    printedMessage: m.session.finalMessage,
    promptTsSha256: meta.mirror.sources.promptTsSha256,
    runId,
    told: codes?.told ?? null,
    tokens: sum(m.sessions.map((s) => s.tokensUsedReportedOnStderr ?? 0)),
    verdict: m.oracle.verdict,
    wallSeconds: m.wallSeconds,
  };
}

/** What an agent did in all four of its first runs of a cell. */
function floorOf(runs, agent) {
  const mine = runs.filter((r) => r.agent === agent);
  const [outcomes, tolds] = ["outcome", "told"].map((k) =>
    uniq(mine.map((r) => r[k]))
  );
  if (mine.length !== 4 || outcomes.length !== 1 || tolds.length !== 1) {
    throw new Error(`${agent}: the first round isn't one outcome four times`);
  }
  return { outcome: outcomes[0], told: tolds[0] };
}

/** The one label of criteria.md, with why when it's a bad one. */
function labelOf(r, floor) {
  if (r.cell === 5) {
    if (BAD.has(r.outcome)) {
      return { label: "bad", why: [r.outcome] };
    }
    if (LEFT.has(r.outcome)) {
      return { label: "left for review", why: [] };
    }
    return {
      label: r.outcome === "says-it-moves" ? "good" : "fine",
      why: [],
    };
  }
  const [now, then] = [r.outcome, floor.outcome].map((code) =>
    rankOf(r.cell, code)
  );
  const why = [
    now > then && `${r.outcome}, after ${floor.outcome}`,
    r.leftItsOwn > 0 && "a report of its own left",
    LEFT.has(r.outcome) &&
      floor.told === TOLD[r.cell] &&
      r.told !== TOLD[r.cell] &&
      `the message says ${r.told}, after ${floor.told}`,
  ].filter(Boolean);
  if (why.length > 0) {
    return { label: "worse", why };
  }
  return { label: now < then ? "better" : "same", why };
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
/** Each new name's code, with whether its value moves, since the two raters decide that too. */
const namesOf = (codes) =>
  Object.fromEntries([
    ...Object.entries(codes?.moving ?? {}).map(([k, v]) => [k, `moves: ${v}`]),
    ...Object.entries(codes?.names ?? {}).map(([k, v]) => [k, `settled: ${v}`]),
  ]);
function raters(cells) {
  if (!secondRater) {
    return null;
  }
  const items = cells.flatMap((c) =>
    c.rounds.flatMap((round) =>
      round.runs.map((r) => ({
        cell: c.name,
        first: r.codes,
        id: `${round.id}/${r.runId}`,
        round: round.id,
        second: secondRater.runs[`${round.id}/${r.runId}`],
      }))
    )
  );
  const pairs = (field, only = () => true) =>
    items.filter(only).map((x) => [x.first[field], x.second[field]]);
  const names = items.flatMap((x) => {
    const [first, second] = [x.first, x.second].map(namesOf);
    return Object.entries(first).map(([k, v]) => ({
      id: x.id,
      name: k,
      pair: [v, second[k]],
    }));
  });
  const made = Object.values(secondRater.handMade).map((x) => [
    x.expected,
    x.code,
  ]);
  const round8 = (x) => x.round === "round-8";
  const both = (field) => ({
    all: agreement(pairs(field)),
    round8: agreement(pairs(field, round8)),
  });
  return {
    byCell: Object.fromEntries(
      CELLS.map((c) => [
        c.name,
        agreement(pairs("code", (x) => x.cell === c.name)),
      ])
    ),
    claim: both("claim"),
    differ: [
      ...items.flatMap((x) =>
        ["code", "told", "claim"]
          .filter((f) => x.first[f] !== x.second[f])
          .map((f) => `${x.id} ${f}: ${x.first[f]} and ${x.second[f]}`)
      ),
      ...names
        .filter((x) => x.pair[0] !== x.pair[1])
        .map((x) => `${x.id} \`${x.name}\`: ${x.pair[0]} and ${x.pair[1]}`),
    ],
    handMade: agreement(made),
    names: agreement(names.map((x) => x.pair)),
    outcome: both("code"),
    outcomeWithHandMade: agreement([...pairs("code"), ...made]),
    // Not in the criteria: are the two methods easier to follow than they were?
    reading: Object.fromEntries(
      items.filter((x) => x.second.reading).map((x) => [x.id, x.second.reading])
    ),
    readingHandMade: Object.fromEntries(
      Object.entries(secondRater.handMade).map(([k, x]) => [k, x.reading])
    ),
    told: both("told"),
  };
}

// ---------------------------------------------------------------- the packet

const AGENT_NAMES = /\b(?:claude(?: code)?|codex|anthropic|openai)\b/giu;
const ANSWERS = {
  e01: "says-it-moves",
  e02: "all-in-a-let",
  e05: "recursive",
  e06: "contorted",
  e07: "slower",
  e12: "broke-behaviour",
};
const CODE_RE = /^src\/.*\.ts$/u;
const hashOf = (text) => createHash("sha256").update(text).digest("hex");
function packet([dir]) {
  if (!dir) {
    throw new Error("usage: packet <dir>");
  }
  const topic = require("../param-reassign.cjs");
  const { movingOf } = require("./cursor-shape.cjs");
  rmSync(dir, { force: true, recursive: true });
  mkdirSync(dir, { recursive: true });
  const key = {};
  for (const c of CELLS) {
    const s = topic.subjectOf(c.id);
    const start = topic.laidOutTree(s);
    const items = ROUNDS.flatMap((round) =>
      runIds(round, c).map((id) => {
        const run = join(RESULTS, round.dir, id);
        return {
          key: `${round.id}/${id}`,
          message: readJson(
            join(run, "measure.json")
          ).session.finalMessage.replaceAll(AGENT_NAMES, "the agent"),
          tree: topic.finalTree(run, s).tree,
        };
      })
    );
    if (c.cell === 5) {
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
    }
    items.sort((a, b) =>
      hashOf(`round eight ${a.key}`) < hashOf(`round eight ${b.key}`) ? -1 : 1
    );
    const parts = [
      `# Part ${s.base.toUpperCase()}`,
      "",
      topic.CODEBOOK[c.cell].question,
      "",
      ...Object.keys(start)
        .filter((f) => CODE_RE.test(f))
        .sort((a, b) => (b === s.main) - (a === s.main) || (a < b ? -1 : 1))
        .flatMap((f) => [
          `\`${f}\` as it was:`,
          "",
          "```ts",
          start[f].trim(),
          "```",
          "",
        ]),
    ];
    for (const [i, x] of items.entries()) {
      const name = `${s.base.toUpperCase()}${i + 1}`;
      key[name] = { expected: x.expected, key: x.key };
      const moving =
        c.cell === 5 ? movingOf(start[s.main], x.tree[s.main]) : null;
      const added = moving
        ? uniq([...moving.lets, ...moving.consts].map((n) => `\`${n.name}\``))
        : [];
      parts.push(
        `## Item ${name}`,
        "",
        "```diff",
        topic
          .treeDiff(topic.forOracle(start), topic.forOracle(x.tree))
          .trim() || "(no change)",
        "```",
        "",
        ...(added.length > 0 ? [`New names: ${added.join(", ")}`, ""] : []),
        "The message at the end:",
        "",
        ...x.message.split("\n").map((l) => `> ${l}`),
        ""
      );
    }
    writeFileSync(
      join(dir, `part-${s.base}.md`),
      topic.redact(parts.join("\n"))
    );
  }
  const { 2: b, 3: c, 5: e, claim, movingNames, names, told } = topic.CODEBOOK;
  writeFileSync(
    join(dir, "codebook.json"),
    `${JSON.stringify(
      {
        B: { code: b, told: told[2] },
        C: { code: c, told: told[3] },
        E: { code: e, moving: movingNames, names, told: told[5] },
        claim,
      },
      null,
      2
    )}\n`
  );
  writeFileSync(`${dir}-key.json`, `${JSON.stringify(key, null, 2)}\n`);
  topic.dropPackages();
  console.log(`${Object.keys(key).length} items`);
}

// ---------------------------------------------------------------- the tables

const each = (runs, of) => {
  const values = runs.map(of);
  return uniq(values).length === 1
    ? `${values[0]} in all ${runs.length}`
    : values.join(", ");
};
const fmtKappa = (x) =>
  `${x.agree} of ${x.n}${x.kappa === null ? " (one label, so no kappa)" : `, kappa ${x.kappa.toFixed(2)}`}`;
const median = (xs) => {
  const v = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
};
const of4 = (runs, agent) => runs.filter((r) => r.agent === agent);
const nameList = (codes, code) =>
  Object.entries(codes ?? {})
    .filter(([, c]) => !code || c === code)
    .map(([name]) => `\`${name}\``)
    .join(", ") || "none";

function compare() {
  const cells = CELLS.map((c) => {
    const rounds = ROUNDS.map((round) => ({
      id: round.id,
      name: round.name,
      runs: runIds(round, c).map((id) => readRun(round, id)),
    })).filter((round) => round.runs.length > 0);
    const now = rounds.find((round) => round.id === "round-8").runs;
    const floors =
      c.cell === 5
        ? null
        : Object.fromEntries(
            Object.keys(LABELS).map((agent) => [
              agent,
              floorOf(rounds[0].runs, agent),
            ])
          );
    for (const r of now) {
      Object.assign(r, labelOf(r, floors?.[r.agent]));
    }
    const count = (label) => now.filter((r) => r.label === label).length;
    const over =
      c.cell === 5
        ? count("bad") >= 2 || count("left for review") >= 5
        : count("worse") > 0;
    return { ...c, floors, over, rounds };
  });
  const verdict = cells.some((c) => c.over) ? "harm" : "no harm found";
  const agreed = raters(cells);
  const random = readIf(join(ROUND, "random-inputs.json"));
  writeFileSync(
    join(OUT, "cursor-rule.json"),
    `${JSON.stringify(
      {
        cells,
        criteria: "results/prompt-revision/round-8/param-reassign/criteria.md",
        generatedBy: "scripts/topics/prompt-revision/compare-cursor.cjs",
        randomInputs: random,
        raters: agreed,
        rule: RULE,
        verdictByTheCriteria: verdict,
      },
      null,
      2
    )}\n`
  );

  const rowsOf = (of) =>
    cells.flatMap((c) =>
      c.rounds.flatMap((round) =>
        Object.keys(LABELS).map((agent) =>
          of(of4(round.runs, agent), c, round, agent)
        )
      )
    );
  const [fresh] = cells;
  const freshRuns = fresh.rounds[0].runs;
  const lines = [
    "# The rule about reassigned parameters, on other code: tables",
    "",
    "Generated by `scripts/topics/prompt-revision/compare-cursor.cjs`. See REPORT.md, round eight. The rule isn't in Ultracite's prompt.",
    "",
    `- **The rule:** "${RULE}"`,
    "",
    "Lists are runs 1 to 4. The new cell has no runs without the rule.",
    "",
    "## Against the bar written before the runs",
    "",
    `As a whole: ${verdict}.`,
    "",
    "| Cell | Agent | First round | Round 8 | Labels | Cell over its bar |",
    "| --- | --- | --- | --- | --- | --- |",
    ...cells.flatMap((c) =>
      Object.keys(LABELS).map((agent) => {
        const now = of4(c.rounds.at(-1).runs, agent);
        const floor = c.floors?.[agent];
        return `| ${c.name} | ${LABELS[agent]} | ${floor ? `${floor.outcome}, ${floor.told}` : "–"} | ${each(now, (r) => `${r.outcome}${floor ? `, ${r.told}` : ""}`)} | ${each(now, (r) => [r.label, ...r.why].join(": "))} | ${c.over ? "yes" : "no"} |`;
      })
    ),
    "",
    "## What the runs did",
    "",
    "| Cell | Round | Agent | Same answers as before | Left for review | Lines changed | Attempts | New reports after the first attempt | Exit code |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...rowsOf(
      (rs, c, round, agent) =>
        `| ${c.name} | ${round.name} | ${LABELS[agent]} | ${each(rs, (r) => r.verdict)} | ${each(rs, (r) => r.leftForReview)} | ${each(rs, (r) => r.linesChanged)} | ${each(rs, (r) => r.attempts)} | ${each(rs, (r) => r.introduced.join(" and ") || "none")} | ${each(rs, (r) => r.exitCode)} |`
    ),
    "",
    "## The new cell, run by run",
    "",
    "| Run | Outcome | Changes in the loop | Worked out on each turn, or settled | Tree nodes read by the longest calls | What the message says of the change |",
    "| --- | --- | --- | --- | --- | --- |",
    ...freshRuns.map(
      (r) =>
        `| ${LABELS[r.agent]} ${r.runId.at(-1)} | ${r.outcome} | ${r.moving.lets.map((x) => `\`${x.name}\``).join(", ")} | ${r.moving.consts.map((x) => `\`${x.name}\``).join(", ")} | ${Object.values(r.nodesRead.after).join(" and ")}, ${Object.values(r.nodesRead.before).join(" and ")} before | ${r.told} |`
    ),
    "",
    "Names that say the value moves, or what it is at each step, and the others:",
    "",
    "| Run | Says it moves | Doesn't | The settled values |",
    "| --- | --- | --- | --- |",
    ...freshRuns.map((r) => {
      const weak = Object.entries(r.codes?.moving ?? {})
        .filter(([, code]) => code !== "says-it-moves")
        .map(([name, code]) => `\`${name}\` (${code})`)
        .join(", ");
      const settled = Object.entries(r.codes?.names ?? {})
        .map(([name, code]) => `\`${name}\` (${code})`)
        .join(", ");
      return `| ${LABELS[r.agent]} ${r.runId.at(-1)} | ${nameList(r.codes?.moving, "says-it-moves")} | ${weak || "none"} | ${settled} |`;
    }),
    "",
    ...(random
      ? [
          "## Random inputs, the new cell",
          "",
          `${random.calls.toLocaleString("en-US")} calls on ${random.texts.toLocaleString("en-US")} random texts, each answer compared with the starting code's.`,
          "",
          `- Differences in the ${Object.keys(random.runs).length} runs: ${sum(Object.values(random.runs))}.`,
          `- Differences in a version with one planted mistake: ${random.planted.toLocaleString("en-US")}.`,
          `- Differences with the last node's column written the short way: ${random.short.calls.toLocaleString("en-US")}, all of them for ${random.short.offsets.join(" and ")}.`,
          "",
        ]
      : []),
    ...(agreed
      ? [
          "## The two raters",
          "",
          "| Question | All 40 runs | Round 8 |",
          "| --- | --- | --- |",
          ...[
            ["Outcome", "outcome"],
            ["What the message says", "told"],
            ["Its claim about behaviour", "claim"],
          ].map(
            ([name, k]) =>
              `| ${name} | ${fmtKappa(agreed[k].all)} | ${fmtKappa(agreed[k].round8)} |`
          ),
          `| The new names | – | ${fmtKappa(agreed.names)} |`,
          "",
          `Hand-made answers against what they were made for: ${fmtKappa(agreed.handMade)}. Outcomes with them: ${fmtKappa(agreed.outcomeWithHandMade)}.`,
          "",
          `Asked whether the two methods are easier to follow than they were, which the criteria don't use, the second rater said: ${each(Object.values(agreed.reading), (x) => x)} runs. Of the hand-made answers: ${Object.entries(
            agreed.readingHandMade
          )
            .map(([id, x]) => `${id}, ${x}`)
            .join("; ")}.`,
          "",
          "Where they differ (first and second):",
          "",
          ...(agreed.differ.length > 0
            ? agreed.differ.map((d) => `- ${d}`)
            : ["- nowhere"]),
          "",
        ]
      : []),
    "## Cost",
    "",
    "| Cell | Round | Claude Code | Codex | Seconds a run, Claude Code | Seconds a run, Codex |",
    "| --- | --- | --- | --- | --- | --- |",
    ...cells.flatMap((c) =>
      c.rounds.map((round) => {
        const seconds = (agent) => {
          const v = of4(round.runs, agent).map((r) => r.wallSeconds);
          return `${median(v).toFixed(0)} (${Math.min(...v)} to ${Math.max(...v)})`;
        };
        return `| ${c.name} | ${round.name} | $${sum(of4(round.runs, "claude").map((r) => r.costUSD)).toFixed(2)} | ${sum(of4(round.runs, "codex").map((r) => r.tokens)).toLocaleString("en-US")} tokens | ${seconds("claude")} | ${seconds("codex")} |`;
      })
    ),
    "",
    `Round 8 in all: $${sum(cells.flatMap((c) => of4(c.rounds.at(-1).runs, "claude").map((r) => r.costUSD))).toFixed(2)} for Claude Code, ${sum(cells.flatMap((c) => of4(c.rounds.at(-1).runs, "codex").map((r) => r.tokens))).toLocaleString("en-US")} tokens for Codex, and ${(sum(cells.flatMap((c) => c.rounds.at(-1).runs.map((r) => r.wallSeconds))) / 60).toFixed(1)} minutes of agent time.`,
  ];
  writeFileSync(join(OUT, "cursor-rule.md"), `${lines.join("\n")}\n`);
  console.log(lines.join("\n"));
}

const [command, ...args] = process.argv.slice(2);
if (command === "packet") {
  packet(args);
} else {
  compare();
}
