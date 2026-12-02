import { afterEach, describe, expect, spyOn, test } from "bun:test";

import { minVersion } from "semver";

import packageJson from "../package.json" with { type: "json" };
import {
  ensureSupportedNodeEngine,
  getUnsupportedNodeMessage,
} from "../src/ensure-node-engine";

const lowestMajor = minVersion(packageJson.engines.node)?.major ?? 0;

describe("getUnsupportedNodeMessage", () => {
  test("returns null for a supported Node 22 version", () => {
    expect(getUnsupportedNodeMessage({ node: "22.22.2" })).toBeNull();
    expect(getUnsupportedNodeMessage({ node: "22.23.5" })).toBeNull();
  });

  test("returns null for a supported Node 24 version", () => {
    expect(getUnsupportedNodeMessage({ node: "24.15.0" })).toBeNull();
    expect(getUnsupportedNodeMessage({ node: "24.16.0" })).toBeNull();
  });

  test("returns a clear message for Node 20", () => {
    const message = getUnsupportedNodeMessage({ node: "20.20.0" });

    expect(message).not.toBeNull();
    expect(message).toContain(packageJson.engines.node);
    expect(message).toContain("20.20.0");
    expect(message).toContain("Upgrade Node.js");
    expect(message).toContain(`nvm install ${lowestMajor}`);
    expect(message).not.toContain("Set.union");
    expect(message).not.toContain("TEXT_ENCODINGS");
  });

  test("refuses only a major below the lowest one in engines.node", () => {
    expect(
      getUnsupportedNodeMessage({ node: `${lowestMajor - 1}.99.0` })
    ).not.toBeNull();
    expect(
      getUnsupportedNodeMessage({ node: `${lowestMajor}.0.0` })
    ).toBeNull();
  });

  // The floor inside a major comes from a lint plugin's engines; the CLI
  // loads below it, and did before this check existed.
  test("lets a release outside engines.node run when its major can load the CLI", () => {
    for (const node of ["22.18.0", "23.11.1", "24.0.0", "24.14.1"]) {
      expect(getUnsupportedNodeMessage({ node })).toBeNull();
    }
  });

  // A semver range rejects a prerelease, even one far above the floor.
  test("lets nightly and release-candidate builds run", () => {
    for (const node of [
      "26.0.0-nightly20261130abcdef1234",
      "25.0.0-rc.1",
      "24.15.0-rc.1",
    ]) {
      expect(getUnsupportedNodeMessage({ node })).toBeNull();
    }
  });

  test("still refuses a prerelease of a major that is too old", () => {
    expect(getUnsupportedNodeMessage({ node: "20.0.0-rc.1" })).not.toBeNull();
  });

  // Bun reports a Node.js compatibility version: 21.6.0 on 1.0, 22.6.0 on
  // 1.1, 24.3.0 on 1.2 and 1.3.
  test("never refuses Bun, whatever Node.js version it reports", () => {
    for (const versions of [
      { bun: "1.0.36", node: "21.6.0" },
      { bun: "1.1.45", node: "22.6.0" },
      { bun: "1.3.14", node: "24.3.0" },
    ]) {
      expect(getUnsupportedNodeMessage(versions)).toBeNull();
    }
  });

  test("lets a version it can't read run", () => {
    expect(getUnsupportedNodeMessage({ node: "" })).toBeNull();
    expect(getUnsupportedNodeMessage({ node: "unknown" })).toBeNull();
  });

  test("reads the running process by default", () => {
    expect(getUnsupportedNodeMessage()).toBe(
      getUnsupportedNodeMessage(process.versions)
    );
    expect(getUnsupportedNodeMessage()).toBeNull();
  });
});

describe("ensureSupportedNodeEngine", () => {
  const originalExitCode = process.exitCode;

  afterEach(() => {
    // Bun ignores `process.exitCode = undefined`, so an unset exit code is
    // restored as 0; otherwise `bun test` exits 1 after every test passed.
    process.exitCode = originalExitCode ?? 0;
  });

  test("lets the CLI load on a supported version", () => {
    const errorSpy = spyOn(console, "error").mockImplementation(() => {});
    const exitCodeBefore = process.exitCode;

    expect(ensureSupportedNodeEngine({ node: "24.15.0" })).toBe(true);
    expect(errorSpy).not.toHaveBeenCalled();
    expect(process.exitCode).toBe(exitCodeBefore);

    errorSpy.mockRestore();
  });

  test("prints the message and sets exit code 1 without exiting", () => {
    const errorSpy = spyOn(console, "error").mockImplementation(() => {});

    // process.exit() can drop a pending write to a piped stderr.
    const exitSpy = spyOn(process, "exit").mockImplementation(() => {
      throw new Error("process.exit() was called");
    });

    expect(ensureSupportedNodeEngine({ node: "20.20.0" })).toBe(false);
    expect(errorSpy).toHaveBeenCalledWith(
      getUnsupportedNodeMessage({ node: "20.20.0" })
    );
    expect(process.exitCode).toBe(1);
    expect(exitSpy).not.toHaveBeenCalled();

    errorSpy.mockRestore();
    exitSpy.mockRestore();
  });
});
