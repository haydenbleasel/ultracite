// From vercel/next.js, packages/next/src/lib/is-error.ts (MIT, see LICENSE).

// We allow some additional attached properties for Next.js errors
export interface NextError extends Error {
  cancelled?: boolean;
  code?: string | number;
  digest?: string;
  page?: string;
  type?: string;
}

/**
 * Checks whether the given value is a NextError.
 * This can be used to print a more detailed error message with properties like `code` & `digest`.
 */
export default function isError(err: unknown): err is NextError {
  return (
    typeof err === "object" && err !== null && "name" in err && "message" in err
  );
}
