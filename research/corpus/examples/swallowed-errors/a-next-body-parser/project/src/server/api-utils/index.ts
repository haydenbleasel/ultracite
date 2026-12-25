// Copied from vercel/next.js packages/next/src/server/api-utils/index.ts at commit d8bfc3c994670c367e6e31853b78f42e8b7fba85
// (MIT; LICENSE in this folder): https://github.com/vercel/next.js/blob/d8bfc3c994670c367e6e31853b78f42e8b7fba85/packages/next/src/server/api-utils/index.ts#L173
// Cut to the ApiError class and sendError (lines 173 to 199), with the one import they need; those lines are unchanged.

import type { NextApiResponse } from '../../types'

/**
 * Custom error class
 */
export class ApiError extends Error {
  readonly statusCode: number

  constructor(statusCode: number, message: string) {
    super(message)
    this.statusCode = statusCode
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
  res.statusCode = statusCode
  res.statusMessage = message
  res.end(message)
}
