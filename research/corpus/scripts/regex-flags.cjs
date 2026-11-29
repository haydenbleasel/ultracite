// What adding `u` (or `v`) does to every regex that has neither and whose pattern the census could
// resolve. For each one:
//   syntax      does it still parse with `u` and with `v`? regexpp (ESLint's parser), V8 (Node's
//               engine, with its exact error) and TypeScript's own regex checker (TS 5.5+, which
//               `tsc` and editors report). For a literal, a pattern that fails is an early
//               SyntaxError: the whole module fails to load. For a RegExp call it throws when the
//               call runs.
//   static      the features whose meaning changes under `u` (regex-lib.cjs uChangeFeatures)
//   dynamic     the differential test (regex-diff.cjs): the original and the `u` version on the
//               repo's own inputs, strings generated from the pattern, and Unicode edge cases
//   escapes     for the literals that fail, ESLint no-useless-escape's first suggestion ("Remove
//               the `\`", which is also what Oxlint's dangerous fix and Biome's safe fix do) applied
//               to every escape it reports in that regex, then `u` again
//   partial     patterns with dynamic parts: the static parts with each dynamic part replaced by a
//               plain letter, syntax only
// Classes: unchanged, SyntaxError, changes on realistic input (the repo's own strings), changes on
// generated plain input, changes only on exotic input (Unicode edge cases), timeout (the original
// backtracked past the limit on a generated string).
//
// Usage: REGEX_TMP=<scratch> node research/corpus/scripts/regex-flags.cjs [--repos a,b] [--workers 8]
// Reads out/regex/census/*.jsonl. Writes out/regex/flags/<repo>.jsonl and results/regex/flags.json.
"use strict";

const { cpus } = require("node:os");
const { join } = require("node:path");

const lib = require("./regex-lib.cjs");
const diff = require("./regex-diff.cjs");

const { ti } = lib;
const ts = ti.ts;
const FLAGS_DIR = join(lib.OUT_DIR, "flags");

const reasonOf = (message) =>
  message
    ? message
        .replace(/^Invalid regular expression: \/.*\/[a-z]*: /s, "")
        .replace(
          /^Invalid flags supplied to RegExp constructor '.*'$/,
          "invalid flags"
        )
    : null;

// TypeScript's regex checker (the grammar check TypeScript 5.5 added, which runs with the program's
// diagnostics) on a batch of literals: one line per literal, in a file under TMP, ES2025 target.
let tsBatchN = 0;
const tsRegexErrors = (literals) => {
  if (literals.length === 0) {
    return [];
  }
  const dir = join(lib.TMP, "ts-regex");
  lib.mkdirSync(dir, { recursive: true });
  const file = join(dir, `batch-${process.pid}-${tsBatchN++}.ts`);
  lib.writeFileSync(file, literals.map((l) => `${l};`).join("\n"));
  const program = ts.createProgram([file], {
    noEmit: true,
    noLib: true,
    target: ts.ScriptTarget.ESNext,
    types: [],
  });
  const sf = program.getSourceFile(file);
  const out = literals.map(() => []);
  for (const d of [
    ...program.getSyntacticDiagnostics(sf),
    ...program.getSemanticDiagnostics(sf),
  ]) {
    if (d.code < 1499 || d.code > 1545) {
      continue;
    }
    const { line } = sf.getLineAndCharacterOfPosition(d.start);
    out[line]?.push({
      code: d.code,
      message: ts.flattenDiagnosticMessageText(d.messageText, "\n"),
    });
  }
  return out;
};
const literalText = (pattern, flags) => `/${pattern}/${flags}`;
// ESLint no-useless-escape's "Remove the `\`" suggestions for one regex literal, applied together.
const removeUselessEscapes = (row) => {
  if (row.kind !== "literal") {
    return null;
  }
  const fixes = row.eslint
    .filter((m) => m.rule === "no-useless-escape" && m.suggestions?.[0]?.fix)
    .map((m) => m.suggestions[0].fix)
    .filter((f) => f.range[0] >= row.range[0] && f.range[1] <= row.range[1])
    .sort((a, b) => b.range[0] - a.range[0]);
  if (fixes.length === 0) {
    return null;
  }
  let raw = row.raw;
  for (const f of fixes) {
    const a = f.range[0] - row.range[0];
    const b = f.range[1] - row.range[0];
    raw = raw.slice(0, a) + f.text + raw.slice(b);
  }
  try {
    const lit = lib.regexpp.parseRegExpLiteral(raw, { ecmaVersion: 2025 });
    return {
      escapesRemoved: fixes.length,
      flags: lit.flags.raw,
      pattern: lit.pattern.raw,
      raw,
    };
  } catch (error) {
    return { error: String(error.message), escapesRemoved: fixes.length, raw };
  }
};

const main = async () => {
  const repos = lib.selectedRepos();
  const workers = Number(
    lib.arg("workers", String(Math.max(2, cpus().length - 2)))
  );
  const rowsByRepo = {};
  const jobs = [];
  for (const name of repos) {
    const rows = lib.censusRows(name);
    const inputs = new Map(
      lib
        .readJsonl(join(lib.OUT_DIR, "census", `${name}.inputs.jsonl`))
        .map((x) => [x.id, x.inputs])
    );
    const out = [];
    const tsBatch = [];
    for (const r of rows) {
      const known = r.pattern !== null && r.flags !== null;
      const base = {
        id: r.id,
        kind: r.kind,
        line: r.line,
        patternStatus: r.patternStatus,
        rel: r.rel,
        repo: name,
        test: r.test,
      };
      if (!known) {
        const rec = {
          ...base,
          status: r.patternStatus === "partial" ? "partial" : "unresolved",
        };
        if (
          r.patternStatus === "partial" &&
          r.placeholder !== null &&
          r.flags !== null &&
          !/[uv]/.test(r.flags)
        ) {
          rec.placeholderU = reasonOf(
            lib.nodeCompile(r.placeholder, `${r.flags}u`).error
          );
          rec.placeholderV = reasonOf(
            lib.nodeCompile(r.placeholder, `${r.flags}v`).error
          );
        }
        rec.flagsStatus = r.flagsStatus;
        rec.patternSource = r.patternSource;
        out.push(rec);
        continue;
      }
      if (/[uv]/.test(r.flags)) {
        out.push({ ...base, flags: r.flags, status: "has u or v" });
        continue;
      }
      if (r.validError || r.nodeError) {
        out.push({
          ...base,
          invalid: r.nodeError ?? r.validError,
          status: "invalid as written",
        });
        continue;
      }
      const uFlags = `${r.flags}u`;
      const vFlags = `${r.flags}v`;
      const rec = {
        ...base,
        flags: r.flags,
        nodeU: reasonOf(lib.nodeCompile(r.pattern, uFlags).error),
        nodeV: reasonOf(lib.nodeCompile(r.pattern, vFlags).error),
        regexppU: reasonOf(lib.validate(r.pattern, uFlags)),
        regexppV: reasonOf(lib.validate(r.pattern, vFlags)),
        status: "resolved",
        uChange: r.uChange ?? [],
      };
      if (r.kind === "literal") {
        tsBatch.push([
          rec,
          literalText(r.pattern, uFlags),
          literalText(r.pattern, vFlags),
        ]);
      }
      const parsed = lib.parse(r.pattern, r.flags);
      const inp = diff.inputsFor(
        parsed.ast ?? null,
        r.pattern,
        r.flags,
        inputs.get(r.id) ?? []
      );
      // the code's own uses, when every one of them is known
      const KNOWN = new Set([
        "test",
        "search",
        "split",
        "replace",
        "replaceAll",
        "match",
        "exec",
        "matchAll",
      ]);
      const consumers =
        r.uses.length > 0 &&
        !r.binding.exported &&
        !["object property", "array element", "member assigned"].includes(
          r.binding.kind
        ) &&
        r.uses.every((u) => KNOWN.has(u.kind))
          ? r.uses.map((u) => ({
              kind: u.kind,
              text:
                u.replacement?.kind === "string" &&
                !u.replacement.text.endsWith("...")
                  ? u.replacement.text
                  : undefined,
            }))
          : null;
      rec.inputs = {
        edge: inp.edge.length,
        plain: inp.plain.length,
        repo: inp.repo.length,
      };
      if (!rec.nodeU) {
        jobs.push({
          a: { flags: r.flags, pattern: r.pattern },
          b: { flags: uFlags, pattern: r.pattern },
          consumers,
          id: `${r.id}|u`,
          inputs: inp,
        });
      }
      if (!rec.nodeV) {
        jobs.push({
          a: { flags: r.flags, pattern: r.pattern },
          b: { flags: vFlags, pattern: r.pattern },
          id: `${r.id}|v`,
          inputs: inp,
        });
      }
      if (rec.nodeU) {
        const fixed = removeUselessEscapes(r);
        if (fixed) {
          rec.escapeFix = {
            escapesRemoved: fixed.escapesRemoved,
            error: fixed.error ?? null,
            nodeU: fixed.error
              ? null
              : reasonOf(
                  lib.nodeCompile(fixed.pattern, `${fixed.flags}u`).error
                ),
            raw: fixed.raw,
          };
          if (!fixed.error) {
            jobs.push({
              a: { flags: r.flags, pattern: r.pattern },
              b: { flags: fixed.flags, pattern: fixed.pattern },
              id: `${r.id}|escape`,
              inputs: inp,
            });
            if (!rec.escapeFix.nodeU) {
              jobs.push({
                a: { flags: r.flags, pattern: r.pattern },
                b: { flags: `${fixed.flags}u`, pattern: fixed.pattern },
                id: `${r.id}|escape+u`,
                inputs: inp,
              });
            }
          }
        } else {
          rec.escapeFix = null;
        }
      }
      out.push(rec);
    }
    const tsU = tsRegexErrors(tsBatch.map((b) => b[1]));
    const tsV = tsRegexErrors(tsBatch.map((b) => b[2]));
    tsBatch.forEach(([rec], i) => {
      rec.tsU = tsU[i];
      rec.tsV = tsV[i];
    });
    rowsByRepo[name] = out;
  }
  console.log(`differential jobs: ${jobs.length} on ${workers} workers`);
  const started = Date.now();
  const results = await diff.runAll(jobs, {
    onProgress: (d, n) =>
      console.log(
        `  ${d}/${n} in ${Math.round((Date.now() - started) / 1000)} s`
      ),
    timeoutMs: Number(lib.arg("timeout", "6000")),
    workers,
  });
  for (const [name, out] of Object.entries(rowsByRepo)) {
    for (const rec of out) {
      if (rec.status !== "resolved") {
        continue;
      }
      for (const k of ["u", "v", "escape", "escape+u"]) {
        const r = results.get(`${rec.id}|${k}`);
        if (r) {
          rec[`diff:${k}`] = r;
        }
      }
      rec.classU = rec.nodeU ? "SyntaxError" : diff.classify(rec["diff:u"]);
      rec.classUCode = rec.nodeU
        ? "SyntaxError"
        : diff.classify(rec["diff:u"], { consumer: true });
      rec.classV = rec.nodeV ? "SyntaxError" : diff.classify(rec["diff:v"]);
      if (rec.escapeFix && !rec.escapeFix.error) {
        rec.classEscape = diff.classify(rec["diff:escape"]);
        rec.classEscapeU = rec.escapeFix.nodeU
          ? "SyntaxError"
          : diff.classify(rec["diff:escape+u"]);
      }
    }
    lib.writeJsonl(join(FLAGS_DIR, `${name}.jsonl`), lib.scrubDeep(out));
  }
  if (lib.flag("no-aggregate")) {
    return;
  }
  aggregate();
};

// ── aggregate ──────────────────────────────────────────────────────────
const aggregate = () => {
  const out = {
    generated: new Date().toISOString(),
    tools: lib.toolVersions(),
    buckets: {},
    examples: {},
  };
  const bump = (key, part, field, n = 1) => {
    out.buckets[key] ??= {};
    out.buckets[key][part] ??= {};
    out.buckets[key][part][field] = (out.buckets[key][part][field] ?? 0) + n;
  };
  const ex = (cls, rec, extra = {}) => {
    out.examples[cls] ??= [];
    if (out.examples[cls].length < 25 && !rec.test) {
      out.examples[cls].push({
        id: rec.id,
        permalink: lib.permalink(rec.repo, rec.rel, rec.line),
        ...extra,
      });
    }
  };
  const rowsById = new Map();
  for (const name of lib.ALL) {
    for (const r of lib.censusRows(name)) {
      rowsById.set(r.id, r);
    }
  }
  for (const name of lib.ALL) {
    const set = lib.setOf(name);
    const keys = [
      name,
      set === "dogfood" ? null : set,
      set === "dogfood" ? null : "external",
    ].filter(Boolean);
    for (const rec of lib.readJsonl(join(FLAGS_DIR, `${name}.jsonl`))) {
      const part = rec.test ? "tests" : "source";
      const row = rowsById.get(rec.id);
      for (const key of keys) {
        bump(key, part, `status:${rec.status}`);
        if (rec.status === "partial") {
          bump(key, part, `partialU:${rec.placeholderU ?? "parses"}`);
        }
        if (rec.status === "unresolved") {
          bump(
            key,
            part,
            `unresolvedSource:${rec.patternSource ?? rec.patternStatus}`
          );
          bump(key, part, `unresolvedFlags:${rec.flagsStatus}`);
        }
        if (rec.status !== "resolved") {
          continue;
        }
        bump(key, part, `kind:${rec.kind}`);
        bump(key, part, `classU:${rec.classU}`);
        bump(key, part, `classV:${rec.classV}`);
        bump(key, part, `classU:${rec.kind}:${rec.classU}`);
        bump(key, part, `classUCode:${rec.classUCode}`);
        if (rec.classU !== "unchanged" && rec.classU !== "SyntaxError") {
          bump(key, part, `classUCodeOfChanged:${rec.classUCode}`);
        }
        if (rec.nodeU) {
          bump(key, part, `nodeU:${rec.nodeU}`);
        }
        if (rec.nodeV) {
          bump(key, part, `nodeV:${rec.nodeV}`);
        }
        if (Boolean(rec.nodeU) !== Boolean(rec.regexppU)) {
          bump(key, part, "regexppNodeDisagreeU");
        }
        if (Boolean(rec.nodeV) !== Boolean(rec.regexppV)) {
          bump(key, part, "regexppNodeDisagreeV");
        }
        if (rec.kind === "literal") {
          const tsU = (rec.tsU ?? []).length > 0;
          bump(
            key,
            part,
            `tsU:${tsU ? "error" : "none"}:${rec.nodeU ? "nodeError" : "nodeOk"}`
          );
          for (const d of rec.tsU ?? []) {
            bump(key, part, `tsUCode:${d.code}`);
          }
        }
        for (const f of rec.uChange) {
          bump(key, part, `static:${f}`);
          bump(key, part, `static:${f}:${rec.classU}`);
        }
        if (rec.uChange.length === 0) {
          bump(key, part, `static:none:${rec.classU}`);
        }
        const d = rec["diff:u"];
        if (d?.edgeKinds) {
          for (const k of Object.keys(d.edgeKinds)) {
            bump(key, part, `edgeKindU:${k}`);
          }
        }
        if (rec.inputs?.repo > 0) {
          bump(key, part, "withRepoInputs");
        }
        if (rec.escapeFix) {
          bump(key, part, "escapeFixApplies");
          bump(
            key,
            part,
            `escapeFix:${rec.escapeFix.error ? "fix error" : rec.escapeFix.nodeU ? `still fails: ${rec.escapeFix.nodeU}` : "parses with u"}`
          );
          if (rec.classEscape) {
            bump(key, part, `classEscape:${rec.classEscape}`);
          }
          if (rec.classEscapeU) {
            bump(key, part, `classEscapeU:${rec.classEscapeU}`);
          }
        } else if (rec.nodeU) {
          bump(
            key,
            part,
            rec.kind === "literal" ? "failsWithoutEscapeFix" : "failsCall"
          );
        }
        if (row && row.flags.includes("i")) {
          bump(key, part, `classU:i:${rec.classU}`);
        }
        if (key === name) {
          const extra = {
            flags: rec.flags,
            pattern:
              row?.pattern?.length > 160
                ? `${row.pattern.slice(0, 157)}...`
                : row?.pattern,
            static: rec.uChange,
          };
          if (rec.classU === "SyntaxError") {
            ex(`u SyntaxError (${rec.kind})`, rec, {
              ...extra,
              error: rec.nodeU,
              escapeFix: rec.escapeFix?.raw ?? null,
            });
          } else if (rec.classU !== "unchanged") {
            ex(`u ${rec.classU}`, rec, {
              ...extra,
              example: d?.examples?.[0] ?? null,
            });
          }
          if (rec.classV === "SyntaxError" && !rec.nodeU) {
            ex("v SyntaxError where u parses", rec, {
              ...extra,
              error: rec.nodeV,
            });
          }
          if (rec.classEscapeU && rec.classEscapeU !== "unchanged") {
            ex(`escape+u ${rec.classEscapeU}`, rec, {
              ...extra,
              escapeFix: rec.escapeFix.raw,
              example: rec["diff:escape+u"]?.examples?.[0] ?? null,
            });
          }
        }
      }
    }
  }
  lib.writeJson(join(lib.RESULTS_DIR, "flags.json"), lib.scrubDeep(out));
};

if (lib.flag("aggregate")) {
  aggregate();
} else {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
