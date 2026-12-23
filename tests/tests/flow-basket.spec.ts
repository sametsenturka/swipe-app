/**
 * swipe services — the basket button at the top right and its badge, and the small screen fixes of docs/POLISH.md.
 *   SERVICES_URL=http://localhost:8091/services/ npx playwright test tests/flow-basket.spec.ts
 */
import { test, expect, Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const URL_ = process.env.SERVICES_URL ?? "";
test.skip(!/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(URL_), "needs a local server with the dev profile");
const ORIGIN = URL_ ? new URL(URL_).origin : "";

type Carts = Record<string, [item: string, q: number][]>;
/** Opens a page of the services app with these baskets. */
async function start(page: Page, hash: string, carts: Carts = {}, query = "") {
  await page.goto(URL_ + query + "#account");
  await page.waitForFunction(() => (window as any).API.ready);
  await page.evaluate((c) => { const s = JSON.parse(localStorage.getItem("swipe.svc") || "{}"); s.carts = Object.fromEntries(Object.entries(c).map(([id, l]) => [id, l.map(([item, q], i) => ({ k: "k" + i, item, q, opts: {}, note: "", repl: "best" }))])); localStorage.setItem("swipe.svc", JSON.stringify(s)); }, carts);
  await page.goto("about:blank");
  await page.goto(URL_ + query + "#" + hash);
  await page.waitForFunction(() => (window as any).API.ready);
  await page.locator("#splash").waitFor({ state: "detached" });
}
const to = (page: Page, hash: string) => page.evaluate((h) => { location.hash = h; }, hash);
const button = (page: Page) => page.locator("[data-basket]");
const badge = (page: Page) => page.locator("[data-basket] em");
const hash = (page: Page) => page.evaluate(() => location.hash);

const PAGES = ["home", "food", "whattoeat", "store/b-burger", "store/x-swipe", "mhome", "mcat/Home", "mseller/nw", "mfavs", "product/m2", "water", "store/w-hayat", "flowers", "store/c-flora"];

test("BK1 the button is on every shopping page, says the same number, and has no badge at 0", async ({ page }) => {
  await start(page, "home");
  for (const p of PAGES) {
    await to(page, p);
    await expect(button(page), p).toHaveCount(1);
    await expect(button(page), p).toHaveAccessibleName("Basket, empty");
    await expect(badge(page), p).toHaveCount(0);
  }
  await start(page, "home", { "b-burger": [["f5", 2]], "x-swipe": [["x10", 3]] });
  for (const p of PAGES) {
    await to(page, p);
    await expect(button(page), p).toHaveAccessibleName("Basket, 5 items");
    await expect(badge(page), p).toHaveText("5");
  }
});

test("BK2 adding and taking out changes the number at once; the bar at the bottom stays", async ({ page }) => {
  await start(page, "store/b-burger");
  await page.locator('[data-step="f5"][data-d="1"]').click();
  await expect(button(page)).toHaveAccessibleName("Basket, 1 item");
  await page.locator('[data-step="f5"][data-d="1"]').click();
  await expect(badge(page)).toHaveText("2");
  await expect(page.locator(".cartbtn")).toContainText("View basket");
  await page.locator('[data-item="f3"]').first().click(); // from the sheet, two at once
  await page.locator("#iPlus").click();
  await page.locator("#iAdd").click();
  await expect(badge(page)).toHaveText("4");
  await to(page, "product/m2");
  await page.locator('[data-madd="m2"]').click();
  await expect(badge(page)).toHaveText("5");
  await to(page, "store/b-burger");
  for (const left of ["4", "3"]) { await page.locator('[data-step="f5"][data-d="-1"]').click(); await expect(badge(page)).toHaveText(left); }
  await page.reload();
  await expect(badge(page)).toHaveText("3");
});

test("BK3 99 is shown, 100 is 99+, and a screen reader still hears the number", async ({ page }) => {
  await start(page, "food", { "b-burger": [["f5", 99]] });
  await expect(badge(page)).toHaveText("99");
  await to(page, "store/b-burger");
  await page.locator('[data-step="f5"][data-d="1"]').click();
  await expect(badge(page)).toHaveText("99+");
  await expect(badge(page)).toHaveAttribute("aria-hidden", "true");
  await expect(button(page)).toHaveAccessibleName("Basket, 100 items");
});

test("BK4 a store page opens that store's basket", async ({ page }) => {
  await start(page, "home", { "b-burger": [["f5", 1]], "x-swipe": [["x10", 1]], "m-market": [["m2", 1]], "c-flora": [["c3", 1]], "w-hayat": [["w11", 1]] });
  for (const [p, id] of [["store/b-burger", "b-burger"], ["store/x-swipe", "x-swipe"], ["mhome", "m-market"], ["product/m7", "m-market"], ["flowers", "c-flora"], ["store/w-hayat", "w-hayat"]]) {
    await to(page, p);
    await expect(button(page)).toHaveAttribute("data-basket", id);
    await button(page).click();
    await expect.poll(() => hash(page), p).toBe("#cart/" + id);
  }
});

test("BK5 elsewhere: the only full basket, a list when there are more, and a word when there are none", async ({ page }) => {
  await start(page, "home");
  await button(page).click();
  await expect(page.getByRole("dialog")).toContainText("Nothing here yet");
  await page.keyboard.press("Escape");
  await expect(button(page)).toBeFocused();
  await start(page, "food", { "x-swipe": [["x10", 2]] });
  await button(page).click();
  await expect.poll(() => hash(page)).toBe("#cart/x-swipe");
  await start(page, "water", { "x-swipe": [["x10", 2]], "b-burger": [["f5", 1]] });
  await expect(button(page)).toHaveAttribute("aria-haspopup", "dialog");
  await button(page).click();
  const rows = page.getByRole("dialog").locator('[data-go^="cart/"]');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText("swipe express");
  await expect(rows.first()).toContainText("Express · 2 items");
  await expect(rows.first()).toContainText("₺85.00");
  await rows.last().click();
  await expect.poll(() => hash(page)).toBe("#cart/b-burger");
  await expect(page.locator("#sheet")).toHaveAttribute("aria-hidden", "true");
});

test("BK6 a store with an empty basket: another full one instead of an empty page, its own when all are empty", async ({ page }) => {
  await start(page, "store/b-pizza", { "x-swipe": [["x10", 1]] });
  await button(page).click();
  await expect.poll(() => hash(page)).toBe("#cart/x-swipe");
  await start(page, "store/b-pizza", { "x-swipe": [["x10", 1]], "b-burger": [["f5", 1]] });
  await button(page).click();
  await expect(page.getByRole("dialog").locator('[data-go^="cart/"]')).toHaveCount(2);
  await start(page, "store/b-pizza");
  await button(page).click();
  await expect.poll(() => hash(page)).toBe("#cart/b-pizza");
  await expect(page.locator(".empty")).toContainText("is empty");
});

for (const theme of ["light", "dark"]) test(`BK7 ${theme}: the badge is in the alert colour, readable, inside the page at 320 and 360px`, async ({ page }) => {
  await start(page, "home", { "b-burger": [["f5", 150]] }, "?theme=" + theme);
  for (const width of [320, 360]) for (const p of ["home", "store/w-hayat", "mhome"]) {
    await page.setViewportSize({ width, height: 740 });
    await to(page, p);
    await expect(badge(page)).toHaveText("99+");
    const m = await badge(page).evaluate((e) => { const r = e.getBoundingClientRect(), b = e.parentElement!.getBoundingClientRect(), d = document.createElement("i"); d.style.color = "var(--alert)"; document.body.append(d); const alert = getComputedStyle(d).color; d.remove();
      return { alert: getComputedStyle(e).backgroundColor === alert, inside: r.right <= innerWidth && r.left >= b.left - 1 && r.top >= 0, w: b.width, h: b.height, side: document.documentElement.scrollWidth <= innerWidth }; });
    expect(m, p + " " + width).toEqual({ alert: true, inside: true, w: 44, h: 44, side: true });
  }
  await page.waitForTimeout(300); // the page's own fade
  const r = await new AxeBuilder({ page }).include("#view").withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
  expect(r.violations.map((v) => v.id + " " + v.nodes[0].target)).toEqual([]);
});

test("BK8 addresses that lead nowhere say so and lead back", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await start(page, "home");
  for (const [h, title] of [["cart", "Basket"], ["cart/nope", "Basket"], ["checkout/nope", "Checkout"], ["group/nope", "Group order"], ["rate/nope", "Rate your order"], ["help/nope", "Help with this order"], ["mseller/nope", "Seller"]]) {
    await to(page, h);
    await expect(page.locator("#h1"), h).toHaveText(title);
    await expect(page.locator(".empty"), h).toContainText("available");
  }
  await page.getByRole("button", { name: "Back to services" }).click();
  await expect(page.locator(".svcgrid")).toBeVisible();
  expect(errors).toEqual([]);
});

test("BK9 a long email stays on the screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const j = await (await page.request.post(ORIGIN + "/api/auth/register", { data: { name: "Müşerref Büyükkaragözoğlu-Çetinkaya", email: `bk${Date.now()}.a.very.long.address.of.a.person@example.com`, password: "basket-test-1" } })).json();
  await page.goto(ORIGIN + "/account/");
  await page.evaluate((x) => { localStorage.clear(); localStorage.setItem("swipe.auth", x.token); localStorage.setItem("swipe.user", JSON.stringify(x.user)); }, j);
  for (const u of ["/account/", "/services/#account"]) {
    await page.goto("about:blank");
    await page.goto(ORIGIN + u);
    await expect(page.getByText(j.user.email)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), u).toBeLessThanOrEqual(360);
  }
});

test("BK10 texts: one line on a small phone, nothing made up, free is Free", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await start(page, "cart/x-swipe", {}, "?demo=full");
  /** Height of the text itself: more than one line is over 30px. */
  const lines = (sel: string) => page.locator(sel).evaluateAll((e) => e.map((x) => { const r = document.createRange(); r.selectNodeContents(x); return Math.max(...[...r.getClientRects()].map((c) => c.bottom)) - Math.min(...[...r.getClientRects()].map((c) => c.top)); }));
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("swipe.svc")!); s.carts = { "x-swipe": [{ k: "a", item: "x10", q: 1, opts: {}, note: "" }], "w-hayat": [{ k: "b", item: "w11", q: 1, opts: {}, note: "" }] }; localStorage.setItem("swipe.svc", JSON.stringify(s)); });
  await page.reload();
  await expect(page.locator("[data-lrepl]")).toHaveText("If out of stock: best match");
  expect(Math.max(...await lines("[data-lrepl]"))).toBeLessThan(30);
  await to(page, "track/X-100188");
  await expect(page.getByRole("button", { name: "Report a problem" })).toBeVisible();
  expect((await page.getByRole("button", { name: "Report a problem" }).innerText()).startsWith("Report")).toBeTruthy();
  await to(page, "cart/w-hayat");
  await expect(page.locator("dl.kv")).toContainText("DeliveryFree");
  await to(page, "checkout/w-hayat");
  await expect(page.locator("dl.kv").last()).toContainText("DeliveryFree");
  await to(page, "store/w-hayat");
  await expect(page.locator("#view")).toContainText("Hours");
  await expect(page.locator("#view")).not.toContainText("Allergens");
  await to(page, "store/b-burger");
  await expect(page.locator("#view")).toContainText("Allergens");
  await to(page, "mhome");
  await expect(page.locator("#view")).toContainText("1 product shown");
  await expect(page.locator("#view")).not.toContainText("Ends in");
  await to(page, "store/b-sushi");
  await expect(page.locator("#view")).toContainText("Closed now. You can schedule");
  await expect(page.locator("#view")).not.toContainText(/opens|12:00/i);
  await to(page, "food");
  await expect(page.locator(".store.closed")).toContainText("Closed");
  await expect(page.locator(".store.closed")).not.toContainText("opens");
  await to(page, "plus");
  await expect(page.locator("#view")).not.toContainText("January");
  // the cross on a photo has a ground of its own
  await to(page, "store/b-burger");
  await page.locator('[data-item="f1"]').first().click();
  expect(await page.locator(".sheetx").evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(255, 255, 255)");
});
