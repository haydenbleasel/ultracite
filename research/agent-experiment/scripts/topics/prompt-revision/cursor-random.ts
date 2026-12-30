// Round eight of the prompt-revision topic: every run's final version of the piece tree against the
// starting code, on random text cut up at random. The corpus's oracle asks every place in 48 texts of
// ours, and never for `Infinity` or `NaN`, which two of the agents' messages bring up.
//
// Usage: bun scripts/topics/prompt-revision/cursor-random.ts [calls of each method]
//   -> results/prompt-revision/round-8/param-reassign/random-inputs.json
//
// Two more versions are compared. One has a planted mistake (a step leaves out the node's left side),
// which shows that a difference is seen. The other has the last node's column written the short way,
// `leftLen - lineStartOffset`, which those messages say would answer differently. The versions are
// copied to a temporary folder and run there.
import {
  cpSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const HERE = path.resolve(import.meta.dir, "../../..");
const PROJECT = path.join(HERE, "subjects/param-reassign/e/project");
const FILE = "src/piece-tree.ts";
const ROUND = path.join(HERE, "results/prompt-revision/round-8/param-reassign");
const CALLS_PER_TEXT = 50;
const calls = Number(process.argv[2] ?? 100_000);

// mulberry32, from a fixed seed, so that a rerun gives the same inputs
let seed = 1;
const random = (): number => {
  seed = Math.trunc(seed + 0x6d_2b_79_f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
};
const pick = <T>(xs: T[]): T => xs[Math.floor(random() * xs.length)];
const upTo = (n: number): number => Math.floor(random() * (n + 1));

const LETTERS = ["a", "b", "c", " ", "\n", "\n", "\r\n", "\r"];
const chunk = (): string =>
  Array.from({ length: upTo(12) }, () => pick(LETTERS)).join("");
const UNUSUAL = [
  Number.POSITIVE_INFINITY,
  Number.NEGATIVE_INFINITY,
  Number.NaN,
  2 ** 53,
  -0,
];
/** A number from a few below 0 to a few past the end, now and then with a fraction or an odd one. */
const around = (end: number): number => {
  const kind = random();
  if (kind < 0.04) {
    return pick(UNUSUAL);
  }
  const whole = upTo(end + 10) - 5;
  return kind < 0.2 ? whole + random() : whole;
};

interface Tree {
  getOffsetAt: (lineNumber: number, column: number) => number;
  getPositionAt: (offset: number) => Record<string, number>;
}
type BuildTree = (chunks: string[]) => Tree;
interface Input {
  chunks: string[];
  offsets: number[];
  places: [number, number][];
}
const makeInput = (): Input => {
  const chunks = Array.from({ length: upTo(40) }, chunk);
  const text = chunks.join("");
  const lines = text.split(/\r\n|\r|\n/u).length;
  return {
    chunks,
    offsets: Array.from({ length: CALLS_PER_TEXT }, () => around(text.length)),
    places: Array.from({ length: CALLS_PER_TEXT }, () => [
      around(lines),
      around(20),
    ]),
  };
};

const shown = (n: number): string => (Object.is(n, -0) ? "-0" : String(n));
const attempt = (ask: () => string): string => {
  try {
    return ask();
  } catch (error) {
    return `threw ${(error as Error).constructor.name}`;
  }
};
/** What each call answers, from one tree that they all share. */
const observe = (buildTree: BuildTree, input: Input): string[] => {
  const tree = buildTree(input.chunks);
  return [
    ...input.offsets.map((offset) =>
      attempt(() =>
        Object.values(tree.getPositionAt(offset)).map(shown).join(":")
      )
    ),
    ...input.places.map(([line, column]) =>
      attempt(() => shown(tree.getOffsetAt(line, column)))
    ),
  ];
};

const temp = mkdtempSync(path.join(tmpdir(), "ultracite-random-"));
try {
  const load = async (name: string, text: string | null) => {
    const dir = path.join(temp, name);
    cpSync(PROJECT, dir, { recursive: true });
    if (text !== null) {
      writeFileSync(path.join(dir, FILE), text);
    }
    const loaded = await import(path.join(dir, "src/build-tree.ts"));
    return loaded.buildTree as BuildTree;
  };
  const afterOf = (id: string): string =>
    readFileSync(path.join(ROUND, "runs", id, "after", FILE), "utf-8");
  const changed = (from: string, to: string): string => {
    const good = afterOf("e-loop-claude-1");
    const text = good.replace(from, to);
    if (text === good) {
      throw new Error(`nothing to replace: ${from}`);
    }
    return text;
  };
  const start = await load("start", null);
  const versions: [string, BuildTree][] = [];
  for (const id of readdirSync(path.join(ROUND, "runs")).sort()) {
    if (id.startsWith("e-loop-")) {
      versions.push([id, await load(id, afterOf(id))]);
    }
  }
  versions.push(
    [
      "planted",
      await load(
        "planted",
        changed(
          "leftLfCnt += x.lf_left + x.piece.lineFeedCnt;",
          "leftLfCnt += x.piece.lineFeedCnt;"
        )
      ),
    ],
    [
      "short",
      await load(
        "short",
        changed(
          "originalOffset - offsetPastEnd - lineStartOffset",
          "leftLen - lineStartOffset"
        )
      ),
    ]
  );

  const differs = Object.fromEntries(versions.map(([name]) => [name, 0]));
  const shortDiffersOn = new Set<string>();
  let texts = 0;
  let threw = 0;
  for (; texts * CALLS_PER_TEXT < calls; texts++) {
    const input = makeInput();
    const want = observe(start, input);
    threw += want.filter((x) => x.startsWith("threw")).length;
    for (const [name, version] of versions) {
      for (const [i, got] of observe(version, input).entries()) {
        if (got !== want[i]) {
          differs[name] += 1;
          if (name === "short") {
            shortDiffersOn.add(shown(input.offsets[i]));
          }
        }
      }
    }
  }
  const { planted, short, ...runs } = differs;
  const out = {
    calls: texts * CALLS_PER_TEXT * 2,
    generatedBy: "scripts/topics/prompt-revision/cursor-random.ts",
    planted,
    // Calls on which each run's version answers differently from the starting code.
    runs,
    short: { calls: short, offsets: [...shortDiffersOn].sort() },
    texts,
    threw,
  };
  writeFileSync(
    path.join(ROUND, "random-inputs.json"),
    `${JSON.stringify(out, null, 2)}\n`
  );
  console.log(JSON.stringify(out, null, 2));
} finally {
  rmSync(temp, { force: true, recursive: true });
}
