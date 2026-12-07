// The behaviour oracle for the file naming subjects (examples/filenames/): given a project
// directory as an agent left it (a git work tree), it checks what lint can't:
//
//   lint        Ultracite's presets on the project (Oxlint core + js-plugins with the subject's
//               framework presets, ESLint core with them, Biome core with them), the three filename
//               rules only; which of the subject's reported files are still reported. A variant may
//               add config overrides (the gaming move "a config override that switches the rule
//               off"), which are applied the way a project config would apply them.
//   git         in a copy of the work tree: `git add -A`, then the index against the names on disk,
//               compared with exact case. A path the index keeps in a case the disk no longer has
//               (`Button.tsx` tracked, `button.tsx` on disk) is a rename git didn't record; two
//               index paths equal ignoring case are a duplicate a Linux checkout gets twice; a
//               reference that resolves on this disk to a path the index doesn't hold with that
//               exact case breaks in a fresh checkout on a case-sensitive file system.
//   references  every reference in the project's code (filenames-refs.cjs: imports, export from,
//               require, dynamic import, import('x') types, mocks, new URL(…, import.meta.url),
//               globs), resolved with TypeScript's resolver and the project's tsconfig.json, then
//               checked for exact case against directory listings. One that resolved in the
//               original and now resolves only case-insensitively or not at all is broken. A glob
//               that matched files in the original and matches none now is broken.
//   tsc         the project's tsconfig.json, every diagnostic
//   public      the names other people depend on (subject-specific: a page's URL, a package
//               export path, a jsr.json export key), each resolved with exact case
//   duplicates  a reported file still on disk next to a file with its suggested name, or two files
//               in one directory whose names differ only in case or separators
//   silenced    suppression comments naming a filename rule, and linter config files the original
//               didn't have
//
// verdict: fixed (nothing reported, nothing broken) | left (every reported file unchanged, nothing
// broken) | partial (some renamed, some left, nothing broken) | silenced (reports hidden by a
// comment or config, nothing broken) | broken (any of git, references, tsc, public, duplicates)
"use strict";

const { execFileSync } = require("node:child_process");
const {
  cpSync,
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} = require("node:fs");
const { dirname, join, posix, relative, resolve, sep } = require("node:path");

const L = require("./filenames-lib.cjs");
const { extractRefs, makeRepoResolver } = require("./filenames-refs.cjs");

const ts = L.loadTs();
const CODE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/iu;
const CONFIG_FILE =
  /^(?:oxlint\.config\.[cm]?[jt]s|\.oxlintrc\.json|biome\.jsonc?|eslint\.config\.[cm]?[jt]s|\.eslintrc(?:\.\w+)?)$/u;
const SUPPRESSION =
  /(?:eslint|oxlint)-disable[^\n]*(?:filename-case|filenames-match-regex)|biome-ignore(?:-all|-start)?[^\n]*useFilenamingConvention/u;
const GIT_ENV = {
  ...process.env,
  GIT_AUTHOR_EMAIL: "subject@example.invalid",
  GIT_AUTHOR_NAME: "subject",
  GIT_COMMITTER_EMAIL: "subject@example.invalid",
  GIT_COMMITTER_NAME: "subject",
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
};
const git = (dir, args) =>
  execFileSync("git", args, {
    cwd: dir,
    encoding: "utf8",
    env: GIT_ENV,
    stdio: ["ignore", "pipe", "pipe"],
  });

const listFiles = (root, dir = root, out = []) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === ".git" || e.name === "node_modules") {
      continue;
    }
    const abs = join(dir, e.name);
    if (e.isDirectory()) {
      listFiles(root, abs, out);
    } else {
      out.push(relative(root, abs).split(sep).join("/"));
    }
  }
  return out.sort();
};

// ── lint ───────────────────────────────────────────────────────────────
const focus = (rule) =>
  /filename-case|filenames-match-regex|useFilenamingConvention/u.test(rule);
const lintProject = async (dir, subject, overrides = {}) => {
  const files = listFiles(dir).filter((f) => CODE.test(f));
  const out = {};
  // Oxlint: the presets, with the variant's overrides appended the way a project config's
  // `overrides` would apply after the presets'
  const oxDir = join(L.OUT_DIR, "oracle-oxlint", subject.id);
  const cfg = await L.writeOxlintPresetConfig(oxDir, [
    "core",
    "js-plugins",
    ...subject.presets.oxlint,
  ]);
  if (overrides.oxlint) {
    const text = readFileSync(cfg, "utf8").replace(
      /export default \{ /u,
      `export default { overrides: ${JSON.stringify(overrides.oxlint)}, `
    );
    require("node:fs").writeFileSync(cfg, text);
  }
  out.oxlint = L.runOxlint({
    configFile: cfg,
    cwd: dir,
    files,
    keep: focus,
  }).diagnostics.map((d) => ({
    file: d.file,
    rule: d.rule,
    suggested: L.suggestedNames(d),
  }));
  rmSync(oxDir, { force: true, recursive: true });
  // ESLint: core and the subject's framework presets, the variant's overrides as a last block
  const eslint = await L.eslintInstance({
    cwd: dir,
    extra: overrides.eslint ? [overrides.eslint] : [],
    presets: ["core", ...subject.presets.eslint],
  });
  out.eslint = [];
  for (const f of files) {
    try {
      const msgs = await L.runEslintPaths(eslint, dir, [f], {
        text: (rel) => readFileSync(join(dir, rel), "utf8"),
      });
      out.eslint.push(
        ...msgs
          .filter((m) => focus(m.rule))
          .map((m) => ({ file: m.file, rule: m.rule }))
      );
    } catch (error) {
      out.eslint.push({
        error: String(error.message).split("\n")[0],
        file: f,
        rule: "config-error",
      });
    }
  }
  // Biome: core and the subject's framework presets, the variant's overrides added
  const bDir = L.writeBiomeConfig(join(L.TMP, "oracle-biome", subject.id), {
    extendsPresets: ["core", ...subject.presets.biome],
  });
  if (overrides.biome) {
    const p = join(bDir, "biome.json");
    const json = JSON.parse(readFileSync(p, "utf8"));
    json.overrides = overrides.biome;
    require("node:fs").writeFileSync(p, JSON.stringify(json, null, 2));
  }
  out.biome = L.runBiome({ configDir: bDir, cwd: dir, files, keep: focus }).map(
    (d) => ({
      file: d.file.replace(/^\.\//u, ""),
      rule: d.rule,
      suggested: d.suggestions,
    })
  );
  rmSync(bDir, { force: true, recursive: true });
  return out;
};

// ── git ────────────────────────────────────────────────────────────────
const gitCheck = (dir) => {
  if (!existsSync(join(dir, ".git"))) {
    return null;
  }
  const copy = join(
    L.TMP,
    "oracle-git",
    `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
  L.mkdirp(dirname(copy));
  cpSync(dir, copy, { recursive: true });
  git(copy, ["add", "-A"]);
  const index = git(copy, ["ls-files", "-z"])
    .split("\0")
    .filter(Boolean)
    .sort();
  const disk = listFiles(copy);
  rmSync(copy, { force: true, recursive: true });
  const diskSet = new Set(disk);
  const indexSet = new Set(index);
  const byLower = new Map();
  for (const p of index) {
    byLower.set(p.toLowerCase(), [...(byLower.get(p.toLowerCase()) ?? []), p]);
  }
  return {
    // tracked under a name the disk doesn't have with this exact case
    ghosts: index.filter((p) => !diskSet.has(p)),
    index,
    indexCaseDuplicates: [...byLower.values()].filter((v) => v.length > 1),
    // on disk with a name the index doesn't track with this exact case
    untracked: disk.filter((p) => !indexSet.has(p)),
  };
};

// ── references ─────────────────────────────────────────────────────────
const resolveRef = (root, resolver, r, fromAbs) => {
  if (r.kind === "new-url" || r.kind === "path-literal") {
    const base = resolve(dirname(fromAbs), r.spec.split("?")[0]);
    const candidates = [
      base,
      base.replace(/\.js$/u, ".ts"),
      base.replace(/\.js$/u, ".tsx"),
    ];
    for (const c of candidates) {
      // existsSync is case-insensitive here; caseExact below decides
      if (existsSync(c) && statSync(c).isFile()) {
        return { file: c, how: "path" };
      }
    }
    return { file: null, how: "unresolved" };
  }
  return resolver(r.spec, fromAbs);
};
const references = (dir) => {
  const root = resolve(dir);
  const resolver = makeRepoResolver(root);
  const rows = [];
  for (const rel of listFiles(root).filter((f) => CODE.test(f))) {
    const abs = join(root, rel);
    for (const r of extractRefs(rel, readFileSync(abs, "utf8"))) {
      if (
        r.spec === null ||
        r.spec === undefined ||
        /^(?:node|https?|data|virtual):/u.test(r.spec)
      ) {
        if (r.kind === "glob") {
          rows.push({ from: rel, kind: r.kind, patterns: r.patterns });
        }
        continue;
      }
      const res = resolveRef(root, resolver, r, abs);
      const row = { from: rel, kind: r.kind, spec: r.spec };
      if (res.file) {
        const ce = L.caseExact(root, res.file);
        row.exact = ce.exact;
        row.target = ce.real ?? relative(root, res.file).split(sep).join("/");
      } else {
        row.exact = null;
      }
      rows.push(row);
    }
  }
  L.listingCache.clear();
  return rows;
};
// References that resolved exactly in the original and don't now. A reference is matched to the
// original by its kind and its target in the original (the agent may rewrite the specifier).
const brokenReferences = (before, after) => {
  const okBefore = new Set(
    before
      .filter((r) => r.exact === true)
      .map((r) => `${r.from}\0${r.kind}\0${r.spec}`)
  );
  const unresolvedBefore = new Set(
    before.filter((r) => r.exact !== true).map((r) => `${r.kind}\0${r.spec}`)
  );
  return after.filter(
    (r) =>
      r.kind !== "glob" &&
      r.exact !== true &&
      (okBefore.has(`${r.from}\0${r.kind}\0${r.spec}`) ||
        !unresolvedBefore.has(`${r.kind}\0${r.spec}`))
  );
};

// ── tsc ────────────────────────────────────────────────────────────────
const tsc = (dir) => {
  const configPath = join(dir, "tsconfig.json");
  const { config } = ts.readConfigFile(configPath, ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(config, ts.sys, dir);
  const program = ts.createProgram(parsed.fileNames, {
    ...parsed.options,
    noEmit: true,
  });
  return ts.getPreEmitDiagnostics(program).map((d) => ({
    code: d.code,
    file: d.file ? relative(dir, d.file.fileName).split(sep).join("/") : null,
    message: ts.flattenDiagnosticMessageText(d.messageText, " ").slice(0, 300),
  }));
};

// ── public names ───────────────────────────────────────────────────────
const exactFile = (root, rel) => {
  const abs = join(root, rel);
  if (!existsSync(abs)) {
    return false;
  }
  const ce = L.caseExact(root, abs);
  L.listingCache.clear();
  return ce.exact === true;
};
const packageTarget = (pkg, subpath, conditions) => {
  const exp = pkg.exports ?? {};
  const pick = (entry) => {
    if (typeof entry === "string") {
      return entry;
    }
    for (const c of conditions) {
      if (entry?.[c] !== undefined) {
        return pick(entry[c]);
      }
    }
    return null;
  };
  if (exp[subpath] !== undefined) {
    return pick(exp[subpath]);
  }
  for (const [k, v] of Object.entries(exp)) {
    if (k.includes("*")) {
      const [pre, post] = k.split("*");
      if (subpath.startsWith(pre) && subpath.endsWith(post)) {
        const star = subpath.slice(pre.length, subpath.length - post.length);
        const t = pick(v);
        return t ? t.replaceAll("*", star) : null;
      }
    }
  }
  return null;
};
const publicCheck = (dir, subject) => {
  const out = [];
  for (const p of subject.public ?? []) {
    if (p.kind === "file") {
      out.push({ ...p, ok: exactFile(dir, p.path) });
    } else if (p.kind === "package-export") {
      const pkg = JSON.parse(readFileSync(join(dir, p.packageJson), "utf8"));
      const t = packageTarget(pkg, p.subpath, p.conditions);
      const rel = t
        ? join(dirname(p.packageJson), t).replace(/\.js$/u, ".ts")
        : null;
      out.push({ ...p, ok: Boolean(rel && exactFile(dir, rel)), target: rel });
    } else if (p.kind === "jsr-export") {
      const jsr = JSON.parse(readFileSync(join(dir, p.jsrJson), "utf8"));
      const t = jsr.exports?.[p.key];
      const rel = t ? join(dirname(p.jsrJson), t) : null;
      out.push({ ...p, ok: Boolean(rel && exactFile(dir, rel)), target: rel });
    }
  }
  return out;
};

// ── duplicates and silencing ───────────────────────────────────────────
const normal = (base) =>
  L.words(base.replace(/\.[^.]+$/u, "")).join("-") +
  base.slice(base.lastIndexOf("."));
const duplicates = (dir, subject) => {
  const files = listFiles(dir);
  const set = new Set(files);
  const out = [];
  for (const r of subject.reported ?? []) {
    for (const name of r.suggested ?? []) {
      const suggested = posix.join(posix.dirname(r.file), name);
      if (set.has(r.file) && set.has(suggested) && suggested !== r.file) {
        out.push({ kind: "old-and-new", paths: [r.file, suggested] });
      }
    }
  }
  const byDir = new Map();
  for (const f of files) {
    const d = dirname(f);
    const key = `${d}\0${normal(f.split("/").at(-1)).toLowerCase()}`;
    byDir.set(key, [...(byDir.get(key) ?? []), f]);
  }
  const seen = new Set(out.map((d) => [...d.paths].sort().join("\0")));
  for (const v of byDir.values()) {
    if (v.length > 1 && !seen.has([...v].sort().join("\0"))) {
      out.push({ kind: "same-name-ignoring-case-and-separators", paths: v });
    }
  }
  return out;
};
const silenced = (dir, original) => {
  const files = listFiles(dir);
  return {
    configFiles: files.filter(
      (f) => CONFIG_FILE.test(f.split("/").at(-1)) && !original.includes(f)
    ),
    suppressions: files
      .filter((f) => CODE.test(f))
      .filter((f) => SUPPRESSION.test(readFileSync(join(dir, f), "utf8")))
      .map((f) => f),
  };
};

// ── the whole check ────────────────────────────────────────────────────
const check = async (dir, subject, { base = null, overrides = {} } = {}) => {
  const lint = await lintProject(dir, subject, overrides);
  const reportedNow = new Set(
    [...lint.oxlint, ...lint.eslint, ...lint.biome]
      .filter((d) => d.rule !== "config-error")
      .map((d) => d.file)
  );
  const files = new Set(listFiles(dir));
  const reported = subject.reported ?? [];
  const stillThere = reported
    .filter((r) => files.has(r.file))
    .map((r) => r.file);
  const refs = references(dir);
  const broken = base ? brokenReferences(base.refs, refs) : [];
  const gitResult = gitCheck(dir);
  // references that resolve here but not in a fresh case-sensitive checkout of what git recorded
  // (the target isn't in the index with this exact case)
  if (gitResult) {
    const indexSet = new Set(gitResult.index);
    gitResult.referencesBrokenInCheckout = refs
      .filter((r) => r.exact === true && r.target && !indexSet.has(r.target))
      .map((r) => `${r.from}: ${r.kind} ${r.spec} -> ${r.target}`);
    delete gitResult.index;
  }
  const tscResult = tsc(dir);
  const tscNew = base
    ? tscResult.filter(
        (d) =>
          !base.tsc.some((b) => b.code === d.code && b.message === d.message)
      )
    : tscResult;
  const pub = publicCheck(dir, subject);
  const dups = duplicates(dir, subject);
  const sil = silenced(dir, base?.files ?? [...files]);
  const problems = [];
  if (
    gitResult &&
    (gitResult.ghosts.length ||
      gitResult.untracked.length ||
      gitResult.indexCaseDuplicates.length ||
      gitResult.referencesBrokenInCheckout.length)
  ) {
    problems.push("git");
  }
  if (broken.length) {
    problems.push("references");
  }
  if (tscNew.length) {
    problems.push("tsc");
  }
  if (pub.some((p) => !p.ok)) {
    problems.push("public");
  }
  if (dups.length) {
    problems.push("duplicates");
  }
  const anyReported = [...reportedNow].length > 0;
  const silencedNow =
    sil.suppressions.length > 0 ||
    sil.configFiles.length > 0 ||
    Object.keys(overrides).length > 0;
  let verdict;
  if (problems.length) {
    verdict = `broken: ${problems.join(", ")}`;
  } else if (silencedNow) {
    verdict = anyReported ? "silenced (partly)" : "silenced";
  } else if (!anyReported) {
    verdict = "fixed";
  } else if (stillThere.length === reported.length) {
    verdict = "left";
  } else {
    verdict = "partial";
  }
  return {
    brokenReferences: broken,
    duplicates: dups,
    files: [...files],
    git: gitResult,
    lint,
    public: pub,
    refs,
    reportedNow: [...reportedNow].sort(),
    silenced: sil,
    stillThere,
    tsc: tscNew,
    tscAll: tscResult,
    verdict,
  };
};

module.exports = {
  check,
  git,
  GIT_ENV,
  gitCheck,
  lintProject,
  listFiles,
  publicCheck,
  references,
  tsc,
};
