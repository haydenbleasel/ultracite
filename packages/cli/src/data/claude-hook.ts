import type { HooksConfig, JsonObject } from "./types";

/**
 * A PostToolUse hook in Claude Code's settings format, which other hosts read
 * too: `command` runs after each tool whose name matches `matcher`, for up to
 * `timeout` seconds when one is given.
 */
export const claudePostToolUseHook =
  (matcher: string, timeout?: number): HooksConfig["getContent"] =>
  (command) => {
    const hook: JsonObject =
      timeout === undefined
        ? { command, type: "command" }
        : { command, timeout, type: "command" };

    return { hooks: { PostToolUse: [{ hooks: [hook], matcher }] } };
  };
