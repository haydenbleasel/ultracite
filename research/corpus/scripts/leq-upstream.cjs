// Items 2, 4 and 9: small reproductions of what the linters' own fixes got wrong or fought over while
// this topic was measured, so that each can be filed (or ruled out) from a few lines of code.
//
//   comments   Oxlint's dangerous fix for a comparison with null, one rule at a time
//   typeof     Oxlint's safe `eqeqeq` fix when the other side of a `typeof` isn't a literal
//   iife       two rules of Ultracite's core preset that rewrite the same function back and forth
//   memo       `react/exhaustive-deps`, whose dangerous fix adds a dependency and then removes it
//   node       `typescript/no-unnecessary-condition` on an index signature, as Node types have
//
// Usage: LEQ_TMP=<scratch> node research/corpus/scripts/leq-upstream.cjs
// Writes results/loose-equality/upstream.json
"use strict";

const { mkdirSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./leq-lib.cjs");

process.env.OXLINT_TSGOLINT_PATH ??= join(l.CLI, "node_modules/.bin/tsgolint");
const DIR = join(l.TMP, "upstream");
const CASES = {
  comments: {
    file: "comments.ts",
    text: "export const missing = (value: unknown) =>\n  value /* from the form */ == /* or never set */ null;\n",
  },
  iife: {
    file: "iife.ts",
    text: "export const RANGES = (() => {\n  return {\n    a: 1,\n    b: 2,\n  };\n})();\n",
  },
  memo: {
    file: "memo.tsx",
    text: 'import { useCallback } from "react";\n\nexport const useSave = (value: string, send: (v: string) => void) => {\n  const save = useCallback(() => {\n    commit(value);\n  }, [value]);\n  const commit = (next: string) => {\n    send(next.trim());\n  };\n  return save;\n};\n',
  },
  typeof: {
    file: "typeof.ts",
    text: "export const isType = (value: unknown, wanted: any) => typeof value == wanted;\n",
  },
};
const place = (name) => {
  const cwd = join(DIR, name);
  mkdirSync(cwd, { recursive: true });
  writeFileSync(join(cwd, CASES[name].file), CASES[name].text);
  return { cwd, files: [CASES[name].file] };
};
const textOf = ({ cwd, files }) => readFileSync(join(cwd, files[0]), "utf8");
const lint = (configFile, at) =>
  [
    ...new Set(
      l.runOxlint({ configFile, ...at }).diagnostics.map((d) => d.rule)
    ),
  ].sort();

const main = () => {
  rmSync(DIR, { force: true, recursive: true });
  const cfg = (n) => join(DIR, "cfg", n);
  const once = (name, rules, mode) => {
    const at = place(name);
    l.oxlintFix({
      configFile: l.writeOxlintRuleConfig(
        cfg(`${name}-${Object.keys(rules).join("-").replaceAll("/", "_")}`),
        rules
      ),
      ...at,
      mode,
    });
    return { rules, mode, after: textOf(at) };
  };
  // a pair that alternates: the reports and the code after each pass
  const passes = (name, only, rules = null) => {
    const at = place(name);
    const configFile = rules
      ? l.writeOxlintRuleConfig(cfg(`${name}-alone`), rules, {
          plugins: ["react"],
        })
      : l.writeOxlintPresetConfig(cfg(`${name}-preset`), {});
    const seen = [];
    for (let i = 1; i <= 6; i += 1) {
      const reports = lint(configFile, at).filter((r) => only.includes(r));
      l.oxlintFix({ configFile, ...at, mode: "--fix-dangerously" });
      seen.push({ pass: i, reportsBefore: reports, after: textOf(at) });
    }
    const last = seen.slice(-3).map((x) => x.after);
    return {
      before: CASES[name].text,
      alternates: last[0] === last[2] && last[0] !== last[1],
      passes: seen.slice(0, 4),
    };
  };

  const node = join(DIR, "node");
  mkdirSync(node, { recursive: true });
  writeFileSync(
    join(node, "node.ts"),
    'interface Env { [key: string]: string | undefined }\ninterface Query { [key: string]: string | string[] | undefined }\nexport const one = (env: Env, key: string) => env[key] !== null;\nexport const two = (query: Query, key: string) => {\n  const value = query[key];\n  return value === null ? "" : String(value);\n};\n'
  );
  writeFileSync(
    join(node, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: { noEmit: true, strict: true, types: [] },
      files: ["node.ts"],
    })
  );
  const typed = l.writeOxlintRuleConfig(
    cfg("typed"),
    { "typescript/no-unnecessary-condition": "error" },
    { options: { typeAware: true } }
  );
  const out = {
    generated: l.GENERATED,
    tools: l.toolVersions(),
    comments: {
      before: CASES.comments.text,
      "no-eq-null alone": once(
        "comments",
        { "no-eq-null": "error" },
        "--fix-dangerously"
      ).after,
      "eqeqeq alone": once("comments", { eqeqeq: "error" }, "--fix-dangerously")
        .after,
    },
    typeof: {
      before: CASES.typeof.text,
      "eqeqeq, --fix": once("typeof", { eqeqeq: "error" }, "--fix").after,
    },
    iife: passes("iife", ["arrow-body-style", "unicorn/no-unreadable-iife"]),
    // `react/exhaustive-deps` by itself: it adds the function, then takes it out for changing every render
    memo: passes("memo", ["react-hooks/exhaustive-deps"], {
      "react/exhaustive-deps": "error",
    }),
    memoInThePreset: passes("memo", [
      "react/memo-dependencies",
      "react-hooks/exhaustive-deps",
    ]),
    node: {
      note: "Both comparisons are always the same with these types, and the rule should report two.",
      reports: l
        .runOxlint({ configFile: typed, cwd: node, files: ["node.ts"] })
        .diagnostics.map((d) => ({ line: d.line, rule: d.rule })),
    },
  };
  l.writeJson(join(l.RESULTS_DIR, "upstream.json"), out);
  console.log(JSON.stringify(out, null, 1));
};
main();
