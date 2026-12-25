// Scores every function in the given files with Biome's noExcessiveCognitiveComplexity and
// ESLint's cyclomatic `complexity`. Handy for checking a hand-written example before it goes in a
// post. Biome's lowest limit is 1, so a function it doesn't report scored 0 or 1 ("<=1").
//
// Usage: node research/corpus/scripts/score.mjs <file.ts...>
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { scoreFiles } = require("./score-files.cjs");

const files = process.argv.slice(2).map((file) => path.resolve(file));
if (files.length === 0) {
  console.error("usage: node research/corpus/scripts/score.mjs <file.ts...>");
  process.exit(2);
}

for (const file of files) {
  const { functions } = await scoreFiles({
    files: [path.basename(file)],
    name: "score",
    root: path.dirname(file),
  });
  console.log(`\n${path.relative(process.cwd(), file)}`);
  for (const fn of functions) {
    console.log(
      `  ${fn.startLine} ${fn.name} — cognitive ${fn.cognitive ?? "<=1"}, cyclomatic ${fn.cyclomatic}`
    );
  }
}
