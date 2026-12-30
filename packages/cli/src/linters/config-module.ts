import { parseModule } from "magicast";
import type { ASTNode } from "magicast";

import type { JsonValue } from "../data/types";
import { eolOf } from "../line-endings";

/**
 * Reads a generated JS/TS config module (oxlint.config.ts, eslint.config.mjs,
 * prettier.config.mjs, ...) into the pieces init regenerates and the pieces a
 * user added, so an update can rewrite the Ultracite-owned parts and carry
 * everything else over as written, comments included.
 */

type NodeOfType<T extends ASTNode["type"]> = Extract<ASTNode, { type: T }>;

export type ConfigObject = NodeOfType<"ObjectExpression">;

export type ConfigArray = NodeOfType<"ArrayExpression">;

export interface ImportSpecifierText {
  imported: string;
  local: string;
  text: string;
}

// The comments above a statement, with the line break after them, and the
// one at the end of its line, with the space before it.
interface StatementComments {
  leading: string;
  trailing: string;
}

export interface ModuleImport {
  comments: StatementComments;
  start: number;
  declarationEnd: number;
  end: number;
  defaultLocal: string | null;
  namedSpecifiers: ImportSpecifierText[];
  // The local name of an `import * as name` binding.
  namespaceLocal: string | null;
  source: string;
  // Where the string that names the module is, quotes included.
  sourceStart: number;
  sourceEnd: number;
  text: string;
  typeOnly: boolean;
}

// A string that names another module, and where it is, quotes included.
export interface ModuleSpecifier {
  start: number;
  end: number;
  value: string;
}

export interface ModuleStatement {
  comments: StatementComments;
  start: number;
  end: number;
  declaredNames: string[];
  initCallee: string | null;
  // The names its code reads (see readNames).
  names: string[];
  // The names each const it declares takes its value from (see
  // valueSources).
  sources: Map<string, string[]>;
  text: string;
}

export interface ConfigEntry {
  start: number;
  end: number;
  leading: string;
  comment: string | null;
  identifier: string | null;
  key: string | null;
  // The names its code reads (see readNames).
  names: string[];
  // The names it takes its value from (see valueSources).
  sources: string[];
  // The function an entry spreads the result of (`...scopePlaywright({})`).
  spreadCallee: string | null;
  spreadOf: string | null;
  text: string;
  value: ASTNode | null;
  valueText: string | null;
}

interface EntryList {
  danglingComments: string[];
  entries: ConfigEntry[];
}

export interface ConfigModule {
  object: ConfigObject | null;
  exportStart: number;
  // The comments above the export, and what a `satisfies` or `as` adds to the
  // config (`valueSuffix`) and to the call it's passed to (`callSuffix`).
  exportLeading: string;
  callSuffix: string;
  valueSuffix: string;
  // The comments above the first import, with the space after them.
  header: string;
  // The comments after the export, with the space before them.
  footer: string;
  callee: string | null;
  danglingComments: string[];
  entries: ConfigEntry[];
  imports: ModuleImport[];
  container: "arguments" | "array" | "object";
  statements: ModuleStatement[];
}

export type ParsedConfigModule =
  | { kind: "module"; module: ConfigModule }
  | { kind: "unparseable" }
  | { kind: "unrecognized" };

export interface RenderedEntry {
  comment: string | null;
  text: string;
}

const textOf = (source: string, node: ASTNode): string =>
  source.slice(node.start ?? 0, node.end ?? 0);

const startLine = (node: ASTNode): number => node.loc?.start.line ?? 0;

const endLine = (node: ASTNode): number => node.loc?.end.line ?? 0;

// Where a node's text starts once the comments above it (but below the
// previous sibling) are included.
const leadingStart = (node: ASTNode, afterLine: number): number =>
  node.leadingComments?.find(
    (comment) => (comment.loc?.start.line ?? 0) > afterLine
  )?.start ??
  node.start ??
  0;

// A `// comment` on the same line as the end of a node. Babel attaches a
// comment that follows a separator (`a: 1, // note`) to the next sibling, so
// that sibling's leading comments are checked too.
const findSameLineComment = (
  node: ASTNode,
  next: ASTNode | undefined
): NonNullable<ASTNode["trailingComments"]>[number] | undefined => {
  const line = endLine(node);

  const onLine = (comment: { loc?: { start: { line: number } } | null }) =>
    (comment.loc?.start.line ?? -1) === line;

  return (
    node.trailingComments?.find(onLine) ?? next?.leadingComments?.find(onLine)
  );
};

const sameLineComment = (
  source: string,
  node: ASTNode,
  next: ASTNode | undefined
): string | null => {
  const comment = findSameLineComment(node, next);

  return comment
    ? source.slice(comment.start ?? 0, comment.end ?? comment.start ?? 0)
    : null;
};

export const unwrapExpression = (node: ASTNode): ASTNode => {
  let current = node;

  while (
    current.type === "TSSatisfiesExpression" ||
    current.type === "TSAsExpression" ||
    current.type === "TSNonNullExpression" ||
    current.type === "ParenthesizedExpression"
  ) {
    current = current.expression;
  }

  return current;
};

export const propertyKey = (node: ASTNode): string | null => {
  if (node.type !== "ObjectProperty" && node.type !== "ObjectMethod") {
    return null;
  }

  if (node.computed) {
    return null;
  }

  if (node.key.type === "Identifier") {
    return node.key.name;
  }

  return node.key.type === "StringLiteral" ? node.key.value : null;
};

// The children of a node that name something rather than read a name: a
// property (`config.name`, `{ name: value }`, unless it's computed), a
// label, or a declaration's own name.
const nameKeys: Partial<Record<ASTNode["type"], readonly string[]>> = {
  BreakStatement: ["label"],
  ClassAccessorProperty: ["key"],
  ClassDeclaration: ["id"],
  ClassExpression: ["id"],
  ClassMethod: ["key"],
  ClassPrivateMethod: ["key"],
  ClassPrivateProperty: ["key"],
  ClassProperty: ["key"],
  ContinueStatement: ["label"],
  ExportSpecifier: ["exported"],
  FunctionDeclaration: ["id"],
  FunctionExpression: ["id"],
  LabeledStatement: ["label"],
  MemberExpression: ["property"],
  MetaProperty: ["meta", "property"],
  ObjectMethod: ["key"],
  ObjectProperty: ["key"],
  OptionalMemberExpression: ["property"],
  PrivateName: ["id"],
  TSDeclareFunction: ["id"],
  TSDeclareMethod: ["key"],
  TSEnumDeclaration: ["id"],
  TSEnumMember: ["id"],
  TSInterfaceDeclaration: ["id"],
  TSMethodSignature: ["key"],
  TSModuleDeclaration: ["id"],
  TSPropertySignature: ["key"],
  TSQualifiedName: ["right"],
  TSTypeAliasDeclaration: ["id"],
};

// The children of a node that declare names: parameters, a const's
// pattern, a caught error.
const bindingKeys: Partial<Record<ASTNode["type"], readonly string[]>> = {
  ArrowFunctionExpression: ["params"],
  CatchClause: ["param"],
  ClassMethod: ["params"],
  ClassPrivateMethod: ["params"],
  FunctionDeclaration: ["params"],
  FunctionExpression: ["params"],
  ObjectMethod: ["params"],
  TSDeclareFunction: ["params"],
  TSDeclareMethod: ["params"],
  VariableDeclarator: ["id"],
};

// Comments and source positions hang off nodes too, but aren't code.
const nonCodeKeys = new Set([
  "comments",
  "innerComments",
  "leadingComments",
  "loc",
  "trailingComments",
]);

const isNode = (value: unknown): value is ASTNode =>
  value !== null &&
  typeof value === "object" &&
  "type" in value &&
  typeof value.type === "string";

// Calls `visit` with each node directly under `node`.
const eachChild = (node: ASTNode, visit: (child: ASTNode) => void): void => {
  for (const [key, value] of Object.entries(node)) {
    if (nonCodeKeys.has(key)) {
      continue;
    }

    for (const child of Array.isArray(value) ? value : [value]) {
      if (isNode(child)) {
        visit(child);
      }
    }
  }
};

// The names a declaration's pattern binds: `a`, `{ a, b: [c] }`, `...rest`.
const patternNames = (node: ASTNode | null | undefined): string[] => {
  switch (node?.type) {
    case "Identifier": {
      return [node.name];
    }

    case "ObjectPattern": {
      return node.properties.flatMap((property) =>
        patternNames(
          property.type === "RestElement" ? property.argument : property.value
        )
      );
    }

    case "ArrayPattern": {
      return node.elements.flatMap(patternNames);
    }

    case "AssignmentPattern": {
      return patternNames(node.left);
    }

    case "RestElement": {
      return patternNames(node.argument);
    }

    case "TSParameterProperty": {
      return patternNames(node.parameter);
    }

    default: {
      return [];
    }
  }
};

// The names a list of statements declares for the block they're in.
const declaredIn = (statements: ASTNode[]): string[] =>
  statements.flatMap((statement) => {
    const declaration =
      statement.type === "ExportNamedDeclaration" ||
      statement.type === "ExportDefaultDeclaration"
        ? statement.declaration
        : statement;

    if (declaration?.type === "VariableDeclaration") {
      return declaration.declarations.flatMap((declarator) =>
        patternNames(declarator.id)
      );
    }

    if (
      (declaration?.type === "FunctionDeclaration" ||
        declaration?.type === "ClassDeclaration" ||
        declaration?.type === "TSEnumDeclaration") &&
      declaration.id
    ) {
      return [declaration.id.name];
    }

    return [];
  });

/**
 * The names a node declares for the code inside it. A `var` counts only in
 * the block it's written in, so a name is never taken for a local one that
 * isn't; at worst one is taken for an outer name.
 */
const scopeNames = (node: ASTNode): string[] => {
  switch (node.type) {
    case "ArrowFunctionExpression":
    case "ClassMethod":
    case "ClassPrivateMethod":
    case "ObjectMethod": {
      return node.params.flatMap(patternNames);
    }

    case "FunctionDeclaration":
    case "FunctionExpression": {
      return [
        ...node.params.flatMap(patternNames),
        ...(node.id ? [node.id.name] : []),
      ];
    }

    case "ClassDeclaration":
    case "ClassExpression": {
      return node.id ? [node.id.name] : [];
    }

    case "CatchClause": {
      return patternNames(node.param);
    }

    case "BlockStatement":
    case "Program":
    case "StaticBlock": {
      return declaredIn(node.body);
    }

    case "SwitchStatement": {
      return declaredIn(
        node.cases.flatMap((switchCase) => switchCase.consequent)
      );
    }

    case "ForStatement": {
      return node.init ? declaredIn([node.init]) : [];
    }

    case "ForInStatement":
    case "ForOfStatement": {
      return declaredIn([node.left]);
    }

    default: {
      return [];
    }
  }
};

interface PatternParts {
  // The patterns nested in it, which bind names too.
  patterns: ASTNode[];
  // What it reads: defaults, computed keys and types.
  reads: ASTNode[];
}

// The parts of a declaration's pattern, or null for a node that isn't one,
// such as `a.b` in `for (a.b of list)`.
const patternParts = (node: ASTNode): PatternParts | null => {
  const annotation =
    "typeAnnotation" in node && isNode(node.typeAnnotation)
      ? [node.typeAnnotation]
      : [];

  switch (node.type) {
    case "Identifier": {
      return { patterns: [], reads: annotation };
    }

    case "ObjectPattern": {
      return {
        patterns: node.properties.map((property) =>
          property.type === "RestElement" ? property.argument : property.value
        ),
        reads: [
          ...node.properties.flatMap((property) =>
            property.type === "ObjectProperty" && property.computed
              ? [property.key]
              : []
          ),
          ...annotation,
        ],
      };
    }

    case "ArrayPattern": {
      return {
        patterns: node.elements.flatMap((element) =>
          element ? [element] : []
        ),
        reads: annotation,
      };
    }

    case "AssignmentPattern": {
      return { patterns: [node.left], reads: [node.right, ...annotation] };
    }

    case "RestElement": {
      return { patterns: [node.argument], reads: annotation };
    }

    case "TSParameterProperty": {
      return { patterns: [node.parameter], reads: [] };
    }

    default: {
      return null;
    }
  }
};

/**
 * The names a node's code reads from outside it: not property keys or the
 * properties it reads off an object (`{ jsPlugins: [...fullPlugins.rules] }`
 * reads `fullPlugins` alone), not the names it declares itself (a const, a
 * parameter, and the uses of those), and not names in comments or strings.
 */
const readNames = (root: ASTNode): string[] => {
  const names = new Set<string>();

  const visit = (
    node: ASTNode,
    outer: ReadonlySet<string>,
    // A declaration's pattern, which binds names rather than reading them.
    binding = false
  ): void => {
    const parts = binding ? patternParts(node) : null;

    if (parts) {
      for (const pattern of parts.patterns) {
        visit(pattern, outer, true);
      }

      for (const read of parts.reads) {
        visit(read, outer);
      }

      return;
    }

    const declared = scopeNames(node);

    const local =
      declared.length > 0 ? new Set([...outer, ...declared]) : outer;

    if (node.type === "Identifier" && !local.has(node.name)) {
      names.add(node.name);
    }

    const skipped =
      "computed" in node && node.computed ? [] : (nameKeys[node.type] ?? []);

    const bindings = bindingKeys[node.type] ?? [];

    for (const [key, value] of Object.entries(node)) {
      if (nonCodeKeys.has(key) || skipped.includes(key)) {
        continue;
      }

      for (const child of Array.isArray(value) ? value : [value]) {
        if (isNode(child)) {
          visit(child, local, bindings.includes(key));
        }
      }
    }
  };

  visit(root, new Set());

  return [...names];
};

/**
 * The names whose whole value an expression takes: a name (`plugins`), a
 * namespace import's default export (`jp.default`), or what an object
 * literal spreads (`{ ...jsPlugins, rules }`). Reading a property off one,
 * as `{ rules: jsPlugins.rules }` does, doesn't take its value.
 */
const valueSources = (node: ASTNode | null | undefined): string[] => {
  const unwrapped = node ? unwrapExpression(node) : null;

  if (unwrapped?.type === "Identifier") {
    return [unwrapped.name];
  }

  if (unwrapped?.type === "ObjectExpression") {
    return unwrapped.properties.flatMap((property) =>
      property.type === "SpreadElement" ? valueSources(property.argument) : []
    );
  }

  if (
    unwrapped?.type === "MemberExpression" &&
    !unwrapped.computed &&
    unwrapped.object.type === "Identifier" &&
    unwrapped.property.type === "Identifier" &&
    unwrapped.property.name === "default"
  ) {
    return [`${unwrapped.object.name}.default`];
  }

  return [];
};

const readEntry = (
  source: string,
  node: ASTNode,
  afterLine: number,
  next: ASTNode | undefined
): ConfigEntry => {
  const unwrapped = unwrapExpression(node);
  const value = node.type === "ObjectProperty" ? node.value : null;
  const start = leadingStart(node, afterLine);

  return {
    start: node.start ?? start,
    end: node.end ?? start,
    leading: source.slice(start, node.start ?? start),
    comment: sameLineComment(source, node, next),
    identifier: unwrapped.type === "Identifier" ? unwrapped.name : null,
    key: propertyKey(node),
    names: readNames(node),
    sources: valueSources(node),
    spreadCallee:
      node.type === "SpreadElement" &&
      node.argument.type === "CallExpression" &&
      node.argument.callee.type === "Identifier"
        ? node.argument.callee.name
        : null,
    spreadOf:
      node.type === "SpreadElement" && node.argument.type === "Identifier"
        ? node.argument.name
        : null,
    text: source.slice(start, node.end ?? 0),
    value,
    valueText: value ? textOf(source, value) : null,
  };
};

const readEntries = (
  source: string,
  nodes: ASTNode[],
  containerLine: number
): EntryList => {
  const entries: ConfigEntry[] = [];
  let afterLine = containerLine;

  for (const [index, node] of nodes.entries()) {
    entries.push(readEntry(source, node, afterLine, nodes[index + 1]));
    afterLine = endLine(node);
  }

  const last = nodes.at(-1);

  const danglingComments =
    last?.trailingComments
      ?.filter((comment) => (comment.loc?.start.line ?? 0) > endLine(last))
      .map((comment) =>
        source.slice(comment.start ?? 0, comment.end ?? comment.start ?? 0)
      ) ?? [];

  return { danglingComments, entries };
};

type ContainerNode = NodeOfType<"ArrayExpression" | "ObjectExpression">;

const readContainer = (source: string, container: ContainerNode): EntryList => {
  const nodes: ASTNode[] =
    container.type === "ObjectExpression"
      ? container.properties
      : container.elements.filter((element) => element !== null);

  const result = readEntries(source, nodes, startLine(container));

  const innerComments =
    container.innerComments?.map((comment) =>
      source.slice(comment.start ?? 0, comment.end ?? comment.start ?? 0)
    ) ?? [];

  return {
    danglingComments: [...innerComments, ...result.danglingComments],
    entries: result.entries,
  };
};

type ConfigExport = Pick<
  ConfigModule,
  | "callee"
  | "callSuffix"
  | "container"
  | "danglingComments"
  | "entries"
  | "object"
  | "valueSuffix"
>;

// The ` satisfies Config` or ` as Config` after an expression, as written.
const typeSuffix = (source: string, node: ASTNode): string => {
  if (node.type === "ParenthesizedExpression") {
    return typeSuffix(source, node.expression);
  }

  if (node.type !== "TSSatisfiesExpression" && node.type !== "TSAsExpression") {
    return "";
  }

  const operator = node.type === "TSAsExpression" ? "as" : "satisfies";

  return `${typeSuffix(source, node.expression)} ${operator} ${textOf(source, node.typeAnnotation)}`;
};

const returnedExpression = (node: ASTNode): ASTNode => {
  if (
    node.type !== "ArrowFunctionExpression" &&
    node.type !== "FunctionExpression" &&
    node.type !== "FunctionDeclaration"
  ) {
    return node;
  }

  if (node.body.type !== "BlockStatement") {
    return unwrapExpression(node.body);
  }

  const [statement] = node.body.body;

  return node.body.body.length === 1 &&
    statement?.type === "ReturnStatement" &&
    statement.argument
    ? unwrapExpression(statement.argument)
    : node;
};

const readConfigExport = (
  source: string,
  declaration: ASTNode,
  readCallbacks: boolean
): ConfigExport | null => {
  const expression = unwrapExpression(declaration);
  const node = readCallbacks ? returnedExpression(expression) : expression;

  if (node.type === "ObjectExpression" || node.type === "ArrayExpression") {
    return {
      callee: null,
      callSuffix: "",
      valueSuffix: typeSuffix(source, declaration),
      object: node.type === "ObjectExpression" ? node : null,
      container: node.type === "ObjectExpression" ? "object" : "array",
      ...readContainer(source, node),
    };
  }

  if (node.type !== "CallExpression") {
    return null;
  }

  const callee = textOf(source, node.callee);
  const [onlyArgument] = node.arguments;

  const input =
    node.arguments.length === 1 && onlyArgument
      ? unwrapExpression(onlyArgument)
      : null;

  const argument = input && readCallbacks ? returnedExpression(input) : input;

  if (
    argument?.type === "ObjectExpression" ||
    argument?.type === "ArrayExpression"
  ) {
    return {
      callee,
      callSuffix: typeSuffix(source, declaration),
      valueSuffix: onlyArgument ? typeSuffix(source, onlyArgument) : "",
      object: argument.type === "ObjectExpression" ? argument : null,
      container: argument.type === "ObjectExpression" ? "object" : "array",
      ...readContainer(source, argument),
    };
  }

  return {
    callee,
    callSuffix: typeSuffix(source, declaration),
    valueSuffix: "",
    object: null,
    container: "arguments",
    ...readEntries(source, node.arguments, startLine(node)),
  };
};

const statementText = (
  source: string,
  node: ASTNode,
  afterLine: number,
  next: ASTNode | undefined
): string => {
  const comment = findSameLineComment(node, next);

  return source.slice(
    leadingStart(node, afterLine),
    comment?.end ?? node.end ?? 0
  );
};

const readStatementComments = (
  source: string,
  node: ASTNode,
  afterLine: number,
  next: ASTNode | undefined
): StatementComments => {
  const end = node.end ?? 0;

  return {
    leading: source.slice(leadingStart(node, afterLine), node.start ?? 0),
    trailing: source.slice(end, findSameLineComment(node, next)?.end ?? end),
  };
};

const readImport = (
  source: string,
  node: NodeOfType<"ImportDeclaration">,
  afterLine: number,
  next: ASTNode | undefined
): ModuleImport => {
  let defaultLocal: string | null = null;
  let namespaceLocal: string | null = null;
  const namedSpecifiers: ImportSpecifierText[] = [];

  for (const specifier of node.specifiers) {
    if (specifier.type === "ImportDefaultSpecifier") {
      defaultLocal = specifier.local.name;
    } else if (specifier.type === "ImportNamespaceSpecifier") {
      namespaceLocal = specifier.local.name;
    } else if (specifier.type === "ImportSpecifier") {
      namedSpecifiers.push({
        imported:
          specifier.imported.type === "Identifier"
            ? specifier.imported.name
            : specifier.imported.value,
        local: specifier.local.name,
        text: textOf(source, specifier),
      });
    }
  }

  return {
    comments: readStatementComments(source, node, afterLine, next),
    defaultLocal,
    start: node.start ?? 0,
    declarationEnd: node.end ?? 0,
    end: findSameLineComment(node, next)?.end ?? node.end ?? 0,
    namedSpecifiers,
    namespaceLocal,
    source: node.source.value,
    sourceEnd: node.source.end ?? 0,
    sourceStart: node.source.start ?? 0,
    text: statementText(source, node, afterLine, next),
    typeOnly: node.importKind === "type",
  };
};

const readStatement = (
  source: string,
  node: ASTNode,
  afterLine: number,
  next: ASTNode | undefined
): ModuleStatement => {
  const declaration =
    node.type === "ExportNamedDeclaration" ? node.declaration : node;

  const declarations =
    declaration?.type === "VariableDeclaration" ? declaration.declarations : [];

  const [first] = declarations;
  const init = first?.init ? unwrapExpression(first.init) : null;

  return {
    comments: readStatementComments(source, node, afterLine, next),
    declaredNames: declaredIn([node]),
    start: node.start ?? 0,
    end: node.end ?? 0,
    initCallee:
      declarations.length === 1 &&
      init?.type === "CallExpression" &&
      init.callee.type === "Identifier"
        ? init.callee.name
        : null,
    names: readNames(node),
    sources: new Map(
      declarations.flatMap((declarator): [string, string[]][] =>
        declarator.id.type === "Identifier"
          ? [[declarator.id.name, valueSources(declarator.init)]]
          : []
      )
    ),
    text: statementText(source, node, afterLine, next),
  };
};

// A line's indentation. `^` starts a line after each of the line breaks the
// parser splits the source on.
const INDENT_RE = /^[^\S\n\r\u2028\u2029]+/gmu;

// The indentation characters the parser doesn't count as one column.
const RESIZED_INDENT_RE = /[\t\v\f\uFEFF]/gu;

/**
 * A copy of the source in which every position the parser reports is also a
 * position in the source. recast, which magicast parses with, re-renders the
 * text before Babel reads it: it joins the lines with "\n", and writes each
 * line's indentation as spaces, a tab as up to four of them. A node's `start`
 * and `end` count through that text, so in a file with Windows line endings
 * or tabs they point somewhere else in the source.
 *
 * The copy keeps every other character where it is. A "\r\n" becomes "\n"
 * and a space, so the line still ends where it did and a `//` comment on it
 * doesn't take the "\r" in. Each indentation character recast would resize
 * becomes one space, which it leaves alone.
 */
const alignPositions = (source: string): string =>
  source
    .replaceAll("\r\n", "\n ")
    .replaceAll(INDENT_RE, (indent) =>
      indent.replaceAll(RESIZED_INDENT_RE, " ")
    );

/**
 * A module's parsed code, or null when it doesn't parse. `start` and `end` on
 * its nodes and comments are positions in `source`.
 */
export const parseProgram = (source: string): ASTNode | null => {
  try {
    return parseModule(alignPositions(source)).$ast;
  } catch {
    return null;
  }
};

/** Blank comment spans without changing source offsets or string literals. */
export const withoutModuleComments = (source: string): string => {
  const program = parseProgram(source);

  if (!program) {
    return source;
  }

  const text = source.split("");

  const visit = (node: ASTNode): void => {
    for (const comments of [
      node.leadingComments,
      node.innerComments,
      node.trailingComments,
    ]) {
      for (const { start, end } of comments ?? []) {
        text.fill(" ", start ?? 0, end ?? 0);
      }
    }

    eachChild(node, visit);
  };

  visit(program);

  return text.join("");
};

/**
 * Every string a config module's code holds: its string literals, import
 * sources and the text of its template literals. A comment isn't code, so a
 * name one mentions isn't among them. Null when the source doesn't parse as a
 * module, as an `.oxlintrc.json` doesn't.
 */
export const readModuleStrings = (source: string): string[] | null => {
  const program = parseProgram(source);

  if (!program) {
    return null;
  }

  const strings: string[] = [];

  const visit = (node: ASTNode): void => {
    if (node.type === "StringLiteral" || node.type === "DirectiveLiteral") {
      strings.push(node.value);
    } else if (node.type === "TemplateElement") {
      strings.push(node.value.cooked ?? node.value.raw);
    }

    eachChild(node, visit);
  };

  visit(program);

  return strings;
};

// What a node names another module with, for the nodes that name one.
const specifierOf = (node: ASTNode): ASTNode | null | undefined => {
  switch (node.type) {
    case "ExportAllDeclaration":
    case "ExportNamedDeclaration":
    case "ImportDeclaration": {
      return node.source;
    }

    case "TSImportType": {
      return node.argument;
    }

    case "CallExpression": {
      return node.callee.type === "Import" ? node.arguments[0] : null;
    }

    default: {
      return null;
    }
  }
};

/**
 * Every string a module names another one with: in its imports and
 * re-exports, in an `import()`, and in the `import("…")` of a type. A name
 * that is built rather than written out, in a template say, isn't among them.
 * Null when the source doesn't parse.
 */
export const readModuleSpecifiers = (
  source: string
): ModuleSpecifier[] | null => {
  const program = parseProgram(source);

  if (!program) {
    return null;
  }

  const specifiers: ModuleSpecifier[] = [];

  const visit = (node: ASTNode): void => {
    const specifier = specifierOf(node);

    if (specifier?.type === "StringLiteral") {
      specifiers.push({
        end: specifier.end ?? 0,
        start: specifier.start ?? 0,
        value: specifier.value,
      });
    }

    eachChild(node, visit);
  };

  visit(program);

  return specifiers;
};

/**
 * A module's import declarations, or null when the source doesn't parse.
 * Unlike parseConfigModule it asks nothing of the default export, so it reads
 * a config that builds its export in a way init can't rewrite.
 */
export const readModuleImports = (source: string): ModuleImport[] | null => {
  const program = parseProgram(source);

  if (program?.type !== "Program") {
    return null;
  }

  const imports: ModuleImport[] = [];
  let afterLine = 0;

  for (const [index, node] of program.body.entries()) {
    if (node.type === "ImportDeclaration") {
      imports.push(
        readImport(source, node, afterLine, program.body[index + 1])
      );
    }

    afterLine = endLine(node);
  }

  return imports;
};

// What a file opens with, such as a license or `// @ts-check`.
const readHeader = (source: string, first: ASTNode | undefined): string => {
  const header =
    first?.type === "ImportDeclaration"
      ? source.slice(0, first.start ?? 0)
      : "";

  return header.trim() === "" ? "" : header;
};

/**
 * The function a config is passed through when it isn't `defineConfig`. The
 * generated file calls `defineConfig`, so it would drop what that one does.
 */
export const findConfigWrapper = ({
  callee,
  imports,
}: ConfigModule): string | null => {
  const isDefineConfig =
    callee === null ||
    callee === "defineConfig" ||
    callee.endsWith(".defineConfig") ||
    imports.some(({ namedSpecifiers }) =>
      namedSpecifiers.some(
        ({ imported, local }) => imported === "defineConfig" && local === callee
      )
    );

  return isDefineConfig ? null : callee;
};

export const parseConfigModule = (
  source: string,
  { readCallbacks = false } = {}
): ParsedConfigModule => {
  const program = parseProgram(source);

  if (program?.type !== "Program") {
    return { kind: "unparseable" };
  }

  const imports: ModuleImport[] = [];
  const statements: ModuleStatement[] = [];
  let configExport: ConfigExport | null = null;
  let exportStart = 0;
  let exportLeading = "";
  let afterLine = 0;

  for (const [index, node] of program.body.entries()) {
    const next = program.body[index + 1];

    if (node.type === "ImportDeclaration") {
      imports.push(readImport(source, node, afterLine, next));
    } else if (node.type === "ExportDefaultDeclaration") {
      configExport = readConfigExport(source, node.declaration, readCallbacks);
      exportStart = node.start ?? 0;
      exportLeading = source.slice(leadingStart(node, afterLine), exportStart);
    } else {
      statements.push(readStatement(source, node, afterLine, next));
    }

    afterLine = endLine(node);
  }

  if (!configExport) {
    return { kind: "unrecognized" };
  }

  const last = program.body.at(-1);

  return {
    kind: "module",
    module: {
      ...configExport,
      footer:
        last?.type === "ExportDefaultDeclaration"
          ? source.slice(last.end ?? source.length).trimEnd()
          : "",
      exportStart,
      exportLeading,
      header: readHeader(source, program.body[0]),
      imports,
      statements,
    },
  };
};

/** The comments of a config outside the object or array it exports. */
export type ConfigComments = Pick<
  ConfigModule,
  "footer" | "header" | "imports" | "statements"
>;

export const noComments: ConfigComments = {
  footer: "",
  header: "",
  imports: [],
  statements: [],
};

/**
 * Puts a config's comments back in the file regenerated from it: its header
 * on top, the ones on an import or a const the new file still has, and the
 * ones after the export. What is carried over as written brings the comments
 * on it along.
 */
export const restoreComments = (
  { footer, header, imports, statements }: ConfigComments,
  config: string
): string => {
  const parsed = parseConfigModule(config);
  const regenerated = parsed.kind === "module" ? parsed.module : noComments;

  const carried = [
    ...imports.map((item, index) => ({
      // The header is what's above the first import.
      comments:
        header !== "" && index === 0
          ? { ...item.comments, leading: "" }
          : item.comments,
      target: regenerated.imports.find(
        ({ source, typeOnly }) =>
          source === item.source && typeOnly === item.typeOnly
      ),
    })),
    ...statements.map((item) => ({
      comments: item.comments,
      target: regenerated.statements.find(
        ({ declaredNames }) =>
          declaredNames.length > 0 &&
          declaredNames.join(",") === item.declaredNames.join(",")
      ),
    })),
  ];

  const edits = carried.flatMap(({ comments, target }): TextEdit[] => {
    if (!target) {
      return [];
    }

    const end = "declarationEnd" in target ? target.declarationEnd : target.end;

    return [
      ...(comments.leading && !target.comments.leading
        ? [{ end: target.start, start: target.start, text: comments.leading }]
        : []),
      ...(comments.trailing && !target.comments.trailing
        ? [{ end, start: end, text: comments.trailing }]
        : []),
    ];
  });

  // The first import takes the header along when it's carried over as
  // written, and the new file can put another import ahead of it.
  const movedHeader = regenerated.imports.flatMap(
    ({ comments, start }): TextEdit[] =>
      header !== "" && comments.leading === header.trimStart()
        ? [{ end: start, start: start - comments.leading.length, text: "" }]
        : []
  );

  const commented = `${header}${applyTextEdits(config, [...movedHeader, ...edits])}`;

  return footer === "" ? commented : `${commented.trimEnd()}${footer}\n`;
};

const DEFAULT_EXPORT_NAME_RE = /^export\s+default\s+(?<name>[\w$]+)\s*;?\s*$/mu;

/**
 * Whether a config init can't regenerate is still built on Ultracite's: one
 * that imports a module starting with `source` and holds its export in a
 * const, say. It's the project's own work, so it's left alone rather than
 * replaced. One that only passes the import on has nothing to lose.
 */
export const buildsOnUltracite = (
  contents: string,
  source: string
): boolean => {
  const imports = (readModuleImports(contents) ?? []).filter(
    (moduleImport) =>
      !moduleImport.typeOnly && moduleImport.source.startsWith(source)
  );

  const exported = DEFAULT_EXPORT_NAME_RE.exec(contents)?.groups?.name;

  return (
    imports.length > 0 &&
    !imports.some(({ defaultLocal }) => defaultLocal === exported)
  );
};

export const objectExpression = (node: ASTNode | null): ConfigObject | null => {
  const unwrapped = node ? unwrapExpression(node) : null;

  return unwrapped?.type === "ObjectExpression" ? unwrapped : null;
};

export const objectEntries = (source: string, node: ConfigObject): EntryList =>
  readContainer(source, node);

// The node of a value that is an array literal, or null.
export const arrayExpression = (node: ASTNode | null): ConfigArray | null => {
  const unwrapped = node ? unwrapExpression(node) : null;

  return unwrapped?.type === "ArrayExpression" ? unwrapped : null;
};

// The text of a node that is an identifier, or null.
export const identifierName = (node: ASTNode | null): string | null => {
  const unwrapped = node ? unwrapExpression(node) : null;

  return unwrapped?.type === "Identifier" ? unwrapped.name : null;
};

// The elements of an array literal, as entries.
export const arrayEntries = (
  source: string,
  node: ASTNode | null
): ConfigEntry[] | null => {
  const unwrapped = node ? unwrapExpression(node) : null;

  if (unwrapped?.type !== "ArrayExpression") {
    return null;
  }

  return readContainer(source, unwrapped).entries;
};

// The comments below an array literal's last element.
export const arrayDanglingComments = (
  source: string,
  node: ASTNode | null
): string[] => {
  const array = arrayExpression(node);

  return array ? readContainer(source, array).danglingComments : [];
};

// String literal values of an array literal, or null when any element is not
// a plain string.
export const stringArrayValues = (node: ASTNode | null): string[] | null => {
  const unwrapped = node ? unwrapExpression(node) : null;

  if (unwrapped?.type !== "ArrayExpression") {
    return null;
  }

  const values: string[] = [];

  for (const element of unwrapped.elements) {
    if (element?.type !== "StringLiteral") {
      return null;
    }

    values.push(element.value);
  }

  return values;
};

/**
 * Whether an `ignorePatterns` entry is a plain list the project wrote without
 * Ultracite's patterns. One that names node_modules is taken for a complete
 * list of the project's own, and any other kind of value can't be told.
 */
export const isOwnIgnoreList = ({ value }: ConfigEntry): boolean => {
  const patterns = stringArrayValues(value);

  return (
    patterns !== null &&
    !patterns.some((pattern) => pattern.includes("node_modules"))
  );
};

export const renderEntries = (
  entries: RenderedEntry[],
  danglingComments: string[] = [],
  indent = "  "
): string =>
  [
    ...entries.map(
      ({ comment, text }) =>
        `${indent}${text.trimStart()},${comment ? ` ${comment}` : ""}`
    ),
    ...danglingComments.map((comment) => `${indent}${comment}`),
  ].join("\n");

/** The width Prettier and Oxfmt wrap lines at. */
export const PRINT_WIDTH = 80;

/**
 * A `key: ["a", "b"]` property the way Prettier and Oxfmt print it: on one
 * line when it fits, trailing comma included, and an item per line otherwise.
 */
export const renderStringArray = (
  key: string,
  values: readonly string[],
  indent = "  "
): string => {
  const items = values.map((value) => JSON.stringify(value));
  const inline = `${key}: [${items.join(", ")}]`;

  return `${indent}${inline},`.length <= PRINT_WIDTH
    ? inline
    : `${key}: [\n${items.map((item) => `${indent}  ${item},`).join("\n")}\n${indent}]`;
};

export const renderImport = (
  source: string,
  specifiers: string[],
  defaultLocal: string | null = null
): string => {
  const named = specifiers.length > 0 ? `{ ${specifiers.join(", ")} }` : "";
  const clause = [defaultLocal, named].filter(Boolean).join(", ");

  return `import ${clause} from "${source}";`;
};

const renderNamespaceImport = (source: string, local: string): string =>
  `import * as ${local} from "${source}";`;

interface SplitProviderImport {
  aliases: ImportSpecifierText[];
  own: ImportSpecifierText[];
}

/**
 * The names a config imports from its provider's module, or from
 * ultracite/bun: the ones it gives defineConfig, which follow the provider,
 * and the tool's own. ultracite/bun exports defineConfig and nothing else.
 */
export const splitProviderImport = (
  { namedSpecifiers, source }: ModuleImport,
  bunModule: string
): SplitProviderImport => {
  const named = namedSpecifiers.filter(({ local }) => local !== "defineConfig");

  const isAlias = ({ imported }: ImportSpecifierText): boolean =>
    source === bunModule || imported === "defineConfig";

  return {
    aliases: named.filter(isAlias),
    own: named.filter((specifier) => !isAlias(specifier)),
  };
};

interface ProviderImports {
  // The specifiers that name defineConfig.
  defineConfig?: string[];
  // The names bound to the module defineConfig comes from as a whole.
  namespaces?: string[];
  // The tool's own names, which stay on its import.
  own?: string[];
  ownNamespaces?: string[];
}

/** The imports of defineConfig from `provider`, and of the rest from `tool`. */
export const renderProviderImports = (
  provider: string,
  tool: string,
  {
    defineConfig = ["defineConfig"],
    namespaces = [],
    own = [],
    ownNamespaces = [],
  }: ProviderImports = {}
): string[] => {
  const shared = provider === tool;

  return [
    ...(shared || own.length > 0
      ? [renderImport(tool, shared ? [...defineConfig, ...own] : own)]
      : []),
    ...ownNamespaces.map((local) => renderNamespaceImport(tool, local)),
    ...(shared ? [] : [renderImport(provider, defineConfig)]),
    ...namespaces.map((local) => renderNamespaceImport(provider, local)),
  ];
};

const IDENTIFIER_KEY_RE = /^[A-Za-z_$][\w$]*$/u;

const renderKey = (key: string): string =>
  IDENTIFIER_KEY_RE.test(key) ? key : JSON.stringify(key);

// A JSON value as JS source nested one level inside an object literal.
export const renderJsonValue = (value: JsonValue, indent = "  "): string =>
  JSON.stringify(value, null, 2).replaceAll("\n", `\n${indent}`);

export const renderJsonProperty = (
  key: string,
  value: JsonValue,
  indent = "  "
): RenderedEntry => ({
  comment: null,
  text: `${renderKey(key)}: ${renderJsonValue(value, indent)}`,
});

const WHITESPACE_RE = /\s/gu;

/** Code with its whitespace out, to compare it however it's formatted. */
export const compact = (text: string | null): string =>
  (text ?? "").replaceAll(WHITESPACE_RE, "");

/** A stretch of a file and the text to put in its place. */
export interface TextEdit {
  end: number;
  start: number;
  text: string;
}

/**
 * `source` with each edit made where it stands, in the file's own line
 * endings. The last one in the file goes first, so the positions before it
 * still hold. Searching for the text to replace instead could land on the
 * same words in a comment or a string further up.
 */
export const applyTextEdits = (
  source: string,
  edits: readonly TextEdit[]
): string => {
  const eol = eolOf(source);

  return edits
    .toSorted((left, right) => right.start - left.start || right.end - left.end)
    .reduce(
      (text, { start, end, text: replacement }) =>
        text.slice(0, start) +
        replacement.replaceAll(/\r?\n/gu, eol) +
        text.slice(end),
      source
    );
};
