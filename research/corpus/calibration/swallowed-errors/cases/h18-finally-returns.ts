import { work } from "./work.ts";

export const attempt = () => {
  try {
    return work();
  } finally {
    return null;
  }
};
