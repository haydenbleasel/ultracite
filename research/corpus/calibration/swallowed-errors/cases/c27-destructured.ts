import { work } from "./work.ts";

export const attempt = () => {
  try {
    return work();
  } catch ({ message }: any) {
    throw new Error(`Could not load: ${message}`);
  }
};
