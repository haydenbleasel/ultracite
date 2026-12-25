// From vercel/next.js, packages/next/src/build/utils.ts (MIT, see LICENSE).

import { promises as fs } from "node:fs";
import path from "node:path";

import type { NextConfigRuntime } from "../server/config-shared";

export async function copyTracedFiles(
  dir: string,
  distDir: string,
  tracingRoot: string,
  serverConfig: NextConfigRuntime
) {
  const outputPath = path.join(distDir, "standalone");

  // Clean up standalone directory first.
  await fs.rm(outputPath, { recursive: true, force: true });

  let moduleType = false;
  const nextConfig = {
    ...serverConfig,
    distDir: `./${path.relative(dir, distDir)}`,
  };
  try {
    const packageJsonPath = path.join(distDir, "../package.json");
    const packageJsonContent = await fs.readFile(
      /* turbopackIgnore: true */ packageJsonPath,
      "utf-8"
    );
    const packageJson = JSON.parse(packageJsonContent);
    moduleType = packageJson.type === "module";

    // we always copy the package.json to the standalone
    // folder to ensure any resolving logic is maintained
    const packageJsonOutputPath = path.join(
      outputPath,
      path.relative(tracingRoot, dir),
      "package.json"
    );
    await fs.mkdir(path.dirname(packageJsonOutputPath), { recursive: true });
    await fs.writeFile(packageJsonOutputPath, packageJsonContent);
  } catch (error) {
    // A missing package.json is expected: there is nothing to copy, and the
    // server falls back to CommonJS.
    const isMissingFile =
      error instanceof Error && "code" in error && error.code === "ENOENT";
    if (!isMissingFile) {
      throw error;
    }
  }

  const serverOutputPath = path.join(
    outputPath,
    path.relative(tracingRoot, dir),
    "server.js"
  );
  await fs.mkdir(path.dirname(serverOutputPath), { recursive: true });

  await fs.writeFile(
    serverOutputPath,
    `${
      moduleType
        ? `performance.mark('next-start');
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import module from 'node:module'
const require = module.createRequire(import.meta.url)
const __dirname = fileURLToPath(new URL('.', import.meta.url))
`
        : `const path = require('path')`
    }

const dir = path.join(__dirname)

process.env.NODE_ENV = 'production'
process.chdir(__dirname)

const currentPort = parseInt(process.env.PORT, 10) || 3000
const hostname = process.env.HOSTNAME || '0.0.0.0'

let keepAliveTimeout = parseInt(process.env.KEEP_ALIVE_TIMEOUT, 10)
const nextConfig = ${JSON.stringify(nextConfig)}

process.env.__NEXT_PRIVATE_STANDALONE_CONFIG = JSON.stringify(nextConfig)

require('next')
const { startServer } = require('next/dist/server/lib/start-server')

if (
  Number.isNaN(keepAliveTimeout) ||
  !Number.isFinite(keepAliveTimeout) ||
  keepAliveTimeout < 0
) {
  keepAliveTimeout = undefined
}

startServer({
  dir,
  isDev: false,
  config: nextConfig,
  hostname,
  port: currentPort,
  allowRetry: false,
  keepAliveTimeout,
}).catch((err) => {
  console.error(err);
  process.exit(1);
});`
  );
}
