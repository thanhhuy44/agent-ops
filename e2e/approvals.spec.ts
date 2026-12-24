import { expect, test } from "@playwright/test";

import { loginAsDemo } from "./helpers";

test("approve a pending tool call with a reason and see it in history", async ({
  page,
}) => {
  await loginAsDemo(page);

  await page
    .getByRole("link", { name: /Approvals/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/w\/demo\/approvals(\?|$)/);
  await expect(page.getByRole("heading", { name: "Approvals" })).toBeVisible();

  const approveButtons = page.getByRole("button", { name: "Approve" });
  await expect(approveButtons.first()).toBeVisible();
  await approveButtons.first().click();

  const dialog = page.getByRole("dialog", { name: "Approve tool call" });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel(/reason/i).fill("Approved during e2e");
  await dialog.getByRole("button", { name: "Approve" }).click();
  await expect(dialog).not.toBeVisible();

  await page.getByRole("tab", { name: "History" }).click();
  await expect(page).toHaveURL(/tab=history/);
  await expect(page.getByText("Approved during e2e")).toBeVisible();
  await expect(page.getByText("Approved").first()).toBeVisible();
});
