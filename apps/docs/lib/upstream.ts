// Turns the reports in upstream-reports.ts into what /research/upstream shows.
import { settled, tracked, upstreamChecked } from "./upstream-reports";
import type { SettledReport, TrackedReport } from "./upstream-reports";

export type ReportStatus = SettledReport["status"] | TrackedReport["status"];

export interface Report {
  /** When it closed, or null while we're still tracking it. */
  closed: Date | null;
  /** Someone else opened it, and we added what we found. */
  joined: boolean;
  /** Its number on GitHub, with the #. */
  number: string;
  opened: Date;
  /** How it ended, as inline Markdown. Null while it's still tracked. */
  outcome: string | null;
  /** What's wrong, as inline Markdown. */
  problem: string;
  project: string;
  pullRequest: boolean;
  status: ReportStatus;
  url: string;
}

export interface InlineSegment {
  href?: string;
  kind: "code" | "link" | "text";
  text: string;
}

// The projects whose repo name isn't what people call them. The rest go by
// their repo's name, such as eslint-plugin-jsdoc.
const projectNames = new Map([
  ["biomejs/biome", "Biome"],
  ["biomejs/website", "Biome"],
  ["oven-sh/bun", "Bun"],
  ["oxc-project/oxc", "Oxc"],
]);

const INLINE = /`(?<code>[^`]+)`|\[(?<label>[^\]]+)\]\((?<href>[^)\s]+)\)/gu;
const ISSUE = /^(?<repo>[\w.-]+\/(?<name>[\w.-]+))#(?<number>\d+)$/u;

const toDate = (value: string, where: string): Date => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new TypeError(
      `lib/upstream-reports.ts: ${where} needs a date like 2026-12-29, not "${value}".`
    );
  }

  return date;
};

const toReport = (report: SettledReport | TrackedReport): Report => {
  const {
    issue,
    joined = false,
    opened,
    problem,
    pullRequest = false,
  } = report;

  const { name = "", number, repo = "" } = ISSUE.exec(issue)?.groups ?? {};

  if (!number) {
    throw new Error(
      `lib/upstream-reports.ts: "${issue}" should look like oxc-project/oxc#32349.`
    );
  }

  return {
    closed: "closed" in report ? toDate(report.closed, issue) : null,
    joined,
    number: `#${number}`,
    opened: toDate(opened, issue),
    outcome: "outcome" in report ? report.outcome : null,
    problem,
    project: projectNames.get(repo) ?? name,
    pullRequest,
    status: report.status,
    url: `https://github.com/${repo}/${pullRequest ? "pull" : "issues"}/${number}`,
  };
};

/** What we're still tracking, newest first. */
export const trackedReports: Report[] = tracked
  .map(toReport)
  .toSorted((a, b) => b.opened.getTime() - a.opened.getTime());

/** What's settled, the latest to close first. */
export const settledReports: Report[] = settled
  .map(toReport)
  .toSorted((a, b) => (b.closed?.getTime() ?? 0) - (a.closed?.getTime() ?? 0));

const reports = [...trackedReports, ...settledReports];

const countOf = (...statuses: ReportStatus[]): number =>
  reports.filter((report) => statuses.includes(report.status)).length;

export const upstreamCounts = {
  open: countOf("open"),
  projects: new Set(reports.map((report) => report.project)).size,
  resolved: countOf("fixed", "merged"),
  total: reports.length,
};

export const checkedDate = toDate(upstreamChecked, "upstreamChecked");

/** Splits inline Markdown, which here is only `code` and [links](url). */
export const inlineSegments = (markdown: string): InlineSegment[] => {
  const segments: InlineSegment[] = [];
  let end = 0;

  for (const match of markdown.matchAll(INLINE)) {
    const { code, href, label } = match.groups ?? {};

    segments.push(
      { kind: "text", text: markdown.slice(end, match.index) },
      code === undefined
        ? { href, kind: "link", text: label ?? "" }
        : { kind: "code", text: code }
    );
    end = match.index + match[0].length;
  }

  segments.push({ kind: "text", text: markdown.slice(end) });

  return segments.filter((segment) => segment.text.length > 0);
};
