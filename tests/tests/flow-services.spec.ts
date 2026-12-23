/**
 * swipe services — journey tests for food, express, market, ride, water and flowers.
 * Target: SERVICES_URL (default: superapp/swipe-services.html in project files).
 */
import { test, expect, Page } from "@playwright/test";
import path from "node:path";

const URL = process.env.SERVICES_URL ?? "file://" + path.resolve(__dirname, "../../01-prototypes/swipe-services.html");
const go = async (page: Page, hash: string) => { await page.goto("about:blank"); await page.goto(URL + "#" + hash); await page.waitForLoadState("load"); };
const state = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("swipe.svc") || "{}"));
test.beforeEach(async ({ page }) => { await page.goto(URL); await page.evaluate(() => localStorage.removeItem("swipe.svc")); });

test("SV1 food: required option blocks add, then order, track, rate (S3, S7)", async ({ page }) => {
  await go(page, "store/b-burger");
  await page.locator('[data-item="f1"]').first().click();
  await page.locator("#iAdd").click();
  await expect(page.locator("#og-SideErr")).toHaveText("Choose side.");
  await page.locator('[data-og="Side"][data-ov="Fries"]').click();
  await page.locator("#iAdd").click();
  await expect(page.locator(".dock .cartbtn")).toContainText("₺450.00");
  await page.locator(".dock .cartbtn").click();
  await expect(page.locator("#h1")).toHaveText("Basket");
  await page.getByRole("button", { name: "Go to checkout" }).click();
  await page.locator('[data-tip="40"]').click();
  await page.locator("#place").click();
  await expect(page.locator("#h1")).toHaveText("Your order");
  await expect(page.locator("#tHead")).toHaveText("Order sent");
  const st = await state(page);
  expect(st.orders[0].tip).toBe(40);
  expect(st.carts["b-burger"]).toBeUndefined();
});

test("SV2 food: cancel before the restaurant accepts gives the money back (P9)", async ({ page }) => {
  await go(page, "store/b-doner");
  await page.locator('[data-step="f13"]').click();
  await page.locator('[data-step="f13"][data-d="1"]').click();
  await go(page, "checkout/b-doner");
  const before = (await state(page)).balance;
  await page.locator("#place").click();
  await page.locator("#cancelBtn").click();
  await page.locator("#cYes").click();
  await expect(page.locator("#tHead")).toHaveText("Cancelled");
  expect((await state(page)).balance).toBeCloseTo(before ?? 12480.5, 2);
});

test("SV3 food: dietary filter only shows matching restaurants", async ({ page }) => {
  await go(page, "food");
  await page.locator('[data-sheet="ffilter"]').click();
  await page.locator('[data-fdiet="vegan"]').click();
  await page.locator("[data-fapply]").click();
  await expect(page.locator(".store")).toHaveCount(1);
  await expect(page.locator(".store b").first()).toHaveText("Green Bowl");
});

test("SV4 express: minimum bar, replacement choice and age check (S5, S6, S8)", async ({ page }) => {
  await go(page, "store/x-swipe");
  await page.locator('[data-step="x21"]').first().click();
  await expect(page.locator(".mincart")).toContainText("more to reach the ₺150 minimum");
  await page.locator('[data-item="x32"]').first().click();
  await expect(page.locator("#sheet")).toContainText("Age 18 and over");
  await page.locator("#iAdd").click();
  await go(page, "checkout/x-swipe");
  await expect(page.getByText(/Have your ID ready/)).toBeVisible();
  await page.locator('[data-r="repl"][data-v="refund"]').click();
  expect((await state(page)).repl).toBe("refund");
});

test("SV5 express: photo of a list becomes a basket after review (S16)", async ({ page }) => {
  await go(page, "xlist");
  await page.locator("#xShot").click();
  await expect(page.getByText("generated · check before adding")).toBeVisible();
  await page.locator('[data-xl="4"]').uncheck();
  await page.locator("[data-xladd]").click();
  await expect(page.locator("#h1")).toHaveText("Basket");
  expect((await state(page)).carts["x-swipe"].length).toBe(4);
});

test("SV6 market: variant required, per-seller shipping, installments need a card", async ({ page }) => {
  await go(page, "product/m3");
  await page.locator("[data-madd]").click();
  await expect(page.locator("#mv-SizeErr")).toHaveText("Choose a size.");
  await page.locator('[data-mv="m3"][data-g="Size"][data-v="M"]').click();
  await page.locator('[data-mv="m3"][data-g="Colour"][data-v="Navy"]').click();
  await page.locator("[data-madd]").click();
  await go(page, "cart/m-market");
  await expect(page.locator("dl.kv").first()).toContainText("Kadıköy Textile");
  await expect(page.locator("dl.kv").last()).toContainText("₺49.99");
  await go(page, "checkout/m-market");
  await expect(page.locator('[data-r="inst"][data-v="3"]')).toBeDisabled();
  await page.locator('[data-r="pay"][data-v="card"]').click();
  await expect(page.locator('[data-r="inst"][data-v="3"]')).toBeEnabled();
});

test("SV7 market: price alert must be below the current price", async ({ page }) => {
  await go(page, "product/m1");
  await page.locator('[data-malert="m1"]').click();
  await page.locator("#alv").fill("2500");
  await page.locator("#alGo").click();
  await expect(page.locator("#alvErr")).toContainText("below");
  await page.locator("#alv").fill("1700");
  await page.locator("#alGo").click();
  expect((await state(page)).alerts).toEqual([{ id: "m1", below: 1700 }]);
});

test("SV8 ride: upfront price, request, PIN and safety tools (R1, R3, R4)", async ({ page }) => {
  await go(page, "ride");
  await page.locator('[data-rto="Work"]').click();
  await page.locator('[data-rtype="comfort"]').click();
  await expect(page.locator("#rReq")).toContainText("Request Comfort · ₺");
  await page.locator("#rReq").click();
  await expect(page.locator("#h1")).toHaveText("Your ride");
  await expect(page.getByRole("heading", { name: "Finding your driver" })).toBeVisible();
  await page.waitForTimeout(7000);
  await expect(page.locator(".pin")).toHaveAttribute("aria-label", /^PIN \d \d \d \d$/);
  await page.locator('[data-sheet="safety"]').click();
  await expect(page.locator("#sheet a[href='tel:112']")).toBeVisible();
});

test("SV9 ride: cash only for taxis", async ({ page }) => {
  await go(page, "ride");
  await page.locator('[data-rto="Work"]').click();
  await page.locator('[data-r="pay"][data-v="cash"]').click();
  await page.locator("#rReq").click();
  await expect(page.locator("#rideErr")).toContainText("Cash is for taxis only");
});

test("SV10 water: subscription saves and can be cancelled with a confirm (P9)", async ({ page }) => {
  await go(page, "wsub");
  await page.locator('[data-wse="14"]').click();
  await page.locator("[data-wsave]").click();
  expect((await state(page)).waterSub.every).toBe(14);
  await go(page, "wsub");
  await page.locator("[data-wcancel]").click();
  await page.locator("[data-wcyes]").click();
  expect((await state(page)).waterSub).toBeNull();
});

test("SV11 flowers: recipient, phone and address are checked before paying (S14)", async ({ page }) => {
  await go(page, "flowers");
  await page.locator('[data-item="c3"]').click();
  await page.locator("#iAdd").click();
  await go(page, "checkout/c-flora");
  await page.locator("#place").click();
  await expect(page.locator("#fToErr")).toBeVisible();
  await page.locator("#fTo").fill("Ayşe Demir");
  await page.locator("#fPh").fill("0532 123 45 67");
  await page.locator("#fAd").fill("Bağdat Caddesi 210, Suadiye");
  await page.locator("#fMsg").fill("Happy birthday!");
  await page.locator("#place").click();
  await expect(page.locator("#h1")).toHaveText("Your order");
  const st = await state(page);
  expect(st.orders[0].extra.msg).toBe("Happy birthday!");
});

/** Delivers a food order: with the local seller and courier (DevPeople) on a server, by moving the timer on in the offline prototype. */
async function deliverFood(page: Page, id: string) {
  if (!URL.startsWith("http")) return page.evaluate((id) => { const s = JSON.parse(localStorage.getItem("swipe.svc")!); s.orders.find((o: any) => o.id === id).at -= 600_000; localStorage.setItem("swipe.svc", JSON.stringify(s)); }, id);
  const api = new globalThis.URL(URL).origin + "/api/";
  const token = async (email: string) => (await (await page.request.post(api + "auth/login", { data: { email, password: "swipe-local-dev" } })).json()).token as string;
  const mine = await page.evaluate(() => localStorage.getItem("swipe.auth"));
  const { ref, code } = await (await page.request.get(api + "services/orders/" + id, { headers: { Authorization: "Bearer " + mine } })).json();
  const seller = await token("seller@example.com"), courier = await token("courier1@example.com");
  for (const [t, step] of [[seller, "seller/orders/" + ref + "/accept"], [seller, "seller/orders/" + ref + "/ready"], [courier, "courier/orders/" + ref + "/claim"], [courier, "courier/orders/" + ref + "/pick-up"], [courier, "courier/orders/" + ref + "/deliver"]])
    expect((await page.request.post(api + step, { headers: { Authorization: "Bearer " + t },
      data: step.endsWith("/accept") ? { prepMinutes: 15 } : step.endsWith("/deliver") ? { code, idChecked: true } : undefined })).ok(), step).toBeTruthy(); // [T2] [D1]
}

test("SV12 help: a missing item is refunded to the balance at once", async ({ page }) => {
  await go(page, "store/b-doner");
  await page.locator('[data-step="f14"]').click();
  await go(page, "checkout/b-doner");
  await page.locator("#place").click();
  await expect(page.locator("#h1")).toHaveText("Your order"); // the order is confirmed by the server first
  const id = (await state(page)).orders[0].id;
  await deliverFood(page, id); // help is only there for food that has arrived
  await go(page, "help/" + id);
  await page.locator('[data-r="hk"][data-v="missing"]').click();
  await page.locator("[data-hi]").first().check();
  const before = (await state(page)).balance;
  await page.locator("#helpGo").click();
  await expect(page.locator("#sheet")).toContainText("Refund sent");
  expect((await state(page)).balance).toBeGreaterThan(before);
});

test("SV13 one search finds stores, products and rides", async ({ page }) => {
  await go(page, "search");
  await page.locator("#qs").fill("airport");
  await expect(page.getByRole("button", { name: /Ride to Sabiha Gökçen Airport/ })).toBeVisible();
  await page.locator("#qs").fill("burger");
  await expect(page.locator("#qres")).toContainText("Burger Yard");
  await expect(page.locator("#qres")).toContainText("Smash burger");
});

test("SV14 activity lists orders from every service", async ({ page }) => {
  await go(page, "store/b-doner");
  await page.locator('[data-step="f13"]').click();
  await go(page, "checkout/b-doner");
  await page.locator("#place").click();
  await expect(page.locator("#h1")).toHaveText("Your order"); // the order is confirmed by the server first
  await go(page, "orders");
  await expect(page.locator(".row")).toHaveCount(1);
  await page.locator('[data-actf="ride"]').click();
  await expect(page.getByText("Your orders and trips from every swipe service")).toBeVisible();
});
