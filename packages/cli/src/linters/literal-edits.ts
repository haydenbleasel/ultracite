import {
  applyTextEdits,
  arrayExpression,
  compact,
  objectExpression,
} from "./config-module";
import type {
  ConfigEntry,
  ConfigObject,
  RenderedEntry,
  TextEdit,
} from "./config-module";

export const replace = (
  node: { start?: number | null; end?: number | null },
  text: string
): TextEdit => ({
  end: node.end ?? 0,
  start: node.start ?? 0,
  text,
});

export const insert = (start: number, text: string): TextEdit => ({
  end: start,
  start,
  text,
});

const leadingSpace = (text: string): string => /^[\t ]*/u.exec(text)?.[0] ?? "";

interface Span {
  end?: number | null;
  start?: number | null;
}

// Writes entries ahead of what an object or array literal already holds, the
// way it is written: on its one line, or one per line at the indentation of
// its first entry. `pad` is the space inside the brackets of a one-line
// literal, which an object has and an array doesn't.
const prependEntries = (
  source: string,
  container: Span,
  firstEntry: Span | undefined,
  properties: string[],
  pad: string
): TextEdit[] => {
  if (properties.length === 0) {
    return [];
  }

  const start = (container.start ?? 0) + 1;
  const existing = source.slice(start, (container.end ?? start) - 1);
  const space = leadingSpace(existing).length;
  const content = existing.slice(space);

  if (
    !existing.includes("\n") &&
    properties.every((property) => !property.includes("\n"))
  ) {
    return [
      {
        start,
        end: start + space,
        text: `${pad}${properties.join(", ")}${content ? ", " : pad}`,
      },
    ];
  }

  const outerIndent = leadingSpace(
    source.slice(source.lastIndexOf("\n", start) + 1)
  );

  const first = firstEntry?.start ?? start;
  const lineStart = source.lastIndexOf("\n", first) + 1;

  const indent =
    lineStart > start
      ? leadingSpace(source.slice(lineStart))
      : outerIndent + (outerIndent.includes("\t") ? "\t" : "  ");

  const nextIndent = content ? indent : outerIndent;
  const suffix = /^\r?\n/u.test(content) ? "" : `\n${nextIndent}`;

  return [
    {
      start,
      end: start + space,
      text: `\n${indent}${properties.join(`,\n${indent}`)},${suffix}`,
    },
  ];
};

export const prepend = (
  source: string,
  object: ConfigObject,
  properties: string[]
): TextEdit[] =>
  prependEntries(source, object, object.properties[0], properties, " ");

type LiteralKind = "array" | "object";

// `shared`, or `shared.ignores`.
const PLAIN_NAME_RE = /^[\w$]+(?:\.[\w$]+)*$/u;

/**
 * Puts a spread of Ultracite's value ahead of the list or object the project
 * already wrote for the same key, so the project's entries are added to
 * Ultracite's and still win, as init does when it migrates an .oxlintrc.json
 * or .oxfmtrc.json. Without it the project's `ignorePatterns` would replace
 * the preset's, the one for `node_modules` included (issue #737).
 */
export const spreadAhead = (
  source: string,
  entry: ConfigEntry | undefined,
  generated: string,
  kind: LiteralKind
): TextEdit[] => {
  const spread = `...${generated}`;
  const code = compact(entry?.valueText ?? null);

  if (!entry?.value || code === generated || code.includes(spread)) {
    return [];
  }

  const array = arrayExpression(entry.value);

  if (array) {
    return prependEntries(
      source,
      array,
      array.elements[0] ?? undefined,
      [spread],
      ""
    );
  }

  const object = objectExpression(entry.value);

  if (object) {
    return prepend(source, object, [spread]);
  }

  // Formatters take the parentheses off a plain name again.
  const rest = PLAIN_NAME_RE.test(code)
    ? `...${code}`
    : `...(${entry.valueText})`;

  return [
    replace(
      entry.value,
      kind === "array" ? `[${spread}, ${rest}]` : `{ ${spread}, ${rest} }`
    ),
  ];
};

/**
 * An entry carried over with Ultracite's value spread ahead of the project's
 * own (see spreadAhead).
 */
export const withSpreadAhead = (
  source: string,
  entry: ConfigEntry,
  generated: string,
  kind: LiteralKind
): RenderedEntry => {
  const edited = applyTextEdits(
    source,
    spreadAhead(source, entry, generated, kind)
  );

  const end = entry.end + edited.length - source.length;

  return {
    comment: entry.comment,
    text: entry.leading + edited.slice(entry.start, end),
  };
};
