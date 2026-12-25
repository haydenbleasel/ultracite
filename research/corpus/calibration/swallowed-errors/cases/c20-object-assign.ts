import { work } from "./work.ts";

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    throw Object.assign(new Error("Could not load"), { cause: error });
  }
};
