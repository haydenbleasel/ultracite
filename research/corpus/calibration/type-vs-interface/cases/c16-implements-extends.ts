// An alias that an interface extends and a class implements.
export type Named = { name: string };

export interface Person extends Named {
  age: number;
}

export class Pet implements Named {
  name = "Rex";
}

export const p: Person = { age: 3, name: "Ada" };
