// Joins the labels to what git and the linters say, for item 7. ta-history.cjs hands over to this.
//
// Reads  results/test-assertions/history-{protocol,scan,labels}.json, history-second-rater.json when it
//        exists, out/test-assertions/history-{candidates,only}.jsonl
// Writes results/test-assertions/history.json and out/test-assertions/history-lint.json (every report
//        on every file as it was)
"use strict";

const { mkdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./ta-lib.cjs");
const { ageOf, commit, fileAt } = require("./ta-history-age.cjs");
const { lint } = require("./ta-history-lint.cjs");

const read = (f) => l.readJson(join(l.RESULTS_DIR, f));
const GITHUB = {
  astro: "withastro/astro",
  excalidraw: "excalidraw/excalidraw",
  hono: "honojs/hono",
  "next.js": "vercel/next.js",
  trpc: "trpc/trpc",
  vite: "vitejs/vite",
  vscode: "microsoft/vscode",
  zod: "colinhacks/zod",
};
const flat = (x) => x.replaceAll(/\s+/gu, " ");

// Reports that say something is wrong with the hollow test itself, as opposed to its style.
const ABOUT = new Set([
  "expect-expect",
  "useExpect",
  "valid-expect",
  "valid-expect-in-promise",
  "no-conditional-expect",
  "noConditionalExpect",
  "no-standalone-expect",
  "noMisplacedAssertion",
  "no-disabled-tests",
  "noSkippedTests",
  "no-focused-tests",
  "noFocusedTests",
  "prefer-ending-with-an-expect",
  "no-conditional-in-test",
  "no-conditional-tests",
  "consistent-test-filename",
  "no-unused-expressions",
  "noUnusedExpressions",
  "no-self-compare",
  "noSelfCompare",
  "no-floating-promises",
  "noFloatingPromises",
  "no-shadow",
  "noShadow",
  "no-nested-tests",
  "no-commented-out-tests",
]);
const short = (r) => (r ?? "").replace(/^.*\//u, "");

const testsOf = (r, text) =>
  l.inventoryFile(r.repo, r.file, text, {
    root: join(l.TMP, "history", "empty"),
  }).tests ?? [];
const lineAt = (text, at) => text.slice(0, at).split("\n").length;
const enclosing = (r, text, lines, at) => {
  const offset = lines.slice(0, at).join("\n").length;
  return testsOf(r, text)
    .filter((t) => t.start <= offset && offset <= t.end)
    .sort((a, b) => b.start - a.start)[0];
};

const main = async () => {
  const labels = read("history-labels.json");
  const candidates = l.readJsonl(join(l.OUT_DIR, "history-candidates.jsonl"));
  const scan = read("history-scan.json");
  const byId = new Map(labels.labels.map((x) => [x.id, x]));
  for (const id of byId.keys()) {
    if (!candidates.some((c) => c.id === id)) {
      throw new Error(`no candidate ${id}`);
    }
  }
  const rows = [
    ...candidates.map((c) => ({
      drawnFor: c.kind,
      from: "sample",
      list: c.list,
      repo: c.repo,
      sha: c.sha,
      ...(byId.get(c.id) ?? { id: c.id, verdict: "not" }),
    })),
    ...labels.secondReading.map((x) => ({
      ...x,
      from: "second reading",
      sha: commit(x.repo, x.sha).sha,
    })),
  ];
  const hollow = rows.filter((r) => r.verdict !== "not");
  const files = [];
  for (const r of hollow) {
    const text = fileAt(r.repo, `${r.sha}^1`, r.file);
    r.age = ageOf(r);
    const lines = text.split("\n");
    const find = (r.mark ?? r.needle).split("\n")[0];
    let at = lines.findIndex((x) => x.includes(find)) + 1;
    if (r.id === "never-asserted-02") {
      at = lines.findIndex((x) => /toBeFalsy\s*$/u.test(x)) + 1;
    }
    if (at === 0) {
      at = lines.findIndex((x) => flat(x).includes(flat(find))) + 1;
    }
    if (at === 0) {
      throw new Error(`${r.id}: can't find the line`);
    }
    r.line = at;
    const own = enclosing(r, text, lines, at);
    r.region = own ? [own.line, lineAt(text, own.end)] : [at, at];
    r.testsInFile = testsOf(r, text).length;
    if (r.kind === "only") {
      const isTestOnly = own?.line === at;
      const depth = /^\s*/u.exec(lines[at - 1])[0].length;
      const end = isTestOnly
        ? r.region[1]
        : lines.findIndex(
            (x, i) =>
              i >= at && x.trim() !== "" && /^\s*/u.exec(x)[0].length <= depth
          ) + 1;
      r.testsLeftOutOfTheFile = testsOf(r, text).filter(
        (t) => t.line < at || t.line > end
      ).length;
    }
    const preset = r.runner === "jest" ? "jest" : "vitest";
    files.push({ file: r.file, id: r.id, preset, text });
    // The same test after the repair, to see whether a report went away with it.
    const file = r.after ?? r.file;
    const repaired = fileAt(r.repo, r.sha, file);
    if (repaired !== null) {
      const same =
        own &&
        testsOf(r, repaired).find(
          (t) => t.title === (r.titleAfter ?? own.title)
        );
      r.regionAfter = same ? [same.line, lineAt(repaired, same.end)] : null;
      files.push({ file, id: `${r.id}/after`, preset, text: repaired });
    }
  }
  const { off, out } = await lint(files);
  l.writeJson(join(l.OUT_DIR, "history-lint.json"), Object.fromEntries(out));
  const about = (ds, region) =>
    new Set(
      ds
        .filter(
          (d) =>
            ABOUT.has(short(d.rule)) &&
            (short(d.rule) === "consistent-test-filename" ||
              (region && d.line >= region[0] && d.line <= region[1]))
        )
        .map((d) => short(d.rule))
    );
  for (const r of hollow) {
    r.reports = {};
    const after = out.get(`${r.id}/after`);
    for (const [variant, by] of Object.entries(out.get(r.id))) {
      r.reports[variant] = Object.fromEntries(
        Object.entries(by).map(([linter, ds]) => {
          const now = after
            ? about(after[variant][linter], r.regionAfter)
            : new Set();
          return [
            linter,
            Object.fromEntries(
              [...about(ds, r.region)]
                .sort()
                .map((rule) => [
                  rule,
                  r.regionAfter === null
                    ? "the test is gone or renamed"
                    : now.has(rule)
                      ? "still there after the repair"
                      : "gone after the repair",
                ])
            ),
          ];
        })
      );
    }
  }
  // The one confirmed `await` case on a custom matcher, with that matcher named to the rule.
  const redbox = hollow.find((r) => r.id === "await-19");
  const asyncMatchers = {};
  {
    const dir = join(l.TMP, "history", "async");
    mkdirSync(dir, { recursive: true });
    const e = await l.eslintFor("jest");
    for (const [when, at] of [
      ["before", `${redbox.sha}^1`],
      ["after", redbox.sha],
    ]) {
      const text = fileAt(redbox.repo, at, redbox.file);
      writeFileSync(join(dir, `${when}.test.ts`), text);
      for (const [name, opt] of [
        ["preset's", {}],
        [
          "asyncMatchers",
          { asyncMatchers: ["toResolve", "toReject", "toDisplayRedbox"] },
        ],
      ]) {
        const rules = { "jest/valid-expect": ["error", opt] };
        const config = l.writeOxlintRuleConfig(
          join(dir, name.replace(/\W/gu, "")),
          rules,
          { plugins: ["jest"] }
        );
        const ox = l.runOxlint({
          configFile:
            typeof config === "string"
              ? config
              : join(dir, name.replace(/\W/gu, ""), ".oxlintrc.json"),
          cwd: dir,
          files: [`${when}.test.ts`],
        });
        (asyncMatchers[name] ??= {})[when] = {
          eslint: e.linter
            .verify(text, l.eslintTestConfig(e, rules), {
              filename: "a.test.ts",
            })
            .filter((m) => m.ruleId === "jest/valid-expect")
            .map((m) => m.line),
          oxlint: ox.diagnostics.map((d) => d.line),
        };
      }
    }
  }
  const kinds = Object.keys(read("history-protocol.json").kinds);
  // Reported by a rule whose report went away with the repair; the `.only` rows whose title the
  // repaired file no longer has under the same call count as gone, since the .only is.
  const seen = (r, variant, linter) =>
    Object.entries(r.reports[variant][linter]).some(
      ([rule, then]) => then === "gone after the repair" || /ocused/u.test(rule)
    );
  const confirmed = hollow.filter((r) => r.verdict === "confirmed");
  const seenBy = Object.fromEntries(
    kinds.map((k) => {
      const of = confirmed.filter((r) => r.kind === k);
      const count = (variant, linter) =>
        of.filter((r) => seen(r, variant, linter)).length;
      return [
        k,
        {
          confirmed: of.length,
          ...Object.fromEntries(
            ["as it was", "vitest's"].map((v) => [
              v,
              {
                ...Object.fromEntries(
                  ["oxlint", "eslint", "biome"].map((x) => [x, count(v, x)])
                ),
                none: of.filter(
                  (r) =>
                    !["oxlint", "eslint", "biome"].some((x) => seen(r, v, x))
                ).length,
              },
            ])
          ),
        },
      ];
    })
  );
  const days = (xs) => xs.map((r) => r.age.days).sort((a, b) => a - b);
  const age = Object.fromEntries(
    kinds.map((k) => {
      const d = days(confirmed.filter((r) => r.kind === k));
      return [
        k,
        { n: d.length, median: l.quantile(d, 0.5), max: d.at(-1) ?? null },
      ];
    })
  );
  const outcomes = Object.fromEntries(
    kinds.map((k) => [
      k,
      l.countBy(
        confirmed.filter((r) => r.kind === k),
        (r) => r.outcome
      ),
    ])
  );
  const perKind = Object.fromEntries(
    kinds.map((k) => {
      const drawn = rows.filter((r) => r.drawnFor === k);
      const is = (v, from) =>
        rows.filter((r) => r.from === from && r.kind === k && r.verdict === v);
      return [
        k,
        {
          pool: scan.pools?.[k] ?? null,
          read: drawn.length,
          confirmed: is("confirmed", "sample").length,
          probable: is("probable", "sample").length,
          statedOfConfirmed: is("confirmed", "sample").filter((r) => r.stated)
            .length,
          secondReadingConfirmed: is("confirmed", "second reading").length,
        },
      ];
    })
  );
  const second = read("history-second-rater.json");
  l.writeJson(join(l.RESULTS_DIR, "history.json"), {
    agreement:
      second?.agreement ??
      "Not measured: no second reader has labelled the packet.",
    age,
    asyncMatchers: {
      on: "await-19",
      rule: "jest/valid-expect",
      lines: asyncMatchers,
    },
    generated: l.GENERATED,
    hollow: hollow.map(
      ({
        needle,
        mark,
        anywhere,
        wholeFile,
        region,
        regionAfter,
        titleAfter,
        after,
        from,
        repo,
        sha,
        ...r
      }) => ({
        from,
        repo,
        commit: `https://github.com/${GITHUB[repo]}/commit/${sha}`,
        before: `https://github.com/${GITHUB[repo]}/blob/${commit(repo, `${sha}^1`).sha}/${r.file}#L${r.line}`,
        ...r,
      })
    ),
    lint: {
      note: "Ultracite's core and Vitest (Next.js: Jest) presets at 8881828c. Reports are the ones about whether a test checks anything, inside the hollow test, and whether each was gone once the test was repaired: a report that stays was about something else. Type-aware rules didn't run.",
      off,
    },
    outcomes,
    perKind,
    seenBy: {
      note: "Confirmed cases, the sample's and the second reading's, where a rule reported the hollow test and the report was gone after the repair.",
      ...seenBy,
    },
    total: {
      read: candidates.length,
      confirmed: hollow.filter(
        (r) => r.from === "sample" && r.verdict === "confirmed"
      ).length,
      probable: hollow.filter((r) => r.verdict === "probable").length,
    },
  });
  for (const r of hollow) {
    console.log(
      [
        r.id,
        r.verdict,
        r.kind,
        r.repo,
        r.sha.slice(0, 10),
        `${r.age.arrived.date}→${r.age.repaired.date}`,
        `${r.age.days}d${r.age.atLeast ? "+" : ""}`,
        r.runner,
        `L${r.line} ${r.region}`,
        r.kind === "only"
          ? `out ${r.testsLeftOutOfTheFile}/${r.testsInFile}`
          : "",
        JSON.stringify(r.reports),
      ].join(" | ")
    );
  }
  console.log(JSON.stringify({ age, asyncMatchers, outcomes, seenBy }));
  console.log(off);
};
main().catch((error) => {
  console.error(error);
  process.exit(1);
});
