// Item 4, the demonstration: Oxlint's dangerous fix for `eqeqeq` and `no-eq-null`, applied to a
// copy of the installed TypeScript package, and then that copy used as a compiler.
//
// Every comparison with `null` in the package's bundled JavaScript was written by its bundler, not
// by a person: TypeScript is built with esbuild for ES2020 and Node 14.17 (Herebyfile.mjs), and
// esbuild compiles `a?.b` to `a == null ? void 0 : a.b` for that target. The inventory below checks
// it: each one is followed by `? void 0 :`. So this shows what the edit does to compiled optional
// chaining. It isn't a sample of code people write.
//
// Copies: `untouched`; `fixed` (both rules at Ultracite's settings, `--fix-dangerously` until
// nothing changes); `not null` (the same fix with comparisons with null left alone, which is
// `eqeqeq` with `null: "ignore"`); `both values` (this script writes `x === null || x === void 0`,
// or `(_a = x) === null || _a === void 0` where the bundler used a temporary).
//
// The installed package is only read. Copies go in the scratch folder.
//
// Usage: LEQ_TMP=<scratch> node research/corpus/scripts/leq-tsc-demo.cjs
// Writes results/loose-equality/tsc-demo.json
"use strict";

const {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const { dirname, join } = require("node:path");

const l = require("./leq-lib.cjs");

const DIR = join(l.TMP, "tsc-demo");
const LIB = dirname(require.resolve("typescript", { paths: [l.CLI] }));
const BUNDLES = ["_tsc.js", "typescript.js"];

const PROJECTS = {
  "one correct file": {
    "index.ts":
      'export const greet = (name: string): string => `Hello, ${name}`;\n\nconst people = new Map([["ada", 36]]);\nexport const age: number | undefined = people.get("ada");\n',
  },
  "one file with a type error": {
    "index.ts": 'export const total: number = "three";\n',
  },
  "two files, one importing the other": {
    "label.ts":
      'export interface Row {\n  label?: string | null;\n}\n\nexport const labelOf = (row: Row): string => row.label ?? "none";\n',
    "index.ts":
      'import { labelOf } from "./label";\n\nexport const labels = [{ label: "a" }, {}].map(labelOf);\n',
  },
};
const TSCONFIG = {
  compilerOptions: {
    lib: ["ES2023"],
    module: "preserve",
    moduleResolution: "bundler",
    noEmit: true,
    strict: true,
    target: "es2023",
    types: [],
  },
  include: ["**/*.ts"],
};
const API = `
const { join } = require("node:path");
const ts = require(join(process.argv[2], "typescript.js"));
const cfg = ts.getParsedCommandLineOfConfigFile(join(process.argv[3], "tsconfig.json"), {}, {
  ...ts.sys,
  onUnRecoverableConfigFileDiagnostic: (d) => { throw new Error(ts.flattenDiagnosticMessageText(d.messageText, " ")); },
});
const p = ts.createProgram(cfg.fileNames, cfg.options);
const found = ts.getPreEmitDiagnostics(p);
for (const d of found) console.log("TS" + d.code + " " + ts.flattenDiagnosticMessageText(d.messageText, " "));
process.exitCode = found.length > 0 ? 1 : 0;
`;

const isCompiled = (text, c) =>
  /^\s*\? void 0 :/u.test(text.slice(c.end, c.end + 16));
const isTemporary = (c) => /^\(?_[a-z\d]+(?: = |$)/iu.test(c.left);
const inventory = (dir, file) => {
  const text = readFileSync(join(dir, file), "utf8");
  const loose = l
    .inventoryText(file, text)
    .comparisons.filter((c) => l.isLoose(c.op));
  const nul = loose.filter((c) => c.cls === "null");
  return { loose, nul, text };
};
const bothValues = (dir, file) => {
  const { nul, text } = inventory(dir, file);
  // insertions, because one comparison often sits inside the operand of another
  const edits = nul.flatMap((c) => {
    const left = text.slice(c.start, c.opAt).trim();
    const again = /^\((_[a-z\d]+) = /iu.exec(left)?.[1] ?? left;
    return [
      { at: c.start, put: "(" },
      { at: c.opAt + 2, put: "=" },
      { at: c.end, put: ` || ${again} === void 0)` },
    ];
  });
  let out = "";
  let from = 0;
  for (const e of edits.sort((x, y) => x.at - y.at)) {
    out += text.slice(from, e.at) + e.put;
    from = e.at;
  }
  writeFileSync(join(dir, file), out + text.slice(from));
};
const tidy = (s, dirs) => {
  let out = s;
  for (const d of dirs) {
    out = out.replaceAll(d, "<tmp>");
  }
  return l.scrub(out);
};
// the error, and the source line of the bundle it was thrown from
const crashOf = (stderr, copyDir) => {
  const error = /^(?:\w*Error): .*$/mu.exec(stderr)?.[0] ?? null;
  if (!error) {
    return null;
  }
  const at = [
    ...stderr.matchAll(/\(?([^\s()]+\/(_tsc|typescript)\.js):(\d+):\d+\)?/gu),
  ][0];
  const line = at ? Number(at[3]) : null;
  const source = line
    ? readFileSync(join(copyDir, `${at[2]}.js`), "utf8")
        .split("\n")
        [line - 1].trim()
    : null;
  return { error, file: at ? `lib/${at[2]}.js` : null, line, source };
};

const main = async () => {
  const s = await l.settings();
  rmSync(DIR, { force: true, recursive: true });
  mkdirSync(DIR, { recursive: true });
  const real = realpathSync(DIR);
  const libs = readdirSync(LIB).filter(
    (f) => /^lib\..*\.d\.ts$/u.test(f) || BUNDLES.includes(f)
  );
  const COPIES = ["untouched", "fixed", "not null", "both values"];
  const dirs = {};
  for (const name of COPIES) {
    dirs[name] = join(real, name.replaceAll(" ", "-"), "lib");
    mkdirSync(dirs[name], { recursive: true });
    for (const f of libs) {
      cpSync(join(LIB, f), join(dirs[name], f));
    }
    // the bundles are CommonJS, and Node looks for the nearest package.json to know it
    writeFileSync(
      join(dirs[name], "..", "package.json"),
      '{ "type": "commonjs", "version": "6.0.3" }\n'
    );
  }
  const fixWith = (dir, rules, label) => {
    const configFile = l.writeOxlintRuleConfig(
      join(real, `cfg-${label}`),
      rules
    );
    let passes = 0;
    let before;
    do {
      before = BUNDLES.map((f) => readFileSync(join(dir, f), "utf8"));
      l.oxlintFix({
        configFile,
        cwd: dir,
        files: BUNDLES,
        mode: "--fix-dangerously",
      });
      passes += 1;
    } while (
      passes < 10 &&
      BUNDLES.some((f, i) => readFileSync(join(dir, f), "utf8") !== before[i])
    );
    return passes;
  };
  const passes = {
    fixed: fixWith(dirs.fixed, s.oxlint, "fixed"),
    "not null": fixWith(
      dirs["not null"],
      { eqeqeq: ["error", "always", { null: "ignore" }] },
      "not-null"
    ),
  };
  for (const f of BUNDLES) {
    bothValues(dirs["both values"], f);
  }
  const bundles = {};
  for (const f of BUNDLES) {
    const was = inventory(LIB, f);
    const lines = was.text.split("\n");
    bundles[`lib/${f}`] = {
      bytes: was.text.length,
      looseComparisons: was.loose.length,
      withNull: was.nul.length,
      followedByVoid0: was.nul.filter((c) => isCompiled(was.text, c)).length,
      withBundlerTemporary: was.nul.filter(isTemporary).length,
      notFollowedByVoid0: was.nul
        .filter((c) => !isCompiled(was.text, c))
        .map((c) => c.line),
      changed: Object.fromEntries(
        COPIES.slice(1).map((name) => {
          const now = inventory(dirs[name], f);
          const nowLines = now.text.split("\n");
          return [
            name,
            {
              looseLeft: now.loose.length,
              comparisonsChanged: was.loose.length - now.loose.length,
              linesChanged: lines.filter((x, i) => x !== nowLines[i]).length,
            },
          ];
        })
      ),
    };
  }
  // the projects
  const api = join(real, "api.cjs");
  writeFileSync(api, API);
  const projects = {};
  for (const [name, files] of Object.entries(PROJECTS)) {
    const dir = join(real, "projects", name.replaceAll(/\W+/gu, "-"));
    mkdirSync(dir, { recursive: true });
    for (const [f, text] of Object.entries(files)) {
      writeFileSync(join(dir, f), text);
    }
    writeFileSync(
      join(dir, "tsconfig.json"),
      JSON.stringify(TSCONFIG, null, 2)
    );
    projects[name] = dir;
  }
  // and the prepared subjects (item 10), copied, when they exist
  if (existsSync(l.EXAMPLES_DIR)) {
    for (const name of readdirSync(l.EXAMPLES_DIR, { withFileTypes: true })) {
      const from = join(l.EXAMPLES_DIR, name.name, "project");
      if (name.isDirectory() && existsSync(join(from, "tsconfig.json"))) {
        const dir = join(real, "projects", name.name);
        cpSync(from, dir, { recursive: true });
        projects[`experiment subject ${name.name}`] = dir;
      }
    }
  }
  const runs = [];
  for (const [project, dir] of Object.entries(projects)) {
    for (const name of COPIES) {
      for (const how of ["tsc", "API"]) {
        const r = l.run(
          process.execPath,
          how === "tsc"
            ? [join(dirs[name], "_tsc.js"), "-p", dir]
            : [api, dirs[name], dir],
          { cwd: dir, timeout: 60_000 }
        );
        const crash = crashOf(r.stderr, dirs[name]);
        runs.push({
          project,
          copy: name,
          how:
            how === "tsc"
              ? "lib/_tsc.js -p <project>"
              : "lib/typescript.js through its API",
          exit: r.status,
          crash: crash && { ...crash, error: tidy(crash.error, [real, DIR]) },
          output: tidy(r.stdout, [real, DIR]).trim().slice(0, 600),
          stderr: crash ? "" : tidy(r.stderr, [real, DIR]).trim().slice(0, 600),
        });
      }
    }
  }
  const same = (a, b) =>
    a.exit === b.exit && a.output === b.output && !a.crash && !b.crash;
  const against = {};
  for (const name of COPIES.slice(1)) {
    const mine = runs.filter((r) => r.copy === name);
    against[name] = {
      runs: mine.length,
      sameAsUntouched: mine.filter((r) =>
        same(
          r,
          runs.find(
            (x) =>
              x.copy === "untouched" &&
              x.project === r.project &&
              x.how === r.how
          )
        )
      ).length,
      crashed: mine.filter((r) => r.crash).length,
    };
  }
  l.writeJson(join(l.RESULTS_DIR, "tsc-demo.json"), {
    generated: l.GENERATED,
    tools: l.toolVersions(),
    ultraciteSha: l.gitHead(l.ULTRACITE),
    typescript: l.pkgJson("typescript", l.CLI).version,
    note: "Compiled code, not code a person wrote: every comparison with null in both bundles is what the bundler writes for `?.`. Scratch copies; the installed package is only read.",
    passes,
    bundles,
    against,
    runs,
  });
  rmSync(DIR, { force: true, recursive: true });
  console.log(JSON.stringify(bundles, null, 1));
  console.log(against);
  for (const r of runs) {
    console.log(
      r.project,
      "|",
      r.copy,
      "|",
      r.how,
      "|",
      r.exit,
      "|",
      r.crash?.error ?? r.output ?? "",
      "|",
      r.crash?.source?.slice(0, 160) ?? "",
      r.stderr.slice(0, 200)
    );
  }
};
main();
