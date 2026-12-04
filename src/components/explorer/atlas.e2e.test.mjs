import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "@playwright/test";

const base = process.env.ATLAS_TEST_BASE_URL;
const options = { skip: !base && "Set ATLAS_TEST_BASE_URL to a running test instance.", timeout: 180_000 };

test("Atlas keeps the loaded list bounded and interactions independent", options, async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
    const origin = new URL(base).origin;
    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/api/company-logo") return route.fulfill({ status: 404 });
      return route.continue();
    });

    await page.goto(new URL("/map?hub=bengaluru", base).href, { waitUntil: "domcontentloaded" });
    const list = page.getByRole("list", { name: "Bengaluru companies" });
    const firstItem = list.locator('[role="listitem"]').first();
    await firstItem.waitFor({ timeout: 60_000 });
    const total = Number(await firstItem.getAttribute("aria-setsize"));
    assert.ok(total > 1, "The test instance must contain multiple Bengaluru companies");
    const scroller = list.locator("..");
    const pin = page.locator(".leaflet-marker-icon [data-pin-id]").first();
    await pin.waitFor({ timeout: 60_000 });
    assert.ok(await list.locator("[data-listing-id]").count() <= 30, "Only a small window of rows should be mounted");

    // The list loads the hub page by page as it nears the end; scrolling must reach every company of the total.
    const last = list.locator(`[role="listitem"][aria-posinset="${total}"]`);
    for (let attempt = 0; attempt < 400 && (await last.count()) === 0; attempt += 1) {
      await scroller.evaluate((element) => { element.scrollTop = element.scrollHeight; });
      await page.waitForTimeout(100);
    }
    await last.waitFor();
    assert.ok(await list.locator("[data-listing-id]").count() <= 30, "Scrolling should not accumulate rows");
    const beforeHover = await scroller.evaluate((element) => element.scrollTop);
    await pin.hover();
    await page.waitForTimeout(300);
    assert.equal(await scroller.evaluate((element) => element.scrollTop), beforeHover, "Pin hover must not scroll the list");

    await scroller.evaluate((element) => { element.scrollTop = 0; });
    const firstRow = list.locator('[role="listitem"][aria-posinset="1"] [data-listing-id]');
    await firstRow.waitFor();
    await firstRow.focus();
    const focusedIndex = Math.min(total, 20);
    for (let index = 2; index <= focusedIndex; index += 1) {
      await page.keyboard.press("ArrowDown");
      await page.waitForFunction((position) =>
        document.activeElement?.closest('[role="listitem"]')?.getAttribute("aria-posinset") === String(position), index,
      );
    }

    const focusedRow = list.locator(`[role="listitem"][aria-posinset="${focusedIndex}"] [data-listing-id]`);
    const headingIsUnobstructed = await focusedRow.locator("h3").evaluate((heading) => {
      const bounds = heading.getBoundingClientRect();
      const hit = document.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2);
      return hit === heading || heading.contains(hit);
    });
    assert.ok(headingIsUnobstructed, "Keyboard-focused company titles must remain visible below the sticky header");
    const selectedTitle = await focusedRow.locator("h3").innerText();
    const companyPath = await focusedRow.getByRole("link", { name: /Open .* profile in a new tab/ }).getAttribute("href");
    await page.keyboard.press("Enter");
    const drawer = page.getByRole("dialog", { name: selectedTitle });
    await drawer.waitFor();
    assert.ok(await drawer.getByRole("tab", { name: /Jobs/ }).isVisible());
    await drawer.getByRole("button", { name: "Close", exact: true }).click();
    await drawer.waitFor({ state: "hidden" });

    const requests = [];
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (url.pathname === "/api/tech-atlas/companies" && url.searchParams.get("q") === "ServiceNow") {
        requests.push(url.href);
      }
    });
    const response = page.waitForResponse((response) =>
      response.url().includes("/api/tech-atlas/companies?") && new URL(response.url()).searchParams.get("q") === "ServiceNow",
      { timeout: 60_000 },
    );
    const search = page.getByRole("combobox", { name: "Search companies, tech stack and roles" });
    await search.fill("ServiceNow");
    const searchResponse = await response.catch((error) => {
      throw new Error(`Search response was not observed; requests=${JSON.stringify(requests)}; page errors=${JSON.stringify(pageErrors)}`, { cause: error });
    });
    assert.equal(searchResponse.status(), 200);
    await page.waitForTimeout(700);
    assert.equal(requests.length, 1, "A query should issue one server search request");
    await page.getByRole("listbox", { name: "Search results" }).waitFor();
    await search.fill("");
    await page.keyboard.press("Escape");

    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const theme of ["dark", "light"]) {
        await page.getByRole("button", { name: `Switch to ${theme} mode` }).click();
        await page.waitForFunction((dark) => document.documentElement.classList.contains("dark") === dark, theme === "dark");
        const dimensions = await page.evaluate(() => ({
          clientWidth: document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth,
        }));
        assert.ok(dimensions.scrollWidth <= dimensions.clientWidth, `Unexpected horizontal overflow at ${width}px in ${theme} mode`);
      }
    }

    assert.ok(companyPath);
    await page.goto(new URL(companyPath, base).href, { waitUntil: "domcontentloaded" });
    await page.locator(".leaflet-marker-icon [data-pin-id]").first().waitFor({ timeout: 60_000 });
    await page.getByRole("tab", { name: "Satellite" }).click();
    await page.locator(".leaflet-marker-icon [data-pin-id]").first().waitFor({ timeout: 30_000 });
    assert.deepEqual(pageErrors, []);
  } finally {
    await browser.close();
  }
});
