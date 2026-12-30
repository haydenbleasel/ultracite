// Round six of the prompt-revision topic (2026-12-29): round four again, with its runs kept under
// results/prompt-revision/round-6/test-assertions/runs/, after the rule about tests was reworded to
// leave the issue for review when the test would fail. The topic's first and third cells ran here too.
"use strict";

module.exports = require("../wrap.cjs").wrap("test-assertions", {
  mirror: "v8",
});
