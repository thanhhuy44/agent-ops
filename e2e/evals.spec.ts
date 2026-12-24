import { expect, test } from "@playwright/test";

import { loginAsDemo } from "./helpers";

test("seeded regression badge stays visible while a fresh eval matches the baseline", async ({
  page,
}) => {
  await loginAsDemo(page);

  await page.getByRole("link", { name: "Evals" }).first().click();
  await expect(page).toHaveURL(/\/w\/demo\/evals(\?|$)/);
  await page.getByRole("link", { name: "Support reply quality" }).click();
  await expect(page).toHaveURL(/\/w\/demo\/evals\/[0-9a-f-]+(\?|$)/);

  await expect(page.getByText("-25.0pp")).toBeVisible();
  await expect(page.getByText("Regression").first()).toBeVisible();
  await expect(page.getByText("3/4 (75%)")).toBeVisible();

  await page.getByRole("button", { name: "Run evaluation" }).click();
  await expect(page.getByRole("button", { name: "Running..." })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Run evaluation" }),
  ).toBeVisible({
    timeout: 20_000,
  });

  const history = page
    .locator("section", { hasText: "Runs history" })
    .locator("tbody tr")
    .first();
  await expect(history).toContainText("4/4 (100%)");
  await expect(history).toContainText("0.0pp");
  await expect(history).toContainText("Matches baseline");
  await expect(history).not.toContainText("Regression");

  await expect(page.getByText("-25.0pp")).toBeVisible();
  await expect(page.getByText("Regression").first()).toBeVisible();
});
