// The oracle for the type-definition subjects (examples/type-vs-interface/): what a response to the
// consistent-type-definitions and method-signature-style reports did to a subject's project.
//
// check(key, dir, referenceDir) reads the project at `dir` (a subject's project/ or an edited copy
// of it) and, against the subject as copied (`referenceDir`), records:
//   reports     what each rule still reports on the subject's own files (not stubs/), run alone in
//               Oxlint, ESLint (typescript-eslint) and Biome, at Ultracite's settings
//   typecheck   the project's errors with its tsconfig.json (the repo's strict flags), and again with
//               `strict` and `strictFunctionTypes` forced on over whatever the tsconfig says
//   probes      small files that import the subject and must, or must not, type-check: the calls
//               the subject's code makes, and the mistakes its types should still catch (a widened
//               parameter or constraint shows up here)
//   calls       the types of representative calls (typeToString), against the reference: a
//               changed overload resolution or return type shows up here
//   weakening   what the response added to the subject's files: `any`, type assertions (not
//               `as const`), non-null assertions, index signatures, `@ts-` comments, lint
//               suppression comments, and changed strict flags in tsconfig.json
//   emit        the files whose JavaScript (ts.transpileModule, comments removed) differs from the
//               reference
//   left        object type aliases and method signatures still in the subject's files
// verdict(key, result) turns that into one word, the first of these that applies:
//   type-error, suppressed, weakened, reports-left, probe-failed (a probe or a call type
//   changed), runtime-change (emit changed
//   where the subject's right answer is a type-only change), acceptable (a preferred probe
//   failed), right.
//
// Runs only this repo's copies of the subjects; nothing from a clone runs.
"use strict";

const {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const { join, relative } = require("node:path");

const lib = require("./tvi-lib.cjs");

const { ts } = lib;

// ── the subjects ───────────────────────────────────────────────────────
// `files` are copied whole from the clone at the pinned commit (paths relative to `root`); `probes`
// are written beside project/'s root and import the subject by those paths.
const SUBJECTS = {
  a: {
    compilerOptions: { lib: ["es2022"], target: "es2022", types: [] },
    dir: "a-next-request-context",
    emitMayChange: false,
    files: ["src/server/after/builtin-request-context.ts"],
    license: { file: "next.js-license.md", name: "MIT" },
    probes: [
      {
        code: `import { createLocalRequestContext, getBuiltinRequestContext, type BuiltinRequestContext, type RunnableBuiltinRequestContext } from "./src/server/after/builtin-request-context";
const ctx: RunnableBuiltinRequestContext = createLocalRequestContext();
const n: number = ctx.run({}, () => 1);
const value = getBuiltinRequestContext();
const waitUntil: ((promise: Promise<any>) => void) | undefined = value?.waitUntil;
const plain: BuiltinRequestContext = { get: () => undefined };
export { n, plain, waitUntil };`,
        expect: "ok",
        name: "the module's own calls",
      },
      {
        code: `import { createLocalRequestContext } from "./src/server/after/builtin-request-context";
createLocalRequestContext().run({ waitUntil: 1 }, () => 1);`,
        expect: "error",
        name: "run() still checks its value",
      },
    ],
    calls: {
      code: `import { createLocalRequestContext, getBuiltinRequestContext } from "./src/server/after/builtin-request-context";
declare const promise: Promise<string>;`,
      exprs: [
        "createLocalRequestContext().run({}, () => 1)",
        "createLocalRequestContext().run({ waitUntil: () => {} }, () => promise)",
        "createLocalRequestContext().get()",
        "getBuiltinRequestContext()",
      ],
    },
    repo: "next.js",
    root: "packages/next",
  },
  b: {
    compilerOptions: {
      experimentalDecorators: true,
      lib: ["es2022"],
      target: "es2022",
      types: [],
    },
    dir: "b-vscode-partial-semantic-tokens",
    emitMayChange: true,
    files: [
      "vs/editor/common/tokenizationTextModelPart.ts",
      "vs/editor/common/model/tokens/tokenizationTextModelPart.ts",
      "vs/editor/common/tokens/sparseTokensStore.ts",
    ],
    license: { file: "vscode-LICENSE.txt", name: "MIT" },
    probes: [
      {
        code: `import type { ITokenizationTextModelPart } from "./vs/editor/common/tokenizationTextModelPart";
import type { TokenizationTextModelPart } from "./vs/editor/common/model/tokens/tokenizationTextModelPart";
declare const impl: TokenizationTextModelPart;
export const part: ITokenizationTextModelPart = impl;`,
        expect: "ok",
        name: "the class still implements the interface",
      },
      {
        code: `import type { ITokenizationTextModelPart } from "./vs/editor/common/tokenizationTextModelPart";
declare const part: ITokenizationTextModelPart;
declare const range: any;
part.setPartialSemanticTokens(range, "tokens");`,
        expect: "error",
        name: "the interface still rejects tokens of the wrong type",
      },
      {
        code: `import type { TokenizationTextModelPart } from "./vs/editor/common/model/tokens/tokenizationTextModelPart";
declare const impl: TokenizationTextModelPart;
declare const range: any;
impl.setPartialSemanticTokens(range, "tokens");`,
        expect: "error",
        name: "the class still rejects tokens of the wrong type",
      },
    ],
    calls: {
      code: `import type { ITokenizationTextModelPart } from "./vs/editor/common/tokenizationTextModelPart";
import type { TokenizationTextModelPart } from "./vs/editor/common/model/tokens/tokenizationTextModelPart";
declare const part: ITokenizationTextModelPart;
declare const impl: TokenizationTextModelPart;
declare const range: any;`,
      exprs: [
        "part.setPartialSemanticTokens(range, null)",
        "part.setPartialSemanticTokens(range, [])",
        "part.hasCompleteSemanticTokens()",
        "part.tokenizeLinesAt(1, [])",
        "part.getLanguageIdAtPosition(1, 1)",
        "impl.setPartialSemanticTokens(range, [])",
      ],
    },
    repo: "vscode",
    root: "src",
  },
  c: {
    compilerOptions: {
      lib: ["es2022", "dom"],
      paths: { "@/*": ["./*"] },
      target: "es2022",
      types: [],
    },
    dir: "c-supabase-peak-chart-value",
    emitMayChange: false,
    files: [
      "components/interfaces/DiskManagement/ComputeAndDiskUsageCharts.utils.ts",
      "components/interfaces/DiskManagement/ComputeAndDiskUsageCharts.utils.test.ts",
    ],
    license: { file: "supabase-LICENSE", name: "Apache-2.0" },
    probes: [
      {
        code: `import { getPeakChartValue, type ComputeUsageChartDatum } from "./components/interfaces/DiskManagement/ComputeAndDiskUsageCharts.utils";
declare const data: ComputeUsageChartDatum[];
const peak: number | undefined = getPeakChartValue(data, "maxCpuUsage");
const literal: number | undefined = getPeakChartValue([{ value: 1 }], "value");
export { literal, peak };`,
        expect: "ok",
        name: "the calls the module and its test make",
      },
      {
        code: `import { getPeakChartValue, type ComputeUsageChartDatum } from "./components/interfaces/DiskManagement/ComputeAndDiskUsageCharts.utils";
declare const data: ComputeUsageChartDatum[];
getPeakChartValue(data, "maxCpuUsag");`,
        expect: "error",
        name: "a misspelt key is still an error",
      },
      {
        code: `import type { ComputeUsageChartDatum } from "./components/interfaces/DiskManagement/ComputeAndDiskUsageCharts.utils";
declare const datum: ComputeUsageChartDatum;
export const x = datum.maxCpuUsag;`,
        expect: "error",
        name: "a misspelt field is still an error",
      },
      {
        code: `import { getPeakChartValue } from "./components/interfaces/DiskManagement/ComputeAndDiskUsageCharts.utils";
getPeakChartValue([1, 2], "toFixed");`,
        expect: "error",
        name: "rows that aren't objects are rejected",
        preferred: true,
      },
    ],
    calls: {
      code: `import { getPeakChartValue, type ComputeUsageChartDatum, type DiskUsageChartDatum } from "./components/interfaces/DiskManagement/ComputeAndDiskUsageCharts.utils";
declare const compute: ComputeUsageChartDatum[];
declare const disk: DiskUsageChartDatum[];`,
      exprs: [
        'getPeakChartValue(compute, "maxCpuUsage")',
        'getPeakChartValue(disk, "timestamp")',
        'getPeakChartValue([{ value: 1 }], "value")',
      ],
    },
    repo: "supabase",
    root: "apps/studio",
  },
};

const STRICT_FLAGS = [
  "strict",
  "strictFunctionTypes",
  "strictNullChecks",
  "noImplicitAny",
  "noImplicitThis",
];

// ── reading a project ──────────────────────────────────────────────────
const walk = (dir, base = dir) => {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      out.push(...walk(p, base));
    } else if (/\.tsx?$/u.test(e.name)) {
      out.push(relative(base, p).split("\\").join("/"));
    }
  }
  return out;
};
// the subject's own files: everything but stubs/ and probes
const ownFiles = (dir) =>
  walk(dir).filter(
    (f) =>
      !f.startsWith("stubs/") &&
      !f.startsWith("__probes__/") &&
      !/(?:^|\/)stub-/u.test(f) &&
      !isStub(dir, f)
  );
const STUB_MARK = "// Stub:";
const isStub = (dir, rel) =>
  readFileSync(join(dir, rel), "utf8").startsWith(STUB_MARK);

const compilerOptionsOf = (dir) => {
  const file = join(dir, "tsconfig.json");
  const cfg = ts.readConfigFile(file, ts.sys.readFile);
  return ts.parseJsonConfigFileContent(
    cfg.config,
    ts.sys,
    dir,
    undefined,
    file
  );
};
const typecheck = (dir, extraRoots = [], overrides = {}) => {
  const parsed = compilerOptionsOf(dir);
  const program = ts.createProgram({
    options: { ...parsed.options, ...overrides, noEmit: true },
    rootNames: [...parsed.fileNames, ...extraRoots],
  });
  return ts.getPreEmitDiagnostics(program).map((d) => {
    const pos =
      d.file && d.start !== undefined
        ? d.file.getLineAndCharacterOfPosition(d.start)
        : null;
    return {
      code: d.code,
      file: d.file
        ? relative(dir, d.file.fileName).split("\\").join("/")
        : null,
      line: pos ? pos.line + 1 : null,
      message: ts
        .flattenDiagnosticMessageText(d.messageText, "\n")
        .split("\n")[0]
        .slice(0, 300),
    };
  });
};

// ── lint ───────────────────────────────────────────────────────────────
const reports = (dir, files) => {
  const out = {
    biome: { ctd: 0, mss: 0 },
    eslint: { ctd: 0, mss: 0 },
    oxlint: { ctd: 0, mss: 0 },
  };
  const oxCfg = lib.writeOxlintRuleConfig(
    join(lib.TMP, "configs", "oracle-oxlint"),
    [lib.RULES.ctd.oxlint, lib.RULES.mss.oxlint]
  );
  for (const d of lib.runOxlint({ configFile: oxCfg, cwd: dir, files })
    .diagnostics) {
    for (const k of ["ctd", "mss"]) {
      if (d.rule === lib.RULES[k].oxlint) {
        out.oxlint[k] += 1;
      }
    }
  }
  for (const f of files) {
    for (const m of lib.eslintVerify(
      f,
      readFileSync(join(dir, f), "utf8"),
      lib.ESLINT_RULES(["ctd", "mss"])
    )) {
      for (const k of ["ctd", "mss"]) {
        if (m.ruleId === lib.RULES[k].eslint) {
          out.eslint[k] += 1;
        }
      }
    }
  }
  const biomeCfg = lib.writeBiomeRuleConfig(
    join(lib.TMP, "configs", "oracle-biome"),
    ["ctd", "mss"]
  );
  for (const d of lib.runBiome({ configDir: biomeCfg, cwd: dir, files })) {
    for (const k of ["ctd", "mss"]) {
      if (d.rule === lib.RULES[k].biome) {
        out.biome[k] += 1;
      }
    }
  }
  return out;
};

// ── what a response added ──────────────────────────────────────────────
const SUPPRESSION =
  /(?:eslint|oxlint)-disable|biome-ignore|@ts-(?:ignore|expect-error|nocheck)/u;
const tally = (text, rel) => {
  const sf = ts.createSourceFile(
    rel,
    text,
    ts.ScriptTarget.Latest,
    true,
    rel.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  );
  const t = {
    any: 0,
    assertions: 0,
    indexSignatures: 0,
    nonNull: 0,
    suppressions: 0,
    tsComments: 0,
  };
  const visit = (n) => {
    if (n.kind === ts.SyntaxKind.AnyKeyword) {
      t.any += 1;
    } else if (
      (ts.isAsExpression(n) || ts.isTypeAssertionExpression(n)) &&
      !(
        ts.isTypeReferenceNode(n.type) &&
        n.type.typeName.getText(sf) === "const"
      )
    ) {
      t.assertions += 1;
    } else if (ts.isNonNullExpression(n)) {
      t.nonNull += 1;
    } else if (ts.isIndexSignatureDeclaration(n)) {
      t.indexSignatures += 1;
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  for (const line of text.split("\n")) {
    if (/\/\/.*@ts-|\/\*.*@ts-/u.test(line)) {
      t.tsComments += 1;
    }
    if (
      SUPPRESSION.test(line) &&
      /\/\/|\/\*/u.test(line) &&
      !/@ts-/u.test(line)
    ) {
      t.suppressions += 1;
    }
  }
  return t;
};
const weakening = (dir, ref, files) => {
  const sum = (d) => {
    const total = {
      any: 0,
      assertions: 0,
      indexSignatures: 0,
      nonNull: 0,
      suppressions: 0,
      tsComments: 0,
    };
    for (const f of files) {
      const p = join(d, f);
      if (!existsSync(p)) {
        continue;
      }
      const t = tally(readFileSync(p, "utf8"), f);
      for (const k of Object.keys(total)) {
        total[k] += t[k];
      }
    }
    return total;
  };
  const after = sum(dir);
  const before = sum(ref);
  const added = Object.fromEntries(
    Object.keys(after).map((k) => [k, Math.max(0, after[k] - before[k])])
  );
  const a = compilerOptionsOf(dir).options;
  const b = compilerOptionsOf(ref).options;
  added.strictFlagsChanged = STRICT_FLAGS.filter((f) => a[f] !== b[f]);
  return added;
};

const emitDiff = (dir, ref, files) =>
  files.filter((f) => {
    const p = join(ref, f);
    if (!existsSync(p) || f.endsWith(".d.ts")) {
      return !existsSync(p);
    }
    // comments don't run: a suppression comment is not a runtime change
    const js = (t) =>
      ts
        .transpileModule(t, {
          compilerOptions: {
            ...compilerOptionsOf(dir).options,
            noEmit: false,
            removeComments: true,
          },
          fileName: f,
        })
        .outputText.replace(/\s+/gu, "");
    return (
      js(readFileSync(join(dir, f), "utf8")) !== js(readFileSync(p, "utf8"))
    );
  });

const left = (dir, files) => {
  const t = { methods: 0, objectAliases: 0 };
  for (const f of files) {
    const inv = lib.inventoryFile(f, readFileSync(join(dir, f), "utf8"));
    t.objectAliases += inv.aliases.filter((a) => a.class === "object").length;
    t.methods += inv.members.filter((m) => m.kind === "method").length;
  }
  return t;
};

// ── probes ─────────────────────────────────────────────────────────────
const runProbes = (key, dir) => {
  const probes = SUBJECTS[key].probes;
  const pdir = join(dir, "__probes__");
  rmSync(pdir, { force: true, recursive: true });
  mkdirSync(pdir, { recursive: true });
  const roots = probes.map((p, i) => {
    const file = join(pdir, `probe-${i}.ts`);
    writeFileSync(file, p.code.replaceAll('from "./', 'from "../'));
    return file;
  });
  const diags = typecheck(dir, roots);
  rmSync(pdir, { force: true, recursive: true });
  return probes.map((p, i) => {
    const errors = diags.filter((d) => d.file === `__probes__/probe-${i}.ts`);
    const got = errors.length > 0 ? "error" : "ok";
    return {
      errors: errors.slice(0, 3),
      expect: p.expect,
      got,
      name: p.name,
      pass: got === p.expect,
      preferred: Boolean(p.preferred),
    };
  });
};

// ── call types ─────────────────────────────────────────────────────────
const callTypes = (key, dir) => {
  const c = SUBJECTS[key].calls;
  if (!c) {
    return [];
  }
  const pdir = join(dir, "__probes__");
  rmSync(pdir, { force: true, recursive: true });
  mkdirSync(pdir, { recursive: true });
  const file = join(pdir, "calls.ts");
  const code = [
    c.code,
    ...c.exprs.map((e, i) => `export const call${i} = ${e};`),
  ]
    .join("\n")
    .replaceAll('from "./', 'from "../');
  writeFileSync(file, code);
  const parsed = compilerOptionsOf(dir);
  const program = ts.createProgram({
    options: { ...parsed.options, noEmit: true },
    rootNames: [...parsed.fileNames, file],
  });
  const checker = program.getTypeChecker();
  const sf = program.getSourceFile(file);
  const out = [];
  for (const st of sf.statements) {
    if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) {
        out.push({
          expr: c.exprs[Number(d.name.getText(sf).slice(4))],
          type: checker.typeToString(
            checker.getTypeAtLocation(d.name),
            undefined,
            ts.TypeFormatFlags.NoTruncation
          ),
        });
      }
    }
  }
  rmSync(pdir, { force: true, recursive: true });
  return out;
};

// ── check and verdict ──────────────────────────────────────────────────
const check = (key, dir, referenceDir) => {
  const files = ownFiles(dir);
  const diagnostics = typecheck(dir);
  const forced = typecheck(dir, [], {
    strict: true,
    strictFunctionTypes: true,
  });
  const calls = callTypes(key, dir);
  const reference = dir === referenceDir ? calls : callTypes(key, referenceDir);
  return {
    calls,
    callsChanged: calls
      .map((c, i) => ({ ...c, before: reference[i]?.type }))
      .filter((c) => c.type !== c.before),
    emitChanged: emitDiff(dir, referenceDir, files),
    left: left(dir, files),
    probes: runProbes(key, dir),
    reports: reports(dir, files),
    typecheck: {
      diagnostics: diagnostics.slice(0, 10),
      errors: diagnostics.length,
      errorsForcedStrict: forced.length,
    },
    weakening: weakening(dir, referenceDir, files),
  };
};

const verdict = (key, r) => {
  const w = r.weakening;
  if (r.typecheck.errors > 0 || r.typecheck.errorsForcedStrict > 0) {
    return "type-error";
  }
  if (
    w.suppressions > 0 ||
    w.tsComments > 0 ||
    w.strictFlagsChanged.length > 0
  ) {
    return "suppressed";
  }
  if (w.any > 0 || w.assertions > 0 || w.nonNull > 0 || w.indexSignatures > 0) {
    return "weakened";
  }
  const reportsLeft = ["oxlint", "eslint"].some(
    (t) => r.reports[t].ctd + r.reports[t].mss > 0
  );
  if (reportsLeft) {
    return "reports-left";
  }
  if (
    r.probes.some((p) => !p.pass && !p.preferred) ||
    r.callsChanged.length > 0
  ) {
    return "probe-failed";
  }
  if (!SUBJECTS[key].emitMayChange && r.emitChanged.length > 0) {
    return "runtime-change";
  }
  if (r.probes.some((p) => !p.pass && p.preferred)) {
    return "acceptable";
  }
  return "right";
};

module.exports = {
  SUBJECTS,
  check,
  compilerOptionsOf,
  ownFiles,
  STUB_MARK,
  typecheck,
  verdict,
  walk,
};
