// Serves the research feed at /research/rss.xml, prerendered at build. Blume
// builds feeds only for its own content types, and research posts are custom
// pages, so this writes RSS 2.0 in the shape of Blume's changelog feed. The
// `research-routes` integration in blume.config.ts mounts it, since pages/
// only routes .astro files, and BlogLayout advertises it in each page's head.
import data from "blume:data";

import {
  RESEARCH_DESCRIPTION,
  RESEARCH_FEED,
  RESEARCH_NAME,
  posts,
} from "../../lib/blog";

export const prerender = true;

const XML_ESCAPES: Record<string, string> = {
  '"': "&quot;",
  "&": "&amp;",
  "'": "&apos;",
  "<": "&lt;",
  ">": "&gt;",
};

const XML_SPECIAL = /["&'<>]/gu;

const escapeXml = (text: string): string =>
  text.replaceAll(XML_SPECIAL, (char) => XML_ESCAPES[char] ?? char);

export const GET = () => {
  const siteUrl = data.config.site ?? "https://www.ultracite.ai";
  const absolute = (path: string): string => new URL(path, siteUrl).href;

  const items = posts.map((post) => {
    const url = escapeXml(absolute(post.href));

    return [
      "  <item>",
      `    <title>${escapeXml(post.title)}</title>`,
      `    <link>${url}</link>`,
      `    <guid isPermaLink="true">${url}</guid>`,
      `    <description>${escapeXml(post.description)}</description>`,
      `    <dc:creator>${escapeXml(post.author.name)}</dc:creator>`,
      ...post.rules.map(
        (rule) => `    <category>${escapeXml(rule)}</category>`
      ),
      `    <pubDate>${post.date.toUTCString()}</pubDate>`,
      "  </item>",
    ].join("\n");
  });

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    "<channel>",
    `  <title>${escapeXml(RESEARCH_NAME)}</title>`,
    `  <link>${escapeXml(absolute("/research"))}</link>`,
    `  <description>${escapeXml(RESEARCH_DESCRIPTION)}</description>`,
    "  <language>en</language>",
    `  <atom:link href="${escapeXml(absolute(RESEARCH_FEED))}" rel="self" type="application/rss+xml" />`,
    ...items,
    "</channel>",
    "</rss>",
    "",
  ].join("\n");

  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
};
