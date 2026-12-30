// Round seven of the prompt-revision topic (2026-12-30): the param-reassign topic's first cell again,
// with its runs kept under results/prompt-revision/round-7/param-reassign/runs/, on the mirror's v9
// revision, which is what that topic's own runs used. The one difference from those runs is a rule
// about reassigned parameters in packages/cli/src/agent-fix/prompt.ts. It was there for these runs
// only: Ultracite's prompt doesn't have it.
"use strict";

module.exports = require("../wrap.cjs").wrap("param-reassign", {
  mirror: "v9",
});
