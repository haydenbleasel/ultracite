import { work } from "./work.ts";

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    throw new Error("Could not load", { cause: (error as Error).message });
  }
};
