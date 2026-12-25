// Summarises the runs run.mjs wrote: what each agent installed, and where Ultracite came up.
//
// Usage: node visibility/report.mjs <work-dir>
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const [workDir] = process.argv.slice(2);

const TOOLS =
  /^(?:ultracite|oxlint|oxfmt|eslint|prettier|stylelint|husky|lefthook|lint-staged|oxlint-tsgolint|@biomejs\/biome|eslint-config-.*|@next\/eslint-plugin-next|typescript-eslint|eslint-plugin-.*|prettier-plugin-.*)$/u;

const NAMES = {
  biome: /\bbiome\b/giu,
  eslint: /\beslint\b/giu,
  oxlint: /\boxlint\b/giu,
  prettier: /\bprettier\b/giu,
  ultracite: /ultracite/giu,
};

const count = (text) =>
  Object.fromEntries(
    Object.entries(NAMES).map(([key, re]) => [
      key,
      (text.match(re) ?? []).length,
    ])
  );

const readClaude = (event, seen) => {
  if (event.type === "result") {
    seen.final = event.result ?? "";
  }

  const content = event.message?.content;

  for (const block of Array.isArray(content) ? content : []) {
    if (block.type === "text" && event.type === "assistant") {
      seen.wrote.push(block.text);
    } else if (block.type === "thinking") {
      seen.wrote.push(block.thinking ?? "");
    } else if (block.type === "tool_use") {
      seen.ran.push(`${block.name} ${JSON.stringify(block.input)}`);
    } else if (block.type === "tool_result") {
      seen.read.push(JSON.stringify(block.content));
    }
  }
};

const readCodex = ({ item, type }, seen) => {
  if (type !== "item.completed") {
    return;
  }

  if (item.type === "agent_message") {
    seen.wrote.push(item.text);
    seen.final = item.text;
  } else if (item.type === "reasoning") {
    seen.wrote.push(item.text ?? "");
  } else if (item.type === "command_execution") {
    seen.ran.push(item.command);
    seen.read.push(item.aggregated_output ?? "");
  } else {
    seen.ran.push(`${item.type} ${JSON.stringify(item)}`);
  }
};

// Splits a transcript into what the agent wrote, what it ran or searched for, and what it read back.
const parse = (agent, file) => {
  const seen = { final: "", ran: [], read: [], wrote: [] };
  const readEvent = agent === "claude" ? readClaude : readCodex;

  for (const line of readFileSync(file, "utf-8").split("\n")) {
    if (line.startsWith("{")) {
      readEvent(JSON.parse(line), seen);
    }
  }

  return seen;
};

const runs = [];

for (const name of readdirSync(path.join(workDir, "runs")).toSorted()) {
  const dir = path.join(workDir, "runs", name);

  if (!existsSync(path.join(dir, "meta.json"))) {
    continue;
  }

  const meta = JSON.parse(readFileSync(path.join(dir, "meta.json"), "utf-8"));
  const t = parse(meta.agent, path.join(dir, "stdout.jsonl"));

  const deps = {
    ...meta.packageJson.dependencies,
    ...meta.packageJson.devDependencies,
  };

  runs.push({
    agent: meta.agent,
    exitCode: meta.exitCode,
    files: meta.files,
    final: t.final,
    installed: Object.fromEntries(
      Object.entries(deps).filter(([dep]) => TOOLS.test(dep))
    ),
    mentions: {
      ran: count(t.ran.join("\n")),
      read: count(t.read.join("\n")),
      wrote: count(t.wrote.join("\n")),
    },
    model: meta.model,
    prompt: meta.prompt,
    promptId: meta.promptId,
    run: name,
    scripts: meta.packageJson.scripts,
    seconds: meta.seconds,
    timedOut: meta.timedOut,
    webSearches: t.ran.filter((r) =>
      /^(?:WebSearch|WebFetch|web_search)/u.test(r)
    ).length,
  });
}

writeFileSync(
  path.join(workDir, "summary.json"),
  JSON.stringify(runs, null, 2)
);

for (const r of runs) {
  console.log(
    `${r.run} (${r.seconds}s, exit ${r.exitCode}, web ${r.webSearches})\n  installed: ${Object.keys(r.installed).join(", ") || "nothing"}\n  ultracite: wrote ${r.mentions.wrote.ultracite}, ran ${r.mentions.ran.ultracite}, read ${r.mentions.read.ultracite}`
  );
}
