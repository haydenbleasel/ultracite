import { workLater } from "./work.ts";

export const attempt = () =>
  workLater().catch((error) => {
    console.log(error);
    throw new Error("Could not load");
  });
