import { work } from "./work.ts";

class LoadError extends Error {
  constructor(details: { message: string; cause?: unknown }) {
    super(details.message, { cause: details.cause });
  }
}

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    console.log(error);
    throw new LoadError({ message: "Could not load" });
  }
};
