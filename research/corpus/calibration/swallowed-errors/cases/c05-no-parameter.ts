import { work } from "./work.ts";

export const attempt = () => {
  try {
    return work();
  } catch {
    throw new Error("Could not load");
  }
};
