/*
 * Source:    honojs/hono — src/utils/url.ts (lines 1-78 of 337)
 * Commit:    f78a245abc393368583085e19c7f5b28b460bf51
 * Permalink: https://github.com/honojs/hono/blob/f78a245abc393368583085e19c7f5b28b460bf51/src/utils/url.ts#L1-L78
 * Function:  the URL helpers Hono's trie router uses to break a route such as "/posts/:id{[0-9]+}"
 *   into segments and to turn each ":name{pattern}" label into [key, name, matcher] (cached).
 * The lines below the license come from that commit, edited since by automated tooling.
 *
 * License of the source repository (honojs/hono/LICENSE), the MIT License, reproduced:
 *
 * MIT License
 *
 * Copyright (c) 2021 - present, Yusuke Wada and Hono contributors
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
/**
 * @module
 * URL utility.
 */

export type Pattern = readonly [string, string, RegExp | true] | "*";

export const splitPath = (path: string): string[] => {
  const paths = path.split("/");
  if (paths[0] === "") {
    paths.shift();
  }
  return paths;
};

export const splitRoutingPath = (routePath: string): string[] => {
  const { groups, path } = extractGroupsFromPath(routePath);

  const paths = splitPath(path);
  return replaceGroupMarks(paths, groups);
};

const extractGroupsFromPath = (
  path: string
): { groups: [string, string][]; path: string } => {
  const groups: [string, string][] = [];

  path = path.replaceAll(/\{[^}]+\}/gu, (match, index) => {
    const mark = `@${index}`;
    groups.push([mark, match]);
    return mark;
  });

  return { groups, path };
};

const replaceGroupMarks = (
  paths: string[],
  groups: [string, string][]
): string[] => {
  for (let i = groups.length - 1; i >= 0; i--) {
    const [mark] = groups[i];

    for (let j = paths.length - 1; j >= 0; j--) {
      if (paths[j].includes(mark)) {
        paths[j] = paths[j].replace(mark, groups[i][1]);
        break;
      }
    }
  }

  return paths;
};

const patternCache: Record<string, Pattern> = {};
export const getPattern = (label: string, next?: string): Pattern | null => {
  // *            => wildcard
  // :id{[0-9]+}  => ([0-9]+)
  // :id          => (.+)

  if (label === "*") {
    return "*";
  }

  const match = label.match(/^:(?<name>[^{}]+)(?:\{(?<pattern>.+)\})?$/u);
  if (match?.groups) {
    const { name, pattern } = match.groups;
    const cacheKey = `${label}#${next}`;
    if (!patternCache[cacheKey]) {
      if (pattern) {
        patternCache[cacheKey] =
          next && next[0] !== ":" && next[0] !== "*"
            ? [cacheKey, name, new RegExp(`^${pattern}(?=/${next})`)]
            : [label, name, new RegExp(`^${pattern}$`)];
      } else {
        patternCache[cacheKey] = [label, name, true];
      }
    }

    return patternCache[cacheKey];
  }

  return null;
};
