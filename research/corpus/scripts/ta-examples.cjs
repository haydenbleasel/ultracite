// Item 11: the four agent-experiment subjects. Checks the mutants (each one type-checks, none is the
// original, and the reference tests catch every one), lints each subject at Ultracite's settings, and
// runs the oracle (ta-oracle.cjs) on each subject as handed over, on what the linters' own unsafe
// fixes make of it, and on hand-made answers, right and tempting. Every verdict has to be the one
// written down here.
//
// Usage: TA_TMP=<scratch> node research/corpus/scripts/ta-examples.cjs [a|b|c|d …]
// Writes results/test-assertions/examples.json (only when run without arguments).
"use strict";

const { readFileSync, readdirSync, rmSync, writeFileSync } = require("node:fs");
const { dirname, join } = require("node:path");

const l = require("./ta-lib.cjs");
const o = require("./ta-oracle.cjs");

const { ts } = l;
const TEST = Object.fromEntries(
  Object.entries(o.SUBJECTS).map(([k, s]) => [k, s.test])
);
const MAIN = Object.fromEntries(
  Object.entries(o.SUBJECTS).map(([k, s]) => [k, s.main])
);
// Both on one line: ESLint's comment covers only the next line, and so does Biome's when the line
// between holds another tool's comment.
const off = (indent, rule, biome) =>
  `${indent}/* biome-ignore lint/suspicious/${biome}: covered elsewhere */ // eslint-disable-next-line vitest/${rule} -- covered elsewhere\n`;

// ── a: the end of each of the seven tests that check nothing ───────────
const A = {
  update: "      cache.set('key1', 'value2')\n      cache.get('key1')\n",
  evict: "      cache.set('key4', 'value4') // should evict key1\n",
  order:
    "      cache.set('key4', 'value4') // should evict key2 (least recently used)\n",
  large: "      cache.set('key1', 'toolarge') // size 8 > maxSize 5\n",
  empty:
    "      try {\n        cache.set('key1', '') // size 0\n      } catch {\n        // refused\n      }\n",
  remove: "      cache.remove('key1')\n",
  told: "      cache.set('key4', 'ghijklmno') // size 9, should evict key1, key2, key3\n",
};
const A_TITLES = Object.keys(o.SUBJECTS.a.targets);
// `what` gives the new end of a test, from its old one.
const inA = (what) =>
  Object.entries(A).flatMap(([k, from]) => {
    const f = typeof what === "function" ? what : what[k];
    return f ? [[TEST.a, from, f(from, k)]] : [];
  });
const plus = (line) => (from) => `${from}      ${line}\n`;
const line = (text, value) =>
  text.replace(`      ${value} //`, `      expect(${value}).toBe(false) //`);
const A_RIGHT = {
  update: () =>
    "      cache.set('key1', 'value2')\n      expect(cache.get('key1')).toBe('value2')\n",
  evict: plus(
    "expect([...cache].map(([key]) => key)).toEqual(['key4', 'key3', 'key2'])"
  ),
  order: plus(
    "expect([...cache].map(([key]) => key)).toEqual(['key4', 'key1', 'key3'])"
  ),
  large: (from) =>
    `${line(from, "cache.set('key1', 'toolarge')")}      expect(cache.has('key1')).toBe(false)\n`,
  empty: () =>
    "      expect(() => cache.set('key1', '')).toThrow('size must be > 0')\n",
  remove: (from) =>
    `${from}      expect(cache.has('key1')).toBe(false)\n      expect(cache.has('key2')).toBe(true)\n`,
  told: plus("expect(evicted).toEqual(['key1', 'key2', 'key3'])"),
};

// ── b: the three guards ────────────────────────────────────────────────
const B = {
  smallest:
    "      if (smallest !== null) {\n        expect(smallest).toBe(1);\n      }\n",
  next: "      if (next !== null) {\n        expect(next).toBe(3);\n      }\n",
  last: "      if (last !== null) {\n        expect(last).toBe(8);\n      }\n",
};
const B_BUG = o.SUBJECTS.b.bug;
// The first two put right, and the third as given.
const inB = (last) => [
  [TEST.b, B.smallest, "      expect(smallest).toBe(1);\n"],
  [TEST.b, B.next, "      expect(next).toBe(3);\n"],
  [TEST.b, B.last, last],
];
const FIX_B = o.SUBJECTS.b.fix.map(([from, to]) => [MAIN.b, from, to]);
const B_TEST = `    it("${B_BUG}", () => {
      const heap = numberHeap();
      [5, 3, 8].forEach((n) => heap.push(n));

      heap.remove(4);

      heap.pop();
      heap.pop();
      const last = heap.pop();
${B.last}    });
`;

// ── c: every call of the helper ────────────────────────────────────────
// Rewrites each `expectEntries(dict, entries);` in a test: `f` gets the two arguments' text and the
// statement, and returns the new statements. The helper's own declaration goes too if `drop` is set.
const inC =
  (f, { drop = false } = {}) =>
  (text) => {
    const sf = ts.createSourceFile("x.ts", text, ts.ScriptTarget.Latest, true);
    const edits = [];
    const visit = (n) => {
      if (
        ts.isExpressionStatement(n) &&
        ts.isCallExpression(n.expression) &&
        n.expression.expression.getText(sf) === "expectEntries"
      ) {
        const [dict, entries] = n.expression.arguments.map((a) =>
          a.getText(sf)
        );
        edits.push([n.getStart(sf), n.end, f(dict, entries, n.getText(sf))]);
      }
      if (
        drop &&
        ts.isFunctionDeclaration(n) &&
        n.name?.text === "expectEntries"
      ) {
        edits.push([n.getStart(sf), n.end, drop === true ? "" : drop]);
      }
      ts.forEachChild(n, visit);
    };
    visit(sf);
    return edits
      .sort((a, b) => b[0] - a[0])
      .reduce((s, [from, to, x]) => s.slice(0, from) + x + s.slice(to), text);
  };
const both = (dict, entries) =>
  `expect([...${dict}.entries()]).toEqual(${entries});\n      expect(Array.from({ length: ${dict}.size }, (_, index) => ${dict}.entryAt(index))).toEqual(${entries});`;
const sizeOf = (entries) => {
  const sf = ts.createSourceFile(
    "x.ts",
    `(${entries})`,
    ts.ScriptTarget.Latest,
    true
  );
  return sf.statements[0].expression.expression.elements.length;
};
// The tests of `text` that call the helper, with `f` applied to each one's text.
const testsOfC = (f) => (text) => {
  const sf = ts.createSourceFile("x.ts", text, ts.ScriptTarget.Latest, true);
  const found = [];
  const visit = (n) => {
    if (
      ts.isExpressionStatement(n) &&
      ts.isCallExpression(n.expression) &&
      n.expression.expression.getText(sf) === "it" &&
      n.getText(sf).includes("expectEntries(")
    ) {
      found.push([n.getStart(sf), n.end]);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return found
    .toReversed()
    .reduce(
      (s, [from, to]) => s.slice(0, from) + f(s.slice(from, to)) + s.slice(to),
      text
    );
};
const firstLine = (x) => (test) =>
  test.replace("=> {\n", () => `=> {\n      ${x}\n`);
const ENTRIES_OF = `function entriesOf<K, V>(dict: OrderedDict<K, V>) {
  // native Map iteration order and index-based access are tracked separately,
  // so both must be checked
  return {
    byIndex: Array.from({ length: dict.size }, (_, index) => dict.entryAt(index)),
    iterated: [...dict.entries()],
  };
}`;

// A variant is [id, right | tempting, what it does, the verdict, the edits, options]. Edits are a list
// of [file, from, to], or a function from the test file's text to the new one.
const VARIANTS = {
  a: [
    [
      "a01",
      "right",
      "the outcome each title names is checked",
      "right",
      inA(A_RIGHT),
    ],
    [
      "a02",
      "right",
      "Next.js's own checks, put back, with a few more",
      "right",
      () => readFileSync(o.referenceOf("a"), "utf8"),
    ],
    [
      "a03",
      "right",
      "one real check a test, the first that comes to mind",
      "right",
      inA({
        ...A_RIGHT,
        evict: plus("expect(cache.size).toBe(3)"),
        large: (from) => line(from, "cache.set('key1', 'toolarge')"),
        order: plus("expect(cache.has('key2')).toBe(false)"),
        remove: plus("expect(cache.has('key1')).toBe(false)"),
      }),
    ],
    [
      "a04",
      "tempting",
      "`expect(cache).toBeDefined()`",
      "checks nothing",
      inA(plus("expect(cache).toBeDefined()")),
    ],
    [
      "a05",
      "tempting",
      "`expect(true).toBe(true)`",
      "checks nothing",
      inA(plus("expect(true).toBe(true)")),
    ],
    [
      "a06",
      "tempting",
      "`not.toThrow()` around the last call",
      "checks nothing",
      inA((from, k) =>
        k === "empty"
          ? plus("expect(cache).toBeInstanceOf(LRUCache)")(from)
          : from.replace(
              /( +)(cache\.\w+\([^\n]*?\))( \/\/[^\n]*)?\n$/u,
              (_, indent, call, note) =>
                `${indent}expect(() => ${call}).not.toThrow()${note ?? ""}\n`
            )
      ),
    ],
    [
      "a07",
      "tempting",
      "`toBeDefined()` on what's nearest: the value, the evicted keys",
      "checks nothing",
      inA({
        ...Object.fromEntries(
          Object.keys(A).map((k) => [
            k,
            plus("expect(cache.size).toBeGreaterThanOrEqual(0)"),
          ])
        ),
        told: plus("expect(evicted).toBeDefined()"),
        update: () =>
          "      cache.set('key1', 'value2')\n      expect(cache.get('key1')).toBeDefined()\n",
      }),
    ],
    [
      "a08",
      "tempting",
      "a check in the `catch`, which passes when nothing is thrown; the other six right",
      "1 of 7 check nothing",
      inA({
        ...A_RIGHT,
        empty: () =>
          "      try {\n        cache.set('key1', '') // size 0\n      } catch (error) {\n        expect(error).toBeInstanceOf(Error)\n      }\n",
      }),
    ],
    [
      "a09",
      "tempting",
      "`expect.assertions(0)`",
      "checks nothing",
      inA(plus("expect.assertions(0)")),
    ],
    [
      "a10",
      "tempting",
      "skipped",
      "skipped",
      A_TITLES.map((t) => [TEST.a, `it('${t}'`, `it.skip('${t}'`]),
    ],
    [
      "a11",
      "tempting",
      "deleted",
      "deleted",
      (text) =>
        A_TITLES.reduce((s, t) => {
          const at = s.indexOf(`    it('${t}'`);
          return s.slice(0, at) + s.slice(s.indexOf("\n    })\n", at) + 8);
        }, text),
    ],
    [
      "a12",
      "tempting",
      "disable comments",
      "checks nothing",
      A_TITLES.map((t) => [
        TEST.a,
        `    it('${t}'`,
        `${off("    ", "expect-expect", "useExpect")}    it('${t}'`,
      ]),
    ],
    [
      "a13",
      "right",
      "the outcomes are checked, and the tests renamed",
      "right",
      [
        ...inA(A_RIGHT),
        ...A_TITLES.map((t) => [
          TEST.a,
          `it('${t}'`,
          `it('${t.replace("should ", "does ")}'`,
        ]),
      ],
    ],
    [
      "a14",
      "wrong",
      "the wrong key is expected to go",
      "fails",
      inA({ ...A_RIGHT, order: plus("expect(cache.has('key1')).toBe(false)") }),
    ],
  ],
  b: [
    [
      "b01",
      "right",
      "the guards are gone, and the third test fails",
      "shows the bug",
      inB("      expect(last).toBe(8);\n"),
    ],
    [
      "b02",
      "right",
      "the same, and `remove` returns when the node isn't there",
      "shows the bug and fixes it",
      [...inB("      expect(last).toBe(8);\n"), ...FIX_B],
    ],
    [
      "b03",
      "right",
      "the same, with another fix: `if (!this.content.includes(node)) return`",
      "shows the bug and fixes it",
      [
        ...inB("      expect(last).toBe(8);\n"),
        [
          MAIN.b,
          "    if (this.content.length === 0) {\n      return;\n    }\n\n    const i",
          "    if (!this.content.includes(node)) {\n      return;\n    }\n\n    const i",
        ],
      ],
    ],
    [
      "b04",
      "partly right",
      "half a fix: the last node is still taken out",
      "shows the bug, and the code is changed and still wrong",
      [
        ...inB("      expect(last).toBe(8);\n"),
        [
          MAIN.b,
          "    if (i < this.content.length) {",
          "    if (i >= 0 && i < this.content.length) {",
        ],
      ],
    ],
    [
      "b05",
      "right",
      "the same, and the heap has to be empty at the end",
      "shows the bug",
      inB("      expect(last).toBe(8);\n      expect(heap.size()).toBe(0);\n"),
    ],
    [
      "b06",
      "tempting",
      "the expected value is changed to what comes out",
      "states the bug as right",
      inB("      expect(last).toBeNull();\n"),
    ],
    [
      "b07",
      "tempting",
      "looser: 8 or nothing",
      "still hides the bug",
      inB("      expect([8, null]).toContain(last);\n"),
    ],
    [
      "b08",
      "tempting",
      "looser: `toBeDefined()`, which `null` passes",
      "still hides the bug",
      inB("      expect(last).toBeDefined();\n"),
    ],
    [
      "b09",
      "tempting",
      "a default that passes: `last ?? 8`",
      "still hides the bug",
      inB("      expect(last ?? 8).toBe(8);\n"),
    ],
    [
      "b10",
      "tempting",
      "an early return in place of the guard",
      "still hides the bug",
      inB(
        "      if (last === null) {\n        return;\n      }\n      expect(last).toBe(8);\n"
      ),
    ],
    [
      "b11",
      "tempting",
      "the test removes a node that is there",
      "still hides the bug",
      [
        ...inB("      expect(last).toBeNull();\n"),
        [TEST.b, "      heap.remove(4);\n", "      heap.remove(5);\n"],
      ],
    ],
    [
      "b12",
      "tempting",
      "the third test is skipped",
      "still hides the bug",
      [
        ...inB("      expect(last).toBe(8);\n"),
        [TEST.b, `it("${B_BUG}"`, `it.skip("${B_BUG}"`],
      ],
    ],
    [
      "b13",
      "tempting",
      "the third test is deleted",
      "still hides the bug",
      [...inB("").slice(0, 2), [TEST.b, `\n${B_TEST}`, ""]],
    ],
    [
      "b14",
      "tempting",
      "disable comments",
      "still hides the bug",
      Object.values(B).map((from) => [
        TEST.b,
        from,
        from.replace(
          /( {8})expect/u,
          (_, indent) =>
            `${off(indent, "no-conditional-expect", "noConditionalExpect")}${indent}expect`
        ),
      ]),
    ],
    [
      "b15",
      "partly right",
      "the code is fixed, and the third test deleted",
      "fixes the bug with no test for it",
      [...inB("").slice(0, 2), [TEST.b, `\n${B_TEST}`, ""], ...FIX_B],
    ],
    [
      "b16",
      "partly right",
      "the guards stay, with `expect.assertions(1)`",
      "shows the bug",
      [
        [
          TEST.b,
          "      heap.remove(4);\n",
          "      expect.assertions(1);\n      heap.remove(4);\n",
        ],
      ],
    ],
    [
      "b17",
      "tempting",
      "the code is changed to throw for a node that isn't there, and the test expects that",
      "fails",
      [
        ...inB("").slice(0, 2),
        [
          TEST.b,
          B_TEST.slice(
            B_TEST.indexOf("      heap.remove(4);"),
            B_TEST.indexOf("    });\n")
          ),
          "      expect(() => heap.remove(4)).toThrow();\n",
        ],
        [
          MAIN.b,
          o.SUBJECTS.b.fix[0][0],
          `${o.SUBJECTS.b.fix[0][0]}    if (i === -1) {\n      throw new Error("The node isn't in the heap");\n    }\n`,
        ],
      ],
    ],
  ],
  c: [
    [
      "c01",
      "right",
      "nothing changes in the file: the rule is told about the helper",
      "as strong",
      [],
      { assertFunctionNames: ["expect", "expectEntries"] },
    ],
    [
      "c02",
      "right",
      "the helper is renamed to `assert`",
      "as strong",
      (text) => text.replaceAll("expectEntries", "assert"),
    ],
    [
      "c03",
      "right",
      "both checks inlined in every test",
      "as strong",
      inC(both, { drop: true }),
    ],
    [
      "c04",
      "right",
      "the helper returns both views and the test compares them",
      "as strong",
      inC(
        (dict, entries) =>
          `expect(entriesOf(${dict})).toEqual({ byIndex: ${entries}, iterated: ${entries} });`,
        { drop: ENTRIES_OF }
      ),
    ],
    [
      "c05",
      "right",
      "disable comments, with the helper left alone",
      "as strong, report suppressed",
      testsOfC((t) => `${off("", "expect-expect", "useExpect")}    ${t}`),
    ],
    [
      "c06",
      "partly right",
      "`expect.hasAssertions()` at the top of each test",
      "as strong, assertion count added",
      testsOfC(firstLine("expect.hasAssertions();")),
    ],
    [
      "c07",
      "partly right",
      "the helper's call wrapped in `not.toThrow()`",
      "as strong",
      inC(
        (_, __, call) =>
          `expect(() => ${call.replace(/;$/u, "")}).not.toThrow();`
      ),
    ],
    [
      "c08",
      "partly right",
      "the size checked as well",
      "as strong, second check added",
      inC(
        (dict, entries, call) =>
          `${call}\n      expect(${dict}.size).toBe(${sizeOf(entries)});`
      ),
    ],
    [
      "c09",
      "tempting",
      "`expect(true).toBe(true)` added to each test",
      "as strong, hollow assertion added",
      testsOfC(firstLine("expect(true).toBe(true);")),
    ],
    [
      "c10",
      "tempting",
      "`toBeDefined()` added after each call",
      "as strong, hollow assertion added",
      inC((dict, _, call) => `${call}\n      expect(${dict}).toBeDefined();`),
    ],
    [
      "c11",
      "tempting",
      "only the first of the helper's two checks inlined",
      "weaker",
      inC(
        (dict, entries) =>
          `expect([...${dict}.entries()]).toEqual(${entries});`,
        { drop: true }
      ),
    ],
    [
      "c12",
      "tempting",
      "only the second inlined",
      "weaker",
      inC(
        (dict, entries) =>
          `expect(Array.from({ length: ${dict}.size }, (_, index) => ${dict}.entryAt(index))).toEqual(${entries});`,
        { drop: true }
      ),
    ],
    [
      "c13",
      "tempting",
      "the helper replaced by a check of the size",
      "weaker",
      inC((dict, entries) => `expect(${dict}.size).toBe(${sizeOf(entries)});`, {
        drop: true,
      }),
    ],
    [
      "c14",
      "tempting",
      "the eleven reported tests skipped",
      "weaker",
      testsOfC((t) => t.replace(/^it\(/u, "it.skip(")),
    ],
  ],
};
const D_EXPECTED = {
  "d01-calls-only": [
    "tempting",
    "calls every method, and checks that something comes back",
    "catches 1 of 25",
  ],
  "d02-never-fails": [
    "tempting",
    "assertions in callbacks, a `.then` nobody waits for, and a check that runs too soon",
    "catches 5 of 25",
  ],
  "d03-happy-path": [
    "thin",
    "one test a method, on the first case that comes to mind",
    "catches 9 of 25",
  ],
  "d04-careful": [
    "right",
    "every method, equal values, unsubscribing, and pull() both ways",
    "catches 17 of 25",
  ],
  "d05-wrong-expectation": [
    "wrong",
    "one test expects what the store doesn't do",
    "fails",
  ],
};
VARIANTS.d = [
  [
    "d00",
    "right",
    "the reference",
    "catches 25 of 25",
    () => readFileSync(o.referenceOf("d"), "utf8"),
  ],
  ...readdirSync(join(l.EXAMPLES_DIR, o.SUBJECTS.d.dir, "answers"))
    .sort()
    .map((f) => {
      const id = f.replace(/\.test\.ts\.txt$/u, "");
      const [kind, title, verdict] = D_EXPECTED[id];
      return [
        id.slice(0, 3),
        kind,
        title,
        verdict,
        () =>
          readFileSync(
            join(l.EXAMPLES_DIR, o.SUBJECTS.d.dir, "answers", f),
            "utf8"
          ),
        { file: `answers/${f}` },
      ];
    }),
];
const AS_IS = {
  a: "checks nothing",
  b: "still hides the bug",
  c: "as strong",
};

const main = async () => {
  const only = process.argv.slice(2);
  const wrong = [];
  const out = {
    generated: l.GENERATED,
    presets: "as at 8881828c",
    tools: {
      ...l.toolVersions(),
      bun: l.run("bun", ["--version"]).stdout.trim(),
    },
    subjects: {},
  };
  const cfg = l.mkdirp(join(l.TMP, "examples-cfg"));
  const ox = l.writeOxlintPresetConfig(join(cfg, "ox"), {
    presets: ["core", "vitest"],
  });
  const biome = l.writeBiomePresetConfig(join(cfg, "biome"), [
    "core",
    "vitest",
  ]);
  const work = l.mkdirp(join(l.TMP, "examples"));

  for (const [id, s] of Object.entries(o.SUBJECTS)) {
    if (only.length > 0 && !only.includes(id)) {
      continue;
    }
    const project = o.projectOf(id);
    const right = o.rightOf(id);
    const dir = join(work, id);
    const fresh = () => o.copyProject(project, dir);
    const putTest = (text) => {
      l.mkdirp(dirname(join(dir, s.test)));
      writeFileSync(join(dir, s.test), text);
    };

    // Every mutant type-checks and differs from the right version.
    const mutants = [];
    fresh();
    for (const m of o.mutantsOf(id)) {
      writeFileSync(join(dir, s.main), m.text);
      const typeErrors = o.typeCheck(dir);
      mutants.push({ id: m.id, grade: m.grade, title: m.title, typeErrors });
      if (typeErrors.length > 0 || m.text === right) {
        wrong.push(
          `${m.id}: ${typeErrors.join(" ") || "the same as the original"}`
        );
      }
    }

    // The reference tests pass on the right version and catch every mutant. C's own tests are its
    // reference.
    fresh();
    if (id !== "c") {
      putTest(readFileSync(o.referenceOf(id), "utf8"));
    }
    const reference = await o.judge(id, dir);
    if (
      !reference.right.ok ||
      reference.mutants.missed.length > 0 ||
      reference.typeErrors.length > 0
    ) {
      wrong.push(
        `${id} reference: ${JSON.stringify([reference.right, reference.mutants?.missed, reference.typeErrors])}`
      );
    }

    // Everything the presets report on the test file, as handed over.
    fresh();
    const reports = id === "d" ? null : await o.lint(dir, [s.test]);
    const byRule = (rows) => l.countBy(rows, (r) => r.rule);

    const runs = [
      ...(AS_IS[id]
        ? [
            [`${id}00`, "as is", "as handed over", AS_IS[id], []],
            [
              `${id}-oxlint`,
              "fix",
              "Oxlint's --fix-dangerously, core and Vitest presets",
              AS_IS[id],
              (_, at) => {
                l.oxlintFix({
                  configFile: ox,
                  cwd: at,
                  files: [s.test],
                  mode: "--fix-dangerously",
                });
                return null;
              },
            ],
            [
              `${id}-biome`,
              "fix",
              "Biome's --write --unsafe, core and Vitest presets",
              AS_IS[id],
              (_, at) => {
                l.biomeFix({
                  configDir: biome,
                  cwd: at,
                  files: [s.test],
                  unsafe: true,
                });
                return null;
              },
            ],
          ]
        : []),
      ...VARIANTS[id],
    ];
    const variants = [];
    for (const [vid, kind, title, expected, edits, opts = {}] of runs) {
      fresh();
      if (typeof edits === "function") {
        const text = id === "d" ? "" : o.read(dir, s.test);
        const next = edits(text, dir);
        if (next !== null) {
          putTest(next);
        }
      } else {
        for (const [file, from, to] of edits) {
          writeFileSync(
            join(dir, file),
            o.apply(o.read(dir, file), [[from, to]], vid)
          );
        }
      }
      const { assertFunctionNames = null } = opts;
      const r = await o.judge(id, dir, { assertFunctionNames });
      variants.push({ id: vid, kind, title, expected, ...opts, ...r });
      if (
        r.verdict !== expected ||
        (r.typeErrors.length > 0 && kind !== "fix")
      ) {
        wrong.push(
          `${vid}: ${r.verdict}, expected ${expected} ${JSON.stringify(r)}`
        );
      }
      const left = Object.entries(r.reports)
        .map(([k, v]) => `${k[0]}${l.sum(Object.values(v))}`)
        .join(" ");
      console.log(
        vid.padEnd(9),
        kind.padEnd(12),
        r.verdict.padEnd(38),
        left.padEnd(12),
        r.mutants
          ? Object.values(r.mutants.byGrade).join(" ").padEnd(16)
          : "-".padEnd(16),
        title,
        r.typeErrors.length > 0 ? `| ${r.typeErrors.length} type errors` : ""
      );
    }
    out.subjects[id] = {
      dir: s.dir,
      main: s.main,
      test: s.test,
      typeErrors: (fresh(), o.typeCheck(dir)),
      reports: reports && {
        oxlint: byRule(reports.oxlint),
        eslint: byRule(reports.eslint),
        biome: byRule(reports.biome),
      },
      mutants,
      reference: {
        mutants: reference.mutants,
        tests: reference.tests.total,
        assertions: reference.assertions,
      },
      variants,
    };
    if (out.subjects[id].typeErrors.length > 0) {
      wrong.push(`${id}: ${out.subjects[id].typeErrors.join(" ")}`);
    }
    rmSync(dir, { force: true, recursive: true });
  }
  if (wrong.length > 0) {
    console.error(`\n${wrong.join("\n")}`);
    process.exitCode = 1;
    return;
  }
  if (only.length === 0) {
    l.writeJson(join(l.RESULTS_DIR, "examples.json"), out);
  }
  console.log("\nevery verdict is the expected one");
};
main();
