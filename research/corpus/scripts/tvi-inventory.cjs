// The inventory (item 1 of the type-definitions topic): every type alias, classified by what it
// names, every interface, every member of every interface and object type literal, and the
// intersections an `extends` could replace, in every TypeScript file under each repo's measured
// directories, with source, tests, declaration files, generated files and configs kept apart.
//
// Writes results/type-vs-interface/inventory.json (aggregates per repo, group and set) and
// out/type-vs-interface/inventory/<repo>.jsonl (one row per declaration and member, for the joins
// the other scripts make; gitignored).
//
// Usage: node research/corpus/scripts/tvi-inventory.cjs [--repos zod,hono]
"use strict";

const { readFileSync } = require("node:fs");
const { join, posix } = require("node:path");

const lib = require("./tvi-lib.cjs");

const GROUPS = [
  "source",
  "test",
  "declaration",
  "generated",
  "config",
  "other",
];

const emptyAgg = () => ({
  aliasClasses: Object.fromEntries(lib.ALIAS_CLASSES.map((c) => [c, 0])),
  aliases: 0,
  extendsCandidates: { all: 0, namedOnly: 0, withLiteral: 0 },
  files: 0,
  filesWithEither: 0,
  interfaces: 0,
  interfaceDetail: {
    ambientModule: 0,
    callOnly: 0,
    declareGlobal: 0,
    defaultExport: 0,
    empty: 0,
    extendsMany: 0,
    extendsNone: 0,
    extendsOne: 0,
    generic: 0,
    local: 0,
    mergedInFile: 0,
    mergedWithValue: 0,
    moduleAugmentation: 0,
    namespace: 0,
    plain: 0,
    withIndexSignature: 0,
  },
  lines: 0,
  members: {
    accessor: 0,
    "ctor-property": 0,
    "fn-property": 0,
    "fn-union-property": 0,
    method: 0,
  },
  memberDetail: {
    byContainer: {},
    methodComputedOrString: 0,
    methodGeneric: 0,
    methodInAugmentation: 0,
    methodInDeclareGlobal: 0,
    methodOptional: 0,
    methodOverloadGroups: 0,
    methodOverloaded: 0,
    methodReturnsThis: 0,
    methodThisParam: 0,
    fnPropertyGeneric: 0,
    fnPropertyOptional: 0,
  },
  objectAliasDetail: {
    callOnly: 0,
    constructOnly: 0,
    declareGlobal: 0,
    empty: 0,
    exported: 0,
    generic: 0,
    indexOnly: 0,
    inNamespace: 0,
    libGlobalName: 0,
    local: 0,
    moduleAugmentation: 0,
    parenthesized: 0,
    sameScopeInterface: 0,
    sameScopeValue: 0,
    withComments: 0,
    withMethods: 0,
  },
  parseErrorFiles: 0,
});

const add = (agg, x) => {
  for (const [k, v] of Object.entries(x)) {
    if (typeof v === "number") {
      agg[k] = (agg[k] ?? 0) + v;
    } else if (v && typeof v === "object") {
      agg[k] ??= {};
      add(agg[k], v);
    }
  }
};

const analyseRepo = (name) => {
  const root = lib.rootOf(name);
  const files = lib.filesOf(name);
  const byGroup = Object.fromEntries(GROUPS.map((g) => [g, emptyAgg()]));
  const rows = [];
  const fileRows = [];
  const globalInterfaces = new Map(); // name -> places (script top level, declare global)
  const libNames = lib.libGlobalInterfaces();
  for (const f of files) {
    const text = readFileSync(join(root, f.rel), "utf8");
    const inv = lib.inventoryFile(f.rel, text);
    const g = byGroup[f.group];
    g.files += 1;
    g.lines += inv.lines;
    if (inv.parseErrors) {
      g.parseErrorFiles += 1;
    }
    let objAliases = 0;
    let ifaces = 0;
    for (const a of inv.aliases) {
      g.aliases += 1;
      g.aliasClasses[a.class] += 1;
      const isGlobalScope =
        a.context === "declare-global" ||
        (!inv.isModule && a.context === "top");
      if (a.class === "object") {
        objAliases += 1;
        const d = g.objectAliasDetail;
        d.exported += a.exported ? 1 : 0;
        d.generic += a.generic ? 1 : 0;
        d.parenthesized += a.parenthesized ? 1 : 0;
        d.empty += a.shape === "empty" ? 1 : 0;
        d.callOnly += a.shape === "call-only" ? 1 : 0;
        d.constructOnly += a.shape === "construct-only" ? 1 : 0;
        d.indexOnly += a.shape === "index-only" ? 1 : 0;
        d.withMethods += a.memberCounts.method > 0 ? 1 : 0;
        d.withComments += a.comments ? 1 : 0;
        d.declareGlobal += a.context === "declare-global" ? 1 : 0;
        d.moduleAugmentation +=
          a.context === "module-augmentation" || a.context === "ambient-module"
            ? 1
            : 0;
        d.inNamespace += a.context === "namespace" ? 1 : 0;
        d.local += a.context === "local" ? 1 : 0;
        d.sameScopeInterface += a.sameScopeInterface ? 1 : 0;
        d.sameScopeValue += a.sameScopeValues.length > 0 ? 1 : 0;
        d.libGlobalName += isGlobalScope && libNames.has(a.name) ? 1 : 0;
      }
      if (a.extendsCandidate) {
        g.extendsCandidates.all += 1;
        if (a.literalParts > 0) {
          g.extendsCandidates.withLiteral += 1;
        } else {
          g.extendsCandidates.namedOnly += 1;
        }
      }
      rows.push({
        class: a.class,
        col: a.col,
        context: a.context,
        exported: a.exported,
        extendsCandidate: a.extendsCandidate ?? false,
        file: f.rel,
        generic: a.generic,
        group: f.group,
        isGlobalScope,
        kind: "alias",
        libGlobalName: isGlobalScope && libNames.has(a.name),
        line: a.line,
        literalParts: a.literalParts ?? null,
        memberCounts: a.memberCounts ?? null,
        name: a.name,
        nameLine: a.nameLine,
        parenthesized: a.parenthesized,
        partKinds: a.partKinds ?? null,
        refNames: a.refNames ?? null,
        sameScopeInterface: a.sameScopeInterface,
        sameScopeValues: a.sameScopeValues,
        shape: a.shape ?? null,
      });
    }
    for (const i of inv.interfaces) {
      ifaces += 1;
      g.interfaces += 1;
      const d = g.interfaceDetail;
      d.extendsNone += i.extendsCount === 0 ? 1 : 0;
      d.extendsOne += i.extendsCount === 1 ? 1 : 0;
      d.extendsMany += i.extendsCount > 1 ? 1 : 0;
      d.generic += i.generic ? 1 : 0;
      d.empty += i.shape === "empty" ? 1 : 0;
      d.callOnly += i.shape === "call-only" ? 1 : 0;
      d.withIndexSignature += i.memberCounts.index > 0 ? 1 : 0;
      d.defaultExport += i.defaultExport ? 1 : 0;
      d.mergedInFile += i.sameScopeInterfaces > 1 ? 1 : 0;
      d.mergedWithValue += i.sameScopeValues.length > 0 ? 1 : 0;
      d.declareGlobal += i.context === "declare-global" ? 1 : 0;
      d.moduleAugmentation += i.context === "module-augmentation" ? 1 : 0;
      d.ambientModule += i.context === "ambient-module" ? 1 : 0;
      d.namespace += i.context === "namespace" ? 1 : 0;
      d.local += i.context === "local" ? 1 : 0;
      const isGlobalScope =
        i.context === "declare-global" ||
        (!inv.isModule && i.context === "top");
      if (isGlobalScope) {
        (
          globalInterfaces.get(i.name) ??
          globalInterfaces.set(i.name, []).get(i.name)
        ).push(f.rel);
      }
      const plain =
        i.extendsCount === 0 &&
        i.sameScopeInterfaces === 1 &&
        i.sameScopeValues.length === 0 &&
        !i.defaultExport &&
        (i.context === "top" ||
          i.context === "namespace" ||
          i.context === "local") &&
        !(isGlobalScope && libNames.has(i.name));
      d.plain += plain ? 1 : 0;
      rows.push({
        col: i.col,
        context: i.context,
        defaultExport: i.defaultExport,
        exported: i.exported,
        extendsCount: i.extendsCount,
        extendsNames: i.extendsNames,
        file: f.rel,
        generic: i.generic,
        group: f.group,
        isGlobalScope,
        kind: "interface",
        libGlobalName: isGlobalScope && libNames.has(i.name),
        line: i.line,
        memberCounts: i.memberCounts,
        moduleName: i.moduleName,
        name: i.name,
        nameLine: i.nameLine,
        plain,
        sameScopeInterfaces: i.sameScopeInterfaces,
        sameScopeValues: i.sameScopeValues,
        shape: i.shape,
      });
    }
    for (const m of inv.members) {
      g.members[m.kind] += 1;
      const d = g.memberDetail;
      const ck = `${m.container}:${m.kind}`;
      d.byContainer[ck] = (d.byContainer[ck] ?? 0) + 1;
      if (m.kind === "method") {
        d.methodOptional += m.optional ? 1 : 0;
        d.methodGeneric += m.generic ? 1 : 0;
        d.methodThisParam += m.thisParam ? 1 : 0;
        d.methodReturnsThis += m.returnsThis ? 1 : 0;
        d.methodOverloaded += m.overloads > 1 ? 1 : 0;
        d.methodComputedOrString +=
          m.nameKind === "computed" || m.nameKind === "string" ? 1 : 0;
        d.methodInAugmentation += m.context === "module-augmentation" ? 1 : 0;
        d.methodInDeclareGlobal += m.context === "declare-global" ? 1 : 0;
      } else if (m.kind === "fn-property") {
        d.fnPropertyOptional += m.optional ? 1 : 0;
        d.fnPropertyGeneric += m.generic ? 1 : 0;
      }
      if (m.kind !== "accessor") {
        rows.push({
          col: m.col,
          container: m.container,
          containerName: m.containerName,
          context: m.context,
          file: f.rel,
          generic: m.generic,
          group: f.group,
          key: m.key,
          kind: m.kind,
          line: m.line,
          nameKind: m.nameKind,
          optional: m.optional,
          overloads: m.overloads,
          params: m.params,
          returnsThis: m.returnsThis,
          thisParam: m.thisParam,
        });
      }
    }
    // overload groups: count each method name once per container
    const seen = new Set();
    for (const m of inv.members) {
      if (m.kind === "method" && m.overloads > 1) {
        const k = `${m.container}|${m.containerName}|${m.key}|${m.context}`;
        if (!seen.has(k)) {
          seen.add(k);
          g.memberDetail.methodOverloadGroups += 1;
        }
      }
    }
    if (objAliases + ifaces > 0) {
      g.filesWithEither += 1;
    }
    fileRows.push({
      dir: posix.dirname(f.rel),
      file: f.rel,
      fnProperties: inv.members.filter((m) => m.kind === "fn-property").length,
      group: f.group,
      interfaces: ifaces,
      lines: inv.lines,
      methods: inv.members.filter((m) => m.kind === "method").length,
      objAliases,
    });
  }
  // interfaces declared in more than one place in the global scope of the repo, and how many of
  // those names TypeScript's lib files also declare
  const multi = [...globalInterfaces.entries()].filter(([, v]) => v.length > 1);
  const globals = {
    interfaces: [...globalInterfaces.values()].reduce(
      (s, v) => s + v.length,
      0
    ),
    libNames: [...globalInterfaces.keys()].filter((n) => libNames.has(n))
      .length,
    libNamesList: [...globalInterfaces.keys()]
      .filter((n) => libNames.has(n))
      .sort(),
    namesDeclaredMoreThanOnce: multi.length,
  };
  return { byGroup, fileRows, globals, rows };
};

// Consistency: files and directories that hold both object-literal aliases and interfaces.
const consistency = (fileRows, { members = false } = {}) => {
  const a = members ? "methods" : "objAliases";
  const b = members ? "fnProperties" : "interfaces";
  const classify = (x, y) => {
    if (x + y < 2) {
      return null;
    }
    if (x === 0) {
      return "b-only";
    }
    if (y === 0) {
      return "a-only";
    }
    return "mixed";
  };
  const files = { "a-only": 0, "b-only": 0, mixed: 0 };
  const dirs = new Map();
  for (const r of fileRows) {
    const c = classify(r[a], r[b]);
    if (c) {
      files[c] += 1;
    }
    const d = dirs.get(r.dir) ?? { x: 0, y: 0 };
    d.x += r[a];
    d.y += r[b];
    dirs.set(r.dir, d);
  }
  const dirCounts = { "a-only": 0, "b-only": 0, mixed: 0 };
  const mixedShares = [];
  for (const d of dirs.values()) {
    const c = classify(d.x, d.y);
    if (c) {
      dirCounts[c] += 1;
      if (c === "mixed") {
        mixedShares.push(Math.min(d.x, d.y) / (d.x + d.y));
      }
    }
  }
  const rename = (o) =>
    members
      ? {
          methodsOnly: o["a-only"],
          mixed: o.mixed,
          propertiesOnly: o["b-only"],
        }
      : {
          aliasesOnly: o["a-only"],
          interfacesOnly: o["b-only"],
          mixed: o.mixed,
        };
  return {
    directories: rename(dirCounts),
    directoriesMinorityShareMedian: lib.median(mixedShares),
    files: rename(files),
  };
};

const main = () => {
  const repos = lib.selectedRepos();
  const out = {
    generatedAt: new Date().toISOString().slice(0, 10),
    groups: GROUPS,
    pooled: {},
    repos: {},
    tools: lib.toolVersions(),
  };
  const pooledFiles = { core: [], external: [], react: [] };
  for (const name of repos) {
    const t0 = Date.now();
    const r = analyseRepo(name);
    lib.writeJsonl(join(lib.OUT_DIR, "inventory", `${name}.jsonl`), r.rows);
    lib.writeJsonl(
      join(lib.OUT_DIR, "inventory", `${name}.files.jsonl`),
      r.fileRows
    );
    const src = r.fileRows.filter((x) => x.group === "source");
    out.repos[name] = {
      byGroup: r.byGroup,
      consistency: {
        members: consistency(src, { members: true }),
        objectTypes: consistency(src),
      },
      globals: r.globals,
      set: lib.setOf(name),
      sha: lib.shaOf(name),
    };
    const set = lib.setOf(name);
    if (set !== "dogfood") {
      pooledFiles[set].push(
        ...src.map((x) => ({ ...x, dir: `${name}/${x.dir}` }))
      );
      pooledFiles.external.push(
        ...src.map((x) => ({ ...x, dir: `${name}/${x.dir}` }))
      );
    }
    const s = r.byGroup.source;
    console.log(
      `${name}: ${s.files} source files, ${s.aliasClasses.object} object aliases, ${s.interfaces} interfaces, ${s.members.method} methods, ${s.members["fn-property"]} fn properties (${Math.round((Date.now() - t0) / 1000)} s)`
    );
  }
  for (const set of ["core", "react", "external"]) {
    const names = repos.filter((n) =>
      set === "external" ? lib.setOf(n) !== "dogfood" : lib.setOf(n) === set
    );
    if (names.length === 0) {
      continue;
    }
    const byGroup = Object.fromEntries(GROUPS.map((g) => [g, emptyAgg()]));
    for (const n of names) {
      for (const g of GROUPS) {
        add(byGroup[g], out.repos[n].byGroup[g]);
      }
    }
    out.pooled[set] = {
      byGroup,
      consistency: {
        members: consistency(pooledFiles[set], { members: true }),
        objectTypes: consistency(pooledFiles[set]),
      },
      repos: names,
    };
  }
  if (repos.length === lib.ALL.length) {
    lib.writeJson(join(lib.RESULTS_DIR, "inventory.json"), out);
  } else {
    lib.writeJson(join(lib.OUT_DIR, "inventory-partial.json"), out);
  }
};

main();
