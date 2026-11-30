---
"ultracite": patch
---

Three SonarJS regex rules are now off in the ESLint preset and the Oxlint JS plugins preset.

- `sonarjs/no-regex-spaces` threw "Expected regexp or string literal" on a pattern with two spaces that isn't written in the `RegExp` call itself, such as `const pattern = "a  b"` followed by `new RegExp(pattern)`, or a concatenation. On ESLint that stopped the whole run. On Oxlint the file lost every report from the JS plugins. The core `no-regex-spaces` rule still reports repeated spaces in regex literals and string arguments.
- `sonarjs/concise-regex` said to replace `[\w\W]` and `[\d\D]` with `.`. Those classes match any character, line breaks included, and `.` doesn't without the `s` flag, so following the message changed what the regex matched. Its other advice, such as `\d` for `[0-9]` and `+` for `{1,}`, was style only and goes with it.
- `sonarjs/no-invalid-regexp` reported each invalid `RegExp` call a second time, next to the core `no-invalid-regexp`, which reports everything it does and an invalid pair of flags as well.

The other SonarJS rules that overlap a core regex rule (`sonarjs/no-control-regex`, `sonarjs/no-empty-character-class` and `sonarjs/no-misleading-character-class`) stay on. They also check a pattern held in a constant, which a core rule misses in ESLint, Oxlint or both.
