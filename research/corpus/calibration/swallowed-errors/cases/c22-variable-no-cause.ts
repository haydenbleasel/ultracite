import { work } from "./work.ts";

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    console.log(error);
    const wrapped = new Error("Could not load");
    throw wrapped;
  }
};
