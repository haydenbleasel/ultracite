/*
 * Source:    withastro/astro — packages/astro/src/vite-plugin-app/index.ts (whole file)
 * Commit:    9050e3819c51b0383cced278c278bc6f45c63468
 * Permalink: https://github.com/withastro/astro/blob/9050e3819c51b0383cced278c278bc6f45c63468/packages/astro/src/vite-plugin-app/index.ts
 * License:   MIT (LICENSE in this folder)
 */
import type * as vite from "vite";

const ASTRO_APP_ID = "virtual:astro:app";
const RESOLVED_ASTRO_APP_ID = `\0${ASTRO_APP_ID}`;
export const ASTRO_DEV_SERVER_APP_ID = "virtual:astro:server-app";

export function vitePluginApp(): vite.Plugin[] {
  let command: vite.ResolvedConfig["command"];
  return [
    {
      name: "astro:app",
      configResolved(config) {
        command = config.command;
      },
      resolveId: {
        filter: {
          id: new RegExp(`^${ASTRO_APP_ID}$`),
        },
        handler() {
          return RESOLVED_ASTRO_APP_ID;
        },
      },
      load: {
        filter: {
          id: new RegExp(`^${RESOLVED_ASTRO_APP_ID}$`),
        },
        handler() {
          const entrypoint =
            command === "serve"
              ? "astro/app/entrypoint/dev"
              : "astro/app/entrypoint/prod";

          const code = `export { createApp } from '${entrypoint}';`;

          return {
            code,
          };
        },
      },
    },
    {
      name: "astro:server-app",
      resolveId: {
        filter: {
          id: new RegExp(`^${ASTRO_DEV_SERVER_APP_ID}$`),
        },
        handler() {
          const url = new URL("create-astro-server-app.js", import.meta.url);
          return this.resolve(url.toString());
        },
      },
    },
  ];
}
