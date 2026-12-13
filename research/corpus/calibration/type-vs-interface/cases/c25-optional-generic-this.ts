// Optional, generic and this-typed methods.
export interface Hooks {
  onStart?(): void;
  map<T, U>(items: T[], f: (item: T) => U): U[];
  bind(this: Window, selector: string): Element | null;
}

export const hooks: Hooks = {
  bind(selector) {
    return this.document.querySelector(selector);
  },
  map(items, f) {
    return items.map(f);
  },
};

export const doubled: number[] = hooks.map([1, 2], (x) => x * 2);
