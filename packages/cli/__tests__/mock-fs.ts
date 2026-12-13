import { mock } from "bun:test";

/**
 * Scoped node:fs mocking for tests that need a project layout on disk.
 *
 * Bun's mock.module is global and mock.restore() doesn't undo it, so a mock
 * installed by one test file bleeds into the next. `restoreFileSystemMock`
 * puts back the defaults the test preload installs, keeping the blast radius
 * to the test that opted in.
 */

// What the preload's mock replaces: every path is missing and writes do
// nothing. readdirSync stays real because oxlint-config.test.ts reads the
// real config files.
const defaultOverrides = () => ({
  accessSync: mock(() => {
    throw new Error("ENOENT");
  }),
  existsSync: mock(() => false),
  lstatSync: mock(() => ({ isSymbolicLink: () => false })),
  mkdirSync: mock(() => {}),
  mkdtempSync: mock((prefix: string) => `${prefix}mock`),
  readFileSync: mock(() => "{}"),
  readdirSync: globalThis.__realReaddirSync,
  realpathSync: mock((filePath: string) => filePath),
  rmSync: mock(() => {}),
  writeFileSync: mock(() => {}),
});

// The real node:fs with `overrides` on top. From Bun 1.5 a mocked builtin
// reaches `require("fs")` too (oven-sh/bun#44833), so the mock is what a
// CommonJS dependency gets when a test is the first to load it. ESLint's
// config loader calls `promisify(fs.stat)` as it loads, and throws on a mock
// that has no `stat`. The default export takes the overrides as well, so
// `require("fs")` and a default import see the same functions.
const overRealFileSystem = <T extends Record<string, unknown>>(
  overrides: T
) => {
  const mocked = { ...globalThis.__realFileSystem, ...overrides };

  return { ...mocked, default: mocked };
};

/**
 * `links` maps a path to the path its symbolic link points at: reads and
 * existence checks follow it, `lstatSync` reports it as a link, and
 * `realpathSync` resolves it. Everything else is the preload's mock.
 */
export const mockFileSystem = (
  files: Record<string, string>,
  links: Record<string, string> = {}
): void => {
  const resolve = (filePath: string): string =>
    links[String(filePath)] ?? String(filePath);

  mock.module("node:fs", () =>
    overRealFileSystem({
      ...defaultOverrides(),
      accessSync: mock((filePath: string) => {
        if (!(resolve(filePath) in files)) {
          throw new Error("ENOENT");
        }
      }),
      existsSync: mock((filePath: string) => resolve(filePath) in files),
      lstatSync: mock((filePath: string) => ({
        isSymbolicLink: () => String(filePath) in links,
      })),
      readFileSync: mock((filePath: string) => {
        const content = files[resolve(filePath)];

        if (content === undefined) {
          throw new Error("ENOENT");
        }

        return content;
      }),
      realpathSync: mock(resolve),
    })
  );
};

/**
 * The node:fs mock the test preload installs: the real module, in which
 * every path is missing and writes do nothing.
 */
export const defaultFileSystemMock = () =>
  overRealFileSystem(defaultOverrides());

export const restoreFileSystemMock = (): void => {
  mock.module("node:fs", defaultFileSystemMock);
};
