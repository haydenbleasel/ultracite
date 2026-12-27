export const messageOf = (
  issue: { message?: string },
  errorMessage: string
): string => issue.message || errorMessage;
