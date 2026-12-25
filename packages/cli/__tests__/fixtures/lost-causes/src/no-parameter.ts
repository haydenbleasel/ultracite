export const parseBody = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("Invalid JSON");
  }
};
