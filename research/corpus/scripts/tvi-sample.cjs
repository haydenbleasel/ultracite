// Are the new type errors real bugs? (item 4 of the type-definitions topic) The worksheets for the
// hand reading of the errors tvi-fixes.cjs found:
//
//   method   every new error after ESLint's method-signature-style fix (each repo with its own
//            tsconfig, and with strictFunctionTypes forced on where the repo leaves it off), or a
//            sample stratified by repo when there are more than SAMPLE (at least MIN_PER_REPO from
//            each repo, the rest in proportion, seeded); each with the converted method signatures
//            its message names, before and after, and the lines around the error
//   index    every new error after Oxlint's consistent-type-definitions fix, with the converted
//            aliases its message names
//
// Codebook (labels go in results/type-vs-interface/classifications.json, `labels`, one per id,
// `category` plus `member`, `callPath` and `notes`):
//   method   real-unsoundness   along a path in the repo's own code (tests included), a call the
//                               method's bivariance allowed hands the implementation a value its
//                               declared parameter type doesn't cover; give the path, and say in
//                               the notes whether the implementation copes
//            latent-unsoundness the implementation would mishandle a value the interface admits
//                               (it calls a method the wider type lacks, or reads through a null
//                               the interface allows), but no path in the repo passes one
//            harmless-mismatch  the declared types disagree (a nominal twin, a class for the
//                               interface it implements, a mutable array for a readonly one, a
//                               non-null type where the interface allows null) but the
//                               implementation handles every value the interface admits: it reads
//                               only what both types have, ignores the parameter, doesn't mutate,
//                               or checks for null; correcting the declaration is the whole fix
//            deliberate-bivariance  the code relies on method bivariance by design: a covariant
//                               container or schema type, a registry of options, checks or
//                               constructors typed over a base, a subclass `init(inst)` pattern;
//                               the right values arrive by a runtime invariant the types don't
//                               express, and a fix needs a design change (generics, `in`/`out`
//                               variance annotations, or keeping the method)
//            declaration-artifact  the error comes from how the fix rewrote the declaration, not
//                               from variance: a merged or overloaded member that became
//                               conflicting properties, an augmentation of a lib method
//            pre-existing       the same file, line and code had an error before the fix; only
//                               its message changed
//   index    widen-consumer     the consumer only needs some object, or only keys it can name:
//                               widening its parameter or constraint (to `object`, a generic
//                               `T extends object`, or a mapped type over the argument's own keys)
//                               keeps every check
//            consumer-needs-index  the consumer reads or writes arbitrary keys (a query-string
//                               serializer, a headers bag, a context bag shared across links), so
//                               the index signature is the point: keep the alias, or build a
//                               Record at the call site
//            empty-or-default   an empty alias, or one used as the default of a type parameter
//                               constrained to an index-signature type, which the interface no
//                               longer satisfies
//            cast               a type assertion between an index-signature type and the
//                               converted type, which TypeScript now rejects because neither is
//                               assignable to the other
//            other              anything else (say what)
//
// Usage: node research/corpus/scripts/tvi-sample.cjs [--sample 80] [--seed 7]
// Writes results/type-vs-interface/sample.json and out/type-vs-interface/worksheet-{method,index}.md.
"use strict";

const { existsSync, readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const lib = require("./tvi-lib.cjs");

const SAMPLE = Number(lib.arg("sample", "80"));
const SEED = Number(lib.arg("seed", "7"));
const MIN_PER_REPO = 3;

const rng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d_2b_79_f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};
const shuffle = (xs, random) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const resultOf = (name) => {
  const f = join(lib.OUT_DIR, "fixes", `${name}.result.json`);
  return existsSync(f) ? lib.readJson(f) : null;
};
const textOf = (name, path, file) => {
  const fixed = join(lib.OUT_DIR, "fixed", path, name, file);
  if (existsSync(fixed)) {
    return readFileSync(fixed, "utf8");
  }
  const orig = join(lib.rootOf(name), file);
  return existsSync(orig) ? readFileSync(orig, "utf8") : "";
};
const original = (name, file) => {
  const orig = join(lib.rootOf(name), file);
  return existsSync(orig) ? readFileSync(orig, "utf8") : "";
};

// converted declarations of one path in one repo, by name
const convertedCache = new Map();
const converted = (name, path) => {
  const key = `${name}|${path}`;
  if (convertedCache.has(key)) {
    return convertedCache.get(key);
  }
  const out = { aliases: [], members: [] };
  const root = join(lib.OUT_DIR, "fixed", path, name);
  if (existsSync(root)) {
    const files = lib
      .filesOf(name)
      .filter((f) => existsSync(join(root, f.rel)));
    for (const f of files) {
      const before = lib.inventoryFile(f.rel, original(name, f.rel));
      const after = lib.inventoryFile(
        f.rel,
        readFileSync(join(root, f.rel), "utf8")
      );
      const left = new Set(
        after.members
          .filter((m) => m.kind === "method")
          .map((m) => `${m.containerName}|${m.key}`)
      );
      for (const m of before.members.filter((x) => x.kind === "method")) {
        if (!left.has(`${m.containerName}|${m.key}`)) {
          const afterRow = after.members.find(
            (x) => x.containerName === m.containerName && x.key === m.key
          );
          out.members.push({
            after: afterRow
              ? lineAt(readFileSync(join(root, f.rel), "utf8"), afterRow.line)
              : null,
            before: lineAt(original(name, f.rel), m.line),
            container: m.containerName,
            file: f.rel,
            key: m.key,
            line: m.line,
          });
        }
      }
      const names = new Set(after.aliases.map((a) => a.name));
      for (const a of before.aliases.filter(
        (x) => x.class === "object" && !names.has(x.name)
      )) {
        out.aliases.push({
          before: lineAt(original(name, f.rel), a.line),
          file: f.rel,
          line: a.line,
          name: a.name,
        });
      }
    }
  }
  convertedCache.set(key, out);
  return out;
};
const lineAt = (text, line) =>
  (text.split("\n")[line - 1] ?? "").trim().slice(0, 240);
const context = (text, line, radius = 3) =>
  text
    .split("\n")
    .slice(Math.max(0, line - 1 - radius), line + radius)
    .map(
      (l, i) =>
        `${String(Math.max(1, line - radius) + i).padStart(5)}${Math.max(1, line - radius) + i === line ? " >" : "  "} ${l}`
    )
    .join("\n");
// names in a message: properties, 'a.b' paths, and quoted identifiers
const namesIn = (message) => {
  const out = new Set();
  for (const m of message.matchAll(/'([A-Za-z_$][\w$.]*)'/gu)) {
    for (const part of m[1].split(".")) {
      out.add(part);
    }
  }
  return out;
};

const itemsFor = (kind) => {
  const items = [];
  for (const name of lib.ALL) {
    const r = resultOf(name);
    if (!r) {
      continue;
    }
    const sft = r.typecheck?.strictness?.strictFunctionTypes;
    const rows = (r.newDiagnostics ?? []).filter((d) =>
      kind === "method"
        ? d.path === "eslint-mss" ||
          (!sft && d.path === "eslint-mss+strictFunctionTypes")
        : d.path === "oxlint-ctd"
    );
    const seen = new Set();
    for (const d of rows) {
      const k = `${d.file}|${d.code}|${d.message}`;
      if (seen.has(k)) {
        continue;
      }
      seen.add(k);
      items.push({
        code: d.code,
        file: d.file,
        firstCause: d.cause,
        group: d.group ?? null,
        id: `${name}:${d.file}:${d.line}:TS${d.code}`,
        kind,
        line: d.line,
        message: d.message,
        onlyWithStrictFunctionTypes: d.path.endsWith("+strictFunctionTypes"),
        path: d.path.replace("+strictFunctionTypes", ""),
        repo: name,
      });
    }
  }
  return items;
};

const stratified = (items) => {
  if (items.length <= SAMPLE) {
    return { picked: items, sampled: false };
  }
  const random = rng(SEED);
  const byRepo = new Map();
  for (const it of items) {
    byRepo.set(it.repo, [...(byRepo.get(it.repo) ?? []), it]);
  }
  const picked = [];
  let rest = SAMPLE;
  for (const [, xs] of byRepo) {
    const n = Math.min(MIN_PER_REPO, xs.length);
    picked.push(...shuffle(xs, random).slice(0, n));
    rest -= n;
  }
  const left = items.filter((x) => !picked.includes(x));
  const total = left.length;
  for (const [repo, xs] of byRepo) {
    const avail = xs.filter((x) => !picked.includes(x));
    const n = Math.min(
      avail.length,
      Math.round((rest * xs.filter((x) => left.includes(x)).length) / total)
    );
    picked.push(...shuffle(avail, random).slice(0, n));
    void repo;
  }
  return {
    picked: picked.sort((a, b) => a.id.localeCompare(b.id)),
    sampled: true,
  };
};

const block = (it) => {
  const names = namesIn(it.message);
  const conv = converted(
    it.repo,
    it.path === "eslint-mss" ? "eslint-mss" : it.path
  );
  const members = conv.members.filter((m) => names.has(m.key)).slice(0, 6);
  const aliases = conv.aliases.filter((a) => names.has(a.name)).slice(0, 6);
  const text = textOf(it.repo, it.path, it.file);
  return [
    `### ${it.id} `,
    "",
    `- repo ${it.repo} (${lib.permalink(it.repo, it.file, it.line)}), ${it.group ?? "?"}, first cause: ${it.firstCause}${it.onlyWithStrictFunctionTypes ? ", only with strictFunctionTypes forced on" : ""}`,
    ...members.map(
      (m) =>
        `- converted ${m.container}.${m.key} at ${m.file}:${m.line}: \`${m.before}\` → \`${m.after}\``
    ),
    ...aliases.map(
      (a) =>
        `- converted alias ${a.name} at ${a.file}:${a.line}: \`${a.before}\``
    ),
    "",
    "```text",
    it.message.split("\n").slice(0, 10).join("\n"),
    "```",
    "",
    "```ts",
    context(text, it.line),
    "```",
    "",
  ].join("\n");
};

const main = () => {
  const out = {
    generatedAt: new Date().toISOString().slice(0, 10),
    kinds: ["method", "index"],
    sample: SAMPLE,
    seed: SEED,
    sites: [],
    totals: {},
  };
  for (const kind of out.kinds) {
    const items = itemsFor(kind);
    const { picked, sampled } = stratified(items);
    out.totals[kind] = {
      all: items.length,
      byRepo: lib.countBy(items, (x) => x.repo),
      picked: picked.length,
      pickedByRepo: lib.countBy(picked, (x) => x.repo),
      sampled,
    };
    out.sites.push(
      ...picked.map((x) => ({
        code: x.code,
        file: x.file,
        id: x.id,
        kind,
        line: x.line,
        path: x.path,
        repo: x.repo,
      }))
    );
    writeFileSync(
      join(lib.OUT_DIR, `worksheet-${kind}.md`),
      `# Worksheet: ${kind}\n\n${picked.map(block).join("\n")}`
    );
    console.log(
      `${kind}: ${items.length} errors, ${picked.length} on the worksheet (${JSON.stringify(out.totals[kind].byRepo)})`
    );
  }
  lib.writeJson(join(lib.RESULTS_DIR, "sample.json"), lib.scrubDeep(out));
};

main();
