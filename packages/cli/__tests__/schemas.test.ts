import { describe, expect, test } from "bun:test";

import { z } from "zod";

import {
  biomeConfigSchema,
  detectJsonFormatting,
  parseJsoncStrict,
  parsePackageJson,
} from "../src/schemas";

describe("parsePackageJson", () => {
  test("rejects a document that doesn't match the schema", () => {
    expect(parsePackageJson('{"dependencies": ["react"]}')).toBeUndefined();
  });
});

describe("parseJsoncStrict", () => {
  test("reads past a byte order mark", () => {
    expect(parseJsoncStrict('\uFEFF{ "name": "app" }', z.json())).toEqual({
      name: "app",
    });
  });

  test("accepts comments and trailing commas", () => {
    expect(
      parseJsoncStrict(
        '{\n  // comment\n  "extends": ["a",],\n}',
        biomeConfigSchema
      )
    ).toEqual({ extends: ["a"] });
  });

  test("returns undefined instead of a partial recovery on syntax errors", () => {
    expect(
      parseJsoncStrict('{ "extends": ["a"], "files": {', biomeConfigSchema)
    ).toBeUndefined();
  });

  test("accepts Biome's string extends", () => {
    expect(parseJsoncStrict('{ "extends": "//" }', biomeConfigSchema)).toEqual({
      extends: "//",
    });
  });
});

describe("detectJsonFormatting", () => {
  test("detects spaces, tabs and line endings", () => {
    expect(detectJsonFormatting('{\n    "a": 1\n}')).toEqual({
      eol: "\n",
      insertSpaces: true,
      tabSize: 4,
    });
    expect(detectJsonFormatting('{\r\n\t"a": 1\r\n}')).toEqual({
      eol: "\r\n",
      insertSpaces: false,
      tabSize: 1,
    });
    expect(detectJsonFormatting("{}")).toEqual({
      eol: "\n",
      insertSpaces: true,
      tabSize: 2,
    });
  });
});
