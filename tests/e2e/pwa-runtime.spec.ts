import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
test.skip(process.env.QWAEEM_PWA_PROD !== "1", "Run against built production preview");

test("mobile PWA activates and reopens its local workspace offline", async ({ page, context }, testInfo) => {
  await page.goto("/");
  await expect(page.getByTestId("simple-workflow")).toBeVisible();
  await expect.poll(
    () => page.evaluate(() => Boolean(navigator.serviceWorker?.controller)),
    { timeout: 20_000 },
  ).toBe(true);
  // Warm the active worker with a controlled online navigation and requests.
  await page.reload();
  await expect(page.getByTestId("simple-workflow")).toBeVisible();
  await page.waitForLoadState("networkidle");

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId("simple-workflow")).toBeVisible();
  await expect(page.getByRole("button", { name: "استيراد الميزان" })).toBeVisible();
  await expect(page.getByTestId("pwa-status")).toContainText("وضع دون اتصال");
  await page.screenshot({ path: testInfo.outputPath("offline-mobile.png"), fullPage: true });
  await context.setOffline(false);
});
