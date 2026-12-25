import { work } from "./work.ts";

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    try {
      work();
    } catch {}
    throw error;
  }
};
