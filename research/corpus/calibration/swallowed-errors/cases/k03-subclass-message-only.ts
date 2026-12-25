import { work } from "./work.ts";

class LoadError extends Error {
  constructor(message: string) {
    super(message);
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
