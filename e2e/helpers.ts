import { expect, type Page } from "@playwright/test";

export const DEMO_EMAIL = "demo@agent-ops.local";
export const DEMO_PASSWORD = "demo-password-2027";

export const loginAsDemo = async (page: Page): Promise<void> => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(DEMO_EMAIL);
  await page.getByLabel("Password").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page).toHaveURL(/\/w\/demo(\/)?$/);
};

export const openWorkspacePage = async (
  page: Page,
  path: string,
): Promise<void> => {
  await page.goto(`/w/demo${path}`);
  await expect(page).not.toHaveURL(/\/login/);
};
