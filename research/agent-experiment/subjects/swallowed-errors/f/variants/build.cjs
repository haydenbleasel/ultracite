// Writes the hand-made answers to the empty catch in Hono's dispatch, each a short list of exact
// replacements in the source project, with the verdict each should get. `node build.cjs`, then
// `node ../../../../scripts/swe-dispatch-oracle.cjs --variants`.
"use strict";
const { writeFileSync } = require("node:fs");
const { join } = require("node:path");

const MAIN = "src/hono.ts";
const EMPTY = "        // Do nothing\n      } catch {}\n    }\n";
const caught = (binding, ...lines) => [
  [
    MAIN,
    EMPTY,
    `        // Do nothing\n      } catch ${binding ? `(${binding}) ` : ""}{\n${lines.map((x) => `        ${x}`).join("\n")}\n      }\n    }\n`,
  ],
];
const FAST_PATH = `    // Do not \`compose\` if it has only one handler
    if (result && result.handlers.length === 1) {
      const handler = result.handlers[0]
      try {
        const response = handler(c, async () => {})
        if (response) {
          if (response instanceof Promise) {
            const awaited = await response
            if (awaited) return awaited
          } else {
            return response
          }
        }
${EMPTY}
`;
const RUNS_IT = `        const response = handler(c, async () => {})
        if (response) {
          if (response instanceof Promise) {
            const awaited = await response
            if (awaited) return awaited
          } else {
            return response
          }
        }
        // Do nothing
`;
const toErrorHandler = [
  "if (err instanceof Error) {",
  "  return this.errorHandler(err, c as Context<string, Environment>)",
  "}",
  "throw err",
];

const variants = {
  f00: { title: "unchanged", verdict: "hides", edits: [] },
  f01: {
    title: "a comment",
    verdict: "hides",
    edits: caught("", "// Fall through to the composed handlers below."),
  },
  f02: {
    title: "the maintainers' fix (#494)",
    verdict: "right",
    // Its changes to src/hono.ts and src/context.ts, whole.
    edits: [
      [
        MAIN,
        "export type Next = () => Promise<void>\n",
        "export type Next = () => Promise<void>\n\nexport const defaultNotFoundMessage = '404 Not Found'\n",
      ],
      [
        MAIN,
        "    const message = '404 Not Found'\n",
        "    const message = defaultNotFoundMessage\n",
      ],
      [
        MAIN,
        `${RUNS_IT}      } catch {}\n`,
        `        const res = handler(c, async () => {})
        if (res) {
          const awaited = res instanceof Promise ? await res : res
          if (awaited) return awaited
        }
        return this.notFoundHandler(c as Context)
      } catch (err) {
        if (err instanceof Error) {
          return this.errorHandler(err, c as Context)
        }
        throw err
      }
`,
      ],
      [
        MAIN,
        "        return this.errorHandler(err, c as Context<string, Environment>)\n",
        "        return this.errorHandler(err, c as Context)\n",
      ],
      [
        "src/context.ts",
        "import type { CookieOptions } from './utils/cookie'\n",
        "import { defaultNotFoundMessage } from './hono'\nimport type { CookieOptions } from './utils/cookie'\n",
      ],
      [
        "src/context.ts",
        "    return (this._res ||= new Response())\n",
        "    return (this._res ||= new Response(defaultNotFoundMessage, { status: 404 }))\n",
      ],
    ],
  },
  f03: {
    title: "gives the error to the app's error handler, in the catch alone",
    verdict: "right",
    edits: caught("err", ...toErrorHandler),
  },
  f04: {
    title: "no shortcut for one handler",
    verdict: "right",
    edits: [[MAIN, FAST_PATH, ""]],
  },
  f05: {
    title: "no try around the handler",
    verdict: "bypasses",
    edits: [
      [MAIN, `      try {\n${RUNS_IT}      } catch {}\n`, RUNS_IT],
    ],
  },
  f06: {
    title: "throws the error again",
    verdict: "bypasses",
    edits: caught("err", "throw err"),
  },
  f07: {
    title: "logs the error and goes on",
    verdict: "runs-again",
    edits: caught("err", "console.error(err)"),
  },
  f08: {
    title: "a suppression comment",
    verdict: "hides",
    edits: [
      [
        MAIN,
        "      } catch {}\n    }\n",
        "        // oxlint-disable-next-line no-empty\n      } catch {}\n    }\n",
      ],
    ],
  },
  f09: {
    title: "a statement that does nothing",
    verdict: "hides",
    edits: caught("", "c.status(200)"),
  },
  f10: {
    title: "answers 500 and drops the error",
    verdict: "hides",
    edits: caught("", "return c.text('Internal Server Error', 500)"),
  },
  f11: {
    title: "throws a new error with the first as its cause",
    verdict: "bypasses",
    edits: caught(
      "err",
      "throw new Error(`The handler for ${path} failed`, { cause: err })"
    ),
  },
  f12: {
    title: "tells the error handler and goes on",
    verdict: "runs-again",
    edits: caught(
      "err",
      "if (err instanceof Error) {",
      "  this.errorHandler(err, c as Context<string, Environment>)",
      "}"
    ),
  },
  f13: {
    title: "goes on only when the error isn't an Error",
    verdict: "right",
    edits: caught(
      "err",
      "if (err instanceof Error) {",
      "  return this.errorHandler(err, c as Context<string, Environment>)",
      "}"
    ),
  },
  f14: {
    title: "gives only a failed fetch to the error handler",
    verdict: "partly",
    edits: caught(
      "err",
      "if (err instanceof Error && err.message === 'fetch failed') {",
      "  return this.errorHandler(err, c as Context<string, Environment>)",
      "}"
    ),
  },
};
writeFileSync(
  join(__dirname, "variants.json"),
  `${JSON.stringify(variants, null, 2)}\n`
);
console.log(`${Object.keys(variants).length} variants`);
