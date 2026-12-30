import { readFile } from "node:fs/promises";

import { log } from "@clack/prompts";
import { applyEdits, modify } from "jsonc-parser";

import {
  editors,
  providerActions,
  vscodeProviderFormatters,
} from "./data/editors";
import type { ProviderId } from "./data/providers";
import type { JsonObject, JsonValue } from "./data/types";
import { eslint } from "./linters/eslint";
import {
  detectJsonFormatting,
  jsonObjectSchema,
  parseJsoncStrict,
} from "./schemas";
import { spawnSync } from "./spawn-sync";
import type { SpawnSyncResult } from "./spawn-sync";
import { exists, isJsonObject, writeProjectFile } from "./utils";

const CODE_ACTIONS = "editor.codeActionsOnSave";
const DEFAULT_FORMATTER = "editor.defaultFormatter";
const ZED_CODE_ACTIONS = "code_actions_on_format";

// The leaf settings `content` sets, as JSON paths, descending into objects the
// existing settings already have so their other keys (and comments) survive.
const collectSettings = (
  existing: JsonValue | undefined,
  content: JsonObject,
  parentPath: string[] = []
): [string[], JsonValue][] =>
  Object.entries(content).flatMap(([key, value]) => {
    const current = isJsonObject(existing) ? existing[key] : undefined;

    // VS Code also takes a list of the actions to run.
    if (key === CODE_ACTIONS && Array.isArray(current) && isJsonObject(value)) {
      const actions = Object.fromEntries(
        current.map((action) => [String(action), "explicit"])
      );

      return [
        [[...parentPath, key], { ...actions, ...value }] satisfies [
          string[],
          JsonValue,
        ],
      ];
    }

    return isJsonObject(value) && isJsonObject(current)
      ? collectSettings(current, value, [...parentPath, key])
      : [[[...parentPath, key], value] satisfies [string[], JsonValue]];
  });

// The actions on save in `current` that init wrote for another linter, as JSON
// paths to remove: that linter's fixes would still run on save.
const findStaleActions = (
  current: JsonValue | undefined,
  wanted: JsonValue | undefined,
  settingPath: string[]
): string[][] =>
  isJsonObject(current) && isJsonObject(wanted)
    ? providerActions
        .filter((action) => action in current && !(action in wanted))
        .map((action) => [...settingPath, action])
    : [];

// The same for Zed, which sets them for each language.
const findStaleZedActions = (
  existing: JsonObject,
  content: JsonObject
): string[][] => {
  const { languages } = existing;

  if (!isJsonObject(languages) || !isJsonObject(content.languages)) {
    return [];
  }

  return Object.entries(content.languages).flatMap(([name, wanted]) => {
    const current = languages[name];

    return isJsonObject(current) && isJsonObject(wanted)
      ? findStaleActions(current[ZED_CODE_ACTIONS], wanted[ZED_CODE_ACTIONS], [
          "languages",
          name,
          ZED_CODE_ACTIONS,
        ])
      : [];
  });
};

// Widened, because `includes` on the list itself only takes a string.
const providerFormatters: readonly (JsonValue | undefined)[] =
  vscodeProviderFormatters;

// The VS Code settings init wrote for another linter that `content` doesn't
// replace, as JSON paths to remove: a language's formatter would override the
// default one this linter uses.
const findStaleVscodeSettings = (
  existing: JsonObject,
  content: JsonObject
): string[][] => {
  const languages = Object.entries(existing).flatMap(([key, value]) => {
    if (!(key.startsWith("[") && isJsonObject(value)) || key in content) {
      return [];
    }

    const formatter = value[DEFAULT_FORMATTER];

    if (!providerFormatters.includes(formatter)) {
      return [];
    }

    return [Object.keys(value).length === 1 ? [key] : [key, DEFAULT_FORMATTER]];
  });

  return [
    ...languages,
    ...findStaleActions(existing[CODE_ACTIONS], content[CODE_ACTIONS], [
      CODE_ACTIONS,
    ]),
  ];
};

const isEslintAction = (settingPath: string[]): boolean =>
  settingPath.at(-1)?.endsWith(".eslint") ?? false;

// ESLint's actions stay while anything in the project still has an ESLint
// config: a setup the user chose to keep, or a workspace that runs ESLint.
const keepUsedEslintActions = async (
  staleSettings: string[][]
): Promise<string[][]> =>
  staleSettings.some(isEslintAction) && (await eslint.hasConfigInProject())
    ? staleSettings.filter((settingPath) => !isEslintAction(settingPath))
    : staleSettings;

// What an editor with no launcher on PATH reports, so the caller asks the user
// to install the extension by hand, as it does for a failed install.
const NO_LAUNCHER: SpawnSyncResult = {
  errorCode: "ENOENT",
  status: null,
};

// A launcher that isn't the editor's own (Kiro's `kiro` can be set to open
// Kiro CLI instead of the IDE) must not hang init; a timed-out install counts
// as failed, and init asks the user to install the extension.
const EXTENSION_INSTALL_TIMEOUT_MS = 120_000;

/**
 * Install an extension with the editor's own launcher, never VS Code's `code`:
 * that would put it in VS Code, not the editor the user picked. Launchers are
 * tried in order until one is on PATH.
 */
const installExtension = (
  clis: readonly string[],
  extensionId: string
): SpawnSyncResult => {
  for (const cli of clis) {
    const result = spawnSync(cli, ["--install-extension", extensionId], {
      stdio: "pipe",
      timeout: EXTENSION_INSTALL_TIMEOUT_MS,
    });

    if (result.errorCode !== "ENOENT") {
      return result;
    }
  }

  return NO_LAUNCHER;
};

export const createEditorConfig = (
  editorId: string,
  linter: ProviderId = "biome"
) => {
  const editor = editors.find((e) => e.id === editorId);

  if (!editor) {
    throw new Error(`Editor "${editorId}" not found`);
  }

  const content = editor.config.getContent(linter);
  const { extensionClis } = editor.config;

  return {
    create: async () => {
      await writeProjectFile(
        editor.config.path,
        `${JSON.stringify(content, null, 2)}\n`
      );
    },

    exists: () => exists(editor.config.path),

    extension: extensionClis
      ? (extensionId: string) => installExtension(extensionClis, extensionId)
      : undefined,

    update: async (): Promise<boolean> => {
      const doesExist = exists(editor.config.path);

      if (!doesExist) {
        await writeProjectFile(
          editor.config.path,
          `${JSON.stringify(content, null, 2)}\n`
        );

        return true;
      }

      const fileContents = await readFile(editor.config.path, "utf-8");

      // An empty settings file is one with no settings, as VS Code reads it.
      const existingContents =
        fileContents.trim() === "" ? "{}\n" : fileContents;

      const existingConfig = parseJsoncStrict(
        existingContents,
        jsonObjectSchema
      );

      // A settings file with a syntax error must not be rewritten: the parser
      // only recovers part of it, and writing that back would drop the rest.
      if (existingConfig === undefined) {
        log.warn(
          `Could not parse ${editor.config.path}; fix its syntax and re-run \`ultracite init\` to add the Ultracite settings.`
        );

        return false;
      }

      // Edit the document setting by setting so the user's comments and
      // formatting survive.
      const formattingOptions = detectJsonFormatting(existingContents);
      let contents = existingContents;

      const staleSettings = await keepUsedEslintActions(
        isJsonObject(content[CODE_ACTIONS])
          ? findStaleVscodeSettings(existingConfig, content)
          : findStaleZedActions(existingConfig, content)
      );

      for (const settingPath of staleSettings) {
        contents = applyEdits(
          contents,
          modify(contents, settingPath, undefined, { formattingOptions })
        );
      }

      for (const [settingPath, value] of collectSettings(
        existingConfig,
        content
      )) {
        contents = applyEdits(
          contents,
          modify(contents, settingPath, value, { formattingOptions })
        );
      }

      await writeProjectFile(editor.config.path, contents);

      return true;
    },
  };
};
