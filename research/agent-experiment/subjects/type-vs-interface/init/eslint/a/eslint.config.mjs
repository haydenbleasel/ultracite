import core from "ultracite/eslint/core";
import react from "ultracite/eslint/react";
import playwright from "ultracite/eslint/playwright";
import storybook from "ultracite/eslint/storybook";

export default [
  ...core,
  ...react,
  ...playwright,
  ...storybook,
];
