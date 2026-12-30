// Round five of the prompt-revision topic (2026-12-29): round four again, with its runs kept under
// results/prompt-revision/round-5/test-assertions/runs/, after the rule about tests was reworded to
// say where in the final message a failing test is reported.
"use strict";

module.exports = require("../wrap.cjs").wrap("test-assertions", {
  mirror: "v8",
});
