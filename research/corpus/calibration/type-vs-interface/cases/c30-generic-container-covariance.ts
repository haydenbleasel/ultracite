// A generic container with a method that takes T. Method bivariance keeps Box<Dog> assignable to
// Box<Animal>, the same way Array<Dog> is assignable to Array<Animal>.
interface Animal {
  name: string;
}
interface Dog extends Animal {
  bark(): void;
}

export interface Box<T> {
  get(): T;
  set(value: T): void;
}

const dogBox: Box<Dog> = {
  get: () => ({ bark: () => undefined, name: "Rex" }),
  set: (dog) => dog.bark(),
};

export const animalBox: Box<Animal> = dogBox;
animalBox.set({ name: "Tom" });
