import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "@playwright/test";

const base = process.env.ATLAS_TEST_BASE_URL;
const options = { skip: !base && "Set ATLAS_TEST_BASE_URL to a running test instance.", timeout: 180_000 };

test("job filter failures show unavailable counts and retry without dropping selected filters", options, async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const origin = new URL(base).origin;
    let fail = true;
    let requests = 0;
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/api/company-logo") return route.fulfill({ status: 404 });
      if (url.pathname === "/api/tech-atlas/hub" && url.searchParams.get("view") === "facets") {
        requests += 1;
        if (fail) return route.fulfill({ status: 500, json: { error: "Could not load filter counts." } });
      }
      return route.continue();
    });

    await page.goto(new URL("/map?hub=bengaluru&level=mid", base).href, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /^Filters/ }).click({ timeout: 60_000 });
    const sheet = page.getByRole("dialog", { name: "Filters", exact: true });
    await sheet.getByRole("alert").waitFor();
    assert.match(await sheet.getByRole("alert").innerText(), /unavailable, not zero/);
    assert.equal(await sheet.getByRole("button", { name: "Mid level", exact: true }).getAttribute("aria-pressed"), "true");
    for (const label of ["Intern", "On-site", "Remote"]) {
      const chip = sheet.getByRole("button", { name: label, exact: true });
      assert.ok(await chip.isDisabled(), `${label} must not show a fabricated zero count.`);
    }
    assert.ok(await sheet.getByRole("button", { name: /^Show \d+ companies$/ }).isDisabled());

    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const dark of [false, true]) {
        await page.evaluate((value) => document.documentElement.classList.toggle("dark", value), dark);
        const dimensions = await page.evaluate(() => ({
          clientWidth: document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth,
        }));
        assert.ok(dimensions.scrollWidth <= dimensions.clientWidth, `Filter error overflows at ${width}px.`);
        assert.ok(await sheet.getByRole("button", { name: "Retry job filters", exact: true }).isVisible());
      }
    }

    const beforeRetry = requests;
    fail = false;
    await sheet.getByRole("button", { name: "Retry job filters", exact: true }).click();
    const midLevel = sheet.getByRole("button", { name: /^Mid level \d/ });
    await midLevel.waitFor({ timeout: 60_000 });
    assert.equal(await midLevel.getAttribute("aria-pressed"), "true");
    assert.ok(await midLevel.isEnabled());
    assert.equal(await sheet.getByRole("alert").count(), 0);
    assert.ok(requests > beforeRetry);
    const show = sheet.getByRole("button", { name: /^Show \d+ companies$/ });
    assert.ok(await show.isEnabled());
    assert.equal(new URL(page.url()).searchParams.get("level"), "mid");

    // The list is filtered by the server, so its total is the count the filter sheet promises.
    const shown = Number((await show.innerText()).replace(/\D/g, ""));
    await show.click();
    const rows = page.locator('[role="list"][aria-label="Bengaluru companies"] [role="listitem"]');
    if (shown > 0) {
      await rows.first().waitFor({ timeout: 60_000 });
      assert.equal(Number(await rows.first().getAttribute("aria-setsize")), shown);
    }
  } finally {
    await browser.close();
  }
});

test("successful empty job facets show genuine zeros without a failure alert", options, async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const origin = new URL(base).origin;
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/api/company-logo") return route.fulfill({ status: 404 });
      if (url.pathname === "/api/tech-atlas/hub" && url.searchParams.get("view") === "facets") {
        return route.fulfill({
          json: { levels: {}, workplaces: {}, categories: {}, freshers: 0, roles: 0, companies: 0 },
        });
      }
      return route.continue();
    });
    await page.goto(new URL("/map?hub=bengaluru", base).href, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /^Filters/ }).click({ timeout: 60_000 });
    const sheet = page.getByRole("dialog", { name: "Filters", exact: true });
    const intern = sheet.getByRole("button", { name: "Intern 0", exact: true });
    await intern.waitFor();
    assert.ok(await intern.isDisabled());
    assert.equal(await sheet.getByRole("alert").count(), 0);
    assert.equal(await sheet.getByRole("button", { name: "Retry job filters", exact: true }).count(), 0);
  } finally {
    await browser.close();
  }
});
