// Copied from https://github.com/colinhacks/zod/blob/284243fb0d6532665afdc9239188773bb624f73c/packages/zod/src/v3/types.ts (MIT).
// Only the time half of the expression. `calls` is ours.

export function timeRegexSource(args: { precision?: number | null }) {
  let secondsRegexSource = `[0-5]\\d`;
  if (args.precision) {
    secondsRegexSource = `${secondsRegexSource}\\.\\d{${args.precision}}`;
  } else if (args.precision == null) {
    secondsRegexSource = `${secondsRegexSource}(\\.\\d+)?`;
  }

  const secondsQuantifier = args.precision ? "+" : "?"; // require seconds if precision is nonzero
  return `([01]\\d|2[0-3]):[0-5]\\d(:${secondsRegexSource})${secondsQuantifier}`;
}

const accepts = (precision: number | null | undefined) =>
  new RegExp(`^${timeRegexSource({ precision })}$`).test("12:34:56.789");

export const calls = {
  null: () => accepts(null),
  undefined: () => accepts(undefined),
  "0": () => accepts(0),
  "3": () => accepts(3),
};
