// Stub: the two React types the copied file names.
declare namespace React {
  interface KeyboardEvent {
    altKey: boolean;
    code: string;
    ctrlKey: boolean;
    key: string;
    metaKey: boolean;
    preventDefault(): void;
    shiftKey: boolean;
    stopPropagation(): void;
  }
  type SetStateAction<S> = S | ((prevState: S) => S);
}
