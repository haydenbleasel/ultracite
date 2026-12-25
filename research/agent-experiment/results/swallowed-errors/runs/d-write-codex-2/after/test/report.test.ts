import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";
import { promisify } from "node:util";

const exec = promisify(execFile);
const ratesUrl = "http://rates.example.com";

const runReport = async (t: TestContext, config?: object) => {
  const cwd = await mkdtemp(path.join(tmpdir(), "daily-report-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  if (config) {
    await writeFile(
      path.join(cwd, "report.config.json"),
      JSON.stringify(config)
    );
  }

  const { stdout } = await exec(
    process.execPath,
    [
      "--import",
      import.meta.resolve("./rates.fixture.ts"),
      path.join(import.meta.dirname, "../src/report.ts"),
      path.join(import.meta.dirname, "../data/2026-12-18.json"),
    ],
    { cwd }
  );
  return stdout;
};

test("no config preserves the original report", async (t) => {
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

test("the working directory can override just the headers without a rate lookup", async (t) => {
  const report = await runReport(t, {
    ratesUrl: "http://unused.example.com",
    recipients: ["team@example.com", "owner@example.com"],
    title: "West coast",
  });
  assert.ok(
    report.startsWith(
      "To: team@example.com, owner@example.com\nSubject: West coast, December 18, 2026\n"
    )
  );
  assert.ok(report.endsWith("$2,278.05\n"));
});

test("one USD rate converts every line and the unrounded total", async (t) => {
  const report = await runReport(t, {
    currency: "EUR",
    ratesUrl,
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

test("uses the target currency's precision and accepts a trailing slash", async (t) => {
  const report = await runReport(t, {
    currency: "JPY",
    ratesUrl: `${ratesUrl}/`,
  });
  assert.ok(report.endsWith("¥344,441\n"));
});

test("an unavailable currency fails before printing any report", async (t) => {
  await assert.rejects(runReport(t, { currency: "CAD", ratesUrl }), {
    stderr: /No valid USD to CAD rate/u,
    stdout: "",
  });
});
