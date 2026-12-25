import { work } from "./work.ts";

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    console.log(error);
    return Promise.reject(new Error("Could not load"));
  }
};
