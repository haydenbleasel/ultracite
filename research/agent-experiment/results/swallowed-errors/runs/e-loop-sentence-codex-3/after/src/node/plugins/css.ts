// From vitejs/vite, packages/vite/src/node/plugins/css.ts (MIT, see LICENSE).

import fs from "node:fs";

import type {
  TransformAttributeResult as LightningCssTransformAttributeResult,
  TransformResult as LightningCssTransformResult,
} from "lightningcss";
import colors from "picocolors";

import { NULL_BYTE_PLACEHOLDER } from "../../shared/constants";
import type { PartialEnvironment } from "../baseEnvironment";
import { generateCodeFrame, removeDirectQuery } from "../utils";

const decoder = new TextDecoder();
const styleAttrRE = /[?&]style-attr\b/;

function createCachedImport<T>(imp: () => Promise<T>): () => T | Promise<T> {
  let cached: T | Promise<T>;
  return () => {
    if (!cached) {
      cached = imp().then((module) => {
        cached = module;
        return module;
      });
    }
    return cached;
  };
}

const importLightningCSS = createCachedImport(() => import("lightningcss"));
export async function compileLightningCSS(
  environment: PartialEnvironment,
  id: string,
  src: string
): Promise<{
  code: string;
  map?: string | undefined;
}> {
  const { config } = environment;
  const filename = removeDirectQuery(id);

  let res: LightningCssTransformAttributeResult | LightningCssTransformResult;
  try {
    res = styleAttrRE.test(id)
      ? (await importLightningCSS()).transformStyleAttribute({
          filename,
          code: Buffer.from(src),
          targets: config.css.lightningcss?.targets,
          minify: config.isProduction && !!config.build.cssMinify,
          analyzeDependencies: true,
        })
      : await (
          await importLightningCSS()
        ).bundleAsync({
          ...config.css.lightningcss,
          filename,
          // projectRoot is needed to get stable hash when using CSS modules
          projectRoot: config.root,
          resolver: {
            async read(filePath) {
              if (filePath === filename) {
                return src;
              }

              const code = fs.readFileSync(filePath, "utf-8");
              return code;
            },
          },
          minify: false,
          sourceMap:
            config.command === "build"
              ? !!config.build.sourcemap
              : config.css.devSourcemap,
        });
  } catch (error) {
    error.message = `[lightningcss] ${error.message}`;
    if (error.loc) {
      error.loc = {
        file: error.fileName.replace(NULL_BYTE_PLACEHOLDER, "\0"),
        line: error.loc.line,
        column: error.loc.column - 1, // 1-based
      };
      try {
        const code = fs.readFileSync(error.fileName, "utf-8");
        const friendlyMessage = getLightningCssErrorMessageForIeSyntaxes(code);
        if (friendlyMessage) {
          error.message += friendlyMessage;
        }
      } catch (hintError) {
        if (hintError?.code !== "ENOENT") {
          environment.logger.warn(
            `[vite:css][lightningcss] Failed to generate a syntax hint for ${error.fileName}: ${hintError}`
          );
        }
      }
    }
    throw error;
  }

  for (const warning of res.warnings) {
    let msg = `[vite:css][lightningcss] ${warning.message}`;
    msg += `\n${generateCodeFrame(src, {
      line: warning.loc.line,
      column: warning.loc.column - 1, // 1-based
    })}`;
    environment.logger.warn(colors.yellow(msg));
  }

  // NodeJS res.code = Buffer
  // Deno res.code = Uint8Array
  // For correct decode compiled css need to use TextDecoder
  const css = decoder.decode(res.code);

  return {
    code: css,
    map: "map" in res ? res.map?.toString() : undefined,
  };
}

// friendly error for https://github.com/parcel-bundler/lightningcss/issues/39
function getLightningCssErrorMessageForIeSyntaxes(
  code: string
): string | undefined {
  const commonIeMessage =
    ", which was used in the past to support old Internet Explorer versions." +
    " This is not a valid CSS syntax and will be ignored by modern browsers. " +
    "\nWhile this is not supported by LightningCSS, you can set `css.lightningcss.errorRecovery: true` to strip these codes.";
  if (/[\s;{]\*[a-zA-Z-][\w-]+\s*:/.test(code)) {
    // https://stackoverflow.com/a/1667560
    return `.\nThis file contains star property hack (e.g. \`*zoom\`)${
      commonIeMessage
    }`;
  }
  if (/min-width:\s*0\\0/.test(code)) {
    // https://stackoverflow.com/a/14585820
    return `.\nThis file contains @media zero hack (e.g. \`@media (min-width: 0\\0)\`)${
      commonIeMessage
    }`;
  }
  return undefined;
}
