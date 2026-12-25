import { work } from "./work.ts";

class LoadError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "LoadError";
  }
}

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    console.log(error);
    throw new LoadError("Could not load");
  }
};
