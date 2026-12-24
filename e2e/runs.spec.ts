import { expect, test } from "@playwright/test";

import { loginAsDemo } from "./helpers";

test("login, open a run from the runs list and inspect a tool call JSON payload", async ({
  page,
}) => {
  await loginAsDemo(page);

  await page.getByRole("link", { name: "Runs" }).first().click();
  await expect(page).toHaveURL(/\/w\/demo\/runs(\?|$)/);
  await expect(page.getByRole("heading", { name: "Runs" })).toBeVisible();

  const runLink = page.getByRole("link", { name: /seed-ticket-1042/i }).first();
  await expect(runLink).toBeVisible();
  await runLink.click();

  await expect(page).toHaveURL(/\/w\/demo\/runs\/[0-9a-f-]+(\?|$)/);
  await expect(
    page.getByRole("heading", { name: "seed-ticket-1042" }),
  ).toBeVisible();
  await expect(page.getByText("lookup_order").first()).toBeVisible();

  const toolCallCard = page.getByTestId("event-tool_call").first();
  await toolCallCard.locator("summary", { hasText: "Payload JSON" }).click();
  await expect(toolCallCard.locator("pre")).toContainText(
    '"orderId": "ORD-1042"',
  );
  await expect(toolCallCard.locator("pre")).toBeVisible();
});
