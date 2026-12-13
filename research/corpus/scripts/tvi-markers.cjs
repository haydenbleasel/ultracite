// Policy: what each measured project configures and documents about how object types and method
// signatures are declared, and the disable comments that name these rules.
//
// Files are read at each repo's pinned commit: from the history clone (`git ls-tree` and
// `git cat-file --batch` on `<sha>:<path>`) for the eight corpus repos; from the shallow, sparse
// clone's HEAD (the pinned commit) for the four React codebases; and from HEAD for Ultracite. Every
// git command runs with GIT_NO_LAZY_FETCH=1, so a missing blob is counted as unreadable and never
// fetched. Nothing from a clone runs.
//
//   configs     every ESLint (flat and legacy), Biome, Oxlint, TSLint and dprint config in the repo:
//               each line naming consistent-type-definitions, method-signature-style,
//               useConsistentTypeDefinitions, useConsistentMethodSignatures, prefer-function-type,
//               no-empty-interface, consistent-indexed-object-style, a typescript-eslint preset
//               (`stylistic` turns consistent-type-definitions on; no preset turns
//               method-signature-style on) or Oxlint's `style` category, with a permalink
//   tsconfig    every tsconfig*.json line setting strict, strictFunctionTypes or noImplicitThis
//   docs        every prose line (fenced code skipped) in CONTRIBUTING*, README*, AGENTS.md,
//               CLAUDE.md, docs/**/*.md(x), .github/**/*.md and agent instruction folders that
//               mentions interface and type together, a type alias, method signatures,
//               strictFunctionTypes, bivariance, index signatures or declaration merging
//   directives  every eslint-disable*, oxlint-disable* and biome-ignore comment naming one of the
//               rules above, in every TypeScript file of the topic's inventory, with its category
//
// Usage: node research/corpus/scripts/tvi-markers.cjs [--repos a,b]
// Writes results/type-vs-interface/markers.json.
"use strict";

const { spawnSync } = require("node:child_process");
const { existsSync, readFileSync, statSync } = require("node:fs");
const { join } = require("node:path");

const lib = require("./tvi-lib.cjs");

const env = { ...process.env, GIT_NO_LAZY_FETCH: "1" };
const CORE8 = new Set([
  "zod",
  "hono",
  "trpc",
  "vite",
  "astro",
  "excalidraw",
  "next.js",
  "vscode",
]);
const gitIn = (dir, argv, opts = {}) =>
  spawnSync("git", ["-C", dir, "-c", "core.quotePath=false", ...argv], {
    encoding: "utf8",
    env,
    maxBuffer: 1 << 30,
    ...opts,
  });

const LINT_CONFIG =
  /(?:^|\/)(?:\.eslintrc(?:\.(?:js|cjs|mjs|json|ya?ml))?|eslint\.config\.(?:js|cjs|mjs|ts|mts|cts)|biome\.jsonc?|\.oxlintrc\.jsonc?|oxlint\.config\.(?:ts|mts|js|mjs|json)|tslint\.json|dprint\.json|vite\.config\.(?:ts|mts|js|mjs))$/u;
const SHARED_CONFIG_FILE =
  /(?:^|\/)[^/]*eslint-(?:config|plugin)[^/]*\/(?:[^/]+\/)*[^/]+\.(?:js|cjs|mjs|ts|json)$/u;
const TSCONFIG = /(?:^|\/)tsconfig[^/]*\.json$/u;
const DOC =
  /(?:^|\/)(?:CONTRIBUTING[^/]*|README[^/]*|AGENTS\.md|CLAUDE\.md|STYLE[^/]*|CODING[^/]*)$|(?:^|\/)(?:docs?|\.github|\.agents|\.claude|\.cursor|contributing)\/.*\.mdx?$/iu;
const SKIP_RE =
  /(?:^|\/)(?:node_modules|__testfixtures__|fixtures?|test-fixtures|runtime-tests|perf-measures)(?:\/|$)/u;
const RULE_RE =
  /consistent-type-definitions|method-signature-style|useConsistentTypeDefinitions|useConsistentMethodSignatures|prefer-function-type|useShorthandFunctionType|no-empty-interface|noEmptyInterface|consistent-indexed-object-style|no-unsafe-declaration-merging|noUnsafeDeclarationMerging|interface-over-type-literal|prefer-method-signature|callable-types/u;
const PRESET_RE =
  /(?:tseslint|typescript-eslint|typescriptEslint|ts)\.configs\.(?:\w+)|plugin:@typescript-eslint\/[\w-]+|@typescript-eslint\/(?:recommended|strict|stylistic)[\w-]*|"style"\s*:|style:\s*["'](?:error|warn|deny)/u;
const TSCONFIG_RE = /"(?:strict|strictFunctionTypes|noImplicitThis)"\s*:/u;
const DOC_RE =
  /\binterfaces?\b[^.]{0,80}\btypes?\b|\btypes?\b[^.]{0,80}\binterfaces?\b|type alias|method signature|method-style|property-style|strictFunctionTypes|bivarian|index signature|declaration merging|interface merging/iu;
const DIRECTIVE_RE =
  /(?:eslint|oxlint)-disable(?:-next-line|-line)?|biome-ignore(?:-all|-start|-end)?/u;

const repoFiles = (name) => {
  if (CORE8.has(name)) {
    const dir = join(lib.HISTORY_DIR, `${name}.git`);
    const sha = lib.shaOf(name);
    return {
      dir,
      list: gitIn(dir, ["ls-tree", "-r", "--name-only", sha])
        .stdout.split("\n")
        .filter(Boolean),
      ref: sha,
    };
  }
  const dir = lib.rootOf(name);
  const top = gitIn(dir, ["rev-parse", "--show-toplevel"]).stdout.trim();
  return {
    dir: top,
    list: gitIn(top, ["ls-tree", "-r", "--name-only", "HEAD"])
      .stdout.split("\n")
      .filter(Boolean),
    ref: "HEAD",
  };
};
const readBlobs = (dir, ref, paths) => {
  if (paths.length === 0) {
    return new Map();
  }
  const r = spawnSync(
    "git",
    ["-C", dir, "-c", "core.quotePath=false", "cat-file", "--batch"],
    {
      env,
      input: `${paths.map((p) => `${ref}:${p}`).join("\n")}\n`,
      maxBuffer: 1 << 30,
    }
  );
  const out = new Map();
  const buf = r.stdout;
  let at = 0;
  for (const p of paths) {
    const nl = buf.indexOf(10, at);
    if (nl === -1) {
      break;
    }
    const header = buf.subarray(at, nl).toString("utf8");
    at = nl + 1;
    if (/ missing$/u.test(header)) {
      out.set(p, null);
      continue;
    }
    const size = Number(header.split(" ")[2]);
    out.set(p, buf.subarray(at, at + size).toString("utf8"));
    at += size + 1;
  }
  return out;
};
const linesMatching = (text, re, { prose = false } = {}) => {
  const out = [];
  let fenced = false;
  text.split("\n").forEach((line, i) => {
    if (prose && /^\s*(?:```|~~~)/u.test(line)) {
      fenced = !fenced;
      return;
    }
    if (fenced) {
      return;
    }
    if (re.test(line)) {
      out.push({ line: i + 1, text: line.trim().slice(0, 400) });
    }
  });
  return out;
};

const markersOf = (name) => {
  const { dir, list, ref } = repoFiles(name);
  const pick = (re) => list.filter((p) => re.test(p) && !SKIP_RE.test(p));
  const configs = [
    ...new Set([...pick(LINT_CONFIG), ...pick(SHARED_CONFIG_FILE)]),
  ];
  const tsconfigs = pick(TSCONFIG);
  const docs = pick(DOC);
  const blobs = readBlobs(dir, ref, [...configs, ...tsconfigs, ...docs]);
  // a blob the clone doesn't hold: the shallow clone's own objects, then its checkout (both at the
  // pinned commit)
  const shallow = gitIn(lib.rootOf(name), [
    "rev-parse",
    "--show-toplevel",
  ]).stdout.trim();
  const missing = [...blobs.entries()]
    .filter(([, v]) => v === null)
    .map(([p]) => p);
  const again = readBlobs(shallow, "HEAD", missing);
  for (const p of missing) {
    if (again.get(p)) {
      blobs.set(p, again.get(p));
    } else if (
      existsSync(join(shallow, p)) &&
      statSync(join(shallow, p)).isFile()
    ) {
      blobs.set(p, readFileSync(join(shallow, p), "utf8"));
    }
  }
  const link = (p, line) =>
    `https://github.com/${lib.fn.githubOf(name)}/blob/${lib.shaOf(name)}/${p}#L${line}`;
  const unreadable = [...blobs.entries()]
    .filter(([, v]) => v === null)
    .map(([p]) => p);
  const configHits = configs.flatMap((p) => {
    const t = blobs.get(p);
    if (!t) {
      return [];
    }
    return linesMatching(
      t,
      new RegExp(`${RULE_RE.source}|${PRESET_RE.source}`, "u")
    ).map((h) => ({
      ...h,
      file: p,
      kind: RULE_RE.test(h.text) ? "rule" : "preset",
      permalink: link(p, h.line),
    }));
  });
  const tsconfigHits = tsconfigs.flatMap((p) => {
    const t = blobs.get(p);
    return t
      ? linesMatching(t, TSCONFIG_RE).map((h) => ({
          ...h,
          file: p,
          permalink: link(p, h.line),
        }))
      : [];
  });
  const docHits = docs.flatMap((p) => {
    const t = blobs.get(p);
    return t
      ? linesMatching(t, DOC_RE, { prose: true }).map((h) => ({
          ...h,
          file: p,
          permalink: link(p, h.line),
        }))
      : [];
  });
  // directives in the measured TypeScript files
  const root = lib.rootOf(name);
  const directives = [];
  for (const f of lib.filesOf(name)) {
    const text = readFileSync(join(root, f.rel), "utf8");
    text.split("\n").forEach((line, i) => {
      if (DIRECTIVE_RE.test(line) && RULE_RE.test(line)) {
        directives.push({
          file: f.rel,
          group: f.group,
          line: i + 1,
          permalink: lib.permalink(name, f.rel, i + 1),
          text: line.trim().slice(0, 300),
        });
      }
    });
  }
  return {
    configFiles: configs.length,
    configs: configHits,
    directives,
    docFiles: docs.length,
    docs: docHits,
    sha: lib.shaOf(name),
    tsconfig: tsconfigHits,
    tsconfigFiles: tsconfigs.length,
    unreadable,
  };
};

const main = () => {
  const repos = lib.selectedRepos();
  const out = { generatedAt: new Date().toISOString().slice(0, 10), repos: {} };
  for (const name of repos) {
    const m = markersOf(name);
    out.repos[name] = m;
    console.log(
      `${name}: configs ${m.configFiles} (${m.configs.filter((c) => c.kind === "rule").length} rule lines, ${m.configs.filter((c) => c.kind === "preset").length} preset lines), tsconfig lines ${m.tsconfig.length}, doc lines ${m.docs.length}, directives ${m.directives.length}, unreadable ${m.unreadable.length}`
    );
  }
  lib.writeJson(
    join(
      lib.RESULTS_DIR,
      repos.length === lib.ALL.length ? "markers.json" : "markers-partial.json"
    ),
    lib.scrubDeep(out)
  );
};

main();
