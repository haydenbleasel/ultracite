// Round four of the prompt-revision topic (2026-12-29): the same wrapper, with its runs kept under
// results/prompt-revision/round-4/test-assertions/runs/, on the mirror's v8 revision, which is what
// the test-assertions topic's own runs used. The one difference from those runs is a rule about tests
// in packages/cli/src/agent-fix/prompt.ts, in its first wording. Round five has the second.
"use strict";

module.exports = require("../wrap.cjs").wrap("test-assertions", {
  mirror: "v8",
});
