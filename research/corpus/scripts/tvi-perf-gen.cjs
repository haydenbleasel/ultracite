// Generated type-check benchmark for the type-definitions topic: the same object types declared
// as type aliases and as interfaces, and the same compositions written as `&` intersections and
// as `extends`, at several sizes. Each project is one tsconfig and a handful of files; nothing in
// it runs.
//
//   objects-alias       N `type T_i = { … }` with five members, one of them typed with T_(i-1),
//                       each used: a value annotated with it, a function taking it, and an
//                       assignment from T_i to a structurally identical T'_i (so the checker
//                       compares them)
//   objects-interface   the same with `interface T_i { … }`
//   compose-intersection  B base types, and N `type C_i = B_a & B_b & { own_i: number }` built on
//                       them, each used: a value, an assignment from C_i to a structurally
//                       identical D_i (one composition checked against another), to B_a and to
//                       B_b, and a function from C_i to a base it shares with C_(i-1)
//   compose-extends     the same with `interface C_i extends B_a, B_b { own_i: number }`
//
// Usage (from tvi-perf.cjs, or alone): node research/corpus/scripts/tvi-perf-gen.cjs <dir> <N>
"use strict";

const { mkdirSync, rmSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const FILES = 10;
const BASES = 50;

const tsconfig = {
  compilerOptions: {
    lib: ["es2022"],
    module: "esnext",
    moduleResolution: "bundler",
    noEmit: true,
    skipLibCheck: true,
    strict: true,
    target: "es2022",
    types: [],
  },
  include: ["src"],
};

const objects = (kind, n) => {
  const files = Array.from({ length: FILES }, () => []);
  for (let i = 0; i < n; i += 1) {
    const f = i % FILES;
    const prev = i > 0 ? `T${i - 1}` : "undefined";
    const body = `{ id${i}: string; count: number; label?: string; parent: ${prev} | null; tags: readonly string[] }`;
    const decl = (name) =>
      kind === "alias"
        ? `export type ${name} = ${body};`
        : `export interface ${name} ${body}`;
    files[f].push(
      decl(`T${i}`),
      decl(`U${i}`),
      `export const v${i}: T${i} = { count: ${i}, id${i}: "x", parent: null, tags: [] };`,
      `export const u${i}: U${i} = v${i};`,
      `export const take${i} = (t: T${i}): number => t.count;`
    );
  }
  return files;
};

const compose = (kind, n) => {
  const files = Array.from({ length: FILES }, () => []);
  const base = [];
  for (let b = 0; b < BASES; b += 1) {
    base.push(
      `export interface B${b} { b${b}: string; shared: number; m${b}: (x: number) => string }`
    );
  }
  const pairOf = (i) => [
    i % BASES,
    (i * 7 + 3) % BASES === i % BASES ? (i + 1) % BASES : (i * 7 + 3) % BASES,
  ];
  for (let i = 0; i < n; i += 1) {
    const f = i % FILES;
    const [a, b] = pairOf(i);
    const own = `{ own${i}: number }`;
    const decl = (name) =>
      kind === "intersection"
        ? `export type ${name} = B${a} & B${b} & ${own};`
        : `export interface ${name} extends B${a}, B${b} ${own}`;
    const value = `{ b${a}: "a", b${b}: "b", m${a}: String, m${b}: String, own${i}: ${i}, shared: 1 }`;
    files[f].push(
      decl(`C${i}`),
      decl(`D${i}`),
      `export const c${i}: C${i} = ${value};`,
      `export const d${i}: D${i} = c${i};`,
      `export const toA${i}: B${a} = c${i};`,
      `export const toB${i}: B${b} = c${i};`
    );
    if (i > 0) {
      const [pa, pb] = pairOf(i - 1);
      if (pa === a || pa === b || pb === a || pb === b) {
        const sharedBase = pa === a || pb === a ? a : b;
        files[f].push(
          `export const share${i} = (x: C${i}): B${sharedBase} => x;`
        );
      }
    }
  }
  return { base, files };
};

const generate = (dir, variant, n) => {
  rmSync(dir, { force: true, recursive: true });
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(
    join(dir, "tsconfig.json"),
    `${JSON.stringify(tsconfig, null, 2)}\n`
  );
  if (variant.startsWith("objects-")) {
    const files = objects(
      variant === "objects-alias" ? "alias" : "interface",
      n
    );
    // every file imports the others' types by module, so names resolve across files
    files.forEach((lines, f) => {
      const imports = Array.from({ length: FILES }, (_, g) => g)
        .filter((g) => g !== f)
        .map((g) => `import type * as M${g} from "./f${g}";`);
      // T_(i-1) lives in the previous file: re-export through a shared barrel instead
      writeFileSync(
        join(dir, "src", `f${f}.ts`),
        `${imports.join("\n")}\nimport type { ${prevNames(f, n).join(", ") || "Never"} } from "./all";\n${lines.join("\n")}\n`
      );
    });
    writeFileSync(
      join(dir, "src", "all.ts"),
      `${Array.from({ length: FILES }, (_, g) => `export type * from "./f${g}";`).join("\n")}\nexport type Never = never;\n`
    );
  } else {
    const { base, files } = compose(
      variant === "compose-intersection" ? "intersection" : "extends",
      n
    );
    writeFileSync(join(dir, "src", "base.ts"), `${base.join("\n")}\n`);
    const baseNames = Array.from({ length: BASES }, (_, b) => `B${b}`).join(
      ", "
    );
    files.forEach((lines, f) => {
      writeFileSync(
        join(dir, "src", `f${f}.ts`),
        `import type { ${baseNames} } from "./base";\n${lines.join("\n")}\n`
      );
    });
  }
  return dir;
};
// the T_(i-1) names a file needs from other files
const prevNames = (f, n) => {
  const out = [];
  for (let i = 1; i < n; i += 1) {
    if (i % FILES === f && (i - 1) % FILES !== f) {
      out.push(`T${i - 1}`);
    }
  }
  return out;
};

const VARIANTS = [
  "objects-alias",
  "objects-interface",
  "compose-intersection",
  "compose-extends",
];

module.exports = { BASES, FILES, VARIANTS, generate, tsconfig };

if (require.main === module) {
  const [dir, n] = process.argv.slice(2);
  for (const v of VARIANTS) {
    generate(join(dir, v), v, Number(n));
  }
}
