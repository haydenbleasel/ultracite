// A method whose implementation takes a wider parameter: fine either way.
export interface Parser {
  parse(input: string): number;
}

export const parser: Parser = {
  parse(input: string | number) {
    return Number(input);
  },
};
