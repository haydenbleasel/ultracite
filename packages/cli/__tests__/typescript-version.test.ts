import { afterAll, describe, expect, mock, test } from "bun:test";
import path from "node:path";
import process from "node:process";

import parserPackage from "@typescript-eslint/parser/package.json" with { type: "json" };
import { satisfies } from "semver";

import {
  npmTypescriptConflict,
  projectTypescriptProblem,
} from "../src/typescript-version";
import { mockFileSystem, restoreFileSystemMock } from "./mock-fs";

const mockProject = (range: string, installedVersion?: string) => {
  const installed = installedVersion
    ? {
        [path.join(
          process.cwd(),
          "node_modules",
          "typescript",
          "package.json"
        )]: JSON.stringify({ name: "typescript", version: installedVersion }),
      }
    : {};

  const files = {
    "package.json": JSON.stringify({ devDependencies: { typescript: range } }),
    ...installed,
  } satisfies Record<string, string>;

  mock.module("node:fs/promises", () => ({
    readFile: mock((filePath: string) => {
      const contents = new Map(Object.entries(files)).get(filePath);

      return contents === undefined
        ? Promise.reject(new Error("ENOENT"))
        : Promise.resolve(contents);
    }),
  }));
  mockFileSystem(files);
};

const peerError = (version: string) =>
  [
    "npm error code ERESOLVE",
    `npm error Found: typescript@${version}`,
    'npm error peer typescript@">=4.8.4 <6.1.0" from @typescript-eslint/parser@8.77.0',
  ].join("\n");

afterAll(() => {
  restoreFileSystemMock();
});

describe("projectTypescriptProblem", () => {
  test("names an installed TypeScript 7 and the way to run beside it", async () => {
    mockProject("^7.0.0", "7.1.2");

    const problem = await projectTypescriptProblem();

    expect(problem).toContain("TypeScript 7.1.2");
    expect(problem).toContain("npm:@typescript/typescript6");
  });

  test("goes by the installed version over the declared range", async () => {
    mockProject(">=5", "6.0.3");

    expect(await projectTypescriptProblem()).toBeNull();
  });

  test("reads the declared range when nothing is installed", async () => {
    mockProject("^7.0.0");
    expect(await projectTypescriptProblem()).toContain("TypeScript 7.0.0");

    mockProject("^6.0.3");
    expect(await projectTypescriptProblem()).toBeNull();
  });

  test("accepts the TypeScript 6 alias and a range it can't read", async () => {
    mockProject("npm:@typescript/typescript6@^6.0.2");
    expect(await projectTypescriptProblem()).toBeNull();

    mockProject("catalog:");
    expect(await projectTypescriptProblem()).toBeNull();
  });
});

// Fails once typescript-eslint takes TypeScript 7. The checks in
// src/typescript-version.ts, and the entry in troubleshooting.mdx, go then.
test("typescript-eslint still leaves out TypeScript 7", () => {
  expect(satisfies("7.1.2", parserPackage.peerDependencies.typescript)).toBe(
    false
  );
});

describe("npmTypescriptConflict", () => {
  test("explains a conflict over TypeScript 7", () => {
    expect(npmTypescriptConflict(peerError("7.1.2"))).toContain(
      "npm:@typescript/typescript6"
    );
  });

  test("leaves other conflicts to the general advice", () => {
    expect(npmTypescriptConflict(peerError("4.7.4"))).toBeNull();
    expect(npmTypescriptConflict("npm error Found: react@19.0.0")).toBeNull();
  });
});
