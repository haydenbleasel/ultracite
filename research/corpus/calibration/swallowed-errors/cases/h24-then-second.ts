import { workLater } from "./work.ts";

export const attempt = () =>
  workLater().then(
    (value) => value,
    () => {}
  );
