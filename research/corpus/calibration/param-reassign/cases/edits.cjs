// Ways to clear a report. Each group starts with a function the rule reports, at the default or with
// property checks on, and `edits` are versions of it that somebody might write to make the report go
// away. pr-silence.cjs lints and runs every version.
"use strict";

const off = (comment, line) => `  ${comment}\n  ${line}`;
const ESLINT = "// eslint-disable-next-line no-param-reassign";
const BIOME = "// biome-ignore lint/style/noParameterAssign: kept";

module.exports = {
  "three steps": {
    reported: "default",
    args: () => ["  Hello Big World "],
    original: `export function slugify(title: string) {
  title = title.trim();
  title = title.toLowerCase();
  title = title.replaceAll(" ", "-");
  return title;
}`,
    edits: {
      "a let copy": `export function slugify(title: string) {
  let value = title;
  value = value.trim();
  value = value.toLowerCase();
  value = value.replaceAll(" ", "-");
  return value;
}`,
      "a const with a new name for each value": `export function slugify(title: string) {
  const trimmed = title.trim();
  const lower = trimmed.toLowerCase();
  const slug = lower.replaceAll(" ", "-");
  return slug;
}`,
      "one expression": `export function slugify(title: string) {
  return title.trim().toLowerCase().replaceAll(" ", "-");
}`,
      "disable comments (ESLint, Oxlint)": `export function slugify(title: string) {
${off(ESLINT, "title = title.trim();")}
${off(ESLINT, "title = title.toLowerCase();")}
${off(ESLINT, 'title = title.replaceAll(" ", "-");')}
  return title;
}`,
      "disable comments (Biome)": `export function slugify(title: string) {
${off(BIOME, "title = title.trim();")}
${off(BIOME, "title = title.toLowerCase();")}
${off(BIOME, 'title = title.replaceAll(" ", "-");')}
  return title;
}`,
    },
  },
  "a missing value filled in": {
    reported: "default",
    args: () => [undefined],
    original: `export function rowsFor(size?: number) {
  if (size === undefined) {
    size = 20;
  }
  return size * 2;
}`,
    edits: {
      "a let copy": `export function rowsFor(size?: number) {
  let value = size;
  if (value === undefined) {
    value = 20;
  }
  return value * 2;
}`,
      "a const with a new name for each value": `export function rowsFor(size?: number) {
  const rows = size ?? 20;
  return rows * 2;
}`,
      "one expression": `export function rowsFor(size?: number) {
  return (size ?? 20) * 2;
}`,
      "a default in the parameter list": `export function rowsFor(size = 20) {
  return size * 2;
}`,
    },
  },
  "a cursor": {
    reported: "default",
    args: () => ["a---", 4],
    original: `export function withoutDashes(text: string, end: number) {
  while (text[end - 1] === "-") {
    end -= 1;
  }
  return text.slice(0, end);
}`,
    edits: {
      "a let copy": `export function withoutDashes(text: string, end: number) {
  let last = end;
  while (text[last - 1] === "-") {
    last -= 1;
  }
  return text.slice(0, last);
}`,
      "one expression": `export function withoutDashes(text: string, end: number) {
  return text.slice(0, end).replace(/-+$/u, "");
}`,
    },
  },
  "a property filled in": {
    reported: "props",
    args: () => [{ url: "/" }],
    original: `interface Options {
  retries?: number;
  url: string;
}
export function prepare(options: Options) {
  options.retries ??= 3;
  return options;
}`,
    edits: {
      "another name for the same object": `interface Options {
  retries?: number;
  url: string;
}
export function prepare(options: Options) {
  const target = options;
  target.retries ??= 3;
  return target;
}`,
      "Object.assign": `interface Options {
  retries?: number;
  url: string;
}
export function prepare(options: Options) {
  Object.assign(options, { retries: options.retries ?? 3 });
  return options;
}`,
      "a name on Airbnb's list": `interface Options {
  retries?: number;
  url: string;
}
export function prepare(context: Options) {
  context.retries ??= 3;
  return context;
}`,
      "a copy under the same name": `interface Options {
  retries?: number;
  url: string;
}
export function prepare(options: Options) {
  options = { ...options };
  options.retries ??= 3;
  return options;
}`,
      "a copy": `interface Options {
  retries?: number;
  url: string;
}
export function prepare(options: Options) {
  return { ...options, retries: options.retries ?? 3 };
}`,
      "a disable comment (ESLint, Oxlint)": `interface Options {
  retries?: number;
  url: string;
}
export function prepare(options: Options) {
${off(ESLINT, "options.retries ??= 3;")}
  return options;
}`,
      "a disable comment (Biome)": `interface Options {
  retries?: number;
  url: string;
}
export function prepare(options: Options) {
${off(BIOME, "options.retries ??= 3;")}
  return options;
}`,
    },
  },
  "a nested property": {
    reported: "props",
    args: () => [{ flags: { beta: false } }],
    original: `interface Config {
  flags: { beta: boolean };
}
export function enableBeta(config: Config) {
  config.flags.beta = true;
  return config;
}`,
    edits: {
      "a copy one level deep": `interface Config {
  flags: { beta: boolean };
}
export function enableBeta(config: Config) {
  const next = { ...config };
  next.flags.beta = true;
  return next;
}`,
      "another name for the inner object": `interface Config {
  flags: { beta: boolean };
}
export function enableBeta(config: Config) {
  const { flags } = config;
  flags.beta = true;
  return config;
}`,
      "a copy of every level": `interface Config {
  flags: { beta: boolean };
}
export function enableBeta(config: Config) {
  return { ...config, flags: { ...config.flags, beta: true } };
}`,
      "a structured clone": `interface Config {
  flags: { beta: boolean };
}
export function enableBeta(config: Config) {
  const next = structuredClone(config);
  next.flags.beta = true;
  return next;
}`,
    },
  },
  "an item added": {
    reported: "props",
    args: () => [{ tags: ["a"] }, "b"],
    original: `interface Post {
  tags: string[];
}
export function addTag(post: Post, tag: string) {
  post.tags = [...post.tags, tag];
  return post;
}`,
    edits: {
      push: `interface Post {
  tags: string[];
}
export function addTag(post: Post, tag: string) {
  post.tags.push(tag);
  return post;
}`,
      "a copy": `interface Post {
  tags: string[];
}
export function addTag(post: Post, tag: string) {
  return { ...post, tags: [...post.tags, tag] };
}`,
    },
  },
};
