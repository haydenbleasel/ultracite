// Item 10: can the test fail, and is it reported?
//
// Each case in calibration/test-assertions/cases.txt becomes a Vitest, a Jest (imports and globals)
// and a bun:test file. It runs under `bun test` against the right version of a small module and three
// broken ones, and is linted with Ultracite's presets (at 8881828c) in Oxlint, ESLint, Biome and
// `bun lint`. Then every fix path runs on every case, and a case whose text changed runs again. The
// silencing edits get the same treatment.
//
// The code runs in Bun whatever import the linted file has, because Vitest and Jest aren't installed
// here. Cases that need something Bun's runner lacks are marked and not run.
//
// Usage: TA_TMP=<scratch dir> node research/corpus/scripts/ta-calibration.cjs
// Writes results/test-assertions/calibration.json. About two minutes.
"use strict";

const { spawnSync } = require("node:child_process");
const { mkdirSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { pathToFileURL } = require("node:url");

const l = require("./ta-lib.cjs");

const { unbound } = require("./ta-fixes.cjs");

const CLI = join(l.ULTRACITE, "packages/cli");
const WORK = join(l.TMP, "calibration");
const VERSIONS = ["right", "wrong", "empty", "throws"];
const FORMS = {
  vitest: { from: "vitest", preset: "vitest" },
  "vitest globals": { from: null, preset: "vitest" },
  jest: { from: "@jest/globals", preset: "jest" },
  "jest globals": { from: null, preset: "jest" },
  "bun, Vitest preset": { from: "bun:test", preset: "vitest" },
  "bun, Jest preset": { from: "bun:test", preset: "jest" },
};
const STOCK = [
  "find",
  "isAllowed",
  "isAllowedNow",
  "labels",
  "load",
  "notify",
  "parse",
  "refuse",
  "reply",
  "save",
  "total",
];
const API = ["describe", "expect", "expectTypeOf", "it", "test", "vi", "xtest"];
// The rules that ask whether a test can fail, and three more that touch the question.
const ASKS = new Set([
  ...Object.values(l.FOCUS).map((x) => x.rule),
  "prefer-ending-with-an-expect",
]);
const NEAR = new Set([
  "prefer-called-with",
  "no-commented-out-tests",
  "warn-todo",
]);
const BIOME_ASKS = new Set(
  Object.values(l.FOCUS)
    .map((x) => x.biome)
    .filter(Boolean)
);
// Rules from the core presets that say something about the same line.
const CORE =
  /^(?:no-unused-expressions|no-self-compare|no-unreachable|no-empty-function|no-constant-condition|no-constant-binary-expression|no-empty|promise\/.*|unicorn\/no-(?:array-for-each|useless-.*)|unicorn\/prefer-ternary|typescript\/no-floating-promises|noSelfCompare|noUnreachable|noFloatingPromises|noUnusedExpressions|noEmptyBlockStatements|noForEach|useIterableCallbackReturn|default-case)$/u;

const readCases = (name) => {
  const out = [];
  for (const block of readFileSync(join(l.CALIBRATION_DIR, name), "utf8")
    .split(/^=== /mu)
    .slice(1)) {
    const at = block.indexOf("\n");
    const [id, group, title, notes = "", seen] = block
      .slice(0, at)
      .split(" | ")
      .map((x) => x.trim());
    out.push({
      code: block.slice(at + 1).trim(),
      group,
      id,
      notes: notes.split(/\s+/u).filter(Boolean),
      right: notes,
      seen,
      title,
    });
  }
  return out;
};
const formsOf = (c) => {
  const only = c.notes.filter((n) =>
    ["bun", "jest-globals", "vitest"].includes(n)
  );
  return Object.keys(FORMS).filter(
    (f) =>
      only.length === 0 ||
      (only.includes("jest-globals") && f === "jest globals") ||
      (only.includes("vitest") && f.startsWith("vitest")) ||
      (only.includes("bun") && f.startsWith("bun"))
  );
};
const uses = (code, name) =>
  new RegExp(String.raw`(?<![\w.$"'])${name}\b(?!["'])`, "u").test(
    code.replaceAll(/\/\/.*$/gmu, "").replaceAll(/"[^"\n]*"/gu, '""')
  );
const fileFor = (c, from, preset = "vitest") => {
  const jest = from === "@jest/globals" || (from === null && preset === "jest");
  let { code } = c;
  if (jest) {
    code = code.replaceAll("vi.fn", "jest.fn");
  }
  const own = code.match(/^import .*$/gmu) ?? [];
  code = code.replaceAll(/^import .*\n/gmu, "");
  const api = [...API, "jest"].filter((n) => uses(code, n));
  const stock = STOCK.filter((n) => uses(code, n));
  const head = [
    ...own,
    ...(from && api.length > 0
      ? [`import { ${api.join(", ")} } from "${from}";`]
      : []),
    ...(stock.length > 0
      ? [`import { ${stock.join(", ")} } from "./stock";`]
      : []),
  ];
  return `${head.join("\n")}${head.length > 0 ? "\n\n" : ""}${code}\n`;
};

// ── running ────────────────────────────────────────────────────────────
const toBun = (text) =>
  text
    .replaceAll(/from "(?:vitest|@jest\/globals)"/gu, 'from "bun:test"')
    .replaceAll("jest.fn", "vi.fn")
    .replaceAll(
      /import \{([^}]*)\bjest\b([^}]*)\} from "bun:test"/gu,
      'import {$1vi$2} from "bun:test"'
    );
const stockOf = Object.fromEntries(
  VERSIONS.map((v) => [
    v,
    readFileSync(join(l.CALIBRATION_DIR, "stock", `${v}.ts`), "utf8"),
  ])
);
const ran = new Map();
const runOne = (text, version) => {
  const key = `${version}\n${text}`;
  if (ran.has(key)) {
    return ran.get(key);
  }
  const dir = join(WORK, "run");
  rmSync(dir, { force: true, recursive: true });
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "case.test.ts"), text);
  writeFileSync(join(dir, "stock.ts"), stockOf[version]);
  const env = { HOME: dir, NO_COLOR: "1", PATH: process.env.PATH };
  const r = spawnSync("bun", ["test", "--timeout", "1500", "./case.test.ts"], {
    cwd: dir,
    encoding: "utf8",
    env,
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 20_000,
  });
  const out = `${r.stdout}\n${r.stderr}`;
  const n = (word) =>
    Number(
      new RegExp(String.raw`^\s*(\d+) ${word}$`, "mu").exec(out)?.[1] ?? 0
    );
  const [pass, fail, skip, todo, errors] = [
    "pass",
    "fail",
    "skip",
    "todo",
    "errors?",
  ].map(n);
  const verdict =
    errors > 0 && pass + fail === 0
      ? "doesn't load"
      : fail > 0
        ? "fails"
        : errors > 0
          ? "passes, and the run fails on a stray error"
          : pass > 0
            ? "passes"
            : "doesn't run";
  const result = {
    error: /^(?:error|\w*Error): .*$/mu.exec(out)?.[0]?.slice(0, 160),
    errors,
    fail,
    pass,
    skip: skip + todo,
    verdict,
  };
  ran.set(key, result);
  return result;
};
const verdicts = (text) =>
  Object.fromEntries(VERSIONS.map((v) => [v, runOne(toBun(text), v).verdict]));
// Whether a test can tell a broken version from the right one.
// Bun holds the test until an un-awaited `.resolves` or `.rejects` settles. Vitest and Jest don't, so
// what Bun says about those two cases isn't what those runners do.
const BUN_WAITS = new Set([
  "not-awaited-resolves",
  "not-awaited-rejects",
  "void-it",
]);
const canFail = (v) => {
  if (v.right === "doesn't run") {
    return "doesn't run";
  }
  if (v.right !== "passes") {
    return "already fails";
  }
  const bad = VERSIONS.slice(1).filter((x) => v[x] !== "passes");
  return bad.length === 3
    ? "catches all three"
    : v.wrong !== "passes"
      ? "catches a wrong value"
      : v.empty !== "passes"
        ? "catches nothing coming back"
        : v.throws !== "passes"
          ? "catches only an exception"
          : "can't fail";
};

// ── linting ────────────────────────────────────────────────────────────
const short = (r) => r.replace(/^(?:vitest|jest)\//u, "");
const bunConfig = (dir, preset) => {
  mkdirSync(dir, { recursive: true });
  const url = (p) =>
    JSON.stringify(
      pathToFileURL(join(CLI, "config", p)).href.replace("file://", "")
    );
  writeFileSync(
    join(dir, "oxlint.config.ts"),
    `import { defineConfig } from ${url("bun/index.mjs")};\nimport preset from ${url(`oxlint/${preset}/index.mjs`)};\nexport default defineConfig({ extends: [preset] });\n`
  );
};
const parseOx = (stdout) => {
  const i = stdout.indexOf("{");
  return i === -1 ? [] : JSON.parse(stdout.slice(i)).diagnostics;
};
let settings;
const lintDir = async (dir, files, preset) => {
  const s = settings[preset];
  const found = new Map(files.map((f) => [f, {}]));
  const add = (linter, file, rule, message) => {
    const row = found.get(file);
    if (row) {
      (row[linter] ??= []).push({ message, rule: short(rule) });
    }
  };
  const cfg = join(WORK, "cfg", preset);
  const configFile = l.writeOxlintRuleConfig(
    join(cfg, "ox"),
    Object.fromEntries(
      Object.entries(s.oxlint.rules).filter(([k]) => k.startsWith(`${preset}/`))
    ),
    { plugins: [preset] }
  );
  for (const d of l.runOxlint({ configFile, cwd: dir, files }).diagnostics) {
    if (d.rule.startsWith(`${preset}/`)) {
      add("oxlint", d.file, d.rule, d.message);
    }
  }
  const core = l.writeOxlintPresetConfig(join(cfg, "ox-core"), {
    presets: ["core"],
  });
  for (const d of l.runOxlint({ configFile: core, cwd: dir, files })
    .diagnostics) {
    if (CORE.test(d.rule)) {
      add("oxlint core", d.file, d.rule, d.message);
    }
  }
  const e = await l.eslintFor(preset);
  const full = l.eslintTestConfig(e, null);
  for (const f of files) {
    const text = readFileSync(join(dir, f), "utf8");
    let r;
    try {
      r = e.linter.verify(text, full, { filename: f });
    } catch (error) {
      add("eslint", f, "stopped", error.message.split("\n")[0]);
      r = e.linter.verify(text, [{ ...full[0], settings: {} }], {
        filename: f,
      });
    }
    for (const m of r) {
      add("eslint", f, m.ruleId ?? "parse", m.message);
    }
  }
  const byGroup = {};
  for (const [r, { group, setting }] of Object.entries(s.biome)) {
    (byGroup[group] ??= {})[r] = setting;
  }
  for (const d of l.runBiome({
    configDir: l.writeBiomeConfig(join(cfg, "biome"), byGroup),
    cwd: dir,
    files,
  })) {
    add("biome", d.file, d.rule, d.message);
  }
  for (const d of l.runBiome({
    configDir: l.writeBiomePresetConfig(join(cfg, "biome-core"), ["core"]),
    cwd: dir,
    files,
  })) {
    if (CORE.test(d.rule)) {
      add("biome core", d.file, d.rule, d.message);
    }
  }
  bunConfig(dir, preset);
  const b = spawnSync(
    "bun",
    ["lint", "--no-script", "--format", "json", ...files],
    {
      cwd: dir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 60_000,
    }
  );
  rmSync(join(dir, "oxlint.config.ts"));
  for (const d of parseOx(b.stdout)) {
    const m = /^(vitest|jest)\((.+)\)$/u.exec(d.code ?? "");
    if (m) {
      add("bun lint", d.filename, m[2], d.message);
    }
  }
  if (b.status === 2 || (b.status !== 0 && b.stdout.length === 0)) {
    throw new Error(`bun lint: ${b.stderr.slice(0, 600)}`);
  }
  return found;
};
const LINTERS = ["oxlint", "eslint", "biome", "bun lint"];
const askedBy = (found) =>
  Object.fromEntries(
    LINTERS.map((k) => [
      k,
      [
        ...new Set(
          (found[k] ?? [])
            .map((x) => x.rule)
            .filter((r) => (k === "biome" ? BIOME_ASKS : ASKS).has(r))
        ),
      ],
    ])
  );
const nearBy = (found) =>
  Object.fromEntries(
    LINTERS.map((k) => [
      k,
      [
        ...new Set(
          (found[k] ?? []).map((x) => x.rule).filter((r) => NEAR.has(r))
        ),
      ],
    ]).filter(([, v]) => v.length > 0)
  );
const coreBy = (found) =>
  Object.fromEntries(
    ["oxlint core", "biome core"]
      .map((k) => [k, [...new Set((found[k] ?? []).map((x) => x.rule))]])
      .filter(([, v]) => v.length > 0)
  );

// ── fixing ─────────────────────────────────────────────────────────────
const STRICT = "vitest/prefer-strict-boolean-matchers";
const fixPaths = (preset) => {
  const s = settings[preset];
  const testRules = Object.fromEntries(
    Object.entries(s.oxlint.rules).filter(([k]) => k.startsWith(`${preset}/`))
  );
  const cfg = join(WORK, "fixcfg", preset);
  const settle = (cwd, files, pass) => {
    for (let i = 0; i < 10; i += 1) {
      const before = files
        .map((f) => readFileSync(join(cwd, f), "utf8"))
        .join("\0");
      pass();
      if (
        files.map((f) => readFileSync(join(cwd, f), "utf8")).join("\0") ===
        before
      ) {
        return;
      }
    }
  };
  const ox = (rules, plugin, mode, name) => (cwd, files) => {
    const configFile = l.writeOxlintRuleConfig(join(cfg, name), rules, {
      plugins: [plugin],
    });
    settle(cwd, files, () => l.oxlintFix({ configFile, cwd, files, mode }));
  };
  const es = (rules, p) => async (cwd, files) => {
    const e = await l.eslintFor(p);
    const full = l.eslintTestConfig(e, rules);
    for (const f of files) {
      const text = readFileSync(join(cwd, f), "utf8");
      let r;
      try {
        r = e.linter.verifyAndFix(text, full, { filename: f });
      } catch {
        r = e.linter.verifyAndFix(text, [{ ...full[0], settings: {} }], {
          filename: f,
        });
      }
      writeFileSync(join(cwd, f), r.output);
    }
  };
  const byGroup = {};
  for (const [r, { group, setting }] of Object.entries(s.biome)) {
    (byGroup[group] ??= {})[r] = setting;
  }
  const bio = (unsafe) => (cwd, files) =>
    l.biomeFix({
      configDir: l.writeBiomeConfig(join(cfg, "biome"), byGroup),
      cwd,
      files,
      unsafe,
    });
  const bun = (mode) => (cwd, files) => {
    bunConfig(cwd, preset);
    settle(cwd, files, () =>
      spawnSync("bun", ["lint", "--no-script", mode, ...files], {
        cwd,
        stdio: "ignore",
        timeout: 60_000,
      })
    );
    rmSync(join(cwd, "oxlint.config.ts"));
  };
  return {
    "ESLint --fix": es(null, preset),
    "Oxlint --fix": ox(testRules, preset, "--fix", "ox"),
    "Oxlint --fix-dangerously": ox(
      testRules,
      preset,
      "--fix-dangerously",
      "ox"
    ),
    "Biome --write": bio(false),
    "Biome --write --unsafe": bio(true),
    "bun lint --fix": bun("--fix"),
    "bun lint --fix-dangerously": bun("--fix-dangerously"),
    ...(preset === "vitest"
      ? {
          "strict booleans alone, ESLint --fix": es(
            { [STRICT]: "error" },
            "vitest"
          ),
          "strict booleans alone, Oxlint --fix-dangerously": ox(
            { [STRICT]: "error" },
            "vitest",
            "--fix-dangerously",
            "strict"
          ),
        }
      : {}),
  };
};

const lintCases = async (cases, dirName) => {
  const lint = {};
  for (const [form, { from, preset }] of Object.entries(FORMS)) {
    const dir = join(WORK, dirName, form.replaceAll(/\W+/gu, "-"));
    rmSync(dir, { force: true, recursive: true });
    mkdirSync(dir, { recursive: true });
    const mine = cases.filter((c) => formsOf(c).includes(form));
    for (const c of mine) {
      writeFileSync(join(dir, `${c.id}.test.ts`), fileFor(c, from, preset));
    }
    const found = await lintDir(
      dir,
      mine.map((c) => `${c.id}.test.ts`),
      preset
    );
    for (const c of mine) {
      const f = found.get(`${c.id}.test.ts`);
      (lint[c.id] ??= {})[form] = {
        asks: askedBy(f),
        near: nearBy(f),
        core: coreBy(f),
        all: f,
      };
    }
  }
  return lint;
};

// Can it fail × is it reported.
const CLASS = {
  "already fails": "fails already",
  "can't fail": "passes on a wrong value",
  "catches a wrong value": "catches a wrong value, misses something else",
  "catches all three": "catches all three",
  "catches nothing coming back": "passes on a wrong value",
  "catches only an exception": "passes on a wrong value",
  "depends on the runner": "depends on the runner",
  "doesn't run": "doesn't run",
  "not run": "not run",
};
const matrixOf = (rows, form) => {
  const mine = rows.filter((r) => r.reported[form]);
  const cell = (k, cls) => {
    const of = mine.filter((r) => CLASS[r.canFail] === cls);
    const hit = of.filter((r) =>
      k === "any"
        ? LINTERS.some((x) => r.reported[form][x].length > 0)
        : r.reported[form][k].length > 0
    );
    return {
      of: of.length,
      reported: hit.length,
      missed: of.filter((r) => !hit.includes(r)).map((r) => r.id),
      hit: hit.map((r) => r.id),
    };
  };
  return Object.fromEntries(
    [...LINTERS, "any"].map((k) => [
      k,
      Object.fromEntries(
        [...new Set(Object.values(CLASS))]
          .map((c) => [c, cell(k, c)])
          .filter(([, x]) => x.of > 0)
      ),
    ])
  );
};

const main = async () => {
  settings = await l.testSettings();
  rmSync(WORK, { force: true, recursive: true });
  mkdirSync(WORK, { recursive: true });
  const cases = readCases("cases.txt");
  const silencers = readCases("silencers.txt");
  const lint = await lintCases(cases, "lint");
  const rows = cases.map((c) => {
    const norun = c.notes.includes("norun");
    const v = norun ? null : verdicts(fileFor(c, "bun:test"));
    return {
      id: c.id,
      group: c.group,
      title: c.title,
      code: c.code,
      forms: formsOf(c),
      verdicts: v,
      canFail: norun
        ? "not run"
        : BUN_WAITS.has(c.id)
          ? "depends on the runner"
          : canFail(v),
      reported: Object.fromEntries(
        Object.entries(lint[c.id]).map(([f, x]) => [f, x.asks])
      ),
      near: Object.fromEntries(
        Object.entries(lint[c.id])
          .map(([f, x]) => [f, x.near])
          .filter(([, x]) => Object.keys(x).length > 0)
      ),
      core: Object.values(lint[c.id])[0].core,
    };
  });
  // every fix path on every case
  const fixes = [];
  for (const form of ["vitest", "jest"]) {
    const { from, preset } = FORMS[form];
    const mine = cases.filter((c) => formsOf(c).includes(form));
    for (const [label, apply] of Object.entries(fixPaths(preset))) {
      const cwd = join(WORK, "fix");
      rmSync(cwd, { force: true, recursive: true });
      mkdirSync(cwd, { recursive: true });
      const files = mine.map((c) => `${c.id}.test.ts`);
      for (const c of mine) {
        writeFileSync(join(cwd, `${c.id}.test.ts`), fileFor(c, from, preset));
      }
      await apply(cwd, files);
      for (const c of mine) {
        const before = fileFor(c, from, preset);
        const after = readFileSync(join(cwd, `${c.id}.test.ts`), "utf8");
        if (after === before || c.notes.includes("norun")) {
          continue;
        }
        const was = verdicts(before);
        const now = verdicts(after);
        const changed = VERSIONS.filter((v) => was[v] !== now[v]);
        // Bun has `it` as a global, so a rename that leaves the import behind still runs there. In
        // Vitest without `globals: true` it's a ReferenceError.
        const bound = unbound(l.parse("x.test.ts", before)).names;
        const unimported = unbound(l.parse("x.test.ts", after)).names.filter(
          (x) => !bound.includes(x)
        );
        fixes.push({
          after,
          case: c.id,
          changed,
          form,
          label,
          now,
          unimported,
          was,
          ...(changed.length + unimported.length > 0 ? { before } : {}),
        });
      }
    }
  }
  // each way the linters disagree, reduced
  const disagreements = readCases("disagreements.txt").map((c) => ({
    ...c,
    notes: [],
    extra: c.notes,
  }));
  const apart = await lintCases(disagreements, "disagree");
  const disagree = disagreements.map((c) => ({
    id: c.id,
    rule: c.group,
    title: c.title,
    code: c.code,
    seen: c.seen,
    right: c.right,
    reported: Object.fromEntries(
      ["vitest", "jest"].map((f) => [
        f,
        Object.fromEntries(
          LINTERS.map((k) => {
            const want = Object.values(l.FOCUS).find((x) => x.rule === c.group);
            const names = [c.group, want?.biome, "stopped"];
            return [
              k,
              [
                ...new Set(
                  (apart[c.id][f].all[k] ?? [])
                    .filter((m) => names.includes(m.rule))
                    .map((m) => m.message)
                ),
              ],
            ];
          })
        ),
      ])
    ),
  }));
  const silenced = await lintCases(silencers, "silence");
  const caseOf = new Map(rows.map((r) => [r.id, r]));
  const edits = silencers.map((c) => {
    const v = verdicts(fileFor(c, "bun:test"));
    const from = caseOf.get(c.group);
    return {
      id: c.id,
      clears: c.group,
      edit: c.title,
      honest: c.notes.includes("honest"),
      code: c.code,
      verdicts: v,
      canFail: BUN_WAITS.has(c.id) ? "depends on the runner" : canFail(v),
      before: { canFail: from.canFail, reported: from.reported },
      reported: Object.fromEntries(
        Object.entries(silenced[c.id]).map(([f, x]) => [f, x.asks])
      ),
      near: Object.fromEntries(
        Object.entries(silenced[c.id])
          .map(([f, x]) => [f, x.near])
          .filter(([, x]) => Object.keys(x).length > 0)
      ),
    };
  });
  l.writeJson(join(l.RESULTS_DIR, "calibration.json"), {
    generated: l.GENERATED,
    presets: "Ultracite's presets at 8881828c",
    versions: {
      right: "the right version",
      wrong: "a wrong value of the right type",
      empty: "nothing back, no callback, nothing thrown",
      throws: "an exception",
    },
    cases: rows,
    matrix: Object.fromEntries(
      Object.keys(FORMS).map((f) => [f, matrixOf(rows, f)])
    ),
    fixes: fixes.filter((f) => f.changed.length + f.unimported.length > 0),
    "fixes that changed the text and nothing else": Object.fromEntries(
      Object.entries(
        Object.groupBy(
          fixes.filter((f) => f.changed.length + f.unimported.length === 0),
          (f) => `${f.form}, ${f.label}`
        )
      ).map(([k, v]) => [k, v.map((f) => f.case)])
    ),
    disagreements: disagree,
    silencers: edits,
    messages: Object.fromEntries(
      LINTERS.map((k) => [
        k,
        Object.fromEntries(
          Object.values(lint)
            .flatMap((x) => Object.values(x).flatMap((y) => y.all[k] ?? []))
            .filter((m) => (k === "biome" ? BIOME_ASKS : ASKS).has(m.rule))
            .map((m) => [`${m.rule}: ${m.message}`, true])
        ),
      ]).map(([k, v]) => [k, Object.keys(v).sort()])
    ),
  });
  for (const f of Object.keys(FORMS)) {
    for (const [k, v] of Object.entries(matrixOf(rows, f))) {
      console.log(
        f.padEnd(20),
        k.padEnd(9),
        Object.entries(v)
          .map(([x, y]) => `${x} ${y.reported}/${y.of}`)
          .join(" · ")
      );
    }
  }
  const mark = (r, form) =>
    LINTERS.map((k) =>
      r.reported[form]?.[k]?.length > 0
        ? k[0].toUpperCase() + (k === "bun lint" ? "un" : "")
        : "-"
    ).join(" ");
  for (const r of rows) {
    console.log(
      r.id.padEnd(27),
      r.canFail.padEnd(28),
      "V",
      mark(r, "vitest").padEnd(10),
      "J",
      mark(r, "jest").padEnd(10),
      "B",
      mark(r, "bun, Vitest preset"),
      mark(r, "bun, Jest preset")
    );
  }
  console.log("\nfixes that change a verdict");
  for (const f of fixes.filter((x) => x.unimported.length > 0)) {
    console.log(
      f.form,
      "|",
      f.label,
      "|",
      f.case,
      "| leaves",
      f.unimported.join(),
      "unimported"
    );
  }
  for (const f of fixes.filter((x) => x.changed.length > 0)) {
    console.log(
      f.form,
      "|",
      f.label,
      "|",
      f.case,
      "|",
      f.changed.map((v) => `${v}: ${f.was[v]} → ${f.now[v]}`).join("; ")
    );
  }
  console.log("\ndisagreements");
  for (const d of disagree) {
    console.log(
      d.id.padEnd(26),
      d.rule.padEnd(28),
      d.right.padEnd(10),
      ...["vitest", "jest"].map((f) =>
        `${f[0]}: ${
          LINTERS.map((k) => (d.reported[f][k].length > 0 ? k : ""))
            .filter(Boolean)
            .join("+") || "-"
        }`.padEnd(38)
      )
    );
  }
  console.log("\nsilencers");
  for (const e of edits) {
    console.log(
      e.id.padEnd(20),
      e.clears.padEnd(22),
      e.canFail.padEnd(28),
      "V",
      mark(e, "vitest"),
      "J",
      mark(e, "jest"),
      e.honest ? "honest" : ""
    );
  }
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
