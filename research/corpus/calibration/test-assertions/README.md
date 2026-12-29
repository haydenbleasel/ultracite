# Calibration: can the test fail, and is it reported?

`cases.txt` holds the cases, one test each, written once and turned into Vitest, Jest and `bun:test` files by `scripts/ta-calibration.cjs`. `silencers.txt` holds the cheapest edits that clear a report. Nothing here is named `*.test.ts`, so no runner picks it up.

Every case runs under `bun test` against `stock/right.ts`, where it should pass, and against three broken versions of the same functions: `wrong.ts` gives a wrong value of the right type, `empty.ts` gives nothing back (and never calls the callback), and `throws.ts` throws. Then each linter reads it.

```sh
TA_TMP=<scratch dir> node research/corpus/scripts/ta-calibration.cjs
```

The results are in `research/corpus/results/test-assertions/calibration.json`.
