import { work } from "./work.ts";

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    throw new AggregateError([error], "Could not load");
  }
};
