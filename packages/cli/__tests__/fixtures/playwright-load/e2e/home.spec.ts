import { expect, test } from "@playwright/test";

test.describe("home", () => {
  test("shows the heading", async ({ page }) => {
    await page.goto("/");
    await page.waitForTimeout(1000);
    await expect(page.getByRole("heading")).toBeVisible();
  });
});
