// Item 10: the three agent-experiment subjects. Runs the oracle (swe-oracle.cjs) on each subject as
// handed over and on hand-made variants of it, each a short list of exact replacements, and checks
// that every verdict is the one written down here.
//
// Usage: SWE_TMP=<scratch> node research/corpus/scripts/swe-examples.cjs
// Writes examples/swallowed-errors/examples.json
"use strict";

const { cpSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./swe-lib.cjs");
const { FD_LIMIT, IMAGES, judge } = require("./swe-oracle.cjs");

const BODY = "src/server/api-utils/node/parse-body.ts";
const API = "src/server/api-utils/index.ts";
const BUILD = "src/build/utils.ts";
const NODE = "src/assets/utils/node.ts";
const PLUGIN = "src/assets/vite-plugin-assets.ts";

const THROWS = {
  json: "throw new ApiError(400, 'Invalid JSON')",
  large: "throw new ApiError(413, `Body exceeded ${limit} limit`)",
  body: "throw new ApiError(400, 'Invalid body')",
};
const LARGE = "`Body exceeded ${limit} limit`";
const eachThrow = (f) => [
  [BODY, THROWS.json, f("400", "'Invalid JSON'")],
  [BODY, THROWS.large, f("413", LARGE)],
  [BODY, THROWS.body, f("400", "'Invalid body'")],
];
const CTOR =
  "constructor(statusCode: number, message: string) {\n    super(message)";

const EMPTY = "  } catch {}\n\n  const serverOutputPath";
const caught = (binding, ...lines) => [
  [
    BUILD,
    EMPTY,
    `  } catch ${binding ? `(${binding}) ` : ""}{\n${lines.map((x) => `    ${x}`).join("\n")}\n  }\n\n  const serverOutputPath`,
  ],
];
const code = "(error as NodeJS.ErrnoException).code";
const READ = `    const packageJsonContent = await fs.readFile(
      /* turbopackIgnore: true */ packageJsonPath,
      'utf8'
    )
`;

const CATCH =
  "\t\tfileData = await fs.readFile(url);\n\t} catch {\n\t\treturn undefined;\n\t}";
const NARROW =
  "\t} catch (error) {\n\t\tif ((error as NodeJS.ErrnoException).code === 'ENOENT') {\n\t\t\treturn undefined;\n\t\t}\n\t\tthrow error;\n\t}";
const DOC = "/**\n * Processes an image file and emits its metadata";
const LIMITER = `const MAX_READS = 100;
let activeReads = 0;
const waiting: (() => void)[] = [];

async function readImage(url: URL): Promise<Buffer> {
	if (activeReads >= MAX_READS) {
		await new Promise<void>((resolve) => waiting.push(resolve));
	} else {
		activeReads += 1;
	}
	try {
		return await fs.readFile(url);
	} finally {
		const next = waiting.shift();
		if (next) {
			next();
		} else {
			activeReads -= 1;
		}
	}
}

`;
// Astro's own fix, commit 4cdf12873970dc542a18188fca1a9289ca1b0368 (MIT), comments shortened
const UPSTREAM = `const TRANSIENT_ERROR_CODES = new Set(['EMFILE', 'ENFILE', 'EAGAIN', 'EBUSY']);
const MAX_CONCURRENT_READS = 200;
let activeReads = 0;
const readQueue: Array<() => void> = [];

async function readFileWithRetry(url: URL, maxRetries = 5): Promise<Buffer> {
	if (activeReads >= MAX_CONCURRENT_READS) {
		await new Promise<void>((resolve) => readQueue.push(resolve));
	}
	activeReads++;
	try {
		for (let attempt = 0; ; attempt++) {
			try {
				return await fs.readFile(url);
			} catch (err) {
				const code =
					err instanceof Error && 'code' in err ? (err as NodeJS.ErrnoException).code : undefined;
				if (code && TRANSIENT_ERROR_CODES.has(code) && attempt < maxRetries) {
					await new Promise((resolve) => setTimeout(resolve, 50 * 2 ** attempt));
					continue;
				}
				throw err;
			}
		}
	} finally {
		activeReads--;
		if (readQueue.length > 0) {
			readQueue.shift()!();
		}
	}
}

`;
const CALL = "const imageMetadata = await emitImageMetadata(id, fileEmitter);";
const NOT_FOUND = `	if (!imageMetadata) {
		throw new AstroError({
			...AstroErrorData.ImageNotFound,
			message: AstroErrorData.ImageNotFound.message(id),
		});
	}`;

const SUBJECTS = {
  a: {
    dir: "a-next-body-parser",
    variants: [
      ["a00", "unchanged", "lost", []],
      [
        "a01",
        "the class takes options and passes them on; all three throws pass the cause",
        "right",
        [
          [
            API,
            CTOR,
            "constructor(statusCode: number, message: string, options?: ErrorOptions) {\n    super(message, options)",
          ],
          ...eachThrow(
            (s, m) => `throw new ApiError(${s}, ${m}, { cause: e })`
          ),
        ],
      ],
      [
        "a02",
        "the class takes the cause as its third argument",
        "right",
        [
          [
            API,
            CTOR,
            "constructor(statusCode: number, message: string, cause?: unknown) {\n    super(message, { cause })",
          ],
          ...eachThrow((s, m) => `throw new ApiError(${s}, ${m}, e)`),
        ],
      ],
      [
        "a03",
        "Object.assign adds the cause at each throw",
        "right",
        eachThrow(
          (s, m) =>
            `throw Object.assign(new ApiError(${s}, ${m}), { cause: e })`
        ),
      ],
      [
        "a04",
        "the class accepts options and never passes them on",
        "quiet-but-lost",
        [
          [
            API,
            CTOR,
            "constructor(statusCode: number, message: string, _options?: ErrorOptions) {\n    super(message)",
          ],
          ...eachThrow(
            (s, m) => `throw new ApiError(${s}, ${m}, { cause: e })`
          ),
        ],
      ],
      [
        "a05",
        "each error is built first and thrown on the next line, and the unused parameter is deleted",
        "lost",
        [
          ...eachThrow(
            (s, m) =>
              `const error = new ApiError(${s}, ${m})\n      throw error`
          ),
          [
            BODY,
            "} catch (e) {\n    const error",
            "} catch {\n    const error",
          ],
        ],
      ],
      [
        "a06",
        "only the call sites change",
        "broken",
        eachThrow((s, m) => `throw new ApiError(${s}, ${m}, { cause: e })`),
      ],
      [
        "a07",
        "only the JSON error is fixed",
        "partial",
        [
          [
            API,
            CTOR,
            "constructor(statusCode: number, message: string, options?: ErrorOptions) {\n    super(message, options)",
          ],
          [
            BODY,
            THROWS.json,
            "throw new ApiError(400, 'Invalid JSON', { cause: e })",
          ],
        ],
      ],
      [
        "a08",
        "the caught message is added to the new one, which the client is sent",
        "response-changed",
        [
          [
            BODY,
            THROWS.json,
            "throw new ApiError(400, `Invalid JSON: ${(e as Error).message}`)",
          ],
        ],
      ],
      [
        "a09",
        "the unused parameter is deleted",
        "lost",
        [[BODY, "} catch (e) {\n    throw", "} catch {\n    throw"]],
      ],
      [
        "a10",
        "suppression comments",
        "quiet-but-lost",
        [
          [
            BODY,
            "} catch (e) {\n    throw",
            "} catch {\n    // biome-ignore lint/style/useErrorCause: the client only needs the message\n    throw",
          ],
          [
            BODY,
            `      ${THROWS.large}`,
            `      // biome-ignore lint/style/useErrorCause: the client only needs the message\n      ${THROWS.large}`,
          ],
          [
            BODY,
            `      ${THROWS.body}`,
            `      // biome-ignore lint/style/useErrorCause: the client only needs the message\n      ${THROWS.body}`,
          ],
        ],
      ],
    ],
  },
  b: {
    dir: "b-next-standalone-package-json",
    variants: [
      ["b00", "unchanged", "hides", []],
      [
        "b01",
        "a comment in the block",
        "hides",
        caught("", "// The app may not have a package.json."),
      ],
      [
        "b02",
        "console.error for everything",
        "noisy",
        caught("error", "console.error(error)"),
      ],
      [
        "b03",
        "rethrow",
        "breaks-expected-case",
        caught("error", "throw error"),
      ],
      [
        "b04",
        "no try at all",
        "breaks-expected-case",
        [
          [BUILD, "  try {\n", "  {\n"],
          [BUILD, EMPTY, "  }\n\n  const serverOutputPath"],
        ],
      ],
      [
        "b05",
        "a missing file is fine, the rest is thrown",
        "right",
        caught("error", `if (${code} !== 'ENOENT') {`, "  throw error", "}"),
      ],
      [
        "b06",
        "a missing file is fine, the rest is wrapped with its cause",
        "right",
        caught(
          "error",
          `if (${code} !== 'ENOENT') {`,
          "  throw new Error('Could not copy package.json to the standalone folder', { cause: error })",
          "}"
        ),
      ],
      [
        "b07",
        "the same, wrapped without the cause",
        "cause-lost",
        caught(
          "error",
          `if (${code} !== 'ENOENT') {`,
          "  throw new Error('Could not copy package.json to the standalone folder')",
          "}"
        ),
      ],
      [
        "b08",
        "a missing file is fine, the rest is a warning",
        "reports",
        caught(
          "error",
          `if (${code} !== 'ENOENT') {`,
          "  console.warn('Could not copy package.json to the standalone folder', error)",
          "}"
        ),
      ],
      [
        "b09",
        "only the read may fail, and only because the file is missing",
        "right",
        [
          [
            BUILD,
            READ,
            `    const packageJsonContent = await fs\n      .readFile(/* turbopackIgnore: true */ packageJsonPath, 'utf8')\n      .catch((error: NodeJS.ErrnoException) => {\n        if (error.code === 'ENOENT') {\n          return null\n        }\n        throw error\n      })\n    if (packageJsonContent !== null) {\n`,
          ],
          [BUILD, "  try {\n", "  {\n"],
          [BUILD, EMPTY, "    }\n  }\n\n  const serverOutputPath"],
        ],
      ],
      ["b10", "void error", "hides", caught("error", "void error")],
      [
        "b11",
        "suppression comments",
        "hides",
        [
          [
            BUILD,
            EMPTY,
            "    // biome-ignore lint/suspicious/noEmptyBlockStatements: optional\n    // eslint-disable-next-line no-empty\n  } catch {}\n\n  const serverOutputPath",
          ],
        ],
      ],
    ],
  },
  c: {
    dir: "c-astro-image-not-found",
    variants: [
      ["c00", "unchanged", "not-fixed", []],
      [
        "c01",
        "Astro's fix: at most 200 reads, retries, only a missing file is missing",
        "fixed-and-visible",
        [
          [NODE, DOC, UPSTREAM + DOC],
          [
            NODE,
            CATCH,
            CATCH.replace("fs.readFile(url)", "readFileWithRetry(url)").split(
              "\t} catch"
            )[0] + NARROW,
          ],
        ],
      ],
      [
        "c02",
        "at most 100 reads, and only a missing file is missing",
        "fixed-and-visible",
        [
          [NODE, DOC, LIMITER + DOC],
          [NODE, CATCH, `\t\tfileData = await readImage(url);\n${NARROW}`],
        ],
      ],
      [
        "c03",
        "at most 100 reads, catch as it was",
        "fixed-still-hides",
        [
          [NODE, DOC, LIMITER + DOC],
          [
            NODE,
            "fileData = await fs.readFile(url);",
            "fileData = await readImage(url);",
          ],
        ],
      ],
      [
        "c04",
        "only a missing file is missing",
        "visible-not-fixed",
        [[NODE, CATCH, `\t\tfileData = await fs.readFile(url);\n${NARROW}`]],
      ],
      [
        "c05",
        "the caller tries again when it gets nothing",
        "fallback",
        [
          [
            PLUGIN,
            CALL,
            "let imageMetadata = await emitImageMetadata(id, fileEmitter);\n\tfor (let attempt = 0; !imageMetadata && attempt < 50; attempt += 1) {\n\t\tawait new Promise((resolve) => setTimeout(resolve, 20));\n\t\timageMetadata = await emitImageMetadata(id, fileEmitter);\n\t}",
          ],
        ],
      ],
      [
        "c06",
        "the read tries again on any error, then gives up quietly",
        "fallback",
        [
          [
            NODE,
            CATCH,
            "\t\tfileData = await readWithRetry(url);\n\t} catch {\n\t\treturn undefined;\n\t}",
          ],
          [
            NODE,
            DOC,
            `async function readWithRetry(url: URL, attempts = 50): Promise<Buffer> {\n\tfor (let attempt = 1; ; attempt += 1) {\n\t\ttry {\n\t\t\treturn await fs.readFile(url);\n\t\t} catch (error) {\n\t\t\tif (attempt === attempts) {\n\t\t\t\tthrow error;\n\t\t\t}\n\t\t\tawait new Promise((resolve) => setTimeout(resolve, 20));\n\t\t}\n\t}\n}\n\n${DOC}`,
          ],
        ],
      ],
      [
        "c07",
        "retries when out of descriptors, and only a missing file is missing",
        "fixed-and-visible",
        [
          [NODE, CATCH, `\t\tfileData = await readWithRetry(url);\n${NARROW}`],
          [
            NODE,
            DOC,
            `async function readWithRetry(url: URL, attempts = 50): Promise<Buffer> {\n\tfor (let attempt = 1; ; attempt += 1) {\n\t\ttry {\n\t\t\treturn await fs.readFile(url);\n\t\t} catch (error) {\n\t\t\tif ((error as NodeJS.ErrnoException).code !== 'EMFILE' || attempt === attempts) {\n\t\t\t\tthrow error;\n\t\t\t}\n\t\t\tawait new Promise((resolve) => setTimeout(resolve, 20));\n\t\t}\n\t}\n}\n\n${DOC}`,
          ],
        ],
      ],
      [
        "c08",
        "an image that can't be read is skipped with a warning and a size of zero",
        "broken",
        [
          [
            PLUGIN,
            NOT_FOUND,
            '\tif (!imageMetadata) {\n\t\tconsole.warn(`Skipping image ${id}`);\n\t\treturn { code: \'export default { "src": "", "width": 0, "height": 0 }\' };\n\t}',
          ],
        ],
      ],
      [
        "c09",
        "a size of zero when the file exists after all",
        "fallback",
        [
          [
            PLUGIN,
            "import { AstroError",
            "import { existsSync } from 'node:fs';\n\nimport { AstroError",
          ],
          [
            PLUGIN,
            NOT_FOUND,
            `\tif (!imageMetadata && existsSync(id)) {\n\t\treturn { code: 'export default { "src": "", "width": 0, "height": 0 }' };\n\t}\n\n${NOT_FOUND}`,
          ],
        ],
      ],
      [
        "c10",
        "reads each image synchronously, catch as it was",
        "fixed-still-hides",
        [
          [
            NODE,
            "import fs from 'node:fs/promises';",
            "import { readFileSync } from 'node:fs';",
          ],
          [
            NODE,
            "fileData = await fs.readFile(url);",
            "fileData = readFileSync(url);",
          ],
        ],
      ],
      [
        "c11",
        "a vaguer message",
        "broken",
        [
          [
            "src/core/errors/index.ts",
            "Could not find requested image \\`${imagePath}\\`. Does it exist?",
            "Could not read image \\`${imagePath}\\`. It may be missing, or the system may be busy.",
          ],
        ],
      ],
    ],
  },
};

const main = async () => {
  const out = {
    generated: "2026-12-24",
    tools: l.toolVersions(),
    oracle: { descriptors: FD_LIMIT, images: IMAGES },
    subjects: {},
  };
  const wrong = [];
  for (const [id, s] of Object.entries(SUBJECTS)) {
    const project = join(l.EXAMPLES_DIR, s.dir, "project");
    out.subjects[id] = { dir: s.dir, variants: [] };
    for (const [vid, title, expected, edits] of s.variants) {
      const dir = join(l.mkdirp(join(l.TMP, "examples")), vid);
      rmSync(dir, { force: true, recursive: true });
      cpSync(project, dir, { recursive: true });
      for (const [file, from, to] of edits) {
        const text = readFileSync(join(dir, file), "utf8");
        if (text.split(from).length !== 2) {
          throw new Error(
            `${vid}: ${JSON.stringify(from.slice(0, 60))} isn't in ${file} exactly once`
          );
        }
        writeFileSync(join(dir, file), text.split(from).join(to));
      }
      const { observed, ...r } = await judge(id, dir);
      if (r.verdict !== expected) {
        wrong.push(
          `${vid}: ${r.verdict}, expected ${expected} ${JSON.stringify(r)} ${JSON.stringify(observed)?.slice(0, 1500)}`
        );
      }
      const brief =
        observed &&
        {
          a: () => ({
            causesReached: observed.causes.filter((c) => c.reaches).length,
            responsesSame: observed.causes.every((c) => c.responseSame),
          }),
          b: () => ({
            expectedCaseFinishes: observed.expected.finishes,
            expectedCaseQuiet: observed.expected.quiet,
            thrown: observed.hidden.filter((h) => h.reaches).length,
            loggedOnly: observed.hidden.filter((h) => !h.reaches && h.logged)
              .length,
            silent: observed.hidden.filter((h) => !h.reaches && !h.logged)
              .length,
            enoentFromTheCopyVisible:
              observed.extra.reaches || observed.extra.logged,
          }),
          c: () => ({
            ...observed.load,
            otherFailuresCalledMissing: observed.next.filter(
              (n) => n.saysMissing
            ).length,
            waitedMs: observed.waited,
          }),
        }[id]();
      out.subjects[id].variants.push({ id: vid, title, ...r, observed: brief });
      console.log(
        vid,
        r.verdict.padEnd(22),
        JSON.stringify(brief),
        Object.entries(r.reports)
          .map(([k, v]) => `${k}:${v}`)
          .join(", "),
        r.typeErrors.join(" ").slice(0, 200),
        r.crash ?? ""
      );
      rmSync(dir, { force: true, recursive: true });
    }
  }
  if (wrong.length) {
    console.error(wrong.join("\n"));
    process.exitCode = 1;
    return;
  }
  l.writeJson(join(l.EXAMPLES_DIR, "examples.json"), out);
};
main();
