import { workLater } from "./work.ts";

export const attempt = () =>
  workLater().catch(() => {
    // The file is optional.
  });
