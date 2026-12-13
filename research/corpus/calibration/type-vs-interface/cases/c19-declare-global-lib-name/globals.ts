// An alias in `declare global` with the name of a DOM interface. As an alias this is a duplicate
// identifier; as an interface it merges with the DOM's Element and adds a required member to every
// element.
declare global {
  type Element = { dataTestId: string };
}

export {};
