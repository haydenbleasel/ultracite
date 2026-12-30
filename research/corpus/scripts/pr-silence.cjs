// The second half of item 10: ways to clear a report, from the smallest edit up. For each one, is the
// report gone at the default and with property checks on, in each linter; does the caller's object
// still change; does the function return the same thing; and how many places still give a parameter
// or a variable a new value?
// Usage: PR_TMP=<scratch> node research/corpus/scripts/pr-silence.cjs [--print]
// Writes results/param-reassign/silence.json
"use strict";

const { join } = require("node:path");

const l = require("./pr-lib.cjs");
const { NAME, lintAll } = require("./pr-presets.cjs");

const { ts } = l;
const GROUPS = require(join(l.CALIBRATION_DIR, "cases", "edits.cjs"));
// rules about the names and shape of these test files, not about the edit
const OF_THE_FILE = new Set([
  "func-style",
  "unicorn/filename-case",
  "useFilenamingConvention",
]);
const LINTERS = ["oxlint", "eslint", "biome"];
const tokens = (text) => text.match(/\w+|[^\s\w]/gu) ?? [];
// How many tokens an edit adds and removes (a longest common subsequence).
const distance = (a, b) => {
  const x = tokens(a);
  const y = tokens(b);
  let prev = new Array(y.length + 1).fill(0);
  for (const t of x) {
    const row = [0];
    y.forEach((u, j) => {
      row.push(t === u ? prev[j] + 1 : Math.max(prev[j + 1], row[j]));
    });
    prev = row;
  }
  return x.length + y.length - 2 * prev.at(-1);
};
const run = (text, makeArgs) => {
  const js = ts.transpileModule(text, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2023,
    },
  }).outputText;
  const mod = { exports: {} };
  new Function("module", "exports", js)(mod, mod.exports);
  const args = makeArgs();
  const before = JSON.stringify(args);
  const [f] = Object.values(mod.exports);
  const result = JSON.stringify(f(...args));
  return { result, tells: JSON.stringify(args) !== before };
};
(async () => {
  const slug = (s) => s.replaceAll(/\W+/gu, "-");
  const texts = new Map();
  const all = [];
  for (const [group, g] of Object.entries(GROUPS)) {
    for (const [edit, code] of [
      ["as written", g.original],
      ...Object.entries(g.edits),
    ]) {
      const rel = `${slug(group)}-${slug(edit)}.ts`.toLowerCase();
      texts.set(rel, `${code}\n`);
      all.push({ code, edit, g, group, rel });
    }
  }
  const rows = await lintAll("silence", texts, { names: true });
  const out = all.map(({ code, edit, g, group, rel }) => {
    const { checker, sf } = l.namesOnly(rel, `${code}\n`);
    const inv = l.inventoryFile(checker, sf, {});
    const ran = run(code, g.args);
    const original = run(g.original, g.args);
    const mine = rows.filter((r) => r.file === rel);
    const n = (linter, set) =>
      mine.filter(
        (r) => r.linter === linter && r.set === set && r.rule === NAME[linter]
      ).length;
    return {
      group,
      edit,
      reportedBefore: g.reported,
      tokensChanged: distance(g.original, code),
      reports: Object.fromEntries(
        LINTERS.map((x) => [
          x,
          {
            default: n(x, "default"),
            props: n(x, "props"),
            ...(x === "biome"
              ? {}
              : { "props, Airbnb's names": n(x, "props, Airbnb's names") }),
            otherPresetRules: [
              ...new Set(
                mine
                  .filter(
                    (r) =>
                      r.linter === x &&
                      r.set === "presets" &&
                      r.rule !== NAME[x] &&
                      !OF_THE_FILE.has(r.rule)
                  )
                  .map((r) => r.rule)
              ),
            ],
          },
        ])
      ),
      callerCanTell: ran.tells,
      callerCouldTellBefore: original.tells,
      sameResult: ran.result === original.result,
      reassigned: {
        parameters: inv.events.filter((e) => e.kind === "reassign").length,
        variables: inv.locals.reduce(
          (s, v) =>
            s + (v.start === "none" ? 0 : (v.writes?.length ?? v.writes ?? 0)),
          0
        ),
      },
      code,
    };
  });
  l.writeJson(join(l.RESULTS_DIR, "silence.json"), {
    generated: l.GENERATED,
    tools: l.toolVersions(),
    how: "tokensChanged counts the tokens an edit adds and removes. reassigned counts the places that give a parameter, or a variable that already has a value, a new one.",
    edits: out,
  });
  if (l.flag("print")) {
    for (const r of out) {
      console.log(
        r.group.padEnd(26),
        r.edit.padEnd(40),
        String(r.tokensChanged).padStart(3),
        LINTERS.map(
          (x) =>
            `${r.reports[x].default}/${r.reports[x].props}/${r.reports[x]["props, Airbnb's names"] ?? "-"}`
        ).join(" "),
        r.callerCanTell ? "TELLS" : "-----",
        r.sameResult ? "same" : "DIFF",
        JSON.stringify(r.reassigned),
        LINTERS.map((x) => r.reports[x].otherPresetRules.join(",")).join(" | ")
      );
    }
  }
})();
