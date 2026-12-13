import { test, expect } from "@playwright/test";
import { readdirSync } from "node:fs";
import { resolve } from "node:path";

const origin = "https://pilot.test";
const post =
  "/post/" +
  readdirSync("dist/post")
    .find((name) => name.endsWith(".html"))
    .slice(0, -5);
test.beforeEach(async ({ page }) => {
  // Exercise the real static output in a secure context without network or third-party frames.
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    let path = url.pathname;
    if (path === "/") path = "/index.html";
    if (!path.includes(".")) path += ".html";
    return route.fulfill({ path: resolve("dist", "." + path) });
  });
  await page.goto(origin + post);
  await page.waitForSelector("astro-island:not([ssr]) header");
});
test("theme persists and tracks system changes", async ({ page }) => {
  const root = page.locator("html");
  await page.emulateMedia({ colorScheme: "light" });
  const button = page.getByRole("button", { name: "Αλλαγή θέματος" });
  await button.focus();
  await page.keyboard.press("Enter");
  await page.getByText("Σκοτεινό", { exact: true }).click();
  await expect(root).toHaveClass(/dark/);
  await page.reload();
  await expect(root).toHaveClass(/dark/);
  await button.click();
  await page.getByText("Αυτόματο", { exact: true }).click();
  await expect(root).not.toHaveClass(/dark/);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(root).toHaveClass(/dark/);
});
test("mobile menu opens and closes from keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const menu = page.getByRole("button", { name: "Κατηγορίες" });
  await menu.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
test("copy link success and permission denial", async ({ page }) => {
  await page.evaluate(() => {
    navigator.clipboard.writeText = async (value) => {
      window.copied = value;
    };
  });
  const button = page
    .getByRole("button", { name: "Αντιγραφή συνδέσμου" })
    .first();
  await button.click();
  await expect(page.getByText("Αντιγράφηκε!")).toBeVisible();
  expect(await page.evaluate(() => window.copied)).toBe(
    "https://jogobonito.gr" + post,
  );
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => {
      throw new Error("Denied");
    };
  });
  await button.click();
  await expect(
    page.getByText("Αντιγράψτε τον σύνδεσμο χειροκίνητα"),
  ).toBeVisible();
});

test("the desktop menu exposes secondary tags", async ({ page }) => {
  const menu = page.getByRole("button", { name: "Περισσότερα" });
  await menu.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("link", { name: "Αγγλία", exact: true }).first(),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
});
