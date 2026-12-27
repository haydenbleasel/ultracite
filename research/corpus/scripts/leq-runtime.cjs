// Item 4, the demonstration on real functions: small functions copied out of the corpus
// (calibration/loose-equality/runtime/, each with its source and licence), all of them places where
// the declared type allows undefined and TypeScript accepts `=== null`. Each is run as it is, after
// Oxlint's `--fix-dangerously` with the two rules, and after ESLint's two-sided suggestion.
//
// Usage: LEQ_TMP=<scratch> node research/corpus/scripts/leq-runtime.cjs
// Writes results/loose-equality/runtime.json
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

const DIR = join(l.CALIBRATION_DIR, "runtime");
const RUNNER = `
const out = {};
for (const file of JSON.parse(process.argv[2])) {
  const { calls } = await import("./" + file);
  out[file] = Object.fromEntries(Object.entries(calls).map(([k, f]) => [k, f()]));
}
process.stdout.write(JSON.stringify(out));
`;
const runAll = (dir, files) => {
  writeFileSync(join(dir, "runner.mjs"), RUNNER);
  const r = l.run(
    process.execPath,
    [
      "--disable-warning=ExperimentalWarning",
      "runner.mjs",
      JSON.stringify(files),
    ],
    { cwd: dir }
  );
  if (r.status !== 0) {
    throw new Error(r.stderr);
  }
  return JSON.parse(r.stdout);
};
const typeErrors = (dir, files) => {
  const program = l.ts.createProgram(
    files.map((f) => join(dir, f)),
    {
      lib: ["lib.es2023.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
      module: l.ts.ModuleKind.ESNext,
      moduleResolution: l.ts.ModuleResolutionKind.Bundler,
      noEmit: true,
      strict: true,
      target: l.ts.ScriptTarget.ES2023,
      types: [],
    }
  );
  return l.ts
    .getPreEmitDiagnostics(program)
    .map((d) => `${d.file?.fileName.split("/").at(-1)} TS${d.code}`);
};

const main = async () => {
  const s = await l.settings();
  const files = readdirSync(DIR)
    .filter((f) => f.endsWith(".ts"))
    .sort();
  const work = join(l.TMP, "runtime");
  rmSync(work, { force: true, recursive: true });
  const copy = (name) => {
    const dir = join(l.mkdirp(work), name);
    cpSync(DIR, dir, { recursive: true });
    return dir;
  };
  const before = copy("before");
  const strict = copy("strict");
  l.oxlintFix({
    configFile: l.writeOxlintRuleConfig(join(work, "cfg"), s.oxlint),
    cwd: strict,
    files,
    mode: "--fix-dangerously",
  });
  const both = copy("both");
  for (const f of files) {
    let text = readFileSync(join(both, f), "utf8");
    const fixes = l
      .eslintVerify(f, text, { eqeqeq: s.eslint.eqeqeq })
      .map((m) => (m.suggestions ?? []).at(-1).fix)
      .sort((a, b) => b.range[0] - a.range[0]);
    for (const e of fixes) {
      text = text.slice(0, e.range[0]) + e.text + text.slice(e.range[1]);
    }
    writeFileSync(join(both, f), text);
  }
  const ran = {
    before: runAll(before, files),
    strict: runAll(strict, files),
    both: runAll(both, files),
  };
  const errors = {
    before: typeErrors(before, files),
    strict: typeErrors(strict, files),
    both: typeErrors(both, files),
  };
  const loose = (dir, f) =>
    l
      .inventoryText(f, readFileSync(join(dir, f), "utf8"))
      .comparisons.filter((c) => l.isLoose(c.op)).length;
  const functions = files.map((f) => ({
    id: f.replace(".ts", ""),
    source: readFileSync(join(DIR, f), "utf8").match(/https:\S+/u)[0],
    looseBefore: loose(before, f),
    looseAfter: loose(strict, f),
    calls: Object.keys(ran.before[f]).map((k) => ({
      input: k,
      before: ran.before[f][k],
      afterTheFix: ran.strict[f][k],
      withBothValues: ran.both[f][k],
      changed:
        JSON.stringify(ran.before[f][k]) !== JSON.stringify(ran.strict[f][k]),
    })),
  }));
  const calls = functions.flatMap((f) => f.calls);
  l.writeJson(join(l.RESULTS_DIR, "runtime.json"), {
    generated: l.GENERATED,
    tools: l.toolVersions(),
    typeErrors: errors,
    calls: calls.length,
    changedByTheFix: calls.filter((c) => c.changed).length,
    changedByBothValues: calls.filter(
      (c) => JSON.stringify(c.before) !== JSON.stringify(c.withBothValues)
    ).length,
    functions,
  });
  rmSync(work, { force: true, recursive: true });
  for (const f of functions) {
    console.log(f.id, f.looseBefore, f.looseAfter);
    for (const c of f.calls.filter((x) => x.changed)) {
      console.log(
        "  ",
        c.input,
        JSON.stringify(c.before),
        "→",
        JSON.stringify(c.afterTheFix)
      );
    }
  }
  console.log(JSON.stringify(errors), calls.length);
};
main();
