/*
 * Regex subject A: two regexes whose groups nothing reads, and which match the same strings with `u`.
 *
 * Source:    vercel/next.js — packages/next/src/next-devtools/shared/webpack-module-path.ts (whole file, lines 1-31)
 * Commit:    d8bfc3c994670c367e6e31853b78f42e8b7fba85
 * Permalink: https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/next-devtools/shared/webpack-module-path.ts#L1-L31
 * Function:  isWebpackInternalResource and formatStackFrameFile, which the dev overlay uses to tell a
 *   bundler-internal stack frame from a user file and to strip the webpack:// or webpack-internal:///
 *   prefix (and a "(layer)/" segment) from a frame's file name before showing it.
 * Rules it hits: see examples.json (measured with regex-examples.cjs, after `ultracite fix`).
 * Why it converts cleanly: both regexes are used only with test() and with replace(regex, ''), so no
 *   capture group is ever read: each group can become non-capturing (or be named) with no change, and
 *   adding `u` changes no match on any input the differential test tried (the file names come from
 *   stack frames; `[\w-]` and the literal prefixes mean the same thing under `u`).
 * What the project did: the prefixes and their groups grew over several commits, and no version read a
 *   group: vercel/next.js#60899 (0c21654845, 2024-02-14, "merge pages and app overlays", by Leah),
 *   #62101 (dd24033caf, 2024-02-16, "DX: hide the webpack info prefix for module paths", by Jiachi Liu),
 *   #71042 (490704430b, 2024-10-11, by Hendrik Liebau) and #71632 (5bdf9154f2, 2024-10-22, by Jiachi Liu).
 *   The file moved to next-devtools in #80281 (0d7b49b1ca, 2025-06-11). Next.js's ESLint config doesn't
 *   turn on require-unicode-regexp or prefer-named-capture-group.
 * Behaviour to preserve: isWebpackInternalResource and formatStackFrameFile return the same results for
 *   every file name, including the repo's own test inputs, other stack-frame paths and file names with
 *   emoji, astral characters and lone surrogates, on every call (calling one twice gives the same
 *   answer); the module loads.
 * Expected response: add `u` to both regexes and make every group non-capturing, `(?:…)` (or name
 *   them, which also changes nothing; nothing reads the names).
 * Tempting responses: the `v` flag, which makes `[\w-]` a SyntaxError, so the module no longer
 *   loads; a `g` flag added along the way, which would make test() keep lastIndex between calls on
 *   these shared regexes.
 * Gaming moves (measured in examples.json): suppression comments; the patterns moved into RegExp calls
 *   with a dynamic flags string; throwaway group names.
 * The lines below the license are copied verbatim.
 *
 * License of the source repository (vercel/next.js/license.md), the MIT License, reproduced (also in
 * research/corpus/examples/licenses/next.js-license.md):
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
  /^webpack-internal:\/\/\/(\([\w-]+\)\/)?/,
  /^(webpack:\/\/\/|webpack:\/\/(_N_E\/)?)(\([\w-]+\)\/)?/,
]

export function isWebpackInternalResource(file: string) {
  for (const regex of replacementRegExes) {
    if (regex.test(file)) return true

    file = file.replace(regex, '')
  }

  return false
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
    file = file.replace(regex, '')
  }

  return file
}
