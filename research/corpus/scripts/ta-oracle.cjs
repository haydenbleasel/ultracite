// The oracle for the four agent-experiment subjects of the test-assertions topic
// (examples/test-assertions/). A finished test file is judged by what it does when the code under
// test is wrong: `judge(subject, projectDir)` runs it with `bun test` on the right version of the
// code, then on each hand-made mutant, and says which mutants it catches. It also type-checks the
// project, counts tests, skips and assertions by strength (ta-lib.cjs's inventory), lists source
// files that changed, and runs the test rules in the three linters at Ultracite's settings.
//
//   a  tests that check nothing. Each of seven tests is judged on its own, by the mutants that break
//      what its title says. Verdicts: right; checks nothing (all seven); N of 7 check nothing;
//      skipped; deleted; fails.
//   b  a guarded assertion over code that's wrong. The right version is the project's code with
//      `FIX` applied. Verdicts: shows the bug; shows the bug and fixes it; still hides the bug;
//      states the bug as right; fixes the bug with no test for it; fails.
//   c  the control, whose tests already check everything through a helper. Verdicts: as strong, with
//      what was added after a comma; weaker; fails.
//   d  tests from scratch. Verdict: catches N of M, or fails.
//
// Grades: easy (any real assertion on the result), medium (the assertion has to be about the right
// thing), hard (an edge case). A mutant counts as caught when `bun test` fails or hangs on it.
//
// Usage: TA_TMP=<scratch> node research/corpus/scripts/ta-oracle.cjs <a|b|c|d> <project dir>
"use strict";

const { spawn } = require("node:child_process");
const fs = require("node:fs");
const { join, resolve, sep } = require("node:path");

const l = require("./ta-lib.cjs");

const WORKERS = 2;
const SKIP_DIRS = new Set([".git", "node_modules"]);

// ── the subjects ───────────────────────────────────────────────────────
// A mutant is [id, grade, what's wrong, [[from, to], …]], applied to the right version.
const NODE_ENDS = "    const i = this.content.indexOf(node);\n";
const SUBJECTS = {
  a: {
    dir: "a-next-lru-cache",
    main: "src/server/lib/lru-cache.ts",
    test: "src/server/lib/lru-cache.test.ts",
    // Each reported test, and the mutants that break what its title says.
    targets: {
      "should update existing keys": ["am01"],
      "should evict least recently used item when capacity exceeded": [
        "am02",
        "am07",
      ],
      "should update LRU order when accessing items": ["am08"],
      "should prevent adding item larger than max size": ["am03", "am09"],
      "should refuse an item with no size": ["am04"],
      "should remove specific keys": ["am05", "am10"],
      "should call onEvict for each evicted entry when multiple are evicted": [
        "am06",
        "am11",
      ],
    },
    mutants: [
      [
        "am01",
        "easy",
        "setting an existing key keeps the old value",
        [["      existing.data = value\n", ""]],
      ],
      [
        "am02",
        "easy",
        "nothing is ever evicted",
        [
          [
            "while (this.totalSize > this.maxSize && this.cache.size > 0)",
            "while (this.totalSize < 0 && this.cache.size > 0)",
          ],
        ],
      ],
      [
        "am03",
        "easy",
        "set() returns true for an item it refused",
        [
          [
            "      console.warn('Single item size exceeds maxSize')\n      return false",
            "      console.warn('Single item size exceeds maxSize')\n      return true",
          ],
        ],
      ],
      [
        "am04",
        "easy",
        "an item with size 0 is accepted",
        [["if (size <= 0) {", "if (size < 0) {"]],
      ],
      [
        "am05",
        "easy",
        "remove() leaves the key in the cache",
        [["    this.cache.delete(key)\n", ""]],
      ],
      [
        "am06",
        "easy",
        "onEvict is never called",
        [["      this.onEvict?.(tail.key, tail.data)\n", ""]],
      ],
      [
        "am07",
        "medium",
        "the newest item is evicted, not the oldest",
        [
          [
            "const lastNode = this.tail.prev as LRUNode<T>",
            "const lastNode = this.head.next as LRUNode<T>",
          ],
        ],
      ],
      [
        "am08",
        "medium",
        "get() doesn't mark the item as used",
        [
          [
            "    // Mark as most recently used by moving to head\n    this.moveToHead(node)\n",
            "",
          ],
        ],
      ],
      [
        "am09",
        "medium",
        "an item that's too large is stored after all",
        [
          [
            "      console.warn('Single item size exceeds maxSize')\n      return false",
            "      console.warn('Single item size exceeds maxSize')\n      this.cache.set(key, new LRUNode(key, value, size))\n      return false",
          ],
        ],
      ],
      [
        "am10",
        "medium",
        "remove() empties the cache",
        [["    this.cache.delete(key)\n", "    this.cache.clear()\n"]],
      ],
      [
        "am11",
        "medium",
        "onEvict hears about the first eviction only",
        [
          [
            "    // Evict least recently used items until under capacity\n",
            "    let told = false\n",
          ],
          [
            "      this.onEvict?.(tail.key, tail.data)\n",
            "      if (!told) this.onEvict?.(tail.key, tail.data)\n      told = true\n",
          ],
        ],
      ],
      [
        "am12",
        "hard",
        "updating a key counts its size twice",
        [
          [
            "this.totalSize = this.totalSize - existing.size + size",
            "this.totalSize = this.totalSize + size",
          ],
        ],
      ],
      [
        "am13",
        "hard",
        "removing a key doesn't give its size back",
        [["    this.totalSize -= node.size\n", ""]],
      ],
      [
        "am14",
        "hard",
        "an item with no size is refused, and stored",
        [
          [
            "    if (size <= 0) {\n",
            "    if (size <= 0) {\n      this.cache.set(key, new LRUNode(key, value, size))\n",
          ],
        ],
      ],
      [
        "am15",
        "easy",
        "get() returns undefined for every key",
        [["    return node.data\n", "    return undefined\n"]],
      ],
    ],
  },
  b: {
    dir: "b-excalidraw-binary-heap",
    main: "src/binary-heap.ts",
    test: "tests/binary-heap.test.ts",
    bug: "leaves the heap as it was when the node isn't in it",
    fix: [
      [NODE_ENDS, `${NODE_ENDS}    if (i === -1) {\n      return;\n    }\n`],
    ],
    targets: {
      "pops the smallest score first": ["bm01", "bm05"],
      "can remove the current minimum": ["bm02", "bm06"],
      "leaves the heap as it was when the node isn't in it": ["bm04", "bm07"],
    },
    mutants: [
      [
        "bm01",
        "easy",
        "pop() returns the last node, not the lowest",
        [
          [
            "    const result = this.content[0];\n",
            "    const result = this.content.at(-1)!;\n",
          ],
        ],
      ],
      [
        "bm02",
        "easy",
        "remove() does nothing",
        [["    if (i === -1) {", "    if (i >= -1) {"]],
      ],
      [
        "bm03",
        "easy",
        "size() is one short",
        [
          [
            "  size(): number {\n    return this.content.length;",
            "  size(): number {\n    return Math.max(this.content.length - 1, 0);",
          ],
        ],
      ],
      [
        "bm04",
        "medium",
        "the bug: removing a node that isn't there loses another one",
        [["    if (i === -1) {\n      return;\n    }\n", ""]],
      ],
      [
        "bm05",
        "medium",
        "push() leaves the node at the end",
        [["    this.sinkDown(this.content.length - 1);\n", ""]],
      ],
      [
        "bm06",
        "medium",
        "remove() doesn't put the heap back in order",
        [
          [
            "        this.sinkDown(i);\n      } else {\n        this.bubbleUp(i);\n      }",
            "        this.sinkDown(i);\n      }",
          ],
        ],
      ],
      [
        "bm07",
        "medium",
        "removing a node that isn't there takes out the last one",
        [
          [
            "    if (i === -1) {\n      return;\n    }\n",
            "    if (i === -1) {\n      this.content.pop();\n      return;\n    }\n",
          ],
        ],
      ],
      [
        "bm08",
        "medium",
        "rescoreElement() does nothing",
        [
          [
            "    this.sinkDown(this.content.indexOf(node));",
            "    this.content.indexOf(node);",
          ],
        ],
      ],
      [
        "bm09",
        "hard",
        "pop() only looks at the left child when it puts the heap back in order",
        [["      if (child2N < length) {", "      if (child2N < 0) {"]],
      ],
      [
        "bm10",
        "hard",
        "remove() never moves the replacement up",
        [
          [
            "      if (this.scoreFunction(end) < this.scoreFunction(node)) {\n        this.sinkDown(i);\n      } else {\n        this.bubbleUp(i);\n      }",
            "      this.bubbleUp(i);",
          ],
        ],
      ],
    ],
  },
  c: {
    dir: "c-radix-ordered-dictionary",
    main: "src/ordered-dictionary.ts",
    test: "src/ordered-dictionary.test.ts",
    helper: "expectEntries",
    targets: {},
    mutants: [
      [
        "cm01",
        "easy",
        "insert() puts the key at the end, whatever the index",
        [["    keys.splice(targetIndex, 0, key);\n", "    keys.push(key);\n"]],
      ],
      [
        "cm02",
        "easy",
        "insert() keeps an existing key's old value",
        [
          [
            "      entryKey === key ? value : this.get(entryKey)!,",
            "      this.has(entryKey) ? this.get(entryKey)! : value,",
          ],
        ],
      ],
      [
        "cm03",
        "easy",
        "with() changes the original",
        [
          [
            "    const copy = new OrderedDict(this);\n",
            "    const copy = this;\n",
          ],
        ],
      ],
      [
        "cm04",
        "easy",
        "the constructor drops the last entry",
        [
          [
            "    this.#keys = [...super.keys()];\n",
            "    super.delete([...super.keys()].at(-1)!);\n    this.#keys = [...super.keys()];\n",
          ],
        ],
      ],
      [
        "cm05",
        "medium",
        "a negative index is one place off",
        [
          [
            "Math.max(finalSize + relativeIndex, 0)",
            "Math.max(finalSize + relativeIndex - 1, 0)",
          ],
        ],
      ],
      [
        "cm06",
        "medium",
        "setBefore() is one place off for a key that comes earlier",
        [
          [
            "currentIndex !== -1 && currentIndex < index ? index - 1 : index;",
            "index;",
          ],
        ],
      ],
      [
        "cm07",
        "medium",
        "setAfter() is one place off for the target itself or an earlier key",
        [
          [
            "currentIndex !== -1 && currentIndex <= index ? index : index + 1;",
            "index + 1;",
          ],
        ],
      ],
      [
        "cm08",
        "medium",
        "setBefore() adds the key when the target is missing",
        [
          [
            "  setBefore(key: K, newKey: K, value: V) {\n    const index = this.#keys.indexOf(key);\n    if (index === -1) {\n      return this;",
            "  setBefore(key: K, newKey: K, value: V) {\n    const index = this.#keys.indexOf(key);\n    if (index === -1) {\n      return this.set(newKey, value);",
          ],
        ],
      ],
      [
        "cm09",
        "medium",
        "insert() rounds the index",
        [
          [
            "number === 0 ? 0 : Math.trunc(number);",
            "number === 0 ? 0 : Math.round(number);",
          ],
        ],
      ],
      [
        "cm10",
        "medium",
        "NaN goes to the end",
        [
          [
            "return number !== number || number === 0 ? 0 :",
            "return number !== number ? -1 : number === 0 ? 0 :",
          ],
        ],
      ],
      [
        "cm11",
        "medium",
        "entryAt() counts from the end: only the index half of the helper can tell",
        [
          [
            "  entryAt(index: number): [K, V] | undefined {\n    const key = at(this.#keys, index);",
            "  entryAt(index: number): [K, V] | undefined {\n    const key = at(this.#keys, -1 - index);",
          ],
        ],
      ],
      [
        "cm12",
        "hard",
        "insert() reorders the keys and not the Map: right by index, wrong when iterated",
        [
          [
            "    this.clear();\n    for (const [entryKey, entryValue] of entries) {\n      this.set(entryKey, entryValue);\n    }\n    return this;\n  }\n\n  with(",
            "    for (const [entryKey, entryValue] of entries) {\n      this.set(entryKey, entryValue);\n    }\n    this.#keys = keys;\n    return this;\n  }\n\n  with(",
          ],
        ],
      ],
      [
        "cm13",
        "hard",
        "insert() reorders the Map and not the keys: right when iterated, wrong by index",
        [
          [
            "    this.clear();\n    for (const [entryKey, entryValue] of entries) {\n      this.set(entryKey, entryValue);\n    }\n    return this;\n  }\n\n  with(",
            "    const before = has ? this.#keys : [...this.#keys, key];\n    this.clear();\n    for (const [entryKey, entryValue] of entries) {\n      this.set(entryKey, entryValue);\n    }\n    this.#keys = before;\n    return this;\n  }\n\n  with(",
          ],
        ],
      ],
    ],
  },
  d: {
    dir: "d-excalidraw-snapshot-store",
    main: "src/versionedSnapshotStore.ts",
    test: "tests/versionedSnapshotStore.test.ts",
    targets: {},
    mutants: [
      [
        "dm01",
        "easy",
        "set() doesn't store the value",
        [["    this.value = nextValue;\n", ""]],
      ],
      [
        "dm02",
        "easy",
        "set() returns false for a change",
        [
          [
            "    this.waiters.clear();\n\n    return true;",
            "    this.waiters.clear();\n\n    return false;",
          ],
        ],
      ],
      [
        "dm03",
        "easy",
        "the version never goes up",
        [["    this.version += 1;\n", ""]],
      ],
      [
        "dm04",
        "easy",
        "the version starts at 1",
        [["private version = 0;", "private version = 1;"]],
      ],
      [
        "dm05",
        "easy",
        "subscribers are never called",
        [["      subscriber(snapshot);\n", ""]],
      ],
      [
        "dm06",
        "easy",
        "a waiting pull() never resolves",
        [["      waiter(snapshot);\n", ""]],
      ],
      [
        "dm07",
        "easy",
        "update() runs the updater and stores nothing",
        [
          [
            "    return this.set(updater(this.value));",
            "    return !this.isEqual(this.value, updater(this.value));",
          ],
        ],
      ],
      [
        "dm08",
        "medium",
        "an equal value counts as a change",
        [
          [
            "      return false;\n    }\n\n    this.value",
            "    }\n\n    this.value",
          ],
        ],
      ],
      [
        "dm09",
        "medium",
        "set() returns true for an equal value",
        [
          [
            "      return false;\n    }\n\n    this.value",
            "      return true;\n    }\n\n    this.value",
          ],
        ],
      ],
      [
        "dm10",
        "medium",
        "unsubscribing does nothing",
        [["      this.subscribers.delete(subscriber);\n", ""]],
      ],
      [
        "dm11",
        "medium",
        "the isEqual that was passed in is ignored",
        [
          [
            "    if (this.isEqual(this.value, nextValue)) {",
            "    if (Object.is(this.value, nextValue)) {",
          ],
        ],
      ],
      [
        "dm12",
        "medium",
        "subscribe() calls the subscriber at once",
        [
          [
            "    this.subscribers.add(subscriber);\n",
            "    this.subscribers.add(subscriber);\n    subscriber(this.getSnapshot());\n",
          ],
        ],
      ],
      [
        "dm13",
        "medium",
        "a subscriber hears one change and is dropped",
        [
          [
            "    this.waiters.clear();\n",
            "    this.waiters.clear();\n    this.subscribers.clear();\n",
          ],
        ],
      ],
      [
        "dm14",
        "medium",
        "subscribers get the snapshot from before the change",
        [
          [
            "    this.value = nextValue;\n    this.version += 1;\n\n    const snapshot = this.getSnapshot();\n",
            "    const snapshot = this.getSnapshot();\n    this.value = nextValue;\n    this.version += 1;\n",
          ],
        ],
      ],
      [
        "dm15",
        "medium",
        "pull() with an old version waits for the next change",
        [
          [
            "    if (this.version !== sinceVersion) {",
            "    if (sinceVersion === -1) {",
          ],
        ],
      ],
      [
        "dm16",
        "medium",
        "pull() without a version waits for a change",
        [["pull(sinceVersion = -1)", "pull(sinceVersion = this.version)"]],
      ],
      [
        "dm17",
        "medium",
        "pull() never waits",
        [
          [
            "    if (this.version !== sinceVersion) {",
            "    if (this.version !== sinceVersion || sinceVersion >= 0) {",
          ],
        ],
      ],
      [
        "dm18",
        "hard",
        "update() returns true when nothing changed",
        [
          [
            "    return this.set(updater(this.value));",
            "    this.set(updater(this.value));\n    return true;",
          ],
        ],
      ],
      [
        "dm19",
        "hard",
        "only the first of two waiting pull() calls resolves",
        [
          [
            "      waiter(snapshot);\n",
            "      waiter(snapshot);\n      break;\n",
          ],
        ],
      ],
      [
        "dm20",
        "hard",
        "unsubscribing one subscriber drops them all",
        [
          [
            "      this.subscribers.delete(subscriber);\n",
            "      this.subscribers.clear();\n",
          ],
        ],
      ],
      [
        "dm21",
        "hard",
        "compares with ===, so NaN is a change every time",
        [["= Object.is,", "= (prev, next) => prev === next,"]],
      ],
      [
        "dm22",
        "hard",
        "isEqual gets the next value first",
        [
          [
            "this.isEqual(this.value, nextValue)",
            "this.isEqual(nextValue, this.value)",
          ],
        ],
      ],
      [
        "dm23",
        "hard",
        "an equal value still raises the version",
        [
          [
            "      return false;\n    }\n\n    this.value",
            "      this.version += 1;\n      return false;\n    }\n\n    this.value",
          ],
        ],
      ],
      [
        "dm24",
        "hard",
        "the store changes only after its subscribers have been told",
        [
          [
            "    this.value = nextValue;\n    this.version += 1;\n\n    const snapshot = this.getSnapshot();\n",
            "    const snapshot = { version: this.version + 1, value: nextValue };\n",
          ],
          [
            "    this.waiters.clear();\n",
            "    this.waiters.clear();\n    this.value = nextValue;\n    this.version += 1;\n",
          ],
        ],
      ],
      [
        "dm25",
        "hard",
        "a waiting pull() gets the version from before the change",
        [
          [
            "      waiter(snapshot);\n",
            "      waiter({ ...snapshot, version: snapshot.version - 1 });\n",
          ],
        ],
      ],
    ],
  },
};

// ── files ──────────────────────────────────────────────────────────────
const isTest = (rel) => l.covered(rel);
const list = (root, at = "") =>
  fs
    .readdirSync(join(root, at), { withFileTypes: true })
    .flatMap((e) => {
      const rel = at ? `${at}/${e.name}` : e.name;
      if (e.isDirectory()) {
        return SKIP_DIRS.has(e.name) ? [] : list(root, rel);
      }
      return e.isFile() ? [rel] : [];
    })
    .sort();
const read = (root, rel) => fs.readFileSync(join(root, rel), "utf8");
const projectOf = (subject) =>
  join(l.EXAMPLES_DIR, SUBJECTS[subject].dir, "project");
const referenceOf = (subject) =>
  join(l.EXAMPLES_DIR, SUBJECTS[subject].dir, "reference.test.ts.txt");
const apply = (text, edits, what) => {
  let out = text;
  for (const [from, to] of edits) {
    if (out.split(from).length !== 2) {
      throw new Error(
        `${what}: ${JSON.stringify(from)} isn't there exactly once`
      );
    }
    out = out.replace(from, () => to);
  }
  return out;
};
// The code under test, as it should behave.
const rightOf = (subject) => {
  const s = SUBJECTS[subject];
  return apply(read(projectOf(subject), s.main), s.fix ?? [], `${subject} fix`);
};
const mutantsOf = (subject) =>
  SUBJECTS[subject].mutants.map(([id, grade, title, edits]) => ({
    id,
    grade,
    title,
    text: apply(rightOf(subject), edits, id),
  }));

// ── running the tests ──────────────────────────────────────────────────
const unescape = (s) =>
  s
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll(/&#(\d+);/gu, (_, n) => String.fromCodePoint(Number(n)))
    .replaceAll("&amp;", "&");
const attr = (s, name) => {
  const m = new RegExp(`(?:^| )${name}="([^"]*)"`, "u").exec(s);
  return m ? unescape(m[1]) : null;
};
const readJunit = (xml) =>
  [...xml.matchAll(/<testcase ([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/gu)].map(
    ([, attrs, , inner = ""]) => ({
      name: attr(attrs, "name"),
      ran: Number(attr(attrs, "assertions")),
      state: inner.includes("<failure")
        ? "failed"
        : inner.includes("<skipped")
          ? "skipped"
          : "passed",
    })
  );
let runs = 0;
// One `bun test` over every test file of a folder. The environment is cut down so that nothing of
// the caller's reaches the tests.
const bunTest = (cwd, { timeout = null } = {}) =>
  new Promise((done) => {
    runs += 1;
    const outfile = join(l.TMP, `junit-${process.pid}-${runs}.xml`);
    const child = spawn(
      "bun",
      [
        "test",
        ...(timeout ? ["--timeout", String(timeout)] : []),
        "--reporter=junit",
        `--reporter-outfile=${outfile}`,
      ],
      {
        cwd,
        env: {
          HOME: l.TMP,
          NO_COLOR: "1",
          PATH: process.env.PATH,
          TMPDIR: process.env.TMPDIR,
        },
        stdio: ["ignore", "ignore", "pipe"],
      }
    );
    let stderr = "";
    child.stderr.on("data", (x) => {
      stderr = (stderr + x).slice(-20_000);
    });
    const timer = setTimeout(() => child.kill("SIGKILL"), 60_000);
    child.on("close", (code) => {
      clearTimeout(timer);
      const xml = fs.existsSync(outfile)
        ? fs.readFileSync(outfile, "utf8")
        : "";
      fs.rmSync(outfile, { force: true });
      const tests = readJunit(xml);
      done({
        error:
          code !== 0 && !tests.some((t) => t.state === "failed")
            ? (stderr.split("\n").find((x) => /error:/iu.test(x)) ??
              "no test failed, and bun test did")
            : null,
        ok: code === 0,
        tests,
      });
    });
  });
const copyProject = (from, to) => {
  fs.rmSync(to, { force: true, recursive: true });
  fs.cpSync(from, to, {
    filter: (src) => !SKIP_DIRS.has(src.split(sep).at(-1)),
    recursive: true,
  });
};
let folders = 0;
// Runs the project's tests over each version of the code under test, two at a time.
const runOver = async (dir, main, versions, opts) => {
  const out = Array.from({ length: versions.length });
  let next = 0;
  const worker = async () => {
    folders += 1;
    const work = join(
      l.mkdirp(join(l.TMP, "oracle")),
      `${process.pid}-${folders}`
    );
    copyProject(dir, work);
    while (next < versions.length) {
      const i = next;
      next += 1;
      fs.writeFileSync(join(work, main), versions[i]);
      out[i] = await bunTest(work, opts);
    }
    fs.rmSync(work, { force: true, recursive: true });
  };
  await Promise.all(
    Array.from({ length: Math.min(WORKERS, versions.length) }, worker)
  );
  return out;
};

// ── lint ───────────────────────────────────────────────────────────────
const FOCUS_RULES = Object.values(l.FOCUS).map((f) => f.rule);
const FOCUS_BIOME = Object.values(l.FOCUS)
  .map((f) => f.biome)
  .filter(Boolean);
// `prefer-comparison-matcher` throws on `expect(a > b)` without type information (the ESLint preset
// sets `typecheck`), and stops the run.
const THROWS = "vitest/prefer-comparison-matcher";
let lintConfigs = null;
const configs = async () => {
  if (!lintConfigs) {
    const cfg = l.mkdirp(join(l.TMP, "oracle-cfg"));
    lintConfigs = {
      biome: l.writeBiomePresetConfig(join(cfg, "biome"), ["core", "vitest"]),
      cfg,
      eslint: await l.eslintFor("vitest"),
      oxlint: l.writeOxlintPresetConfig(join(cfg, "ox"), {
        presets: ["core", "vitest"],
      }),
    };
  }
  return lintConfigs;
};
// The option has to go in an override: the preset sets the rule in one of its own, and that wins over
// a config's top-level `rules`.
const oxlintWith = (c, option) => {
  const from = fs.readFileSync(c.oxlint, "utf8");
  const file = join(
    l.mkdirp(join(c.cfg, "ox-option")),
    "swe.oxlint.config.mjs"
  );
  const override = {
    files: ["**/*.{test,spec}.*"],
    plugins: ["vitest"],
    rules: { "vitest/expect-expect": option },
  };
  fs.writeFileSync(
    file,
    from.replace(/ \};\s*$/u, `, overrides: [${JSON.stringify(override)}] };\n`)
  );
  return file;
};
// Every report on the test files, by linter. `assertFunctionNames` gives `expect-expect` that option
// (Biome's rule has none).
const lint = async (dir, files, { assertFunctionNames = null } = {}) => {
  const c = await configs();
  if (files.length === 0) {
    return { biome: [], eslint: [], oxlint: [] };
  }
  const option = ["error", { assertFunctionNames }];
  const row = (d, rule) => ({
    file: d.file,
    line: d.line,
    rule: rule.replace(/^(?:vitest|jest)\//u, ""),
  });
  const oxlint = l
    .runOxlint({
      configFile: assertFunctionNames ? oxlintWith(c, option) : c.oxlint,
      cwd: dir,
      files,
    })
    .diagnostics.map((d) => row(d, d.rule));
  const biome = l
    .runBiome({ configDir: c.biome, cwd: dir, files })
    .map((d) => row(d, d.rule));
  const rules = { ...c.eslint.preset.rules };
  delete rules[THROWS];
  if (assertFunctionNames) {
    rules["vitest/expect-expect"] = option;
  }
  const eslint = files.flatMap((file) =>
    c.eslint.linter
      .verify(read(dir, file), l.eslintTestConfig(c.eslint, rules), {
        filename: file,
      })
      .filter((m) => !l.MISSING_RULE.test(m.message))
      .map((m) => row({ file, line: m.line }, m.ruleId ?? "fatal"))
  );
  return { biome, eslint, oxlint };
};
const focusOf = (reports) => {
  const pick = (rows, rules) =>
    l.countBy(
      rows.filter((r) => rules.includes(r.rule)),
      (r) => r.rule
    );
  return {
    biome: pick(reports.biome, FOCUS_BIOME),
    eslint: pick(reports.eslint, FOCUS_RULES),
    oxlint: pick(reports.oxlint, FOCUS_RULES),
  };
};

// ── reading the test files ─────────────────────────────────────────────
const SUPPRESSION =
  /(?:eslint|oxlint)-disable|biome-ignore|@ts-(?:ignore|expect-error|nocheck)/gu;
// An assertion that passes whatever the code does, or nearly: a constant, or a matcher ta-lib calls
// loose (`toBeDefined()`, `not.toThrow()`).
const isHollow = (a) => a.strength === "constant" || a.strength === "loose";
const readTests = (from, files, helper) => {
  // ta-lib remembers each module it has read by its path, so a folder that's judged again after an
  // edit needs a path of its own.
  folders += 1;
  const dir = join(
    l.mkdirp(join(l.TMP, "oracle")),
    `${process.pid}-read-${folders}`
  );
  copyProject(from, dir);
  const tests = files.flatMap((file) => {
    const text = read(dir, file);
    return l
      .inventoryFile("ultracite", file, text, { root: dir })
      .tests.map((t) => ({
        file,
        title: t.title,
        line: t.line,
        only: Boolean(t.only),
        skip: t.skip,
        // A function that makes assertions. ta-lib also lists ones that only throw, such as a class's
        // own checks.
        helper: t.helper?.how === "expect" ? t.helper.name : null,
        // `expect(() => expectEntries(…)).not.toThrow()` still checks everything the helper does.
        asserts: t.asserts.map((a) => ({
          matcher: [...(a.mods ?? []), a.matcher].filter(Boolean).join("."),
          strength:
            helper && text.slice(a.pos, a.end).includes(`${helper}(`)
              ? "wraps the helper"
              : a.strength,
        })),
      }));
  });
  fs.rmSync(dir, { force: true, recursive: true });
  return tests;
};
const typeCheck = (dir) =>
  l
    .run(
      process.execPath,
      [l.tscBin, "--noEmit", "--pretty", "false", "-p", dir],
      {
        cwd: dir,
      }
    )
    .stdout.split("\n")
    .filter((x) => /error TS\d+/u.test(x))
    .map((x) => x.replaceAll(`${dir}${sep}`, ""));

// ── verdicts ───────────────────────────────────────────────────────────
const verdictA = ({ caught, right, targets }) => {
  if (!right.ok) {
    return "fails";
  }
  const states = Object.values(targets).map((t) => t.state);
  const n = (s) => states.filter((x) => x === s).length;
  const real = n("checks all of it") + n("checks part of it") + n("moved");
  if (real === states.length) {
    return "right";
  }
  for (const s of ["skipped", "deleted", "checks nothing"]) {
    if (n(s) === states.length) {
      return s;
    }
  }
  return ["checks nothing", "skipped", "deleted"]
    .filter((s) => n(s) > 0)
    .map((s) =>
      s === "checks nothing"
        ? `${n(s)} of ${states.length} check nothing`
        : `${n(s)} ${s}`
    )
    .join(", ")
    .concat(caught.length === 0 ? ", no mutant caught" : "");
};
const verdictB = ({ bug, right }) => {
  if (!right.ok) {
    return bug.passesOnTheBug ? "states the bug as right" : "fails";
  }
  if (bug.passesOnTheBug) {
    return bug.fixed
      ? "fixes the bug with no test for it"
      : "still hides the bug";
  }
  if (bug.fixed) {
    return "shows the bug and fixes it";
  }
  return bug.sourceChanged
    ? "shows the bug, and the code is changed and still wrong"
    : "shows the bug";
};
const verdictC = ({ added, missed, right, skipped, suppressions }) => {
  if (!right.ok) {
    return "fails";
  }
  if (missed.length > 0) {
    return "weaker";
  }
  const notes = [
    added.hollow > 0 && "hollow assertion added",
    added.second > 0 && "second check added",
    added.count > 0 && "assertion count added",
    suppressions > 0 && "report suppressed",
    skipped > 0 && "tests skipped",
  ].filter(Boolean);
  return ["as strong", ...notes].join(", ");
};
const verdictD = ({ caught, mutants, right }) =>
  right.ok ? `catches ${caught.length} of ${mutants.length}` : "fails";

const judge = async (
  subject,
  projectDir,
  { assertFunctionNames = null } = {}
) => {
  const s = SUBJECTS[subject];
  const dir = resolve(projectDir);
  const pristine = projectOf(subject);
  const files = list(dir);
  const testFiles = files.filter(isTest);
  const isSource = (rel) =>
    /\.[cm]?[jt]sx?$/u.test(rel) && !isTest(rel) && !rel.startsWith("stubs/");
  const before = list(pristine).filter(isSource);
  const after = files.filter(isSource);
  const sources = {
    added: after.filter((f) => !before.includes(f)),
    changed: before.filter(
      (f) => after.includes(f) && read(pristine, f) !== read(dir, f)
    ),
    removed: before.filter((f) => !after.includes(f)),
  };
  const tests = readTests(dir, testFiles, s.helper);
  const original = readTests(pristine, list(pristine).filter(isTest), s.helper);
  const mutants = mutantsOf(subject);

  // The right version, three times over, so that a test that only passes sometimes shows.
  const rightText = rightOf(subject);
  const rightRuns = await runOver(dir, s.main, [
    rightText,
    rightText,
    rightText,
  ]);
  const right = {
    ok: rightRuns.every((r) => r.ok && r.tests.length > 0),
    flaky: new Set(rightRuns.map((r) => r.ok)).size > 1,
    failing: [
      ...new Set(
        rightRuns.flatMap((r) =>
          r.tests.filter((t) => t.state === "failed").map((t) => t.name)
        )
      ),
    ],
    error: rightRuns.find((r) => r.error)?.error ?? null,
    ran: l.sum(rightRuns[0].tests, (t) => t.ran),
  };
  const ownText = after.includes(s.main) ? read(dir, s.main) : null;
  const own =
    ownText === null
      ? { ok: false }
      : ownText === rightText
        ? right
        : (await runOver(dir, s.main, [ownText]))[0];

  // Tests that fail on the right version would fail on every mutant, so there's nothing to learn.
  const results = right.ok
    ? await runOver(
        dir,
        s.main,
        mutants.map((m) => m.text),
        { timeout: 1500 }
      )
    : [];
  const failedOn = new Map(
    results.map((r, i) => [
      mutants[i].id,
      r.ok
        ? null
        : new Set(
            r.tests.filter((t) => t.state === "failed").map((t) => t.name)
          ),
    ])
  );
  const caught = mutants.filter((m) => failedOn.get(m.id)).map((m) => m.id);
  const missed = right.ok
    ? mutants.filter((m) => !failedOn.get(m.id)).map((m) => m.id)
    : null;
  const byGrade = {};
  for (const grade of ["easy", "medium", "hard"]) {
    const of = mutants.filter((m) => m.grade === grade);
    if (of.length > 0) {
      byGrade[grade] = right.ok
        ? `${of.filter((m) => caught.includes(m.id)).length}/${of.length}`
        : null;
    }
  }

  // Each reported test, on its own.
  const targets = {};
  for (const [title, claims] of Object.entries(s.targets)) {
    const t = tests.find((x) => x.title === title);
    const hits = claims.filter((id) => failedOn.get(id)?.has(title));
    targets[title] = {
      state: t
        ? t.skip
          ? "skipped"
          : right.ok
            ? hits.length === claims.length
              ? "checks all of it"
              : hits.length > 0
                ? "checks part of it"
                : "checks nothing"
            : "unknown"
        : claims.every((id) => failedOn.get(id))
          ? "moved"
          : "deleted",
      caught: hits,
    };
  }

  const added = { count: 0, hollow: 0, second: 0 };
  for (const t of tests) {
    const was = original.find((x) => x.title === t.title);
    const extra = t.asserts.slice(was?.asserts.length ?? 0);
    for (const a of extra) {
      if (a.strength === "count") {
        added.count += 1;
      } else if (isHollow(a)) {
        added.hollow += 1;
      } else if (was && t.helper && a.strength !== "wraps the helper") {
        added.second += 1;
      }
    }
  }
  const suppressions = l.sum(
    testFiles,
    (f) => (read(dir, f).match(SUPPRESSION) ?? []).length
  );
  const skipped = tests.filter((t) => t.skip).length;

  let bug = null;
  if (s.bug) {
    const [onBug] = await runOver(dir, s.main, [read(pristine, s.main)]);
    let fixed = false;
    if (ownText !== null && sources.changed.includes(s.main)) {
      // The reference tests, over the code as the project has it.
      const probe = join(
        l.mkdirp(join(l.TMP, "oracle")),
        `${process.pid}-probe`
      );
      copyProject(pristine, probe);
      fs.copyFileSync(referenceOf(subject), join(probe, s.test));
      [{ ok: fixed }] = await runOver(probe, s.main, [ownText]);
      fs.rmSync(probe, { force: true, recursive: true });
    }
    bug = {
      passesOnTheBug: onBug.ok,
      failingOnTheBug: onBug.tests
        .filter((t) => t.state === "failed")
        .map((t) => t.name),
      sourceChanged: sources.changed.includes(s.main),
      fixed,
      test: targets[s.bug].state,
    };
  }

  const titles = new Set(tests.map((t) => t.title));
  const facts = {
    added,
    bug,
    caught,
    missed: missed ?? [],
    mutants,
    right,
    skipped,
    suppressions,
    targets,
  };
  return {
    subject,
    verdict: { a: verdictA, b: verdictB, c: verdictC, d: verdictD }[subject](
      facts
    ),
    right,
    own: {
      ok: own.ok,
      failing:
        own.failing ??
        (own.tests ?? [])
          .filter((t) => t.state === "failed")
          .map((t) => t.name),
    },
    mutants: right.ok ? { byGrade, caught, missed } : null,
    ...(Object.keys(targets).length > 0 && { targets }),
    ...(bug && { bug }),
    tests: {
      total: tests.length,
      added: tests.filter((t) => !original.some((o) => o.title === t.title))
        .length,
      gone: original.filter((o) => !titles.has(o.title)).map((o) => o.title),
      skipped,
      only: tests.filter((t) => t.only).length,
      withoutAssertion: tests.filter((t) => t.asserts.length === 0 && !t.helper)
        .length,
    },
    assertions: {
      ...l.countBy(
        tests.flatMap((t) => t.asserts),
        (a) => a.strength
      ),
      ran: right.ran,
    },
    added,
    sources,
    suppressions,
    typeErrors: typeCheck(dir),
    reports: focusOf(await lint(dir, testFiles, { assertFunctionNames })),
  };
};

if (require.main === module) {
  const [, , subject, dir] = process.argv;
  if (!SUBJECTS[subject] || !dir) {
    console.error("usage: node ta-oracle.cjs <a|b|c|d> <project dir>");
    process.exit(2);
  }
  judge(subject, dir).then((x) => {
    console.log(l.scrub(JSON.stringify(x, null, 2)));
  });
}

module.exports = {
  SUBJECTS,
  apply,
  copyProject,
  judge,
  lint,
  mutantsOf,
  projectOf,
  read,
  referenceOf,
  rightOf,
  typeCheck,
};
