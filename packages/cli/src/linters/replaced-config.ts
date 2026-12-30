import { log } from "@clack/prompts";

/**
 * Says that init replaced a config that didn't use Ultracite's: the file or
 * key it was in, and the file the new one is in, which can be the same.
 */
export const warnReplacedConfig = (
  tool: "Prettier" | "Stylelint",
  source: string,
  target: string
): void => {
  const replacement = source === target ? "one that" : `${target}, which`;

  log.warn(
    `Replaced ${source} with ${replacement} builds on Ultracite's ${tool} config. Its previous options were not carried over; recover anything you need from version control.`
  );
};
