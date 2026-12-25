import { work } from "./work.ts";

class LoadError extends Error {
  constructor(message: string, _options?: ErrorOptions) {
    super(message);
  }
}

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    throw new LoadError("Could not load", { cause: error });
  }
};
