import { major, minVersion, valid, validRange } from "semver";

import { findInstalledPackage } from "./config-resolution";
import { readPackageJson } from "./schemas";

// The first TypeScript major without the compiler API typescript-eslint
// reads. Its plugin throws on load there, which stops every ESLint run.
const UNSUPPORTED_MAJOR = 7;

const ADVICE =
  "Point `typescript` at the TypeScript 6 API with `npm:@typescript/typescript6@^6.0.2` in package.json, and add `@typescript/native` as `npm:typescript@^7.0.2` to keep TypeScript 7's `tsc`.";

const NPM_FOUND_RE = /Found: typescript@(?<major>\d+)\./u;

const describeUnsupported = (version: string): string =>
  `typescript-eslint doesn't support TypeScript ${version}, so ESLint can't load Ultracite's config. ${ADVICE}`;

/**
 * Why ESLint can't run on the TypeScript installed in the project, or null
 * when it can. The TypeScript 6 API package installed under the name
 * `typescript` reports a 6.x version, so it passes.
 */
export const installedTypescriptProblem = (): string | null => {
  const version = findInstalledPackage("typescript")?.manifest.version;

  return version && valid(version) && major(version) >= UNSUPPORTED_MAJOR
    ? describeUnsupported(version)
    : null;
};

/**
 * The same for a project that may have nothing installed yet, which is judged
 * by the lowest version its package.json allows.
 */
export const projectTypescriptProblem = async (): Promise<string | null> => {
  if (findInstalledPackage("typescript")) {
    return installedTypescriptProblem();
  }

  const pkg = await readPackageJson();

  const range =
    pkg?.devDependencies?.typescript ?? pkg?.dependencies?.typescript;

  const lowest = range && validRange(range) ? minVersion(range) : null;

  return lowest && lowest.major >= UNSUPPORTED_MAJOR
    ? describeUnsupported(lowest.version)
    : null;
};

/**
 * What to do about an npm install that failed because typescript-eslint's
 * peer range leaves out the project's TypeScript, or null for any other
 * failure. Forcing the install through would only move the error to ESLint.
 */
export const npmTypescriptConflict = (output: string): string | null => {
  const found = NPM_FOUND_RE.exec(output)?.groups?.major;

  return found &&
    Number(found) >= UNSUPPORTED_MAJOR &&
    output.includes("@typescript-eslint/")
    ? describeUnsupported(found)
    : null;
};
