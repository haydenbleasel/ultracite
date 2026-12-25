import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";
import { promisify } from "node:util";

const exec = promisify(execFile);
const script = path.resolve(import.meta.dirname, "../src/report.ts");
const mockRates = path.join(import.meta.dirname, "mock-rates.ts");
const ratesUrl = "http://rates.example.com";

const runReport = async (
  t: TestContext,
  config?: unknown,
  date = "2026-12-18"
) => {
  const sales = path.resolve(import.meta.dirname, `../data/${date}.json`);
  const cwd = await mkdtemp(path.join(tmpdir(), "daily-report-"));
  t.after(() => rm(cwd, { recursive: true }));
  if (config !== undefined) {
    await writeFile(
      path.join(cwd, "report.config.json"),
      JSON.stringify(config)
    );
  }
  const { stdout } = await exec(
    process.execPath,
    ["--import", mockRates, script, sales],
    { cwd }
  );
  return stdout;
};

test("without a config the report is unchanged", async (t) => {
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

test("USD uses team headers without requesting rates", async (t) => {
  const report = await runReport(t, {
    ratesUrl: "http://unused.example.com",
    recipients: ["a@example.com", "b@example.com"],
    title: "West coast",
  });
  assert.ok(
    report.startsWith(
      "To: a@example.com, b@example.com\nSubject: West coast, December 18, 2026\n"
    )
  );
  assert.ok(report.endsWith("$2,278.05\n"));
});

test("one rate converts all product subtotals and the unrounded total", async (t) => {
  const report = await runReport(t, {
    currency: "EUR",
    ratesUrl: `${ratesUrl}/`,
    recipients: ["berlin@example.com"],
    title: "Berlin store",
  });
  assert.equal(
    report,
    `To: berlin@example.com
Subject: Berlin store, December 18, 2026

Desk lamp          14       €475.58
Office chair        3       €642.42
Monitor stand       9       €419.90
Notebook, A5       62       €421.23

Total                     €1,959.12
`
  );
});

test("JPY amounts display without fractional yen", async (t) => {
  const report = await runReport(t, { currency: "JPY", ratesUrl });
  assert.ok(report.endsWith("¥344,441\n"));
});

test("a non-USD report requires a rates URL", async (t) => {
  await assert.rejects(runReport(t, { currency: "EUR" }), {
    stderr: /ratesUrl/u,
    stdout: "",
  });
});

test("a failed lookup stops the report and identifies the HTTP status", async (t) => {
  await assert.rejects(
    runReport(t, { currency: "EUR", ratesUrl: `${ratesUrl}/offline` }),
    { stderr: /HTTP 503/u, stdout: "" }
  );
});

test("invalid recipients do not silently use the default mailing list", async (t) => {
  await assert.rejects(runReport(t, { recipients: "team@example.com" }), {
    stderr: /recipients/u,
    stdout: "",
  });
});

test("a missing rate stops the report before any output", async (t) => {
  await assert.rejects(runReport(t, { currency: "CAD", ratesUrl }), {
    stderr: /USD to CAD/u,
    stdout: "",
  });
});

test("the rate must be for the sales date", async (t) => {
  await assert.rejects(
    runReport(t, { currency: "EUR", ratesUrl }, "2026-12-19"),
    {
      stderr: /2026-12-19/u,
      stdout: "",
    }
  );
});
