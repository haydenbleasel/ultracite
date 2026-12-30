import { once } from "node:events";
import { realpathSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import type { Readable } from "node:stream";

import { z } from "zod";

import type { JsonValue } from "./data/types";
import { isGlobPattern } from "./linter-args";
import { isInsidePath } from "./utils";

// An empty path names no file; it is dropped after parsing so the fields next
// to it still count.
const filePathSchema = z.string().optional();

// The fields hosts put an edited file's path in: `file_path` (Claude Code,
// Grok Build Desktop, Windsurf), `filePath` (VS Code's edit tools and
// CodeBuddy) and `path` (the Copilot CLI's `create` and `edit`).
const pathFieldsSchema = z.looseObject({
  filePath: filePathSchema,
  file_path: filePathSchema,
  path: filePathSchema,
});

// VS Code's multi_replace_string_in_file edits several files at once.
const replacementsSchema = z.looseObject({
  replacements: z.array(pathFieldsSchema),
});

// Tool payloads: `tool_name`/`tool_input` (Claude Code, CodeBuddy, VS Code,
// and the Copilot CLI with PascalCase events) or `toolName`/`toolArgs` (the
// Copilot CLI with camelCase events, where toolArgs may be a JSON string).
const toolPayloadSchema = z.looseObject({
  toolArgs: z.unknown().optional(),
  toolName: z.string().optional(),
  tool_input: z.unknown().optional(),
  tool_name: z.string().optional(),
});

// Windsurf `post_write_code`.
const toolInfoPayloadSchema = z.looseObject({
  tool_info: z.looseObject({ file_path: z.string().min(1) }),
});

// Tools that edit files in hosts whose hook runs after every tool (VS Code
// ignores matchers; the Copilot CLI hook is written without one), and in Grok
// Build, which names its tools in lower case. Claude Code and CodeBuddy hooks
// only fire for Write/Edit through their matcher.
const editToolNames = new Set([
  // Copilot CLI and cloud agent, and Devin, whose file tools are `write`,
  // `edit` and `apply_patch`
  "apply_patch",
  "create",
  "edit",
  "str_replace_editor",
  "write",
  // Grok Build, which sends its own names (and `write`) even though its
  // matcher is spelled with Claude Code's `Write|Edit`
  "hashline_edit",
  "search_replace",
  // VS Code
  "copilot_applyPatch",
  "copilot_createFile",
  "copilot_editNotebook",
  "copilot_insertEdit",
  "copilot_multiReplaceString",
  "copilot_replaceString",
  "create_file",
  "editFiles",
  "edit_notebook_file",
  "insert_edit_into_file",
  "multi_replace_string_in_file",
  "replace_string_in_file",
]);

// These hosts name their tools in lower case (`read_file`, `view`), while
// Claude Code's and CodeBuddy's are capitalised (`Write`, `Edit`).
const LOWER_CASE_TOOL_RE = /^[a-z]/u;

// `*** Add File: src/a.ts` / `*** Update File: ...` / `*** Move to: ...`
// headers in an apply_patch patch.
const PATCH_FILE_RE =
  /^\*\*\* (?:Add File|Update File|Move to): (?<file>.+)$/gmu;

// Strict, so a payload cut off mid-stream is never taken for a complete one
// (see readHookStdin), and names no file instead of a path recovered from it.
const parseJson = (text: string): JsonValue | null => {
  try {
    const value: JsonValue = JSON.parse(text);

    return value;
  } catch {
    return null;
  }
};

const pathsIn = (input: JsonValue | null): string[] => {
  const fields = pathFieldsSchema.safeParse(input);

  const direct = fields.success
    ? [fields.data.file_path, fields.data.filePath, fields.data.path]
    : [];

  const replacements = replacementsSchema.safeParse(input);

  const replaced = replacements.success
    ? replacements.data.replacements.flatMap((replacement) => [
        replacement.file_path,
        replacement.filePath,
        replacement.path,
      ])
    : [];

  return [...direct, ...replaced].filter(
    (file): file is string => file !== undefined
  );
};

// Every string anywhere in a JSON value.
const stringsIn = (value: JsonValue | null): string[] => {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- walking a hook payload decoded from JSON
  if (typeof value === "string") {
    return [value];
  }

  if (Array.isArray(value)) {
    return value.flatMap(stringsIn);
  }

  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- same JSON walk: nested objects hold more strings
  if (value !== null && typeof value === "object") {
    return Object.values(value).flatMap(stringsIn);
  }

  return [];
};

const patchPathsIn = (input: JsonValue | null): string[] =>
  stringsIn(input).flatMap((text) =>
    [...text.matchAll(PATCH_FILE_RE)].map((match) =>
      (match.groups?.file ?? "").trim()
    )
  );

/**
 * The files an agent's post-edit hook payload names: Claude Code and Grok
 * Build Desktop's `postToolUse` send `tool_input.file_path`, Grok Build
 * Desktop's `afterFileEdit` (which earlier hooks used) `file_path`, Windsurf
 * sends `tool_info.file_path`, VS Code and CodeBuddy send
 * `tool_input.filePath`, the Copilot CLI `toolArgs.path`, and Codex and
 * Devin an `apply_patch` patch in `tool_input`.
 *
 * Empty when there is nothing to fix: a host without matchers ran the hook
 * for a tool that edits nothing (e.g. VS Code's `read_file`), a patch only
 * deletes files, or no file can be read from the payload (another shape,
 * text that is not JSON, or an edit tool without a single path). Fixing the
 * whole project instead would rewrite files the agent never touched.
 */
export const editedFilesFromHookPayload = (payload: string): string[] => {
  const parsed = parseJson(payload);

  const toolInfo = toolInfoPayloadSchema.safeParse(parsed);

  if (toolInfo.success) {
    return [toolInfo.data.tool_info.file_path];
  }

  const tool = toolPayloadSchema.safeParse(parsed);

  const toolName = tool.success
    ? (tool.data.tool_name ?? tool.data.toolName)
    : undefined;

  if (
    toolName !== undefined &&
    LOWER_CASE_TOOL_RE.test(toolName) &&
    !editToolNames.has(toolName)
  ) {
    return [];
  }

  let input: JsonValue | null = parsed;

  if (tool.success && tool.data.tool_input !== undefined) {
    input = parseJson(JSON.stringify(tool.data.tool_input));
  } else if (tool.success && tool.data.toolArgs !== undefined) {
    // The Copilot CLI sends toolArgs as a JSON string; other versions send
    // an object.
    const argsText = z.string().safeParse(tool.data.toolArgs);

    const rawArgs = argsText.success
      ? argsText.data
      : JSON.stringify(tool.data.toolArgs);

    input = parseJson(rawArgs) ?? rawArgs;
  }

  const files =
    toolName === "apply_patch" ? patchPathsIn(input) : pathsIn(input);

  return [...new Set(files.filter((file) => file !== ""))];
};

const postToolUsePayloadSchema = z.looseObject({
  hook_event_name: z.literal("PostToolUse"),
});

// The hosts that hand a post-edit hook's stderr to the agent when the hook
// exits with 2: Claude Code, CodeBuddy, Codex, VS Code, Deep Agents and Grok
// Build send a `PostToolUse` payload, and Windsurf's Cascade a
// `post_write_code` one. Grok Build Desktop (formerly Cursor) reads 2 as
// "block" and drops the hook's output, and the Copilot CLI only shows a hook's
// stderr to the user, so neither is listed.
const feedbackPayloadSchema = z.union([
  postToolUsePayloadSchema,
  z.looseObject({ agent_action_name: z.literal("post_write_code") }),
]);

/** Whether the host that sent this payload shows the agent a hook's stderr on exit code 2. */
export const hookFeedsAgent = (payload: string): boolean =>
  feedbackPayloadSchema.safeParse(parseJson(payload)).success;

/**
 * How `fix --hook` hands the problems it couldn't fix to the agent:
 * - `"stderr"`: print them to stderr and exit with 2, which the host shows
 *   the agent (see hookFeedsAgent);
 * - `"context"`: print them to stdout as a PostToolUse hook's
 *   `hookSpecificOutput.additionalContext` and exit with 0. Devin (Devin
 *   Local in Devin Desktop, and Devin CLI) adds that to the agent's context
 *   and reads exit code 2 as "block";
 * - `"cursor-context"`: the same for Grok Build Desktop (formerly Cursor),
 *   which reads a `postToolUse` hook's `additional_context`;
 * - `"none"`: keep the linter's own output and exit code. That includes Grok
 *   Build Desktop's `afterFileEdit`, which has no way to reach the agent.
 */
export type HookReport = "context" | "cursor-context" | "none" | "stderr";

// Grok Build Desktop sends its own spelling of the event to every hook it
// runs, including the ones it reads from `.claude/settings.json`.
const cursorPostToolUsePayloadSchema = z.looseObject({
  hook_event_name: z.literal("postToolUse"),
});

/** How to report back to the host that sent this payload. */
export const hookReport = (
  payload: string,
  env: NodeJS.ProcessEnv = process.env
): HookReport => {
  if (cursorPostToolUsePayloadSchema.safeParse(parseJson(payload)).success) {
    return "cursor-context";
  }

  if (!hookFeedsAgent(payload)) {
    return "none";
  }

  // Devin sets DEVIN_PROJECT_DIR for every hook it runs.
  const fromDevin =
    env.DEVIN_PROJECT_DIR !== undefined &&
    postToolUsePayloadSchema.safeParse(parseJson(payload)).success;

  return fromDevin ? "context" : "stderr";
};

// A host writes the payload as it spawns the hook, so it is on stdin within
// milliseconds. The deadline only bounds a host that leaves stdin open without
// writing anything, which would otherwise block the hook until its timeout.
const STDIN_DEADLINE_MS = 1000;

const isCompleteJson = (text: string): boolean => parseJson(text) !== null;

type HookStdin = Readable & { isTTY?: boolean };

/**
 * Reads the hook payload from stdin. Resolves with what has arrived once stdin
 * ends, once the text is a complete JSON document (a host that never closes
 * stdin still gets its payload picked up at once), or at the deadline.
 */
export const readHookStdin = async (
  stdin: HookStdin = process.stdin,
  deadlineMs = STDIN_DEADLINE_MS
): Promise<string> => {
  if (stdin.isTTY) {
    return "";
  }

  // Decode across chunks: one can end partway through a character of a path.
  stdin.setEncoding("utf-8");

  let text = "";
  const settled = new AbortController();
  const deadline = setTimeout(() => settled.abort(), deadlineMs);

  const onData = (chunk: string): void => {
    text += chunk;

    if (isCompleteJson(text)) {
      settled.abort();
    }
  };

  stdin.on("data", onData);

  try {
    await once(stdin, "end", { signal: settled.signal });
  } catch {
    // The payload is complete, the deadline passed, or stdin errored. In
    // every case what has arrived is all there is to read.
  } finally {
    clearTimeout(deadline);
    stdin.off("data", onData);
    // A paused stdin no longer keeps the process alive, so a host that
    // leaves the pipe open cannot stop the hook from exiting.
    stdin.pause();
  }

  return text;
};

// The real path of a target, or null when it does not exist. Both the project
// root and the edited file go through this, so a project opened through a
// symlink (`/tmp` is `/private/tmp` on macOS) still contains its own files.
const realPath = (target: string): string | null => {
  try {
    return realpathSync.native(target);
  } catch {
    return null;
  }
};

// Whether a command line target (a real path) is the file or contains it.
const covers = (target: string | null, file: string): boolean =>
  target !== null && isInsidePath(file, target);

interface HookTargetsOptions {
  cwd?: string;
  read?: () => Promise<string> | string;
  resolvePath?: (target: string) => string | null;
  /** Lint targets already given on the command line, e.g. `fix src --hook`. */
  targets?: string[];
}

// The edited files to lint, as HookRun's `targets` describes.
const targetsFromPayload = (
  payload: string,
  {
    cwd = process.cwd(),
    resolvePath = realPath,
    targets = [],
  }: Omit<HookTargetsOptions, "read">
): string[] | null => {
  const files = editedFilesFromHookPayload(payload);
  const root = resolvePath(cwd) ?? path.resolve(cwd);

  const resolved = files
    .map((file) => resolvePath(path.resolve(cwd, file)))
    .filter(
      (file): file is string =>
        file !== null && file !== root && isInsidePath(file, root)
    );

  if (resolved.length === 0) {
    return [];
  }

  const relative = (file: string) => path.relative(root, file);

  if (targets.length === 0) {
    return resolved.map(relative);
  }

  // Targets resolve like the files did, so a symlinked directory on the
  // command line still contains the files under it.
  const resolvedTargets = targets.map((target) =>
    resolvePath(path.resolve(root, target))
  );

  // What a glob matches isn't known here. A target that exists on disk is a
  // path, however glob-like its name (`app/[slug]`).
  if (
    targets.some(
      (target, index) =>
        isGlobPattern(target) && resolvedTargets[index] === null
    )
  ) {
    return null;
  }

  return resolved
    .filter((file) => resolvedTargets.some((target) => covers(target, file)))
    .map(relative);
};

export interface HookRun {
  /** How to hand what's left to the agent. */
  report: HookReport;
  /**
   * What to lint:
   * - the edited files that exist inside the project, as paths relative to the
   *   project root.
   * - `[]` when every named file is gone, outside the project, or outside the
   *   command line's own targets, the tool edited nothing, or no file can be
   *   read from the payload or stdin, so there is nothing to fix. An agent
   *   editing its own notes or a temp file must not format them with this
   *   project's config, and a payload the hook can't read must not reformat
   *   the files the agent never touched.
   * - `null` when the command line's targets are globs the files cannot be
   *   checked against, which keeps the run of those globs the command would
   *   have done without `--hook`.
   */
  targets: string[] | null;
}

/** Reads the agent's hook payload once: what to lint, and how to report back. */
export const readHook = async ({
  read = readHookStdin,
  ...options
}: HookTargetsOptions = {}): Promise<HookRun> => {
  let payload = "";

  try {
    payload = await read();
  } catch {
    return { report: "none", targets: [] };
  }

  return {
    report: hookReport(payload),
    targets: targetsFromPayload(payload, options),
  };
};
