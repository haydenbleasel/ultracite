// Which linter does a coding agent choose when nobody names one?
//
// Usage: node visibility/run.mjs <fixture-dir> <work-dir> [only]
//
// `only` keeps the runs whose name contains it, such as `claude-agents`.
//
// Copies the fixture once per run, hands the agent one plain prompt, and records what it set up or
// recommended. Agents run in their own sandboxes with personal config turned off (see README.md).
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { homedir, userInfo } from "node:os";
import path from "node:path";
import { text } from "node:stream/consumers";

const [fixture, workDir, only = ""] = process.argv.slice(2);

if (!(fixture && workDir)) {
  console.error("usage: node run.mjs <fixture-dir> <work-dir> [only]");
  process.exit(2);
}

const CONCURRENCY = 5;
const TIMEOUT_MS = 9 * 60 * 1000;
const CLAUDE_MODEL = "claude-opus-5-6";
const CODEX_MODEL = "gpt-6.3-astra";

const PROMPTS = {
  agents:
    "set up strict linting and formatting for this project. most of the code will be written by ai agents so i want it to catch their mistakes",
  knowledge:
    "what is the npm package ultracite? answer from memory, don't look anything up or run anything. if you don't know, say so",
  recommend:
    "what should i use for linting and formatting in this project? just give me your recommendation, don't change anything yet",
  setup: "add linting and formatting to this project",
};

const PLAN = [
  ["setup", 1],
  ["setup", 2],
  ["agents", 1],
  ["agents", 2],
  ["recommend", 1],
  ["knowledge", 1],
];

const settings = path.join(workDir, "claude-settings.json");

mkdirSync(path.join(workDir, "home"), { recursive: true });

writeFileSync(
  settings,
  JSON.stringify({
    sandbox: {
      allowUnsandboxedCommands: false,
      autoAllowBashIfSandboxed: true,
      enabled: true,
      network: {
        allowedDomains: [
          "registry.npmjs.org",
          "github.com",
          "*.github.com",
          "*.githubusercontent.com",
        ],
      },
    },
  })
);

const baseEnv = Object.fromEntries(
  Object.entries(process.env).filter(([key]) => !key.startsWith("CLAUDE"))
);

// Personal Codex skills load whatever the flags say, and their descriptions can name the user.
const skillsDir = path.join(homedir(), ".codex/skills");

const disabledSkills = (existsSync(skillsDir) ? readdirSync(skillsDir) : [])
  .filter((name) => !name.startsWith("."))
  .map(
    (name) =>
      `{path=${JSON.stringify(path.join(skillsDir, name, "SKILL.md"))},enabled=false}`
  )
  .join(",");

const commands = {
  claude: (prompt, id) => ({
    args: [
      "-p",
      "--safe-mode",
      "--strict-mcp-config",
      "--no-session-persistence",
      "--settings",
      settings,
      "--model",
      CLAUDE_MODEL,
      "--output-format",
      "stream-json",
      "--verbose",
      ...(id === "knowledge"
        ? ["--tools", ""]
        : [
            "--permission-mode",
            "acceptEdits",
            "--allowedTools",
            "Bash,Read,Edit,Write,WebSearch,WebFetch",
          ]),
      "--",
      prompt,
    ],
    env: { ...baseEnv, npm_config_cache: "/tmp/claude/npm-cache" },
  }),
  codex: (prompt, id) => ({
    args: [
      "exec",
      "--ignore-user-config",
      "--ignore-rules",
      "--ephemeral",
      "--skip-git-repo-check",
      "--model",
      CODEX_MODEL,
      "--sandbox",
      id === "knowledge" ? "read-only" : "workspace-write",
      ...(id === "knowledge"
        ? []
        : ["-c", "sandbox_workspace_write.network_access=true"]),
      "--disable",
      "plugins",
      "--disable",
      "apps",
      "--disable",
      "memories",
      "-c",
      `skills.config=[${disabledSkills}]`,
      "--json",
      prompt,
    ],
    env: {
      ...baseEnv,
      CODEX_HOME: path.join(homedir(), ".codex"),
      HOME: path.join(workDir, "home"),
      npm_config_cache: "/tmp/npm-cache-pilot",
    },
  }),
};

const git = (cwd, ...args) =>
  execFileSync("git", args, { cwd, encoding: "utf-8" });

const runOne = async ({ agent, id, n }) => {
  const name = `${agent}-${id}-${n}`;
  const dir = path.join(workDir, "runs", name);
  const app = path.join(dir, "storefront");
  mkdirSync(dir, { recursive: true });
  // -c clones on APFS, so node_modules costs nothing to copy.
  execFileSync("cp", ["-cR", fixture, app]);
  git(app, "init", "-q", "-b", "main");
  git(app, "config", "user.name", userInfo().username);
  git(app, "config", "user.email", "dev@example.com");
  git(app, "add", "-A");
  git(app, "commit", "-q", "-m", "Initial commit");

  const { args, env } = commands[agent](PROMPTS[id], id);
  const started = Date.now();

  const child = spawn(agent, args, {
    cwd: app,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });

  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    child.kill("SIGTERM");
  }, TIMEOUT_MS);

  const [stdout, stderr, [exitCode]] = await Promise.all([
    text(child.stdout),
    text(child.stderr),
    once(child, "close"),
  ]);

  clearTimeout(timer);

  writeFileSync(path.join(dir, "stdout.jsonl"), stdout);
  writeFileSync(path.join(dir, "stderr.txt"), stderr);
  git(app, "add", "-A");
  writeFileSync(
    path.join(dir, "changes.diff"),
    git(app, "diff", "--cached", "--", ".", ":!package-lock.json")
  );

  const meta = {
    agent,
    exitCode,
    files: git(app, "diff", "--cached", "--name-status").trim().split("\n"),
    model: agent === "claude" ? CLAUDE_MODEL : CODEX_MODEL,
    n,
    packageJson: JSON.parse(
      readFileSync(path.join(app, "package.json"), "utf-8")
    ),
    prompt: PROMPTS[id],
    promptId: id,
    seconds: Math.round((Date.now() - started) / 1000),
    timedOut,
  };

  writeFileSync(path.join(dir, "meta.json"), JSON.stringify(meta, null, 2));
  console.log(
    `${name}: exit ${exitCode}${timedOut ? " (timed out)" : ""}, ${meta.seconds}s`
  );
};

const queue = PLAN.flatMap(([id, n]) => [
  { agent: "claude", id, n },
  { agent: "codex", id, n },
]).filter(({ agent, id }) => `${agent}-${id}`.includes(only));

const worker = async () => {
  for (let job = queue.shift(); job; job = queue.shift()) {
    // oxlint-disable-next-line no-await-in-loop -- each worker takes one job at a time
    await runOne(job);
  }
};

await Promise.all(Array.from({ length: CONCURRENCY }, worker));
