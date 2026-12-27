export const attribute = (opt: { maxAge?: number }): string => {
  if (opt.maxAge && opt.maxAge >= 0) {
    return `; Max-Age=${Math.floor(opt.maxAge)}`;
  }
  return "";
};
