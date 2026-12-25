import { work } from "./work.ts";

export const attempt = () => {
  let failed = false;
  try {
    work();
  } catch (error) {
    console.log(error);
    failed = true;
  }
  if (failed) {
    throw new Error("Could not load");
  }
  return null;
};
