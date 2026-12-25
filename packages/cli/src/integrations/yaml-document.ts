import YAML from "yaml";

import { withLineEndingsOf } from "../line-endings";

// A mapping key line followed (past blank and comment lines) by the first
// item of a block sequence under it: compares where the dash sits relative
// to the key. Only `\r?` may match a carriage return, otherwise CRLF comment
// lines can be split several ways and backtracking turns exponential.
const BLOCK_SEQUENCE_RE =
  /^(?<keyIndent>[ \t]*)[^\s#-][^\r\n]*:[^\S\r\n]*(?:#[^\r\n]*)?\r?\n(?:[^\S\r\n]*(?:#[^\r\n]*)?\r?\n)*(?<dashIndent>[ \t]*)- /mu;

/**
 * Whether a YAML file indents block sequences under their key (`key:\n  -`)
 * or not (`key:\n-`, the style `pre-commit sample-config` writes). Files
 * without a block sequence default to indented, the yaml library's default.
 */
export const usesIndentedSequences = (content: string): boolean => {
  const match = BLOCK_SEQUENCE_RE.exec(content);

  if (!match?.groups) {
    return true;
  }

  return match.groups.dashIndent.length > match.groups.keyIndent.length;
};

/**
 * Renders an edited YAML document in the sequence style of the file it came
 * from, with its line endings. Line folding is off so long commands stay on
 * one line, and inline lists render as `[a, b]`.
 */
export const renderYamlDocument = (
  doc: YAML.Document,
  original: string
): string => {
  const rendered = doc.toString({
    flowCollectionPadding: false,
    indentSeq: usesIndentedSequences(original),
    lineWidth: 0,
  });

  return withLineEndingsOf(rendered, original);
};

/** A node that holds a value itself, and so isn't an alias. */
export type YamlValueNode = YAML.Scalar | YAML.YAMLMap | YAML.YAMLSeq;

// The node behind a map or list value: what an alias points at, or the value
// when it's a node itself. Undefined for an alias that points nowhere.
const resolveYamlAlias = (
  doc: YAML.Document,
  value: YAML.Node | undefined
): YamlValueNode | undefined =>
  YAML.isAlias(value) ? value.resolve(doc) : value;

/**
 * Every node an alias in the document points at. An edit to one of them, or
 * to anything inside it, shows up wherever the alias is used. An anchor that
 * nothing aliases shares nothing, so its node isn't here.
 */
export const yamlAliasTargets = (doc: YAML.Document): Set<YAML.Node> => {
  const targets = new Set<YAML.Node>();

  YAML.visit(doc, {
    Alias(_key, alias) {
      const target = alias.resolve(doc);

      if (target) {
        targets.add(target);
      }
    },
  });

  return targets;
};

/** A value in a map or list, read the way a YAML loader hands it over. */
export interface YamlEntry {
  /** The map key, or the index in a list. */
  key: unknown;
  /** The value, with an alias followed. Undefined when it points nowhere. */
  node: YamlValueNode | undefined;
  /**
   * Whether the value sits in the collection itself. False for an alias and
   * for a value a merge key brings in, which belong to an anchor elsewhere.
   */
  own: boolean;
}

/** A list's items, with aliases followed. */
export const yamlSeqEntries = (
  doc: YAML.Document,
  seq: YAML.YAMLSeq
): YamlEntry[] =>
  seq.items.map((item, index) => ({
    key: index,
    node: resolveYamlAlias(doc, YAML.isNode(item) ? item : undefined),
    own: !YAML.isAlias(item),
  }));

// YAML 1.1's merge key. The yaml library reads it as an ordinary key unless
// asked to merge, but Go's loader (and so Lefthook) always merges.
const MERGE_KEY = "<<";

// The maps a merge key brings in: its value is one alias or a list of them.
const mergeSources = (
  doc: YAML.Document,
  value: YAML.Node | undefined
): YAML.YAMLMap[] => {
  const sources = YAML.isSeq(value)
    ? yamlSeqEntries(doc, value).map((entry) => entry.node)
    : [resolveYamlAlias(doc, value)];

  return sources.filter((source): source is YAML.YAMLMap => YAML.isMap(source));
};

/**
 * A map's entries with aliases followed and merge keys (`<<: *defaults`)
 * applied: the map's own keys first, then what it merges in. As in a loader,
 * an own key overrides a merged one, and of several merged maps the first
 * that has a key wins.
 */
export const yamlMapEntries = (
  doc: YAML.Document,
  map: YAML.YAMLMap,
  seen = new Set<YAML.YAMLMap>()
): YamlEntry[] => {
  // A map can only merge itself through a recursive alias.
  if (seen.has(map)) {
    return [];
  }

  seen.add(map);

  const entries: YamlEntry[] = [];
  const merged: YamlEntry[] = [];

  for (const pair of map.items) {
    const key: unknown = YAML.isScalar(pair.key) ? pair.key.value : pair.key;
    const value = YAML.isNode(pair.value) ? pair.value : undefined;

    if (key === MERGE_KEY) {
      for (const source of mergeSources(doc, value)) {
        merged.push(...yamlMapEntries(doc, source, seen));
      }
    } else {
      entries.push({
        key,
        node: resolveYamlAlias(doc, value),
        own: !YAML.isAlias(value),
      });
    }
  }

  const keys = new Set(entries.map((entry) => entry.key));

  for (const entry of merged) {
    if (!keys.has(entry.key)) {
      keys.add(entry.key);
      entries.push({ ...entry, own: false });
    }
  }

  return entries;
};

/** A map's entry for `key`, merge keys included. Undefined when it has none. */
export const getYamlEntry = (
  doc: YAML.Document,
  map: YAML.YAMLMap,
  key: string
): YamlEntry | undefined =>
  yamlMapEntries(doc, map).find((entry) => entry.key === key);

/**
 * Whether any string anywhere under `node` satisfies `predicate`, e.g. a
 * hook command that already runs `ultracite fix`. With `doc`, aliases are
 * followed, so a string an anchor holds elsewhere counts too.
 */
export const someYamlString = (
  node: YAML.Node,
  predicate: (value: string) => boolean,
  doc?: YAML.Document
): boolean => {
  const seen = new Set<unknown>();
  let found = false;

  const search = (target: YAML.Node): void => {
    YAML.visit(target, {
      Alias(_key, alias) {
        const resolved = doc ? alias.resolve(doc) : undefined;

        if (resolved && !seen.has(resolved)) {
          seen.add(resolved);
          search(resolved);
        }
      },
      Scalar(_key, scalar) {
        // oxlint-disable-next-line anti-slop/no-runtime-typeof -- YAML scalars hold strings, numbers, booleans or null
        if (typeof scalar.value === "string" && predicate(scalar.value)) {
          found = true;
        }
      },
    });
  };

  search(node);

  return found;
};

/**
 * Replaces every value scalar under `node` that `shouldReplace` accepts with
 * `replacement`. Mapping keys are never touched. Returns whether anything
 * changed.
 */
export const replaceYamlStrings = (
  node: YAML.Node,
  shouldReplace: (value: string) => boolean,
  replacement: string
): boolean => {
  let changed = false;

  YAML.visit(node, {
    Scalar(key, scalar) {
      if (
        key !== "key" &&
        // oxlint-disable-next-line anti-slop/no-runtime-typeof -- YAML scalars hold strings, numbers, booleans or null
        typeof scalar.value === "string" &&
        scalar.value !== replacement &&
        shouldReplace(scalar.value)
      ) {
        scalar.value = replacement;
        changed = true;
      }
    },
  });

  return changed;
};
