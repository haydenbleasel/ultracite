import { work } from "./work.ts";

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    const original = error;
    throw new Error("Could not load", { cause: original });
  }
};
