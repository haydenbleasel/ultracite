// Item 3: how often the reports are right, by reading. Draws a stratified random sample of the
// Oxlint reports on Vitest and Jest files, prints it for a reader, and scores the labels.
//
// Usage: node research/corpus/scripts/ta-sample.cjs --draw
//        node research/corpus/scripts/ta-sample.cjs --show <rule> [--from 1 --to 20] [--blind]
//        node research/corpus/scripts/ta-sample.cjs --second   (the second rater's worksheet)
//        node research/corpus/scripts/ta-sample.cjs            (scores, writes reading.json)
// The draw is out/test-assertions/sample.json; the codebook, labels-reports.json and
// labels-second-rater.json in results/test-assertions are hand inputs.
"use strict";

const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./ta-lib.cjs");

const SEED = 20261229;
const SAMPLE = join(l.RESULTS_DIR, "sample.json");
const native = (r) => r.runner === "vitest" || r.runner === "jest";

const strataOf = {
  "expect-expect": {
    size: {
      "asserts by name": 16,
      empty: 10,
      "has one": 6,
      helper: 32,
      "helper not in the checkout": 12,
      "no check found": 24,
      "says it shouldn't throw": 8,
      "throwing query": 13,
      type: 11,
    },
    of: (r) =>
      r.no === "helper throws"
        ? "no check found"
        : r.no === "opaque"
          ? "has one"
          : (r.no ?? "has one"),
  },
  "no-conditional-expect": {
    size: { "next.js": 18, other: 16, "react-aria": 7, vscode: 9, zod: 12 },
    of: (r) =>
      ["next.js", "zod", "vscode", "react-aria"].includes(r.repo)
        ? r.repo
        : "other",
  },
  "no-disabled-tests": {
    size: { "next.js": 20, other: 12, vscode: 8 },
    of: (r) => (["next.js", "vscode"].includes(r.repo) ? r.repo : "other"),
  },
  "no-standalone-expect": {
    size: { "next.js": 10, other: 10, "supabase pg-meta": 8, vite: 12 },
    of: (r) =>
      r.repo === "supabase" && r.file.startsWith("packages/pg-meta/")
        ? "supabase pg-meta"
        : ["next.js", "vite"].includes(r.repo)
          ? r.repo
          : "other",
  },
  "valid-expect": {
    size: { args: 7, async: 7, "no matcher": 14, "not called": 8, modifier: 7 },
    of: (r) =>
      /at most/u.test(r.message)
        ? "args"
        : /await/u.test(r.message)
          ? "async"
          : /corresponding matcher/u.test(r.message)
            ? "no matcher"
            : /must be called/u.test(r.message)
              ? "not called"
              : "modifier",
  },
};
const RULES = Object.keys(strataOf);

const draw = () => {
  const reports = l.EXTERNAL.flatMap((r) =>
    l.readJsonl(join(l.OUT_DIR, `reports.${r}.jsonl`))
  ).filter((r) => r.linter === "oxlint" && native(r));
  const out = [];
  const strata = {};
  for (const rule of RULES) {
    const s = strataOf[rule];
    const mine = reports.filter((r) => r.rule === rule);
    strata[rule] = {};
    for (const [name, n] of Object.entries(s.size)) {
      const pool = mine
        .filter((r) => s.of(r) === name)
        .sort(
          (a, b) =>
            (`${a.repo}${a.file}` < `${b.repo}${b.file}` ? -1 : 1) ||
            a.at - b.at
        );
      const pick = l.shuffle(pool, SEED).slice(0, n);
      strata[rule][name] = { drawn: pick.length, of: pool.length };
      for (const r of pick) {
        out.push({
          rule,
          stratum: name,
          repo: r.repo,
          file: r.file,
          line: r.line,
          at: r.at,
          test: r.test,
          message: r.message,
        });
      }
    }
  }
  // one order for each rule, so a reader can't tell the strata apart
  const ordered = RULES.flatMap((rule) =>
    l
      .shuffle(
        out.filter((r) => r.rule === rule),
        SEED + 1
      )
      .map((r, i) => ({ id: `${rule}#${i + 1}`, ...r }))
  );
  l.writeJson(SAMPLE, { seed: SEED, strata, rows: ordered });
  console.log(JSON.stringify(strata, null, 1));
};

// ── what a reader sees ─────────────────────────────────────────────────
const cut = (s, n) =>
  s.length > n ? `${s.slice(0, n)}\n… (${s.length - n} more characters)` : s;
const helperText = (sf, text, names) => {
  const out = [];
  const visit = (n) => {
    const name =
      l.ts.isFunctionDeclaration(n) && n.name
        ? n.name.text
        : l.ts.isVariableDeclaration(n) && l.ts.isIdentifier(n.name)
          ? n.name.text
          : l.ts.isMethodDeclaration(n)
            ? n.name.getText(sf)
            : null;
    if (name && names.has(name)) {
      out.push(cut(text.slice(n.getStart(sf), n.end), 600));
      names.delete(name);
    }
    l.ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
};
const show = (rule, from, to) => {
  const { rows } = l.readJson(SAMPLE);
  print(rows.filter((x) => x.rule === rule).slice(from - 1, to));
};
// The second rater's share: a seeded subset, in one worksheet.
const SECOND = {
  "expect-expect": 36,
  "no-conditional-expect": 20,
  "no-disabled-tests": 10,
  "no-standalone-expect": 8,
  "valid-expect": 14,
};
const showSecond = () => {
  const { rows } = l.readJson(SAMPLE);
  print(
    RULES.flatMap((rule) =>
      l
        .shuffle(
          rows.filter((x) => x.rule === rule),
          SEED + 2
        )
        .slice(0, SECOND[rule])
    )
  );
};
const print = (some) => {
  const tests = new Map();
  for (const r of some) {
    const { rule } = r;
    const text = readFileSync(join(l.rootOf(r.repo), r.file), "utf8");
    if (!tests.has(r.repo)) {
      tests.set(
        r.repo,
        new Map(
          l
            .readJsonl(join(l.OUT_DIR, `tests.${r.repo}.jsonl`))
            .map((t) => [`${t.file}|${t.start}`, t])
        )
      );
    }
    const t = tests.get(r.repo).get(`${r.file}|${r.test}`);
    console.log(
      `\n######## ${r.id}  ${r.repo}/${r.file}:${r.line}  [${r.message}]`
    );
    if (rule === "no-disabled-tests") {
      const lines = text.split("\n");
      console.log(lines.slice(Math.max(0, r.line - 7), r.line + 6).join("\n"));
      continue;
    }
    const sf = l.parse(r.file, text);
    if (t) {
      const body = text.slice(t.start, t.end);
      const at = r.at - t.start;
      const limit = rule === "expect-expect" ? 1100 : 1500;
      const start =
        body.length <= limit || at < limit * 0.7
          ? 0
          : at - Math.floor(limit * 0.55);
      if (start > 0) {
        console.log(cut(body, 160));
        console.log("… … …");
      }
      const part = body.slice(start, start + limit);
      const mark = at - start;
      console.log(
        rule === "expect-expect"
          ? cut(body, limit)
          : `${part.slice(0, mark)}⟦HERE⟧${part.slice(mark)}${body.length > start + limit ? "\n…" : ""}`
      );
      const names = new Set(
        [...body.matchAll(/\b([a-zA-Z_$][\w$]*)\s*(?:<[^>()]*>)?\(/gu)]
          .map((m) => m[1])
          .filter(
            (x) =>
              !/^(?:expect|it|test|describe|async|function|if|for|await|toBe|toEqual|render)$/u.test(
                x
              )
          )
      );
      const helpers = helperText(sf, text, names).slice(0, 3);
      if (rule !== "valid-expect" && helpers.length > 0) {
        console.log("---- defined in the same file:");
        for (const h of helpers) {
          console.log(h);
        }
      }
    } else {
      console.log(
        `${text.slice(Math.max(0, r.at - 500), r.at)}⟦HERE⟧${text.slice(r.at, r.at + 700)}`
      );
    }
  }
};

// ── scores ─────────────────────────────────────────────────────────────
const wilson = (k, n) => {
  if (n === 0) {
    return null;
  }
  const z = 1.96;
  const p = k / n;
  const d = 1 + (z * z) / n;
  const c = p + (z * z) / (2 * n);
  const h = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [l.pct(c - h, d), l.pct(c + h, d)];
};
const kappa = (pairs) => {
  const n = pairs.length;
  const cats = [...new Set(pairs.flat())];
  const agree = pairs.filter(([a, b]) => a === b).length / n;
  const chance = l.sum(
    cats,
    (c) =>
      (pairs.filter(([a]) => a === c).length / n) *
      (pairs.filter(([, b]) => b === c).length / n)
  );
  return {
    n,
    agreement: l.pct(agree, 1),
    kappa:
      chance === 1
        ? null
        : Math.round(((agree - chance) / (1 - chance)) * 100) / 100,
  };
};
const score = () => {
  const { rows, strata } = l.readJson(SAMPLE);
  const labels = l.readJson(join(l.RESULTS_DIR, "labels-reports.json"));
  const second = l.readJson(join(l.RESULTS_DIR, "labels-second-rater.json"));
  const settled = l.readJson(join(l.RESULTS_DIR, "labels-settled.json"), {});
  const final = (id) => settled[id]?.label ?? labels[id]?.label;
  const out = { generated: l.GENERATED, seed: SEED, rules: {} };
  for (const rule of RULES) {
    const mine = rows.filter((r) => r.rule === rule);
    const missing = mine.filter((r) => !final(r.id));
    if (missing.length > 0) {
      throw new Error(`no label for ${missing.map((r) => r.id).join(", ")}`);
    }
    const total = l.sum(Object.values(strata[rule]), (s) => s.of);
    const cats = l.countBy(mine, (r) => final(r.id));
    const weighted = {};
    for (const c of Object.keys(cats)) {
      weighted[c] = l.sum(Object.entries(strata[rule]), ([name, s]) => {
        const inIt = mine.filter((r) => r.stratum === name);
        return inIt.length === 0
          ? 0
          : (inIt.filter((r) => final(r.id) === c).length / inIt.length) * s.of;
      });
    }
    const pairs = mine
      .filter((r) => second?.[r.id])
      .map((r) => [labels[r.id].label, second[r.id].label]);
    out.rules[rule] = {
      reports: total,
      read: mine.length,
      labels: cats,
      weightedShare: Object.fromEntries(
        Object.entries(weighted)
          .sort((a, b) => b[1] - a[1])
          .map(([c, w]) => [c, l.pct(w, total)])
      ),
      byStratum: Object.fromEntries(
        Object.entries(strata[rule]).map(([name, s]) => [
          name,
          {
            ...s,
            labels: l.countBy(
              mine.filter((r) => r.stratum === name),
              (r) => final(r.id)
            ),
          },
        ])
      ),
      unweighted: Object.fromEntries(
        Object.entries(cats).map(([c, n]) => [
          c,
          { n, share: l.pct(n, mine.length), ci: wilson(n, mine.length) },
        ])
      ),
      secondRater: pairs.length > 0 ? kappa(pairs) : null,
      disagreements: mine
        .filter(
          (r) => second?.[r.id] && second[r.id].label !== labels[r.id].label
        )
        .map((r) => ({
          id: r.id,
          first: labels[r.id].label,
          second: second[r.id].label,
          settled: final(r.id),
          why: settled[r.id]?.why,
        })),
    };
  }
  const allPairs = rows
    .filter((r) => second?.[r.id])
    .map((r) => [
      `${r.rule}:${labels[r.id].label}`,
      `${r.rule}:${second[r.id].label}`,
    ]);
  out.secondRater = allPairs.length > 0 ? kappa(allPairs) : null;
  out.rows = rows.map((r) => ({
    id: r.id,
    stratum: r.stratum,
    label: final(r.id),
    note: labels[r.id].note,
    link: l.permalink(r.repo, r.file, r.line),
  }));
  l.writeJson(join(l.RESULTS_DIR, "reading.json"), out);
  for (const [k, v] of Object.entries(out.rules)) {
    console.log(
      k,
      v.read,
      "of",
      v.reports,
      v.weightedShare,
      v.labels,
      v.secondRater
    );
  }
  console.log(out.secondRater);
};

if (l.flag("draw")) {
  draw();
} else if (l.flag("second")) {
  showSecond();
} else if (l.arg("show", "")) {
  show(l.arg("show"), Number(l.arg("from", "1")), Number(l.arg("to", "999")));
} else {
  score();
}
