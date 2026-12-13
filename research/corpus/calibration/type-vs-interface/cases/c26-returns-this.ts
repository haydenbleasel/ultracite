// A method that returns `this`, for chaining.
export interface Builder {
  add(part: string): this;
  build(): string;
}

export class Parts implements Builder {
  private parts: string[] = [];
  add(part: string): this {
    this.parts.push(part);
    return this;
  }
  build(): string {
    return this.parts.join("");
  }
}

export const built: string = new Parts().add("a").add("b").build();
