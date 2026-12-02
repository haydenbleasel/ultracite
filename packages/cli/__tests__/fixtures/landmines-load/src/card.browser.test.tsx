import { expect, test } from "vitest";
import { renderHook } from "vitest-browser-react";

import { Card } from "./card.tsx";
import { settings } from "./settings.ts";

test("renders the card", async () => {
  const hook = renderHook(() => Card());

  await expect.poll(() => settings.rate).toBe(2);

  expect(hook.result.current).toBeDefined();
  expect(document.querySelector("div")).toHaveClass("opacity-50");
  expect(await navigator.clipboard.readText()).toBe("card");
});
