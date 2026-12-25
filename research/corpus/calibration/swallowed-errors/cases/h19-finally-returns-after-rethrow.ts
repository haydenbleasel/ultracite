import { work } from "./work.ts";

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    console.log(error);
    throw error;
  } finally {
    return null;
  }
};
