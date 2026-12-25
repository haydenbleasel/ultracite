import { readFile } from "node:fs/promises";

import { log } from "@clack/prompts";
import { addDevDependency } from "nypm";
import type { PackageManager, PackageManagerName } from "nypm";
import YAML from "yaml";

import { getRootInstallOptions } from "../package-manager";
import { readPackageJson } from "../schemas";
import { spawnSync } from "../spawn-sync";
import { exists, updatePackageJson, writeProjectFile } from "../utils";
import {
  chainScript,
  isGeneratedUltraciteFixCommand,
  localBinCommand,
  runsUltraciteFix,
  ultraciteFixCommand,
} from "./project-command";
import { stagedFileExtensions } from "./staged-files";
import {
  getYamlEntry,
  renderYamlDocument,
  someYamlString,
  yamlAliasTargets,
  yamlMapEntries,
  yamlSeqEntries,
} from "./yaml-document";
import type { YamlEntry, YamlValueNode } from "./yaml-document";

const defaultPath = "./lefthook.yml";

// lefthook's own lookup order (internal/config/load.go): extensions in the
// outer loop, names in the inner one, and the first file found is the only
// one used. Writing lefthook.yml next to a user's .lefthook.yml or
// lefthook.yaml would silently replace their config.
const configNames = ["lefthook", ".lefthook", ".config/lefthook"];
const configExtensions = [".yml", ".yaml", ".json", ".jsonc", ".toml"];

/** Every config file Lefthook reads, in its order. */
export const lefthookConfigPaths = configExtensions.flatMap((extension) =>
  configNames.map((name) => `./${name}${extension}`)
);

const findConfigPath = (): string | undefined =>
  lefthookConfigPaths.find((file) => exists(file));

const isYamlPath = (file: string): boolean =>
  file.endsWith(".yml") || file.endsWith(".yaml");

// The narrower list init wrote before v8, when the job fixed the whole
// project and the globs only decided whether it ran.
const legacyFileExtensions = ["js", "jsx", "ts", "tsx", "json", "jsonc", "css"];

// The full list init has written since v8, first as one glob per extension
// and then as a single brace glob. A snapshot, not a copy to keep in sync
// with stagedFileExtensions: a glob written with this list has to stay
// recognized after that one changes, so it can still be widened.
const v8FileExtensions = [
  "js",
  "jsx",
  "mjs",
  "cjs",
  "ts",
  "tsx",
  "mts",
  "cts",
  "json",
  "jsonc",
  "css",
  "scss",
  "less",
  "vue",
  "svelte",
  "astro",
  "html",
  "md",
  "mdx",
  "yaml",
  "yml",
  "graphql",
  "gql",
];

// Every list a release has written as a brace glob, apart from the current
// stagedFileExtensions. Before changing that list, add a snapshot of it as it
// was here, the way v8FileExtensions is one. A release's globs that are
// missing here are taken for hand-written ones and never widened, and a test
// in lefthook.test.ts fails until the snapshot is added.
const earlierBraceGlobExtensions = [v8FileExtensions];

// With lefthook's default (gobwas) matcher `*` crosses directories, so
// `*.js` matches every .js file, while `**/*.js` needs at least one directory
// and skips root files like `index.ts` or `package.json`. The doublestar
// matcher behaves like a shell glob, where `**/*.js` is the one that matches
// everywhere.
const globPrefix = (doublestar: boolean): string => (doublestar ? "**/" : "");

const globsFor = (extensions: string[], doublestar: boolean): string[] =>
  extensions.map((extension) => `${globPrefix(doublestar)}*.${extension}`);

const compactGlobFor = (extensions: string[], doublestar: boolean): string =>
  `${globPrefix(doublestar)}*.{${extensions.join(",")}}`;

const createGlob = (doublestar: boolean): string =>
  compactGlobFor(stagedFileExtensions, doublestar);

// A glob as YAML, double-quoted (JSON's quoting is valid YAML) so a leading
// `*` isn't read as an alias, and a list in flow style.
const yamlGlob = (glob: string | string[]): string =>
  Array.isArray(glob)
    ? `[${glob.map((item) => JSON.stringify(item)).join(", ")}]`
    : JSON.stringify(glob);

// Every glob an init has written, for either matcher, as JSON, with the file
// types it covers: the legacy and v8 lists (the legacy `**` form also missed
// root-level files under the default matcher), and the brace glob for each
// list of extensions a release has had.
const generatedGlobs = new Map(
  [false, true].flatMap((doublestar) => [
    ...[legacyFileExtensions, v8FileExtensions].map(
      (extensions) =>
        [JSON.stringify(globsFor(extensions, doublestar)), extensions] as const
    ),
    ...[...earlierBraceGlobExtensions, stagedFileExtensions].map(
      (extensions) =>
        [
          JSON.stringify(compactGlobFor(extensions, doublestar)),
          extensions,
        ] as const
    ),
  ])
);

// The job init writes, as a YAML list item indented by `indent`.
const renderJob = (
  command: string,
  doublestar: boolean,
  indent: string
): string =>
  [
    `- run: ${command}`,
    `  glob: ${yamlGlob(createGlob(doublestar))}`,
    "  stage_fixed: true",
  ]
    .map((line) => `${indent}${line}`)
    .join("\n");

// lefthook substitutes the staged files that match the job's globs, so only
// those are fixed, and stage_fixed re-stages just them.
const STAGED_FILES = "{staged_files}";

const stagedFixCommand = (packageManager: PackageManagerName): string =>
  `${ultraciteFixCommand(packageManager)} ${STAGED_FILES}`;

/**
 * Whether a job's `run` is one an `init` wrote: a generated `ultracite fix`
 * command followed by `{staged_files}`, or on its own as before v8, when the
 * job fixed the whole project.
 */
const isGeneratedJobCommand = (command: string): boolean => {
  const trimmed = command.trim();

  const withoutFiles = trimmed.endsWith(` ${STAGED_FILES}`)
    ? trimmed.slice(0, -STAGED_FILES.length)
    : trimmed;

  return isGeneratedUltraciteFixCommand(withoutFiles);
};

const createLefthookConfig = (packageManager: PackageManagerName) =>
  `pre-commit:
  jobs:
${renderJob(stagedFixCommand(packageManager), false, "    ")}
`;

const createJobNode = (
  doc: YAML.Document,
  command: string,
  doublestar: boolean
): YAML.Node =>
  // A Map keeps lefthook's conventional key order (run first).
  doc.createNode(
    new Map<string, boolean | string>([
      ["run", command],
      ["glob", createGlob(doublestar)],
      ["stage_fixed", true],
    ])
  );

// A line that sets the doublestar matcher in YAML, JSON or TOML. For configs
// init can't parse, where the job it prints still needs the right glob.
const DOUBLESTAR_MATCHER_RE =
  /^[ \t]*["']?glob_matcher["']?[ \t]*[:=][ \t]*["']?doublestar\b/mu;

const usesDoublestarMatcher = (doc: YAML.Document): boolean => {
  const matcher = YAML.isMap(doc.contents)
    ? getYamlEntry(doc, doc.contents, "glob_matcher")?.node
    : undefined;

  return YAML.isScalar(matcher) && matcher.value === "doublestar";
};

/**
 * The part of the pre-commit hook a YAML anchor shares with whatever else
 * uses the anchor (other hooks, as a rule): the hook itself, its `jobs` list
 * or `commands` map, or the Ultracite job. An edit inside it would show up
 * in those places too.
 */
type SharedScope = "commands" | "hook" | "job" | "jobs";

// How the warnings name a shared part: as what pre-commit shares, and as
// what it needs a copy of.
const sharedScopeNames: Record<SharedScope, [shared: string, copy: string]> = {
  commands: ["its commands", "the commands"],
  hook: ["the whole hook", "the hook"],
  job: ["the job", "the job"],
  jobs: ["its jobs list", "the jobs list"],
};

/**
 * Tells the user to add the job by hand, with the whole job as init would
 * write it. `shared` is what kept init from adding it; without it the config
 * is one init doesn't edit (JSON, TOML, YAML it can't parse or of an
 * unexpected shape).
 */
const warnManualAdd = (
  file: string,
  { command, doublestar }: { command: string; doublestar: boolean },
  shared?: SharedScope
): void => {
  const job = renderJob(command, doublestar, "  ");

  if (shared === undefined) {
    log.warn(
      `Could not add the Ultracite job to ${file} automatically. Add this to its pre-commit jobs:\n${job}`
    );

    return;
  }

  const [what, copy] = sharedScopeNames[shared];

  log.warn(
    `Could not add the Ultracite job to ${file}: pre-commit shares ${what} through a YAML anchor, so a job added here would run everywhere else the anchor is used. Give pre-commit its own copy of ${copy}, and add this to its jobs:\n${job}`
  );
};

/**
 * Values left for the user to set in the Ultracite job, because an edit in
 * place would change other hooks or jobs too.
 */
interface ManualEdits {
  // Each value to set, as a key and its YAML.
  fields: [key: string, value: string][];
  // What a YAML anchor or alias shares: a part of the hook that holds the
  // job, or these keys of the job, with other jobs.
  shared: SharedScope | string[];
}

// What happened to a document, and what is left to do by hand.
interface ConfigUpdate {
  // Set when there's no Ultracite job and none could be added: what an
  // anchor shares, or "shape" for a config init doesn't know how to edit.
  cannotAdd?: SharedScope | "shape";
  changed: boolean;
  manual?: ManualEdits;
}

const warnManualEdits = (
  file: string,
  { fields, shared }: ManualEdits
): void => {
  const values = fields.map(([key, value]) => `  ${key}: ${value}`);

  if (Array.isArray(shared)) {
    log.warn(
      [
        `Could not fully update the Ultracite job in ${file}: a YAML anchor or alias shares its ${shared.join(" and ")} with other jobs, so an edit here would change them too. Set these on the job itself instead:`,
        ...values,
      ].join("\n")
    );

    return;
  }

  const [what, copy] = sharedScopeNames[shared];
  const where = shared === "job" ? "" : " in the Ultracite job";

  log.warn(
    [
      `Could not update the Ultracite job in ${file}: pre-commit shares ${what} through a YAML anchor, so an edit here would also change every other place the anchor is used. Give pre-commit its own copy of ${copy}, with these values${where}:`,
      ...values,
    ].join("\n")
  );
};

// Whether an edit to an entry's value would show up somewhere else.
type IsShared = (entry: YamlEntry) => boolean;

// An empty key (`jobs:`) that nothing else uses, which init can fill in.
const isBlankEntry = (entry: YamlEntry, isShared: IsShared): boolean =>
  YAML.isScalar(entry.node) && entry.node.value === null && !isShared(entry);

// A job's command, through an alias or a merge key if that's where it is.
const jobCommand = (doc: YAML.Document, job: YAML.YAMLMap): string => {
  const run = getYamlEntry(doc, job, "run")?.node;

  return YAML.isScalar(run) ? String(run.value) : "";
};

/**
 * The job (or command) in a pre-commit hook that runs ultracite fix, with
 * the part of the hook an anchor shares, if any: the list or map holding the
 * job, or the job itself. Aliases and merge keys are followed, so a job that
 * comes from an anchor elsewhere is found too.
 */
const findUltraciteJob = (
  doc: YAML.Document,
  hook: YAML.YAMLMap,
  isShared: IsShared
): { job: YAML.YAMLMap; shared?: SharedScope } | undefined => {
  const jobs = getYamlEntry(doc, hook, "jobs");
  const commands = getYamlEntry(doc, hook, "commands");

  const lists = [
    {
      items: YAML.isSeq(jobs?.node) ? yamlSeqEntries(doc, jobs.node) : [],
      list: jobs,
      scope: "jobs",
    },
    {
      items: YAML.isMap(commands?.node)
        ? yamlMapEntries(doc, commands.node)
        : [],
      list: commands,
      scope: "commands",
    },
  ] as const;

  for (const { items, list, scope } of lists) {
    for (const item of items) {
      const job = item.node;

      if (YAML.isMap(job) && runsUltraciteFix(jobCommand(doc, job))) {
        if (list && isShared(list)) {
          return { job, shared: scope };
        }

        return { job, shared: isShared(item) ? "job" : undefined };
      }
    }
  }

  return undefined;
};

/**
 * A glob's patterns as JSON, the form generatedGlobs is keyed by: a string,
 * or a list of them with alias items followed. Undefined for anything else.
 */
const globPatterns = (
  doc: YAML.Document,
  glob: YamlValueNode | undefined
): string | undefined => {
  if (YAML.isScalar(glob)) {
    return JSON.stringify(glob.value);
  }

  if (!YAML.isSeq(glob)) {
    return undefined;
  }

  const items = yamlSeqEntries(doc, glob).map((item) => item.node);

  return items.every((item) => YAML.isScalar(item))
    ? JSON.stringify(items.map((item) => item.value))
    : undefined;
};

/**
 * Whether a job's glob can be rewritten in place: a scalar or a list of them
 * that belongs to the job, with nothing aliasing it or any of its items.
 * A glob that comes from an alias or a merge key, or holds an alias, is
 * another job's too.
 */
const isEditableGlob = (
  doc: YAML.Document,
  entry: YamlEntry,
  isShared: IsShared
): boolean => {
  if (isShared(entry)) {
    return false;
  }

  return (
    YAML.isScalar(entry.node) ||
    (YAML.isSeq(entry.node) &&
      yamlSeqEntries(doc, entry.node).every(
        (item) => YAML.isScalar(item.node) && !isShared(item)
      ))
  );
};

/**
 * The glob to write in place of one an init wrote (a list, or a brace glob
 * for other extensions or the other matcher), given its patterns as JSON.
 * With `widen`, it's the current brace glob. Without it, for a job that
 * doesn't run the current command, it keeps its form and file types and only
 * gets the configured matcher's prefix, so it still matches files in every
 * directory. Undefined when the glob is already up to date or was edited by
 * hand.
 */
const upgradedGlob = (
  patterns: string | undefined,
  { doublestar, widen }: { doublestar: boolean; widen: boolean }
): string | string[] | undefined => {
  const extensions =
    patterns === undefined ? undefined : generatedGlobs.get(patterns);

  if (!extensions) {
    return undefined;
  }

  // A list's JSON is an array.
  const sameForm = patterns?.startsWith("[")
    ? globsFor(extensions, doublestar)
    : compactGlobFor(extensions, doublestar);

  const value = widen ? createGlob(doublestar) : sameForm;

  return JSON.stringify(value) === patterns ? undefined : value;
};

// Writes a glob from upgradedGlob in place of the job's glob, keeping its
// comments.
const setGlob = (
  doc: YAML.Document,
  job: YAML.YAMLMap,
  glob: YamlValueNode | undefined,
  value: string | string[]
): void => {
  if (YAML.isScalar(glob)) {
    // Keeps the scalar's comments, quoting and anchor.
    glob.value = value;

    return;
  }

  if (!YAML.isSeq(glob)) {
    return;
  }

  if (Array.isArray(value)) {
    // Item by item, so each keeps its comments.
    for (const [index, item] of glob.items.entries()) {
      if (YAML.isScalar(item)) {
        item.value = value[index];
      }
    }

    return;
  }

  const compact = doc.createNode(value);

  // Comments above the list and on its items move above the replacement
  // scalar. With none, it stays on the `glob:` line, and so does a comment
  // after the list. A blank line that was above the list would move the
  // scalar off that line too, so it isn't kept.
  const comments = glob.items.flatMap((item) =>
    YAML.isNode(item) ? [item.commentBefore, item.comment] : []
  );

  compact.commentBefore =
    [glob.commentBefore, ...comments].filter(Boolean).join("\n") || undefined;
  compact.comment = glob.comment;
  // Nothing aliases the list, or it wouldn't be edited, but its anchor stays.
  compact.anchor = glob.anchor;
  job.set("glob", compact);
};

// What upgradeJobGlob did with a job's glob.
interface GlobUpgrade {
  changed: boolean;
  // Whether the glob could be written: it isn't shared.
  editable: boolean;
  // The glob still to set by hand.
  left?: string | string[];
}

/**
 * Brings a job's glob up to date, if an init wrote it. With `current`, the
 * job runs the current command once init is done, and its glob becomes the
 * current brace glob. Otherwise it keeps its form and file types and only
 * gets the matcher fixed. A glob that isn't `editable` (it's shared) is left
 * as it is.
 *
 * Returns whether the glob was written, and in `left` the glob still to set
 * by hand: one that couldn't be written, or the current glob for a job that
 * waits for its command to be replaced by hand, so both can be set in one
 * edit.
 */
const upgradeJobGlob = (
  doc: YAML.Document,
  job: YAML.YAMLMap,
  {
    current,
    doublestar,
    generated,
    isEditable,
  }: {
    current: boolean;
    doublestar: boolean;
    generated: boolean;
    isEditable: (entry: YamlEntry) => boolean;
  }
): GlobUpgrade => {
  const entry = getYamlEntry(doc, job, "glob");
  const patterns = globPatterns(doc, entry?.node);
  const editable = entry !== undefined && isEditable(entry);
  const wanted = upgradedGlob(patterns, { doublestar, widen: generated });

  const written = editable
    ? upgradedGlob(patterns, { doublestar, widen: current })
    : undefined;

  if (written !== undefined) {
    setGlob(doc, job, entry?.node, written);
  }

  return {
    changed: written !== undefined,
    editable,
    left:
      JSON.stringify(wanted) === JSON.stringify(written) ? undefined : wanted,
  };
};

/**
 * Brings an ultracite job written by an earlier init up to date: a dlx
 * command (which Yarn 1 can't run, and which ignores the pinned version)
 * becomes the installed binary, a command without `{staged_files}` (which
 * fixed the whole project) gets it, and generated globs become a single
 * brace glob for the configured matcher.
 *
 * The file types follow the command. Only a job that runs the current
 * command gets the current types: one whose command was edited, or is
 * outdated and can't be written, keeps its types and only gets the matcher
 * fixed, so an old whole-project fix doesn't start running for more commits.
 *
 * Nothing shared is edited: not a job in a part of the hook an anchor shares
 * (`shared`), and not a command or glob that an alias or a merge key brings
 * in or that another job aliases. Returns whether anything changed, and the
 * values those leave to set by hand.
 */
const upgradeUltraciteJob = (
  doc: YAML.Document,
  job: YAML.YAMLMap,
  {
    command,
    doublestar,
    isShared,
    shared,
  }: {
    command: string;
    doublestar: boolean;
    isShared: IsShared;
    shared: SharedScope | undefined;
  }
): ConfigUpdate => {
  const runEntry = getYamlEntry(doc, job, "run");
  const run = runEntry?.node;

  const generated =
    YAML.isScalar(run) && isGeneratedJobCommand(String(run.value));

  const outdated = generated && run.value !== command;

  const commandWritten =
    outdated &&
    shared === undefined &&
    runEntry !== undefined &&
    !isShared(runEntry);

  if (commandWritten) {
    // Only `run`, keeping its comments.
    run.value = command;
  }

  const glob = upgradeJobGlob(doc, job, {
    current: generated && (!outdated || commandWritten),
    doublestar,
    generated,
    isEditable: (entry) =>
      shared === undefined && isEditableGlob(doc, entry, isShared),
  });

  const fields: ManualEdits["fields"] = [];
  const sharedKeys: string[] = [];

  if (outdated && !commandWritten) {
    fields.push(["run", command]);
    sharedKeys.push("run");
  }

  if (glob.left !== undefined) {
    fields.push(["glob", yamlGlob(glob.left)]);

    // Not for a glob that only waits for the command.
    if (!glob.editable) {
      sharedKeys.push("glob");
    }
  }

  return {
    changed: commandWritten || glob.changed,
    manual:
      fields.length > 0 ? { fields, shared: shared ?? sharedKeys } : undefined,
  };
};

/**
 * Adds the ultracite job to a lefthook config document, or brings the one
 * it has up to date, through the yaml Document API so any indentation style
 * stays valid and comments survive. Aliases and merge keys are read the way
 * Lefthook reads them, and nothing an anchor shares with another hook or job
 * is edited. Returns whether the document changed and what is left to do by
 * hand.
 */
const addUltraciteJob = (
  doc: YAML.Document,
  { command, doublestar }: { command: string; doublestar: boolean }
): ConfigUpdate => {
  if (doc.contents === null) {
    doc.contents = doc.createNode({});
  }

  const root = doc.contents;

  if (!YAML.isMap(root)) {
    return { cannotAdd: "shape", changed: false };
  }

  // An anchor only shares a node when an alias points at it.
  const targets = yamlAliasTargets(doc);

  const isShared: IsShared = (entry) =>
    !entry.own || (entry.node !== undefined && targets.has(entry.node));

  const hookEntry = getYamlEntry(doc, root, "pre-commit");

  if (hookEntry === undefined || isBlankEntry(hookEntry, isShared)) {
    root.set(
      "pre-commit",
      doc.createNode({ jobs: [createJobNode(doc, command, doublestar)] })
    );

    return { changed: true };
  }

  const hook = hookEntry.node;

  if (!YAML.isMap(hook)) {
    return { cannotAdd: "shape", changed: false };
  }

  const hookShared = isShared(hookEntry);
  const existing = findUltraciteJob(doc, hook, isShared);

  if (existing) {
    return upgradeUltraciteJob(doc, existing.job, {
      command,
      doublestar,
      isShared,
      shared: hookShared ? "hook" : existing.shared,
    });
  }

  // A hand-written command elsewhere in the hook already runs ultracite.
  if (someYamlString(hook, runsUltraciteFix, doc)) {
    return { changed: false };
  }

  if (hookShared) {
    return { cannotAdd: "hook", changed: false };
  }

  const jobsEntry = getYamlEntry(doc, hook, "jobs");

  if (jobsEntry === undefined || isBlankEntry(jobsEntry, isShared)) {
    // `jobs` and `commands` can live side by side; lefthook runs jobs first.
    hook.set("jobs", doc.createNode([createJobNode(doc, command, doublestar)]));

    return { changed: true };
  }

  const jobs = jobsEntry.node;

  if (!YAML.isSeq(jobs)) {
    return { cannotAdd: "shape", changed: false };
  }

  // A list from an alias or a merge key, or one another hook aliases.
  if (isShared(jobsEntry)) {
    return { cannotAdd: "jobs", changed: false };
  }

  // First, so files are fixed before other jobs check them.
  jobs.items.unshift(createJobNode(doc, command, doublestar));

  return { changed: true };
};

const prepareScript = (existing: string | undefined) => ({
  prepare: chainScript(existing, "lefthook install", /\blefthook\s+install\b/u),
});

export const lefthook = {
  // The config file update edits (or create writes), for messages.
  configPath: () => (findConfigPath() ?? defaultPath).slice(2),
  create: async (packageManager: PackageManagerName) => {
    const config = createLefthookConfig(packageManager);
    await writeProjectFile(defaultPath, config);
  },
  exists: () => findConfigPath() !== undefined,
  prepareScript,
  install: async (packageManager: PackageManager) => {
    await addDevDependency("lefthook", {
      corepack: false,
      silent: true,
      ...getRootInstallOptions(packageManager),
    });

    // Initialize hooks on install, keeping any prepare script the project
    // already has (e.g. `svelte-kit sync`, or husky's).
    const packageJson = await readPackageJson();
    await updatePackageJson({
      scripts: prepareScript(packageJson?.scripts?.prepare),
    });

    // Run the lefthook just installed, split so spawn gets a real binary and
    // never a shell.
    const [command, ...args] = localBinCommand(
      packageManager.name,
      "lefthook",
      ["install"]
    ).split(" ");

    // The result is deliberately ignored: lefthook install fails with exit
    // code 128 when not in a git repository. The dependency and prepare script
    // are still set up, so lefthook will initialize hooks on the next
    // `prepare` run after git is initialized.
    spawnSync(command, args, { stdio: "pipe" });
  },
  /**
   * Adds the Ultracite job to the config, or brings the one it has up to
   * date. Returns whether the file was written. When it wasn't, the config
   * was up to date already, or a warning says what to change by hand.
   */
  update: async (packageManager: PackageManagerName): Promise<boolean> => {
    const file = findConfigPath() ?? defaultPath;
    const command = stagedFixCommand(packageManager);
    const existingContents = await readFile(file, "utf-8");

    const doc = isYamlPath(file)
      ? YAML.parseDocument(existingContents)
      : undefined;

    // `lefthook install` writes a fully commented-out example config when
    // none exists; replace it rather than appending below the comments.
    if (
      existingContents.startsWith("# EXAMPLE USAGE:") &&
      doc?.contents === null
    ) {
      await writeProjectFile(file, createLefthookConfig(packageManager));

      return true;
    }

    // JSON, TOML and YAML that doesn't parse are left for the user to edit.
    if (!doc || doc.errors.length > 0) {
      warnManualAdd(file, {
        command,
        doublestar: DOUBLESTAR_MATCHER_RE.test(existingContents),
      });

      return false;
    }

    const job = { command, doublestar: usesDoublestarMatcher(doc) };
    const update = addUltraciteJob(doc, job);

    if (update.cannotAdd) {
      warnManualAdd(
        file,
        job,
        update.cannotAdd === "shape" ? undefined : update.cannotAdd
      );
    }

    if (update.changed) {
      await writeProjectFile(file, renderYamlDocument(doc, existingContents));
    }

    if (update.manual) {
      warnManualEdits(file, update.manual);
    }

    return update.changed;
  },
};
