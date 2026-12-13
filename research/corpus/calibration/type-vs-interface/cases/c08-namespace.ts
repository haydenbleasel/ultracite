// An alias inside a namespace.
export namespace Shapes {
  export type Circle = { radius: number };
}

export const c: Shapes.Circle = { radius: 1 };
