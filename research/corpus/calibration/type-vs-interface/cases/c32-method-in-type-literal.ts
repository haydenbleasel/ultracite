// A method in an object alias: both rules report it.
export type Api = {
  get(id: string): Promise<string>;
};

export const api: Api = {
  get: async (id) => id,
};
