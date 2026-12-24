import { chromium } from "@playwright/test";

const baseUrl = process.env.SCREENSHOT_BASE_URL ?? "http://localhost:3100";
const email = process.env.SEED_DEMO_EMAIL ?? "demo@agent-ops.local";
const password = process.env.SEED_DEMO_PASSWORD ?? "demo-password-2027";

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 920 },
});
await page.goto(`${baseUrl}/login`);
await page.getByLabel("Email").fill(email);
await page.getByLabel("Password").fill(password);
await page.getByRole("button", { name: "Sign In" }).click();
await page.waitForURL(/\/w\/demo(\/)?$/);
console.log("login ok");

await page.getByRole("link", { name: "Runs" }).first().click();
await page.waitForURL(/\/w\/demo\/runs(\?|$)/);
console.log("runs ok");
await page
  .getByRole("link", { name: /seed-ticket-1042/i })
  .first()
  .click();
await page.waitForURL(/\/w\/demo\/runs\/[0-9a-f-]+(\?|$)/);
console.log("run detail ok");
await page
  .getByTestId("event-tool_call")
  .first()
  .locator("summary", { hasText: "Payload JSON" })
  .click();
await page.screenshot({
  path: "docs/screenshots/runs-timeline.png",
  fullPage: true,
});

await page.getByRole("link", { name: "Evals" }).first().click();
await page.waitForURL(/\/w\/demo\/evals(\?|$)/);
console.log("evals ok");
await page.getByRole("link", { name: "Support reply quality" }).click();
await page.waitForURL(/\/w\/demo\/evals\/[0-9a-f-]+(\?|$)/);
console.log("suite ok");
await page.getByRole("link", { name: "View", exact: true }).first().click();
await page.waitForTimeout(1500);
console.log("after view url:", page.url());
await page.screenshot({
  path: "docs/screenshots/eval-regression.png",
  fullPage: true,
});

console.log("Screenshots saved to docs/screenshots/");
await browser.close();
