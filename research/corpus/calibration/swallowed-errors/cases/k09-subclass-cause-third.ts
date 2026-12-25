import { work } from "./work.ts";

class ApiError extends Error {
  constructor(status: number, message: string, options?: ErrorOptions) {
    super(`${status} ${message}`, options);
  }
}

export const attempt = () => {
  try {
    return work();
  } catch (error) {
    throw new ApiError(400, "Invalid body", { cause: error });
  }
};
