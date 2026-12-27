export const serve = (
  content: Uint8Array | string | null,
  respond: (body: Uint8Array | string) => void
): void => {
  if (content) {
    respond(content);
  }
};
