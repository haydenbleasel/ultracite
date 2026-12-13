// Overloads split across two declarations of one interface, which merge.
export interface Emitter {
  on(event: "open", listener: () => void): void;
}

export interface Emitter {
  on(event: "message", listener: (data: string) => void): void;
}

declare const emitter: Emitter;
emitter.on("open", () => undefined);
emitter.on("message", (data) => data.toUpperCase());
