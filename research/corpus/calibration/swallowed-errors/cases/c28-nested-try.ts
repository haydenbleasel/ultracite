import { work } from "./work.ts";

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    try {
      console.log(error);
    } catch (inner) {
      console.log(inner);
    }
    throw new Error("Could not load");
  }
};
