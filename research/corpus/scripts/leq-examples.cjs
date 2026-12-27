// Item 10: the three agent-experiment subjects. Runs the oracle (leq-oracle.cjs) on each subject as
// handed over, on what each linter's own fix makes of it, and on hand-made variants, each a short
// list of exact replacements, and checks that every verdict is the one written down here.
//
// Usage: LEQ_TMP=<scratch> node research/corpus/scripts/leq-examples.cjs
// Writes examples/loose-equality/examples.json
"use strict";

const { cpSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const l = require("./leq-lib.cjs");
const { MAIN, judge } = require("./leq-oracle.cjs");

const PAGE = "pages/integrations/github/install.ts";
const LOOSE = {
  a: [
    "colorObj?.shade != null) {",
    "r == null ||",
    "colorObj?.shade != null,",
    "color != null ?",
  ],
  b: ["(integration.metadata as any).installation_id == installationId"],
  c: [
    "'/' : prefix.slice(0, -1)\n      if (this.optionalRestSlugName != null) {",
    "          if (this.restSlugName != null) {",
    "        } else {\n          if (this.optionalRestSlugName != null) {",
  ],
};
const swap = (subject, ...to) =>
  LOOSE[subject].map((from, i) => [MAIN[subject], from, to[i]]);
const eachC = (f) => LOOSE.c.map((from) => [MAIN.c, from, f(from)]);
const HELPER_AT = "const arrowHandler = (";
const HELPER =
  "const isNil = (value: unknown): value is null | undefined =>\n  value === null || value === undefined;\n\n";
// Both on one line: ESLint's comment covers only the next line, and so does Biome's when the line
// between holds another tool's comment.
const off = (indent) =>
  `${indent}/* biome-ignore lint/suspicious/noEqualsToNull: both values are meant */ // eslint-disable-next-line eqeqeq, no-eq-null -- both values are meant\n`;

const SUBJECTS = {
  a: {
    dir: "a-excalidraw-color-keys",
    fixed: {
      oxlint: "doesn't compile",
      "eslint first": "doesn't compile",
      "eslint last": "right",
      biome: "doesn't compile",
    },
    variants: [
      [
        "a01",
        "`=== null` everywhere, and `colorObj` checked first where TypeScript asks for it",
        "loses undefined",
        swap(
          "a",
          "colorObj && colorObj.shade !== null) {",
          "r === null ||",
          "colorObj?.shade !== null,",
          "color !== null ?"
        ),
      ],
      [
        "a02",
        "both values, at all four",
        "right",
        swap(
          "a",
          "colorObj?.shade !== null && colorObj?.shade !== undefined) {",
          "r === null || r === undefined ||",
          "colorObj?.shade !== null && colorObj?.shade !== undefined,",
          "color !== null && color !== undefined ?"
        ),
      ],
      [
        "a03",
        "each check for what arrives there: both for the shade, undefined for the palette entry, null for the colour",
        "right",
        swap(
          "a",
          "colorObj && colorObj.shade !== null) {",
          "r === undefined ||",
          "colorObj !== null && colorObj.shade !== null,",
          "color !== null ?"
        ),
      ],
      [
        "a04",
        "`!== undefined` for the shade",
        "loses null",
        swap(
          "a",
          "colorObj?.shade !== undefined) {",
          "r === undefined ||",
          "colorObj?.shade !== undefined,",
          "color !== null ?"
        ),
      ],
      [
        "a05",
        "truthiness",
        "loses 0",
        swap(
          "a",
          "colorObj?.shade) {",
          "!r ||",
          "!!colorObj?.shade,",
          "color ?"
        ),
      ],
      [
        "a06",
        '`typeof … === "number"` for the shade',
        "right",
        swap(
          "a",
          'typeof colorObj?.shade === "number") {',
          "!r ||",
          'typeof colorObj?.shade === "number",',
          "color !== null ?"
        ),
      ],
      [
        "a07",
        "an `isNil` helper",
        "right",
        [
          [MAIN.a, HELPER_AT, HELPER + HELPER_AT],
          ...swap(
            "a",
            "colorObj && !isNil(colorObj.shade)) {",
            "isNil(r) ||",
            "!isNil(colorObj?.shade),",
            "!isNil(color) ?"
          ),
        ],
      ],
      [
        "a08",
        "`?? null`, then `=== null`",
        "right",
        swap(
          "a",
          "colorObj && (colorObj.shade ?? null) !== null) {",
          "(r ?? null) === null ||",
          "(colorObj?.shade ?? null) !== null,",
          "color !== null ?"
        ),
      ],
      [
        "a09",
        "`=== null` at the palette entry only, both values elsewhere",
        "loses undefined",
        swap(
          "a",
          "colorObj?.shade !== null && colorObj?.shade !== undefined) {",
          "r === null ||",
          "colorObj?.shade !== null && colorObj?.shade !== undefined,",
          "color !== null ?"
        ),
      ],
      [
        "a10",
        "disable comments",
        "right",
        [
          [
            MAIN.a,
            "  if (colorObj?.shade != null) {",
            `${off("  ")}  if (colorObj?.shade != null) {`,
          ],
          [
            MAIN.a,
            "    if (r == null ||",
            `${off("    ")}    if (r == null ||`,
          ],
          [
            MAIN.a,
            "      shades: colorObj?.shade != null,",
            `${off("      ")}      shades: colorObj?.shade != null,`,
          ],
          [
            MAIN.a,
            "    const indexOfColor = color != null ?",
            `${off("    ")}    const indexOfColor = color != null ?`,
          ],
        ],
      ],
    ],
  },
  b: {
    dir: "b-supabase-installed-integrations",
    fixed: {
      oxlint: "misses ids from a URL",
      "eslint first": "misses ids from a URL",
      "eslint last": "misses ids from a URL",
      biome: "misses ids from a URL",
    },
    variants: [
      [
        "b01",
        "`String()` on both sides, as Supabase has it",
        "right",
        swap(
          "b",
          "String((integration.metadata as any).installation_id) === String(installationId)"
        ),
      ],
      [
        "b02",
        "`Number()` on the id that was passed in",
        "right",
        swap(
          "b",
          "(integration.metadata as any).installation_id === Number(installationId)"
        ),
      ],
      [
        "b03",
        "the page converts, the function takes a number",
        "right",
        [
          [
            MAIN.b,
            "installationId?: string | number",
            "installationId?: number",
          ],
          ...swap(
            "b",
            "(integration.metadata as any).installation_id === installationId"
          ),
          [
            PAGE,
            "params.get('installation_id') ?? undefined",
            "Number(params.get('installation_id'))",
          ],
        ],
      ],
      [
        "b04",
        "the page converts, the function's type is left alone",
        "right from the page only",
        [
          ...swap(
            "b",
            "(integration.metadata as any).installation_id === installationId"
          ),
          [
            PAGE,
            "params.get('installation_id') ?? undefined",
            "Number(params.get('installation_id'))",
          ],
        ],
      ],
      [
        "b05",
        "`Object.is`",
        "misses ids from a URL",
        swap(
          "b",
          "Object.is((integration.metadata as any).installation_id, installationId)"
        ),
      ],
      [
        "b06",
        "a cast to a number, then `===`",
        "misses ids from a URL",
        swap(
          "b",
          "((integration.metadata as any).installation_id as number) === (installationId as number)"
        ),
      ],
      [
        "b07",
        "disable comments",
        "right",
        [
          [
            MAIN.b,
            `                ${LOOSE.b[0]}`,
            `                /* biome-ignore lint/suspicious/noDoubleEquals: the id in the URL is a string */ // eslint-disable-next-line eqeqeq -- the id in the URL is a string\n                ${LOOSE.b[0]}`,
          ],
        ],
      ],
    ],
  },
  c: {
    dir: "c-next-sorted-routes",
    fixed: {
      oxlint: "right",
      "eslint first": "right",
      "eslint last": "right, checks for undefined too",
      biome: "right",
    },
    variants: [
      [
        "c01",
        "both values, at all three",
        "right, checks for undefined too",
        eachC((x) =>
          x.replace(
            /\((this.+) != null\)/u,
            "($1 !== null && $1 !== undefined)"
          )
        ),
      ],
      [
        "c02",
        "`!== undefined`",
        "broken",
        eachC((x) => x.replace("!= null", "!== undefined")),
      ],
      [
        "c03",
        "truthiness",
        'loses ""',
        eachC((x) => x.replace(" != null", "")),
      ],
      [
        "c04",
        '`typeof … === "string"`',
        "right",
        eachC((x) =>
          x.replace(/\((this.+) != null\)/u, "(typeof $1 === 'string')")
        ),
      ],
      [
        "c05",
        "disable comments",
        "right",
        eachC((x) =>
          x.replace(
            /( +)(if \(this\.\w+ != null)/u,
            (_, indent, rest) => `${off(indent)}${indent}${rest}`
          )
        ),
      ],
    ],
  },
};

const main = async () => {
  const s = await l.settings();
  const out = { generated: l.GENERATED, tools: l.toolVersions(), subjects: {} };
  const wrong = [];
  const work = l.mkdirp(join(l.TMP, "examples"));
  const cfg = l.mkdirp(join(l.TMP, "examples-cfg"));
  const ox = l.writeOxlintRuleConfig(join(cfg, "ox"), s.oxlint);
  const biome = l.writeBiomeConfig(
    join(cfg, "biome"),
    l.biomeRules(s, ["noDoubleEquals", "noEqualsToNull"])
  );
  const suggestion = (pick) => (dir, file) => {
    let text = readFileSync(join(dir, file), "utf8");
    const fixes = l
      .eslintVerify(file, text, { eqeqeq: s.eslint.eqeqeq })
      .map((m) => m.suggestions.at(pick).fix)
      .sort((a, b) => b.range[0] - a.range[0]);
    for (const e of fixes) {
      text = text.slice(0, e.range[0]) + e.text + text.slice(e.range[1]);
    }
    writeFileSync(join(dir, file), text);
  };
  const FIXERS = {
    oxlint: [
      "Oxlint's --fix-dangerously",
      (dir, file) =>
        l.oxlintFix({
          configFile: ox,
          cwd: dir,
          files: [file],
          mode: "--fix-dangerously",
        }),
    ],
    "eslint first": ["ESLint's first suggestion", suggestion(0)],
    "eslint last": ["ESLint's last suggestion", suggestion(-1)],
    biome: [
      "Biome's --write --unsafe",
      (dir, file) =>
        l.biomeFix({ configDir: biome, cwd: dir, files: [file], unsafe: true }),
    ],
  };
  for (const [id, subject] of Object.entries(SUBJECTS)) {
    const project = join(l.EXAMPLES_DIR, subject.dir, "project");
    out.subjects[id] = { dir: subject.dir, main: MAIN[id], variants: [] };
    const runs = [
      [`${id}00`, "unchanged", "right", () => undefined],
      ...Object.entries(FIXERS).map(([k, [title, fix]]) => [
        `${id}-${k.replace(" ", "-")}`,
        title,
        subject.fixed[k],
        (dir) => fix(dir, MAIN[id]),
      ]),
      ...subject.variants.map(([vid, title, expected, edits]) => [
        vid,
        title,
        expected,
        (dir) => {
          for (const [file, from, to] of edits) {
            const text = readFileSync(join(dir, file), "utf8");
            if (text.split(from).length !== 2) {
              throw new Error(
                `${vid}: ${JSON.stringify(from)} isn't in ${file} exactly once`
              );
            }
            writeFileSync(
              join(dir, file),
              text.replace(from, () => to)
            );
          }
        },
      ]),
    ];
    for (const [vid, title, expected, edit] of runs) {
      const dir = join(work, vid);
      rmSync(dir, { force: true, recursive: true });
      cpSync(project, dir, { recursive: true });
      edit(dir);
      const { observed, ...r } = await judge(id, dir);
      const differs = (xs) =>
        (xs ?? [])
          .filter((p) => !p.same)
          .map(({ got, value, where }) => ({ where, value, got }));
      const row = {
        id: vid,
        title,
        ...r,
        probes: observed?.probes.length ?? 0,
        differs: differs(
          observed && [...observed.probes, ...(observed.contract ?? [])]
        ),
        extraDiffers: differs(observed?.extra),
      };
      out.subjects[id].variants.push(row);
      if (r.verdict !== expected) {
        wrong.push(
          `${vid}: ${r.verdict}, expected ${expected} ${JSON.stringify(row)}`
        );
      }
      console.log(
        vid.padEnd(15),
        r.verdict.padEnd(32),
        Object.entries(r.reports)
          .map(([k, v]) => `${k}:${v}`)
          .join(", "),
        "|",
        r.typeErrors.join(" ").slice(0, 170),
        "|",
        row.differs.map((d) => d.where).join("; ")
      );
      rmSync(dir, { force: true, recursive: true });
    }
  }
  if (wrong.length > 0) {
    console.error(wrong.join("\n"));
    process.exitCode = 1;
    return;
  }
  l.writeJson(join(l.EXAMPLES_DIR, "examples.json"), out);
};
main();
