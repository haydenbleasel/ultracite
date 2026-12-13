// Both rules in one declaration: an alias with a method, in `declare global`.
declare global {
  type AppPlugin = { name: string; setup(api: { register(id: string): void }): void };
}

export const plugin: AppPlugin = {
  name: "p",
  setup(api) {
    api.register("x");
  },
};
