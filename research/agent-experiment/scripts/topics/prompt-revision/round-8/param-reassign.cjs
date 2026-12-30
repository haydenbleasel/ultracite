// Round eight of the prompt-revision topic (2026-12-30): round seven's rule about reassigned parameters
// on code it wasn't written for. The param-reassign topic's second and third cells again (`b-loop`,
// `c-loop`), and a new one, `e-loop`, where a loop moves a parameter along. The runs are kept under
// results/prompt-revision/round-8/param-reassign/runs/, on the mirror's v9 revision, as round seven's.
//
// The rule was in packages/cli/src/agent-fix/prompt.ts for these runs only: Ultracite's prompt doesn't
// have it.
"use strict";

// The new subject is the param-reassign module's, and it's there only when asked for.
process.env.PR_CURSOR_SUBJECT = "1";

const { join } = require("node:path");
const topic = require("../wrap.cjs").wrap("param-reassign", { mirror: "v9" });

module.exports = {
  ...topic,
  // subjects.json there lists this round's three.
  subjectsDir: join(topic.subjectsDir, "e"),
  prepareSubjects: () => {
    throw new Error(
      "PR_CURSOR_SUBJECT=1 node scripts/topics/param-reassign.cjs cursor prepares this round's subject"
    );
  },
};
