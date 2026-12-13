// Type aliases against interfaces, and method signatures against function-typed properties, in
// the TypeScript that coding agents added in AIDev pull requests (hao-li/AIDev on Hugging Face,
// the AIDev-pop tables). Reads the rows that scripts/aidev/tvi_pull.py and filenames_prs.py
// pulled (tvi-sample.jsonl, tvi-prs.jsonl), from the pull's output directory, which isn't
// committed, and writes results/type-vs-interface/aidev/summary.json: aggregates only, no rows.
//
// How a declaration is found in a patch: each hunk's "after" text (context and added lines) and
// "before" text (context and removed lines) is rebuilt and parsed with the TypeScript compiler
// API (error-tolerant). Every TypeAliasDeclaration and InterfaceDeclaration in the after text is
// new (all its lines added), existing (all context) or modified (mixed); every one in the before
// text existed before the commit. A new declaration whose name the same file had before the
// commit is a rewrite (or a conversion, between interface and object-literal alias), and one whose
// name and kind another file of the commit lost is a move; both are counted apart from the new
// ones. Members (method signatures, function-typed properties) are found the same way in every
// interface and type literal, nested anywhere; those in inline type literals (a parameter's or a
// cast's type) are counted apart. When a hunk starts inside a declaration, git's hunk heading (by
// default the nearest line above the hunk that starts with a letter, `_` or `$`) often names it
// (`export interface Props {`): the heading is put back on top of the hunk when that leaves fewer
// parse errors, so the members added to an existing interface are seen too. selfTest() checks the
// classifier on hand-written hunks every run, and the run stops if one fails.
//
// Following local style: the existing declarations (members) of a file are the ones in the before
// text of its sampled patch plus the hunk headings; a repository's are those of all its sampled
// files. A scope has a clear convention with at least two existing interfaces or object-literal
// aliases (methods or function properties) of which at least 80% are one kind. Declarations and
// members that a sampled commit of the same repository adds as new are left out of the evidence,
// so that an agent's earlier commit isn't taken for the repository's style.
//
// Also writes tvi-new-decls.jsonl (the new declarations' PR, file and name) to the pull's
// directory for tvi_finaldiff.py, and reads its tvi-finaldiff.jsonl when it's there.
//
// Set aside: rows whose patch is missing or truncated, merge commits (their patch is against the
// first parent, so it carries the base branch's work), node_modules, vendored and build output,
// generated files (by name, by directory, by a generated-file banner, Supabase's database types),
// and declaration files (.d.ts, counted apart). Rows are deduplicated on (sha, filename); a commit
// in several PRs takes the agent of the first.
//
// Usage: AIDEV_OUT=<the pull's output directory> node research/corpus/scripts/tvi-aidev.cjs
//        (or --aidev <dir>); --self-test runs the classifier check alone.
"use strict";

const {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} = require("node:fs");
const { homedir, tmpdir } = require("node:os");
const { join, resolve } = require("node:path");

const ROOT = resolve(__dirname, "..", "..", "..");
const ts = require(join(ROOT, "packages", "cli", "node_modules", "typescript"));

const args = process.argv.slice(2);
const argValue = (name) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? undefined : args[i + 1];
};
const OUT = join(__dirname, "..", "results", "type-vs-interface", "aidev");

// ── helpers ────────────────────────────────────────────────────────────
const readJsonl = (file) =>
  existsSync(file)
    ? readFileSync(file, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l))
    : [];
const readJson = (file) =>
  existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
const countBy = (xs, f) => {
  const m = {};
  for (const x of xs) {
    const k = f(x);
    if (k !== undefined && k !== null) {
      m[k] = (m[k] ?? 0) + 1;
    }
  }
  return Object.fromEntries(Object.entries(m).sort((a, b) => b[1] - a[1]));
};
const share = (n, d) => (d ? Math.round((1000 * n) / d) / 10 : null);
const groupBy = (xs, f) => {
  const m = new Map();
  for (const x of xs) {
    const k = f(x);
    if (!m.has(k)) {
      m.set(k, []);
    }
    m.get(k).push(x);
  }
  return m;
};
// the share of `pred` among items, with each group (file, repository) weighing 1
const weightedShare = (items, keyOf, pred) => {
  const groups = groupBy(items, keyOf);
  let total = 0;
  for (const members of groups.values()) {
    total += members.filter(pred).length / members.length;
  }
  return share(total, groups.size);
};
const scrubPaths = (() => {
  const paths = [];
  for (const p of [process.env.AIDEV_OUT, tmpdir(), "/private/tmp", "/tmp"]) {
    if (p && existsSync(p)) {
      paths.push(realpathSync(p), p);
    }
  }
  const sorted = [...new Set(paths)].sort((a, b) => b.length - a.length);
  const scrub = (s) => {
    let out = s;
    for (const p of sorted) {
      out = out.split(p).join("<tmp>");
    }
    return out.split(ROOT).join("<repo>").split(homedir()).join("<home>");
  };
  const deep = (v) => {
    if (typeof v === "string") {
      return scrub(v);
    }
    if (Array.isArray(v)) {
      return v.map(deep);
    }
    if (v && typeof v === "object") {
      return Object.fromEntries(
        Object.entries(v).map(([k, x]) => [k, deep(x)])
      );
    }
    return v;
  };
  return deep;
})();

// ── set aside (the filenames topic's lists, plus content checks) ───────
const VENDOR_DIRS = new Set([
  "vendor",
  "vendored",
  "compiled",
  "bundles",
  "polyfills",
  "dist",
  "build-output",
  "build",
  "out",
]);
const GENERATED_NAME = /(?:\.gen\.|\.generated\.|\.auto\.|^routeTree\.gen\.)/;
const GENERATED_DIRS = new Set([
  "_generated",
  "generated",
  "__generated__",
  "auto-generated",
  "codegen",
]);
const DECLARATION = /\.d\.[cm]?tsx?$|\.d\.[\w-]+\.ts$/i;
const TS_FILE = /\.(?:ts|tsx|mts|cts)$/i;
const GENERATED_BANNER =
  /@generated|auto-?generated|do not edit|this file (?:is|was) (?:automatically )?generated|code generated by/i;
const MERGE = /^Merge\b/;

const setAside = (row) => {
  const parts = row.filename.split("/");
  const base = parts.at(-1);
  const dirs = parts.slice(0, -1);
  if (!TS_FILE.test(base)) {
    return "not TypeScript";
  }
  if (dirs.includes("node_modules")) {
    return "node_modules";
  }
  if (dirs.some((d) => VENDOR_DIRS.has(d))) {
    return "vendored or build output";
  }
  if (GENERATED_NAME.test(base) || dirs.some((d) => GENERATED_DIRS.has(d))) {
    return "generated (name or directory)";
  }
  const added = row.patch
    .split("\n")
    .filter((l) => l.startsWith("+"))
    .slice(0, 12)
    .join("\n");
  if (GENERATED_BANNER.test(added)) {
    return "generated (banner)";
  }
  if (
    /^\+\s*Tables: \{/m.test(row.patch) &&
    /^\+\s*Views: \{/m.test(row.patch)
  ) {
    return "generated (Supabase database types)";
  }
  return null;
};

// ── the classifier ─────────────────────────────────────────────────────
const HUNK = /^@@ -\d+(?:,\d+)? \+\d+(?:,\d+)? @@ ?(.*)$/;
const HEADING_OPENER =
  /^(?:export\s+)?(?:declare\s+)?(?:interface\s+[\w$]+[^{]*|type\s+[\w$]+(?:<.*>)?\s*=\s*)\{\s*$/;

const parsePatch = (patch) => {
  const hunks = [];
  let cur = null;
  for (const raw of patch.split("\n")) {
    const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    const h = HUNK.exec(line);
    if (h) {
      cur = { heading: h[1] ?? "", lines: [] };
      hunks.push(cur);
      continue;
    }
    if (!cur || line.startsWith("\\")) {
      continue;
    }
    const c = line[0];
    if (c === "+") {
      cur.lines.push(["added", line.slice(1)]);
    } else if (c === "-") {
      cur.lines.push(["removed", line.slice(1)]);
    } else {
      cur.lines.push(["context", line.slice(1)]);
    }
  }
  return hunks;
};

const unwrap = (t) => {
  let n = t;
  while (n && ts.isParenthesizedTypeNode(n)) {
    n = n.type;
  }
  return n;
};

const aliasKind = (type) => {
  const t = unwrap(type);
  if (!t) {
    return "other";
  }
  if (ts.isTypeLiteralNode(t)) {
    return "object literal";
  }
  if (ts.isIntersectionTypeNode(t)) {
    const parts = t.types.map(unwrap);
    if (parts.some((p) => ts.isTypeLiteralNode(p))) {
      return parts.every(
        (p) =>
          ts.isTypeLiteralNode(p) ||
          ts.isTypeReferenceNode(p) ||
          ts.isExpressionWithTypeArguments(p)
      )
        ? "named types & object literal"
        : "other intersection with an object literal";
    }
    return "intersection without an object literal";
  }
  if (ts.isUnionTypeNode(t)) {
    return t.types.map(unwrap).some((p) => ts.isTypeLiteralNode(p))
      ? "union with an object literal"
      : "union";
  }
  if (ts.isFunctionTypeNode(t) || ts.isConstructorTypeNode(t)) {
    return "function";
  }
  if (ts.isMappedTypeNode(t)) {
    return "mapped";
  }
  if (ts.isConditionalTypeNode(t)) {
    return "conditional";
  }
  if (ts.isTypeReferenceNode(t)) {
    return "named type or utility type";
  }
  if (ts.isTupleTypeNode(t) || ts.isArrayTypeNode(t)) {
    return "array or tuple";
  }
  if (
    ts.isTypeQueryNode(t) ||
    ts.isTypeOperatorNode(t) ||
    ts.isIndexedAccessTypeNode(t)
  ) {
    return "typeof, keyof or indexed access";
  }
  if (
    ts.isLiteralTypeNode(t) ||
    ts.isTemplateLiteralTypeNode(t) ||
    (t.kind >= ts.SyntaxKind.FirstKeyword &&
      t.kind <= ts.SyntaxKind.LastKeyword)
  ) {
    return "primitive or literal";
  }
  return "other";
};

const memberKind = (m) => {
  if (ts.isMethodSignature(m)) {
    return "method";
  }
  if (ts.isPropertySignature(m) && m.type) {
    const t = unwrap(m.type);
    if (ts.isFunctionTypeNode(t) || ts.isConstructorTypeNode(t)) {
      return "function property";
    }
    if (
      ts.isUnionTypeNode(t) &&
      t.types.map(unwrap).some((p) => ts.isFunctionTypeNode(p))
    ) {
      return "property typed as a union with a function";
    }
    return "other property";
  }
  if (ts.isCallSignatureDeclaration(m)) {
    return "call signature";
  }
  if (ts.isConstructSignatureDeclaration(m)) {
    return "construct signature";
  }
  return "other member";
};

const parse = (lines, tsx) => {
  const text = lines.map((l) => l[1]).join("\n");
  const sf = ts.createSourceFile(
    tsx ? "hunk.tsx" : "hunk.ts",
    text,
    ts.ScriptTarget.Latest,
    true,
    tsx ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  );
  return { sf, errors: sf.parseDiagnostics.length };
};

// one side of one hunk: lines are [kind, text], kind context | added | removed | heading
const analyseSide = (lines, tsx) => {
  const { sf } = parse(lines, tsx);
  const errs = sf.parseDiagnostics.map((d) => d.start);
  const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line;
  const statusOf = (node) => {
    const start = node.getStart(sf);
    const a = lineOf(start);
    const b = lineOf(Math.max(start, node.end - 1));
    const kinds = new Set();
    for (let i = a; i <= b; i++) {
      kinds.add(lines[i][0] === "heading" ? "context" : lines[i][0]);
    }
    const incomplete = errs.some((p) => p >= start && p <= node.end);
    if (kinds.size === 1) {
      return { incomplete, status: [...kinds][0] };
    }
    return { incomplete, status: "mixed" };
  };
  const decls = [];
  const members = [];
  const visit = (node, inDecl) => {
    let here = inDecl;
    if (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) {
      const s = statusOf(node);
      const kind = ts.isInterfaceDeclaration(node)
        ? "interface"
        : aliasKind(node.type);
      decls.push({
        exported: Boolean(
          node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
        ),
        extends: ts.isInterfaceDeclaration(node)
          ? Boolean(node.heritageClauses?.length)
          : undefined,
        generic: Boolean(node.typeParameters?.length),
        incomplete: s.incomplete,
        kind,
        name: node.name.text,
        status: s.status,
      });
      here = here ?? { kind, name: node.name.text, status: s.status };
    }
    if (ts.isInterfaceDeclaration(node) || ts.isTypeLiteralNode(node)) {
      const container = ts.isInterfaceDeclaration(node)
        ? "interface"
        : inDecl || ts.isTypeAliasDeclaration(node.parent)
          ? "type literal in a declaration"
          : "inline type literal";
      const methodNames = node.members
        .filter((m) => ts.isMethodSignature(m))
        .map((m) => m.name.getText(sf));
      const containerStatus = statusOf(node).status;
      for (const m of node.members) {
        const kind = memberKind(m);
        if (kind === "other property" || kind === "other member") {
          continue;
        }
        const s = statusOf(m);
        const name = m.name ? m.name.getText(sf) : null;
        members.push({
          container,
          containerStatus,
          declName: ts.isInterfaceDeclaration(node)
            ? node.name.text
            : (inDecl?.name ?? null),
          kind,
          name,
          optional: Boolean(m.questionToken),
          overloaded:
            kind === "method" &&
            methodNames.filter((n) => n === name).length > 1,
          status: s.status,
        });
      }
    }
    ts.forEachChild(node, (c) => visit(c, here));
  };
  visit(sf, undefined);
  return { decls, members };
};

const sideLines = (hunk, side) =>
  hunk.lines.filter(([k]) => k === "context" || k === side);

// a hunk's sides, with the heading put back on top when that leaves fewer parse errors
const withHeading = (hunk, side, tsx) => {
  const lines = sideLines(hunk, side);
  if (!HEADING_OPENER.test(hunk.heading.trim())) {
    return { lines, usedHeading: false };
  }
  const plain = parse(lines, tsx).errors;
  if (plain === 0) {
    return { lines, usedHeading: false };
  }
  const prefixed = [["heading", hunk.heading], ...lines];
  return parse(prefixed, tsx).errors < plain
    ? { lines: prefixed, usedHeading: true }
    : { lines, usedHeading: false };
};

const HEADING_DECL =
  /^(?:export\s+)?(?:declare\s+)?(?:(interface)\s+([\w$]+)|type\s+([\w$]+)(?:<.*>)?\s*=\s*(\{)?)/;

const analysePatch = (patch, tsx) => {
  const after = { decls: [], members: [] };
  const before = { decls: [], members: [] };
  const headings = [];
  let headingsUsed = 0;
  for (const hunk of parsePatch(patch)) {
    const h = HEADING_DECL.exec(hunk.heading.trim());
    if (h) {
      headings.push({
        kind: h[1] ? "interface" : h[4] ? "object literal" : "other alias",
        name: h[2] ?? h[3],
      });
    }
    for (const [side, acc] of [
      ["added", after],
      ["removed", before],
    ]) {
      const { lines, usedHeading } = withHeading(hunk, side, tsx);
      headingsUsed += usedHeading ? 1 : 0;
      if (lines.length === 0) {
        continue;
      }
      const r = analyseSide(lines, tsx);
      acc.decls.push(...r.decls);
      acc.members.push(...r.members);
    }
  }
  return { after, before, headings, headingsUsed };
};

// ── self-test on hand-written hunks ────────────────────────────────────
const selfTest = () => {
  const cases = [
    {
      name: "new interface and new object-literal alias; existing alias in context",
      patch: [
        "@@ -1,4 +1,12 @@",
        " type Old = {",
        "   a: string;",
        " };",
        " ",
        "+export interface Props {",
        "+  onClick(e: Event): void;",
        "+  onHover: (e: Event) => void;",
        "+  onMaybe?(): void;",
        "+}",
        "+type State<T> = ({ value: T });",
        "+type Both = Base & { extra: number };",
        "+type U = 'a' | 'b';",
      ].join("\n"),
      expect: (r) => {
        const n = r.after.decls.filter((d) => d.status === "added");
        const e = r.before.decls;
        return (
          n.length === 4 &&
          n.find((d) => d.name === "Props").kind === "interface" &&
          n.find((d) => d.name === "State").kind === "object literal" &&
          n.find((d) => d.name === "Both").kind ===
            "named types & object literal" &&
          n.find((d) => d.name === "U").kind === "union" &&
          e.length === 1 &&
          e[0].kind === "object literal" &&
          r.after.members.filter(
            (m) => m.status === "added" && m.kind === "method"
          ).length === 2 &&
          r.after.members.filter(
            (m) => m.status === "added" && m.kind === "function property"
          ).length === 1 &&
          r.after.members.some(
            (m) => m.kind === "method" && m.optional && m.status === "added"
          )
        );
      },
    },
    {
      name: "modified interface (one member added) is mixed, the member is new",
      patch: [
        "@@ -1,3 +1,4 @@",
        " interface A {",
        "   x: number;",
        "+  y(): void;",
        " }",
      ].join("\n"),
      expect: (r) =>
        r.after.decls.length === 1 &&
        r.after.decls[0].status === "mixed" &&
        r.after.members.filter((m) => m.status === "added").length === 1 &&
        r.after.members[0].kind === "method" &&
        r.before.decls[0].kind === "interface",
    },
    {
      name: "hunk starting inside an existing interface: the heading puts it back",
      patch: [
        "@@ -10,3 +10,4 @@ export interface Service {",
        "   get(id: string): Item;",
        "+  list: () => Item[];",
        " }",
        " ",
      ].join("\n"),
      expect: (r) =>
        r.headingsUsed === 2 &&
        r.after.members.filter(
          (m) => m.status === "added" && m.kind === "function property"
        ).length === 1 &&
        r.before.members.filter((m) => m.kind === "method").length === 1 &&
        r.headings[0].kind === "interface",
    },
    {
      name: "heading of a closed declaration above the hunk is not put back",
      patch: [
        "@@ -20,2 +20,3 @@ type Done = {",
        " const a = 1;",
        "+const b = 2;",
        " export {};",
      ].join("\n"),
      expect: (r) =>
        r.headingsUsed === 0 &&
        r.after.decls.length === 0 &&
        r.headings[0].kind === "object literal",
    },
    {
      name: "converted alias to interface: removed alias, added interface; overloads",
      patch: [
        "@@ -1,3 +1,4 @@",
        "-type Api = {",
        "-  call: () => void;",
        "-};",
        "+interface Api {",
        "+  call(): void;",
        "+  call(x: number): void;",
        "+}",
      ].join("\n"),
      expect: (r) =>
        r.before.decls[0].kind === "object literal" &&
        r.before.decls[0].status === "removed" &&
        r.after.decls[0].kind === "interface" &&
        r.after.decls[0].status === "added" &&
        r.after.members.filter((m) => m.overloaded).length === 2 &&
        r.before.members[0].kind === "function property",
    },
    {
      name: "nested type literal in a new interface; inline type literal in a function",
      patch: [
        "@@ -0,0 +1,6 @@",
        "+export interface Opts {",
        "+  nested: { cb(): void; fn: (a: number) => string };",
        "+}",
        "+export function f(o: { run(): void }) {",
        "+  return o;",
        "+}",
      ].join("\n"),
      expect: (r) => {
        const m = r.after.members.filter((x) => x.status === "added");
        return (
          m.filter((x) => x.container === "type literal in a declaration")
            .length === 2 &&
          m.filter((x) => x.container === "inline type literal").length === 1
        );
      },
    },
    {
      name: "tsx: generic arrow and JSX don't break the parse",
      tsx: true,
      patch: [
        "@@ -0,0 +1,5 @@",
        "+type Props = { title: string; onClose?: () => void };",
        "+export const C = ({ title }: Props) => <h1>{title}</h1>;",
        "+interface Row<T> extends Base {",
        "+  render(row: T): JSX.Element;",
        "+}",
      ].join("\n"),
      expect: (r) => {
        const n = r.after.decls.filter((d) => d.status === "added");
        return (
          n.length === 2 &&
          n[0].kind === "object literal" &&
          n[1].kind === "interface" &&
          n[1].generic &&
          n[1].extends &&
          r.after.members.some(
            (m) => m.kind === "function property" && m.optional
          )
        );
      },
    },
  ];
  const results = cases.map((c) => {
    let ok = false;
    try {
      ok = Boolean(c.expect(analysePatch(c.patch, Boolean(c.tsx))));
    } catch {
      ok = false;
    }
    return { name: c.name, ok };
  });
  const failed = results.filter((r) => !r.ok);
  if (failed.length) {
    throw new Error(
      `self-test failed: ${failed.map((f) => f.name).join("; ")}`
    );
  }
  return {
    cases: results.map((r) => r.name),
    passed: results.length,
  };
};

// ── the pull ───────────────────────────────────────────────────────────
const AGENT = {
  Claude_Code: "Claude Code",
  Copilot: "Copilot",
  Cursor: "Cursor",
  Devin: "Devin",
  Google_Jules: "Jules",
  OpenAI_Codex: "Codex",
};
const AGENT_ACCOUNT = new Map([
  ["claude", "Claude Code"],
  ["copilot", "Copilot"],
  ["copilot-swe-agent[bot]", "Copilot"],
  ["cursor agent", "Cursor"],
  ["cursoragent", "Cursor"],
  ["devin-ai-integration[bot]", "Devin"],
  ["google-labs-jules[bot]", "Jules"],
]);
const OBJECT_KINDS = new Set(["interface", "object literal"]);
const FN_KINDS = new Set(["method", "function property"]);
const MIN_EXISTING = 2;
const CLEAR = 0.8;

const memberClass = (m) => {
  if (m.kind === "method") {
    if (m.overloaded) {
      return "method (overloaded)";
    }
    return m.optional ? "method (optional)" : "method";
  }
  if (m.kind === "function property") {
    return m.optional ? "function property (optional)" : "function property";
  }
  return m.kind;
};

// a line-level cross-check of the parser on the real rows: how many declaration lines a regular
// expression finds among the added lines that the parser also finds (as new or modified), and
// how many of the parser's new declarations the expression confirms
const DECL_LINE =
  /^\+\s*(?:export\s+)?(?:declare\s+)?(?:default\s+)?(?:(interface)\s+([\w$]+)|type\s+([\w$]+)[^=]*=)/;
const crossCheck = (patch, row, acc) => {
  const found = new Set();
  for (const line of patch.split("\n")) {
    const m = DECL_LINE.exec(line);
    if (m) {
      found.add(m[1] ? `interface ${m[2]}` : `type ${m[3]}`);
    }
  }
  const key = (d) =>
    `${d.kind === "interface" ? "interface" : "type"} ${d.name}`;
  const parsed = new Set(
    row.after.decls.filter((d) => d.status !== "context").map(key)
  );
  acc.regexLines += found.size;
  acc.regexFoundByParser += [...found].filter((k) => parsed.has(k)).length;
  const fresh = row.after.decls.filter((d) => d.status === "added");
  acc.parserNew += fresh.length;
  acc.parserNewConfirmed += fresh.filter((d) => found.has(key(d))).length;
};

const load = (dir) => {
  const read = (name) => readJsonl(join(dir, name));
  const raw = read("tvi-sample.jsonl");
  const prs = new Map();
  for (const p of read("tvi-prs.jsonl")) {
    if (!(p.missing && prs.has(p.id))) {
      prs.set(p.id, p);
    }
  }
  const byKey = new Map();
  for (const r of raw) {
    const key = `${r.sha}\u0000${r.filename}`;
    const prev = byKey.get(key);
    if (prev) {
      prev.prIds.push(r.pr_id);
    } else {
      byKey.set(key, { ...r, prIds: [r.pr_id] });
    }
  }
  const unique = [...byKey.values()];
  const steps = {
    rowsPulled: raw.length,
    uniqueRows: unique.length,
    duplicateRows: raw.length - unique.length,
    patch: countBy(unique, (r) => r.patchState),
  };
  const withPatch = unique.filter((r) => r.patchState === "ok");
  const merges = withPatch.filter((r) => MERGE.test(r.messageFirstLine ?? ""));
  steps.mergeCommits = {
    commits: new Set(merges.map((r) => r.sha)).size,
    rows: merges.length,
  };
  const aside = {};
  const cross = {
    parserNew: 0,
    parserNewConfirmed: 0,
    regexFoundByParser: 0,
    regexLines: 0,
  };
  const rows = [];
  const dts = [];
  let noPr = 0;
  for (const r of withPatch) {
    if (MERGE.test(r.messageFirstLine ?? "")) {
      continue;
    }
    const why = setAside(r);
    if (why) {
      aside[why] = (aside[why] ?? 0) + 1;
      continue;
    }
    const pr = prs.get(r.prIds[0]);
    if (!pr || pr.missing) {
      noPr++;
      continue;
    }
    const ext = r.filename.split(".").at(-1).toLowerCase();
    const account = AGENT_ACCOUNT.get((r.author ?? "").toLowerCase());
    const row = {
      agent: AGENT[pr.agent] ?? pr.agent,
      attributed: Boolean(account) || r.signatures.length > 0,
      ext,
      fileStatus: r.status,
      filename: r.filename,
      merged: Boolean(pr.merged_at),
      number: pr.number,
      pr: pr.id,
      repo:
        pr.repo_url?.replace("https://api.github.com/repos/", "") ??
        `pr:${pr.id}`,
      sha: r.sha,
      ...analysePatch(r.patch, ext === "tsx"),
    };
    (DECLARATION.test(r.filename) ? dts : rows).push(row);
    if (!DECLARATION.test(r.filename)) {
      crossCheck(r.patch, row, cross);
    }
  }
  steps.classifierCrossCheck = {
    method:
      "added lines that start (after whitespace) with an optional export, declare or default and then `interface Name` or `type Name ... =`, matched by a regular expression, against the parser's declarations in the after text",
    ...cross,
    regexFoundByParserShare: share(cross.regexFoundByParser, cross.regexLines),
    parserNewConfirmedShare: share(cross.parserNewConfirmed, cross.parserNew),
  };
  steps.setAside = aside;
  steps.noPullRequestRow = noPr;
  steps.declarationFiles = dts.length;
  steps.kept = rows.length;
  steps.headingsPutBack = rows.reduce((s, r) => s + r.headingsUsed, 0);
  return { dts, prs, rows, steps };
};

// marks rewrites, moves and conversions, and builds the existing-style evidence
const annotate = (rows) => {
  const removedBySha = new Map();
  const newByPr = new Map();
  for (const r of rows) {
    for (const d of r.before.decls) {
      if (d.status === "removed") {
        if (!removedBySha.has(r.sha)) {
          removedBySha.set(r.sha, new Set());
        }
        removedBySha.get(r.sha).add(`${d.name}|${d.kind}`);
      }
    }
    for (const d of r.after.decls) {
      if (d.status === "added") {
        if (!newByPr.has(r.pr)) {
          newByPr.set(r.pr, new Set());
        }
        newByPr.get(r.pr).add(`${r.filename}|${d.name}`);
      }
    }
  }
  for (const r of rows) {
    const beforeNames = new Map(r.before.decls.map((d) => [d.name, d.kind]));
    const moved = removedBySha.get(r.sha) ?? new Set();
    r.newDecls = [];
    r.conversions = [];
    r.rewritten = 0;
    r.moved = 0;
    const skip = new Set();
    for (const d of r.after.decls) {
      if (d.status !== "added") {
        continue;
      }
      if (beforeNames.has(d.name)) {
        const was = beforeNames.get(d.name);
        if (
          was !== d.kind &&
          OBJECT_KINDS.has(was) &&
          OBJECT_KINDS.has(d.kind)
        ) {
          r.conversions.push(`${was} -> ${d.kind}`);
        } else {
          r.rewritten++;
        }
        skip.add(d.name);
        continue;
      }
      if (moved.has(`${d.name}|${d.kind}`)) {
        r.moved++;
        skip.add(d.name);
        continue;
      }
      r.newDecls.push(d);
    }
    for (const d of r.after.decls) {
      if (
        d.status === "mixed" &&
        beforeNames.has(d.name) &&
        beforeNames.get(d.name) !== d.kind &&
        OBJECT_KINDS.has(beforeNames.get(d.name)) &&
        OBJECT_KINDS.has(d.kind)
      ) {
        r.conversions.push(
          `${beforeNames.get(d.name)} -> ${d.kind} (in place)`
        );
      }
    }
    r.newMembers = r.after.members.filter(
      (m) => m.status === "added" && !(m.declName && skip.has(m.declName))
    );
    // existing declarations and members in this file, before the commit
    const seen = new Set();
    r.existingDecls = [];
    for (const d of [...r.before.decls, ...r.headings]) {
      if (!seen.has(d.name)) {
        seen.add(d.name);
        r.existingDecls.push({ kind: d.kind, name: d.name });
      }
    }
    r.existingMembers = r.before.members.filter(
      (m) => FN_KINDS.has(m.kind) && m.container !== "inline type literal"
    );
    r.ownNew = newByPr.get(r.pr) ?? new Set();
  }
  // repository evidence: every sampled file's existing declarations and members, deduplicated
  // (on file and name), leaving out those that a sampled commit in the repository adds as new
  const repoEvidence = new Map();
  for (const [repo, list] of groupBy(rows, (r) => r.repo)) {
    const decls = new Map();
    const members = new Map();
    const prsHere = new Set(list.map((r) => r.pr));
    const ownNew = new Set();
    const ownNewMembers = new Set();
    for (const r of list) {
      for (const k of r.ownNew) {
        ownNew.add(k);
      }
      for (const m of r.newMembers) {
        ownNewMembers.add(`${r.filename}|${m.declName}|${m.name}`);
      }
    }
    for (const r of list) {
      for (const d of r.existingDecls) {
        const k = `${r.filename}|${d.name}`;
        if (!ownNew.has(k)) {
          decls.set(k, { key: k, kind: d.kind });
        }
      }
      for (const m of r.existingMembers) {
        const k = `${r.filename}|${m.declName}|${m.name}`;
        if (!ownNewMembers.has(k)) {
          members.set(k, m);
        }
      }
    }
    repoEvidence.set(repo, {
      decls: [...decls.values()],
      members: [...members.values()],
      ownNew,
      ownNewMembers,
      prs: prsHere.size,
    });
  }
  return repoEvidence;
};

const convention = (kinds, a, b) => {
  const na = kinds.filter((k) => k === a).length;
  const nb = kinds.filter((k) => k === b).length;
  const n = na + nb;
  if (n === 0) {
    return { n, style: "no existing declarations" };
  }
  if (n < MIN_EXISTING) {
    return { n, style: "one existing declaration" };
  }
  if (na / n >= CLEAR) {
    return { n, style: a };
  }
  if (nb / n >= CLEAR) {
    return { n, style: b };
  }
  return { n, style: "mixed (no 80% majority)" };
};

const styleTable = (items) => {
  // items: { kind, file: convention, repo: convention, agent, repoName, fileKey }
  const table = (scopeOf) => {
    const out = {};
    for (const it of items) {
      const c = scopeOf(it);
      const k = c.style;
      out[k] ??= {
        new: 0,
        follows: 0,
        differs: 0,
        files: new Set(),
        repos: new Set(),
      };
      out[k].new++;
      if (k === it.a || k === it.b) {
        if (it.kind === k) {
          out[k].follows++;
        } else {
          out[k].differs++;
        }
      }
      out[k].files.add(it.fileKey);
      out[k].repos.add(it.repoName);
    }
    for (const v of Object.values(out)) {
      v.files = v.files.size;
      v.repos = v.repos.size;
      v.followShare =
        v.follows + v.differs ? share(v.follows, v.follows + v.differs) : null;
    }
    return out;
  };
  const nearest = (it) =>
    [it.a, it.b].includes(it.file.style) ? it.file : it.repo;
  const clear = items.filter((it) => [it.a, it.b].includes(nearest(it).style));
  return {
    sameFile: table((it) => it.file),
    sameRepository: table((it) => it.repo),
    nearestClearConvention: table(nearest),
    withClearConvention: {
      new: clear.length,
      follows: clear.filter((it) => it.kind === nearest(it).style).length,
      followShare: share(
        clear.filter((it) => it.kind === nearest(it).style).length,
        clear.length
      ),
      followSharePerRepo: weightedShare(
        clear,
        (it) => it.repoName,
        (it) => it.kind === nearest(it).style
      ),
      repos: new Set(clear.map((it) => it.repoName)).size,
    },
    byAgent: Object.fromEntries(
      [...groupBy(clear, (it) => it.agent)]
        .sort((x, y) => y[1].length - x[1].length)
        .map(([agent, list]) => [
          agent,
          {
            new: list.length,
            follows: list.filter((it) => it.kind === nearest(it).style).length,
            followShare: share(
              list.filter((it) => it.kind === nearest(it).style).length,
              list.length
            ),
            repos: new Set(list.map((it) => it.repoName)).size,
          },
        ])
    ),
  };
};

// the share of the items that come from the repository with the most of them
const largestShare = (items) => {
  const counts = Object.values(countBy(items, (i) => i.r.repo));
  return share(counts[0] ?? 0, items.length);
};

const block = (rows, repoEvidence, { style = false } = {}) => {
  const decls = rows.flatMap((r) => r.newDecls.map((d) => ({ ...d, r })));
  const complete = decls.filter((d) => !d.incomplete);
  const objects = complete.filter((d) => OBJECT_KINDS.has(d.kind));
  const isInterface = (d) => d.kind === "interface";
  const members = rows.flatMap((r) => r.newMembers.map((m) => ({ ...m, r })));
  // methods against function properties in declared types: interfaces and the type literals
  // inside type aliases and interfaces; inline type literals (a parameter's or a cast's type)
  // are counted apart
  const fn = members.filter(
    (m) => FN_KINDS.has(m.kind) && m.container !== "inline type literal"
  );
  const isMethod = (m) => m.kind === "method";
  const out = {
    rows: rows.length,
    commits: new Set(rows.map((r) => r.sha)).size,
    prs: new Set(rows.map((r) => r.pr)).size,
    repos: new Set(rows.map((r) => r.repo)).size,
    fileStatus: countBy(rows, (r) => r.fileStatus),
    declarations: {
      newByKind: countBy(complete, (d) => d.kind),
      newIncomplete: decls.length - complete.length,
      modifiedByKind: countBy(
        rows.flatMap((r) => r.after.decls.filter((d) => d.status === "mixed")),
        (d) => d.kind
      ),
      rewrittenSameName: rows.reduce((s, r) => s + r.rewritten, 0),
      movedFromAnotherFile: rows.reduce((s, r) => s + r.moved, 0),
      conversions: countBy(
        rows.flatMap((r) => r.conversions),
        (c) => c
      ),
    },
    objectTypes: {
      interface: objects.filter(isInterface).length,
      objectLiteralAlias: objects.length - objects.filter(isInterface).length,
      interfaceShare: share(objects.filter(isInterface).length, objects.length),
      interfaceSharePerFile: weightedShare(
        objects,
        (d) => `${d.r.sha}|${d.r.filename}`,
        isInterface
      ),
      interfaceSharePerRepo: weightedShare(
        objects,
        (d) => d.r.repo,
        isInterface
      ),
      files: new Set(objects.map((d) => `${d.r.sha}|${d.r.filename}`)).size,
      repos: new Set(objects.map((d) => d.r.repo)).size,
      largestRepoShare: largestShare(objects),
      exported: countBy(
        objects.filter((d) => d.exported),
        (d) => d.kind
      ),
      generic: countBy(
        objects.filter((d) => d.generic),
        (d) => d.kind
      ),
      interfacesWithExtends: objects.filter((d) => d.extends).length,
      namedTypesAndObjectLiteral: complete.filter(
        (d) => d.kind === "named types & object literal"
      ).length,
      byFileStatus: Object.fromEntries(
        [...groupBy(objects, (d) => d.r.fileStatus)].map(([k, list]) => [
          k,
          {
            interface: list.filter(isInterface).length,
            objectLiteralAlias: list.filter((d) => !isInterface(d)).length,
            interfaceShare: share(list.filter(isInterface).length, list.length),
          },
        ])
      ),
      byExtension: Object.fromEntries(
        [...groupBy(objects, (d) => d.r.ext)].map(([k, list]) => [
          k,
          {
            interface: list.filter(isInterface).length,
            objectLiteralAlias: list.filter((d) => !isInterface(d)).length,
            interfaceShare: share(list.filter(isInterface).length, list.length),
          },
        ])
      ),
    },
    members: {
      newByClass: countBy(members, memberClass),
      byContainer: Object.fromEntries(
        [...groupBy(members, (m) => m.container)].map(([k, list]) => [
          k,
          countBy(list, memberClass),
        ])
      ),
      method: fn.filter(isMethod).length,
      functionProperty: fn.length - fn.filter(isMethod).length,
      methodShare: share(fn.filter(isMethod).length, fn.length),
      methodSharePlainOnly: share(
        fn.filter((m) => isMethod(m) && !m.optional && !m.overloaded).length,
        fn.filter((m) => !m.optional && !m.overloaded).length
      ),
      methodSharePerRepo: weightedShare(fn, (m) => m.r.repo, isMethod),
      repos: new Set(fn.map((m) => m.r.repo)).size,
      largestRepoShare: largestShare(fn),
      inNewContainers: countBy(
        fn.filter((m) => m.containerStatus === "added"),
        (m) => m.kind
      ),
      inExistingContainers: countBy(
        fn.filter((m) => m.containerStatus !== "added"),
        (m) => m.kind
      ),
    },
  };
  out.byAgent = {};
  if (rows.some((r) => r.agent !== rows[0].agent)) {
    for (const [agent, list] of [...groupBy(rows, (r) => r.agent)].sort(
      (a, b) => b[1].length - a[1].length
    )) {
      const sub = block(list, repoEvidence);
      out.byAgent[agent] = {
        rows: sub.rows,
        prs: sub.prs,
        repos: sub.repos,
        objectTypes: {
          interface: sub.objectTypes.interface,
          objectLiteralAlias: sub.objectTypes.objectLiteralAlias,
          interfaceShare: sub.objectTypes.interfaceShare,
          interfaceSharePerFile: sub.objectTypes.interfaceSharePerFile,
          interfaceSharePerRepo: sub.objectTypes.interfaceSharePerRepo,
          repos: sub.objectTypes.repos,
          largestRepoShare: sub.objectTypes.largestRepoShare,
          namedTypesAndObjectLiteral:
            sub.objectTypes.namedTypesAndObjectLiteral,
        },
        otherNewAliases: Object.fromEntries(
          Object.entries(sub.declarations.newByKind).filter(
            ([k]) => !OBJECT_KINDS.has(k)
          )
        ),
        members: {
          newByClass: sub.members.newByClass,
          method: sub.members.method,
          functionProperty: sub.members.functionProperty,
          methodShare: sub.members.methodShare,
          methodSharePerRepo: sub.members.methodSharePerRepo,
          repos: sub.members.repos,
          largestRepoShare: sub.members.largestRepoShare,
        },
      };
    }
  }
  if (style) {
    const declItems = objects.map((d) => ({
      a: "interface",
      agent: d.r.agent,
      b: "object literal",
      file: convention(
        d.r.existingDecls
          .filter(
            (e) =>
              !repoEvidence
                .get(d.r.repo)
                .ownNew.has(`${d.r.filename}|${e.name}`)
          )
          .map((e) => e.kind),
        "interface",
        "object literal"
      ),
      fileKey: `${d.r.sha}|${d.r.filename}`,
      kind: d.kind,
      repo: convention(
        repoEvidence.get(d.r.repo).decls.map((e) => e.kind),
        "interface",
        "object literal"
      ),
      repoName: d.r.repo,
    }));
    const memberItems = fn.map((m) => ({
      a: "method",
      agent: m.r.agent,
      b: "function property",
      file: convention(
        m.r.existingMembers
          .filter(
            (e) =>
              !repoEvidence
                .get(m.r.repo)
                .ownNewMembers.has(`${m.r.filename}|${e.declName}|${e.name}`)
          )
          .map((e) => e.kind),
        "method",
        "function property"
      ),
      fileKey: `${m.r.sha}|${m.r.filename}`,
      kind: m.kind,
      repo: convention(
        repoEvidence.get(m.r.repo).members.map((e) => e.kind),
        "method",
        "function property"
      ),
      repoName: m.r.repo,
    }));
    out.followsLocalStyle = {
      definition: `existing = declarations (members) in the before text of the sampled patches: context and removed lines, plus the hunk headings; a scope has a clear convention when it has at least ${MIN_EXISTING} existing interface or object-literal alias declarations (methods or function properties) and at least ${CLEAR * 100}% are one kind; nearest = the file's convention when it has one, otherwise the repository's`,
      objectTypes: styleTable(declItems),
      members: styleTable(memberItems),
    };
  }
  return out;
};

const dtsBlock = (rows) => {
  const decls = rows.flatMap((r) =>
    r.after.decls.filter((d) => d.status === "added" && !d.incomplete)
  );
  const objects = decls.filter((d) => OBJECT_KINDS.has(d.kind));
  const members = rows.flatMap((r) =>
    r.after.members.filter((m) => m.status === "added" && FN_KINDS.has(m.kind))
  );
  return {
    rows: rows.length,
    repos: new Set(rows.map((r) => r.repo)).size,
    newByKind: countBy(decls, (d) => d.kind),
    interfaceShare: share(
      objects.filter((d) => d.kind === "interface").length,
      objects.length
    ),
    members: countBy(members, memberClass),
    methodShare: share(
      members.filter((m) => m.kind === "method").length,
      members.length
    ),
  };
};

// the optional final-diff check (tvi_finaldiff.py): is each new declaration in a checked PR still
// added in that PR's final diff on GitHub?
const DECIDED = new Set([
  "added in the final diff",
  "file in the final diff, declaration not added there",
  "file not in the final diff",
]);
const finalDiffCheck = (rows, dir, repoEvidence) => {
  const checked = new Map(
    readJsonl(join(dir, "tvi-finaldiff.jsonl")).map((p) => [p.pr, p])
  );
  if (checked.size === 0) {
    return null;
  }
  const items = [];
  for (const r of rows) {
    const p = checked.get(r.pr);
    if (!p) {
      continue;
    }
    for (const d of r.newDecls) {
      if (d.incomplete || !OBJECT_KINDS.has(d.kind)) {
        continue;
      }
      const keyword = d.kind === "interface" ? "interface" : "type";
      let verdict;
      if (p.error) {
        verdict = "no final-diff list";
      } else if (p.files[r.filename]) {
        const f = p.files[r.filename];
        if (f.decls.some(([k, n]) => k === keyword && n === d.name)) {
          verdict = "added in the final diff";
        } else if (f.patch) {
          verdict = "file in the final diff, declaration not added there";
        } else {
          verdict = "file in the final diff without a patch";
        }
      } else {
        verdict = p.capped
          ? "not in a capped list"
          : "file not in the final diff";
      }
      items.push({ agent: r.agent, d, r, kind: d.kind, repo: r.repo, verdict });
    }
  }
  const kept = items.filter((i) => i.verdict === "added in the final diff");
  // style following again, for the declarations confirmed in the final diff, with every
  // declaration that a checked PR of the same repository adds (in its final diff) taken out of
  // the evidence: an earlier commit's work can sit in a later commit's context lines
  const addedBy = new Map();
  for (const p of checked.values()) {
    for (const [filename, f] of Object.entries(p.files ?? {})) {
      for (const [, n] of f.decls) {
        const k = `${p.repo}|${filename}|${n}`;
        addedBy.set(k, true);
      }
    }
  }
  const notOwn = (repo, key) => !addedBy.has(`${repo}|${key}`);
  const styleItems = kept.map((i) => ({
    a: "interface",
    agent: i.agent,
    b: "object literal",
    file: convention(
      i.r.existingDecls
        .filter((e) => notOwn(i.r.repo, `${i.r.filename}|${e.name}`))
        .map((e) => e.kind),
      "interface",
      "object literal"
    ),
    fileKey: `${i.r.sha}|${i.r.filename}`,
    kind: i.kind,
    repo: convention(
      repoEvidence
        .get(i.r.repo)
        .decls.filter((e) => notOwn(i.r.repo, e.key))
        .map((e) => e.kind),
      "interface",
      "object literal"
    ),
    repoName: i.r.repo,
  }));
  const isInterface = (i) => i.kind === "interface";
  return {
    method: `PRs chosen by sha256('20261213:<pr id>') in the first ${[...new Set([...checked.values()].map((p) => (p.fraction ?? 0.12) * 100))].join(", ")}% of the hash range; GET repos/<repo>/pulls/<number>/files through read-only gh, at most 5 pages of 100 files; a declaration counts as in the final diff when an added line of the same file declares the same name with the same keyword`,
    checkedOn: [
      ...new Set([...checked.values()].map((p) => p.at.slice(0, 10))),
    ].sort(),
    prsChecked: checked.size,
    prsWithErrors: [...checked.values()].filter((p) => p.error).length,
    declarations: items.length,
    verdicts: countBy(items, (i) => i.verdict),
    addedInFinalDiffShare: share(kept.length, items.length),
    // leaving out the declarations the check can't decide (no list, a capped list, no patch)
    addedInFinalDiffShareOfDecided: share(
      kept.length,
      items.filter((i) => DECIDED.has(i.verdict)).length
    ),
    interfaceShareAmongChecked: share(
      items.filter(isInterface).length,
      items.length
    ),
    interfaceShareInFinalDiff: share(
      kept.filter(isInterface).length,
      kept.length
    ),
    followsLocalStyleWithoutThePrsOwnDeclarations: styleTable(styleItems),
    byAgent: Object.fromEntries(
      [...groupBy(items, (i) => i.agent)].map(([a, list]) => [
        a,
        {
          declarations: list.length,
          addedInFinalDiff: list.filter(
            (i) => i.verdict === "added in the final diff"
          ).length,
          verdicts: countBy(list, (i) => i.verdict),
          repos: new Set(list.map((i) => i.repo)).size,
        },
      ])
    ),
  };
};

const main = () => {
  const test = selfTest();
  if (args.includes("--self-test")) {
    console.log(test);
    return;
  }
  const dir = argValue("aidev") ?? process.env.AIDEV_OUT;
  if (!dir || !existsSync(join(dir, "tvi-sample.jsonl"))) {
    throw new Error(
      "give the AIDev pull's output directory with --aidev <dir> or AIDEV_OUT"
    );
  }
  const design = readJson(join(dir, "tvi-design.json"));
  const counts = readJson(join(dir, "tvi-counts.json"));
  const windows = readJsonl(join(dir, "tvi-windows.jsonl"));
  const pullLog = readJson(join(dir, "log-tvi-pull.json"));
  const prLog = readJson(join(dir, "log-tvi-prs.json"));
  const { rows, dts, prs, steps } = load(dir);
  const repoEvidence = annotate(rows);
  // the new declarations, for tvi_finaldiff.py; written to the pull's directory, not the repo
  writeFileSync(
    join(dir, "tvi-new-decls.jsonl"),
    rows
      .flatMap((r) =>
        r.newDecls
          .filter((d) => !d.incomplete && OBJECT_KINDS.has(d.kind))
          .map((d) =>
            JSON.stringify({
              filename: r.filename,
              kind: d.kind,
              name: d.name,
              number: r.number,
              pr: r.pr,
              repo: r.repo,
            })
          )
      )
      .map((l) => `${l}\n`)
      .join("")
  );
  const complete = windows.filter((w) => w.complete);
  const revisions = [
    ...new Set(
      [...windows.map((w) => w.revision), counts.typescript.revision].filter(
        Boolean
      )
    ),
  ];
  const summary = {
    dataset: {
      name: "hao-li/AIDev",
      config: "pr_commit_details and pull_request (AIDev-pop), split train",
      endpoint: "https://datasets-server.huggingface.co/filter",
      revision: revisions,
      pulled: [...new Set(windows.map((w) => w.at.slice(0, 10)))].sort(),
      typescriptRows: counts.typescript.num_rows_total,
      typescriptRowsMatchingPattern: counts.pattern.num_rows_total,
      pattern: counts.pattern.where,
    },
    design: {
      seed: design.seed,
      unit: design.unit,
      method: design.method,
      whereTemplate: design.whereTemplate,
      targetRows: design.targetRows,
      windowsPlanned: design.windows,
      windowsFetched: windows.length,
      windowsComplete: complete.length,
      windowsIncomplete: windows.length - complete.length,
      windowsNotReached:
        design.windows - new Set(windows.map((w) => w.prefix)).size,
      extensions: design.extensions ?? [],
      rowsInCompleteWindows: complete.reduce((s, w) => s + w.num_rows_total, 0),
      bytes: complete.reduce((s, w) => s + w.bytes, 0),
      retries: pullLog?.retries ?? null,
    },
    pullRequests: {
      fetched: [...prs.values()].filter((p) => !p.missing).length,
      missing: [...prs.values()].filter((p) => p.missing).length,
      retries: prLog?.retries ?? null,
      runs: prLog?.runs ?? null,
    },
    steps,
    classifierSelfTest: test,
    agentLabels: AGENT,
    attribution:
      "agentAttributed: the commit's author is an agent account (claude, Copilot, copilot-swe-agent[bot], devin-ai-integration[bot], cursoragent, google-labs-jules[bot]) or its message has an agent's co-author trailer or a 'Generated with Claude Code' line; other commits in an agent PR may still be the agent's (Codex commits under the user's name) or a person's",
    all: block(rows, repoEvidence, { style: true }),
    agentAttributed: block(
      rows.filter((r) => r.attributed),
      repoEvidence,
      { style: true }
    ),
    mergedPrs: block(
      rows.filter((r) => r.merged),
      repoEvidence,
      { style: true }
    ),
    finalDiffCheck: finalDiffCheck(rows, dir, repoEvidence),
    declarationFiles: dtsBlock(dts),
    attributedByAgent: Object.fromEntries(
      [...groupBy(rows, (r) => r.agent)].map(([a, list]) => [
        a,
        {
          rows: list.length,
          attributed: list.filter((r) => r.attributed).length,
        },
      ])
    ),
    generated: new Date().toISOString().slice(0, 10),
    typescript: ts.version,
  };
  mkdirSync(OUT, { recursive: true });
  writeFileSync(
    join(OUT, "summary.json"),
    `${JSON.stringify(scrubPaths(summary), null, 2)}\n`
  );
  const a = summary.all;
  console.log(
    `rows ${steps.rowsPulled} -> kept ${steps.kept}; object types: interface ${a.objectTypes.interface}, alias ${a.objectTypes.objectLiteralAlias} (${a.objectTypes.interfaceShare}% interface, per repo ${a.objectTypes.interfaceSharePerRepo}%); members: method ${a.members.method}, function property ${a.members.functionProperty} (${a.members.methodShare}% method)`
  );
};

main();
