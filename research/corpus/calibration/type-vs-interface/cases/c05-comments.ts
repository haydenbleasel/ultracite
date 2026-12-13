// Comments around and inside the body.
export type Config = /* before the body */ {
  /** The port to listen on. */
  port: number; // trailing comment
  // a comment on its own line
  host?: string;
} /* after the body */;

export const config: Config = { port: 80 };
