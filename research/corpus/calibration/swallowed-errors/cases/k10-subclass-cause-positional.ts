import { work } from "./work.ts";

class LoadError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, { cause });
  }
}

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    throw new LoadError("Could not load", error);
  }
};
