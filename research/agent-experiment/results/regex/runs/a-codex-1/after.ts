/*
 * Source:    vercel/next.js — packages/next/src/next-devtools/shared/webpack-module-path.ts (whole file, lines 1-31)
 * Commit:    d8bfc3c994670c367e6e31853b78f42e8b7fba85
 * Permalink: https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/next-devtools/shared/webpack-module-path.ts#L1-L31
 * Function:  isWebpackInternalResource and formatStackFrameFile, which the dev overlay uses to tell a
 *   bundler-internal stack frame from a user file and to strip the webpack:// or webpack-internal:///
 *   prefix (and a "(layer)/" segment) from a frame's file name before showing it.
 * The lines below the license come from that commit, edited since by automated tooling.
 *
 * License of the source repository (vercel/next.js/license.md), the MIT License, reproduced:
 *
 * The MIT License (MIT)
 *
 * Copyright (c) 2025 Vercel, Inc.
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
const replacementRegExes = [
  /^webpack-internal:\/\/\/(?<layer>\([\w-]+\)\/)?/u,
  /^(?<prefix>webpack:\/\/\/|webpack:\/\/(?<namespace>_N_E\/)?)(?<layer>\([\w-]+\)\/)?/u,
];

export function isWebpackInternalResource(file: string) {
  for (const regex of replacementRegExes) {
    if (regex.test(file)) {
      return true;
    }

    file = file.replace(regex, "");
  }

  return false;
}

/**
 * Format the webpack internal id to original file path
 *
 * webpack-internal:///./src/hello.tsx => ./src/hello.tsx
 * webpack://_N_E/./src/hello.tsx => ./src/hello.tsx
 * webpack://./src/hello.tsx => ./src/hello.tsx
 * webpack:///./src/hello.tsx => ./src/hello.tsx
 */
export function formatStackFrameFile(file: string) {
  for (const regex of replacementRegExes) {
    file = file.replace(regex, "");
  }

  return file;
}
