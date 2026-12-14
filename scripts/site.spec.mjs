import { test, expect } from "@playwright/test";
import { gzipSync } from "node:zlib";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const origin = "https://jogobonito.test";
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
});
test("theme persists and tracks system changes", async ({ page }) => {
  const root = page.locator("html");
  await page.emulateMedia({ colorScheme: "light" });
  const button = page.getByRole("button", { name: "Αλλαγή θέματος" });
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Αυτόματο" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByText("Σκοτεινό", { exact: true }).click();
  await expect(root).toHaveClass(/dark/);
  await page.reload();
  await expect(root).toHaveClass(/dark/);
  await button.click();
  await expect(page.getByRole("button", { name: "Σκοτεινό" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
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
    "https://www.jogobonito.gr" + post,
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

test("404 links back to a single homepage hero and unique articles", async ({
  page,
}) => {
  await page.goto(origin + "/404");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("404");
  await page.locator("main a").click();
  await expect(page).toHaveURL(origin + "/");
  const articles = page.locator('main a[href^="/post/"]');
  const links = await articles.evaluateAll((items) =>
    items.map((a) => a.pathname),
  );
  expect(links.length).toBe(Math.min(10, readdirSync("dist/post").length));
  expect(new Set(links).size).toBe(links.length);
  await expect(page.locator("main article").first()).toHaveClass(/relative/);
  await articles.first().click();
  await expect(page).toHaveURL(origin + links[0]);
});

test("article sharing uses the public canonical URL even on preview", async ({
  page,
}) => {
  const canonical = "https://www.jogobonito.gr" + post;
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    canonical,
  );
  const title = await page.locator("main h1").innerText();
  for (const [provider, key] of [
    ["Facebook", "u"],
    ["X", "url"],
  ]) {
    const links = page.getByRole("link", {
      name: "Κοινοποίηση στο " + provider,
    });
    await expect(links).toHaveCount(2);
    for (const a of await links.all()) {
      const url = new URL(await a.getAttribute("href"));
      expect(url.searchParams.get(key)).toBe(canonical);
      if (provider === "X") expect(url.searchParams.get("text")).toBe(title);
      await expect(a).toHaveAttribute("rel", /noopener/);
    }
  }
});

test("mobile navigation reaches a tag and an article after refresh", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Κατηγορίες" }).click();
  await page.getByRole("dialog").locator('a[href="/tag/podosfairo/1"]').click();
  await expect(page).toHaveURL(origin + "/tag/podosfairo/1");
  await page.reload();
  await expect(page.locator("main h1")).toHaveText("Ποδόσφαιρο");
  const article = page.locator('main a[href^="/post/"]').first();
  const href = await article.getAttribute("href");
  await article.click();
  await page.reload();
  await expect(page).toHaveURL(origin + href);
  await expect(page.locator("main article h1")).toBeVisible();
  await page.locator('header a[href="/"]').first().click();
  await expect(page).toHaveURL(origin + "/");
});

test("tables, covers and embeds fit narrow pages in both themes", async ({
  page,
}) => {
  const article = "arsenal-oi-invincibles-toy-bengker-paramenoyn-monadikoi";
  for (const [width, height, colorScheme] of [
    [320, 720, "light"],
    [390, 844, "dark"],
    [1366, 900, "light"],
  ]) {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme });
    await page.goto(origin + "/post/" + article);
    await page.evaluate(() => document.fonts.ready);
    const layout = await page.evaluate(() => {
      const body = document.querySelector(".prose");
      return {
        theme: document.documentElement.classList.contains("dark"),
        overflow: document.documentElement.scrollWidth - innerWidth,
        topPadding: getComputedStyle(document.querySelector("main")).paddingTop,
        cellHeight: body.querySelector("td").offsetHeight,
        fits: [...body.querySelectorAll(".table-scroll,iframe,img")].every(
          (e) => e.offsetWidth <= body.offsetWidth,
        ),
        tables: body.querySelectorAll(".table-scroll table").length,
      };
    });
    expect(layout).toMatchObject({
      theme: colorScheme === "dark",
      overflow: 0,
      topPadding: "24px",
      fits: true,
      tables: 2,
    });
    if (width === 1366) expect(layout.cellHeight).toBe(76);
  }
});

test("search matches Greek names without accents", async ({ page }) => {
  await page.getByRole("button", { name: "Αναζήτηση" }).click();
  await page.getByRole("searchbox").fill("σοκρατες");
  await page
    .getByRole("dialog")
    .getByRole("link", { name: /Κορίνθιανς και/ })
    .click();
  await expect(page.locator("main h1")).toContainText("Σόκρατες");
});

test("fuzzy archive search finds a misspelled Greek name", async ({ page }) => {
  await page.getByRole("button", { name: "Αναζήτηση" }).click();
  await page.getByRole("searchbox").fill("σοκρταες");
  await expect(
    page.getByRole("dialog").getByRole("link", { name: /Κορίνθιανς και/ }),
  ).toBeVisible();
});

test("clearing archive search returns focus to the input", async ({ page }) => {
  await page.getByRole("button", { name: "Αναζήτηση" }).click();
  const field = page.getByRole("searchbox");
  await field.fill("σοκρα");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Εκκαθάριση αναζήτησης" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("");
});

test("mobile menu filters topics, marks the active section and resets on close", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto(origin + "/tag/podosfairo/1");
  const trigger = page.getByRole("button", { name: "Κατηγορίες" });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  const current = dialog.getByRole("link", { name: "Ποδόσφαιρο" });
  await expect(current).toHaveAttribute("aria-current", "location");
  await expect(current).toHaveCSS("border-left-width", "4px");
  const filter = dialog.getByRole("searchbox");
  await expect(filter).not.toBeFocused();
  await dialog
    .getByRole("link", { name: "Instagram" })
    .scrollIntoViewIfNeeded();
  await expect(filter).toBeInViewport();
  await filter.fill("σοκρταες");
  const topic = dialog.getByRole("link", { name: "Σόκρατες" });
  await expect(topic).toBeInViewport();
  await filter.fill("xxxxxx");
  await expect(dialog.getByRole("status")).toContainText("Δεν βρέθηκαν");
  await expect(
    dialog.getByRole("button", { name: /Αναζήτηση άρθρων για/ }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Κλείσιμο" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(filter).toHaveValue("");
  await dialog.getByRole("button", { name: /Δες όλα/ }).click();
  await topic.click();
  await expect(page.locator("main h1")).toHaveText("Σόκρατες");
});

test("initial first-party JavaScript stays within 15 KiB gzipped", async ({
  page,
}) => {
  const scripts = new Set();
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin === origin && request.resourceType() === "script")
      scripts.add(url.pathname);
  });
  for (const route of ["/", post]) {
    scripts.clear();
    await page.goto(origin + route);
    const inline = await page.locator("script:not([src])").allTextContents();
    const externalBytes = [...scripts].reduce(
      (sum, path) =>
        sum + gzipSync(readFileSync(resolve("dist", "." + path))).length,
      0,
    );
    const total = externalBytes + gzipSync(inline.join("\n")).length;
    console.log(
      route,
      externalBytes,
      "external bytes,",
      total,
      "total gzipped bytes",
    );
    expect(total).toBeLessThanOrEqual(15 * 1024);
    await expect(page.locator("astro-island")).toHaveCount(0);
  }
});

test("desktop topics support hover and keyboard navigation", async ({
  page,
}) => {
  const trigger = page.getByRole("button", { name: "Περισσότερα" });
  const link = page.locator("#topics").getByRole("link").first();
  await trigger.hover();
  await expect(link).toBeVisible();
  await link.hover();
  await page.mouse.move(0, 500);
  await expect(link).toBeHidden();
  await trigger.focus();
  await page.keyboard.press("ArrowDown");
  await expect(link).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(link).toBeHidden();
});

test("archive search retries on failure and returns focus after Escape", async ({
  page,
}) => {
  const trigger = page.getByRole("button", { name: "Αναζήτηση" });
  await page.route("**/search.json", (route) => route.abort(), { times: 1 });
  await trigger.click();
  await expect(page.getByRole("searchbox")).toBeFocused();
  await page.getByRole("button", { name: "Δοκιμάστε ξανά" }).click();
  await expect(
    page.getByRole("dialog").getByRole("link").first(),
  ).toBeVisible();
  await page.getByRole("searchbox").fill("σοκρα");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(trigger).toBeFocused();
});

test("X embeds keep a fallback link offline and sync with theme changes when loaded", async ({
  page,
}) => {
  const slug =
    "/post/faoyler-kai-ooyen-oi-neoteroi-poy-eftasan-ta-100-gkol-stin-premier-ligk";
  await page.goto(origin + slug);
  const figure = page.locator("figure[data-x-embed='1244957809105666048']");
  const fallback = figure.locator(":scope > a");
  await expect(fallback).toBeVisible();
  await expect(fallback).toHaveAttribute(
    "href",
    "https://x.com/OptaJoe/status/1244957809105666048",
  );

  await page.route("https://platform.twitter.com/widgets.js", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `
        window.twttr = {
          widgets: {
            createTweet: async (id, container, options) => {
              const card = document.createElement("div");
              card.dataset.mockTweet = id;
              card.dataset.theme = options.theme;
              card.dataset.lang = options.lang;
              container.append(card);
              return card;
            },
          },
        };
      `,
    }),
  );

  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(origin + slug);
  const card = figure.locator("[data-mock-tweet='1244957809105666048']");
  await expect(card).toHaveAttribute("data-theme", "light");
  await expect(card).toHaveAttribute("data-lang", "el");
  await expect(fallback).toBeHidden();

  await page.getByRole("button", { name: "Αλλαγή θέματος" }).click();
  await page.getByText("Σκοτεινό", { exact: true }).click();
  await expect(card).toHaveAttribute("data-theme", "dark");
});
