// A pattern with two spaces, held in a constant. sonarjs/no-regex-spaces
// throws on this shape, which drops every JS plugin report for the file.
const twoSpaces = "a  b";

export const spaced = new RegExp(twoSpaces, "u");

// A report from another SonarJS regex rule, to show the plugins still run.
export const doubled = /[aa]/u;
