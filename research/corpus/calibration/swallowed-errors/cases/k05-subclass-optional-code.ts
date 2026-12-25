import { work } from "./work.ts";

class CodedError extends Error {
  readonly code: unknown;

  constructor(message: string, code?: unknown) {
    super(message);
    this.code = code;
  }
}

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    console.log(error);
    throw new CodedError("Could not load");
  }
};
