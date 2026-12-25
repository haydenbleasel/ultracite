import { workLater } from "./work.ts";

const noop = () => undefined;

export const attempt = () => workLater().catch(noop);
