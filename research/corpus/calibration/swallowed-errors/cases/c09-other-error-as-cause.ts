import { work } from "./work.ts";

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    console.log(error);
    throw new Error("Could not load", { cause: new Error("Something else") });
  }
};
