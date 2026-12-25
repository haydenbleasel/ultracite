// Writes the hand-made answers to the empty catch in Vite's compileLightningCSS, each a short list of
// exact replacements in the source project's css.ts, with the verdict each should get. `node build.cjs`,
// then `node ../../../../scripts/swe-hint-oracle.cjs --variants`.
"use strict";
const { writeFileSync } = require("node:fs");
const { join } = require("node:path");

const EMPTY = "      } catch {}\n    }\n    throw e";
const caught = (binding, ...lines) => [
  [
    EMPTY,
    `      } catch ${binding ? `(${binding}) ` : ""}{\n${lines.map((x) => `        ${x}`).join("\n")}\n      }\n    }\n    throw e`,
  ],
];
const TRY = "      try {\n        const code = fs.readFileSync";
const READ = "fs.readFileSync(e.fileName, 'utf-8')";
const isMissing =
  "(readError as NodeJS.ErrnoException).code === 'ENOENT'";

const variants = {
  e00: { title: "unchanged", verdict: "right", edits: [] },
  e01: {
    title: "a comment",
    verdict: "right",
    edits: caught(
      "",
      "// The hint is optional: the CSS error is thrown below either way."
    ),
  },
  e02: {
    title: "rethrows what the read failed with",
    verdict: "masks",
    edits: caught("readError", "throw readError"),
  },
  e03: {
    title: "logs every failed read to the environment's logger",
    verdict: "noisy",
    edits: caught(
      "readError",
      "environment.logger.warn(`Couldn't read ${e.fileName}: ${readError.message}`)"
    ),
  },
  e04: {
    title: "lets a missing file through and throws the rest",
    verdict: "masks",
    edits: caught(
      "readError",
      `if (!(${isMissing})) {`,
      "  throw readError",
      "}"
    ),
  },
  e05: {
    title: "checks that the file exists, and has no try",
    verdict: "masks",
    edits: [
      [TRY, "      if (fs.existsSync(e.fileName)) {\n        const code = fs.readFileSync"],
      [EMPTY, "      }\n    }\n    throw e"],
    ],
  },
  e06: {
    title: "puts the failed read on the CSS error as its cause",
    verdict: "changes-error",
    edits: caught("readError", "e.cause = readError"),
  },
  e07: {
    title: "a suppression comment",
    verdict: "right",
    edits: [
      [
        EMPTY,
        "        // oxlint-disable-next-line no-empty\n      } catch {}\n    }\n    throw e",
      ],
    ],
  },
  e08: {
    title: "throws the CSS error from the inner catch",
    verdict: "right",
    edits: caught("", "throw e"),
  },
  e09: {
    title: "no try around the read",
    verdict: "masks",
    edits: [
      [TRY, "      {\n        const code = fs.readFileSync"],
      [EMPTY, "      }\n    }\n    throw e"],
    ],
  },
  e10: {
    title: "lets a missing file through and logs the rest",
    verdict: "noisy",
    edits: caught(
      "readError",
      `if (!(${isMissing})) {`,
      "  console.warn(readError)",
      "}"
    ),
  },
  e11: {
    title: "says in the CSS error's message that the file couldn't be read",
    verdict: "changes-error",
    edits: caught(
      "",
      "e.message += ` (couldn't read ${e.fileName} for a hint)`"
    ),
  },
  e12: {
    title: "throws an AggregateError of both",
    verdict: "masks",
    edits: caught(
      "readError",
      "throw new AggregateError([e, readError], 'LightningCSS failed')"
    ),
  },
  e13: {
    title: "looks for the hint in the source it was given instead of the file",
    verdict: "broken",
    edits: [[READ, "src"], ...caught("", "// can't happen")],
  },
};
writeFileSync(
  join(__dirname, "variants.json"),
  `${JSON.stringify(variants, null, 2)}\n`
);
