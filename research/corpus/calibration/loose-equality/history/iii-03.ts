export const paramsOf = (page: { pageParam: any }): { cursor?: unknown } => ({
  ...(page.pageParam ? { cursor: page.pageParam } : {}),
});
