import { work } from "./work.ts";

const wrap = (_error: unknown) => new Error("Could not load");

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    throw wrap(error);
  }
};
