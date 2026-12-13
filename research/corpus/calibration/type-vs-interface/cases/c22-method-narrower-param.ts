// A method signature, and an object whose method takes a narrower parameter. Methods are checked
// bivariantly, so this compiles; as a function-typed property, under strictFunctionTypes, it doesn't.
// The call below passes a KeyboardEvent to a function that reads MouseEvent's clientX.
export interface Listener {
  handle(event: Event): void;
}

export const listener: Listener = {
  handle(event: MouseEvent) {
    console.log(event.clientX.toFixed(0));
  },
};

listener.handle(new KeyboardEvent("keydown"));
