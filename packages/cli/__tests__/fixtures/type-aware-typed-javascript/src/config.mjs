/**
 * @param {string} text
 */
export const parse = (text) => JSON.parse(text);

/**
 * @param {string | undefined} name
 */
export const greet = (name) => {
  if (name) {
    return `hello ${name}`;
  }

  return "hello";
};
