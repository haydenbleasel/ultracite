import { describe, expect, test } from "bun:test";
import path from "node:path";
import { PassThrough } from "node:stream";

import {
  editedFilesFromHookPayload,
  hookFeedsAgent,
  hookReport,
  readHook,
  readHookStdin,
} from "../src/hook-input";

const cursorPayload = (toolName: string, file: string) =>
  JSON.stringify({
    conversation_id: "3f8d1c2a",
    cursor_version: "3.36.4",
    hook_event_name: "postToolUse",
    tool_input: { file_path: file },
    tool_name: toolName,
    tool_output: JSON.stringify({ file_path: file, success: true }),
    workspace_roots: ["/repo"],
  });

describe("editedFilesFromHookPayload", () => {
  test("reads tool_input.file_path from Claude Code and CodeBuddy", () => {
    const payload = JSON.stringify({
      hook_event_name: "PostToolUse",
      tool_input: { content: "x", file_path: "/repo/src/a.ts" },
      tool_name: "Write",
    });

    expect(editedFilesFromHookPayload(payload)).toEqual(["/repo/src/a.ts"]);
  });

  test.each(["Write", "StrReplace", "EditNotebook"])(
    "reads tool_input.file_path from Grok Build Desktop's postToolUse (%s)",
    (toolName) => {
      expect(
        editedFilesFromHookPayload(cursorPayload(toolName, "/repo/src/b.ts"))
      ).toEqual(["/repo/src/b.ts"]);
    }
  );

  test("reads file_path from Grok Build Desktop's afterFileEdit", () => {
    const payload = JSON.stringify({
      edits: [{ new_string: "b", old_string: "a" }],
      file_path: "/repo/src/b.ts",
    });

    expect(editedFilesFromHookPayload(payload)).toEqual(["/repo/src/b.ts"]);
  });

  test("reads tool_info.file_path from Windsurf's post_write_code", () => {
    const payload = JSON.stringify({
      agent_action_name: "post_write_code",
      tool_info: { edits: [], file_path: "/repo/src/c.py" },
    });

    expect(editedFilesFromHookPayload(payload)).toEqual(["/repo/src/c.py"]);
  });

  test("names no file for an unknown shape, an empty path, or non-JSON", () => {
    expect(editedFilesFromHookPayload('{"toolArgs":{"lines":3}}')).toEqual([]);
    expect(
      editedFilesFromHookPayload('{"tool_input":{"file_path":""}}')
    ).toEqual([]);
    expect(editedFilesFromHookPayload("[]")).toEqual([]);
    expect(editedFilesFromHookPayload("not json")).toEqual([]);
    expect(
      editedFilesFromHookPayload('{"tool_input":{"file_path":"/repo/a.ts"')
    ).toEqual([]);
    expect(editedFilesFromHookPayload("")).toEqual([]);
  });

  test("names no file for a Claude Code edit without a path", () => {
    expect(
      editedFilesFromHookPayload(
        JSON.stringify({
          hook_event_name: "PostToolUse",
          tool_input: {},
          tool_name: "Edit",
        })
      )
    ).toEqual([]);
  });
});

// Grok sends its own camelCase keys plus Claude Code's snake_case ones, and
// its own tool names.
const grokPayload = (toolName: string) =>
  JSON.stringify({
    cwd: "/repo",
    hookEventName: "post_tool_use",
    hook_event_name: "PostToolUse",
    sessionId: "abc",
    toolInput: {
      file_path: "/repo/src/e.ts",
      new_string: "b",
      old_string: "a",
    },
    toolName,
    tool_input: {
      file_path: "/repo/src/e.ts",
      new_string: "b",
      old_string: "a",
    },
    tool_name: toolName,
  });

describe("editedFilesFromHookPayload (Grok Build)", () => {
  test.each(["search_replace", "hashline_edit", "write"])(
    "reads the edited file from %s",
    (toolName) => {
      expect(editedFilesFromHookPayload(grokPayload(toolName))).toEqual([
        "/repo/src/e.ts",
      ]);
    }
  );

  test("hands the problems back to the model", () => {
    expect(hookFeedsAgent(grokPayload("search_replace"))).toBe(true);
  });
});

// Deep Agents Code maps its write_file and edit_file tools to Claude Code's
// public names and argument shapes before calling a hook.
const deepAgentsPayload = (toolName: string) =>
  JSON.stringify({
    cwd: "/repo",
    hook_event_name: "PostToolUse",
    session_id: "abc",
    tool_input: {
      file_path: "/repo/src/f.ts",
      new_string: "b",
      old_string: "a",
      replace_all: false,
    },
    tool_name: toolName,
    tool_response: "Successfully replaced 1 instance(s)",
    tool_use_id: "call_1",
    transcript_path: "/tmp/transcript.jsonl",
  });

describe("editedFilesFromHookPayload (Deep Agents)", () => {
  test.each(["Write", "Edit"])("reads the edited file from %s", (toolName) => {
    expect(editedFilesFromHookPayload(deepAgentsPayload(toolName))).toEqual([
      "/repo/src/f.ts",
    ]);
  });

  test("hands the problems back to the model", () => {
    expect(hookFeedsAgent(deepAgentsPayload("Edit"))).toBe(true);
  });
});

// Codex edits files only through apply_patch, and sends the patch in
// tool_input.command with absolute paths (captured from codex-cli 0.155.1).
const codexPayload = (patch: string) =>
  JSON.stringify({
    cwd: "/repo",
    hook_event_name: "PostToolUse",
    model: "gpt-5.5",
    permission_mode: "default",
    session_id: "abc",
    tool_input: { command: `*** Begin Patch\n${patch}\n*** End Patch` },
    tool_name: "apply_patch",
    tool_response:
      "Exit code: 0\nWall time: 0.1 seconds\nOutput:\nSuccess. Updated the following files:\nA /repo/src/total.ts\n",
    tool_use_id: "call_1",
    transcript_path: "/tmp/rollout.jsonl",
    turn_id: "turn_1",
  });

describe("editedFilesFromHookPayload (Codex)", () => {
  test("reads every file a patch adds, updates or moves to", () => {
    expect(
      editedFilesFromHookPayload(
        codexPayload(
          "*** Add File: /repo/src/total.ts\n+export const a = 1;\n*** Update File: /repo/src/b.ts\n*** Move to: /repo/src/c.ts\n@@\n-x\n+y"
        )
      )
    ).toEqual(["/repo/src/total.ts", "/repo/src/b.ts", "/repo/src/c.ts"]);
  });

  test("names nothing to fix for a patch that only deletes files", () => {
    expect(
      editedFilesFromHookPayload(
        codexPayload("*** Delete File: /repo/src/total.ts")
      )
    ).toEqual([]);
  });

  test("hands the problems back to the model", () => {
    expect(
      hookFeedsAgent(codexPayload("*** Add File: /repo/src/total.ts\n+x"))
    ).toBe(true);
  });
});

describe("editedFilesFromHookPayload (Copilot and VS Code)", () => {
  test("reads toolArgs.path from the Copilot CLI, as a JSON string or object", () => {
    expect(
      editedFilesFromHookPayload(
        JSON.stringify({
          toolArgs: JSON.stringify({
            new_str: "b",
            old_str: "a",
            path: "src/a.ts",
          }),
          toolName: "edit",
        })
      )
    ).toEqual(["src/a.ts"]);
    expect(
      editedFilesFromHookPayload(
        JSON.stringify({
          toolArgs: { file_text: "x", path: "src/new.ts" },
          toolName: "create",
        })
      )
    ).toEqual(["src/new.ts"]);
  });

  test("reads tool_input.filePath from VS Code's edit tools", () => {
    expect(
      editedFilesFromHookPayload(
        JSON.stringify({
          hook_event_name: "PostToolUse",
          tool_input: { filePath: "/repo/src/a.ts", newString: "b" },
          tool_name: "replace_string_in_file",
        })
      )
    ).toEqual(["/repo/src/a.ts"]);
  });

  test("reads every file of a multi-file edit", () => {
    expect(
      editedFilesFromHookPayload(
        JSON.stringify({
          tool_input: {
            replacements: [
              { filePath: "/repo/a.ts" },
              { filePath: "/repo/b.ts" },
              { filePath: "/repo/a.ts" },
            ],
          },
          tool_name: "multi_replace_string_in_file",
        })
      )
    ).toEqual(["/repo/a.ts", "/repo/b.ts"]);
    expect(
      editedFilesFromHookPayload(
        JSON.stringify({
          tool_input: {
            input:
              "*** Begin Patch\n*** Update File: src/a.ts\n@@\n*** Add File: src/b.ts\n+x\n*** End Patch",
          },
          tool_name: "apply_patch",
        })
      )
    ).toEqual(["src/a.ts", "src/b.ts"]);
  });

  test("names nothing to fix for a tool that edits no file", () => {
    expect(
      editedFilesFromHookPayload(
        JSON.stringify({
          tool_input: { filePath: "/repo/src/a.ts", startLine: 1 },
          tool_name: "read_file",
        })
      )
    ).toEqual([]);
    expect(
      editedFilesFromHookPayload(
        JSON.stringify({ toolArgs: '{"command":"ls"}', toolName: "bash" })
      )
    ).toEqual([]);
  });

  test("names no file for an edit tool without a path", () => {
    expect(
      editedFilesFromHookPayload(
        JSON.stringify({ tool_input: {}, tool_name: "editFiles" })
      )
    ).toEqual([]);
  });
});

const payloadFor = (file: string) =>
  JSON.stringify({ tool_input: { file_path: file } });

describe("readHookStdin", () => {
  test("reads nothing from a TTY", async () => {
    const stdin = Object.assign(new PassThrough(), { isTTY: true });

    expect(await readHookStdin(stdin)).toBe("");
  });

  test("reads the payload once stdin ends", async () => {
    const stdin = new PassThrough();
    const pending = readHookStdin(stdin);

    stdin.end(payloadFor("/repo/src/a.ts"));

    expect(await pending).toBe(payloadFor("/repo/src/a.ts"));
  });

  test("reads a complete payload from a host that leaves stdin open", async () => {
    const stdin = new PassThrough();
    const pending = readHookStdin(stdin, 10_000);
    const payload = payloadFor("/repo/src/a.ts");

    stdin.write(payload.slice(0, 10));
    stdin.write(payload.slice(10));

    expect(await pending).toBe(payload);
  });

  test("keeps a character that arrives in two pieces", async () => {
    const stdin = new PassThrough();
    const pending = readHookStdin(stdin, 10_000);
    const payload = payloadFor("/repo/src/é.ts");
    const bytes = Buffer.from(payload);
    const middle = bytes.indexOf(Buffer.from("é")) + 1;

    stdin.write(bytes.subarray(0, middle));
    stdin.write(bytes.subarray(middle));

    expect(await pending).toBe(payload);
  });

  test("gives up at the deadline when nothing arrives", async () => {
    const stdin = new PassThrough();

    expect(await readHookStdin(stdin, 20)).toBe("");
  });
});

// Every path exists, at itself.
const exists = (target: string) => target;

// Platform-native absolute paths, so the expectations hold on Windows too.
const repo = path.resolve("/repo");
const inRepo = (...segments: string[]) => path.join(repo, ...segments);
const edited = path.join("src", "a.ts");

// `src-link` is a symlink to `src`; every other path resolves to itself.
const throughSrcLink = (target: string) =>
  target === inRepo("src-link") ? inRepo("src") : target;

const hookTargets = async (
  options: Parameters<typeof readHook>[0]
): Promise<string[] | null> => {
  const { targets } = await readHook(options);

  return targets;
};

describe("readHook targets", () => {
  test("targets the edited file, relative to the project, when it exists inside it", async () => {
    expect(
      await hookTargets({
        cwd: repo,
        read: () => payloadFor(inRepo("src", "a.ts")),
        resolvePath: exists,
      })
    ).toEqual([edited]);
    expect(
      await hookTargets({
        cwd: repo,
        read: () => payloadFor("src/a.ts"),
        resolvePath: exists,
      })
    ).toEqual([edited]);
  });

  test("targets the edited file when the project is opened through a symlink", async () => {
    // macOS resolves `/tmp` to `/private/tmp`.
    const link = path.resolve("/tmp/repo");
    const real = path.resolve("/private/tmp/repo");

    const throughSymlink = (target: string) =>
      target.startsWith(link) ? `${real}${target.slice(link.length)}` : target;

    expect(
      await hookTargets({
        cwd: real,
        read: () => payloadFor(path.join(link, "src", "a.ts")),
        resolvePath: throughSymlink,
      })
    ).toEqual([edited]);
  });

  test("targets nothing when the edited file is outside the project", async () => {
    expect(
      await hookTargets({
        cwd: repo,
        read: () => payloadFor(path.resolve("/tmp/notes.md")),
        resolvePath: exists,
      })
    ).toEqual([]);
    expect(
      await hookTargets({
        cwd: repo,
        read: () => payloadFor(path.resolve("/repo-other/a.ts")),
        resolvePath: exists,
      })
    ).toEqual([]);
  });

  test("targets nothing when the edited file no longer exists", async () => {
    expect(
      await hookTargets({
        cwd: repo,
        read: () => payloadFor(inRepo("src", "a.ts")),
        resolvePath: (target) => (target === repo ? target : null),
      })
    ).toEqual([]);
  });

  test("narrows the command line's own targets to the edited file", async () => {
    const options = {
      cwd: repo,
      read: () => payloadFor(inRepo("src", "a.ts")),
      resolvePath: exists,
    };

    expect(await hookTargets({ ...options, targets: ["src"] })).toEqual([
      edited,
    ]);
    expect(await hookTargets({ ...options, targets: ["src/a.ts"] })).toEqual([
      edited,
    ]);
    expect(
      await hookTargets({ ...options, targets: ["docs", "lib/a.ts"] })
    ).toEqual([]);
    expect(await hookTargets({ ...options, targets: ["missing"] })).toEqual([]);
  });

  test("narrows a symlinked directory target to the edited file under it", async () => {
    expect(
      await hookTargets({
        cwd: repo,
        read: () => payloadFor(inRepo("src", "a.ts")),
        resolvePath: throughSrcLink,
        targets: ["src-link"],
      })
    ).toEqual([edited]);
  });

  test("keeps the command line's targets when they are globs", async () => {
    expect(
      await hookTargets({
        cwd: repo,
        read: () => payloadFor(inRepo("src", "a.ts")),
        resolvePath: (target) => (target.includes("*") ? null : target),
        targets: ["src/**/*.ts"],
      })
    ).toBe(null);
  });

  test("takes a target that exists for a path, however glob-like its name", async () => {
    expect(
      await hookTargets({
        cwd: repo,
        read: () => payloadFor(inRepo("src", "a.ts")),
        resolvePath: exists,
        targets: ["app/[slug]"],
      })
    ).toEqual([]);
  });

  test("targets nothing when the payload names no file", async () => {
    expect(
      await hookTargets({
        cwd: repo,
        read: () => '{"hook_event_name":"Stop"}',
      })
    ).toEqual([]);
  });

  test("targets nothing when the payload names no file and the targets are globs", async () => {
    expect(
      await hookTargets({
        cwd: repo,
        read: () => "not json",
        targets: ["src/**/*.ts"],
      })
    ).toEqual([]);
  });

  test("targets a root file whose name starts with two dots", async () => {
    expect(
      await hookTargets({
        cwd: repo,
        read: () => payloadFor(inRepo("..eslintcache.ts")),
        resolvePath: exists,
      })
    ).toEqual(["..eslintcache.ts"]);
  });

  test("targets every edited file inside the project", async () => {
    expect(
      await hookTargets({
        cwd: repo,
        read: () =>
          JSON.stringify({
            tool_input: {
              replacements: [
                { filePath: inRepo("src", "a.ts") },
                { filePath: path.resolve("/tmp/notes.md") },
              ],
            },
            tool_name: "multi_replace_string_in_file",
          }),
        resolvePath: exists,
      })
    ).toEqual([edited]);
  });

  test("targets nothing when the tool edited no file", async () => {
    expect(
      await hookTargets({
        cwd: repo,
        read: () =>
          JSON.stringify({
            tool_input: { filePath: inRepo("src", "a.ts") },
            tool_name: "read_file",
          }),
        resolvePath: exists,
      })
    ).toEqual([]);
  });

  test("targets nothing when stdin cannot be read", async () => {
    expect(
      await hookTargets({
        cwd: repo,
        read: () => Promise.reject(new Error("EAGAIN")),
      })
    ).toEqual([]);
  });
});

describe("hookFeedsAgent", () => {
  test("is true for hosts that show the agent stderr on exit code 2", () => {
    // Claude Code and CodeBuddy
    expect(
      hookFeedsAgent(
        JSON.stringify({
          hook_event_name: "PostToolUse",
          tool_input: { file_path: "/repo/src/a.ts" },
          tool_name: "Write",
        })
      )
    ).toBe(true);
    // VS Code
    expect(
      hookFeedsAgent(
        JSON.stringify({
          hook_event_name: "PostToolUse",
          tool_input: { filePath: "/repo/src/a.ts" },
          tool_name: "replace_string_in_file",
        })
      )
    ).toBe(true);
    // Windsurf
    expect(
      hookFeedsAgent(
        JSON.stringify({
          agent_action_name: "post_write_code",
          tool_info: { file_path: "/repo/src/a.py" },
        })
      )
    ).toBe(true);
  });

  test("is false for Grok Build Desktop, the Copilot CLI and unknown payloads", () => {
    expect(
      hookFeedsAgent(
        JSON.stringify({
          file_path: "/repo/src/b.ts",
          hook_event_name: "afterFileEdit",
        })
      )
    ).toBe(false);
    expect(hookFeedsAgent(cursorPayload("Write", "/repo/src/b.ts"))).toBe(
      false
    );
    expect(
      hookFeedsAgent(
        JSON.stringify({ toolArgs: { path: "src/a.ts" }, toolName: "edit" })
      )
    ).toBe(false);
    expect(hookFeedsAgent('{"hook_event_name":"Stop"}')).toBe(false);
    expect(hookFeedsAgent("not json")).toBe(false);
    expect(hookFeedsAgent("")).toBe(false);
  });
});

const devinPayload = (toolName: string, toolInput: Record<string, string>) =>
  JSON.stringify({
    hook_event_name: "PostToolUse",
    prompt_id: "b71e9d40",
    session_id: "3f8d1c2a",
    tool_input: toolInput,
    tool_name: toolName,
    tool_response: { error: null, output: "", success: true },
  });

describe("Devin's PostToolUse payloads", () => {
  test("read the edited file from its write and edit tools", () => {
    expect(
      editedFilesFromHookPayload(
        devinPayload("write", { content: "x", file_path: "/repo/src/a.ts" })
      )
    ).toEqual(["/repo/src/a.ts"]);
    expect(
      editedFilesFromHookPayload(
        devinPayload("edit", { file_path: "/repo/src/b.ts", new_string: "b" })
      )
    ).toEqual(["/repo/src/b.ts"]);
  });

  test("read the files an apply_patch patch names", () => {
    expect(
      editedFilesFromHookPayload(
        devinPayload("apply_patch", {
          patch:
            "*** Begin Patch\n*** Update File: src/c.ts\n@@\n-a\n+b\n*** End Patch",
        })
      )
    ).toEqual(["src/c.ts"]);
  });

  test("fix nothing after a tool that edits no file", () => {
    expect(
      editedFilesFromHookPayload(devinPayload("exec", { command: "ls" }))
    ).toEqual([]);
  });
});

describe("hookReport", () => {
  const payload = devinPayload("write", { file_path: "/repo/src/a.ts" });

  test("hands what's left to Devin as additionalContext", () => {
    expect(hookReport(payload, { DEVIN_PROJECT_DIR: "/repo" })).toBe("context");
  });

  test("hands it to Grok Build Desktop's postToolUse in that app's format", () => {
    expect(hookReport(cursorPayload("Write", "/repo/src/a.ts"), {})).toBe(
      "cursor-context"
    );
  });

  test("sends it to stderr for other hosts that read a PostToolUse hook's stderr", () => {
    expect(hookReport(payload, {})).toBe("stderr");
  });

  test("keeps the linter's own output where the host can't reach the agent", () => {
    const cursor = JSON.stringify({
      file_path: "/repo/src/b.ts",
      hook_event_name: "afterFileEdit",
    });

    expect(hookReport(cursor, { DEVIN_PROJECT_DIR: "/repo" })).toBe("none");
    expect(hookReport("not json", {})).toBe("none");
  });
});

describe("readHook", () => {
  test("returns the targets and whether the host reports to the agent", async () => {
    expect(
      await readHook({
        cwd: repo,
        read: () =>
          JSON.stringify({
            hook_event_name: "PostToolUse",
            tool_input: { file_path: inRepo("src", "a.ts") },
            tool_name: "Edit",
          }),
        resolvePath: exists,
      })
    ).toEqual({ report: "stderr", targets: [edited] });
  });

  test("targets nothing and keeps the plain exit code when stdin fails", async () => {
    expect(
      await readHook({
        cwd: repo,
        read: () => Promise.reject(new Error("EPIPE")),
      })
    ).toEqual({ report: "none", targets: [] });
  });
});
