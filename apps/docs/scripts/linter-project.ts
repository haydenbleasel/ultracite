/**
 * What compare-data.ts and framework-data.ts share: a scratch project with
 * the linters and the presets of this checkout in it, and what it takes to
 * run them there.
 */
import { mkdir, readdir, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

export const cliDir = path.join(import.meta.dirname, "../../../packages/cli");
export const cliRequire = createRequire(path.join(cliDir, "package.json"));

export const packageVersion = (name: string): string =>
  // SAFETY: every package.json has a version string.
  (cliRequire(`${name}/package.json`) as { version: string }).version;

export const run = async (
  command: string[],
  cwd: string
): Promise<{ stderr: string; stdout: string }> => {
  const child = Bun.spawn(command, { cwd, stderr: "pipe", stdout: "pipe" });

  const [stdout, stderr] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);

  await child.exited;

  return { stderr, stdout };
};

export const writeFiles = async (
  dir: string,
  files: Record<string, string>
): Promise<void> => {
  await Promise.all(
    Object.entries(files).map(async ([name, contents]) => {
      const file = path.join(dir, name);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, contents);
    })
  );
};

// The linters' packages, where the configs and plugins look for them, with
// the presets from this checkout.
export const linkModules = async (dir: string): Promise<void> => {
  const source = path.join(cliDir, "node_modules");
  await mkdir(path.join(dir, "node_modules"));
  const names = await readdir(source);
  await Promise.all(
    names
      .filter((name) => name !== "ultracite")
      .map((name) =>
        symlink(path.join(source, name), path.join(dir, "node_modules", name))
      )
  );
  await symlink(cliDir, path.join(dir, "node_modules/ultracite"));
};

// Oxlint names a rule by plugin and rule, `eslint-plugin-react(jsx-key)`.
export const OXLINT_CODE = /^(?<plugin>.+)\((?<name>.+)\)$/u;
