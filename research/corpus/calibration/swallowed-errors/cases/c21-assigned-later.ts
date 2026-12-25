import { work } from "./work.ts";

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    const wrapped = new Error("Could not load");
    wrapped.cause = error;
    throw wrapped;
  }
};
