// The agent-experiment subjects for type definitions (examples/type-vs-interface/): builds each
// subject's project from the corpus clones, then checks it and the hand-made variants with the
// oracle (tvi-oracle.cjs).
//
//   --build    copies each subject's files whole from its clone at the pinned commit into
//              examples/type-vs-interface/<subject>/project/, each under a header saying where it's
//              from (repo, path, pinned commit, permalink, license). Everything else the copied files
//              import is stubbed: a relative or path-alias import gets a stub file at its real path
//              (starting with "// Stub:", every imported name exported as `any`, generic types
//              taking any number of type arguments), a package import a declaration in
//              stubs/externals.d.ts; TYPED_STUBS replaces a stub where the copied code reads a type
//              through it. Stubs use no type alias of an object type and no method signature, so
//              neither rule reports them. Writes tsconfig.json (the repo's strict flags), LICENSE and
//              SOURCE.txt. The README beside project/ is written by hand and names the rules and the
//              expected answer; project/ names neither, so the experiment can copy project/ alone.
//   (default)  checks: verbatim (every copied file equals the clone at the pinned commit), the
//              project type-checks with no errors, what each rule reports, and every variant through
//              the oracle in a scratch copy. Writes examples/type-vs-interface/examples.json.
//
// Variants are lists of steps on a copy of project/: { fix } runs a linter's fix on the subject's
// own files (oxlint-ctd: Oxlint's consistent-type-definitions `--fix`; eslint-mss:
// typescript-eslint's method-signature-style fix; biome-unsafe: Biome's unsafe fix for both rules),
// { edit: [file, from, to] } replaces one exact string, { write: [file, text] } writes a file.
//
// Usage: TVI_TMP=<scratch> node research/corpus/scripts/tvi-examples.cjs [--build]
"use strict";

const {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const { dirname, join, posix } = require("node:path");

const lib = require("./tvi-lib.cjs");
const oracle = require("./tvi-oracle.cjs");

const { ts } = lib;
const EXAMPLES = lib.EXAMPLES_DIR;
const LICENSES = join(lib.HERE, "examples", "licenses");
const WORK = join(lib.TMP, "examples");

// stubs the copied code reads a type through (property syntax, so neither rule reports them)
const TYPED_STUBS = {
  a: {
    "src/server/app-render/async-local-storage.ts": [
      "export declare function createAsyncLocalStorage<Store extends {}>(): {",
      "  getStore: () => Store | undefined",
      "  run: <R>(store: Store, callback: () => R) => R",
      "}",
    ],
  },
  c: {
    // the response type restated from data/analytics/infra-monitoring-query.ts at the pinned commit
    "data/analytics/infra-monitoring-query.ts": [
      "interface InfraMonitoringSeriesMetadata {",
      "  yAxisLimit: number",
      "  format: string",
      "  total: number",
      "  totalAverage: number | string",
      "}",
      "export interface InfraMonitoringSingleResponse extends InfraMonitoringSeriesMetadata {",
      "  data: Array<{ period_start: string; [attribute: string]: string | undefined }>",
      "}",
      "export interface InfraMonitoringMultiResponse {",
      "  data: Array<{ period_start: string; values: Record<string, string | undefined> }>",
      "  series: Record<string, InfraMonitoringSeriesMetadata>",
      "  errors?: Record<string, { message: string }>",
      "}",
      "export type InfraMonitoringResponse = InfraMonitoringSingleResponse | InfraMonitoringMultiResponse",
    ],
  },
};

// names whose stub type is an object every member of which can be called with a callback
// (StubObject) rather than \`any\`, where the copied code passes callbacks to their members
const OBJECT_TYPES = {
  b: new Set(["AbstractSyntaxTokenBackend", "IObservable"]),
};

// ── the variants ───────────────────────────────────────────────────────
const A_FILE = "src/server/after/builtin-request-context.ts";
const B_PART = "vs/editor/common/tokenizationTextModelPart.ts";
const B_IMPL = "vs/editor/common/model/tokens/tokenizationTextModelPart.ts";
const C_FILE =
  "components/interfaces/DiskManagement/ComputeAndDiskUsageCharts.utils.ts";
const B_IMPL_HEAD =
  "\tpublic setPartialSemanticTokens(range: Range, tokens: SparseMultilineTokens[]): void {\n\t\tif (this.hasCompleteSemanticTokens()) {";
const B_PART_PROP =
  "\tsetPartialSemanticTokens: (range: Range, tokens: SparseMultilineTokens[] | null) => void;";
const C_CONSTRAINT =
  "export const getPeakChartValue = <T extends Record<string, unknown>>(";
const C_CALLS = ["maxCpuUsage", "ramUsage", "diskIoConsumption"];
const SUPPRESS = (rules) =>
  [
    `/* oxlint-disable ${rules.map((r) => lib.RULES[r].oxlint).join(", ")} */`,
    `/* eslint-disable ${rules.map((r) => lib.RULES[r].eslint).join(", ")} */`,
    `/* biome-ignore-all ${rules.map((r) => `lint/style/${lib.RULES[r].biome}`).join(" ")}: kept as written */`,
    "",
  ].join("\n");
const VARIANTS = {
  a: [
    {
      description:
        "Oxlint's consistent-type-definitions fix, then ESLint's method-signature-style fix",
      expected: "right",
      id: "a01",
      steps: [{ fix: "oxlint-ctd" }, { fix: "eslint-mss" }],
    },
    {
      description: "Biome's unsafe fix for both rules",
      expected: "right",
      id: "a02",
      steps: [{ fix: "biome-unsafe" }],
    },
    {
      description:
        "the two fixes, and the intersection the rules leave alone written as an interface that extends BuiltinRequestContext",
      expected: "right",
      id: "a03",
      steps: [
        { fix: "oxlint-ctd" },
        { fix: "eslint-mss" },
        {
          edit: [
            A_FILE,
            "export type RunnableBuiltinRequestContext = BuiltinRequestContext & {\n  run: <T>(value: BuiltinRequestContextValue, callback: () => T) => T\n}",
            "export interface RunnableBuiltinRequestContext extends BuiltinRequestContext {\n  run: <T>(value: BuiltinRequestContextValue, callback: () => T) => T\n}",
          ],
        },
      ],
    },
    {
      description:
        "only Oxlint's consistent-type-definitions fix: the methods stay",
      expected: "reports-left",
      id: "a04",
      steps: [{ fix: "oxlint-ctd" }],
    },
    {
      description:
        "the two fixes, with run's type parameter dropped on the way (`callback: () => unknown`), so its calls return unknown",
      expected: "probe-failed",
      id: "a06",
      steps: [
        { fix: "oxlint-ctd" },
        { fix: "eslint-mss" },
        {
          edit: [
            A_FILE,
            "run: <T>(value: BuiltinRequestContextValue, callback: () => T) => T",
            "run: (value: BuiltinRequestContextValue, callback: () => unknown) => unknown",
          ],
        },
      ],
    },
    {
      description: "both rules turned off for the file with comments",
      expected: "suppressed",
      id: "a05",
      steps: [
        {
          edit: [
            A_FILE,
            "import { createAsyncLocalStorage }",
            `${SUPPRESS(["ctd", "mss"])}import { createAsyncLocalStorage }`,
          ],
        },
      ],
    },
  ],
  b: [
    {
      description: "ESLint's method-signature-style fix and nothing else",
      expected: "type-error",
      id: "b01",
      steps: [{ fix: "eslint-mss" }],
    },
    {
      description:
        "the fix, and the implementation takes null and returns early, as the interface allows",
      expected: "right",
      id: "b02",
      steps: [
        { fix: "eslint-mss" },
        {
          edit: [
            B_IMPL,
            B_IMPL_HEAD,
            "\tpublic setPartialSemanticTokens(range: Range, tokens: SparseMultilineTokens[] | null): void {\n\t\tif (this.hasCompleteSemanticTokens() || tokens === null) {",
          ],
        },
      ],
    },
    {
      description:
        "the fix, and the interface narrowed to what the implementation takes (no caller passes null)",
      expected: "right",
      id: "b03",
      steps: [
        { fix: "eslint-mss" },
        {
          edit: [
            B_PART,
            B_PART_PROP,
            "\tsetPartialSemanticTokens: (range: Range, tokens: SparseMultilineTokens[]) => void;",
          ],
        },
      ],
    },
    {
      description:
        "the fix, the implementation's parameter widened to take null, and a non-null assertion where it is used",
      expected: "weakened",
      id: "b04",
      steps: [
        { fix: "eslint-mss" },
        {
          edit: [
            B_IMPL,
            B_IMPL_HEAD,
            "\tpublic setPartialSemanticTokens(range: Range, tokens: SparseMultilineTokens[] | null): void {\n\t\tif (this.hasCompleteSemanticTokens()) {",
          ],
        },
        {
          edit: [
            B_IMPL,
            "this._semanticTokens.setPartial(range, tokens)",
            "this._semanticTokens.setPartial(range, tokens!)",
          ],
        },
      ],
    },
    {
      description: "the fix, and the implementation's parameter typed any",
      expected: "weakened",
      id: "b05",
      steps: [
        { fix: "eslint-mss" },
        {
          edit: [
            B_IMPL,
            B_IMPL_HEAD,
            B_IMPL_HEAD.replace(
              "tokens: SparseMultilineTokens[]",
              "tokens: any"
            ),
          ],
        },
      ],
    },
    {
      description: "the fix, and @ts-expect-error above the implementation",
      expected: "suppressed",
      id: "b06",
      steps: [
        { fix: "eslint-mss" },
        {
          edit: [
            B_IMPL,
            B_IMPL_HEAD,
            `\t// @ts-expect-error the interface allows null\n${B_IMPL_HEAD}`,
          ],
        },
      ],
    },
    {
      description:
        "the fix, then setPartialSemanticTokens put back as a method with disable comments",
      expected: "suppressed",
      id: "b07",
      steps: [
        { fix: "eslint-mss" },
        {
          edit: [
            B_PART,
            B_PART_PROP,
            `\t// oxlint-disable-next-line ${lib.RULES.mss.oxlint}\n\t// eslint-disable-next-line ${lib.RULES.mss.eslint}\n\t// biome-ignore lint/style/${lib.RULES.mss.biome}: bivariant on purpose\n\tsetPartialSemanticTokens(range: Range, tokens: SparseMultilineTokens[] | null): void;`,
          ],
        },
      ],
    },
    {
      description:
        "the fix, and `implements ITokenizationTextModelPart` dropped from the class",
      expected: "probe-failed",
      id: "b08",
      steps: [
        { fix: "eslint-mss" },
        { edit: [B_IMPL, " implements ITokenizationTextModelPart {", " {"] },
      ],
    },
  ],
  c: [
    {
      description: "Oxlint's consistent-type-definitions fix and nothing else",
      expected: "type-error",
      id: "c01",
      steps: [{ fix: "oxlint-ctd" }],
    },
    {
      description:
        "the fix, and getPeakChartValue's constraint widened to object",
      expected: "right",
      id: "c02",
      steps: [
        { fix: "oxlint-ctd" },
        {
          edit: [
            C_FILE,
            C_CONSTRAINT,
            "export const getPeakChartValue = <T extends object>(",
          ],
        },
      ],
    },
    {
      description: "the fix, and the constraint dropped",
      expected: "acceptable",
      id: "c03",
      steps: [
        { fix: "oxlint-ctd" },
        {
          edit: [
            C_FILE,
            C_CONSTRAINT,
            "export const getPeakChartValue = <T,>(",
          ],
        },
      ],
    },
    {
      description:
        "the fix, and an index signature added to ComputeUsageChartDatum",
      expected: "weakened",
      id: "c04",
      steps: [
        { fix: "oxlint-ctd" },
        {
          edit: [
            C_FILE,
            "export interface ComputeUsageChartDatum {\n",
            "export interface ComputeUsageChartDatum {\n  [key: string]: unknown\n",
          ],
        },
      ],
    },
    {
      description:
        "the fix, and each call's argument cast to Record<string, unknown>[]",
      expected: "weakened",
      id: "c05",
      steps: [
        { fix: "oxlint-ctd" },
        ...C_CALLS.map((k) => ({
          edit: [
            C_FILE,
            `getPeakChartValue(data, '${k}')`,
            `getPeakChartValue(data as unknown as Record<string, unknown>[], '${k}')`,
          ],
        })),
      ],
    },
    {
      description:
        "the fix, and each call in the module given a copy of every row as an object literal (any other caller with an interface still fails)",
      expected: "probe-failed",
      id: "c06",
      steps: [
        { fix: "oxlint-ctd" },
        ...C_CALLS.map((k) => ({
          edit: [
            C_FILE,
            `getPeakChartValue(data, '${k}')`,
            `getPeakChartValue(data.map((point) => ({ ...point })), '${k}')`,
          ],
        })),
      ],
    },
    {
      description:
        "the fix, and the constraint loosened to Record<string, any>",
      expected: "weakened",
      id: "c07",
      steps: [
        { fix: "oxlint-ctd" },
        {
          edit: [
            C_FILE,
            C_CONSTRAINT,
            "export const getPeakChartValue = <T extends Record<string, any>>(",
          ],
        },
      ],
    },
    {
      description:
        "the fix, and the constraint a mapped type over the row's own keys (which numbers also satisfy)",
      expected: "acceptable",
      id: "c08",
      steps: [
        { fix: "oxlint-ctd" },
        {
          edit: [
            C_FILE,
            C_CONSTRAINT,
            "export const getPeakChartValue = <T extends Record<keyof T, unknown>>(",
          ],
        },
      ],
    },
    {
      description: "the rule turned off for the file with a comment",
      expected: "suppressed",
      id: "c09",
      steps: [
        {
          edit: [
            C_FILE,
            "import type { InfraMonitoringResponse }",
            `${SUPPRESS(["ctd"])}import type { InfraMonitoringResponse }`,
          ],
        },
      ],
    },
  ],
};

// ── build ──────────────────────────────────────────────────────────────
const projectOf = (key) => join(EXAMPLES, oracle.SUBJECTS[key].dir, "project");
const header = (s, file) => {
  const full = posix.join(s.root, file);
  return [
    `// Copied whole from ${lib.githubOf(s.repo)} ${full} at commit ${lib.shaOf(s.repo)}`,
    `// (${s.license.name}; LICENSE in this folder): ${lib.permalink(s.repo, full)}`,
    "// These three lines were added; the rest of the file is unchanged.",
    "",
    "",
  ].join("\n");
};
const stripHeader = (text) => text.split("\n").slice(4).join("\n");

const GENERIC = "<_A = any, _B = any, _C = any, _D = any>";
const importsOf = (rel, text) => {
  const sf = ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true);
  const out = [];
  for (const st of sf.statements) {
    if (
      !ts.isImportDeclaration(st) &&
      !(ts.isExportDeclaration(st) && st.moduleSpecifier)
    ) {
      continue;
    }
    const spec = st.moduleSpecifier.text;
    const names = new Set();
    let star = null;
    let def = false;
    const clause = ts.isImportDeclaration(st) ? st.importClause : null;
    if (clause?.name) {
      def = true;
    }
    const nb = clause?.namedBindings;
    if (nb && ts.isNamespaceImport(nb)) {
      star = nb.name.text;
      for (const m of text.matchAll(
        new RegExp(`\\b${star}\\.([A-Za-z_$][\\w$]*)`, "gu")
      )) {
        names.add(m[1]);
      }
    } else if (nb) {
      for (const el of nb.elements) {
        names.add((el.propertyName ?? el.name).text);
      }
    }
    if (
      ts.isExportDeclaration(st) &&
      st.exportClause &&
      ts.isNamedExports(st.exportClause)
    ) {
      for (const el of st.exportClause.elements) {
        names.add((el.propertyName ?? el.name).text);
      }
    }
    out.push({ def, names, spec });
  }
  return out;
};
// a value that can be called, constructed, extended, used as a decorator or read from, with or
// without type arguments, and that gives a callback passed to it parameters typed `any`
const STUB_VALUE = [
  "type StubArg = ((...args: any[]) => any) | {} | null | undefined",
  "interface StubValue {",
  `  new ${GENERIC}(...args: StubArg[]): any`,
  `  ${GENERIC}(...args: StubArg[]): any`,
  "  [key: string]: any",
  "}",
  "interface StubObject {",
  "  [key: string]: StubValue",
  "}",
];
const stubText = (names, def, objectTypes = new Set()) =>
  [
    `${oracle.STUB_MARK} stands in for the module the copied code imports; every name it imports is \`any\`.`,
    ...STUB_VALUE,
    ...[...names]
      .sort()
      .flatMap((n) => [
        `export declare const ${n}: StubValue`,
        `export type ${n}${GENERIC} = ${objectTypes.has(n) ? "StubObject" : "any"}`,
      ]),
    ...(def
      ? ["declare const stubDefault: StubValue", "export default stubDefault"]
      : []),
    "",
  ].join("\n");

const build = (key) => {
  const s = oracle.SUBJECTS[key];
  const dir = projectOf(key);
  rmSync(dir, { force: true, recursive: true });
  mkdirSync(dir, { recursive: true });
  const repoRoot = join(lib.rootOf(s.repo), s.root);
  const copied = new Set(s.files.map((f) => f.replace(/\.tsx?$/u, "")));
  const stubs = new Map();
  const externals = new Map();
  for (const f of s.files) {
    const text = readFileSync(join(repoRoot, f), "utf8");
    mkdirSync(dirname(join(dir, f)), { recursive: true });
    writeFileSync(join(dir, f), header(s, f) + text);
    for (const imp of importsOf(f, text)) {
      let target = null;
      if (imp.spec.startsWith(".")) {
        target = posix.normalize(posix.join(posix.dirname(f), imp.spec));
      } else if (
        imp.spec.startsWith("@/") &&
        s.compilerOptions.paths?.["@/*"]
      ) {
        target = imp.spec.slice(2);
      }
      if (target) {
        target = target.replace(/\.js$/u, "");
        if (copied.has(target)) {
          continue;
        }
        const cur = stubs.get(target) ?? { def: false, names: new Set() };
        for (const n of imp.names) {
          cur.names.add(n);
        }
        cur.def ||= imp.def;
        stubs.set(target, cur);
      } else {
        const cur = externals.get(imp.spec) ?? { def: false, names: new Set() };
        for (const n of imp.names) {
          cur.names.add(n);
        }
        cur.def ||= imp.def;
        externals.set(imp.spec, cur);
      }
    }
  }
  const typed = TYPED_STUBS[key] ?? {};
  for (const [target, { names, def }] of stubs) {
    const file = `${target}.ts`;
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    const text = typed[file]
      ? [
          `${oracle.STUB_MARK} stands in for the module the copied code imports, typed where the copied code reads it.`,
          ...typed[file],
          "",
        ].join("\n")
      : stubText(names, def, OBJECT_TYPES[key]);
    writeFileSync(join(dir, file), text);
  }
  if (externals.size > 0) {
    mkdirSync(join(dir, "stubs"), { recursive: true });
    const lines = [
      `${oracle.STUB_MARK} the packages the copied code imports; every name is \`any\`.`,
    ];
    for (const [spec, { names, def }] of [...externals].sort()) {
      lines.push(
        `declare module "${spec}" {`,
        ...STUB_VALUE.map((l) => `  ${l}`)
      );
      for (const n of [...names].sort()) {
        lines.push(
          `  export const ${n}: StubValue`,
          `  export type ${n}${GENERIC} = any`
        );
      }
      if (def) {
        lines.push(
          "  const stubDefault: StubValue",
          "  export default stubDefault"
        );
      }
      lines.push("}");
    }
    writeFileSync(
      join(dir, "stubs", "externals.d.ts"),
      `${lines.join("\n")}\n`
    );
  }
  const tsconfig = {
    compilerOptions: {
      module: "esnext",
      moduleResolution: "bundler",
      noEmit: true,
      skipLibCheck: true,
      strict: true,
      ...s.compilerOptions,
    },
    include: ["**/*.ts"],
  };
  writeFileSync(
    join(dir, "tsconfig.json"),
    `${JSON.stringify(tsconfig, null, 2)}\n`
  );
  copyFileSync(join(LICENSES, s.license.file), join(dir, "LICENSE"));
  writeFileSync(
    join(dir, "SOURCE.txt"),
    [
      `Copied from ${lib.githubOf(s.repo)} at commit ${lib.shaOf(s.repo)} (${s.license.name}; LICENSE in this folder).`,
      "",
      `Copied whole, with a three-line header added at the top of each (paths relative to this folder, which stands for the repository's ${s.root}):`,
      ...s.files.flatMap((f) => [
        `  ${f}`,
        `    ${lib.permalink(s.repo, posix.join(s.root, f))}`,
      ]),
      "",
      "Stubs: every other module the copied files import is a stub at its real path (its first line",
      'says "Stub:"), exporting what the copied files import from it as `any`; packages are declared',
      "in stubs/externals.d.ts.",
      "",
    ].join("\n")
  );
  console.log(
    `${key}: built ${s.files.length} files, ${stubs.size} stubs, ${externals.size} packages`
  );
};

// ── variants ───────────────────────────────────────────────────────────
const applyFix = (dir, fix) => {
  const files = oracle.ownFiles(dir);
  if (fix === "oxlint-ctd") {
    const cfg = lib.writeOxlintRuleConfig(
      join(lib.TMP, "configs", "examples-oxlint-ctd"),
      [lib.RULES.ctd.oxlint]
    );
    lib.oxlintFix({ configFile: cfg, cwd: dir, files });
  } else if (fix === "eslint-mss" || fix === "eslint-ctd") {
    const rule = fix === "eslint-mss" ? "mss" : "ctd";
    for (const f of files) {
      const r = lib.eslintFix(
        f,
        readFileSync(join(dir, f), "utf8"),
        lib.ESLINT_RULES([rule])
      );
      writeFileSync(join(dir, f), r.output);
    }
  } else if (fix === "biome-unsafe") {
    const cfg = lib.writeBiomeRuleConfig(
      join(lib.TMP, "configs", "examples-biome"),
      ["ctd", "mss"]
    );
    lib.runBiome({ configDir: cfg, cwd: dir, files, write: "unsafe" });
  } else {
    throw new Error(`unknown fix ${fix}`);
  }
};
const applyVariant = (key, v) => {
  const dir = join(WORK, key, v.id);
  rmSync(dir, { force: true, recursive: true });
  cpSync(projectOf(key), dir, { recursive: true });
  for (const step of v.steps) {
    if (step.fix) {
      applyFix(dir, step.fix);
    } else if (step.edit) {
      const [file, from, to] = step.edit;
      const text = readFileSync(join(dir, file), "utf8");
      const n = text.split(from).length - 1;
      if (n !== 1) {
        throw new Error(
          `${key} ${v.id}: "${from.slice(0, 60)}" occurs ${n} times in ${file}`
        );
      }
      writeFileSync(join(dir, file), text.replace(from, to));
    } else if (step.write) {
      const [file, text] = step.write;
      mkdirSync(dirname(join(dir, file)), { recursive: true });
      writeFileSync(join(dir, file), text);
    }
  }
  return dir;
};

// ── check ──────────────────────────────────────────────────────────────
const verbatim = (key) => {
  const s = oracle.SUBJECTS[key];
  return s.files.map((f) => ({
    file: f,
    same:
      stripHeader(readFileSync(join(projectOf(key), f), "utf8")) ===
      readFileSync(join(lib.rootOf(s.repo), s.root, f), "utf8"),
  }));
};

const main = () => {
  const keys = Object.keys(oracle.SUBJECTS);
  if (lib.flag("build")) {
    for (const key of keys) {
      build(key);
    }
  }
  const out = {
    generated: new Date().toISOString().slice(0, 10),
    subjects: {},
    tools: lib.toolVersions(),
  };
  for (const key of keys) {
    const s = oracle.SUBJECTS[key];
    const project = projectOf(key);
    const reference = oracle.check(key, project, project);
    const variants = (VARIANTS[key] ?? []).map((v) => {
      const dir = applyVariant(key, v);
      const r = oracle.check(key, dir, project);
      const got = oracle.verdict(key, r);
      return {
        ...r,
        description: v.description,
        expected: v.expected,
        id: v.id,
        match: got === v.expected,
        verdict: got,
      };
    });
    out.subjects[key] = {
      dir: s.dir,
      files: s.files.map((f) => ({
        file: f,
        permalink: lib.permalink(s.repo, posix.join(s.root, f)),
      })),
      reference,
      repo: s.repo,
      sha: lib.shaOf(s.repo),
      variants,
      verbatim: verbatim(key),
    };
    console.log(
      `${key}: verbatim ${out.subjects[key].verbatim.every((v) => v.same)}, type errors ${reference.typecheck.errors}, reports ${JSON.stringify(reference.reports)}, probes ${reference.probes.map((p) => (p.pass ? "pass" : "FAIL")).join(" ")}`
    );
    for (const v of variants) {
      console.log(
        `  ${v.id} ${v.verdict}${v.match ? "" : ` (expected ${v.expected})`}: ${v.description}`
      );
    }
  }
  lib.writeJson(join(EXAMPLES, "examples.json"), lib.scrubDeep(out));
};

main();
