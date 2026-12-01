import { expect, test } from "@playwright/test";

// Smoke path: real pages, no PageSpeed call and no sign-in.

test("home rejects a non-public address without leaving the page", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Website URL").fill("localhost");
  await page.getByRole("button", { name: "Analyze website" }).click();

  // Filtered by text: Next.js also renders a (normally empty) route-announcer alert.
  await expect(page.getByRole("alert").filter({ hasText: "Enter a public website address" })).toBeVisible();
  await expect(page.locator("#website-url")).toHaveAttribute("aria-invalid", "true");
  await expect(page).toHaveURL("/");
});

test.describe("mobile menu", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("opens, then closes when a link is chosen", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    const close = page.getByRole("button", { name: "Close menu" });
    await expect(close).toHaveAttribute("aria-expanded", "true");

    // The panel the button controls; the inline Features link is hidden at this width.
    const panelId = await close.getAttribute("aria-controls");
    await page.locator(`[id="${panelId}"]`).getByRole("link", { name: "Features" }).click();

    await expect(page).toHaveURL(/#features$/);
    await expect(page.getByRole("button", { name: "Open menu" })).toHaveAttribute("aria-expanded", "false");
  });
});
