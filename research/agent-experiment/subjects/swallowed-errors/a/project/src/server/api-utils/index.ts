// From vercel/next.js, packages/next/src/server/api-utils/index.ts (MIT, see LICENSE).

import type { NextApiResponse } from "../../types";

/**
 * Custom error class
 */
export class ApiError extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

/**
 * Sends error in `response`
 * @param res response object
 * @param statusCode of response
 * @param message of response
 */
export function sendError(
  res: NextApiResponse,
  statusCode: number,
  message: string
): void {
  res.statusCode = statusCode;
  res.statusMessage = message;
  res.end(message);
}
