// An alias in `declare global` that happens to share its name with a DOM interface (Plugin, the
// type of navigator.plugins entries). As an alias it is a duplicate identifier; as an interface it
// merges with the DOM's Plugin.
declare global {
  type Plugin = { name: string; setup(): void };
}

export const plugin: Plugin = {
  name: "p",
  setup() {
    return undefined;
  },
};
