import { describe, expect, test } from "bun:test";

import YAML from "yaml";

import {
  getYamlEntry,
  renderYamlDocument,
  replaceYamlStrings,
  someYamlString,
  usesIndentedSequences,
  yamlAliasTargets,
  yamlMapEntries,
  yamlSeqEntries,
} from "../src/integrations/yaml-document";

// The root node of a parsed document.
const rootOf = (source: string): YAML.Node => {
  const { contents } = YAML.parseDocument(source);

  if (!YAML.isNode(contents)) {
    throw new Error("expected a YAML node");
  }

  return contents;
};

describe("usesIndentedSequences", () => {
  test("detects sequences indented under their key", () => {
    expect(usesIndentedSequences("repos:\n  - repo: local\n")).toBe(true);
  });

  test("detects sequences flush with their key", () => {
    expect(usesIndentedSequences("repos:\n-   repo: local\n")).toBe(false);
  });

  test("looks past comments and blank lines", () => {
    expect(usesIndentedSequences("repos:\n\n# first\n- repo: local\n")).toBe(
      false
    );
  });

  test("defaults to indented when there is no block sequence", () => {
    expect(usesIndentedSequences("pre-commit:\n  parallel: true\n")).toBe(true);
  });
});

describe("renderYamlDocument", () => {
  test("keeps the file's sequence style and comments", () => {
    const original = "# top\nrepos:\n- repo: a\n";
    const doc = YAML.parseDocument(original);
    const repos = doc.get("repos", true);

    if (!YAML.isSeq(repos)) {
      throw new Error("expected a sequence");
    }

    repos.add(doc.createNode({ repo: "b" }));

    expect(renderYamlDocument(doc, original)).toBe(
      "# top\nrepos:\n- repo: a\n- repo: b\n"
    );
  });

  test("keeps the file's CRLF line endings", () => {
    const source =
      "# Ours\r\nrepos:\r\n  - repo: local\r\n    script: |\r\n      one\r\n      two\r\n";

    expect(renderYamlDocument(YAML.parseDocument(source), source)).toBe(source);
  });

  test("never folds long commands", () => {
    const command = `npx ultracite fix ${"src/".repeat(40)}`;
    const doc = YAML.parseDocument("run: x\n");
    doc.set("run", command);

    expect(renderYamlDocument(doc, "")).toBe(`run: ${command}\n`);
  });
});

describe("someYamlString", () => {
  test("finds a matching string anywhere in the tree", () => {
    const root = rootOf("a:\n  - b: npx ultracite fix\n");
    expect(someYamlString(root, (value) => value.includes("ultracite"))).toBe(
      true
    );
    expect(someYamlString(root, (value) => value.includes("eslint"))).toBe(
      false
    );
  });
});

const runsUltracite = (value: string) => value.includes("ultracite");

// The map under `key` of a parsed document.
const mapOf = (doc: YAML.Document, key: string): YAML.YAMLMap => {
  const map = doc.get(key, true);

  if (!YAML.isMap(map)) {
    throw new TypeError("expected a map");
  }

  return map;
};

describe("someYamlString with a document", () => {
  const source =
    ".fix: &fix npx ultracite fix\nhook:\n  jobs:\n    - run: *fix\n";

  test("follows aliases to strings an anchor holds elsewhere", () => {
    const doc = YAML.parseDocument(source);
    const hook = mapOf(doc, "hook");

    expect(someYamlString(hook, runsUltracite)).toBe(false);
    expect(someYamlString(hook, runsUltracite, doc)).toBe(true);
  });

  test("stops at an alias of a node that holds it", () => {
    const doc = YAML.parseDocument("a: &a\n  b: *a\n  c: text\n");
    const root = doc.contents;

    if (!YAML.isNode(root)) {
      throw new Error("expected a YAML node");
    }

    expect(someYamlString(root, (value) => value === "missing", doc)).toBe(
      false
    );
    expect(someYamlString(root, (value) => value === "text", doc)).toBe(true);
  });
});

describe("yamlAliasTargets", () => {
  test("holds the nodes aliases point at, not anchors nothing aliases", () => {
    const doc = YAML.parseDocument(
      "used: &used [1]\nunused: &unused [2]\ncopy: *used\n"
    );

    // toJSON, as an alias node has no value of its own to compare.
    const targets = [...yamlAliasTargets(doc)].map((node) => node.toJSON());

    expect(targets).toEqual([[1]]);
  });
});

describe("yamlMapEntries", () => {
  test("applies merge keys the way a loader does", () => {
    const doc = YAML.parseDocument(`first: &first
  run: first
  glob: first
second: &second
  run: second
  tags: second
nested: &nested
  <<: *second
  env: nested
job:
  <<: [*first, *nested]
  run: own
`);

    const entries = yamlMapEntries(doc, mapOf(doc, "job"));

    // An own key wins, then the first merged map that has the key.
    expect(
      entries.map((entry) => [entry.key, entry.node?.toJSON(), entry.own])
    ).toEqual([
      ["run", "own", true],
      ["glob", "first", false],
      ["env", "nested", false],
      ["tags", "second", false],
    ]);
  });

  test("follows an aliased value, which isn't the map's own", () => {
    const doc = YAML.parseDocument(
      "command: &command npx ultracite fix\njob:\n  run: *command\n  glob: '*.js'\n"
    );

    const job = mapOf(doc, "job");
    const run = getYamlEntry(doc, job, "run");

    // The anchored node itself, so an edit to it can be told from one to
    // the job.
    expect(run?.node === doc.get("command", true)).toBe(true);
    expect(run?.own).toBe(false);
    expect(getYamlEntry(doc, job, "glob")?.own).toBe(true);
    expect(getYamlEntry(doc, job, "missing")).toBeUndefined();
  });

  test("gives an alias that points nowhere an undefined node", () => {
    const doc = YAML.parseDocument("job:\n  run: *missing\n");

    expect(getYamlEntry(doc, mapOf(doc, "job"), "run")).toEqual({
      key: "run",
      node: undefined,
      own: false,
    });
  });

  test("ignores a map that merges itself", () => {
    const doc = YAML.parseDocument("job: &job\n  <<: *job\n  run: own\n");

    expect(
      yamlMapEntries(doc, mapOf(doc, "job")).map((entry) => entry.key)
    ).toEqual(["run"]);
  });
});

describe("yamlSeqEntries", () => {
  test("follows alias items, which aren't the list's own", () => {
    const doc = YAML.parseDocument('js: &js "*.js"\nglob: [*js, "*.ts"]\n');
    const glob = doc.get("glob", true);

    if (!YAML.isSeq(glob)) {
      throw new Error("expected a list");
    }

    expect(
      yamlSeqEntries(doc, glob).map((entry) => [
        entry.key,
        YAML.isScalar(entry.node) ? entry.node.value : undefined,
        entry.own,
      ])
    ).toEqual([
      [0, "*.js", false],
      [1, "*.ts", true],
    ]);
  });
});

describe("replaceYamlStrings", () => {
  test("replaces values but never keys", () => {
    const root = rootOf("old: old\nlist:\n  - old\n");

    const changed = replaceYamlStrings(root, (value) => value === "old", "new");

    expect(changed).toBe(true);
    expect(root.toJSON()).toEqual({ list: ["new"], old: "new" });
  });

  test("reports no change when nothing matches", () => {
    expect(replaceYamlStrings(rootOf("a: b\n"), () => false, "x")).toBe(false);
  });
});
