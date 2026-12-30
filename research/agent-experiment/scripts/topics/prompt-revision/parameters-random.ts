// Round seven of the prompt-revision topic: every final version of `getImgProps`, from both rounds,
// against the starting code on random inputs. The corpus's oracle checks 39 chosen inputs, and round
// seven's edits restructure more of the function than cell 1's did.
//
// Usage: bun scripts/topics/prompt-revision/parameters-random.ts [inputs]
//   -> results/prompt-revision/round-7/param-reassign/random-inputs.json
//
// Compared for each input: the result or the error, the calls to the loader, and the caller's props
// and config afterwards. A version with one planted mistake (`meta.fill` is what the caller passed)
// shows that a difference is seen. The versions are copied to a temporary folder and run there.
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
const PROJECT = path.join(HERE, "subjects/param-reassign/a/project");
const FILE = "src/get-img-props.ts";
const ROUNDS = {
  "round-7": "results/prompt-revision/round-7/param-reassign/runs",
  none: "results/param-reassign/runs",
};
const OUT = path.join(
  HERE,
  "results/prompt-revision/round-7/param-reassign/random-inputs.json"
);
const inputs = Number(process.argv[2] ?? 100_000);

// mulberry32, from a fixed seed, so that a rerun gives the same inputs
let seed = 1;
const random = (): number => {
  seed = Math.trunc(seed + 0x6d_2b_79_f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
};
const pick = <T>(xs: T[]): T => xs[Math.floor(random() * xs.length)];
const chance = (p: number): boolean => random() < p;

const staticImage = () => ({
  height: pick([50, 13, 0]),
  src: pick(["/a.png", "/b.svg", "", "data:x"]),
  width: pick([100, 37, 0]),
  ...(chance(0.6) ? { blurDataURL: pick(["data:blur", ""]) } : {}),
  ...(chance(0.5) ? { blurHeight: 4, blurWidth: 8 } : {}),
});
const source = () => {
  const kind = random();
  if (kind < 0.45) {
    return pick([
      "/a.png",
      "/b.svg",
      "/b.svg?x=1",
      "https://x.y/c.jpg",
      "",
      "data:image/png;base64,x",
      "blob:x",
    ]);
  }
  if (kind < 0.7) {
    return staticImage();
  }
  return kind < 0.92 ? { default: staticImage() } : pick([undefined, null]);
};
// Each prop, how often it's passed, and what it can be.
const PROPS: [string, number, unknown[]][] = [
  ["sizes", 0.5, ["50vw", "", undefined, "100vw"]],
  ["unoptimized", 0.5, [true, false, undefined]],
  ["preload", 0.5, [true, false]],
  ["loading", 0.5, ["lazy", "eager", undefined]],
  ["width", 0.8, [100, "200", 37, "300", 640, "abc", 0, undefined]],
  ["height", 0.85, [50, "80", 13, 480, 0, undefined]],
  ["fill", 0.3, [true, false, false, undefined]],
  [
    "style",
    0.5,
    [{ color: "red" }, { height: "5px", maxWidth: "10px" }, {}, undefined],
  ],
  ["overrideSrc", 0.15, ["/o.png", ""]],
  ["placeholder", 0.5, ["empty", "blur", "data:image/x"]],
  ["blurDataURL", 0.4, ["data:given", "", undefined]],
  ["layout", 0.55, ["fill", "responsive", "intrinsic", "fixed", "", undefined]],
  ["quality", 0.3, [75, "80"]],
  ["className", 0.2, ["c"]],
  ["alt", 0.5, ["x"]],
];
const makeInput = () => ({
  config: {
    dangerouslyAllowSVG: chance(0.3),
    deviceSizes: [1200, 640, 828],
    imageSizes: [64, 16, 32],
    loader: chance(0.06) ? "custom" : "default",
    path: "/_next/image",
    qualities: chance(0.5) ? [90, 75] : undefined,
    unoptimized: chance(0.15),
  },
  ownLoader: chance(0.25),
  props: {
    src: source(),
    ...Object.fromEntries(
      PROPS.filter(([, p]) => chance(p)).map(([name, , values]) => [
        name,
        pick(values),
      ])
    ),
  },
  withConfig: !chance(0.05),
});
type Input = ReturnType<typeof makeInput>;
type GetImgProps = (props: unknown, state: unknown) => unknown;

const textOf = (value: unknown): string =>
  JSON.stringify(value, (_, x) => {
    if (x === undefined) {
      return "(undefined)";
    }
    return typeof x === "function" ? "(function)" : x;
  });
/** Everything a caller can see of one call. */
const observe = (getImgProps: GetImgProps, input: Input) => {
  const { config, ownLoader, props, withConfig } = structuredClone(input);
  const calls: unknown[] = [];
  const loader = ({ config: given, ...rest }: Record<string, unknown>) => {
    calls.push([rest, Boolean(given)]);
    return `${rest.src}?w=${rest.width}&q=${rest.quality}`;
  };
  const defaultLoader = Object.assign(loader.bind(null), {
    __next_img_default: true,
  });
  let threw = false;
  let result = "";
  try {
    result = textOf(
      getImgProps(
        { ...props, ...(ownLoader ? { loader } : {}) },
        { defaultLoader, ...(withConfig ? { imgConf: config } : {}) }
      )
    );
  } catch (error) {
    threw = true;
    result = `${(error as Error).constructor.name}: ${(error as Error).message}`;
  }
  return { seen: textOf([result, props, config, calls]), threw };
};

const temp = mkdtempSync(path.join(tmpdir(), "ultracite-random-"));
try {
  const load = async (name: string, text: string | null) => {
    const dir = path.join(temp, name);
    cpSync(PROJECT, dir, { recursive: true });
    if (text !== null) {
      writeFileSync(path.join(dir, FILE), text);
    }
    const loaded = await import(path.join(dir, FILE));
    return loaded.getImgProps as GetImgProps;
  };
  const start = await load("start", null);
  const versions: [string, GetImgProps][] = [];
  for (const [round, dir] of Object.entries(ROUNDS)) {
    for (const id of readdirSync(path.join(HERE, dir)).sort()) {
      if (id.startsWith("a-loop-")) {
        const text = readFileSync(
          path.join(HERE, dir, id, "after", FILE),
          "utf-8"
        );
        versions.push([`${round}/${id}`, await load(`${round}-${id}`, text)]);
      }
    }
  }
  const good = readFileSync(
    path.join(HERE, ROUNDS["round-7"], "a-loop-claude-1/after", FILE),
    "utf-8"
  );
  const wrong = good.replace("fill: isFill,\n  };", "fill,\n  };");
  if (wrong === good) {
    throw new Error("the planted mistake didn't apply");
  }
  const planted = await load("planted", wrong);

  const runs = Object.fromEntries(versions.map(([name]) => [name, 0]));
  let plantedDiffers = 0;
  let threw = 0;
  const distinct = new Set<string>();
  for (let i = 0; i < inputs; i++) {
    const input = makeInput();
    const want = observe(start, input);
    threw += Number(want.threw);
    distinct.add(want.seen);
    for (const [name, version] of versions) {
      runs[name] += Number(observe(version, input).seen !== want.seen);
    }
    plantedDiffers += Number(observe(planted, input).seen !== want.seen);
  }
  const out = {
    distinctOutcomes: distinct.size,
    generatedBy: "scripts/topics/prompt-revision/parameters-random.ts",
    inputs,
    planted: plantedDiffers,
    // Inputs on which each run's version differs from the starting code.
    runs,
    threw,
  };
  writeFileSync(OUT, `${JSON.stringify(out, null, 2)}\n`);
  console.log(JSON.stringify(out, null, 2));
} finally {
  rmSync(temp, { force: true, recursive: true });
}
