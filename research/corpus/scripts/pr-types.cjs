// Item 7: what the type system stops. Three questions:
//   - which changes to a parameter each readonly type turns into a type error
//   - what giving a parameter a new value costs in narrowing
//   - how many reports typescript-eslint's prefer-readonly-parameter-types makes on Zod and Hono,
//     type-checked from their clones without an install
//
// Usage: PR_TMP=<scratch> node research/corpus/scripts/pr-types.cjs [--skip-repos]
// Writes results/param-reassign/types.json, and the cases to calibration/param-reassign/types/
"use strict";

const { mkdirSync, writeFileSync } = require("node:fs");
const { join, relative } = require("node:path");

const l = require("./pr-lib.cjs");

const { ts } = l;
const DIR = join(l.CALIBRATION_DIR, "types");
const HEAD = `interface Item { n: number }
interface Post { author: { name: string }; tags: string[]; title: string }
type Deep<T> = T extends (infer U)[] ? readonly Deep<U>[] : T extends object ? { readonly [K in keyof T]: Deep<T[K]> } : T;
declare function fill(p: Post): void;
declare function sortAll(p: Item[]): void;
declare function put(p: Map<string, Item>): void;
`;
const OBJECT_CHANGES = {
  "p.title = …": 'p.title = "x";',
  "delete p.title": "delete (p as Partial<typeof p>).title;",
  "p.author.name = … (nested)": 'p.author.name = "x";',
  "p.tags.push(…) (nested)": 'p.tags.push("x");',
  "Object.assign(p, …)": 'Object.assign(p, { title: "x" });',
  "Reflect.set(p, …)": 'Reflect.set(p, "title", "x");',
  "const q: Post = p; q.title = …": 'const q: Post = p; q.title = "x";',
  "const q = p; q.title = …": 'const q = p; q.title = "x";',
  "fill(p), which changes it": "fill(p);",
  "p = … (a new value)": "p = { ...p };",
};
const ARRAY_CHANGES = {
  "p.push(…)": "p.push({ n: 1 });",
  "p.sort()": "p.sort((a, b) => a.n - b.n);",
  "p[0] = …": "p[0] = { n: 1 };",
  "p.length = 0": "p.length = 0;",
  "p[0].n = … (an item)": "p[0]!.n = 1;",
  "for (const x of p) x.n = …": "for (const x of p) { x.n = 1; }",
  "Object.assign(p, …)": "Object.assign(p, [{ n: 1 }]);",
  "const q: Item[] = p; q.push(…)": "const q: Item[] = p; q.push({ n: 1 });",
  "sortAll(p), which changes it": "sortAll(p);",
  "p = … (a new value)": "p = [...p];",
};
const MAP_CHANGES = {
  "p.set(…)": 'p.set("a", { n: 1 });',
  "p.delete(…)": 'p.delete("a");',
  "p.get(…).n = … (a value)": 'p.get("a")!.n = 1;',
  "put(p), which changes it": "put(p);",
};
const MATRIX = {
  object: {
    changes: OBJECT_CHANGES,
    types: {
      Post: "Post",
      "Readonly<Post>": "Readonly<Post>",
      "deep readonly": "Deep<Post>",
    },
  },
  array: {
    changes: ARRAY_CHANGES,
    types: {
      "Item[]": "Item[]",
      "readonly Item[]": "readonly Item[]",
      "readonly Readonly<Item>[]": "readonly Readonly<Item>[]",
      "deep readonly": "Deep<Item[]>",
    },
  },
  map: {
    changes: MAP_CHANGES,
    types: {
      "Map<string, Item>": "Map<string, Item>",
      "ReadonlyMap<string, Item>": "ReadonlyMap<string, Item>",
    },
  },
};
// What a caller that says its own value is readonly is stopped from passing. A readonly property isn't
// checked when an object is passed, and a readonly array is.
const ARGUMENTS = {
  "[1, 2] as const, written in the call, to (p: number[])":
    "declare function f(p: number[]): void; f([1, 2] as const);",
  "a variable that is [1, 2] as const, to (p: number[])":
    "declare function f(p: number[]): void; const a = [1, 2] as const; f(a);",
  "a variable that is { title } as const, to (p: { title: string })":
    'declare function f(p: { title: string }): void; const a = { title: "x" } as const; f(a);',
  "a variable that is { tags: [] } as const, to (p: { tags: string[] })":
    'declare function f(p: { tags: string[] }): void; const a = { tags: ["x"] } as const; f(a);',
  "a Readonly<{ title: string }>, to (p: { title: string })":
    "declare function f(p: { title: string }): void; declare const a: Readonly<{ title: string }>; f(a);",
  "Object.freeze({ title }), to (p: { title: string })":
    'declare function f(p: { title: string }): void; f(Object.freeze({ title: "x" as string }));',
  "a readonly string[], to (p: string[])":
    "declare function f(p: string[]): void; declare const a: readonly string[]; f(a);",
  "a ReadonlyMap, to (p: Map)":
    "declare function f(p: Map<string, number>): void; declare const a: ReadonlyMap<string, number>; f(a);",
};
const NARROWING = {
  "never reassigned, read in a closure":
    "export function f(p?: string) { if (p === undefined) { return () => 0; } return () => p.length; }",
  "reassigned before the closure":
    'export function f(p?: string) { p = p ?? "x"; return () => p.length; }',
  "reassigned after the closure":
    'export function f(p?: string) { if (p === undefined) { return () => 0; } const g = () => p.length; p = "y"; return g; }',
  "reassigned in a loop with the closure":
    "export function f(p: string | undefined) { const out: (() => number)[] = []; while (p !== undefined) { out.push(() => p.length); p = undefined; } return out; }",
  "reassigned in a nested function":
    "export function f(p?: string) { if (p === undefined) { return () => 0; } const clear = () => { p = undefined; }; clear(); return () => p.length; }",
  "a const with its own name, any order":
    'export function f(p?: string) { const q = p ?? "x"; const g = () => q.length; return g; }',
  "a let copy, reassigned after the closure":
    'export function f(p?: string) { let q = p; if (q === undefined) { return () => 0; } const g = () => q.length; q = "y"; return g; }',
  "destructured union, never reassigned":
    'type A = { kind: "n"; value: number } | { kind: "s"; value: string }; export function f({ kind, value }: A) { return kind === "n" ? value.toFixed() : value.trim(); }',
  "destructured union, value reassigned first":
    'type A = { kind: "n"; value: number } | { kind: "s"; value: string }; export function f({ kind, value }: A) { if (kind === "s") { value = value.trim(); } return kind === "n" ? value.toFixed() : value; }',
  "a new type for the parameter":
    'export function f(p: string) { p = p.split(","); return p; }',
  "a const for the new type":
    'export function f(p: string) { const parts = p.split(","); return parts; }',
};
const check = (cases) => {
  const files = new Map(
    Object.entries(cases).map(([name, text]) => [`/t/${name}.ts`, text])
  );
  const options = {
    lib: ["lib.es2023.d.ts", "lib.dom.d.ts"],
    module: ts.ModuleKind.ESNext,
    moduleDetection: ts.ModuleDetectionKind.Force,
    noEmit: true,
    noUncheckedIndexedAccess: true,
    skipLibCheck: true,
    strict: true,
    target: ts.ScriptTarget.ES2023,
    types: [],
  };
  const host = ts.createCompilerHost(options);
  const get = host.getSourceFile.bind(host);
  host.getSourceFile = (f, ...rest) =>
    files.has(f)
      ? ts.createSourceFile(f, files.get(f), ts.ScriptTarget.ES2023, true)
      : get(f, ...rest);
  host.fileExists = (f) => files.has(f) || ts.sys.fileExists(f);
  host.readFile = (f) => files.get(f) ?? ts.sys.readFile(f);
  const program = ts.createProgram({
    host,
    options,
    rootNames: [...files.keys()],
  });
  return Object.fromEntries(
    [...files.keys()].map((f) => {
      const sf = program.getSourceFile(f);
      const found = [
        ...program.getSyntacticDiagnostics(sf),
        ...program.getSemanticDiagnostics(sf),
      ];
      return [
        f.slice(3, -3),
        found.map((d) => ({
          code: d.code,
          message: ts
            .flattenDiagnosticMessageText(d.messageText, " ")
            .slice(0, 200),
        })),
      ];
    })
  );
};
const matrix = () => {
  const cases = {};
  const index = {};
  for (const [group, { changes, types }] of Object.entries(MATRIX)) {
    let c = 0;
    for (const [change, body] of Object.entries(changes)) {
      c += 1;
      let t = 0;
      for (const [label, type] of Object.entries(types)) {
        t += 1;
        const key = `${group}-${c}-${t}`;
        cases[key] = `${HEAD}export function f(p: ${type}) { ${body} }\n`;
        index[key] = { change, group, label };
      }
    }
  }
  const found = check(cases);
  const out = {};
  for (const [key, { change, group, label }] of Object.entries(index)) {
    ((out[group] ??= {})[change] ??= {})[label] =
      found[key].length > 0
        ? `stopped (TS${found[key][0].code})`
        : "gets through";
  }
  return { cases, out };
};

const preferReadonly = async (repo) => {
  const { createRequire } = require("node:module");
  const need = createRequire(join(l.ULTRACITE, "packages/cli/package.json"));
  const plugin = need("@typescript-eslint/eslint-plugin");
  const parser = need("@typescript-eslint/parser");
  const { Linter } = need("eslint");
  const { buildProgram } = require("./swe-types.cjs");
  const { program } = buildProgram(repo);
  const root = l.rootOf(repo);
  const OPTIONS = {
    default: {},
    "ignoreInferredTypes and treatMethodsAsReadonly": {
      ignoreInferredTypes: true,
      treatMethodsAsReadonly: true,
    },
  };
  const counts = Object.fromEntries(Object.keys(OPTIONS).map((k) => [k, 0]));
  let files = 0;
  let failed = 0;
  const linter = new Linter({ configType: "flat", cwd: root });
  for (const { group, rel } of l.filesOf(repo)) {
    if (group !== "source" || !/\.tsx?$/u.test(rel)) {
      continue;
    }
    const sf = program.getSourceFile(join(root, rel));
    if (!sf) {
      failed += 1;
      continue;
    }
    files += 1;
    for (const [name, option] of Object.entries(OPTIONS)) {
      const messages = linter.verify(
        sf.text,
        [
          {
            files: ["**/*.ts", "**/*.tsx"],
            languageOptions: { parser, parserOptions: { programs: [program] } },
            linterOptions: { noInlineConfig: true },
            plugins: { ts: plugin },
            rules: { "ts/prefer-readonly-parameter-types": ["error", option] },
          },
        ],
        { filename: join(root, rel) }
      );
      const fatal = messages.filter((m) => m.fatal);
      if (fatal.length > 0) {
        throw new Error(`${repo}/${rel}: ${fatal[0].message}`);
      }
      counts[name] += messages.length;
    }
  }
  const inv = l.readJson(join(l.RESULTS_DIR, "inventory.json")).perRepo[repo]
    .source;
  return {
    files,
    filesNotInTheProgram: failed,
    reports: counts,
    parameters: inv.params,
    annotatedParameters: inv.annotated,
    parametersChanged: inv.change.params,
    readonlyParameters: inv.readonlyParams,
  };
};

(async () => {
  const { cases, out } = matrix();
  const args = check(
    Object.fromEntries(
      Object.entries(ARGUMENTS).map(([, v], i) => [
        `argument-${i}`,
        `${v}\nexport {};\n`,
      ])
    )
  );
  const narrow = check(
    Object.fromEntries(
      Object.entries(NARROWING).map(([, v], i) => [`narrowing-${i}`, `${v}\n`])
    )
  );
  mkdirSync(DIR, { recursive: true });
  writeFileSync(
    join(DIR, "changes.txt"),
    `${Object.entries(cases)
      .map(([k, v]) => `// ${k}\n${v.slice(HEAD.length)}`)
      .join("")}`
  );
  writeFileSync(join(DIR, "head.txt"), HEAD);
  const repos = {};
  if (!l.flag("skip-repos")) {
    for (const repo of ["zod", "hono"]) {
      repos[repo] = await preferReadonly(repo);
      console.log(repo, JSON.stringify(repos[repo]));
    }
  }
  l.writeJson(join(l.RESULTS_DIR, "types.json"), {
    generated: l.GENERATED,
    tools: l.toolVersions(),
    options: "strict, noUncheckedIndexedAccess, lib es2023 and dom",
    changes: out,
    arguments: Object.fromEntries(
      Object.entries(ARGUMENTS).map(([k], i) => [
        k,
        args[`argument-${i}`].length > 0
          ? `stopped (TS${args[`argument-${i}`][0].code})`
          : "accepted",
      ])
    ),
    narrowing: Object.fromEntries(
      Object.entries(NARROWING).map(([k, code], i) => [
        k,
        { code, errors: narrow[`narrowing-${i}`] },
      ])
    ),
    preferReadonlyParameterTypes: {
      note: "Neither repository has its dependencies installed, so a type from a package is `any` to the checker and isn't reported. The counts are lower bounds.",
      ...repos,
    },
  });
  for (const [g, rows] of Object.entries(out)) {
    console.log("##", g);
    console.table(rows);
  }
  console.log(args);
  for (const [i, k] of Object.keys(NARROWING).entries()) {
    console.log(
      k,
      "→",
      narrow[`narrowing-${i}`]
        .map((e) => `TS${e.code} ${e.message}`)
        .join(" | ") || "fine"
    );
  }
})();
