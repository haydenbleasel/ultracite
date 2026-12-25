// Shared by the framework pages and the script that writes their data.
import { createHash } from "node:crypto";

import type { FrameworkPageContent } from "./framework-pages/types";

/**
 * The parts of a page's content its generated data depends on, hashed. The
 * page compares it with the hash in the data, so an edited example can't
 * ship beside the old reports.
 */
export const sourceHash = ({
  catches,
  example,
  jsPlugins,
}: Pick<FrameworkPageContent, "catches" | "example" | "jsPlugins">): string =>
  createHash("sha256")
    .update(
      JSON.stringify([example, jsPlugins, catches.map((item) => item.rules)])
    )
    .digest("hex")
    .slice(0, 16);

/** The page content of a lib/framework-pages module: its one export. */
export const contentOf = (
  module: Record<string, FrameworkPageContent>,
  id: string
): FrameworkPageContent => {
  const [content] = Object.values(module);

  if (!content) {
    throw new Error(`lib/framework-pages/${id}.ts exports nothing`);
  }

  return content;
};

/**
 * Fills in the counts the copy names, such as `{eslint}`, so it can't fall
 * behind the generated data. A name with no count is left as written.
 */
export const withCounts = <T>(copy: T, counts: Record<string, number>): T =>
  // SAFETY: the counts are numbers inside JSON strings, so the shape holds.
  JSON.parse(
    JSON.stringify(copy).replaceAll(
      /\{(?<name>[a-zA-Z]+)\}/gu,
      (match, name: string) => String(counts[name] ?? match)
    )
  ) as T;
