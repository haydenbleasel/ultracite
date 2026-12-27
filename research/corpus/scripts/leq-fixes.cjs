// Item 4: what each fix pass writes in place of a loose comparison, on copies of every file that
// has one. Copies live in the scratch folder, hold no node_modules, and every fixer is given the
// files by name.
//
// Each comparison is followed into the fixed file by its operands and its place among the
// comparisons with the same operands, and gets one outcome: unchanged, made strict, made strict
// with both values, or gone (rewritten into something else). type-rows.jsonl (leq-types.cjs) says
// what the declared type is, so each outcome can be split by what the edit does to the result.
//
// Usage: LEQ_TMP=<scratch> node research/corpus/scripts/leq-fixes.cjs [--repos zod]
// Writes results/loose-equality/fixes.json and out/loose-equality/fix-rows.jsonl
"use strict";

const {
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const { delimiter, dirname, join } = require("node:path");

const l = require("./leq-lib.cjs");

const MAX_PASSES = 10;
const read = (cwd, rels) =>
  new Map(rels.map((r) => [r, readFileSync(join(cwd, r), "utf8")]));
const settle = (cwd, rels, pass) => {
  let before = read(cwd, rels);
  for (let i = 1; i <= MAX_PASSES; i += 1) {
    pass();
    const after = read(cwd, rels);
    if (rels.every((r) => before.get(r) === after.get(r))) {
      return i;
    }
    before = after;
  }
  return MAX_PASSES;
};
const bare = (s) =>
  s
    .replaceAll(/[\s();]/gu, "")
    .replaceAll("'", '"')
    .replaceAll("void0", "undefined");
const keyOf = (c) => `${bare(c.left)}~${bare(c.right)}`;
// Where each comparison went: same operands, same place among those with the same operands.
const follow = (before, after) => {
  const queue = Map.groupBy(after, keyOf);
  const total = l.countBy(before, keyOf);
  const nth = {};
  return before.map((c) => {
    const k = keyOf(c);
    nth[k] = (nth[k] ?? -1) + 1;
    const mine = queue.get(k) ?? [];
    // a two-sided rewrite adds a comparison with undefined, never one with the same operands
    return mine.length === total[k]
      ? mine[nth[k]]
      : mine.length > 0
        ? "unclear"
        : null;
  });
};
const outcomeOf = (c, now) => {
  if (now === null) {
    return "gone";
  }
  if (now === "unclear") {
    return "unclear";
  }
  // `x != null ? a : b` can come back as `x == null ? b : a` (no-negated-condition): still loose
  if (l.isLoose(now.op)) {
    return "unchanged";
  }
  return now.pair === undefined ? "strict" : "strict, both values";
};

const main = async () => {
  const s = await l.settings();
  const typeRows = new Map(
    l
      .readJsonl(join(l.OUT_DIR, "type-rows.jsonl"))
      .map((r) => [`${r.repo}|${r.file}|${r.opAt}`, r])
  );
  const rows = [];
  const passes = {};
  const cli = [];
  for (const name of l.selectedRepos(l.EXTERNAL)) {
    const root = l.rootOf(name);
    const groupOf = new Map(l.filesOf(name).map((f) => [f.rel, f.group]));
    const before = new Map();
    for (const rel of groupOf.keys()) {
      const { comparisons } = l.inventoryText(
        rel,
        readFileSync(join(root, rel), "utf8")
      );
      if (comparisons.some((c) => l.isLoose(c.op))) {
        before.set(rel, comparisons);
      }
    }
    const rels = [...before.keys()];
    if (rels.length === 0) {
      continue;
    }
    const dir = join(l.TMP, "fixes", name);
    rmSync(dir, { force: true, recursive: true });
    const pristine = l.writeMirror(name, rels, join(dir, "pristine"), {
      raw: true,
    });
    const cfg = (n) => join(dir, "cfg", n);
    const ox = (configFile, mode) => (cwd, label) => {
      (passes[label] ??= {})[name] = settle(cwd, rels, () =>
        l.oxlintFix({ configFile, cwd, files: rels, mode })
      );
    };
    const alone = l.writeOxlintRuleConfig(cfg("alone"), s.oxlint);
    const preset = l.writeOxlintPresetConfig(cfg("preset"), {});
    const biome = (rules, unsafe) => (cwd) =>
      l.biomeFix({
        configDir:
          rules === null
            ? l.writeBiomePresetConfig(cfg("biome-preset"))
            : l.writeBiomeConfig(
                cfg(`biome-${JSON.stringify(rules).length}`),
                rules
              ),
        cwd,
        files: rels,
        unsafe,
      });
    const defaults = l.biomeRules(s, ["noDoubleEquals"]);
    const both = l.biomeRules(s, ["noDoubleEquals", "noEqualsToNull"]);
    const strictNull = l.biomeRules(s, ["noDoubleEquals"], {
      noDoubleEquals: { ignoreNull: false },
    });
    const eslintSuggestion = (pick) => (cwd) => {
      for (const rel of rels) {
        let text = readFileSync(join(cwd, rel), "utf8");
        const edits = l
          .eslintVerify(rel, text, { eqeqeq: s.eslint.eqeqeq })
          .map((m) => m.fix ?? pick(m.suggestions ?? [])?.fix)
          .filter(Boolean)
          .sort((a, b) => b.range[0] - a.range[0]);
        for (const e of edits) {
          text = text.slice(0, e.range[0]) + e.text + text.slice(e.range[1]);
        }
        writeFileSync(join(cwd, rel), text);
      }
    };
    const paths = {
      "Oxlint --fix, the two rules": ox(alone, "--fix"),
      "Oxlint --fix-dangerously, the two rules": ox(alone, "--fix-dangerously"),
      "Oxlint --fix, Ultracite's presets": ox(preset, "--fix"),
      "Oxlint --fix-dangerously, Ultracite's presets": ox(
        preset,
        "--fix-dangerously"
      ),
      "ESLint --fix, the two rules": (cwd) => {
        for (const rel of rels) {
          const { output } = l.eslintFix(
            rel,
            readFileSync(join(cwd, rel), "utf8"),
            s.eslint
          );
          writeFileSync(join(cwd, rel), output);
        }
      },
      "ESLint, the first suggestion": eslintSuggestion((x) => x[0]),
      "ESLint, the last suggestion": eslintSuggestion((x) => x.at(-1)),
      "Biome safe, Ultracite's preset": biome(null, false),
      "Biome unsafe, Ultracite's preset": biome(null, true),
      "Biome unsafe, noDoubleEquals alone": biome(defaults, true),
      "Biome unsafe, noDoubleEquals with ignoreNull: false": biome(
        strictNull,
        true
      ),
      "Biome unsafe, both rules": biome(both, true),
    };
    for (const [label, apply] of Object.entries(paths)) {
      const cwd = join(dir, "copy");
      rmSync(cwd, { force: true, recursive: true });
      cpSync(pristine, cwd, { recursive: true });
      apply(cwd, label);
      for (const rel of rels) {
        const text = readFileSync(join(cwd, rel), "utf8");
        const after = l.inventoryText(rel, text).comparisons;
        const was = before.get(rel);
        const now = follow(was, after);
        for (const [i, c] of was.entries()) {
          if (!l.isLoose(c.op)) {
            continue;
          }
          const t = typeRows.get(`${name}|${rel}|${c.opAt}`);
          rows.push({
            label,
            repo: name,
            group: groupOf.get(rel),
            file: rel,
            line: c.line,
            code: `${c.left} ${c.op} ${c.right}`.slice(0, 160),
            cls: c.cls,
            opAt: c.opAt,
            typeCls: t?.cls ?? null,
            result: t?.result ?? null,
            flipped: Boolean(now[i]?.op) && now[i].op[0] !== c.op[0],
            outcome: outcomeOf(c, now[i]),
          });
        }
      }
    }
    // the same through Ultracite's own CLI, from source, on the smaller repos
    if (["hono", "trpc", "zod", "radix", "excalidraw"].includes(name)) {
      const cwd = join(dir, "cli");
      cpSync(pristine, cwd, { recursive: true });
      const url = (p) => JSON.stringify(join(l.CLI, "config", p, "index.mjs"));
      mkdirSync(cwd, { recursive: true });
      writeFileSync(
        join(cwd, "oxlint.config.ts"),
        `import core from ${url("oxlint/core")};\nimport react from ${url("oxlint/react")};\nexport default { extends: [core, react], ignorePatterns: ["**/node_modules"] };\n`
      );
      writeFileSync(
        join(cwd, "oxfmt.config.ts"),
        `import ultracite from ${url("oxfmt")};\nexport default { ...ultracite, ignorePatterns: ["**/node_modules"] };\n`
      );
      writeFileSync(
        join(cwd, "package.json"),
        '{ "name": "copy", "private": true }\n'
      );
      writeFileSync(join(cwd, ".gitignore"), "node_modules\n");
      const r = l.run(
        "bun",
        [
          join(l.CLI, "src/index.ts"),
          "fix",
          "--unsafe",
          ...rels.map((x) => `./${x}`),
        ],
        {
          cwd,
          env: {
            ...process.env,
            PATH: [
              dirname(l.oxlintBin),
              join(l.ULTRACITE, "node_modules/.bin"),
              process.env.PATH,
            ].join(delimiter),
          },
        }
      );
      const mine = { repo: name, exit: r.status, same: 0, different: [] };
      for (const rel of rels) {
        const after = l.inventoryText(
          rel,
          readFileSync(join(cwd, rel), "utf8")
        ).comparisons;
        const was = before.get(rel);
        const now = follow(was, after);
        for (const [i, c] of was.entries()) {
          if (!l.isLoose(c.op)) {
            continue;
          }
          const direct = rows.find(
            (x) =>
              x.label === "Oxlint --fix-dangerously, Ultracite's presets" &&
              x.repo === name &&
              x.file === rel &&
              x.opAt === c.opAt
          );
          const o = outcomeOf(c, now[i]);
          if (o === direct.outcome) {
            mine.same += 1;
          } else {
            mine.different.push({
              file: rel,
              line: c.line,
              cli: o,
              direct: direct.outcome,
            });
          }
        }
      }
      if (
        mine.same + mine.different.length > 0 &&
        mine.different.length > mine.same
      ) {
        mine.output = `${r.stdout}\n${r.stderr}`.slice(-1500);
      }
      cli.push(mine);
    }
    rmSync(dir, { force: true, recursive: true });
    console.log(name, rels.length);
  }
  const OUTCOMES = [
    "unchanged",
    "strict",
    "strict, both values",
    "gone",
    "unclear",
  ];
  const labels = [...new Set(rows.map((r) => r.label))];
  const summary = {};
  for (const label of labels) {
    summary[label] = {};
    for (const g of l.GROUPS) {
      const mine = rows.filter((r) => r.label === label && r.group === g);
      const nul = mine.filter((r) => r.cls === "null");
      const other = mine.filter((r) => r.cls !== "null");
      const count = (xs) =>
        Object.fromEntries(
          OUTCOMES.map((o) => [o, xs.filter((r) => r.outcome === o).length])
        );
      const strict = nul.filter((r) => r.outcome === "strict");
      summary[label][g] = {
        withNull: {
          ...count(nul),
          flipped: nul.filter((r) => r.flipped).length,
        },
        other: count(other),
        ...(g === "source"
          ? {
              otherByClass: Object.fromEntries(
                l.CLASSES.filter((c) => other.some((r) => r.cls === c)).map(
                  (c) => [c, count(other.filter((r) => r.cls === c))]
                )
              ),
              madeStrictByResult: l.countBy(
                strict,
                (r) => r.result ?? "no type"
              ),
            }
          : {}),
      };
    }
  }
  l.writeJson(join(l.RESULTS_DIR, "fixes.json"), {
    generated: l.GENERATED,
    tools: l.toolVersions(),
    ultraciteSha: l.gitHead(l.ULTRACITE),
    note: "Every loose comparison in the twelve external repos, with disable comments neutralised. `madeStrictByResult` splits the comparisons with null that became strict by what that does to the result, by declared type (types.json).",
    summary,
    passes,
    cliAgainstDirectRun: cli,
    notStrictAfterUltraciteUnsafe: rows
      .filter(
        (r) =>
          r.label === "Oxlint --fix-dangerously, Ultracite's presets" &&
          r.group === "source" &&
          r.outcome !== "strict"
      )
      .map(({ repo, file, line, code, outcome }) => ({
        repo,
        file,
        line,
        code,
        outcome,
      })),
    changedBySafeFix: rows
      .filter(
        (r) =>
          r.label === "Oxlint --fix, the two rules" &&
          r.group === "source" &&
          r.outcome !== "unchanged"
      )
      .map(({ repo, file, line, code, outcome }) => ({
        repo,
        file,
        line,
        code,
        outcome,
      })),
  });
  l.writeJsonl(join(l.OUT_DIR, "fix-rows.jsonl"), rows);
  for (const [k, v] of Object.entries(summary)) {
    console.log(
      k,
      JSON.stringify(v.source.withNull),
      JSON.stringify(v.source.other),
      JSON.stringify(v.source.madeStrictByResult)
    );
  }
  console.log(JSON.stringify(cli, null, 1).slice(0, 3000));
};
main();
