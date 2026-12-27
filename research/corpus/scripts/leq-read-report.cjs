// The counts behind the reading (items 3, 4 and 5): joins the samples to their labels, computes the
// agreement between the two readers, and writes results/loose-equality/reading.json. Run through
// leq-read.cjs, or on its own.
"use strict";

const { join } = require("node:path");

const l = require("./leq-lib.cjs");

const R = (name) => l.readJson(join(l.RESULTS_DIR, name));
const sample = (name) => l.readJsonl(join(l.OUT_DIR, `read-${name}.jsonl`));
const HOLDS = {
  "null only": ["null"],
  "undefined only": ["undefined"],
  both: ["null", "undefined"],
  neither: [],
};
const ARRIVES = {
  null: ["null"],
  undefined: ["undefined"],
  both: ["null", "undefined"],
  neither: [],
};

const main = () => {
  const settled = R("labels-settled.json");
  const second = R("labels-second-rater.json");
  const first = {
    nulls: R("labels-nulls.json").labels,
    others: R("labels-others.json").labels,
  };
  const agreement = {};
  for (const kind of ["nulls", "others"]) {
    const ids = Object.keys(second[kind]);
    agreement[kind] = Object.fromEntries(
      Object.keys(second[kind][ids[0]])
        .filter((f) => f !== "note")
        .map((f) => [
          f,
          l.kappa(ids.map((id) => [first[kind][id][f], second[kind][id][f]])),
        ])
    );
  }
  const join2 = (kind) =>
    sample(kind).map((s) => ({
      ...s,
      ...(settled[kind][s.id] ?? first[kind][s.id]),
      link: l.permalink(s.repo, s.file, s.line),
    }));

  const others = join2("others");
  const split = (xs) => ({
    n: xs.length,
    types: l.countBy(xs, (x) => x.types),
    conversion: l.countBy(xs, (x) => x.conversion),
    strictChangesResult: l.countBy(xs, (x) => x.strictChangesResult),
    byOperand: l.countBy(xs, (x) => x.cls),
  });
  const nulls = join2("nulls");
  const known = nulls.filter((x) => HOLDS[x.typeCls]);
  const seen = known.filter((x) => ARRIVES[x.arrives]);
  const ruledOut = seen.filter((x) =>
    ARRIVES[x.arrives].some((v) => !HOLDS[x.typeCls].includes(v))
  );
  const unseen = seen.filter((x) =>
    HOLDS[x.typeCls].some((v) => !ARRIVES[x.arrives].includes(v))
  );
  const strictNull = (x) =>
    x.arrives === "undefined" || x.arrives === "both"
      ? "changes"
      : ["null", "neither"].includes(x.arrives)
        ? "same"
        : "can't tell";
  // the sample takes small repos whole and thins the big ones, so each site is weighted back up to
  // the number of such comparisons in its repo
  const sites = R("inventory.json").perRepo;
  const drawn = l.countBy(nulls, (x) => x.repo);
  const weightOf = (x) =>
    sites[x.repo].source.looseByClass.null / drawn[x.repo];
  const all = l.sum(nulls.map(weightOf));
  const weighted = (key) =>
    Object.fromEntries(
      [...new Set(nulls.map(key))].map((k) => [
        k,
        l.pct(l.sum(nulls.filter((x) => key(x) === k).map(weightOf)), all),
      ])
    );
  const accepted = sample("accepted").map((s) => ({
    ...s,
    ...R("labels-accepted.json").labels[s.id],
    link: l.permalink(s.repo, s.file, s.line),
  }));
  l.writeJson(join(l.RESULTS_DIR, "reading.json"), {
    generated: l.GENERATED,
    codebook: "codebook.json",
    agreement,
    others: {
      all: split(others),
      supabase: split(others.filter((x) => x.repo === "supabase")),
      theRest: split(others.filter((x) => x.repo !== "supabase")),
      // everything where the two sides aren't always of one type
      notAlwaysOneType: others
        .filter((x) => x.types !== "same")
        .map(
          ({
            id,
            repo,
            code,
            link,
            conversion,
            strictChangesResult,
            note,
          }) => ({
            id,
            repo,
            code,
            link,
            conversion,
            strictChangesResult,
            note,
          })
        ),
    },
    nulls: {
      n: nulls.length,
      perRepo: l.countBy(nulls, (x) => x.repo),
      arrives: l.countBy(nulls, (x) => x.arrives),
      role: l.countBy(nulls, (x) => x.role),
      roleByArrives: Object.fromEntries(
        ["needed", "deliberate", "incidental"].map((r) => [
          r,
          l.countBy(
            nulls.filter((x) => x.role === r),
            (x) => x.arrives
          ),
        ])
      ),
      // what `=== null` would do at each site, by what was found to arrive. A typeof beside the
      // check can still give the same answer in the end.
      strictNullByReading: l.countBy(nulls, strictNull),
      weighted: {
        arrives: weighted((x) => x.arrives),
        role: weighted((x) => x.role),
        strictNullByReading: weighted(strictNull),
      },
      typeAgainstReading: {
        typeResolves: known.length,
        readingSettled: seen.length,
        typeRulesOutAValueThatArrives: ruledOut.length,
        typeAllowsAValueNotSeen: unseen.length,
        exact: seen.length - new Set([...ruledOut, ...unseen]).size,
        ruledOut: ruledOut.map(({ id, code, link, type, arrives, note }) => ({
          id,
          code,
          link,
          type,
          arrives,
          note,
        })),
      },
      needed: nulls
        .filter((x) => x.role === "needed")
        .map(({ id, code, link, type, note }) => ({
          id,
          code,
          link,
          type,
          note,
        })),
    },
    accepted: {
      n: accepted.length,
      tests: l.countBy(accepted, (x) => x.tests),
      ofThoseNoRuleCatches: l.countBy(
        accepted.filter((x) => !x.rule),
        (x) => x.tests
      ),
      rows: accepted.map(
        ({ id, repo, file, line, code, type, rule, tests, test, note }) => ({
          id,
          repo,
          file,
          line,
          code,
          type: type?.slice(0, 80),
          rule: Boolean(rule),
          tests,
          test,
          note,
        })
      ),
    },
    sample: nulls.map(
      ({ id, repo, file, line, code, typeCls, arrives, role, note }) => ({
        id,
        repo,
        file,
        line,
        code,
        typeCls,
        arrives,
        role,
        note,
      })
    ),
  });
  const r = R("reading.json");
  console.log(
    JSON.stringify(
      {
        agreement,
        others: r.others.all,
        supabase: r.others.supabase,
        nulls: { ...r.nulls, needed: r.nulls.needed.length },
        accepted: { ...r.accepted, rows: undefined },
      },
      null,
      1
    )
  );
};
main();
