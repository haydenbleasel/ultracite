/** The line ending `text` uses: CRLF when it has one, LF otherwise. */
export const eolOf = (text: string): "\n" | "\r\n" =>
  text.includes("\r\n") ? "\r\n" : "\n";

/** `text` with the line endings of `original`, the file it is written to. */
export const withLineEndingsOf = (text: string, original: string): string =>
  eolOf(original) === "\n" ? text : text.replaceAll(/\r?\n/gu, "\r\n");
