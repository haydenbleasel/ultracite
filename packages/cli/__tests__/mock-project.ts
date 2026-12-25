import { mock } from "bun:test";

import { mockFileSystem } from "./mock-fs";

/**
 * A project whose files are exactly `files`, keyed by the paths the code
 * reads them at, for both node:fs and node:fs/promises. Returns what gets
 * written. Put node:fs back with `restoreFileSystemMock` afterwards.
 */
export const mockProject = (
  files: Record<string, string>
): Map<string, string> => {
  const written = new Map<string, string>();

  mock.module("node:fs/promises", () => ({
    access: mock((path: string) =>
      path in files ? Promise.resolve() : Promise.reject(new Error("ENOENT"))
    ),
    mkdir: mock(() => Promise.resolve()),
    readFile: mock((path: string) =>
      path in files
        ? Promise.resolve(files[path])
        : Promise.reject(new Error("ENOENT"))
    ),
    writeFile: mock((path: string, content: string) => {
      written.set(path, content);

      return Promise.resolve();
    }),
  }));
  mockFileSystem(files);

  return written;
};

/**
 * A project whose files are exactly `files`, for a linter adapter that
 * replaces its config. Returns mocks that record what it writes, removes and
 * warns about.
 */
export const mockConfigProject = (files: Record<string, string>) => {
  const writeFile = mock((_path: string, _content: string) =>
    Promise.resolve()
  );

  const rm = mock((_path: string) => Promise.resolve());
  const warn = mock((_message: string) => {});

  const read = (filePath: string) => {
    const content = files[String(filePath)];

    if (content === undefined) {
      throw new Error("ENOENT");
    }

    return content;
  };

  mock.module("node:fs/promises", () => ({
    readFile: mock((filePath: string) => Promise.resolve(read(filePath))),
    rm,
    writeFile,
  }));
  mock.module("node:fs", () => ({
    accessSync: mock((filePath: string) => {
      read(filePath);
    }),
    existsSync: mock(() => false),
    lstatSync: mock(() => ({ isSymbolicLink: () => false })),
    mkdirSync: mock(() => {}),
    readFileSync: mock(read),
    realpathSync: mock((filePath: string) => filePath),
  }));
  mock.module("@clack/prompts", () => ({
    log: { error: mock(), info: mock(), success: mock(), warn },
  }));

  return { rm, warn, writeFile };
};
