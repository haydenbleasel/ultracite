import { mock } from "bun:test";
import _realFileSystem, {
  readdirSync as _realReaddirSync,
  readFileSync as _realReadFileSync,
} from "node:fs";

import { spawnSync as _realSpawnSync } from "../src/spawn-sync";
import { defaultFileSystemMock } from "./mock-fs";

// Load the real nypm before any test file mocks it. Several suites mock nypm
// with only the functions they use; when nypm is already loaded Bun patches
// those over the real exports, but when a partial mock is the first thing to
// provide nypm, a later module importing another export (e.g. hooks.ts and
// runScriptCommand) fails to link.
import "nypm";
// And the real @clack/prompts. When a test file that mocks nothing is the first
// to load it, Bun 1.5.0 doesn't apply a later file's mock to the source modules
// that already use it, so whether those tests passed depended on file order.
import "@clack/prompts";

// Typed globals for the real implementations captured below, so consumers
// (mock-fs.ts, spawn-sync.test.ts) can read them without type assertions.
declare global {
  var __realFileSystem: typeof _realFileSystem;
  var __realReaddirSync: typeof _realReaddirSync;
  var __realReadFileSync: typeof _realReadFileSync;
  var __realSpawnSync: typeof _realSpawnSync;
}

// Capture real fs functions before mocking so tests that need them can use them
globalThis.__realReaddirSync = _realReaddirSync;

globalThis.__realReadFileSync = _realReadFileSync;

// And a copy of the whole module, which the node:fs mocks are layered over
// (see mock-fs.ts).
globalThis.__realFileSystem = { ..._realFileSystem };

// Capture the real spawn-sync adapter before any test file mocks the module,
// so spawn-sync.test.ts can exercise the actual implementation regardless of
// test-file order.
globalThis.__realSpawnSync = _realSpawnSync;

// Mock fast-glob before any imports that use it
// This is needed for tsconfig.test.ts and other tests that scan for files
mock.module("fast-glob", () => ({
  default: Object.assign(
    mock(() => Promise.resolve([])),
    { sync: mock(() => []) }
  ),
}));

// Mock find-workspaces (used by detectFrameworks) so tests never scan the real
// filesystem for monorepo members; utils.test.ts overrides this per test.
mock.module("find-workspaces", () => ({
  findWorkspacesRoot: mock(() => null),
  findWorkspaces: mock(() => []),
}));

// Mock node:fs to provide accessSync (used by the sync exists() helper).
// Individual tests can override this by calling mock.module("node:fs", ...)
// themselves, and put it back with restoreFileSystemMock.
mock.module("node:fs", defaultFileSystemMock);
