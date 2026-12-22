/**
 * A problem with the user's setup rather than a bug: reported as a plain
 * message, with no stack trace to wade through.
 */
export class UltraciteSetupError extends Error {
  override readonly name = "UltraciteSetupError";
}
