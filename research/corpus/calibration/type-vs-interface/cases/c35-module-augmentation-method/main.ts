import "./matchers";
import { expect } from "./lib";

export const check = (): void => {
  expect(2).toBe(2);
  expect(2).toBeEven();
};
