/**
 * swipe services — stock: what is left shows on the page, and what sold out can not be ordered. Changes items with SQL (psql),
 * the way it is done by hand, so it needs DB_URL next to SERVICES_URL. Runs its tests one after the other: they share the items.
 *   SERVICES_URL=http://localhost:8080/services/ DB_URL=postgresql://swipe:swipe@localhost:5432/swipe npx playwright test tests/flow-stock.spec.ts
 */
import { test, expect, Page } from "@playwright/test";
import { execFileSync } from "node:child_process";

const URL_ = process.env.SERVICES_URL ?? "", DB = process.env.DB_URL ?? "";
const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1)[:/]/;
test.skip(!LOCAL.test(URL_) || !/@(localhost|127\.0\.0\.1)[:/]/.test(DB), "needs a local server and its local database (DB_URL)");
test.describe.configure({ mode: "serial" });

const sql = (q: string) => execFileSync("psql", [DB, "-Atqc", q], { encoding: "utf8" }).trim();
const stock = (id: string) => +sql(`select stock from items where id = '${id}'`);
const reset = () => sql("update items set stock = 100, sold_out = false where id in ('w1', 'w2', 'm2')");
test.beforeEach(reset);
test.afterEach(reset);

async function open(page: Page, hash: string) {
  const counted = page.waitForResponse((r) => r.url().endsWith("/api/catalog/stock"));
  await page.goto(URL_ + "#" + hash);
  await counted;
  await page.locator("#splash").waitFor({ state: "detached" });
}
const row = (page: Page, name: string) => page.locator(".item", { hasText: name });
const add = (page: Page) => row(page, "Erikli 5 L").getByRole("button", { name: /^Add erikli|^Add Erikli/ });

test("ST1 stock set to 0 with SQL shows as sold out in an open page, and can be bought again when it is back", async ({ page }) => {
  await open(page, "store/w-erikli");
  await expect(add(page)).toBeVisible();
  sql("update items set stock = 0 where id = 'w2'");
  await page.evaluate(() => { location.hash = "water"; });
  await page.evaluate(() => { location.hash = "store/w-erikli"; });
  await expect(row(page, "Erikli 5 L").getByText("Sold out")).toBeVisible();
  await expect(add(page)).toHaveCount(0);
  await page.locator('[data-item="w2"].open').click();
  await expect(page.locator("#iAdd")).toBeDisabled();
  await page.keyboard.press("Escape");
  sql("update items set stock = 3 where id = 'w2'");
  await page.evaluate(() => { location.hash = "water"; });
  await page.evaluate(() => { location.hash = "store/w-erikli"; });
  await expect(row(page, "Erikli 5 L").getByText("Only 3 left")).toBeVisible();
  await add(page).click();
  const more = row(page, "Erikli 5 L").getByRole("button", { name: /^Add one more/ });
  await more.click(); await more.click(); await more.click();
  await expect(page.locator("#toast")).toHaveText("Only 3 left");
  await expect(row(page, "Erikli 5 L").locator("output")).toHaveText("3");
});

test("ST2 an item that sells out while it is in the basket is refused at checkout, and the basket says why", async ({ page }) => {
  await open(page, "store/w-erikli");
  await add(page).click();
  await page.evaluate(() => { location.hash = "checkout/w-erikli"; });
  await expect(page.locator("#place")).toBeVisible();
  sql("update items set stock = 0 where id = 'w2'");
  await page.locator("#place").click();
  await expect(page.locator("#toast")).toHaveText("Erikli 5 L is sold out.");
  expect(new URL(page.url()).hash).toBe("#checkout/w-erikli");
  await page.evaluate(() => { location.hash = "cart/w-erikli"; });
  await expect(page.getByText("Sold out. Remove it to order the rest")).toBeVisible();
});

test("ST3 an order takes from the stock and cancelling puts it back", async ({ page }) => {
  await open(page, "store/w-erikli");
  await add(page).click();
  await page.evaluate(() => { location.hash = "checkout/w-erikli"; });
  await page.locator("#place").click();
  await page.waitForFunction(() => location.hash.startsWith("#track/"));
  expect(stock("w2")).toBe(99);
  await page.locator("#cancelBtn").click();
  await page.locator("#cYes").click();
  await expect.poll(() => stock("w2")).toBe(100);
});

test("ST4 a market product that sold out has no add button", async ({ page }) => {
  sql("update items set stock = 0 where id = 'm2'");
  await open(page, "product/m2");
  await expect(page.getByRole("button", { name: "Sold out" })).toBeDisabled();
});
