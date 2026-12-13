// What the fixes change in the type checker (item 3 of the type-definitions topic). On copies of
// every TypeScript file Ultracite would lint (source, tests, declaration files and configs; not
// generated files, which its ignore patterns skip), four fix paths:
//   oxlint-ctd    `oxlint --fix` with typescript/consistent-type-definitions alone (what
//                 `ultracite fix` does before any agent sees the code)
//   eslint-mss    ESLint's @typescript-eslint/method-signature-style fix alone (Oxlint has none)
//   both          oxlint-ctd, then eslint-mss on the result
//   biome-unsafe  `biome lint --write --unsafe` with useConsistentTypeDefinitions and
//                 useConsistentMethodSignatures
// plus eslint-ctd (ESLint's consistent-type-definitions fix) to compare with Oxlint's text.
//
// Each repo is type-checked with its own tsconfig before and after each path through the overlay
// (tvi-lib.cjs buildProgram), and only diagnostics that are new after the fix count (matched by
// code, file and message, not line). Every new diagnostic gets a first, automatic cause from its
// code and message (index signature, declaration merging, parameter variance, overload
// intersection, this, other); the hand reading is tvi-sample.cjs's. Every changed file is also
// compiled with ts.transpileModule before and after to check the emitted JavaScript.
//
// Writes results/type-vs-interface/fixes.json and out/type-vs-interface/fixes/<repo>.<path>.jsonl
// (every new diagnostic with its line and the converted members it names; gitignored).
//
// Usage: TVI_TMP=<scratch> node --max-old-space-size=12288 research/corpus/scripts/tvi-fixes.cjs [--repos zod] [--assemble-only]
"use strict";

const {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const { dirname, join } = require("node:path");

const lib = require("./tvi-lib.cjs");

const { ts } = lib;
const PATHS = [
  "oxlint-ctd",
  "eslint-ctd",
  "eslint-mss",
  "both",
  "biome-unsafe",
];
const FIX_GROUPS = new Set(["source", "test", "declaration", "config"]);

// ── the fix paths ──────────────────────────────────────────────────────
const copyTo = (name, rels, dest) => {
  rmSync(dest, { force: true, recursive: true });
  const root = lib.rootOf(name);
  for (const rel of rels) {
    const to = join(dest, rel);
    mkdirSync(dirname(to), { recursive: true });
    cpSync(join(root, rel), to);
  }
};
const readBack = (dir, rels) =>
  new Map(rels.map((rel) => [rel, readFileSync(join(dir, rel), "utf8")]));
const oxlintCtd = (name, rels, originals) => {
  const dir = join(lib.TMP, "fix", "oxlint-ctd", name);
  copyTo(name, rels, dir);
  const cfg = lib.writeOxlintRuleConfig(
    join(lib.TMP, "configs", "fix-oxlint-ctd"),
    [lib.RULES.ctd.oxlint]
  );
  lib.oxlintFix({ configFile: cfg, cwd: dir, files: rels });
  // a second pass, to see that one pass settles it
  const after1 = readBack(dir, rels);
  lib.oxlintFix({ configFile: cfg, cwd: dir, files: rels });
  const after2 = readBack(dir, rels);
  const secondPassChanged = rels.filter(
    (r) => after1.get(r) !== after2.get(r)
  ).length;
  return { secondPassChanged, texts: after1 };
};
const eslintPath = (rels, texts, key) => {
  const out = new Map();
  const rules = lib.ESLINT_RULES([key]);
  for (const rel of rels) {
    const text = texts.get(rel);
    const r = lib.eslintFix(rel, text, rules);
    out.set(rel, r.output);
  }
  return out;
};
const biomeUnsafe = (name, rels) => {
  const dir = join(lib.TMP, "fix", "biome-unsafe", name);
  copyTo(name, rels, dir);
  const cfg = lib.writeBiomeRuleConfig(join(lib.TMP, "configs", "fix-biome"), [
    "ctd",
    "mss",
  ]);
  lib.runBiome({ configDir: cfg, cwd: dir, files: rels, write: "unsafe" });
  return { texts: readBack(dir, rels) };
};

// ── what changed ───────────────────────────────────────────────────────
const declCounts = (rel, text) => {
  const inv = lib.inventoryFile(rel, text);
  return {
    fnProperties: inv.members.filter((m) => m.kind === "fn-property").length,
    interfaces: inv.interfaces.length,
    methods: inv.members.filter((m) => m.kind === "method").length,
    objectAliases: inv.aliases.filter((a) => a.class === "object").length,
    parseErrors: inv.parseErrors,
  };
};
// Members a fix converted, by container and key, for attributing new diagnostics.
const convertedMembers = (rel, before, after) => {
  const b = lib
    .inventoryFile(rel, before)
    .members.filter((m) => m.kind === "method");
  const a = lib.inventoryFile(rel, after).members;
  const left = new Set(
    a
      .filter((m) => m.kind === "method")
      .map((m) => `${m.containerName}|${m.key}`)
  );
  return b
    .filter((m) => !left.has(`${m.containerName}|${m.key}`))
    .map((m) => ({
      container: m.containerName,
      generic: m.generic,
      key: m.key,
      line: m.line,
      optional: m.optional,
      overloads: m.overloads,
      thisParam: m.thisParam,
    }));
};
// An object alias counts as converted when fewer object aliases of its name are left after the fix.
// Names are counted, not just looked up: a test file can declare `type Env = { … }` in several
// blocks, or keep a non-object alias of the same name, and a name-only match missed those.
const convertedAliases = (rel, before, after) => {
  const b = lib
    .inventoryFile(rel, before)
    .aliases.filter((x) => x.class === "object");
  const left = new Map();
  for (const x of lib.inventoryFile(rel, after).aliases) {
    if (x.class === "object") {
      left.set(x.name, (left.get(x.name) ?? 0) + 1);
    }
  }
  return b
    .filter((x) => {
      const n = left.get(x.name) ?? 0;
      if (n > 0) {
        left.set(x.name, n - 1);
        return false;
      }
      return true;
    })
    .map((x) => ({
      context: x.context,
      libGlobalName: lib.libGlobalInterfaces().has(x.name),
      line: x.line,
      name: x.name,
      sameScopeInterface: x.sameScopeInterface,
    }));
};

// ── emitted JavaScript ─────────────────────────────────────────────────
const emit = (rel, text, options) =>
  lib.DTS.test(rel)
    ? ""
    : ts.transpileModule(text, {
        compilerOptions: {
          jsx: rel.endsWith(".tsx") ? ts.JsxEmit.Preserve : undefined,
          module: ts.ModuleKind.ESNext,
          target: options.target ?? ts.ScriptTarget.ES2022,
          verbatimModuleSyntax: false,
        },
        fileName: rel,
        reportDiagnostics: false,
      }).outputText;
const normaliseJs = (s) =>
  s
    .split("\n")
    .map((l) => l.trimEnd())
    .filter((l) => l.trim() !== "")
    .join("\n");

// ── automatic cause of a new diagnostic ────────────────────────────────
const MERGE_CODES = new Set([
  2300, 2428, 2687, 2717, 2320, 2310, 2411, 2412, 2403, 2567, 2395,
]);
const firstCause = (d, path) => {
  const m = d.message;
  if (/Index signature for type '[^']+' is missing in type/u.test(m)) {
    return "index-signature";
  }
  if (MERGE_CODES.has(d.code)) {
    return "declaration-merging";
  }
  if (/'this'/u.test(m) && [2683, 2684, 7041, 2532, 2339].includes(d.code)) {
    return "this";
  }
  if (path !== "oxlint-ctd" && path !== "eslint-ctd") {
    if (
      /\) => [^)]*\) & \(\(/u.test(m) ||
      /&amp; \(\(/u.test(m) ||
      /\) & \(\(/u.test(m)
    ) {
      return "overload-intersection";
    }
    if (
      /Types of parameters '[^']+' and '[^']+' are incompatible/u.test(m) ||
      /parameters? .* incompatible/u.test(m)
    ) {
      return "parameter-variance";
    }
  }
  return "other";
};
const propertyNames = (m) =>
  [...m.matchAll(/(?:property|Property) '([^']+)'/gu)].map((x) => x[1]);

// ── per repo ───────────────────────────────────────────────────────────
const analyseRepo = (name) => {
  const root = lib.rootOf(name);
  const files = lib.filesOf(name).filter((f) => FIX_GROUPS.has(f.group));
  const rels = files.map((f) => f.rel);
  const groupOf = new Map(files.map((f) => [f.rel, f.group]));
  const originals = new Map(
    rels.map((r) => [r, readFileSync(join(root, r), "utf8")])
  );
  const result = { files: rels.length, paths: {} };
  const t0 = Date.now();
  // the paths
  const texts = {};
  const ox = oxlintCtd(name, rels, originals);
  texts["oxlint-ctd"] = ox.texts;
  result.paths["oxlint-ctd"] = { secondPassChanged: ox.secondPassChanged };
  texts["eslint-ctd"] = eslintPath(rels, originals, "ctd");
  result.paths["eslint-ctd"] = {};
  texts["eslint-mss"] = eslintPath(rels, originals, "mss");
  result.paths["eslint-mss"] = {};
  texts.both = eslintPath(rels, texts["oxlint-ctd"], "mss");
  result.paths.both = {};
  texts["biome-unsafe"] = biomeUnsafe(name, rels).texts;
  result.paths["biome-unsafe"] = {};
  console.log(
    `  ${name}: fixes applied (${Math.round((Date.now() - t0) / 1000)} s)`
  );
  // the type check before
  const cfg = lib.tsconfigOptions(name);
  const tBase = Date.now();
  const base = lib.buildProgram(name);
  if (base.error) {
    result.typecheck = { error: base.error };
    return { result, rows: [] };
  }
  const before = lib.diagnosticsOf(base);
  console.log(
    `  ${name}: type check before ${Math.round((Date.now() - tBase) / 1000)} s`
  );
  result.typecheck = {
    baseFrom: base.baseFrom,
    before: before.length,
    beforeUnresolved: before.filter((d) => lib.UNRESOLVED.has(d.code)).length,
    filesWithUnresolvedImports: new Set(
      before.filter((d) => lib.UNRESOLVED.has(d.code)).map((d) => d.file)
    ).size,
    roots: base.rootCount,
    strictness: lib.strictness(base.options),
    tsconfig: lib.TSCONFIG[name],
    tsconfigMissingBase: cfg.missingBase,
  };
  const sft = result.typecheck.strictness.strictFunctionTypes;
  const rows = [];
  for (const path of PATHS) {
    const changed = rels.filter((r) => texts[path].get(r) !== originals.get(r));
    const p = result.paths[path];
    p.changedFiles = changed.length;
    p.changedByGroup = lib.countBy(changed, (r) => groupOf.get(r));
    const tally = {
      fnPropertiesAfter: 0,
      fnPropertiesBefore: 0,
      interfacesAfter: 0,
      interfacesBefore: 0,
      methodsAfter: 0,
      methodsBefore: 0,
      objectAliasesAfter: 0,
      objectAliasesBefore: 0,
      parseErrorFilesAfter: 0,
    };
    const conv = { aliases: [], members: [] };
    const emitCheck = {
      different: 0,
      identical: 0,
      whitespaceOnly: 0,
      examples: [],
    };
    for (const rel of changed) {
      const b = declCounts(rel, originals.get(rel));
      const a = declCounts(rel, texts[path].get(rel));
      tally.objectAliasesBefore += b.objectAliases;
      tally.objectAliasesAfter += a.objectAliases;
      tally.interfacesBefore += b.interfaces;
      tally.interfacesAfter += a.interfaces;
      tally.methodsBefore += b.methods;
      tally.methodsAfter += a.methods;
      tally.fnPropertiesBefore += b.fnProperties;
      tally.fnPropertiesAfter += a.fnProperties;
      tally.parseErrorFilesAfter += a.parseErrors > b.parseErrors ? 1 : 0;
      conv.aliases.push(
        ...convertedAliases(rel, originals.get(rel), texts[path].get(rel)).map(
          (x) => ({ ...x, file: rel })
        )
      );
      conv.members.push(
        ...convertedMembers(rel, originals.get(rel), texts[path].get(rel)).map(
          (x) => ({ ...x, file: rel })
        )
      );
      const e0 = emit(rel, originals.get(rel), base.options);
      const e1 = emit(rel, texts[path].get(rel), base.options);
      if (e0 === e1) {
        emitCheck.identical += 1;
      } else if (normaliseJs(e0) === normaliseJs(e1)) {
        emitCheck.whitespaceOnly += 1;
      } else {
        emitCheck.different += 1;
        if (emitCheck.examples.length < 5) {
          emitCheck.examples.push(rel);
        }
      }
    }
    p.declarations = tally;
    p.convertedAliases = conv.aliases.length;
    p.convertedMembers = conv.members.length;
    p.convertedAliasDetail = {
      declareGlobal: conv.aliases.filter((x) => x.context === "declare-global")
        .length,
      libGlobalNameInGlobalScope: conv.aliases.filter(
        (x) => x.libGlobalName && x.context === "declare-global"
      ).length,
      sameScopeInterface: conv.aliases.filter((x) => x.sameScopeInterface)
        .length,
    };
    p.convertedMemberDetail = {
      generic: conv.members.filter((x) => x.generic).length,
      optional: conv.members.filter((x) => x.optional).length,
      overloaded: conv.members.filter((x) => x.overloads > 1).length,
      thisParam: conv.members.filter((x) => x.thisParam).length,
    };
    p.emit = emitCheck;
    if (changed.length === 0) {
      p.typecheck = { added: 0, removed: 0 };
      continue;
    }
    // the type check after
    const overlay = new Map(
      changed.map((r) => [join(root, r), texts[path].get(r)])
    );
    const tCheck = Date.now();
    const built = lib.buildProgram(name, { overlay });
    const after = lib.diagnosticsOf(built);
    p.checkSeconds = Math.round((Date.now() - tCheck) / 100) / 10;
    const added = lib.newDiagnostics(before, after);
    const removed = lib.newDiagnostics(after, before);
    const memberKeys = new Set(conv.members.map((x) => x.key));
    const aliasNames = new Set(conv.aliases.map((x) => x.name));
    const changedSet = new Set(changed);
    const addedRows = added.map((d) => {
      const lines = (
        texts[path].get(d.file) ??
        (existsSync(join(root, d.file ?? ""))
          ? readFileSync(join(root, d.file), "utf8")
          : "")
      ).split("\n");
      const props = propertyNames(d.message);
      return {
        cause: firstCause(d, path),
        code: d.code,
        file: d.file,
        group: groupOf.get(d.file) ?? "outside",
        inChangedFile: changedSet.has(d.file),
        line: d.line,
        message: d.message.slice(0, 1200),
        namesConvertedAlias: [...aliasNames].filter(
          (n) => d.message.includes(`'${n}'`) || d.message.includes(`${n}<`)
        ),
        namesConvertedMember: props.filter((x) => memberKeys.has(x)),
        path,
        repo: name,
        text: (lines[(d.line ?? 1) - 1] ?? "").trim().slice(0, 240),
      };
    });
    rows.push(...addedRows);
    p.typecheck = {
      added: added.length,
      addedByCause: lib.countBy(addedRows, (r) => r.cause),
      addedByCode: lib.countBy(addedRows, (r) => `TS${r.code}`),
      addedByGroup: lib.countBy(addedRows, (r) => r.group),
      addedFiles: new Set(addedRows.map((r) => r.file)).size,
      addedSource: addedRows.filter((r) => r.group === "source").length,
      after: after.length,
      // a file with more of a code than before: the conservative count (messages can change for an
      // error that was already there, when a type prints differently)
      addedByFileAndCode: (() => {
        const key = (d) => `${d.file}|${d.code}`;
        const c = new Map();
        for (const d of before) {
          c.set(key(d), (c.get(key(d)) ?? 0) + 1);
        }
        let n = 0;
        for (const d of after) {
          const k = key(d);
          if ((c.get(k) ?? 0) > 0) {
            c.set(k, c.get(k) - 1);
          } else {
            n += 1;
          }
        }
        return n;
      })(),
      removed: removed.length,
      removedByCode: lib.countBy(removed, (r) => `TS${r.code}`),
    };
    // without strictFunctionTypes the method change checks nothing new: the sensitivity run with it
    // on, for repos that leave it off
    if (!sft && (path === "eslint-mss" || path === "biome-unsafe")) {
      const extraOptions = { strictFunctionTypes: true };
      const b2 = lib.diagnosticsOf(lib.buildProgram(name, { extraOptions }));
      const a2 = lib.diagnosticsOf(
        lib.buildProgram(name, { extraOptions, overlay })
      );
      const add2 = lib.newDiagnostics(b2, a2);
      p.typecheckStrictFunctionTypes = {
        added: add2.length,
        addedByCode: lib.countBy(add2, (r) => `TS${r.code}`),
        before: b2.length,
      };
      rows.push(
        ...add2.map((d) => ({
          cause: firstCause(d, path),
          code: d.code,
          file: d.file,
          line: d.line,
          message: d.message.slice(0, 1200),
          path: `${path}+strictFunctionTypes`,
          repo: name,
        }))
      );
    }
    console.log(
      `  ${name} ${path}: ${changed.length} files, aliases ${tally.objectAliasesBefore}->${tally.objectAliasesAfter}, methods ${tally.methodsBefore}->${tally.methodsAfter}, +${added.length} -${removed.length} diags (${JSON.stringify(p.typecheck.addedByCause)}), emit diff ${emitCheck.different}, check ${p.checkSeconds} s, total ${Math.round((Date.now() - t0) / 1000)} s`
    );
  }
  // write the fixed copies of changed files for the hand reading and the subjects
  for (const path of PATHS) {
    const dir = join(lib.OUT_DIR, "fixed", path, name);
    rmSync(dir, { force: true, recursive: true });
    for (const rel of rels) {
      if (texts[path].get(rel) !== originals.get(rel)) {
        mkdirSync(dirname(join(dir, rel)), { recursive: true });
        writeFileSync(join(dir, rel), texts[path].get(rel));
      }
    }
  }
  // does Oxlint's ctd fix write the same text as ESLint's?
  result.oxlintVsEslintCtd = {
    differentFiles: rels.filter(
      (r) => texts["oxlint-ctd"].get(r) !== texts["eslint-ctd"].get(r)
    ).length,
    examples: rels
      .filter((r) => texts["oxlint-ctd"].get(r) !== texts["eslint-ctd"].get(r))
      .slice(0, 5),
  };
  return { result, rows };
};

// the committed file keeps every new diagnostic, except that a path with more than this many in
// one repo (Biome's unsafe fix on Zod) keeps the first ones; out/.../fixes/<repo>.jsonl has them all
const MAX_ROWS_PER_PATH = 100;

const main = () => {
  const repos = lib.flag("assemble-only") ? [] : lib.selectedRepos();
  for (const name of repos) {
    const t0 = Date.now();
    const { result, rows } = analyseRepo(name);
    lib.writeJsonl(join(lib.OUT_DIR, "fixes", `${name}.jsonl`), rows);
    lib.writeJson(join(lib.OUT_DIR, "fixes", `${name}.result.json`), {
      ...result,
      newDiagnostics: rows,
      set: lib.setOf(name),
      sha: lib.shaOf(name),
      tools: lib.toolVersions(),
    });
    console.log(`${name}: done (${Math.round((Date.now() - t0) / 1000)} s)`);
  }
  // assemble the results of every repo run so far; fixes.json once all are there
  const out = {
    generatedAt: new Date().toISOString().slice(0, 10),
    note: "Diagnostics are new when a file has a diagnostic with that code and message that it didn't have before (multisets). addedByFileAndCode is the conservative count. Only Hono and Ultracite resolve every import of their measured code; elsewhere unresolved packages become any, so the counts are lower bounds.",
    paths: PATHS,
    repos: {},
    tools: lib.toolVersions(),
  };
  for (const name of lib.ALL) {
    const f = join(lib.OUT_DIR, "fixes", `${name}.result.json`);
    if (existsSync(f)) {
      const { tools, ...r } = lib.readJson(f);
      const byPath = Map.groupBy(r.newDiagnostics, (d) => d.path);
      r.newDiagnosticsTruncated = {};
      r.newDiagnostics = [...byPath].flatMap(([path, rows]) => {
        if (rows.length <= MAX_ROWS_PER_PATH) {
          return rows;
        }
        r.newDiagnosticsTruncated[path] = rows.length;
        return rows.slice(0, MAX_ROWS_PER_PATH);
      });
      out.repos[name] = r;
    }
  }
  const complete = lib.ALL.every((n) => out.repos[n]);
  lib.writeJson(
    join(
      complete ? lib.RESULTS_DIR : lib.OUT_DIR,
      complete ? "fixes.json" : "fixes-partial.json"
    ),
    lib.scrubDeep(out)
  );
  console.log(
    `assembled ${Object.keys(out.repos).length} of ${lib.ALL.length} repos`
  );
};

main();
