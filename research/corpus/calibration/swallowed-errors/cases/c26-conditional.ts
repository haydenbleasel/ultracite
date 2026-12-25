import { work } from "./work.ts";

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    if (error instanceof RangeError) {
      throw new Error("Could not load");
    }
    throw error;
  }
};
