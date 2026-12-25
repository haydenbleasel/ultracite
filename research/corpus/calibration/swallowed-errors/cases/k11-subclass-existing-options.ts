import { work } from "./work.ts";

class HttpError extends Error {
  readonly status: number;

  constructor(message: string, options: ErrorOptions & { status: number }) {
    super(message, options);
    this.status = options.status;
  }
}

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    console.log(error);
    throw new HttpError("Could not load", { status: 502 });
  }
};
