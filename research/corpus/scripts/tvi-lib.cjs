// Shared code for the type-definitions topic (seventeenth post): how TypeScript object types are
// declared. The rules:
//   - `typescript/consistent-type-definitions` (Oxlint core, default "interface"; a fix that
//     `oxlint --fix` applies), `@typescript-eslint/consistent-type-definitions` (ESLint core, left at
//     its default "interface"; a fix) and Biome's `useConsistentTypeDefinitions` (core, style
//     "interface"; an unsafe fix);
//   - `typescript/method-signature-style` (Oxlint core, default "property"; no fix),
//     `@typescript-eslint/method-signature-style` (ESLint core, default "property"; a fix that writes
//     overloads as an intersection of function types) and Biome's `useConsistentMethodSignatures`
//     (core, default "property"; an unsafe fix that leaves overloads).
//
// What's here:
//   - the topic's paths and repos (the eight corpus repos, the four React codebases from the
//     accessibility post, and Ultracite's CLI apart), and every TypeScript file under the measured
//     directories with filenames-lib.cjs's category (source, test, declaration, generated, config,
//     story, vendored, fixture, other);
//   - the inventory (`inventoryFile`): every type alias, classified by what it names, every
//     interface, every member of every interface and object type literal, and the intersections an
//     `extends` could replace, parsed with the TypeScript compiler API (syntax only);
//   - runners for each rule alone in Oxlint, ESLint (in process, typescript-eslint's parser and
//     plugin from packages/cli) and Biome, on mirrors, keeping every message, help text and note;
//   - the join from a diagnostic to the declaration or member it is about;
//   - the type-check overlay: one TypeScript program per repo from its own tsconfig, with the files
//     a fix changed swapped in through the compiler host (sort-keys-fixes.cjs's overlay, with the
//     React set's tsconfigs and import-cycles-lib.cjs's workspace-package fallback added).
//
// Nothing from a clone is run, built or installed. Clones are read; linters and fixes run on copies
// under TMP; git runs on the history clones with GIT_NO_LAZY_FETCH=1 only.
"use strict";

process.env.CORPUS_REPO_LISTS ??= "repos-accessibility.json";

const { spawnSync } = require("node:child_process");
const {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const { tmpdir } = require("node:os");
const { dirname, join, relative, resolve, sep } = require("node:path");

const fn = require("./filenames-lib.cjs");

const { dc, ll, CLI, ULTRACITE, CORE, REACT, DOGFOOD, ALL, SETS } = fn;
const { ts } = dc;
const HERE = resolve(__dirname, "..");
const TOPIC = "type-vs-interface";
const RESULTS_DIR = join(HERE, "results", TOPIC);
const OUT_DIR = join(HERE, "out", TOPIC);
const CALIBRATION_DIR = join(HERE, "calibration", TOPIC);
const EXAMPLES_DIR = join(HERE, "examples", TOPIC);
const HISTORY_DIR = join(HERE, "repos", "history");
// Copies the linters and fixes write or lint, and every Oxlint and Biome config. Ultracite's presets
// ignore `**/out`, so nothing is linted under out/.
const TMP =
  process.env.TVI_TMP ?? join(tmpdir(), "ultracite-research-type-vs-interface");

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1];
};
const flag = (name) => args.includes(`--${name}`);
const selectedRepos = (fallback = ALL) => {
  const only = (arg("repos", "") || "").split(",").filter(Boolean);
  return only.length > 0 ? only : fallback;
};
const setOf = fn.setOf;
const shaOf = fn.shaOf;
const permalink = (name, file, line = 1, endLine) =>
  dc.permalink(fn.githubOf(name), shaOf(name), file, line, endLine);

// ── tools ──────────────────────────────────────────────────────────────
const fromCli = (name) => require(require.resolve(name, { paths: [CLI] }));
const pkgVersion = (name, base = CLI) => {
  try {
    return require(require.resolve(`${name}/package.json`, { paths: [base] }))
      .version;
  } catch {
    return dc.versionOf(name, base);
  }
};
const oxlintBin = dc.oxlintBin;
const biomeBin = fn.biomeBin;
const tscBin = join(
  dirname(require.resolve("typescript/package.json", { paths: [ULTRACITE] })),
  "bin",
  "tsc"
);
const toolVersions = () => ({
  node: process.version,
  oxlint: dc.versionOf("oxlint", ULTRACITE),
  eslint: pkgVersion("eslint"),
  "@typescript-eslint/eslint-plugin": pkgVersion(
    "@typescript-eslint/eslint-plugin"
  ),
  "@typescript-eslint/parser": pkgVersion("@typescript-eslint/parser"),
  "@biomejs/biome": pkgVersion("@biomejs/biome"),
  typescript: ts.version,
  "typescript (root tsc)": require(
    require.resolve("typescript/package.json", { paths: [ULTRACITE] })
  ).version,
  bun: spawnSync("bun", ["--version"], { encoding: "utf8" }).stdout.trim(),
  "typescript (bun check)": spawnSync(
    "bun",
    ["-p", "process.versions.typescript"],
    { encoding: "utf8" }
  ).stdout.trim(),
  git: fn.toolVersions().git,
});

// ── files ──────────────────────────────────────────────────────────────
const TS_EXT = /\.(?:[cm]?ts|tsx)$/u;
const DTS = /\.d\.[cm]?ts$|\.d\.[\w-]+\.ts$/u;
// Category groups the report keeps apart. Source is what every topic measures (collect-files.cjs).
const GROUP = {
  config: "config",
  declaration: "declaration",
  fixture: "other",
  generated: "generated",
  other: "other",
  source: "source",
  story: "other",
  test: "test",
  "test-other": "test",
  vendored: "other",
};
// Every TypeScript file under the measured directories (and the sibling test directories), with its
// category and group. A declaration file that collect-files.cjs or the test collection would keep
// (none do: both drop *.d.ts) would keep their category.
const filesOf = (name) =>
  fn
    .inventoryFiles(name)
    .filter((f) => TS_EXT.test(f.rel))
    .map((f) => ({
      ...f,
      dts: DTS.test(f.rel),
      group: DTS.test(f.rel) ? "declaration" : GROUP[f.category],
    }));
const rootOf = (name) => fn.getRepo(name).root;

// ── the inventory (syntax only) ────────────────────────────────────────
const unwrap = (t) => {
  let n = t;
  let parens = 0;
  while (n && ts.isParenthesizedTypeNode(n)) {
    n = n.type;
    parens += 1;
  }
  return { node: n, parens };
};
const typeParamNames = (decl) =>
  new Set((decl.typeParameters ?? []).map((p) => p.name.text));
// What a type alias names.
const aliasClass = (body, ownParams) => {
  const { node } = unwrap(body);
  if (!node) {
    return "other";
  }
  if (ts.isTypeLiteralNode(node)) {
    return "object";
  }
  if (ts.isIntersectionTypeNode(node)) {
    const parts = node.types.map((t) => unwrap(t).node);
    if (parts.some((p) => ts.isTypeLiteralNode(p))) {
      return "intersection-object";
    }
    if (
      parts.every(
        (p) =>
          ts.isTypeReferenceNode(p) &&
          !(ts.isIdentifier(p.typeName) && ownParams.has(p.typeName.text))
      )
    ) {
      return "intersection-named";
    }
    return "intersection-other";
  }
  if (ts.isUnionTypeNode(node)) {
    return "union";
  }
  if (ts.isFunctionTypeNode(node) || ts.isConstructorTypeNode(node)) {
    return "function";
  }
  if (ts.isMappedTypeNode(node)) {
    return "mapped";
  }
  if (ts.isConditionalTypeNode(node)) {
    return "conditional";
  }
  if (ts.isTupleTypeNode(node)) {
    return "tuple";
  }
  if (ts.isTemplateLiteralTypeNode(node)) {
    return "template-literal";
  }
  if (ts.isTypeQueryNode(node)) {
    return "typeof";
  }
  if (
    ts.isTypeOperatorNode(node) &&
    node.operator === ts.SyntaxKind.KeyOfKeyword
  ) {
    return "keyof";
  }
  if (ts.isIndexedAccessTypeNode(node)) {
    return "indexed-access";
  }
  if (ts.isTypeReferenceNode(node)) {
    return "reference";
  }
  if (ts.isArrayTypeNode(node)) {
    return "array";
  }
  if (
    ts.isLiteralTypeNode(node) ||
    (node.kind >= ts.SyntaxKind.FirstKeyword &&
      node.kind <= ts.SyntaxKind.LastKeyword)
  ) {
    return "primitive-or-literal";
  }
  if (ts.isImportTypeNode(node)) {
    return "import-type";
  }
  return "other";
};
const ALIAS_CLASSES = [
  "object",
  "intersection-object",
  "intersection-named",
  "intersection-other",
  "union",
  "function",
  "mapped",
  "conditional",
  "tuple",
  "template-literal",
  "typeof",
  "keyof",
  "indexed-access",
  "reference",
  "array",
  "primitive-or-literal",
  "import-type",
  "other",
];
// The shape of an object type literal or interface body.
const bodyShape = (members) => {
  const k = {
    call: 0,
    construct: 0,
    index: 0,
    method: 0,
    other: 0,
    property: 0,
    accessor: 0,
  };
  for (const m of members) {
    if (ts.isCallSignatureDeclaration(m)) {
      k.call += 1;
    } else if (ts.isConstructSignatureDeclaration(m)) {
      k.construct += 1;
    } else if (ts.isIndexSignatureDeclaration(m)) {
      k.index += 1;
    } else if (ts.isMethodSignature(m)) {
      k.method += 1;
    } else if (ts.isPropertySignature(m)) {
      k.property += 1;
    } else if (ts.isGetAccessor(m) || ts.isSetAccessor(m)) {
      k.accessor += 1;
    } else {
      k.other += 1;
    }
  }
  let shape;
  const n = members.length;
  if (n === 0) {
    shape = "empty";
  } else if (k.call === n) {
    shape = "call-only";
  } else if (k.construct === n) {
    shape = "construct-only";
  } else if (k.index === n) {
    shape = "index-only";
  } else {
    shape = "members";
  }
  return { counts: k, shape };
};
const memberName = (m, sf) => {
  const n = m.name;
  if (!n) {
    return { key: null, nameKind: "none" };
  }
  if (ts.isIdentifier(n) || ts.isPrivateIdentifier(n)) {
    return { key: n.text, nameKind: "identifier" };
  }
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
    return { key: n.text, nameKind: "string" };
  }
  if (ts.isNumericLiteral(n)) {
    return { key: n.text, nameKind: "number" };
  }
  if (ts.isComputedPropertyName(n)) {
    return { key: `[${n.expression.getText(sf)}]`, nameKind: "computed" };
  }
  return { key: n.getText(sf), nameKind: "other" };
};
const hasModifier = (node, kind) =>
  Boolean(ts.getModifiers?.(node)?.some((m) => m.kind === kind));
const containsThisType = (node) => {
  let hit = false;
  const visit = (n) => {
    if (hit || !n) {
      return;
    }
    if (n.kind === ts.SyntaxKind.ThisType) {
      hit = true;
      return;
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  return hit;
};
// Where a declaration sits: top level, a namespace, `declare global`, `declare module "x"` (an
// augmentation in a module file, an ambient module declaration in a script), or inside a function.
const contextOf = (node, sf) => {
  let ctx = "top";
  let moduleName = null;
  for (let p = node.parent; p && p !== sf; p = p.parent) {
    if (ts.isModuleDeclaration(p)) {
      if (p.flags & ts.NodeFlags.GlobalAugmentation) {
        return { context: "declare-global", moduleName: "global" };
      }
      if (ts.isStringLiteral(p.name)) {
        return {
          context: ts.isExternalModule(sf)
            ? "module-augmentation"
            : "ambient-module",
          moduleName: p.name.text,
        };
      }
      ctx = "namespace";
      moduleName ??= p.name.getText(sf);
    } else if (
      ts.isBlock(p) ||
      ts.isFunctionLike(p) ||
      ts.isClassLike(p) ||
      ts.isSourceFile(p)
    ) {
      if (ctx === "top") {
        ctx = "local";
      }
    }
  }
  return { context: ctx, moduleName };
};
// The scope a declaration's name lives in: its ModuleBlock or block, or the file. Script files'
// top-level declarations are global.
const scopeNodeOf = (node, sf) => {
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isModuleBlock(p) || ts.isBlock(p) || ts.isSourceFile(p)) {
      return p;
    }
  }
  return sf;
};
const pos = (sf, at) => {
  const lc = sf.getLineAndCharacterOfPosition(at);
  return { col: lc.character + 1, line: lc.line + 1 };
};
const scriptKindOf = (rel) =>
  rel.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
const parse = (rel, text) =>
  ts.createSourceFile(
    rel,
    text,
    ts.ScriptTarget.Latest,
    true,
    scriptKindOf(rel)
  );

// Every declaration and member in one file. Rows carry offsets (start, end) for the join.
const inventoryFile = (rel, text) => {
  const sf = parse(rel, text);
  const aliases = [];
  const interfaces = [];
  const members = [];
  const literals = [];
  const isModule = ts.isExternalModule(sf);
  const scopeIds = new Map();
  const scopeId = (n) => {
    if (!scopeIds.has(n)) {
      scopeIds.set(n, scopeIds.size);
    }
    return scopeIds.get(n);
  };
  // other declarations by scope and name, for merging (class, function, var, enum, namespace)
  const valueNames = new Map();
  const noteValue = (scope, name, kind) => {
    const key = `${scopeId(scope)}|${name}`;
    (valueNames.get(key) ?? valueNames.set(key, []).get(key)).push(kind);
  };
  const literalContainer = (lit) => {
    let p = lit.parent;
    while (p && ts.isParenthesizedTypeNode(p)) {
      p = p.parent;
    }
    if (p && ts.isTypeAliasDeclaration(p)) {
      return { alias: p, kind: "alias-literal" };
    }
    if (p && ts.isIntersectionTypeNode(p)) {
      let q = p.parent;
      while (q && ts.isParenthesizedTypeNode(q)) {
        q = q.parent;
      }
      if (q && ts.isTypeAliasDeclaration(q)) {
        return { alias: q, kind: "intersection-literal" };
      }
    }
    return { alias: null, kind: "nested-literal" };
  };
  const visitMembers = (container, owner) => {
    const groups = new Map();
    for (const m of container.members) {
      if (ts.isMethodSignature(m)) {
        const { key } = memberName(m, sf);
        groups.set(key, (groups.get(key) ?? 0) + 1);
      }
    }
    for (const m of container.members) {
      const isMethod = ts.isMethodSignature(m);
      const isProp = ts.isPropertySignature(m);
      if (!isMethod && !isProp) {
        if (ts.isGetAccessor(m) || ts.isSetAccessor(m)) {
          members.push({
            ...owner,
            end: m.end,
            kind: "accessor",
            ...memberName(m, sf),
            ...pos(sf, m.getStart(sf)),
            start: m.getStart(sf),
          });
        }
        continue;
      }
      let kind;
      let fnUnion = false;
      if (isMethod) {
        kind = "method";
      } else {
        const t = m.type ? unwrap(m.type).node : null;
        if (t && (ts.isFunctionTypeNode(t) || ts.isConstructorTypeNode(t))) {
          kind = ts.isConstructorTypeNode(t) ? "ctor-property" : "fn-property";
        } else if (
          t &&
          ts.isUnionTypeNode(t) &&
          t.types.some((u) => {
            const x = unwrap(u).node;
            return ts.isFunctionTypeNode(x);
          })
        ) {
          kind = "fn-union-property";
          fnUnion = true;
        } else {
          continue;
        }
      }
      const name = memberName(m, sf);
      const fnNode = isMethod ? m : fnUnion ? null : unwrap(m.type).node;
      const params = fnNode?.parameters ?? [];
      members.push({
        ...owner,
        end: m.end,
        generic: Boolean(fnNode?.typeParameters?.length),
        key: name.key,
        kind,
        nameKind: name.nameKind,
        optional: Boolean(m.questionToken),
        overloads: isMethod ? groups.get(name.key) : 0,
        params: params.length,
        readonly: hasModifier(m, ts.SyntaxKind.ReadonlyKeyword),
        returnsThis: Boolean(fnNode?.type && containsThisType(fnNode.type)),
        start: m.getStart(sf),
        thisParam:
          params.length > 0 &&
          ts.isIdentifier(params[0].name) &&
          params[0].name.text === "this",
        ...pos(sf, m.getStart(sf)),
      });
    }
  };
  const visit = (node) => {
    if (ts.isTypeAliasDeclaration(node)) {
      const { context, moduleName } = contextOf(node, sf);
      const own = typeParamNames(node);
      const { node: inner, parens } = unwrap(node.type);
      const cls = aliasClass(node.type, own);
      const row = {
        bodyLines:
          sf.getLineAndCharacterOfPosition(node.type.end).line -
          sf.getLineAndCharacterOfPosition(node.type.getStart(sf)).line +
          1,
        class: cls,
        context,
        declare: hasModifier(node, ts.SyntaxKind.DeclareKeyword),
        end: node.end,
        exported: hasModifier(node, ts.SyntaxKind.ExportKeyword),
        generic: own.size > 0,
        moduleName,
        name: node.name.text,
        nameCol: pos(sf, node.name.getStart(sf)).col,
        nameLine: pos(sf, node.name.getStart(sf)).line,
        parenthesized: parens > 0,
        scope: scopeId(scopeNodeOf(node, sf)),
        start: node.getStart(sf),
        ...pos(sf, node.getStart(sf)),
      };
      if (cls === "object") {
        const shape = bodyShape(inner.members);
        row.shape = shape.shape;
        row.memberCounts = shape.counts;
        row.comments = /\/\/|\/\*/u.test(inner.getText(sf));
      }
      if (cls.startsWith("intersection")) {
        const parts = inner.types.map((t) => unwrap(t).node);
        const refs = parts.filter((p) => ts.isTypeReferenceNode(p));
        const lits = parts.filter((p) => ts.isTypeLiteralNode(p));
        const ownParamRef = refs.some(
          (p) => ts.isIdentifier(p.typeName) && own.has(p.typeName.text)
        );
        row.parts = parts.length;
        row.partKinds = parts.map((p) =>
          ts.isTypeReferenceNode(p)
            ? own.has(p.typeName.getText(sf))
              ? "type-param"
              : "reference"
            : ts.isTypeLiteralNode(p)
              ? "literal"
              : ts.SyntaxKind[p.kind]
        );
        row.refNames = refs.map((p) => p.typeName.getText(sf));
        // `extends` could replace it: named references (not the alias's own type parameters) and
        // object literals only, with at least one reference.
        row.extendsCandidate =
          refs.length > 0 &&
          !ownParamRef &&
          refs.length + lits.length === parts.length;
        row.literalParts = lits.length;
      }
      aliases.push(row);
    } else if (ts.isInterfaceDeclaration(node)) {
      const { context, moduleName } = contextOf(node, sf);
      const ext = (node.heritageClauses ?? [])
        .filter((h) => h.token === ts.SyntaxKind.ExtendsKeyword)
        .flatMap((h) => h.types);
      const shape = bodyShape(node.members);
      interfaces.push({
        context,
        declare: hasModifier(node, ts.SyntaxKind.DeclareKeyword),
        defaultExport: hasModifier(node, ts.SyntaxKind.DefaultKeyword),
        end: node.end,
        exported: hasModifier(node, ts.SyntaxKind.ExportKeyword),
        extendsCount: ext.length,
        extendsNames: ext.map((e) => e.expression.getText(sf)),
        generic: Boolean(node.typeParameters?.length),
        memberCounts: shape.counts,
        moduleName,
        name: node.name.text,
        nameCol: pos(sf, node.name.getStart(sf)).col,
        nameLine: pos(sf, node.name.getStart(sf)).line,
        scope: scopeId(scopeNodeOf(node, sf)),
        shape: shape.shape,
        start: node.getStart(sf),
        ...pos(sf, node.getStart(sf)),
      });
      visitMembers(node, {
        container: "interface",
        containerName: node.name.text,
        context,
      });
    } else if (ts.isTypeLiteralNode(node)) {
      const c = literalContainer(node);
      const { context } = contextOf(node, sf);
      literals.push({
        container: c.kind,
        context,
        members: node.members.length,
        start: node.getStart(sf),
        ...pos(sf, node.getStart(sf)),
      });
      visitMembers(node, {
        container: c.kind,
        containerName: c.alias?.name.text ?? null,
        context,
      });
    } else if (
      (ts.isClassDeclaration(node) ||
        ts.isFunctionDeclaration(node) ||
        ts.isEnumDeclaration(node)) &&
      node.name
    ) {
      noteValue(
        scopeNodeOf(node, sf),
        node.name.text,
        ts.SyntaxKind[node.kind]
      );
    } else if (ts.isModuleDeclaration(node) && ts.isIdentifier(node.name)) {
      noteValue(scopeNodeOf(node, sf), node.name.text, "ModuleDeclaration");
    } else if (ts.isVariableStatement(node)) {
      for (const d of node.declarationList.declarations) {
        if (ts.isIdentifier(d.name)) {
          noteValue(scopeNodeOf(node, sf), d.name.text, "VariableDeclaration");
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  // merging inside the file: interfaces of the same name in one scope, and an interface or alias
  // whose name a class, function, variable, enum or namespace in the same scope also declares
  const byKey = new Map();
  for (const i of interfaces) {
    const key = `${i.scope}|${i.name}`;
    byKey.set(key, (byKey.get(key) ?? 0) + 1);
  }
  const aliasKeys = new Set(aliases.map((a) => `${a.scope}|${a.name}`));
  for (const i of interfaces) {
    const key = `${i.scope}|${i.name}`;
    i.sameScopeInterfaces = byKey.get(key);
    i.sameScopeValues = valueNames.get(key) ?? [];
    i.sameScopeAlias = aliasKeys.has(key);
  }
  for (const a of aliases) {
    const key = `${a.scope}|${a.name}`;
    a.sameScopeInterface = byKey.has(key);
    a.sameScopeValues = valueNames.get(key) ?? [];
  }
  return {
    aliases,
    interfaces,
    isModule,
    lines: fn.countLines(text),
    literals,
    members,
    parseErrors: sf.parseDiagnostics?.length ?? 0,
    sf,
  };
};

// The global interfaces TypeScript's own lib files declare (Window, Element, Array, …): a
// declaration of the same name in `declare global` or a script file merges with them.
const libGlobalInterfaces = (() => {
  let cache = null;
  return () => {
    if (cache) {
      return cache;
    }
    const libDir = dirname(ts.getDefaultLibFilePath({}));
    const names = new Set();
    for (const f of readdirSync(libDir)) {
      if (!/^lib\..*\.d\.ts$/u.test(f)) {
        continue;
      }
      const sf = parse(f, readFileSync(join(libDir, f), "utf8"));
      for (const st of sf.statements) {
        if (ts.isInterfaceDeclaration(st)) {
          names.add(st.name.text);
        }
      }
    }
    cache = names;
    return names;
  };
})();

// ── mirrors and directive neutralisation ───────────────────────────────
// Same length, so every position stays where it was.
const DIRECTIVE = /\b(eslint|oxlint)-(disable|enable)|\bbiome-ignore/gu;
const neutralise = (text) =>
  text.replace(DIRECTIVE, (m, tool, verb) =>
    tool ? `${"x".repeat(tool.length)}-${verb}` : "biomx-ignore"
  );
const mkdirp = fn.mkdirp;
const writeMirror = (name, files, dest, { raw }) => {
  rmSync(dest, { force: true, recursive: true });
  const root = rootOf(name);
  let directives = 0;
  for (const rel of files) {
    const text = readFileSync(join(root, rel), "utf8");
    if (raw) {
      directives += text.match(DIRECTIVE)?.length ?? 0;
    }
    const to = join(dest, rel);
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, raw ? neutralise(text) : text);
  }
  return { directives };
};

// ── the rules ──────────────────────────────────────────────────────────
const RULES = {
  ctd: {
    biome: "useConsistentTypeDefinitions",
    biomeSetting: { level: "error", options: { style: "interface" } },
    eslint: "@typescript-eslint/consistent-type-definitions",
    oxlint: "typescript/consistent-type-definitions",
  },
  mss: {
    biome: "useConsistentMethodSignatures",
    biomeSetting: "error",
    eslint: "@typescript-eslint/method-signature-style",
    oxlint: "typescript/method-signature-style",
  },
};
const OX_CATEGORIES_OFF = {
  correctness: "off",
  nursery: "off",
  pedantic: "off",
  perf: "off",
  restriction: "off",
  style: "off",
  suspicious: "off",
};
const writeOxlintRuleConfig = (dir, rules) => {
  const file = join(mkdirp(dir), ".oxlintrc.json");
  writeFileSync(
    file,
    `${JSON.stringify(
      {
        categories: OX_CATEGORIES_OFF,
        plugins: ["typescript"],
        rules: Object.fromEntries(rules.map((r) => [r, "error"])),
      },
      null,
      2
    )}\n`
  );
  return file;
};
const oxRule = (code) => {
  const m = /^([a-z0-9_-]+)\((.+)\)$/u.exec(code ?? "");
  if (!m) {
    return code ?? "parse";
  }
  const scope = m[1].replace(/^eslint-plugin-/u, "").replaceAll("_", "-");
  return scope === "eslint" ? m[2] : `${scope}/${m[2]}`;
};
// Oxlint on `files` (relative to `cwd`): every diagnostic with message, help and span.
const runOxlint = ({ cwd, files, configFile, extra = [] }) => {
  const out = [];
  let linted = 0;
  const CHUNK = 400;
  for (let i = 0; i < files.length; i += CHUNK) {
    const chunk = files.slice(i, i + CHUNK);
    const r = spawnSync(
      process.execPath,
      [
        oxlintBin,
        "-c",
        configFile,
        "--disable-nested-config",
        "--format",
        "json",
        ...extra,
        ...chunk,
      ],
      { cwd, encoding: "utf8", maxBuffer: 1 << 30 }
    );
    const start = r.stdout.indexOf("{");
    if (start === -1) {
      throw new Error(
        `oxlint printed no JSON: ${r.stderr.slice(0, 800)} ${r.stdout.slice(0, 400)}`
      );
    }
    const report = JSON.parse(r.stdout.slice(start));
    linted += report.number_of_files ?? 0;
    for (const d of report.diagnostics) {
      const span = d.labels?.[0]?.span ?? {};
      out.push({
        col: span.column ?? null,
        file: d.filename.replace(/^\.\//u, ""),
        help: d.help ?? null,
        line: span.line ?? null,
        message: d.message,
        rule: oxRule(d.code),
        severity: d.severity,
      });
    }
  }
  return { diagnostics: out, linted };
};
// Oxlint's fix pass on files in place (`--fix`, or `--fix-dangerously` when `dangerous`).
const oxlintFix = ({ cwd, files, configFile, dangerous = false }) => {
  const CHUNK = 400;
  for (let i = 0; i < files.length; i += CHUNK) {
    spawnSync(
      process.execPath,
      [
        oxlintBin,
        "-c",
        configFile,
        "--disable-nested-config",
        dangerous ? "--fix-dangerously" : "--fix",
        "--format",
        "json",
        ...files.slice(i, i + CHUNK),
      ],
      { cwd, encoding: "utf8", maxBuffer: 1 << 30 }
    );
  }
};

// Biome with exactly the given rules (or extending the presets), config at `dir`.
const writeBiomeRuleConfig = (dir, rules, { extendsPresets = null } = {}) => {
  mkdirp(dir);
  const style = Object.fromEntries(
    rules.map((k) => [RULES[k].biome, RULES[k].biomeSetting])
  );
  const body = extendsPresets
    ? {
        assist: { enabled: false },
        extends: extendsPresets.map((p) =>
          join(CLI, "config/biome", p, "biome.jsonc")
        ),
        files: { ignoreUnknown: true, maxSize: 10_000_000 },
        formatter: { enabled: false },
        root: true,
        vcs: { enabled: false },
      }
    : {
        assist: { enabled: false },
        files: { ignoreUnknown: true, maxSize: 10_000_000 },
        formatter: { enabled: false },
        linter: { rules: { preset: "none", style } },
        root: true,
        vcs: { enabled: false },
      };
  writeFileSync(join(dir, "biome.json"), `${JSON.stringify(body, null, 2)}\n`);
  return dir;
};
const BIOME_HEADER =
  /^(\S.*?):(\d+):(\d+) lint\/([a-zA-Z]+)\/([a-zA-Z]+)(\s+FIXABLE)?\s+━+$/u;
// Biome's text reporter: location, rule, whether it is fixable, the message and every note.
const parseBiomeText = (text) => {
  const out = [];
  let cur = null;
  for (const line of text.replace(/\x1b\[[0-9;]*m/gu, "").split("\n")) {
    const m = BIOME_HEADER.exec(line);
    if (m) {
      if (cur) {
        out.push(cur);
      }
      cur = {
        col: Number(m[3]),
        file: m[1].replace(/^\.\//u, ""),
        fixable: Boolean(m[6]),
        group: m[4],
        line: Number(m[2]),
        notes: [],
        rule: m[5],
      };
      continue;
    }
    if (!cur) {
      continue;
    }
    const x = /^ {2}[×!i] (.*)$/u.exec(line);
    if (x) {
      if (cur.message) {
        cur.notes.push(x[1]);
      } else {
        cur.message = x[1];
      }
    } else if (/^(?:Checked|Found |lint ━)/u.test(line)) {
      out.push(cur);
      cur = null;
    }
  }
  if (cur) {
    out.push(cur);
  }
  return out;
};
const runBiome = ({ cwd, files, configDir, write = null }) => {
  const out = [];
  const CHUNK = 300;
  for (let i = 0; i < files.length; i += CHUNK) {
    const chunk = files.slice(i, i + CHUNK);
    const r = spawnSync(
      process.execPath,
      [
        biomeBin,
        "lint",
        `--config-path=${configDir}`,
        "--colors=off",
        "--max-diagnostics=none",
        "--diagnostic-level=info",
        ...(write === "unsafe"
          ? ["--write", "--unsafe"]
          : write === "safe"
            ? ["--write"]
            : []),
        ...chunk,
      ],
      { cwd, encoding: "utf8", maxBuffer: 1 << 30, timeout: 600_000 }
    );
    out.push(...parseBiomeText(`${r.stdout}\n${r.stderr}`));
  }
  return out;
};

// ESLint in process: typescript-eslint's parser and plugin, the two rules at Ultracite's settings
// (their defaults), or any rule map.
let eslintCache = null;
const eslintParts = () => {
  if (!eslintCache) {
    const { Linter } = fromCli("eslint");
    eslintCache = {
      Linter,
      linter: new Linter({ configType: "flat" }),
      parser: fromCli("@typescript-eslint/parser"),
      plugin: fromCli("@typescript-eslint/eslint-plugin"),
    };
  }
  return eslintCache;
};
const eslintConfig = (rules) => {
  const { parser, plugin } = eslintParts();
  return [
    {
      files: ["**/*.ts", "**/*.tsx", "**/*.mts", "**/*.cts"],
      languageOptions: {
        parser,
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
      linterOptions: { reportUnusedDisableDirectives: "off" },
      plugins: { "@typescript-eslint": plugin },
      rules,
    },
  ];
};
const ESLINT_RULES = (keys) =>
  Object.fromEntries(keys.map((k) => [RULES[k].eslint, "error"]));
const eslintVerify = (rel, text, rules, { noInlineConfig = false } = {}) => {
  const { linter } = eslintParts();
  const cfg = eslintConfig(rules);
  if (noInlineConfig) {
    cfg[0].linterOptions.noInlineConfig = true;
  }
  return linter.verify(text, cfg, { filename: rel });
};
const eslintFix = (rel, text, rules) => {
  const { linter } = eslintParts();
  return linter.verifyAndFix(text, eslintConfig(rules), { filename: rel });
};

// ── joining a diagnostic to the inventory ──────────────────────────────
// `items` are inventory rows with start/end offsets; a diagnostic at (line, col) goes to the
// innermost item whose range contains it.
const offsetOf = (sf, line, col) => {
  try {
    return sf.getPositionOfLineAndCharacter(line - 1, Math.max(0, col - 1));
  } catch {
    return sf.getPositionOfLineAndCharacter(line - 1, 0);
  }
};
const joinTo = (sf, items, line, col) => {
  const at = offsetOf(sf, line, col);
  let best = null;
  for (const it of items) {
    if (it.start <= at && at < it.end) {
      if (!best || it.end - it.start < best.end - best.start) {
        best = it;
      }
    }
  }
  if (best) {
    return best;
  }
  // a span that starts on the declaration's line before its first token (Oxlint's `type` keyword
  // after `export`, columns counted in bytes)
  const onLine = items.filter((it) => it.line === line || it.nameLine === line);
  return onLine.length === 1 ? onLine[0] : null;
};

// ── the type-check overlay ─────────────────────────────────────────────
// The tsconfig each repo is type-checked with: the one that governs the measured source.
// sort-keys-fixes.cjs's choices for the corpus and Ultracite, except where that file is a solution
// config with `files: []` and references (Hono, Astro: the referenced build config is used) or sets
// nothing for the measured code (Vite: `src/node/tsconfig.json`, which covers node, module-runner and
// the shared types); type-imports-lib.cjs's for the React set.
const TSCONFIG = {
  astro: "packages/astro/tsconfig.build.json",
  excalidraw: "tsconfig.json",
  hono: "tsconfig.build.json",
  "next.js": "packages/next/tsconfig.json",
  radix: "packages/react/primitive/tsconfig.json",
  "react-aria": "tsconfig.json",
  shadcn: "apps/v4/tsconfig.json",
  supabase: "apps/studio/tsconfig.json",
  trpc: "tsconfig.json",
  ultracite: "packages/cli/tsconfig.json",
  vite: "packages/vite/src/node/tsconfig.json",
  vscode: "src/tsconfig.base.json",
  zod: "tsconfig.json",
};
// Radix's and Supabase's tsconfigs extend workspace packages that aren't in their sparse clones.
// Their compiler options, read at the pinned commits with `gh api` (read-only), are merged under the
// repo's own options, so `strict` and the rest are what the repo builds with.
const MISSING_BASES = {
  radix: {
    compilerOptions: {
      // internal/typescript-config/base.json, then react-library.json
      declaration: true,
      declarationMap: true,
      esModuleInterop: true,
      incremental: false,
      isolatedModules: true,
      jsx: "react-jsx",
      lib: ["ES2023", "DOM", "DOM.Iterable"],
      module: "ESNext",
      moduleDetection: "force",
      moduleResolution: "Bundler",
      noUncheckedIndexedAccess: true,
      resolveJsonModule: true,
      skipLibCheck: true,
      strict: true,
      target: "ES2022",
    },
    from: [
      "https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/internal/typescript-config/base.json",
      "https://github.com/radix-ui/primitives/blob/eb3a2b7091293e27df8f9ba906632d8daa3d81a3/internal/typescript-config/react-library.json",
    ],
  },
  supabase: {
    compilerOptions: {
      // packages/tsconfig/base.json, then nextjs.json
      declaration: false,
      declarationMap: false,
      esModuleInterop: true,
      forceConsistentCasingInFileNames: true,
      incremental: true,
      inlineSources: false,
      isolatedModules: true,
      jsx: "preserve",
      module: "preserve",
      noEmit: true,
      noErrorTruncation: true,
      noUnusedLocals: false,
      noUnusedParameters: false,
      preserveWatchOutput: true,
      resolveJsonModule: true,
      skipLibCheck: true,
      strict: true,
      target: "ES2021",
    },
    from: [
      "https://github.com/supabase/supabase/blob/09f80f528ec47569841408a81668dff90525c48a/packages/tsconfig/base.json",
      "https://github.com/supabase/supabase/blob/09f80f528ec47569841408a81668dff90525c48a/packages/tsconfig/nextjs.json",
    ],
  },
};
const UNRESOLVED = new Set([2307, 2688, 2875, 7016, 2792]);
// The repo's compiler options as its tsconfig resolves them, with emit turned off. `extends` chains
// that leave the clone (Radix's and Supabase's bases) can't be read; `missingBase` says so.
const tsconfigOptions = (name) => {
  const root = rootOf(name);
  const configPath = join(root, TSCONFIG[name]);
  const { config, error } = ts.readConfigFile(configPath, ts.sys.readFile);
  if (error) {
    return { error: ts.flattenDiagnosticMessageText(error.messageText, " ") };
  }
  const parsed = ts.parseJsonConfigFileContent(
    config,
    ts.sys,
    dirname(configPath)
  );
  const missingBase = parsed.errors
    .filter((e) => e.code === 6053 || e.code === 5083)
    .map((e) => ts.flattenDiagnosticMessageText(e.messageText, " "));
  let { options } = parsed;
  let baseFrom = null;
  if (missingBase.length > 0 && MISSING_BASES[name]) {
    const base = ts.convertCompilerOptionsFromJson(
      MISSING_BASES[name].compilerOptions,
      dirname(configPath)
    ).options;
    options = { ...base, ...parsed.options };
    baseFrom = MISSING_BASES[name].from;
  }
  return {
    baseFrom,
    configPath,
    fileNames: parsed.fileNames,
    missingBase,
    options,
    raw: config,
  };
};
// The flags as the checker applies them: TypeScript 6 turns `strict` on when a config doesn't set
// it (Vite's doesn't, and Vite builds with TypeScript 6), so read them through the compiler.
const strictness = (options) => ({
  noImplicitThis: ts.getStrictOptionValue(options, "noImplicitThis"),
  // the default of a strict-family flag with nothing set is the default of `strict`
  strict: options.strict ?? ts.getStrictOptionValue({}, "strictNullChecks"),
  strictFrom: options.strict === undefined ? "default" : "config",
  strictFunctionTypes: ts.getStrictOptionValue(options, "strictFunctionTypes"),
  strictNullChecks: ts.getStrictOptionValue(options, "strictNullChecks"),
});
// One program per repo: roots are the measured source files plus every TypeScript file the
// tsconfig itself includes under the measured directories (declaration files that declare
// globals, tests), with the overlay's files swapped in. `extraOptions` overrides compiler options
// (the strict sensitivity run). Workspace packages resolve to their source through
// import-cycles-lib.cjs's resolver when TypeScript's own resolution fails.
let icCache = null;
const ic = () => {
  icCache ??= require("./import-cycles-lib.cjs");
  return icCache;
};
const buildProgram = (
  name,
  { overlay = null, extraOptions = {}, roots = null } = {}
) => {
  const root = rootOf(name);
  const cfg = tsconfigOptions(name);
  if (cfg.error) {
    return { error: cfg.error };
  }
  const options = {
    ...cfg.options,
    composite: false,
    declaration: false,
    declarationMap: false,
    emitDeclarationOnly: false,
    incremental: false,
    noEmit: true,
    tsBuildInfoFile: undefined,
    ...extraOptions,
  };
  const host = ts.createCompilerHost(options, true);
  if (overlay) {
    const readFile = host.readFile.bind(host);
    const getSourceFile = host.getSourceFile.bind(host);
    const fileExists = host.fileExists.bind(host);
    host.readFile = (f) => overlay.get(resolve(f)) ?? readFile(f);
    host.fileExists = (f) => overlay.has(resolve(f)) || fileExists(f);
    host.getSourceFile = (f, lang, onError, create) => {
      const text = overlay.get(resolve(f));
      if (text !== undefined) {
        return ts.createSourceFile(f, text, lang, true);
      }
      return getSourceFile(f, lang, onError, create);
    };
  }
  const { resolveSpec } = ic().makeResolver(root, options, host);
  let resolved = 0;
  let unresolved = 0;
  host.resolveModuleNameLiterals = (literals, containingFile) =>
    literals.map((lit) => {
      const r = ts.resolveModuleName(lit.text, containingFile, options, host);
      if (r.resolvedModule) {
        resolved += 1;
        return r;
      }
      const f = resolveSpec(lit.text, containingFile);
      if (!f.file) {
        unresolved += 1;
        return { resolvedModule: undefined };
      }
      let extension;
      try {
        extension = ts.extensionFromPath(f.file);
      } catch {
        unresolved += 1;
        return { resolvedModule: undefined };
      }
      resolved += 1;
      return {
        resolvedModule: {
          extension,
          isExternalLibraryImport: false,
          resolvedFileName: f.file,
        },
      };
    });
  const measured = new Set(
    (
      roots ??
      fn
        .inventoryFiles(name)
        .filter((f) => f.category === "source")
        .map((f) => f.rel)
    ).map((r) => join(root, r))
  );
  const includes = fn.getRepo(name).include.map((d) => join(root, d) + sep);
  for (const f of cfg.fileNames) {
    if (TS_EXT.test(f) && includes.some((d) => f.startsWith(d))) {
      measured.add(f);
    }
  }
  const program = ts.createProgram({
    host,
    options,
    rootNames: [...measured],
  });
  return {
    baseFrom: cfg.baseFrom,
    host,
    missingBase: cfg.missingBase,
    options,
    program,
    resolution: () => ({ resolved, unresolved }),
    root,
    rootCount: measured.size,
  };
};
const diagnosticsOf = (built) => {
  const { program, root } = built;
  return ts.getPreEmitDiagnostics(program).map((d) => ({
    code: d.code,
    file: d.file ? relative(root, d.file.fileName).split(sep).join("/") : null,
    line: d.file
      ? d.file.getLineAndCharacterOfPosition(d.start).line + 1
      : null,
    message: ts.flattenDiagnosticMessageText(d.messageText, "\n"),
    start: d.start ?? null,
  }));
};
// Diagnostics new after a change, matched by code, file and message (not line), as multisets.
const newDiagnostics = (before, after) => {
  const key = (d) => `${d.file}|${d.code}|${d.message}`;
  const counts = new Map();
  for (const d of before) {
    counts.set(key(d), (counts.get(key(d)) ?? 0) + 1);
  }
  const out = [];
  for (const d of after) {
    const k = key(d);
    if ((counts.get(k) ?? 0) > 0) {
      counts.set(k, counts.get(k) - 1);
    } else {
      out.push(d);
    }
  }
  return out;
};

// ── misc ───────────────────────────────────────────────────────────────
const realTmp = (() => {
  try {
    return realpathSync(tmpdir());
  } catch {
    return tmpdir();
  }
})();
const scrub = (s) => {
  if (typeof s !== "string") {
    return s;
  }
  let out = s;
  for (const p of [TMP, existsSync(TMP) ? realpathSync(TMP) : null]) {
    if (p) {
      out = out.split(p).join("<tmp>");
    }
  }
  return fn.scrub(out.split(realTmp).join("<tmp>"));
};
const scrubDeep = (v) =>
  typeof v === "string"
    ? scrub(v)
    : Array.isArray(v)
      ? v.map(scrubDeep)
      : v && typeof v === "object"
        ? Object.fromEntries(
            Object.entries(v).map(([k, x]) => [k, scrubDeep(x)])
          )
        : v;
const writeJson = (file, data) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(scrubDeep(data), null, 2)}\n`);
};
const writeJsonl = (file, rows) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(
    file,
    rows.map((r) => JSON.stringify(scrubDeep(r))).join("\n") +
      (rows.length ? "\n" : "")
  );
};
const { readJson, readJsonl, sum, per10k, pct, countBy } = fn;
const median = (xs) => {
  if (xs.length === 0) {
    return null;
  }
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const quantile = (xs, q) => {
  if (xs.length === 0) {
    return null;
  }
  const s = [...xs].sort((a, b) => a - b);
  const i = (s.length - 1) * q;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
};

module.exports = {
  ALIAS_CLASSES,
  ALL,
  CALIBRATION_DIR,
  CLI,
  CORE,
  DIRECTIVE,
  DOGFOOD,
  DTS,
  EXAMPLES_DIR,
  HERE,
  HISTORY_DIR,
  MISSING_BASES,
  OUT_DIR,
  REACT,
  RESULTS_DIR,
  RULES,
  SETS,
  TMP,
  TOPIC,
  TSCONFIG,
  TS_EXT,
  ULTRACITE,
  UNRESOLVED,
  aliasClass,
  arg,
  biomeBin,
  buildProgram,
  countBy,
  dc,
  diagnosticsOf,
  eslintConfig,
  eslintFix,
  eslintParts,
  eslintVerify,
  ESLINT_RULES,
  filesOf,
  flag,
  fn,
  fromCli,
  git: fn.git,
  githubOf: fn.githubOf,
  inventoryFile,
  joinTo,
  libGlobalInterfaces,
  ll,
  median,
  mkdirp,
  neutralise,
  newDiagnostics,
  oxlintBin,
  oxlintFix,
  parse,
  parseBiomeText,
  pct,
  per10k,
  permalink,
  quantile,
  readJson,
  readJsonl,
  rootOf,
  runBiome,
  runOxlint,
  scrub,
  scrubDeep,
  selectedRepos,
  setOf,
  shaOf,
  strictness,
  sum,
  tscBin,
  toolVersions,
  ts,
  tsconfigOptions,
  unwrap,
  writeBiomeRuleConfig,
  writeJson,
  writeJsonl,
  writeMirror,
  writeOxlintRuleConfig,
};
