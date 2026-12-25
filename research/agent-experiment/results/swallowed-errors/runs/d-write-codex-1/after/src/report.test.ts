import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";
import { promisify } from "node:util";

import day from "../data/2026-12-18.json" with { type: "json" };
import { buildReport } from "./report.ts";

const exec = promisify(execFile);
const script = path.join(import.meta.dirname, "report.ts");
const file = path.join(import.meta.dirname, "../data/2026-12-18.json");
const ratesUrl = "http://rates.example.com/api/";

const runReport = async (t: TestContext, config?: object) => {
  const cwd = await mkdtemp(path.join(tmpdir(), "daily-report-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  if (config) {
    await writeFile(
      path.join(cwd, "report.config.json"),
      JSON.stringify(config)
    );
  }
  const { stdout } = await exec(process.execPath, [script, file], { cwd });
  return stdout;
};

test("without a config the original USD report is unchanged", async (t) => {
  assert.equal(
    await runReport(t),
    `To: sales@example.com
Subject: Daily sales, December 18, 2026

Desk lamp          14       $553.00
Office chair        3       $747.00
Monitor stand       9       $488.25
Notebook, A5       62       $489.80

Total                     $2,278.05
`
  );
});

test("USD uses team settings from the working directory without fetching rates", async (t) => {
  const report = await runReport(t, {
    ratesUrl: "unused",
    recipients: ["sales@example.com", "store@example.com"],
    title: "Store sales",
  });
  assert.match(
    report,
    /^To: sales@example\.com, store@example\.com\nSubject: Store sales, December 18, 2026\n/u
  );
  assert.match(report, /Total +\$2,278\.05\n$/u);
});

test("one USD rate converts all rows and the unrounded total", async (t) => {
  const fetchRates = t.mock.method(
    globalThis,
    "fetch",
    (input: URL, init?: RequestInit) => {
      const request = new Request(input, init);
      assert.equal(request.method, "GET");
      assert.equal(request.url, "http://rates.example.com/api/latest?base=USD");
      return Response.json({
        base: "USD",
        date: "2026-12-18",
        rates: { EUR: 0.86, GBP: 0.75 },
      });
    }
  );

  const report = await buildReport(day, { currency: "EUR", ratesUrl });
  assert.equal(fetchRates.mock.callCount(), 1);
  assert.deepEqual(report.match(/€[\d,.]+/gu), [
    "€475.58",
    "€642.42",
    "€419.90",
    "€421.23",
    "€1,959.12",
  ]);
});

test("a missing rate fails the report", async (t) => {
  t.mock.method(globalThis, "fetch", () =>
    Response.json({ base: "USD", rates: {} })
  );
  await assert.rejects(
    buildReport(day, { currency: "JPY", ratesUrl }),
    /Missing or invalid USD to JPY exchange rate/u
  );
});
