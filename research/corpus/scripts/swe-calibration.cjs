// Item 9: hand-written cases through each focus rule and each fix path.
//
// Every case in calibration/swallowed-errors/cases/ exports `attempt()`, which calls something that
// fails with `RangeError("root")`. For each one this records which linters report which focus rule
// (alone, at Ultracite's settings), then runs each fix path on a copy and records the code it
// leaves, whether it type-checks, what's still reported and, by running it, whether the RangeError
// is still reachable: thrown as it was, on the thrown error's `cause` chain, in an AggregateError's
// list, or gone.
//
// SILENCERS lists, for each rule, the smallest edits that might quiet it; a case is an edit of its
// base case, so the reports above are the test.
//
// Usage: SWE_TMP=<scratch> node research/corpus/scripts/swe-calibration.cjs
// Writes results/swallowed-errors/calibration.json
"use strict";

const {
  cpSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const { join } = require("node:path");

const l = require("./swe-lib.cjs");

const CASES = join(l.CALIBRATION_DIR, "cases");
const LINTERS = ["oxlint", "eslint", "biome"];
const BINDING = "unicorn/prefer-optional-catch-binding";
const SILENCERS = {
  empty: {
    base: "h02-empty-unbound",
    edits: [
      "h03-comment",
      "h04-word-comment",
      "h05-blank-line-comment",
      "h06-blank-block-comment",
      "h07-comment-after-block",
      "h08-semicolon",
      "h11-return",
      "h12-fallback",
    ],
  },
  emptyFn: {
    base: "h20-promise-empty",
    edits: ["h21-promise-undefined", "h22-promise-noop", "h23-promise-comment"],
  },
  unused: {
    base: "h13-fallback-unused",
    edits: [
      "h12-fallback",
      "h09-void-error",
      "h10-underscore",
      "h14-console-log",
    ],
  },
  useless: { base: "h15-rethrow", edits: ["h16-log-rethrow"] },
  cause: {
    base: "c03-logged",
    edits: [
      "c05-no-parameter",
      "c06-code-as-cause",
      "c07-undefined-as-cause",
      "c08-message-as-cause",
      "c09-other-error-as-cause",
      "c12-options-variable",
      "c13-options-spread",
      "c17-spread-arguments",
      "c22-variable-no-cause",
      "c25-nested-function",
      "c29-helper",
      "c30-promise-reject",
      "c32-thrown-after",
      "k03-subclass-message-only",
    ],
  },
};

const RUNNER = `
console.log = () => undefined;
const has = (e, seen = new Set()) => {
  if (!e || typeof e !== "object" || seen.has(e)) return false;
  seen.add(e);
  if (e instanceof RangeError && e.message === "root") return true;
  return has(e.cause, seen) || (e.errors ?? []).some((x) => has(x, seen));
};
const out = {};
for (const id of JSON.parse(process.argv[2])) {
  try {
    const { attempt } = await import(\`./\${id}.ts\`);
    const value = await attempt();
    out[id] = { ended: "returned " + String(value) };
  } catch (e) {
    out[id] = e instanceof RangeError && e.message === "root"
      ? { ended: "threw the original" }
      : { ended: "threw " + (e?.name ?? typeof e) + ": " + e?.message, original: has(e) };
  }
}
process.stdout.write(JSON.stringify(out));
`;
const behaviour = (dir, ids) => {
  writeFileSync(join(dir, "runner.mjs"), RUNNER);
  const r = l.run(
    process.execPath,
    [
      "--disable-warning=ExperimentalWarning",
      "runner.mjs",
      JSON.stringify(ids),
    ],
    { cwd: dir }
  );
  rmSync(join(dir, "runner.mjs"));
  return JSON.parse(r.stdout);
};
const typeErrors = (dir, files) => {
  const program = l.ts.createProgram([...files.map((f) => join(dir, f))], {
    allowImportingTsExtensions: true,
    lib: ["lib.es2022.d.ts", "lib.dom.d.ts"],
    module: l.ts.ModuleKind.ESNext,
    moduleResolution: l.ts.ModuleResolutionKind.Bundler,
    noEmit: true,
    strict: true,
    target: l.ts.ScriptTarget.ES2022,
    types: [],
  });
  const out = {};
  for (const d of l.ts.getPreEmitDiagnostics(program)) {
    const f = d.file?.fileName.split("/").at(-1);
    (out[f] ??= []).push(
      `TS${d.code} ${l.ts.flattenDiagnosticMessageText(d.messageText, " ").slice(0, 140)}`
    );
  }
  return out;
};

const main = async () => {
  const titles = l.readJson(join(CASES, "titles.json"));
  const ids = Object.keys(titles);
  const files = ids.map((id) => `${id}.ts`);
  if (
    files.length !==
    readdirSync(CASES).filter((f) => /^[chk]\d/u.test(f)).length
  ) {
    throw new Error("titles.json and the cases don't match");
  }
  const work = join(l.TMP, "calibration");
  rmSync(work, { force: true, recursive: true });
  const load = (dir) =>
    new Map(files.map((f) => [f, readFileSync(join(dir, f), "utf8")]));
  const fresh = (label) => {
    const dir = join(l.mkdirp(work), label);
    cpSync(CASES, dir, { recursive: true });
    return dir;
  };
  const reports = async (dir, label) => {
    const { rows } = await l.lintFocus({
      configDir: join(work, "cfg", label),
      cwd: dir,
      texts: load(dir),
    });
    const out = {};
    for (const r of rows) {
      const id = r.file.replace(/\.ts$/u, "");
      ((out[id] ??= {})[r.key] ??= new Set()).add(r.linter);
    }
    return {
      out: Object.fromEntries(
        Object.entries(out).map(([id, ks]) => [
          id,
          Object.fromEntries(
            Object.entries(ks).map(([k, v]) => [
              k,
              LINTERS.filter((x) => v.has(x)),
            ])
          ),
        ])
      ),
      rows,
    };
  };
  const base = fresh("base");
  const before = await reports(base, "base");
  const ranBefore = behaviour(base, ids);
  const typesBefore = typeErrors(base, files);
  const settings = await l.focusSettings();

  const settle = (dir, pass) => {
    for (let i = 0; i < 10; i += 1) {
      const a = JSON.stringify([...load(dir)]);
      pass();
      if (a === JSON.stringify([...load(dir)])) {
        break;
      }
    }
  };
  const cfg = join(work, "cfg");
  const ox = (configFile, mode) => (dir) =>
    settle(dir, () => l.oxlintFix({ configFile, cwd: dir, files, mode }));
  const biome = l.writeBiomePresetConfig(join(cfg, "biome-preset"));
  const paths = {
    "oxlint-preset": ox(l.writeOxlintPresetConfig(join(cfg, "ox-preset"), {})),
    "oxlint-preset-dangerously": ox(
      l.writeOxlintPresetConfig(join(cfg, "ox-preset-d"), {}),
      "--fix-dangerously"
    ),
    "oxlint-binding-off": ox(
      l.writeOxlintPresetConfig(join(cfg, "ox-off"), {
        rules: { [BINDING]: "off" },
      })
    ),
    "eslint-focus-rules": (dir) => {
      for (const f of files) {
        writeFileSync(
          join(dir, f),
          l.eslintFix(f, readFileSync(join(dir, f), "utf8"), settings.eslint)
            .output
        );
      }
    },
    "biome-safe": (dir) => l.biomeFix({ configDir: biome, cwd: dir, files }),
    "biome-unsafe": (dir) =>
      settle(dir, () =>
        l.biomeFix({ configDir: biome, cwd: dir, files, unsafe: true })
      ),
  };
  // ESLint's suggestions for the cause rule, applied one at a time
  const suggested = fresh("eslint-suggestions");
  for (const f of files) {
    const text = readFileSync(join(suggested, f), "utf8");
    const m = l
      .eslintVerify(f, text, settings.eslint)
      .find(
        (x) => x.ruleId === "preserve-caught-error" && x.suggestions?.length
      );
    if (m) {
      const { fix } = m.suggestions[0];
      writeFileSync(
        join(suggested, f),
        text.slice(0, fix.range[0]) + fix.text + text.slice(fix.range[1])
      );
    }
  }
  paths["eslint-suggestions"] = null;

  const after = {};
  const original = load(CASES);
  for (const [label, apply] of Object.entries(paths)) {
    const dir = apply ? fresh(label) : suggested;
    apply?.(dir);
    const now = load(dir);
    const left = await reports(dir, label);
    const ran = behaviour(dir, ids);
    const types = typeErrors(dir, files);
    after[label] = Object.fromEntries(
      ids
        .filter((id) => now.get(`${id}.ts`) !== original.get(`${id}.ts`))
        .map((id) => {
          const f = `${id}.ts`;
          const hs = l.inventoryFile(f, now.get(f)).handlers;
          return [
            id,
            {
              code: hs.length
                ? now.get(f).slice(hs[0].start, hs[0].end)
                : "(no handler left)",
              newTypeErrors: (types[f] ?? []).filter(
                (x) => !(typesBefore[f] ?? []).includes(x)
              ),
              reachesOriginal:
                ran[id].original ?? ran[id].ended === "threw the original",
              ran: ran[id].ended,
              reports: left.out[id] ?? {},
            },
          ];
        })
    );
  }
  const cases = Object.fromEntries(
    ids.map((id) => [
      id,
      {
        title: titles[id],
        category: l
          .inventoryFile(`${id}.ts`, original.get(`${id}.ts`))
          .handlers.map((h) => h.category),
        ran: ranBefore[id].ended,
        reachesOriginal:
          ranBefore[id].original ??
          ranBefore[id].ended === "threw the original",
        typeErrors: typesBefore[`${id}.ts`] ?? [],
        reports: before.out[id] ?? {},
      },
    ])
  );
  const silencers = Object.fromEntries(
    Object.entries(SILENCERS).map(([key, { base: b, edits }]) => [
      key,
      {
        base: b,
        reportedBy: cases[b].reports[key] ?? [],
        edits: edits.map((id) => ({
          id,
          title: titles[id],
          stillReportedBy: cases[id].reports[key] ?? [],
          otherReports: Object.fromEntries(
            Object.entries(cases[id].reports).filter(([k]) => k !== key)
          ),
          reachesOriginal: cases[id].reachesOriginal,
        })),
      },
    ])
  );
  const messages = {};
  for (const r of before.rows) {
    const m = ((messages[r.key] ??= {})[r.linter] ??= {});
    m[r.message] = (m[r.message] ?? 0) + 1;
  }
  l.writeJson(join(l.RESULTS_DIR, "calibration.json"), {
    generated: "2026-12-24",
    tools: l.toolVersions(),
    cases,
    after,
    silencers,
    messages,
  });
  for (const id of ids) {
    const c = cases[id];
    console.log(
      id.padEnd(34),
      c.reachesOriginal ? "Y" : "-",
      LINTERS.map(
        (x) =>
          Object.entries(c.reports)
            .filter(([, v]) => v.includes(x))
            .map(([k]) => k)
            .join("+") || "."
      )
        .join(" | ")
        .padEnd(50),
      Object.entries(after)
        .filter(([p, v]) => v[id] && /^[ck]/u.test(id))
        .map(
          ([p, v]) =>
            `${p}:${v[id].reachesOriginal ? "Y" : "-"}${v[id].newTypeErrors.length ? "TS!" : ""}`
        )
        .join(" "),
      c.typeErrors.join(";")
    );
  }
  rmSync(work, { force: true, recursive: true });
};
main();
