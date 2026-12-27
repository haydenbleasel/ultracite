// Item 9: hand-written cases through the rules and every fix path of the three linters.
//
// Each case in calibration/loose-equality/cases/ exports `check(value)`. For each one this records
// which linter reports which focus rule (alone, at Ultracite's settings), then applies each fix to a
// copy and records the code it leaves, whether it type-checks, what is still reported, and what
// `check` returns before and after for null, undefined, 0, "", false and NaN, for "0" and "7", and
// for an object that behaves like `document.all`, which V8 makes with `%GetUndetectable()`.
//
// SILENCERS are edits a person or an agent might make instead of the fix, as cases of their own.
// They're also linted with Ultracite's core preset, to see what else has something to say.
//
// Usage: LEQ_TMP=<scratch> node research/corpus/scripts/leq-calibration.cjs
// Writes results/loose-equality/calibration.json
"use strict";

const {
  cpSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const { join } = require("node:path");

const l = require("./leq-lib.cjs");

const CASES = join(l.CALIBRATION_DIR, "cases");
const LINTERS = ["oxlint", "eslint", "biome"];
const INPUTS = [
  "null",
  "undefined",
  "0",
  '""',
  "false",
  "NaN",
  '"0"',
  '"7"',
  "document.all",
];
const EMPTY = ["null", "undefined"];
const RUNNER = `
const values = [null, undefined, 0, "", false, NaN, "0", "7", %GetUndetectable()];
const out = {};
for (const file of JSON.parse(process.argv[2])) {
  const { check } = await import("./" + file);
  out[file] = [];
  for (const v of values) {
    try {
      out[file].push(String(await check(v)));
    } catch (e) {
      out[file].push("threw " + e?.name);
    }
  }
}
process.stdout.write(JSON.stringify(out));
`;
const behaviour = (dir, files) => {
  writeFileSync(join(dir, "runner.mjs"), RUNNER);
  const r = l.run(
    process.execPath,
    [
      "--allow-natives-syntax",
      "--disable-warning=ExperimentalWarning",
      "runner.mjs",
      JSON.stringify(files),
    ],
    { cwd: dir }
  );
  rmSync(join(dir, "runner.mjs"));
  if (r.status !== 0) {
    throw new Error(r.stderr);
  }
  return JSON.parse(r.stdout);
};
const typeErrors = (dir, files) => {
  const out = Object.fromEntries(files.map((f) => [f, []]));
  const program = l.ts.createProgram(
    files.map((f) => join(dir, f)),
    {
      jsx: l.ts.JsxEmit.React,
      lib: ["lib.es2023.d.ts", "lib.dom.d.ts"],
      module: l.ts.ModuleKind.ESNext,
      moduleResolution: l.ts.ModuleResolutionKind.Bundler,
      noEmit: true,
      strict: true,
      target: l.ts.ScriptTarget.ES2023,
      types: [],
    }
  );
  for (const d of l.ts.getPreEmitDiagnostics(program)) {
    out[d.file.fileName.split("/").at(-1)].push(
      `TS${d.code} ${l.ts.flattenDiagnosticMessageText(d.messageText, " ").slice(0, 160)}`
    );
  }
  return out;
};
// the text of the first statement that differs, or the last statement: enough to show the edit
const shown = (before, after) => {
  const a = before.split("\n");
  const b = after.split("\n");
  let i = 0;
  while (i < b.length && a[i] === b[i]) {
    i += 1;
  }
  let j = 0;
  while (j < b.length - i && a.at(-1 - j) === b.at(-1 - j)) {
    j += 1;
  }
  return b
    .slice(i, b.length - j)
    .map((x) => x.trim())
    .join(" ");
};

// Which comparisons TypeScript itself rejects under `strict`, loose and strict alike (TS2367, "no
// overlap"): with `number == string` a type error, that mistake needs an `any` or a union to compile.
const OVERLAP = [
  ["number", "string"],
  ["number", "string | number"],
  ["number", "string | undefined"],
  ["any", "string"],
  ["unknown", "string"],
  ["boolean", "string"],
  ["string | null", "string | undefined"],
  ["string", "null"],
  ["string", "undefined"],
  ["string | null", "undefined"],
  ["string | undefined", "null"],
];
const overlap = () => {
  const dir = l.mkdirp(join(l.TMP, "overlap"));
  const files = OVERLAP.flatMap(([a, b], i) =>
    ["==", "==="].map((op, k) => {
      const f = `p${i}${k}.ts`;
      const literal = b === "null" || b === "undefined";
      writeFileSync(
        join(dir, f),
        `export const f = (a: ${a}${literal ? "" : `, b: ${b}`}) => a ${op} ${literal ? b : "b"};\n`
      );
      return f;
    })
  );
  const errors = typeErrors(dir, files);
  rmSync(dir, { force: true, recursive: true });
  return OVERLAP.map(([left, right], i) => ({
    left,
    right,
    loose: errors[`p${i}0.ts`],
    strict: errors[`p${i}1.ts`],
  }));
};

const main = async () => {
  const titles = l.readJson(join(CASES, "titles.json"));
  const files = readdirSync(CASES)
    .filter((f) => /\.tsx?$/u.test(f))
    .sort();
  const idOf = (f) => f.replace(/\.tsx?$/u, "");
  if (files.map(idOf).join() !== Object.keys(titles).sort().join()) {
    throw new Error("titles.json and the cases don't match");
  }
  const runnable = files.filter((f) => f.endsWith(".ts"));
  const s = await l.settings();
  const work = join(l.TMP, "calibration");
  rmSync(work, { force: true, recursive: true });
  const cfg = (n) => join(work, "cfg", n);
  const load = (dir) =>
    new Map(files.map((f) => [f, readFileSync(join(dir, f), "utf8")]));
  const fresh = (label) => {
    const dir = join(l.mkdirp(work), label.replaceAll(/\W+/gu, "-"));
    cpSync(CASES, dir, { recursive: true });
    return dir;
  };
  const oxAlone = l.writeOxlintRuleConfig(cfg("ox"), s.oxlint);
  const bothBiome = l.biomeRules(s, ["noDoubleEquals", "noEqualsToNull"]);
  const biomeAlone = l.writeBiomeConfig(cfg("biome"), bothBiome);
  const reports = (dir) => {
    const out = {};
    const messages = [];
    const add = (linter, file, rule, message) => {
      ((out[idOf(file)] ??= {})[linter] ??= new Set()).add(rule);
      messages.push({ file, linter, message, rule });
    };
    for (const d of l.runOxlint({ configFile: oxAlone, cwd: dir, files })
      .diagnostics) {
      add("oxlint", d.file, d.rule, `${d.message} — help: ${d.help}`);
    }
    for (const [f, text] of load(dir)) {
      for (const m of l
        .eslintVerify(f, text, s.eslint)
        .filter((x) => x.ruleId in s.eslint)) {
        add("eslint", f, m.ruleId, m.message);
      }
    }
    for (const d of l.runBiome({ configDir: biomeAlone, cwd: dir, files })) {
      if (["noDoubleEquals", "noEqualsToNull"].includes(d.rule)) {
        add("biome", d.file, d.rule, d.message);
      }
    }
    return {
      byCase: Object.fromEntries(
        Object.entries(out).map(([id, x]) => [
          id,
          Object.fromEntries(
            LINTERS.filter((k) => x[k]).map((k) => [k, [...x[k]].sort()])
          ),
        ])
      ),
      messages,
    };
  };
  const settle = (dir, pass) => {
    for (let i = 0; i < 10; i += 1) {
      const a = JSON.stringify([...load(dir)]);
      pass();
      if (a === JSON.stringify([...load(dir)])) {
        return;
      }
    }
  };
  const suggestions = (rule, pick) => (dir) => {
    for (const [f, before] of load(dir)) {
      let text = before;
      const edits = l
        .eslintVerify(f, text, { [rule]: s.eslint[rule] })
        .map((m) => m.fix ?? pick(m.suggestions ?? [])?.fix)
        .filter(Boolean)
        .sort((a, b) => b.range[0] - a.range[0]);
      for (const e of edits) {
        text = text.slice(0, e.range[0]) + e.text + text.slice(e.range[1]);
      }
      writeFileSync(join(dir, f), text);
    }
  };
  const paths = {
    "Oxlint --fix": (dir) =>
      settle(dir, () => l.oxlintFix({ configFile: oxAlone, cwd: dir, files })),
    "Oxlint --fix-dangerously": (dir) =>
      settle(dir, () =>
        l.oxlintFix({
          configFile: oxAlone,
          cwd: dir,
          files,
          mode: "--fix-dangerously",
        })
      ),
    "ESLint --fix": (dir) => {
      for (const [f, text] of load(dir)) {
        writeFileSync(join(dir, f), l.eslintFix(f, text, s.eslint).output);
      }
    },
    "ESLint eqeqeq, first suggestion": suggestions("eqeqeq", (x) => x[0]),
    "ESLint eqeqeq, last suggestion": suggestions("eqeqeq", (x) => x.at(-1)),
    "ESLint no-eq-null, first suggestion": suggestions(
      "no-eq-null",
      (x) => x[0]
    ),
    "ESLint no-eq-null, last suggestion": suggestions("no-eq-null", (x) =>
      x.at(-1)
    ),
    "Biome --write": (dir) =>
      l.biomeFix({ configDir: biomeAlone, cwd: dir, files }),
    "Biome --write --unsafe": (dir) =>
      settle(dir, () =>
        l.biomeFix({ configDir: biomeAlone, cwd: dir, files, unsafe: true })
      ),
  };

  const original = load(CASES);
  const base = fresh("base");
  const before = reports(base);
  const ranBefore = behaviour(base, runnable);
  const typesBefore = typeErrors(base, files);
  const presetOf = {};
  const preset = l.writeOxlintPresetConfig(cfg("preset"), {
    presets: ["core"],
  });
  for (const d of l.runOxlint({ configFile: preset, cwd: base, files })
    .diagnostics) {
    (presetOf[idOf(d.file)] ??= new Set()).add(d.rule);
  }
  const results = (f, ran) =>
    ran[f] ? Object.fromEntries(INPUTS.map((k, i) => [k, ran[f][i]])) : null;
  const differs = (f, a, b) =>
    a[f] && b[f] ? INPUTS.filter((_, i) => a[f][i] !== b[f][i]) : [];
  const cases = Object.fromEntries(
    files.map((f) => [
      idOf(f),
      {
        title: titles[idOf(f)],
        reports: before.byCase[idOf(f)] ?? {},
        typeErrors: typesBefore[f],
        returns: results(f, ranBefore),
        fixes: {},
      },
    ])
  );
  const perPath = {};
  for (const [label, apply] of Object.entries(paths)) {
    const dir = fresh(label);
    apply(dir);
    const now = load(dir);
    const left = reports(dir);
    const ran = behaviour(dir, runnable);
    const types = typeErrors(dir, files);
    const mine = files.filter((f) => /^[no]/u.test(f));
    perPath[label] = { changed: 0, sameResults: 0, otherResults: [] };
    for (const f of files) {
      if (now.get(f) === original.get(f)) {
        continue;
      }
      const changedFor = differs(f, ranBefore, ran);
      cases[idOf(f)].fixes[label] = {
        code: shown(original.get(f), now.get(f)),
        differsOn: changedFor,
        newTypeErrors: types[f].filter((x) => !typesBefore[f].includes(x)),
        stillReportedBy: left.byCase[idOf(f)] ?? {},
      };
      if (mine.includes(f)) {
        perPath[label].changed += 1;
        // document.all is counted apart: nothing but a loose comparison finds it
        if (changedFor.some((k) => k !== "document.all")) {
          perPath[label].otherResults.push({ case: idOf(f), on: changedFor });
        } else {
          perPath[label].sameResults += 1;
        }
      }
    }
  }
  const silencer = (baseId, prefix) => {
    const baseFile = `${baseId}.ts`;
    return files
      .filter((f) => f.startsWith(prefix))
      .map((f) => ({
        id: idOf(f),
        title: titles[idOf(f)],
        stillReportedBy: before.byCase[idOf(f)] ?? {},
        differsOn: differs(baseFile, ranBefore, { [baseFile]: ranBefore[f] }),
        typeErrors: typesBefore[f],
        otherRulesInCore: [...(presetOf[idOf(f)] ?? [])]
          .filter((r) => !(presetOf[baseId] ?? new Set()).has(r))
          .sort(),
      }));
  };
  const messages = {};
  for (const m of before.messages) {
    const at = ((messages[m.linter] ??= {})[m.rule] ??= {});
    at[m.message] = (at[m.message] ?? 0) + 1;
  }
  l.writeJson(join(l.RESULTS_DIR, "calibration.json"), {
    generated: l.GENERATED,
    tools: l.toolVersions(),
    inputs: INPUTS,
    note: `document.all stands for an object V8 marks as undetectable: \`== null\` is true for it. ${EMPTY.join(" and ")} are the two empty values.`,
    typescriptRejects: overlap(),
    perPath,
    cases,
    silencers: {
      "value == null": silencer("n01-null-right", "s"),
      "user.id == value": silencer("o13-two-expressions", "t"),
    },
    messages,
  });
  rmSync(work, { force: true, recursive: true });
  for (const [id, c] of Object.entries(cases)) {
    console.log(
      id.padEnd(24),
      JSON.stringify(c.reports),
      c.typeErrors.join("; ").slice(0, 80)
    );
    for (const [k, x] of Object.entries(c.fixes)) {
      console.log(
        "    ",
        k.padEnd(38),
        x.code.slice(0, 110),
        x.differsOn.length ? `≠ ${x.differsOn}` : "",
        x.newTypeErrors.join("; ").slice(0, 70),
        Object.keys(x.stillReportedBy).length ? "still" : ""
      );
    }
  }
};
main();
