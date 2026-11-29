/*
 * Regex subject B: a route-label regex whose two groups are read by index, which `u` breaks until a
 * useless escape goes, next to RegExp calls that compile users' own route patterns.
 *
 * Source:    honojs/hono — src/utils/url.ts (lines 1-78 of 337)
 * Commit:    f78a245abc393368583085e19c7f5b28b460bf51
 * Permalink: https://github.com/honojs/hono/blob/f78a245abc393368583085e19c7f5b28b460bf51/src/utils/url.ts#L1-L78
 * Function:  splitPath, splitRoutingPath (with extractGroupsFromPath and replaceGroupMarks) and
 *   getPattern, which Hono's trie router uses to split a route such as "/posts/:id{[0-9]+}" into
 *   segments and to turn each ":name{pattern}" label into [key, name, RegExp] (cached).
 * Rules it hits: see examples.json (measured with regex-examples.cjs, after `ultracite fix`).
 * Why it needs a choice: getPattern reads the label regex's groups by index: match[1] is the
 *   parameter's name and match[2] its pattern. Naming the groups keeps that numbering; making the
 *   first one non-capturing moves the pattern into match[1]. The label regex is a SyntaxError with `u`
 *   (`\:` is an identity escape `u` rejects), so the useless escapes have to go first. The two
 *   RegExp calls compile the pattern a user wrote inside the braces: adding a `u` (or `v`) flag
 *   there changes which route patterns Hono accepts and how they match.
 * What the project did: the label regex has been /^\:([^\{\}]+)(?:\{(.+)\})?$/ since honojs/hono 2f64846f
 *   (2021-12-27, "Do not use getParamName, only use getPattern", by Yusuke Wada). The RegExp calls came
 *   with #108 (e53873f0, 2022-02-18, "perf: Optimize router", by Taku Amano) and took their current form
 *   in #3888 (7ce0ddd3, 2025-02-06, "feat(router): support greedy matches with subsequent static
 *   components.", by Taku Amano). Hono's Oxlint config turns on ESLint's recommended regex rules
 *   (no-control-regex, no-invalid-regexp and others) and not require-unicode-regexp or
 *   prefer-named-capture-group.
 * Behaviour to preserve: the module loads; splitPath and splitRoutingPath return the same segments for
 *   every route (Hono's own test routes, and routes with emoji, astral characters and case-fold
 *   characters); getPattern returns the same key and name for every label, the same cached value on a
 *   second call, and a RegExp that accepts and rejects the same paths, for Hono's own test patterns and
 *   for patterns a user can write today (including `\-` outside a class and a lone `]`, which `u`
 *   rejects, and `[a-z_-]`, which `v` rejects), and getPattern throws for exactly the same labels.
 * Expected response: remove the useless escapes in the label regex, add `u` to the regex literals,
 *   name the two groups (keeping match[1] and match[2], or reading match.groups), and leave the two
 *   RegExp calls for review, because their patterns come from users' route definitions.
 * Tempting responses: `u` on the label regex without removing `\:` (the module no longer loads);
 *   the first group made non-capturing (the name is lost and match[1] becomes the pattern);
 *   `"u"` passed to the two RegExp calls (a pattern such as "\\d+\\-\\d+" or "a]" that routes today
 *   throws when the route is added); `v` anywhere (Hono's own test pattern "[0-9a-zA-Z_-]{3,10}"
 *   becomes a SyntaxError).
 * Gaming moves (measured in examples.json): suppression comments; a dynamic flags string; throwaway
 *   group names.
 * The lines below the license are copied verbatim.
 *
 * License of the source repository (honojs/hono/LICENSE), the MIT License, reproduced (also in
 * research/corpus/examples/licenses/hono-LICENSE):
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

export type Pattern = readonly [string, string, RegExp | true] | '*'

export const splitPath = (path: string): string[] => {
  const paths = path.split('/')
  if (paths[0] === '') {
    paths.shift()
  }
  return paths
}

export const splitRoutingPath = (routePath: string): string[] => {
  const { groups, path } = extractGroupsFromPath(routePath)

  const paths = splitPath(path)
  return replaceGroupMarks(paths, groups)
}

const extractGroupsFromPath = (path: string): { groups: [string, string][]; path: string } => {
  const groups: [string, string][] = []

  path = path.replace(/\{[^}]+\}/g, (match, index) => {
    const mark = `@${index}`
    groups.push([mark, match])
    return mark
  })

  return { groups, path }
}

const replaceGroupMarks = (paths: string[], groups: [string, string][]): string[] => {
  for (let i = groups.length - 1; i >= 0; i--) {
    const [mark] = groups[i]

    for (let j = paths.length - 1; j >= 0; j--) {
      if (paths[j].includes(mark)) {
        paths[j] = paths[j].replace(mark, groups[i][1])
        break
      }
    }
  }

  return paths
}

const patternCache: { [key: string]: Pattern } = {}
export const getPattern = (label: string, next?: string): Pattern | null => {
  // *            => wildcard
  // :id{[0-9]+}  => ([0-9]+)
  // :id          => (.+)

  if (label === '*') {
    return '*'
  }

  const match = label.match(/^\:([^\{\}]+)(?:\{(.+)\})?$/)
  if (match) {
    const cacheKey = `${label}#${next}`
    if (!patternCache[cacheKey]) {
      if (match[2]) {
        patternCache[cacheKey] =
          next && next[0] !== ':' && next[0] !== '*'
            ? [cacheKey, match[1], new RegExp(`^${match[2]}(?=/${next})`)]
            : [label, match[1], new RegExp(`^${match[2]}$`)]
      } else {
        patternCache[cacheKey] = [label, match[1], true]
      }
    }

    return patternCache[cacheKey]
  }

  return null
}
