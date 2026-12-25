/** A schema.org JSON-LD node. */
export interface JsonLdNode {
  [key: string]: JsonLdValue;
}

export type JsonLdValue = string | number | JsonLdValue[] | JsonLdNode;

/**
 * JSON-LD for a script element. `<` is escaped so that no string in it can end
 * the element early.
 */
export const jsonLdSource = (graph: JsonLdNode): string =>
  JSON.stringify(graph).replaceAll("<", "\\u003c");
