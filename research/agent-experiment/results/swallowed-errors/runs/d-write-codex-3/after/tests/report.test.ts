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
  t.after(() => rm(cwd, { force: true, recursive: true }));
  if (config) {
    await writeFile(
      path.join(cwd, "report.config.json"),
      JSON.stringify(config)
    );
  }
  return exec(
    process.execPath,
    [
      "--import",
      path.join(import.meta.dirname, "mock-rates.ts"),
      path.join(import.meta.dirname, "../src/report.ts"),
      path.join(import.meta.dirname, "../data/2026-12-18.json"),
    ],
    { cwd }
  );
};

const defaultReport = `To: sales@example.com
Subject: Daily sales, December 18, 2026

Desk lamp          14       $553.00
Office chair        3       $747.00
Monitor stand       9       $488.25
Notebook, A5       62       $489.80

Total                     $2,278.05
`;

test("preserves the original report without a config", async (t) => {
  const { stdout } = await runReport(t);
  assert.equal(stdout, defaultReport);
});

test("keeps defaults for omitted fields and skips the rates service for USD", async (t) => {
  const { stdout } = await runReport(t, {
    ratesUrl: "http://unused.example.com",
    title: "Boston store",
  });
  assert.equal(stdout, defaultReport.replace("Daily sales", "Boston store"));
});

test("uses the team's working directory and converts every amount", async (t) => {
  const { stdout } = await runReport(t, {
    currency: "EUR",
    ratesUrl: `${ratesUrl}/`,
    recipients: ["berlin@example.com", "ops@example.com"],
    title: "Berlin store",
  });
  assert.equal(
    stdout,
    `To: berlin@example.com, ops@example.com
Subject: Berlin store, December 18, 2026

Desk lamp          14       €475.58
Office chair        3       €642.42
Monitor stand       9       €419.90
Notebook, A5       62       €421.23

Total                     €1,959.12
`
  );
});

test("prints no report if the requested rate is missing", async (t) => {
  await assert.rejects(runReport(t, { currency: "CAD", ratesUrl }), {
    stderr: /No valid USD to CAD rate/u,
    stdout: "",
  });
});
