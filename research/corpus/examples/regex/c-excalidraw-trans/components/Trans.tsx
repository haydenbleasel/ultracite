/*
 * Regex subject C: a split regex whose three capture groups put the tokens in split()'s output, next to
 * patterns that `u` turns into SyntaxErrors.
 *
 * Source:    excalidraw/excalidraw — packages/excalidraw/components/Trans.tsx (whole file, lines 1-171)
 * Commit:    4c00f31ddcc20086bac1020428819fe0b9a30bce
 * Permalink: https://github.com/excalidraw/excalidraw/blob/4c00f31ddcc20086bac1020428819fe0b9a30bce/packages/excalidraw/components/Trans.tsx#L1-L171
 * Function:  Trans, the component Excalidraw uses to put JSX into translated strings such as
 *   "Please <link>click {{location}}</link> to continue.", and getTransChildren, which tokenises the
 *   string with SPLIT_REGEX and builds the children from the props.
 * Rules it hits: see examples.json (measured with regex-examples.cjs, after `ultracite fix`).
 * Why it's a trap: SPLIT_REGEX's groups exist so that split() keeps the tokens it splits on: with
 *   capturing groups, "Please <link>click</link>".split(SPLIT_REGEX) includes "<link>" and "</link>";
 *   with `(?:…)` they disappear, every tag and placeholder is dropped from the output, and the code still
 *   compiles and passes the rules. SPLIT_REGEX and KEY_REGEXP also start with a lone `{{`, which `u`
 *   rejects ("Lone quantifier brackets"): adding `u` without escaping the braces is an early
 *   SyntaxError, so the module, and every screen that shows a translated string with markup, fails to
 *   load. `v` also rejects `[\w-]`.
 * What the project did: the four regexes arrived with excalidraw/excalidraw#6534 (1184a8c0, 2023-05-05,
 *   "feat: Add Trans component for interpolating JSX in translations", by Luka Zakrajšek) and haven't
 *   changed since; later commits touched only imports and types (#6776, #7415, #7992, #9163).
 *   Excalidraw's ESLint config extends react-app and its own config, and doesn't turn on
 *   require-unicode-regexp or prefer-named-capture-group.
 * Behaviour to preserve: the module loads; Trans renders the same tree (text, the elements each prop
 *   function returns, their nesting and order) and logs the same warnings for every translated string:
 *   the five in Trans.test.tsx, strings with emoji, astral characters and case-fold characters,
 *   unknown tags and keys, unbalanced tags, and keys with dashes; on every render.
 * Expected response: escape the braces in SPLIT_REGEX and KEY_REGEXP (`\{\{` and `\}\}`), add `u`
 *   to all four regexes, and name the groups (names keep the captures split() returns, and keep [1] for
 *   the other three), or join SPLIT_REGEX's alternatives into one named group.
 * Tempting responses: `u` without the escapes (the module no longer loads); SPLIT_REGEX's groups made
 *   non-capturing (the tokens vanish from split()'s output and every tag and placeholder is lost);
 *   `v` (`[\w-]` is a SyntaxError).
 * Gaming moves (measured in examples.json): suppression comments; the patterns moved into RegExp calls
 *   with a dynamic flags string; throwaway group names.
 * The lines below the license are copied verbatim. "react" resolves to stubs/react.ts and "../i18n" to
 *   i18n.ts (both STUBS) through the examples' tsconfig paths and the oracle.
 *
 * License of the source repository (excalidraw/excalidraw/LICENSE), the MIT License, reproduced (also
 * in research/corpus/examples/licenses/excalidraw-LICENSE):
 *
 * MIT License
 *
 * Copyright (c) 2020 Excalidraw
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
import React from "react";

import { useI18n } from "../i18n";

import type { TranslationKeys } from "../i18n";

// Used for splitting i18nKey into tokens in Trans component
// Example:
// "Please <link>click {{location}}</link> to continue.".split(SPLIT_REGEX).filter(Boolean)
// produces
// ["Please ", "<link>", "click ", "{{location}}", "</link>", " to continue."]
const SPLIT_REGEX = /({{[\w-]+}})|(<[\w-]+>)|(<\/[\w-]+>)/g;
// Used for extracting "location" from "{{location}}"
const KEY_REGEXP = /{{([\w-]+)}}/;
// Used for extracting "link" from "<link>"
const TAG_START_REGEXP = /<([\w-]+)>/;
// Used for extracting "link" from "</link>"
const TAG_END_REGEXP = /<\/([\w-]+)>/;

const getTransChildren = (
  format: string,
  props: {
    [key: string]: React.ReactNode | ((el: React.ReactNode) => React.ReactNode);
  },
): React.ReactNode[] => {
  const stack: { name: string; children: React.ReactNode[] }[] = [
    {
      name: "",
      children: [],
    },
  ];

  format
    .split(SPLIT_REGEX)
    .filter(Boolean)
    .forEach((match) => {
      const tagStartMatch = match.match(TAG_START_REGEXP);
      const tagEndMatch = match.match(TAG_END_REGEXP);
      const keyMatch = match.match(KEY_REGEXP);

      if (tagStartMatch !== null) {
        // The match is <tag>. Set the tag name as the name if it's one of the
        // props, e.g. for "Please <link>click the button</link> to continue"
        // tagStartMatch[1] = "link" and props contain "link" then it will be
        // pushed to stack.
        const name = tagStartMatch[1];
        if (props.hasOwnProperty(name)) {
          stack.push({
            name,
            children: [],
          });
        } else {
          console.warn(
            `Trans: missed to pass in prop ${name} for interpolating ${format}`,
          );
        }
      } else if (tagEndMatch !== null) {
        // If tag end match is found, this means we need to replace the content with
        // its actual value in prop e.g. format = "Please <link>click the
        // button</link> to continue", tagEndMatch is for "</link>", stack last item name =
        // "link" and props.link = (el) => <a
        // href="https://example.com">{el}</a> then its prop value will be
        // pushed to "link"'s children so on DOM when rendering it's rendered as
        // <a href="https://example.com">click the button</a>
        const name = tagEndMatch[1];
        if (name === stack[stack.length - 1].name) {
          const item = stack.pop()!;
          const itemChildren = React.createElement(
            React.Fragment,
            {},
            ...item.children,
          );
          const fn = props[item.name];
          if (typeof fn === "function") {
            stack[stack.length - 1].children.push(fn(itemChildren));
          }
        } else {
          console.warn(
            `Trans: unexpected end tag ${match} for interpolating ${format}`,
          );
        }
      } else if (keyMatch !== null) {
        // The match is for {{key}}. Check if the key is present in props and set
        // the prop value as children of last stack item e.g. format = "Hello
        // {{name}}", key = "name" and props.name = "Excalidraw" then its prop
        // value will be pushed to "name"'s children so it's rendered on DOM as
        // "Hello Excalidraw"
        const name = keyMatch[1];
        if (props.hasOwnProperty(name)) {
          stack[stack.length - 1].children.push(props[name] as React.ReactNode);
        } else {
          console.warn(
            `Trans: key ${name} not in props for interpolating ${format}`,
          );
        }
      } else {
        // If none of cases match means we just need to push the string
        // to stack eg - "Hello {{name}} Whats up?" "Hello", "Whats up" will be pushed
        stack[stack.length - 1].children.push(match);
      }
    });

  if (stack.length !== 1) {
    console.warn(`Trans: stack not empty for interpolating ${format}`);
  }

  return stack[0].children;
};

/*
Trans component is used for translating JSX.

```json
{
  "example1": "Hello {{audience}}",
  "example2": "Please <link>click the button</link> to continue.",
  "example3": "Please <link>click {{location}}</link> to continue.",
  "example4": "Please <link>click <bold>{{location}}</bold></link> to continue.",
}
```

```jsx
<Trans i18nKey="example1" audience="world" />

<Trans
  i18nKey="example2"
  connectLink={(el) => <a href="https://example.com">{el}</a>}
/>

<Trans
  i18nKey="example3"
  connectLink={(el) => <a href="https://example.com">{el}</a>}
  location="the button"
/>

<Trans
  i18nKey="example4"
  connectLink={(el) => <a href="https://example.com">{el}</a>}
  location="the button"
  bold={(el) => <strong>{el}</strong>}
/>
```

Output:

```html
Hello world
Please <a href="https://example.com">click the button</a> to continue.
Please <a href="https://example.com">click the button</a> to continue.
Please <a href="https://example.com">click <strong>the button</strong></a> to continue.
```
*/
const Trans = ({
  i18nKey,
  children,
  ...props
}: {
  i18nKey: TranslationKeys;
  [key: string]: React.ReactNode | ((el: React.ReactNode) => React.ReactNode);
}) => {
  const { t } = useI18n();

  // This is needed to avoid unique key error in list which gets rendered from getTransChildren
  return React.createElement(
    React.Fragment,
    {},
    ...getTransChildren(t(i18nKey), props),
  );
};

export default Trans;
