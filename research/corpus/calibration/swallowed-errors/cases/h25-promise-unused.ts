import { workLater } from "./work.ts";

export const attempt = () => workLater().catch((error) => null);
