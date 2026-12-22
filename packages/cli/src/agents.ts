import { lstatSync, realpathSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

import type { PackageManagerName } from "nypm";

import { mergeAgentSettings } from "./agent-settings";
import { agents } from "./data/agents";
import type { Agent, AgentSettings } from "./data/agents";
import type { options } from "./data/options";
import { providers } from "./data/providers";
import { getRules, RULES_END, RULES_START } from "./data/rules";
import { localBinCommand } from "./integrations/project-command";
import {
  exists,
  projectPathRefusal,
  removeProjectFile,
  writeProjectFile,
} from "./utils";

type AgentId = (typeof options.agents)[number];

/** Every agent reads Ultracite's rules from here. */
export const AGENTS_FILE = "AGENTS.md";

/** One option in init's agent prompt. */
export interface AgentChoice {
  id: AgentId | "universal";
  promptLabel: string;
}

// Agents that need a step beyond AGENTS.md to see the rules.
const needsSetup = (agent: Agent): boolean =>
  Boolean(agent.imports || agent.rulesCopy || agent.settings);

const describeSetup = (agent: Agent): string => {
  if (agent.settings) {
    return `creates ${AGENTS_FILE} and ${agent.settings.path}`;
  }

  if (agent.rulesCopy) {
    return `creates ${AGENTS_FILE} and ${agent.rulesCopy}`;
  }

  return `creates ${AGENTS_FILE}, imported from your ${agent.imports?.[0] ?? "instructions file"}`;
};

/**
 * init's agent prompt: AGENTS.md, which covers every agent on its own, and
 * the agents that need one more file to read it.
 */
export const getAgentChoices = (): AgentChoice[] => {
  const covered = agents
    .filter((agent) => !needsSetup(agent))
    .slice(0, 3)
    .map((agent) => agent.name);

  return [
    {
      id: "universal",
      promptLabel: `Universal (creates ${AGENTS_FILE} for ${covered.join(", ")}, and more)`,
    },
    ...agents.filter(needsSetup).map((agent) => ({
      id: agent.id,
      promptLabel: `${agent.name} (${describeSetup(agent)})`,
    })),
  ];
};

// The block earlier versions wrote listed code standards under this heading,
// with no markers around it. It's still found, so init can replace it with
// the current block and take it out of the files it no longer writes.
const LEGACY_RULES_HEADER = "# Ultracite Code Standards";

// The last line of every legacy block, whatever the linter and package
// manager.
const LEGACY_RULES_FOOTER_RE =
  /^Most formatting and common issues are automatically fixed by .+ before committing to ensure compliance\.$/u;

const HEADING_RE = /^# /u;

const isBlockStart = (line: string): boolean =>
  line === RULES_START || line === LEGACY_RULES_HEADER;

// Where the rules block starting at `start` ends (inclusive): its closing
// line, or else the line before the next block, the next top-level heading
// of the user's or the file end.
const findBlockEnd = (lines: string[], start: number): number => {
  const legacy = lines[start] === LEGACY_RULES_HEADER;

  // A legacy block starts at its heading. The current one has its heading
  // below the opening marker, so the first heading found is its own.
  let ownHeadingSeen = legacy;

  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index];

    if (legacy ? LEGACY_RULES_FOOTER_RE.test(line) : line === RULES_END) {
      return index;
    }

    if (isBlockStart(line) || (HEADING_RE.test(line) && ownHeadingSeen)) {
      return index - 1;
    }

    ownHeadingSeen ||= HEADING_RE.test(line);
  }

  return lines.length - 1;
};

/**
 * `existing` with its Ultracite rules block replaced by `rules`, in place,
 * and any further copies removed (earlier versions appended a new block
 * whenever the linter, package manager or rules text changed). A block is
 * the current one, between its markers, or a legacy one. Returns null when
 * the file has no rules block. Line endings follow the file's own.
 */
export const replaceRulesBlock = (
  existing: string,
  rules: string
): string | null => {
  const eol = existing.includes("\r\n") ? "\r\n" : "\n";
  const lines = existing.split(/\r?\n/u);
  const blocks: [number, number][] = [];

  for (let index = 0; index < lines.length; index += 1) {
    if (isBlockStart(lines[index])) {
      const end = findBlockEnd(lines, index);
      blocks.push([index, end]);
      index = end;
    }
  }

  if (blocks.length === 0) {
    return null;
  }

  const output: string[] = [];
  let cursor = 0;

  for (const [position, [start, end]] of blocks.entries()) {
    output.push(...lines.slice(cursor, start));

    if (position === 0) {
      output.push(...rules.trimEnd().split("\n"));
    } else {
      // Drop the blank lines that separated the duplicate from what precedes it.
      while (output.at(-1) === "") {
        output.pop();
      }
    }

    cursor = end + 1;
  }

  const rest = lines.slice(cursor);

  // Keep a blank line between the rules and whatever follows them.
  if (rest.length > 0 && rest[0] !== "" && output.length > 0) {
    output.push("");
  }

  output.push(...rest);

  return output.join(eol);
};

const withLineEndings = (text: string, eol: string): string =>
  eol === "\n" ? text : text.replaceAll(/\r?\n/gu, eol);

const eolOf = (text: string): string => (text.includes("\r\n") ? "\r\n" : "\n");

// Adds Ultracite's block to `filePath`, or replaces the one it has, below the
// file's own content. Returns whether the file is new.
const upsertRulesBlock = async (
  filePath: string,
  rules: string
): Promise<boolean> => {
  if (!exists(filePath)) {
    await writeProjectFile(filePath, rules);

    return true;
  }

  const existing = await readFile(filePath, "utf-8");
  const replaced = replaceRulesBlock(existing, rules);

  if (replaced !== null) {
    if (replaced !== existing) {
      await writeProjectFile(filePath, replaced);
    }

    return false;
  }

  const eol = eolOf(existing);
  const kept = existing.trimEnd();
  await writeProjectFile(
    filePath,
    kept === ""
      ? withLineEndings(rules, eol)
      : `${kept}${eol}${eol}${withLineEndings(rules, eol)}`
  );

  return false;
};

// Symbolic links: writeProjectFile won't write through one, and removing one
// would delete the user's link, so a linked file is never written or removed.
const isSymlink = (filePath: string): boolean => {
  try {
    return lstatSync(filePath).isSymbolicLink();
  } catch {
    return false;
  }
};

// Whether `filePath` is AGENTS.md under another name, through a symbolic link
// either way (CLAUDE.md -> AGENTS.md, or AGENTS.md -> GEMINI.md). The agent
// already reads AGENTS.md through it, so it's left as it is.
const isAgentsFile = (filePath: string): boolean => {
  try {
    return realpathSync(filePath) === realpathSync(AGENTS_FILE);
  } catch {
    return false;
  }
};

// Where to write the rules: AGENTS.md, or the file it links to when it's a
// symbolic link to another file in the project. Null when it links outside
// the project or to nothing.
const agentsFileTarget = (): string | null => {
  if (!isSymlink(AGENTS_FILE)) {
    return AGENTS_FILE;
  }

  try {
    const target = path.relative(
      realpathSync(process.cwd()),
      realpathSync(AGENTS_FILE)
    );

    return target === "" || target.startsWith("..") || path.isAbsolute(target)
      ? null
      : target;
  } catch {
    return null;
  }
};

const readInstructions = async (
  filePath: string,
  warnings: string[]
): Promise<string | null> => {
  const refusal = projectPathRefusal(filePath, "read");

  if (refusal) {
    warnings.push(refusal);

    return null;
  }

  return await readFile(filePath, "utf-8");
};

const holdsRules = async (
  filePath: string,
  warnings: string[]
): Promise<boolean> => {
  if (!exists(filePath) || isAgentsFile(filePath)) {
    return false;
  }

  const contents = await readInstructions(filePath, warnings);

  return contents?.split(/\r?\n/u).some(isBlockStart) ?? false;
};

// Takes Ultracite's block out of a file an earlier version wrote the rules
// into, and removes the file when nothing else is left.
const removeLegacyRules = async (
  filePath: string,
  warnings: string[]
): Promise<boolean> => {
  if (!exists(filePath) || isAgentsFile(filePath)) {
    return false;
  }

  const existing = await readInstructions(filePath, warnings);

  if (existing === null) {
    return false;
  }

  const remaining = replaceRulesBlock(existing, "");

  if (remaining === null) {
    return false;
  }

  if (isSymlink(filePath)) {
    warnings.push(
      `${filePath} is a symbolic link, so Ultracite left the rules an earlier version wrote there. ${AGENTS_FILE} holds Ultracite's block now: remove the "${LEGACY_RULES_HEADER}" section from the file it links to.`
    );

    return false;
  }

  const rest = remaining.trim();

  await (rest === ""
    ? removeProjectFile(filePath)
    : writeProjectFile(filePath, `${rest}${eolOf(existing)}`));

  return true;
};

// Fenced code blocks and code spans.
const CODE_RE = /```[\s\S]*?(?:```|$)|`[^`\n]*`/gu;

// Adds an `@AGENTS.md` import to the first of the agent's own instructions
// files that exists, unless it already has one or one of them is AGENTS.md
// through a link. Returns the file it changed.
const importAgentsFile = async (
  agent: Agent,
  warnings: string[]
): Promise<string | null> => {
  const candidates = (agent.imports ?? []).filter((candidate) =>
    exists(candidate)
  );

  const [filePath] = candidates;

  if (!filePath || candidates.some(isAgentsFile)) {
    return null;
  }

  const target = path.posix.relative(path.posix.dirname(filePath), AGENTS_FILE);
  const line = `@${target}`;
  const existing = await readInstructions(filePath, warnings);

  if (existing === null) {
    return null;
  }

  // An import works anywhere in the text, except in code.
  const imported = existing
    .replaceAll(CODE_RE, "")
    .split(/[\s()]+/u)
    .some((word) =>
      [line, `@./${target}`].includes(word.replace(/[.,;:!?]+$/u, ""))
    );

  if (imported) {
    return null;
  }

  if (isSymlink(filePath)) {
    warnings.push(
      `${filePath} is a symbolic link, so Ultracite didn't add \`${line}\` to it. Add that import to the file it links to so ${agent.name} reads ${AGENTS_FILE}.`
    );

    return null;
  }

  const eol = eolOf(existing);
  const kept = existing.trimEnd();
  await writeProjectFile(
    filePath,
    kept === "" ? `${line}${eol}` : `${kept}${eol}${eol}${line}${eol}`
  );

  return filePath;
};

// Copies the rules into the one file an agent reads instead of AGENTS.md.
// Returns whether it changed the file.
const copyRules = async (
  agent: Agent,
  filePath: string,
  rules: string,
  warnings: string[]
): Promise<boolean> => {
  if (isAgentsFile(filePath)) {
    return false;
  }

  if (isSymlink(filePath)) {
    warnings.push(
      `${filePath} is a symbolic link, so Ultracite didn't copy its rules there. Add the rules from ${AGENTS_FILE} to the file it links to so ${agent.name} sees them.`
    );

    return false;
  }

  await upsertRulesBlock(filePath, rules);

  return true;
};

// Points the agent's settings file at AGENTS.md (and, for Aider, its lint
// command at Ultracite). Returns whether it changed the file.
const updateSettings = async (
  agent: Agent,
  settings: AgentSettings,
  fixCommand: string,
  warnings: string[]
): Promise<boolean> => {
  if (isSymlink(settings.path)) {
    const lint = settings.lintKey
      ? ` and set \`${settings.lintKey.join(".")}\` to \`${fixCommand}\``
      : "";

    warnings.push(
      `${settings.path} is a symbolic link, so Ultracite didn't change it. In the file it links to, add ${AGENTS_FILE} to \`${settings.readKey.join(".")}\`${lint} so ${agent.name} reads the rules.`
    );

    return false;
  }

  const existing = exists(settings.path)
    ? await readFile(settings.path, "utf-8")
    : "";

  let merged: string;

  // A file with a syntax error is left for the user to fix, and the rest of
  // the setup still runs.
  try {
    merged = mergeAgentSettings(existing, settings, AGENTS_FILE, fixCommand);
  } catch (error) {
    warnings.push(
      `${error instanceof Error ? error.message : String(error)} It was left unchanged; fix it and re-run \`ultracite init\` so ${agent.name} reads ${AGENTS_FILE}.`
    );

    return false;
  }

  if (merged === existing) {
    return false;
  }

  await writeProjectFile(settings.path, merged);

  return true;
};

interface AgentSetup {
  files: string[];
  warnings: string[];
}

// What an agent needs beyond AGENTS.md, in order: its old rules file
// cleaned up first, so the import can land in what's left of it.
const setUpAgent = async (
  agent: Agent,
  rules: string,
  fixCommand: string
): Promise<AgentSetup> => {
  const warnings: string[] = [];
  const legacy = agent.legacyRules ?? [];

  const cleaned = await Promise.all(
    legacy.map((file) => removeLegacyRules(file, warnings))
  );

  const files = legacy.filter((_, index) => cleaned[index]);

  if (
    agent.rulesCopy &&
    (await copyRules(agent, agent.rulesCopy, rules, warnings))
  ) {
    files.push(agent.rulesCopy);
  }

  if (
    agent.settings &&
    (await updateSettings(agent, agent.settings, fixCommand, warnings))
  ) {
    files.push(agent.settings.path);
  }

  const imported = await importAgentsFile(agent, warnings);

  if (imported) {
    files.push(imported);
  }

  return { files, warnings };
};

/** What `writeAgentFiles` did. */
export interface AgentFilesResult {
  /** Whether AGENTS.md is new. */
  created: boolean;
  /** Other files it created or changed. */
  files: string[];
  /**
   * Changes it left to the user, such as an import it couldn't add to a
   * file that's a symbolic link.
   */
  warnings: string[];
}

/**
 * Writes the rules to AGENTS.md, then gives each selected agent what it needs
 * to read them: an import, a copy, or a settings file. Agents an earlier
 * version set up (their old rules file still holds Ultracite's block) are
 * moved over too, whether or not they were selected, so the old file stops
 * shadowing AGENTS.md. Files that are symbolic links are never written
 * through or removed: one that links to AGENTS.md (or that AGENTS.md links
 * to) needs nothing more, and any other gets a warning instead.
 */
export const writeAgentFiles = async (
  selection: readonly (AgentId | "universal")[],
  packageManager: PackageManagerName,
  linter: (typeof options.linters)[number]
): Promise<AgentFilesResult> => {
  const provider = providers.find((p) => p.id === linter);

  if (!provider) {
    throw new Error(`Provider "${linter}" not found`);
  }

  // The rules tell agents to run the project's installed CLI; a dlx runner
  // fetches the latest release, and `yarn dlx` doesn't exist in Yarn 1.
  const ultracite = localBinCommand(packageManager, "ultracite");
  const rules = getRules(ultracite, provider.name);
  const target = agentsFileTarget();
  const created = target ? await upsertRulesBlock(target, rules) : false;

  const warnings = target
    ? []
    : [
        `${AGENTS_FILE} is a symbolic link to a file outside the project or to nothing, so Ultracite didn't write its rules. Replace it with a file and re-run \`ultracite init\`.`,
      ];

  const legacy = await Promise.all(
    agents.map(async (agent) => {
      const found = await Promise.all(
        (agent.legacyRules ?? []).map((file) => holdsRules(file, warnings))
      );

      return found.includes(true);
    })
  );

  const toSetUp = agents.filter(
    (agent, index) => selection.includes(agent.id) || legacy[index]
  );

  // No two agents touch the same file, so they're set up side by side.
  const touched = await Promise.all(
    toSetUp.map((agent) => setUpAgent(agent, rules, `${ultracite} fix`))
  );

  return {
    created,
    files: [...new Set(touched.flatMap((setup) => setup.files))],
    warnings: [
      ...new Set([...warnings, ...touched.flatMap((setup) => setup.warnings)]),
    ],
  };
};
