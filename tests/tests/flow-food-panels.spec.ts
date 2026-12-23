/**
 * swipe seller and swipe courier — the two panels of the food order flow, next to a customer in the same browser.
 * Needs the app running with the "dev" profile on a local database (guests, and the accounts of DevPeople):
 *   SERVICES_URL=http://localhost:8080/services/ npx playwright test tests/flow-food-panels.spec.ts
 */
import { test, expect, Page, BrowserContext } from "@playwright/test";

const URL_ = process.env.SERVICES_URL ?? "";
test.skip(!/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(URL_), "needs a local server with the dev profile");
test.describe.configure({ timeout: 70_000 });
const ORIGIN = URL_ ? new URL(URL_).origin : "";
const PASSWORD = "swipe-local-dev";
const soon = { timeout: 9_000 }; // the panel asks every 5 seconds
type Who = "seller" | "courier1" | "courier2";
const panelOf = (w: Who) => (w === "seller" ? "seller" : "courier");

async function signIn(page: Page, who: Who) {
  await page.goto(`${ORIGIN}/${panelOf(who)}/`);
  await page.locator("#email").fill(who + "@example.com");
  await page.locator("#password").fill(PASSWORD);
  await page.locator("#go").click();
  await expect(page.locator("#out")).toBeVisible();
}
const open = async (ctx: BrowserContext, who: Who) => { const p = await ctx.newPage(); await signIn(p, who); return p; };
const tab = (page: Page, t: string) => page.locator(`[data-tab="${t}"]`).click();
const card = (page: Page, ref: string) => page.locator(`[data-order="${ref}"]`);
const step = (page: Page, ref: string, s: string) => card(page, ref).locator(`[data-step="${s}"]`);
/** [T2] Accepting asks how long it takes. */
async function accept(page: Page, ref: string, min = 15) {
  await step(page, ref, "accept").click();
  await page.locator(`#sheet [data-min="${min}"]`).click();
  await page.locator("#accGo").click();
}
/** [D1] The last step needs the customer's code. */
async function handOver(page: Page, ref: string) {
  await page.locator("#code").fill(codes[ref]);
  await page.locator("#delGo").click();
}
/** [D1] The customer's 4-digit code of each order, read with the customer's own session, for the courier's last step. */
const codes: Record<string, string> = {};

const tokens: Record<string, string> = {};
/** Moves an order on through the API, where the test is not about that button. */
async function api(page: Page, who: Who, ref: string, s: string, data?: object) {
  if (!tokens[who]) tokens[who] = (await (await page.request.post(ORIGIN + "/api/auth/login", { data: { email: who + "@example.com", password: PASSWORD } })).json()).token;
  if (!data && s === "accept") data = { prepMinutes: 15 };
  if (!data && s === "deliver") data = { code: codes[ref], idChecked: true };
  const r = await page.request.post(`${ORIGIN}/api/${panelOf(who)}/orders/${ref}/${s}`, { data, headers: { Authorization: "Bearer " + tokens[who] } });
  expect(r.ok(), s + " " + (await r.text())).toBeTruthy();
}

let no = Math.floor(Math.random() * 800_000);
type Opts = { pickup?: boolean; pay?: string; sched?: string; note?: string; address?: string; name?: string };
/** An order from Burger Yard by a new customer, straight through the API. */
async function place(page: Page, o: Opts = {}) {
  let token = "";
  if (o.name) token = (await (await page.request.post(ORIGIN + "/api/auth/register", { data: { name: o.name, email: `p${Date.now()}${no++}@example.com`, password: "a-long-password" } })).json()).token;
  else token = (await (await page.request.post(ORIGIN + "/api/auth/guest")).json()).token;
  const headers = { Authorization: "Bearer " + token }, id = "F-" + String(++no).padStart(6, "0");
  const r = await page.request.post(ORIGIN + "/api/services/orders", { headers, data: { id, store: "b-burger", mode: o.pickup ? "pickup" : "delivery", tip: 0, pay: o.pay ?? "balance", sched: o.sched ?? null,
    address: o.pickup ? undefined : o.address ?? "Moda Caddesi 5, Kadıköy", lines: [{ k: "a", item: "f1", q: 2, opts: { Side: "Fries", Extras: ["Extra patty", "Jalapeños"] }, note: o.note ?? "no onions" }] } });
  expect(r.ok(), await r.text()).toBeTruthy();
  const j = await r.json();
  codes[j.ref] = (await (await page.request.get(ORIGIN + "/api/services/orders/" + id, { headers })).json()).code;
  return { id, ref: j.ref as string, total: j.total as number, cancel: () => page.request.post(`${ORIGIN}/api/services/orders/${id}/cancel`, { headers }) };
}
const lira = (n: number) => "₺" + n.toLocaleString("en-US", { minimumFractionDigits: 2 });
/** Chromium keeps every test page "visible", so the page is told that it is not. */
const hide = (page: Page, hidden: boolean) => page.evaluate((h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); document.dispatchEvent(new Event("visibilitychange")); }, hidden);

test("PN1 one browser, three sessions: a delivery from basket to door", async ({ context, page }) => {
  const guests: string[] = [];
  context.on("request", (r) => { if (r.url().endsWith("/api/auth/guest")) guests.push(r.frame().url()); });
  await page.goto(URL_ + "#store/b-burger");
  await page.locator('[data-item="f1"]').first().click();
  await page.locator("#sheet").getByText("Fries", { exact: true }).click();
  await page.locator("#iNote").fill("no onions please");
  await page.locator("#iAdd").click();
  await page.goto("about:blank");
  await page.goto(URL_ + "#checkout/b-burger");
  await page.locator('[data-r="pay"][data-v="door"]').click();
  await page.locator("#place").click();
  await expect(page.locator("#h1")).toHaveText("Your order");
  const own = await page.evaluate(() => localStorage.getItem("swipe.auth"));
  const id = await page.evaluate(() => JSON.parse(localStorage.getItem("swipe.svc")!).orders[0].id);
  const { ref, code } = await page.evaluate(async (id) => (await (await fetch("/api/services/orders/" + id, { headers: { Authorization: "Bearer " + localStorage.getItem("swipe.auth") } })).json()), id);
  codes[ref] = code;

  const seller = await open(context, "seller"), courier = await open(context, "courier1");
  const c = card(seller, ref);
  for (const t of [id, "Smash burger", "Side: Fries", "no onions please", "Pays at the door", "Delivery", "Burger Yard"]) await expect(c).toContainText(t);
  await expect(c.locator("[data-since]")).toHaveText(/Just now|1 min ago/);
  await expect(c.locator(".kv")).toContainText(/Total₺\d+\.\d\d/);
  await accept(seller, ref);
  await expect(card(seller, ref)).toHaveCount(0);
  await tab(seller, "preparing");
  await expect(page.locator("#tHead")).toHaveText("Preparing", soon);
  await step(seller, ref, "ready").click();
  await tab(seller, "ready");
  await expect(card(seller, ref)).toContainText("Waiting for a courier");

  // nothing about the customer before the package is taken
  await expect(card(courier, ref)).toBeVisible(soon);
  await expect(card(courier, ref)).toContainText("Burger Yard");
  await expect(card(courier, ref)).not.toContainText(/Moda Caddesi 41|Customer|Collect|₺/);
  await step(courier, ref, "claim").click();
  await tab(courier, "mine");
  await expect(card(courier, ref)).toContainText("Moda Caddesi 41, flat 6");
  await expect(card(courier, ref)).toContainText(/Collect at the door₺\d+\.\d\d/);
  await step(courier, ref, "pick-up").click();
  await expect(page.locator("#tHead")).toHaveText("On the way", soon);
  await tab(seller, "history");
  await expect(card(seller, ref)).toContainText("With courier", soon);

  // the last step asks first
  await step(courier, ref, "deliver").click();
  await expect(courier.locator("#sheet")).toContainText(/Collect ₺\d+\.\d\d first/);
  await courier.getByRole("button", { name: "Not yet" }).click();
  await expect(card(courier, ref)).toContainText("On the way");
  await courier.waitForTimeout(700);
  await step(courier, ref, "deliver").click();
  await handOver(courier, ref);
  await expect(page.locator("#tHead")).toHaveText("Delivered", soon);
  await tab(courier, "history");
  await expect(card(courier, ref)).toBeVisible();
  await expect(card(courier, ref)).not.toContainText(/Moda Caddesi 41|₺/);
  await expect(card(seller, ref)).toContainText("Delivered", soon);

  // everyone is still who they were, also after a reload
  for (const p of [page, seller, courier]) await p.reload();
  await expect(page.locator("#tHead")).toHaveText("Delivered");
  await expect(seller.locator(".who")).toContainText("seller@example.com");
  await expect(courier.locator(".who")).toContainText("courier1@example.com");
  expect(await page.evaluate(() => localStorage.getItem("swipe.auth"))).toBe(own);
  expect(guests.filter((u) => /\/(seller|courier)\//.test(u))).toEqual([]);
});

test("PN2 reject: a reason is needed, the draft stays while the list changes, the customer reads it", async ({ context, page }) => {
  const o = await place(page);
  const seller = await open(context, "seller");
  await step(seller, o.ref, "reject").click();
  await seller.locator("#rejGo").click();
  await expect(seller.locator("#reasonErr")).toHaveText("Write a reason for the customer.");
  await seller.locator("#reason").fill("   ");
  await seller.locator("#rejGo").click();
  await expect(seller.locator("#reasonErr")).toBeVisible();
  await seller.locator("#reason").fill("The kitchen is cl");
  const other = await place(page); // redraws the list behind the sheet
  await expect(card(seller, other.ref)).toHaveCount(1, soon);
  await expect(seller.locator("#reason")).toHaveValue("The kitchen is cl");
  await expect(seller.locator("#reason")).toBeFocused();
  await seller.keyboard.press("Escape");
  await seller.waitForTimeout(700);
  await step(seller, o.ref, "reject").click();
  await expect(seller.locator("#reason")).toHaveValue("The kitchen is cl");
  await seller.locator("#reason").fill("The kitchen is closed");
  const sent = seller.waitForRequest((r) => r.url().endsWith("/reject"));
  await seller.locator("#rejGo").click();
  expect((await sent).postDataJSON()).toEqual({ reason: "The kitchen is closed" });
  await expect(seller.locator("#toast")).toHaveText("Order rejected");
  await tab(seller, "history");
  await expect(card(seller, o.ref)).toContainText("Rejected");
});

test("PN3 pickup: no courier, handing over asks once more", async ({ context, page }) => {
  const o = await place(page, { pickup: true, pay: "door", sched: "1-20" });
  const seller = await open(context, "seller");
  await expect(card(seller, o.ref)).toContainText("Pickup");
  await expect(card(seller, o.ref)).toContainText("For tomorrow 20:00–21:00");
  await accept(seller, o.ref);
  await expect(card(seller, o.ref)).toHaveCount(0);
  await api(page, "seller", o.ref, "ready");
  await tab(seller, "ready");
  let posts = 0;
  seller.on("request", (r) => { if (r.url().endsWith("/hand-over")) posts++; });
  await step(seller, o.ref, "hand-over").click(soon);
  await expect(seller.locator("#sheet")).toContainText(`Take ${lira(o.total)} first`);
  await seller.keyboard.press("Escape");
  expect(posts).toBe(0);
  await seller.waitForTimeout(700);
  await step(seller, o.ref, "hand-over").click();
  await seller.locator("#yes").dblclick();
  await expect(seller.locator("#toast")).toHaveText("Order handed over");
  expect(posts).toBe(1);
  await tab(seller, "history");
  await expect(card(seller, o.ref)).toContainText("Picked up");
});

test("PN4 two couriers: the second hears it is taken, and a returned package is free again", async ({ browser, page, context }) => {
  const o = await place(page);
  await api(page, "seller", o.ref, "accept"); await api(page, "seller", o.ref, "ready");
  const one = await open(context, "courier1"), ctx2 = await browser.newContext(), two = await open(ctx2, "courier2");
  await expect(card(two, o.ref)).toBeVisible(soon);
  // the second one's list is a moment old
  await two.route("**/api/courier/orders/available", (r) => r.abort());
  await step(one, o.ref, "claim").click();
  await expect(one.locator("#toast")).toHaveText("Package is yours");
  await two.unrouteAll();
  const asked = two.waitForRequest((r) => r.url().endsWith("/available"), { timeout: 3000 });
  await step(two, o.ref, "claim").click();
  await expect(two.locator("#toast")).toHaveText("Another courier has taken this package.");
  await asked;
  await expect(card(two, o.ref)).toHaveCount(0);
  await tab(one, "mine");
  await expect(card(one, o.ref)).toContainText("Moda Caddesi 5");
  await step(one, o.ref, "release").click();
  await expect(card(one, o.ref)).toHaveCount(0);
  expect(await one.content()).not.toContain(o.id);
  await expect(card(two, o.ref)).toBeVisible(soon);
  await expect(card(two, o.ref)).not.toContainText("Moda Caddesi 5");
  await ctx2.close();
});

test("PN5 wrong role: a clear message, nothing kept, the customer stays signed in", async ({ page }) => {
  const email = `w${Date.now()}@example.com`;
  const mine = (await (await page.request.post(ORIGIN + "/api/auth/register", { data: { name: "Ada", email, password: "a-long-password" } })).json()).token;
  for (const [panel, who, pw] of [["seller", email, "a-long-password"], ["courier", email, "a-long-password"], ["seller", "courier1@example.com", PASSWORD], ["courier", "seller@example.com", PASSWORD]]) {
    await page.goto(`${ORIGIN}/${panel}/`);
    await page.locator("#email").fill(who);
    await page.locator("#password").fill(pw);
    await page.locator("#go").click();
    await expect(page.locator("#notice")).toContainText(`This account is not a ${panel} account.`);
    await expect(page.locator("#email")).toHaveValue(who);
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  }
  expect((await page.request.get(ORIGIN + "/api/auth/me", { headers: { Authorization: "Bearer " + mine } })).status()).toBe(200);
  // a wrong password is a different message
  await page.locator("#password").fill("nope-nope");
  await page.locator("#email").fill(`none${Date.now()}@example.com`);
  await page.locator("#go").click();
  await expect(page.locator("#passwordErr")).toHaveText("Email or password is wrong.");
  // a session whose role was taken away
  await signIn(page, "seller");
  await page.route((u) => u.pathname === "/api/seller/orders", (r) => r.fulfill({ status: 403, json: { code: "wrong_role", detail: "x" } }));
  await expect(page.locator("#notice")).toContainText("not a seller account", soon);
  expect(await page.evaluate(() => localStorage.getItem("swipe.seller.auth"))).toBeNull();
});

test("PN6 a double tap counts once, also for the card that moves up", async ({ context, page }) => {
  const a = await place(page), b = await place(page);
  const seller = await open(context, "seller");
  await expect(card(seller, b.ref)).toBeVisible();
  const posts: string[] = [];
  seller.on("request", (r) => { if (r.method() === "POST") posts.push(r.url().split("/orders/")[1]); });
  await step(seller, a.ref, "accept").dblclick({ delay: 20 }); // opens the sheet once
  await seller.locator('#sheet [data-min="15"]').click();
  await seller.locator("#accGo").dblclick({ delay: 20 });
  await expect(card(seller, a.ref)).toHaveCount(0);
  await seller.waitForTimeout(500);
  expect(posts).toEqual([a.ref + "/accept"]);
  // a slow server: tapping again and again while it works
  await seller.route("**/accept", async (r) => { await new Promise((ok) => setTimeout(ok, 1800)); await r.continue(); });
  posts.length = 0;
  await step(seller, b.ref, "accept").click();
  await seller.locator('#sheet [data-min="15"]').click();
  await seller.locator("#accGo").click();
  for (let i = 0; i < 2; i++) { await seller.waitForTimeout(650); await seller.locator("#accGo").click({ force: true }).catch(() => {}); }
  await expect(card(seller, b.ref)).toHaveCount(0);
  expect(posts).toEqual([b.ref + "/accept"]);
});

test("PN7 409: the message, and the list is asked for at once", async ({ context, page }) => {
  const o = await place(page);
  const seller = await open(context, "seller");
  await step(seller, o.ref, "reject").click();
  await seller.locator("#reason").fill("No buns");
  expect((await o.cancel()).ok()).toBeTruthy();
  const asked = seller.waitForRequest((r) => r.method() === "GET" && new URL(r.url()).pathname === "/api/seller/orders", { timeout: 2500 });
  await seller.locator("#rejGo").click();
  await expect(seller.locator("#toast")).toContainText("This order is cancelled");
  await asked;
  await expect(card(seller, o.ref)).toHaveCount(0);
  await expect(seller.locator("#sheet")).toHaveAttribute("aria-hidden", "true");
});

test("PN8 asking: one at a time, nothing drawn when nothing changed, a late answer does not undo a step", async ({ context, page }) => {
  const o = await place(page);
  // a list of its own, so that other tests do not change it
  const list = [{ ref: o.ref, id: o.id, store: "b-burger", title: "Burger Yard", status: "placed", mode: "delivery", pay: "card", total: 10, scheduled: null, placedAt: new Date().toISOString(), customer: "Ada", lines: [] }];
  const seller = await open(context, "seller");
  let now = 0, most = 0, asks = 0, wait = 0;
  await seller.route((u) => u.pathname === "/api/seller/orders", async (r) => { asks++; most = Math.max(most, ++now); const body = JSON.stringify(list); await new Promise((ok) => setTimeout(ok, wait)); now--; await r.fulfill({ contentType: "application/json", body }).catch(() => {}); });
  await expect(card(seller, o.ref)).toContainText("₺10.00", soon);
  await seller.evaluate(() => { (window as any).__draws = 0; new MutationObserver((m) => { if (m.some((x) => (x.target as Element).id === "view")) (window as any).__draws++; }).observe(document.getElementById("view")!, { childList: true }); });
  wait = 6500; asks = 0;
  await seller.waitForTimeout(16_000);
  expect(asks).toBeGreaterThanOrEqual(1);
  expect(asks).toBeLessThanOrEqual(2); // 5 s after the last answer, not every 5 s
  expect(most).toBe(1);
  expect(await seller.evaluate(() => (window as any).__draws)).toBe(0);
  // the step is taken while an older answer is still on its way
  await seller.route("**/accept", async (r) => { const answer = await r.fetch(); list[0].status = "accepted"; await r.fulfill({ response: answer }); });
  await seller.waitForRequest((r) => new URL(r.url()).pathname === "/api/seller/orders", { timeout: 15_000 });
  await accept(seller, o.ref);
  await expect(seller.locator("#toast")).toHaveText("Order accepted");
  await seller.waitForTimeout(7000); // the older answer would have landed by now
  await expect(card(seller, o.ref)).toHaveCount(0);
});

test("PN9 seller hidden: asks every 30 seconds and counts new orders in the title; at once when seen again", async ({ context, page }) => {
  const seller = await context.newPage();
  await seller.clock.install();
  await signIn(seller, "seller");
  let waiting = 2, asks = 0;
  const row = (i: number) => ({ ref: "00000000-0000-0000-0000-00000000000" + i, id: "F-00000" + i, title: "Burger Yard", status: "placed", mode: "delivery", pay: "card", total: 10, scheduled: null, placedAt: new Date().toISOString(), customer: "Ada", lines: [] });
  await seller.route((u) => u.pathname === "/api/seller/orders", async (r) => { asks++; await r.fulfill({ json: [...Array(waiting)].map((_, i) => row(i)).concat({ ...row(9), status: "accepted" }) }); });
  await seller.clock.runFor(5100);
  await expect(seller).toHaveTitle("(2) swipe seller");
  await hide(seller, true);
  asks = 0; waiting = 3;
  await seller.clock.runFor(29_000);
  expect(asks).toBe(0);
  await seller.clock.runFor(1500);
  await expect(seller).toHaveTitle("(3) swipe seller");
  expect(asks).toBe(1);
  await seller.waitForTimeout(200);
  await seller.clock.runFor(30_100);
  await expect.poll(() => asks).toBe(2);
  waiting = 0;
  await hide(seller, false);
  await expect(seller).toHaveTitle("swipe seller"); // no time has passed on the page's clock
  expect(asks).toBe(3);
  await seller.waitForTimeout(200);
  await seller.clock.runFor(5100);
  await expect.poll(() => asks).toBe(4);
});

test("PN10 courier hidden: no questions at all; at once when seen again", async ({ context }) => {
  const courier = await context.newPage();
  await courier.clock.install();
  await signIn(courier, "courier1");
  let asks = 0;
  courier.on("request", (r) => { if (r.url().includes("/api/courier/")) asks++; });
  await hide(courier, true);
  await courier.clock.runFor(120_000);
  await courier.waitForTimeout(300);
  expect(asks).toBe(0);
  await hide(courier, false);
  await expect.poll(() => asks).toBe(2); // own packages, then the free ones
  await expect(courier).toHaveTitle("swipe courier");
});

const evil = `<img src=x onerror="window.__hit=1"><b id="inj">"'&`;
async function clean(page: Page) {
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as any).__hit)).toBeUndefined();
  await expect(page.locator('#inj, img[src="x"]')).toHaveCount(0);
}
test("PN11 text typed by a customer is shown, never run", async ({ context, page }) => {
  const o = await place(page, { name: evil, note: evil, address: evil, sched: evil, pay: "door" });
  const seller = await open(context, "seller");
  for (const part of [".sub", ".lnote", ".tags"]) await expect(card(seller, o.ref).locator(part)).toContainText(evil);
  await clean(seller);
  await step(seller, o.ref, "reject").click();
  await clean(seller);
  await seller.locator("#reason").fill(evil);
  await seller.keyboard.press("Escape");
  await seller.waitForTimeout(700);
  await step(seller, o.ref, "reject").click();
  await expect(seller.locator("#reason")).toHaveValue(evil);
  await clean(seller);
  await api(page, "seller", o.ref, "accept"); await api(page, "seller", o.ref, "ready");
  const courier = await open(context, "courier1");
  await step(courier, o.ref, "claim").click(soon);
  await tab(courier, "mine");
  await expect(card(courier, o.ref).locator(".kv")).toContainText(evil);
  await clean(courier);
  await step(courier, o.ref, "pick-up").click();
  await step(courier, o.ref, "deliver").click();
  await expect(courier.locator("#sheet")).toContainText(evil);
  await clean(courier);
});

test("PN12 every text field of both answers is escaped", async ({ context }) => {
  const at = new Date().toISOString(), sale = { ref: evil, id: evil, store: evil, title: evil, mode: evil, pay: evil, total: 5, scheduled: evil, placedAt: at, customer: evil, lines: [{ item: evil, name: evil, qty: evil, opts: { [evil]: evil, list: [evil] }, note: evil }] };
  const pack = { ref: evil, id: evil, store: evil, title: evil, storeAddress: evil, items: evil, placedAt: evil, collect: evil, customer: evil, address: evil };
  const seller = await open(context, "seller"), courier = await open(context, "courier1");
  await seller.route((u) => u.pathname === "/api/seller/orders", (r) => r.fulfill({ json: ["placed", "accepted", "ready", evil].map((status, i) => ({ ...sale, ref: evil + i, status })) }));
  await courier.route((u) => u.pathname === "/api/courier/orders", (r) => r.fulfill({ json: ["ready", "picked_up", "delivered"].map((status, i) => ({ ...pack, ref: evil + i, status })) }));
  await courier.route("**/api/courier/orders/available", (r) => r.fulfill({ json: [{ ...pack, ref: evil + 9, status: "ready" }] }));
  for (const [p, tabs] of [[seller, ["new", "preparing", "ready", "history"]], [courier, ["available", "mine", "history"]]] as const) {
    for (const t of tabs) { await tab(p, t); await expect(p.locator(".order").first()).toContainText(evil, soon); await clean(p); }
  }
  // the server's own message goes to the toast as text
  await courier.route("**/claim", (r) => r.fulfill({ status: 409, json: { code: "x", detail: evil } }));
  await tab(courier, "available");
  await courier.locator('[data-step="claim"]').click();
  await expect(courier.locator("#toast")).toHaveText(evil);
  await clean(courier);
});

test("PN13 no connection: the last list stays, and it catches up", async ({ context, page }) => {
  const o = await place(page);
  const seller = await open(context, "seller");
  await expect(card(seller, o.ref)).toBeVisible();
  await seller.route((u) => u.pathname === "/api/seller/orders", (r) => r.abort());
  await expect(seller.locator(".offline")).toHaveText("No connection. Trying again.", soon);
  await expect(card(seller, o.ref)).toBeVisible();
  await seller.unrouteAll();
  await expect(seller.locator(".offline")).toHaveCount(0, soon);
});

test("PN14 signing out of a panel leaves the other sessions alone", async ({ context }) => {
  const seller = await open(context, "seller"), courier = await open(context, "courier1");
  let out = 0;
  // the answer is made up here: a real one would end the sessions of the tests that run beside this one
  await seller.route("**/api/auth/logout", (r) => { out++; return r.fulfill({ json: { ok: true } }); });
  await seller.locator("#out").click();
  await expect(seller.locator("#email")).toBeVisible();
  await expect(seller).toHaveTitle("swipe seller");
  expect(out).toBe(1);
  expect(await seller.evaluate(() => Object.keys(localStorage))).toEqual(["swipe.courier.auth"]);
  await courier.reload();
  await expect(courier.locator("#out")).toBeVisible();
  // a session that ended on the server
  await courier.route((u) => u.pathname === "/api/courier/orders", (r) => r.fulfill({ status: 401, body: "" }));
  await expect(courier.locator("#notice")).toHaveText("Your session has ended. Sign in again.", soon);
});

test("PN15 on a computer the panels keep the 440px phone frame, one list at a time and the tabs at the bottom; nothing scrolls sideways", async ({ browser, page }) => {
  const o = await place(page, { note: "n".repeat(200) });
  const big = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  /** What is drawn outside the centred frame. */
  const outside = () => big.evaluate(() => [...document.querySelectorAll<HTMLElement>(".app, .app *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && (r.left < (innerWidth - 440) / 2 - 1 || r.right > (innerWidth + 440) / 2 + 1); }).map((e) => e.className + " " + e.textContent!.trim().slice(0, 30)));
  const inFrame = async (tabs: string[]) => {
    for (const t of tabs) {
      await big.locator(`[data-tab="${t}"]`).click();
      await expect(big.locator(`[data-tab="${t}"]`)).toHaveAttribute("aria-current", "page");
      await expect(big.locator("[data-col]")).toHaveCount(1);
      await expect(big.locator(`[data-col="${t}"]`)).toBeVisible();
      expect(await outside(), t).toEqual([]);
      const bar = (await big.locator("#tabbar").boundingBox())!;
      expect([bar.x, bar.width, bar.y + bar.height], t).toEqual([420, 440, 900]);
    }
  };
  await signIn(big, "seller");
  await inFrame(["new", "preparing", "ready", "history"]);
  await big.locator('[data-tab="new"]').click();
  await step(big, o.ref, "reject").click(); // the sheet comes from the bottom, in the frame
  await expect.poll(async () => { const b = (await big.locator("#sheet").boundingBox())!; return [b.x, b.width, Math.round(b.y + b.height)]; }).toEqual([420, 440, 900]);
  await big.keyboard.press("Escape");
  await accept(big, o.ref);
  await big.locator('[data-tab="preparing"]').click();
  await expect(big.locator('[data-col="preparing"]').locator(`[data-order="${o.ref}"]`)).toBeVisible();
  for (const width of [360, 390, 768, 899, 900, 1024]) {
    await big.setViewportSize({ width, height: 800 });
    await big.waitForTimeout(100);
    expect(await big.evaluate(() => document.documentElement.scrollWidth), String(width)).toBeLessThanOrEqual(width);
  }
  await big.setViewportSize({ width: 1280, height: 900 });
  await signIn(big, "courier1");
  await inFrame(["available", "mine", "history"]);
  await big.context().close();
});
