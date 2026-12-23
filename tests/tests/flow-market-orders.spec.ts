/**
 * swipe market — one basket, one payment and a package per seller, each with a status of its own.
 * Needs the app running with the "dev" profile on a local database (guests, and the accounts of DevPeople):
 *   SERVICES_URL=http://localhost:8080/services/ npx playwright test tests/flow-market-orders.spec.ts
 */
import { test, expect, Page, BrowserContext } from "@playwright/test";

const URL_ = process.env.SERVICES_URL ?? "";
test.skip(!/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(URL_), "needs a local server with the dev profile");
test.describe.configure({ timeout: 70_000 });
const ORIGIN = URL_ ? new URL(URL_).origin : "";
const PASSWORD = "swipe-local-dev";
const soon = { timeout: 9_000 };
/** seller has Northwind Audio and Kadıköy Textile, seller2 the other three. */
type Who = "seller" | "seller2" | "courier1";

const go = async (page: Page, hash: string) => { await page.goto("about:blank"); await page.goto(URL_ + "#" + hash); await page.waitForLoadState("load"); };
const state = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("swipe.svc") || "{}"));
const head = (page: Page) => page.locator("#tHead");
const kv = (page: Page) => page.locator("dl.kv").last();
const pack = (page: Page, id: string) => page.locator(`[data-pack="${id}"]`);

/** [D1] The customer's 4-digit code of each order, read with the customer's own session, for the courier's last step. */
const codes: Record<string, string> = {};
const tokens: Record<string, string> = {};
async function step(page: Page, who: Who, ref: string, s: string, data?: object) {
  if (!data && s === "accept") data = { prepMinutes: 15 };
  if (!data && s === "deliver") data = { code: codes[ref], idChecked: true };
  if (!tokens[who]) tokens[who] = (await (await page.request.post(ORIGIN + "/api/auth/login", { data: { email: who + "@example.com", password: PASSWORD } })).json()).token;
  const r = await page.request.post(`${ORIGIN}/api/${who === "courier1" ? "courier" : "seller"}/orders/${ref}/${s}`, { data, headers: { Authorization: "Bearer " + tokens[who] } });
  expect(r.ok(), s + " " + (await r.text())).toBeTruthy();
}
const deliver = async (page: Page, who: Who, ref: string) => {
  for (const s of ["accept", "ready"]) await step(page, who, ref, s);
  for (const s of ["claim", "pick-up", "deliver"]) await step(page, "courier1", ref, s);
};
async function open(ctx: BrowserContext, who: Who) { // a panel keeps one session per browser, so seller2 needs a context of its own
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/${who === "courier1" ? "courier" : "seller"}/`);
  await page.locator("#email").fill(who + "@example.com");
  await page.locator("#password").fill(PASSWORD);
  await page.locator("#go").click();
  await expect(page.locator("#out")).toBeVisible();
  return page;
}
const card = (page: Page, ref: string) => page.locator(`[data-order="${ref}"]`);

type Pack = { id: string; ref: string; seller: string; title: string; total: number };
/** Charger (Northwind Audio, 449 + 49.99) and yoga mat (Peak Sports, 690), or other items; ends on the first package. */
async function buy(page: Page, o: { items?: string[]; promo?: boolean; pay?: string } = {}) {
  await go(page, "mhome");
  await expect(page.locator("#h1")).toBeVisible();
  await page.evaluate((items) => { const s = JSON.parse(localStorage.getItem("swipe.svc") || "{}"); (s.carts ??= {})["m-market"] = items.map((item, i) => ({ k: "k" + i, item, q: 1, opts: {}, note: "", repl: "best" })); localStorage.setItem("swipe.svc", JSON.stringify(s)); }, o.items ?? ["m2", "m7"]);
  await go(page, "checkout/m-market");
  if (o.pay) await page.locator(`[data-r="pay"][data-v="${o.pay}"]`).click();
  if (o.promo) { await page.locator("#promo").fill("SWIPE50"); await page.locator("#promoGo").click(); await expect(page.getByText("₺50 off applied")).toBeVisible(); }
  const answer = page.waitForResponse((r) => r.request().method() === "POST" && r.url().endsWith("/api/services/orders"));
  await page.locator("#place").click();
  const r = await answer, body = r.request().postDataJSON(), packages = (await r.json()).packages as Pack[];
  const mine = await page.evaluate(() => localStorage.getItem("swipe.auth"));
  for (const p of packages) codes[p.ref] = (await (await page.request.get(`${ORIGIN}/api/services/orders/${p.id}`, { headers: { Authorization: "Bearer " + mine } })).json()).code;
  await expect(page.locator("#tHead")).toBeVisible();
  return { body, packages };
}

test("MK1 a mixed basket: one payment, two packages that each seller moves on alone, up to the door", async ({ context, browser, page }) => {
  await go(page, "mhome");
  const { body, packages: [nw, sp] } = await buy(page);
  expect(body.address).toBe("Moda Caddesi 41, flat 6, Moda, Kadıköy, Buzzer 6, third floor");
  expect([nw.title, nw.total, sp.title, sp.total]).toEqual(["Northwind Audio", 498.99, "Peak Sports", 690]);
  await expect(head(page)).toHaveText("Order sent");
  await expect(page.getByText("One purchase, 2 packages")).toBeVisible();
  await expect(page.getByText("Paid together: ₺1,188.99")).toBeVisible();
  await expect(kv(page)).toContainText("Phone charger");
  await expect(kv(page)).not.toContainText("Yoga mat");
  await expect(kv(page)).toContainText("Total₺498.99");
  await expect(page.locator("#view")).not.toContainText(/7281|19:00|\bmin\b/);
  const s = await state(page);
  expect(s.orders.length).toBe(2);
  expect(s.inbox[0].d).toBe("2 packages: Northwind Audio, Peak Sports · ₺1,188.99");

  const other = await browser.newContext(), seller = await open(context, "seller"), seller2 = await open(other, "seller2");
  await expect(card(seller, nw.ref).locator("[data-svc]")).toHaveText("Market");
  await expect(card(seller, nw.ref)).not.toContainText(/Yoga|Peak|package/i);
  await expect(card(seller, sp.ref)).toHaveCount(0);
  await expect(card(seller2, sp.ref)).toContainText("Yoga mat");
  await expect(card(seller2, nw.ref)).toHaveCount(0);

  // the page of one package also follows the other one
  await card(seller2, sp.ref).locator('[data-step="accept"]').click();
  await seller2.locator('#sheet [data-min="15"]').click();
  await seller2.locator("#accGo").click();
  await expect(pack(page, sp.id)).toContainText("Preparing", soon);
  await expect(head(page)).toHaveText("Order sent");
  await step(page, "seller2", sp.ref, "ready");
  const courier = await open(context, "courier1");
  await expect(card(courier, sp.ref)).toContainText("Acıbadem Caddesi 90, Üsküdar");
  for (const x of ["claim", "pick-up"]) await step(page, "courier1", sp.ref, x);
  await pack(page, sp.id).click();
  await expect(head(page)).toHaveText("On the way", soon);
  await step(page, "courier1", sp.ref, "deliver");
  await expect(head(page)).toHaveText("Delivered", soon);
  await expect(pack(page, nw.id)).toContainText("Order sent");

  await go(page, "orders");
  await expect(page.locator(`[data-go="track/${nw.id}"]`)).toContainText("package 1 of 2");
  await expect(page.locator(`[data-go="track/${sp.id}"]`)).toContainText("package 2 of 2");
  await expect(page.locator(`[data-go="track/${sp.id}"] .stt`)).toHaveText("Delivered");
  await page.goto(ORIGIN + "/");
  await expect(page.locator("#lvT")).toHaveText("Northwind Audio");
  await expect(page.locator("#lvS")).toHaveText("Order sent");
  await expect(page.locator("#lvE")).toBeHidden();
  await other.close();
});

test("MK2 one seller rejects: the note names them and says the rest goes on", async ({ page }) => {
  const { packages: [nw, sp] } = await buy(page, { pay: "balance" });
  const before = (await state(page)).balance;
  await step(page, "seller2", sp.ref, "accept");
  await step(page, "seller", nw.ref, "reject", { reason: "No chargers left" });
  await expect(head(page)).toHaveText("Rejected", soon);
  await expect(page.locator("#tSub")).toContainText("The seller said: “No chargers left”. ₺498.99 is back in your SwipeFinance balance.");
  await expect(page.locator("#restNote")).toHaveText("Only the package from Northwind Audio was rejected. The package from Peak Sports is not affected and is still coming.");
  await expect(pack(page, sp.id)).toContainText("Preparing");
  await expect.poll(async () => (await state(page)).balance, soon).toBeCloseTo(before + 498.99, 2);
  const note = (await state(page)).inbox.filter((n: any) => n.id === "rej-" + nw.id);
  expect(note.length).toBe(1);
  expect(note[0].t).toBe("Market: package from Northwind Audio rejected");
  expect(note[0].d).toContain("The package from Peak Sports is not affected and is still coming.");
  await go(page, "home");
  await expect(page.locator(".live [data-rest]")).toContainText("Peak Sports is not affected");
  await go(page, "track/" + sp.id);
  await expect(page.locator("#restNote")).toHaveCount(0);
  await expect(pack(page, nw.id)).toContainText("Rejected");
  // the page of the rejected package goes on following the other one
  await go(page, "track/" + nw.id);
  await step(page, "seller2", sp.ref, "ready");
  for (const x of ["claim", "pick-up", "deliver"]) await step(page, "courier1", sp.ref, x);
  await expect(page.locator("#restNote")).toContainText("The package from Peak Sports was delivered.", soon);
});

test("MK3 the swipe home hears of a rejection first and writes the same note", async ({ page }) => {
  const { packages: [nw] } = await buy(page);
  await page.goto(ORIGIN + "/");
  await expect(page.locator("#lvS")).toHaveText("Order sent");
  await step(page, "seller", nw.ref, "reject", { reason: "No chargers left" });
  await page.reload();
  await expect(page.locator("#lvS")).toHaveText("Rejected", soon);
  await expect(page.locator("#lvT")).toHaveText("Northwind Audio · 1 more on the way");
  await expect.poll(async () => (await state(page)).inbox.filter((n: any) => n.t === "Market: package from Northwind Audio rejected" && /Peak Sports is not affected/.test(n.d)).length, soon).toBe(1);
  await go(page, "inbox");
  await page.waitForTimeout(1500);
  expect((await state(page)).inbox.filter((n: any) => n.id === "rej-" + nw.id).length).toBe(1);
});

test("MK4 SWIPE50 is shared, and one package can be cancelled alone", async ({ page }) => {
  const { packages: [nw, sp] } = await buy(page, { promo: true, pay: "balance" });
  expect(Math.round((nw.total + sp.total) * 100)).toBe(113899);
  await expect(kv(page)).toContainText("Promo−₺19.71");
  await expect(kv(page)).toContainText("Total₺479.28");
  await page.locator("#cancelBtn").click();
  await expect(page.locator("#sheet")).toContainText("Your other packages are not cancelled.");
  await page.locator("#cYes").click();
  await expect(head(page)).toHaveText("Cancelled");
  await expect(page.locator("#restNote")).toContainText("Only the package from Northwind Audio was cancelled.");
  await pack(page, sp.id).click();
  await expect(head(page)).toHaveText("Order sent");
  await expect(page.locator("#cancelBtn")).toBeVisible();
});

test("MK5 returns and help follow the real delivery", async ({ page }) => {
  const { packages: [nw] } = await buy(page, { items: ["m2"] }); // one seller: no word about packages
  await expect(page.locator("#packs")).toHaveCount(0);
  await expect(page.locator('[data-go^="mreturn"]')).toHaveCount(0);
  await go(page, "mreturn/" + nw.id);
  await expect(page.locator(".empty")).toHaveText("You can return an item once this package is delivered.");
  await go(page, "help/" + nw.id);
  await expect(page.locator("#view")).toContainText("Not delivered yet");
  await deliver(page, "seller", nw.ref);
  await go(page, "track/" + nw.id);
  await expect(head(page)).toHaveText("Delivered", soon);
  const until = await page.evaluate(() => new Date(Date.now() + 3 * 3600e3 + 15 * 864e5).toISOString().slice(8, 10).replace(/^0/, ""));
  await expect(page.locator("#view")).toContainText(new RegExp(`Free returns until \\w+ ${until} \\w+`));
  await page.locator('[data-go^="mreturn"]').click();
  await expect(page.locator("[data-ret]")).toHaveCount(1);
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("swipe.svc")!); s.orders[0].srv.deliveredAt -= 16 * 864e5; localStorage.setItem("swipe.svc", JSON.stringify(s)); });
  await page.route("**/api/services/orders*", (r) => r.abort()); await page.route("**/api/state/**", (r) => r.abort());
  await go(page, "mreturn/" + nw.id);
  await expect(page.locator(".empty")).toHaveText("The 15 days for returning this package are over.");
});

test("MK6 an item out of stock is not offered for return, and a double tap buys once", async ({ page }) => {
  let posts = 0;
  page.on("request", (r) => { if (r.method() === "POST" && r.url().endsWith("/api/services/orders")) posts++; });
  await go(page, "mhome");
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("swipe.svc") || "{}"); (s.carts ??= {})["m-market"] = [["k0", "m2", {}], ["k1", "m1", { Colour: "Black" }]].map(([k, item, opts]) => ({ k, item, q: 1, opts, note: "" })); localStorage.setItem("swipe.svc", JSON.stringify(s)); });
  await go(page, "checkout/m-market");
  await page.locator('[data-r="pay"][data-v="card"]').click();
  const answer = page.waitForResponse((r) => r.request().method() === "POST" && r.url().endsWith("/api/services/orders"));
  await page.locator("#place").dblclick();
  const [nw] = (await (await answer).json()).packages as Pack[];
  await expect(head(page)).toBeVisible();
  expect(posts).toBe(1);
  await step(page, "seller", nw.ref, "accept");
  await step(page, "seller", nw.ref, "out-of-stock", { line: "k0" });
  await step(page, "seller", nw.ref, "ready");
  for (const x of ["claim", "pick-up", "deliver"]) await step(page, "courier1", nw.ref, x);
  await expect(head(page)).toHaveText("Delivered", soon);
  await go(page, "mreturn/" + nw.id);
  await expect(page.locator("[data-ret]")).toHaveCount(1);
  await expect(page.locator("#view")).toContainText("Wireless earbuds");
  await expect(page.locator("#view")).not.toContainText("Phone charger");
});
