import { work } from "./work.ts";

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    console.log(error);
    const fail = (): never => {
      throw new Error("Could not load");
    };
    return fail();
  }
};
