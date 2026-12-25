import { work } from "./work.ts";

export const attempt = () => {
  try {
    return work();
  } catch {
    // The file is optional.
  }
};
