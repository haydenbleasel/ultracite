import process from "node:process";

import { coerce, minVersion } from "semver";

import packageJson from "../package.json" with { type: "json" };

/** The versions the check reads. `bun` is only set when Bun runs the CLI. */
interface RuntimeVersions {
  bun?: string;
  node: string;
}

/**
 * Return an upgrade message when the running Node.js is too old to load the
 * CLI, otherwise null.
 *
 * Only a major below the lowest one in `engines.node` is refused, which is
 * where the CLI's own dependencies stop loading (execa 10 needs
 * `Set.prototype.union`, new in Node 22). The exact floor inside a supported
 * major is what a lint plugin declares, and the CLI runs below it, so those
 * releases and the majors between two supported ones are let through.
 *
 * Bun is never refused: the Node.js version it reports is a compatibility
 * number that says nothing about what it can load (Bun 1.3 reports 24.3.0).
 *
 * Only the major is compared, so a nightly or release candidate, which a
 * semver range rejects, counts as the release it is building towards.
 *
 * Keep this module free of dependencies that need a newer Node themselves.
 * Callers must run it before importing those modules.
 */
export const getUnsupportedNodeMessage = (
  versions: RuntimeVersions = process.versions
): string | null => {
  if (versions.bun) {
    return null;
  }

  const range = packageJson.engines.node;
  const lowestMajor = minVersion(range)?.major ?? 0;
  const major = coerce(versions.node)?.major;

  // A version that can't be read is let through rather than refused.
  if (major === undefined || major >= lowestMajor) {
    return null;
  }

  return [
    `Ultracite requires Node.js ${range}.`,
    `You are running Node.js ${versions.node}.`,
    `Upgrade Node.js and try again (for example: nvm install ${lowestMajor} && nvm use ${lowestMajor}).`,
  ].join("\n");
};

/**
 * Print a clear message and set exit code 1 when Node is too old to load the
 * CLI. Returns whether the CLI may load.
 *
 * Sets `process.exitCode` rather than calling `process.exit()`, which can drop
 * the message while a write to a piped stderr is still pending.
 */
export const ensureSupportedNodeEngine = (
  versions: RuntimeVersions = process.versions
): boolean => {
  const message = getUnsupportedNodeMessage(versions);

  if (message) {
    console.error(message);
    process.exitCode = 1;

    return false;
  }

  return true;
};
