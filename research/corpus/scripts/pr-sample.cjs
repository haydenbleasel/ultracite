// Items 3 and 4: the two samples. Draws them (seeded, stratified), prints them for reading, and
// scores the labels: shares weighted back to every place in the inventory, and agreement with a
// second rater who couldn't see the first one's labels.
// Usage: node research/corpus/scripts/pr-sample.cjs --draw
//        node research/corpus/scripts/pr-sample.cjs --show reassign|change [--from 0] [--count 30]
//          [--ids r001,r002] [--blind]     (--blind leaves out the inventory's guess)
//        node research/corpus/scripts/pr-sample.cjs --second   (the second rater's ids)
//        node research/corpus/scripts/pr-sample.cjs            (score) → results/…/judged.json
"use strict";

const { existsSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./pr-lib.cjs");

const { ts } = l;
const SEED = 20_261_229;
const STRATA = {
  change: [
    ["property", 40, (e) => !e.via && e.form === "property"],
    ["nested property", 20, (e) => !e.via && e.form === "nested property"],
    [
      "array method that adds",
      16,
      (e) =>
        !e.via &&
        e.form === "array method" &&
        /^(?:push|unshift)$/u.test(e.method),
    ],
    [
      "array method that reorders or removes",
      10,
      (e) =>
        !e.via &&
        e.form === "array method" &&
        !/^(?:push|unshift)$/u.test(e.method),
    ],
    ["Map or Set method", 12, (e) => !e.via && e.form === "Map or Set method"],
    [
      "Object.assign and the like",
      10,
      (e) => !e.via && e.form === "Object.assign",
    ],
    [
      "delete or update",
      8,
      (e) => !e.via && (e.form === "delete" || e.form === "update"),
    ],
    [
      "other built-in",
      6,
      (e) =>
        !e.via &&
        (e.form === "other built-in method" || e.form === "typed array method"),
    ],
    ["alias", 12, (e) => e.via === "alias"],
    ["destructured", 6, (e) => e.via === "destructured"],
    ["loop", 4, (e) => e.via === "loop"],
    ["lookup", 4, (e) => e.via === "lookup"],
    ["shallow copy", 4, (e) => e.via === "shallow copy"],
  ],
  reassign: [
    ["overload shuffle", 10],
    ["default", 14],
    ["conversion", 26],
    ["conversion after a type test", 10],
    ["cursor or counter", 14],
    ["accumulator", 10],
    ["copy", 8],
    ["reset", 10],
    ["destructuring", 8],
    ["other new value", 14],
  ].map(([k, n]) => [k, n, (e) => e.why === k]),
};
const fileOf = (kind) => join(l.RESULTS_DIR, `sample-${kind}.json`);
const pool = (kind) =>
  l
    .readJsonl(join(l.OUT_DIR, "events.jsonl"))
    .filter(
      (e) =>
        e.kind === kind &&
        e.group === "source" &&
        l.EXTERNAL.includes(e.repo) &&
        (kind === "reassign" || (l.isVisible(e) && !e.maybe))
    );
const draw = (kind) => {
  const all = pool(kind);
  const out = [];
  const strata = [];
  let used = 0;
  for (const [name, want, test] of STRATA[kind]) {
    const mine = all.filter(test);
    used += mine.length;
    const got = l.shuffle(mine, SEED + strata.length).slice(0, want);
    strata.push({ name, pool: mine.length, drawn: got.length });
    out.push(
      ...got.map((e) => ({ e, name, weight: mine.length / got.length }))
    );
  }
  if (used !== all.length) {
    throw new Error(`${kind}: strata hold ${used} of ${all.length}`);
  }
  const rows = l.shuffle(out, SEED).map(({ e, name, weight }, i) => ({
    id: `${kind[0]}${String(i + 1).padStart(3, "0")}`,
    stratum: name,
    weight: l.round(weight, 3),
    repo: e.repo,
    file: e.file,
    line: e.line,
    fn: e.fn,
    fnLine: e.fnLine,
    param: e.name,
    code: e.code.slice(0, 160),
    ...(kind === "reassign"
      ? { why: e.why, reader: e.reader }
      : { form: e.form, via: e.via }),
    link: l.permalink(e.repo, e.file, e.line),
    at: e.at,
  }));
  l.writeJson(fileOf(kind), {
    seed: SEED,
    population: all.length,
    strata,
    rows,
  });
  console.log(kind, rows.length, "of", all.length, JSON.stringify(strata));
};

const cache = new Map();
const sourceOf = (repo, file) => {
  const key = `${repo}/${file}`;
  if (!cache.has(key)) {
    const text = readFileSync(join(l.rootOf(repo), file), "utf8");
    cache.set(key, { lines: text.split("\n"), sf: l.parse(file, text), text });
  }
  return cache.get(key);
};
const fnAt = (sf, line, at) => {
  let best = null;
  const visit = (n) => {
    if (n.getStart(sf) > at || n.end < at) {
      return;
    }
    if (
      l.isFn(n) &&
      sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1 === line
    ) {
      best = n;
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return best;
};
const callersOf = (row) => {
  const name = row.fn.split(".").at(-1);
  if (!/^[\w$]{3,}$/u.test(name)) {
    return [];
  }
  const r = l.run(
    "git",
    [
      "-C",
      l.rootOf(row.repo),
      "grep",
      "-n",
      "-w",
      "-F",
      `${name}(`,
      "--",
      "*.ts",
      "*.tsx",
      "*.js",
      "*.mjs",
    ],
    { timeout: 20_000 }
  );
  return r.stdout
    .split("\n")
    .filter(
      (x) =>
        x &&
        !/\bfunction\b|\.d\.ts|\.test\.|\.spec\.|__tests__/u.test(x) &&
        !x.startsWith(`${row.file}:${row.fnLine}:`)
    )
    .slice(0, 3)
    .map((x) => x.replace(/^(?:[^/:]+\/)*/u, "").slice(0, 170));
};
const show = (kind) => {
  const { rows } = l.readJson(fileOf(kind));
  const ids = (l.arg("ids", "") || "").split(",").filter(Boolean);
  const from = Number(l.arg("from", "0"));
  const count = Number(l.arg("count", "30"));
  const max = Number(l.arg("lines", kind === "reassign" ? "24" : "16"));
  const list =
    ids.length > 0
      ? rows.filter((r) => ids.includes(r.id))
      : rows.slice(from, from + count);
  for (const r of list) {
    const { lines, sf } = sourceOf(r.repo, r.file);
    const fn = fnAt(sf, r.fnLine, r.at);
    const L = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
    const start = fn ? L(fn.getStart(sf)) : r.fnLine;
    const end = fn ? L(fn.end) : Math.min(lines.length, r.line + 30);
    const guess = l.flag("blind")
      ? ""
      : ` {${kind === "reassign" ? r.why : `${r.form}${r.via ? `, ${r.via}` : ""}`}}`;
    console.log(
      `\n### ${r.id} ${r.repo} ${r.file.split("/").slice(-3).join("/")}:${r.line} ${r.fn}(${r.param})${guess} fn ${start}-${end}`
    );
    const want = new Set();
    for (let i = start - (kind === "change" ? 3 : 1); i <= start + 1; i += 1) {
      if (i >= start || /^\s*(?:\*|\/\/|\/\*)/u.test(lines[i - 1] ?? "")) {
        want.add(i);
      }
    }
    want
      .add(r.line - 1)
      .add(r.line)
      .add(r.line + 1);
    const names = [r.param];
    const root = /^[\s(;]*(?:delete\s+)?([\w$]+)/u.exec(r.code)?.[1];
    if (root && root !== r.param && root !== "Object") {
      names.push(root);
    }
    const re = new RegExp(
      `(?<![\\w$.])(?:${names.map((n) => n.replaceAll("$", "\\$")).join("|")})(?![\\w$])`,
      "u"
    );
    const mention = [];
    for (let i = start; i <= end; i += 1) {
      if (re.test(lines[i - 1] ?? "")) {
        mention.push(i);
      }
    }
    // nearest to the place first, so a long function shows what surrounds it
    for (const i of mention.sort(
      (x, y) => Math.abs(x - r.line) - Math.abs(y - r.line)
    )) {
      if (want.size >= max) {
        break;
      }
      want.add(i);
    }
    if (kind === "change" && end - 1 > start) {
      for (let i = end; i > Math.max(start, end - 3); i -= 1) {
        if (/\breturn\b/u.test(lines[i - 1] ?? "")) {
          want.add(i);
        }
      }
    }
    let last = null;
    for (const i of [...want]
      .filter((x) => x > 0 && x <= lines.length)
      .sort((x, y) => x - y)) {
      if (last !== null && i > last + 1) {
        console.log("     …");
      }
      const text = lines[i - 1].replaceAll("\t", "  ");
      if (text.trim()) {
        console.log(
          `${i === r.line ? ">" : " "}${String(i).padStart(4)} ${text.slice(0, 150)}`
        );
      }
      last = i;
    }
    const left = mention.filter((i) => !want.has(i)).length;
    if (left > 0) {
      console.log(`     (${left} more lines name it)`);
    }
    if (kind === "change") {
      for (const c of callersOf(r)) {
        console.log(`   < ${c}`);
      }
    }
  }
};
const second = () =>
  Object.fromEntries(
    ["reassign", "change"].map((kind) => {
      const { rows } = l.readJson(fileOf(kind));
      return [
        kind,
        l
          .shuffle(
            rows.map((r) => r.id),
            SEED + 7
          )
          .slice(0, 40)
          .sort(),
      ];
    })
  );

const score = () => {
  const out = { generated: l.GENERATED };
  const pickSecond = second();
  for (const kind of ["reassign", "change"]) {
    const { population, rows, strata } = l.readJson(fileOf(kind));
    const labels = l.readJson(join(l.RESULTS_DIR, `labels-${kind}.json`));
    const book = l.readJson(join(l.RESULTS_DIR, `codebook-${kind}.json`));
    const keys = Object.keys(book.labels);
    const missing = rows.filter((r) => !labels.sites[r.id]);
    if (missing.length > 0) {
      throw new Error(
        `${kind}: no label for ${missing.map((r) => r.id).join(", ")}`
      );
    }
    const allowed = Object.fromEntries(
      keys.map((k) => [
        k,
        Object.keys(book.labels[k]).flatMap((x) => x.split(", ")),
      ])
    );
    for (const r of rows) {
      for (const k of keys) {
        const v = labels.sites[r.id][k];
        if (!allowed[k].includes(v)) {
          throw new Error(`${r.id}: ${k} is ${v}, not one of ${allowed[k]}`);
        }
      }
    }
    const tally = (list) => {
      const total = l.sum(list.map((r) => r.weight));
      return Object.fromEntries(
        keys.map((k) => [
          k,
          Object.fromEntries(
            allowed[k]
              .map((v) => {
                const hit = list.filter((r) => labels.sites[r.id][k] === v);
                return [
                  v,
                  {
                    read: hit.length,
                    share: l.round(
                      (100 * l.sum(hit.map((r) => r.weight))) / total,
                      1
                    ),
                    about: Math.round(
                      (population * l.sum(hit.map((r) => r.weight))) /
                        l.sum(rows.map((r) => r.weight))
                    ),
                  },
                ];
              })
              .filter(([, v]) => v.read > 0)
          ),
        ])
      );
    };
    const cross = (a, b) => {
      const o = {};
      for (const r of rows) {
        const x = labels.sites[r.id][a];
        o[x] ??= {};
        const y = labels.sites[r.id][b];
        o[x][y] ??= { read: 0, weight: 0 };
        o[x][y].read += 1;
        o[x][y].weight = l.round(o[x][y].weight + r.weight, 1);
      }
      return o;
    };
    const file = join(l.RESULTS_DIR, `labels-${kind}-second.json`);
    let agreement = null;
    if (existsSync(file)) {
      const other = l.readJson(file);
      const first = labels.beforeSettling ?? {};
      const ids = pickSecond[kind].filter((id) => other.sites[id]);
      agreement = {
        read: ids.length,
        by: Object.fromEntries(
          keys.map((k) => {
            const pairs = ids.map((id) => [
              first[id]?.[k] ?? labels.sites[id][k],
              other.sites[id][k],
            ]);
            return [
              k,
              {
                agree: pairs.filter(([x, y]) => x === y).length,
                kappa: l.kappa(pairs),
                disagreements: ids
                  .map((id, i) => [id, ...pairs[i]])
                  .filter(([, x, y]) => x !== y)
                  .map(([id, x, y]) => `${id}: ${x} / ${y}`),
              },
            ];
          })
        ),
      };
    }
    out[kind] = {
      population,
      read: rows.length,
      strata,
      shares: tally(rows),
      ...(kind === "reassign"
        ? {
            effortByKind: cross("kind", "effort"),
            mistakableByKind: cross("kind", "mistakable"),
            effortByNewConst: cross("effort", "newConst"),
            mistakableByNameFits: cross("nameFits", "mistakable"),
            measured: measured(rows, labels),
          }
        : {
            callerCanTellByPurpose: cross("purpose", "callerCanTell"),
            saysSoByPurpose: cross("purpose", "says so"),
            reportedByPurpose: reportedByPurpose(rows, labels),
          }),
      wrongResults: rows
        .filter((r) => "because" in labels.sites[r.id])
        .map((r) => ({
          id: r.id,
          repo: r.repo,
          link: r.link,
          code: r.code,
          label: labels.sites[r.id].bug ?? labels.sites[r.id].harm,
          because: labels.sites[r.id].because,
          note: labels.sites[r.id].note,
        })),
      secondRater: agreement,
    };
  }
  l.writeJson(join(l.RESULTS_DIR, "judged.json"), out);
  return out;
};
// What property checks report of the changes that were read, by purpose, weighted to all of them.
const reportedByPurpose = (rows, labels) => {
  const sets = {};
  for (const r of l.readJsonl(join(l.OUT_DIR, "reports.jsonl"))) {
    if (r.mode === "raw" && r.variant !== "default") {
      (sets[`${r.linter}, ${r.variant}`] ??= new Set()).add(
        `${r.repo}|${r.file}|${r.line}`
      );
    }
  }
  return Object.fromEntries(
    Object.entries(sets).map(([set, lines]) => {
      const by = {};
      for (const r of rows) {
        const b = (by[labels.sites[r.id].purpose] ??= {
          read: 0,
          reported: 0,
          about: 0,
        });
        b.read += 1;
        if (lines.has(`${r.repo}|${r.file}|${r.line}`)) {
          b.reported += 1;
          b.about += r.weight;
        }
      }
      const all = Object.values(by).reduce((a, b) => a + b.about, 0);
      for (const b of Object.values(by)) {
        b.shareOfReports = l.round((100 * b.about) / all, 1);
        b.about = l.round(b.about, 0);
      }
      return [set, by];
    })
  );
};
// Times each parameter is given a new value, for every place in the inventory.
let assigned = null;
const timesAssigned = (r) => {
  if (!assigned) {
    assigned = { by: new Map(), of: new Map() };
    for (const e of pool("reassign")) {
      assigned.by.set(e.pid, (assigned.by.get(e.pid) ?? 0) + 1);
      assigned.of.set(`${e.repo}/${e.file}@${e.at}`, e.pid);
    }
  }
  return assigned.by.get(assigned.of.get(`${r.repo}/${r.file}@${r.at}`));
};
// The same measures over every place, not just the sample.
const everyPlace = () => {
  const all = pool("reassign");
  const times = new Map();
  for (const e of all) {
    times.set(e.pid, (times.get(e.pid) ?? 0) + 1);
  }
  const lines = all
    .map((e) => e.reader.linesToLastUse ?? 0)
    .sort((x, y) => x - y);
  const params = [...times.values()];
  return {
    places: all.length,
    conditional: all.filter((e) => e.reader.conditional).length,
    inLoop: all.filter((e) => e.reader.inLoop).length,
    linesToLastUse: {
      median: l.quantile(lines, 0.5),
      p90: l.quantile(lines, 0.9),
      max: lines.at(-1),
    },
    params: params.length,
    paramsAssignedOnce: params.filter((n) => n === 1).length,
    paramsAssignedThreeTimesOrMore: params.filter((n) => n >= 3).length,
    mostTimes: Math.max(...params),
  };
};
// What the inventory measured, by how hard the reader found it.
const measured = (rows, labels) => {
  const out = { everyPlace: everyPlace() };
  for (const effort of ["easy", "some care", "hard"]) {
    const mine = rows.filter((r) => labels.sites[r.id].effort === effort);
    const med = (f) =>
      l.quantile(
        mine.map(f).sort((x, y) => x - y),
        0.5
      );
    out[effort] = {
      read: mine.length,
      medianLinesToLastUse: med((r) => r.reader.linesToLastUse ?? 0),
      medianTimesAssigned: med(timesAssigned),
      assignedMoreThanOnce: mine.filter((r) => timesAssigned(r) > 1).length,
      conditional: mine.filter((r) => r.reader.conditional).length,
      inLoop: mine.filter((r) => r.reader.inLoop).length,
    };
  }
  return out;
};

if (l.flag("draw")) {
  draw("reassign");
  draw("change");
} else if (l.arg("show", null)) {
  show(l.arg("show"));
} else if (l.flag("second")) {
  console.log(JSON.stringify(second()));
} else {
  const o = score();
  console.log(JSON.stringify(o, null, 1).slice(0, 12_000));
}
