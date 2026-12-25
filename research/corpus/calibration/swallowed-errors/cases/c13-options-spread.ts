import { work } from "./work.ts";

const options: ErrorOptions = {};

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    console.log(error);
    throw new Error("Could not load", { ...options });
  }
};
