// How long a line had been there before the commit that repaired it, for ta-history-report.cjs.
//
// In the clones that hold their blobs: the older of the commit
// `git blame --first-parent -w -M` gives for the line
// and the first mainline commit in which the text appears in that file (`git log -S`). In Next.js and
// VS Code, whose clones hold trees but no blobs: the mainline commits that touched the file come from
// the trees, and a bisection over them reads the file at each step through GitHub's API (GETs only),
// taking the text to have stayed once it arrived. A file that was moved starts the clock again unless
// blame followed it, or `anywhere` searches every script file, so an answer is a lower bound;
// `atLeast` marks the ones known to be.
"use strict";

const {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} = require("node:fs");
const { join } = require("node:path");

const l = require("./ta-lib.cjs");
const { gitDir } = require("./ta-history.cjs");
const { SLUG } = require("./ta-history-read.cjs");

const DAY = 86_400_000;
const flat = (x) => x.replaceAll(/\s+/gu, " ");

// A file as it was at a commit, or null when it wasn't there.
const fileAt = (repo, sha, file) => {
  if (!SLUG[repo]) {
    try {
      return l.git(gitDir(repo), ["show", `${sha}:${file}`]);
    } catch {
      return null;
    }
  }
  const dir = join(l.OUT_DIR, "api", "files");
  mkdirSync(dir, { recursive: true });
  const full = l.git(gitDir(repo), ["rev-parse", sha]).trim();
  const at = join(
    dir,
    `${repo}-${full.slice(0, 12)}-${file.replaceAll(/[^\w.-]+/gu, "_").slice(-120)}`
  );
  if (!existsSync(at)) {
    const r = l.run(
      "gh",
      [
        "api",
        "-H",
        "Accept: application/vnd.github.raw+json",
        `repos/${SLUG[repo]}/contents/${file.split("/").map(encodeURIComponent).join("/")}?ref=${full}`,
      ],
      { timeout: 60_000 }
    );
    if (r.status !== 0 && !/404/u.test(r.stderr)) {
      throw new Error(`${repo} ${file}: ${r.stderr.slice(0, 200)}`);
    }
    writeFileSync(at, r.status === 0 ? r.stdout : "\u0000absent");
  }
  const text = readFileSync(at, "utf8");
  return text === "\u0000absent" ? null : text;
};
const commit = (repo, sha) => {
  const [full, date, subject] = l
    .git(gitDir(repo), [
      "log",
      "-1",
      "--no-patch",
      "--format=%H%x01%cI%x01%s",
      sha,
    ])
    .trim()
    .split("\u0001");
  return { date, sha: full, subject };
};
const touching = (repo, sha, file) =>
  l
    .git(gitDir(repo), [
      "log",
      "--first-parent",
      "--format=%H",
      sha,
      "--",
      file,
    ])
    .trim()
    .split("\n")
    .filter(Boolean);

// → { arrived: { sha, date, subject }, repaired: { … }, days, atLeast }
const ageOf = ({ anywhere = false, repo, sha, file, needle }) => {
  const repaired = commit(repo, sha);
  const parent = `${sha}^1`;
  const has = (text) => text !== null && flat(text).includes(flat(needle));
  const before = fileAt(repo, parent, file);
  if (!has(before)) {
    throw new Error(
      `${repo} ${sha.slice(0, 10)}: "${needle}" isn't in ${file} before the commit`
    );
  }
  let arrived;
  let atLeast = false;
  if (SLUG[repo]) {
    const shas = touching(repo, parent, file); // newest first
    let lo = 0;
    let hi = shas.length - 1;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (has(fileAt(repo, shas[mid], file))) {
        lo = mid;
      } else {
        hi = mid - 1;
      }
    }
    arrived = commit(repo, shas[lo]);
    atLeast = lo === shas.length - 1;
  } else {
    const lines = before.split("\n");
    const raw = lines.findIndex(
      (_, i) =>
        lines
          .slice(i, i + 2)
          .join("\n")
          .includes(needle) && lines[i].includes(needle.split("\n")[0])
    );
    const line =
      (raw === -1
        ? lines.findIndex((x) => flat(x).includes(flat(needle.split("\n")[0])))
        : raw) + 1;
    const blamed = commit(
      repo,
      l
        .git(gitDir(repo), [
          "blame",
          "--first-parent",
          "-w",
          "-M",
          "-l",
          "--porcelain",
          "-L",
          `${line},${line}`,
          parent,
          "--",
          file,
        ])
        .slice(0, 40)
    );
    const first = l
      .git(gitDir(repo), [
        "log",
        "--first-parent",
        "--diff-merges=first-parent",
        "--reverse",
        "--format=%H",
        "-s",
        `-S${needle.split("\n")[0]}`,
        parent,
        "--",
        ...(anywhere ? ["*.js", "*.ts", "*.tsx"] : [file]),
      ])
      .trim()
      .split("\n")
      .filter(Boolean)[0];
    const picked = first ? commit(repo, first) : blamed;
    arrived = new Date(picked.date) < new Date(blamed.date) ? picked : blamed;
  }
  return {
    arrived: {
      date: arrived.date.slice(0, 10),
      sha: arrived.sha.slice(0, 10),
      subject: arrived.subject,
    },
    atLeast,
    days: Math.round((new Date(repaired.date) - new Date(arrived.date)) / DAY),
    repaired: {
      date: repaired.date.slice(0, 10),
      sha: repaired.sha.slice(0, 10),
      subject: repaired.subject,
    },
  };
};

module.exports = { ageOf, commit, fileAt, touching };
if (require.main === module) {
  // node ta-history-age.cjs <repo> <sha> <file> <needle>
  const [repo, sha, file, needle] = process.argv.slice(2);
  console.log(JSON.stringify(ageOf({ file, needle, repo, sha })));
}
