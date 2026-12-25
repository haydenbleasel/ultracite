import { work } from "./work.ts";

const args: [string] = ["Could not load"];

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    console.log(error);
    throw new Error(...args);
  }
};
