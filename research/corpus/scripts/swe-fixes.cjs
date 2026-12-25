// Item 3: what a fix pass does to a lost cause. For every catch that throws a new error without the
// one it caught, runs each linter's fix on a copy and records one of four outcomes: the cause was
// attached, the parameter was deleted and the cause is still lost, the report is still there, or
// there never was a report (split by why). Oxlint runs three ways: Ultracite's core and react
// presets, the same with `unicorn/prefer-optional-catch-binding` off, and the same with
// `preserve-caught-error`'s `requireCatchParameter` on. The causes Oxlint writes are then
// type-checked against the pinned repo.
//
// Usage: SWE_TMP=<scratch> node research/corpus/scripts/swe-fixes.cjs [--jobs 5]
// One worker process per repo, because the whole rule sets run ten times over every file; about
// four minutes in all. `--summarize` rebuilds fixes.json from the last run's parts.
// Reads out/swallowed-errors/handlers.jsonl. Writes results/swallowed-errors/fixes.json and
// out/swallowed-errors/fix-rows.jsonl.
"use strict";

const { spawn } = require("node:child_process");
const { cpSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { join, resolve } = require("node:path");

const l = require("./swe-lib.cjs");
const types = require("./swe-types.cjs");

const BINDING = "unicorn/prefer-optional-catch-binding";
const CAUSE = "preserve-caught-error";
const REQUIRE = ["error", { requireCatchParameter: true }];
const MAX_PASSES = 10;
const BUILT_IN =
  /^(?:Error|TypeError|RangeError|SyntaxError|ReferenceError|EvalError|URIError|AggregateError)$/u;

// Next.js compiles for ES2018 and gets `ErrorOptions` from a type package its clone doesn't have
// installed, so the bare program rejects the causes its own code already passes. This adds the one
// library file; `causeErrorsWithoutLib` keeps the count of the repo's own lines it affected.
const EXTRA_LIB = {
  "next.js": [
    "lib.es2018.d.ts",
    "lib.dom.d.ts",
    "lib.dom.iterable.d.ts",
    "lib.scripthost.d.ts",
    "lib.es2022.error.d.ts",
  ],
};
const readAll = (cwd, rels) =>
  new Map(rels.map((r) => [r, readFileSync(join(cwd, r), "utf8")]));
// `ultracite fix` repeats Oxlint's pass until nothing changes; so does this.
const settle = (cwd, rels, pass) => {
  let before = readAll(cwd, rels);
  for (let i = 1; i <= MAX_PASSES; i++) {
    pass();
    const after = readAll(cwd, rels);
    if (rels.every((r) => before.get(r) === after.get(r))) {
      return i;
    }
    before = after;
  }
  return MAX_PASSES;
};
// How one catch lost its cause, for the reports that never come.
const shapeOf = (h) => {
  if (h.binding === "none") {
    return "no-parameter";
  }
  const lost = h.throws.filter(
    (t) => t.carries === "none" || t.carries === "derived"
  );
  const names = lost.map((t) => t.name ?? "");
  if (lost.some((t) => t.kind === "new" && BUILT_IN.test(t.name ?? ""))) {
    return "built-in";
  }
  if (lost.some((t) => t.kind === "new")) {
    return "subclass";
  }
  return names.length > 0 ? "not-a-new-expression" : "other";
};
const catchesIn = (rel, text) =>
  l
    .inventoryFile(rel, text)
    .handlers.filter((h) => h.kind === "catch")
    .sort((a, b) => a.start - b.start);

const partOf = (name) => join(l.OUT_DIR, "fix-parts", `${name}.json`);
const worker = async (name) => {
  const s = await l.ultraciteSettings();
  const all = l.readJsonl(join(l.OUT_DIR, "handlers.jsonl"));
  const rows = [];
  const unmatched = [];
  const passes = {};
  const typeChecks = {};
  {
    const mine = all.filter((h) => h.repo === name && h.kind === "catch");
    const rels = [...new Set(mine.map((h) => h.file))];
    if (rels.length === 0) {
      l.writeJson(partOf(name), { passes, rows, typeChecks, unmatched });
      return;
    }
    const dir = join(l.TMP, "fixes", name);
    const pristine = l.writeMirror(name, rels, join(dir, "pristine"));
    const groupOf = new Map(mine.map((h) => [h.file, h.group]));
    const original = readAll(pristine, rels);
    const before = new Map(rels.map((r) => [r, catchesIn(r, original.get(r))]));

    const paths = {};
    const oxPath = (label, configFile, mode = "--fix") => {
      paths[label] = {
        apply: (cwd) => {
          passes[label] ??= {};
          passes[label][name] = settle(cwd, rels, () =>
            l.oxlintFix({ configFile, cwd, files: rels, mode })
          );
        },
        report: (cwd) =>
          l
            .runOxlint({ configFile, cwd, files: rels })
            .diagnostics.map((d) => ({ ...d, cause: d.rule === CAUSE })),
      };
    };
    const cfg = (n, rules) =>
      l.writeOxlintPresetConfig(join(dir, "cfg", n), { rules });
    oxPath("oxlint-preset", cfg("preset", null));
    oxPath("oxlint-binding-off", cfg("binding-off", { [BINDING]: "off" }));
    oxPath("oxlint-require-parameter", cfg("require", { [CAUSE]: REQUIRE }));
    oxPath(
      "oxlint-binding-off-require-parameter",
      cfg("both", { [BINDING]: "off", [CAUSE]: REQUIRE })
    );
    oxPath("oxlint-preset-unsafe", cfg("unsafe", null), "--fix-dangerously");
    oxPath(
      "oxlint-rule-alone",
      l.writeOxlintRuleConfig(join(dir, "cfg/alone"), { [CAUSE]: "error" })
    );
    const eslintReport = (rel, text) => {
      const sf = l.parse(rel, text);
      return l.eslintVerify(rel, text, s.eslint).map((m) => ({
        at: l.eslintOffset(sf, m),
        cause: m.ruleId === CAUSE,
        file: rel,
        line: m.line,
        rule: m.ruleId,
      }));
    };
    paths["eslint-core"] = {
      apply: (cwd) => {
        for (const rel of rels) {
          const text = readFileSync(join(cwd, rel), "utf8");
          const { output } = l.eslintFix(rel, text, s.eslint);
          writeFileSync(join(cwd, rel), output);
        }
      },
      report: (cwd) =>
        rels.flatMap((rel) =>
          eslintReport(rel, readFileSync(join(cwd, rel), "utf8"))
        ),
    };
    const biomeCfg = l.writeBiomePresetConfig(join(dir, "cfg/biome"));
    for (const [label, unsafe] of [
      ["biome-safe", false],
      ["biome-unsafe", true],
    ]) {
      paths[label] = {
        apply: (cwd) =>
          l.biomeFix({ configDir: biomeCfg, cwd, files: rels, unsafe }),
        report: (cwd) =>
          l
            .runBiome({ configDir: biomeCfg, cwd, files: rels })
            .filter((d) => d.file)
            .map((d) => ({ ...d, cause: d.rule === "useErrorCause" })),
      };
    }

    let alone = null;
    for (const [label, p] of Object.entries(paths)) {
      const cwd = join(dir, label);
      rmSync(cwd, { force: true, recursive: true });
      cpSync(pristine, cwd, { recursive: true });
      const seenBefore = p.report(cwd);
      p.apply(cwd);
      const seenAfter = p.report(cwd);
      const fixed = readAll(cwd, rels);
      if (label === "oxlint-rule-alone") {
        alone = fixed;
      }
      const after = new Map(rels.map((r) => [r, catchesIn(r, fixed.get(r))]));
      const joined = (list, sites, onlyCause) => {
        const byFile = Map.groupBy(
          list.filter((d) => !onlyCause || d.cause),
          (d) => d.file
        );
        const out = new Map();
        for (const [file, ds] of byFile) {
          const hs = sites.get(file) ?? [];
          for (const d of ds) {
            const h = d.at === null ? null : l.joinTo(hs, d.at);
            if (h) {
              const k = `${file}|${hs.indexOf(h)}`;
              out.set(k, [...(out.get(k) ?? []), d]);
            }
          }
        }
        return out;
      };
      const causeBefore = joined(seenBefore, before, true);
      const causeAfter = joined(seenAfter, after, true);
      for (const rel of rels) {
        const a = before.get(rel);
        const b = after.get(rel);
        if (a.length !== b.length) {
          unmatched.push({
            after: b.length,
            before: a.length,
            file: rel,
            label,
            repo: name,
          });
          continue;
        }
        for (const [i, h] of a.entries()) {
          const k = `${rel}|${i}`;
          const g = b[i];
          const was = causeBefore.get(k) ?? [];
          const is = causeAfter.get(k) ?? [];
          const deleted = h.binding !== "none" && g.binding === "none";
          if (
            h.lostCauses === 0 &&
            was.length === 0 &&
            !(h.silent && deleted)
          ) {
            continue;
          }
          let outcome;
          if (is.length > 0) {
            outcome = "still-reported";
          } else if (was.length === 0) {
            outcome = "never-reported";
          } else if (g.lostCauses < h.lostCauses) {
            outcome = "fixed";
          } else if (deleted) {
            outcome = "parameter-deleted";
          } else {
            outcome = "report-gone-otherwise";
          }
          rows.push({
            binding: h.binding,
            bindingAfter: g.binding,
            category: h.category,
            categoryAfter: g.category,
            file: rel,
            group: groupOf.get(rel),
            label,
            line: h.line,
            lost: h.lostCauses > 0,
            lostAfter: g.lostCauses > 0,
            outcome,
            parameterDeleted: deleted,
            repo: name,
            shape: h.lostCauses > 0 ? shapeOf(h) : null,
            silent: h.silent,
            carriesAfter: g.throws.map((t) => t.carries),
            throwsAfter: g.throws.map((t) => t.expr),
            throwsBefore: h.throws.map((t) => t.expr),
          });
        }
      }
    }
    // Do the causes Oxlint writes compile? Only its cause edits are swapped in, so nothing else a
    // preset changes can show up here.
    const overlay = new Map();
    for (const rel of rels) {
      if (alone.get(rel) !== original.get(rel)) {
        overlay.set(resolve(l.rootOf(name), rel), alone.get(rel));
      }
    }
    if (overlay.size > 0 && types.TSCONFIG[name]) {
      const extraOptions = EXTRA_LIB[name] ? { lib: EXTRA_LIB[name] } : {};
      const a = types.buildProgram(name, { extraOptions });
      const b = types.buildProgram(name, { extraOptions, overlay });
      const causeErrorsWithoutLib = EXTRA_LIB[name]
        ? types
            .diagnosticsOf(types.buildProgram(name))
            .filter((d) => d.code === 2554 && d.message.includes("0-1")).length
        : null;
      const base = types.diagnosticsOf(a);
      const fresh = types.newDiagnostics(base, types.diagnosticsOf(b));
      const changed = new Set([...overlay.keys()]);
      typeChecks[name] = {
        causeErrorsWithoutLib,
        extraLib: EXTRA_LIB[name] ?? null,
        filesChanged: overlay.size,
        filesInProgram: [...changed].filter((f) => b.program.getSourceFile(f))
          .length,
        lib: b.options.lib ?? null,
        newDiagnostics: fresh.map((d) => ({
          code: d.code,
          file: d.file,
          line: d.line,
          message: d.message.slice(0, 200),
        })),
        target: l.ts.ScriptTarget[b.options.target],
      };
    }
    rmSync(dir, { force: true, recursive: true });
    console.log(name, rels.length, "files");
  }
  l.writeJson(partOf(name), { passes, rows, typeChecks, unmatched });
};

const summarize = () => {
  const parts = l.ALL.map((n) => l.readJson(partOf(n)));
  const rows = parts.flatMap((p) => p.rows);
  const unmatched = parts.flatMap((p) => p.unmatched);
  const typeChecks = Object.assign({}, ...parts.map((p) => p.typeChecks));
  const passes = {};
  for (const p of parts) {
    for (const [label, m] of Object.entries(p.passes)) {
      passes[label] = { ...passes[label], ...m };
    }
  }
  const summary = {};
  const labels = [...new Set(rows.map((r) => r.label))];
  for (const label of labels) {
    summary[label] = {};
    for (const g of l.GROUPS) {
      const mine = rows.filter(
        (r) => r.label === label && r.group === g && l.EXTERNAL.includes(r.repo)
      );
      const lost = mine.filter((r) => r.lost);
      if (mine.length === 0) {
        continue;
      }
      const never = lost.filter((r) => r.outcome === "never-reported");
      const fixed = lost.filter((r) => r.outcome === "fixed");
      summary[label][g] = {
        lostCauses: lost.length,
        reportedBefore: mine.filter(
          (r) => r.lost && r.outcome !== "never-reported"
        ).length,
        outcomes: l.countBy(lost, (r) => r.outcome),
        neverReportedBecause: l.countBy(never, (r) => r.shape),
        outcomesByShape: Object.fromEntries(
          Object.entries(Object.groupBy(lost, (r) => r.shape)).map(([k, v]) => [
            k,
            l.countBy(v, (r) => r.outcome),
          ])
        ),
        neverReportedAndParameterDeleted: never.filter(
          (r) => r.parameterDeleted
        ).length,
        stillLostAfter: lost.filter((r) => r.lostAfter).length,
        // every throw the fix was about now has the caught error as its cause
        fixedAndCarriesTheCaughtError: fixed.filter((r) =>
          r.carriesAfter.includes("cause")
        ).length,
        silentCatchesWhoseParameterWasDeleted: mine.filter(
          (r) => r.silent && r.parameterDeleted
        ).length,
        reportedThoughCarried: mine.filter((r) => !r.lost && !r.silent).length,
      };
    }
  }
  const pick = (label, outcome) =>
    rows
      .filter(
        (r) =>
          r.label === label &&
          r.outcome === outcome &&
          r.lost &&
          l.EXTERNAL.includes(r.repo)
      )
      .map((r) => ({
        after: r.throwsAfter,
        before: r.throwsBefore,
        file: r.file,
        group: r.group,
        line: r.line,
        repo: r.repo,
        shape: r.shape,
      }));
  l.writeJson(join(l.RESULTS_DIR, "fixes.json"), {
    generated: new Date().toLocaleDateString("en-CA"),
    tools: l.toolVersions(),
    ultraciteSha: l.gitHead(l.ULTRACITE),
    note: "Copies of every file with a catch clause, disable directives left as they are. One row per catch that throws a new error without the caught one; pooled over the twelve external repos.",
    summary,
    passes,
    unmatched,
    typeChecks,
    parameterDeletedByPreset: pick("oxlint-preset", "parameter-deleted"),
    fixedByPreset: pick("oxlint-preset", "fixed"),
    fixedWithBindingOff: pick("oxlint-binding-off", "fixed"),
    goneOtherwise: labels.flatMap((x) =>
      pick(x, "report-gone-otherwise").map((r) => ({ label: x, ...r }))
    ),
    neverReportedByPreset: pick("oxlint-preset", "never-reported"),
    neverReportedByBiome: pick("biome-safe", "never-reported"),
    stillReportedByEslint: pick("eslint-core", "still-reported"),
    addedByRequireParameter: pick("oxlint-require-parameter", "still-reported"),
  });
  console.log(
    JSON.stringify({ passes, summary, typeChecks, unmatched }, null, 1)
  );
};

const main = async () => {
  const one = l.arg("worker", null);
  if (one) {
    await worker(one);
    return;
  }
  if (!l.flag("summarize")) {
    // biggest first, so the last worker isn't the longest
    const queue = [
      "next.js",
      "supabase",
      "vite",
      "astro",
      "excalidraw",
      ...l.ALL.filter(
        (n) =>
          !["next.js", "supabase", "vite", "astro", "excalidraw"].includes(n)
      ),
    ];
    const next = () => {
      const name = queue.shift();
      if (!name) {
        return Promise.resolve();
      }
      return new Promise((done, fail) => {
        spawn(process.execPath, [__filename, "--worker", name], {
          stdio: ["ignore", "inherit", "inherit"],
        }).on("exit", (code) =>
          code === 0 ? done(next()) : fail(new Error(`${name}: exit ${code}`))
        );
      });
    };
    await Promise.all(
      Array.from({ length: Number(l.arg("jobs", "5")) }, () => next())
    );
  }
  summarize();
};
main();
