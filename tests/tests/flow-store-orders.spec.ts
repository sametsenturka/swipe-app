/**
 * swipe express, water and flowers — orders with a real status, from the customer's page to the seller and courier panels.
 * Out of stock and "not delivered" are in here too, for these services and for food.
 * Needs the app running with the "dev" profile on a local database (guests, and the accounts of DevPeople):
 *   SERVICES_URL=http://localhost:8080/services/ npx playwright test tests/flow-store-orders.spec.ts
 */
import { test, expect, Page, BrowserContext } from "@playwright/test";

const URL_ = process.env.SERVICES_URL ?? "";
test.skip(!/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(URL_), "needs a local server with the dev profile");
test.describe.configure({ timeout: 70_000 });
const ORIGIN = URL_ ? new URL(URL_).origin : "";
const PASSWORD = "swipe-local-dev";
const soon = { timeout: 9_000 }; // the customer's page asks every 4 seconds, the panels every 5
type Who = "seller" | "courier1";

const go = async (page: Page, hash: string) => { await page.goto("about:blank"); await page.goto(URL_ + "#" + hash); await page.waitForLoadState("load"); };
const state = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("swipe.svc") || "{}"));
const mine = (page: Page) => page.evaluate(() => localStorage.getItem("swipe.auth"));
const head = (page: Page) => page.locator("#tHead");
const sub = (page: Page) => page.locator("#tSub");
const kv = (page: Page) => page.locator("dl.kv").last();
const lira = (n: number) => "₺" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** [D1] The customer's 4-digit code of each order, read with the customer's own session, for the courier's last step. */
const codes: Record<string, string> = {};
const tokens: Record<string, string> = {};
async function step(page: Page, ref: string, s: string, data?: object) {
  if (!data && s === "accept") data = { prepMinutes: 15 };
  if (!data && s === "deliver") data = { code: codes[ref], idChecked: true };
  const who: Who = ["accept", "reject", "ready", "out-of-stock"].includes(s) ? "seller" : "courier1";
  if (!tokens[who]) tokens[who] = (await (await page.request.post(ORIGIN + "/api/auth/login", { data: { email: who + "@example.com", password: PASSWORD } })).json()).token;
  const r = await page.request.post(`${ORIGIN}/api/${who === "seller" ? "seller" : "courier"}/orders/${ref}/${s}`, { data, headers: { Authorization: "Bearer " + tokens[who] } });
  expect(r.ok(), s + " " + (await r.text())).toBeTruthy();
}
const steps = async (page: Page, ref: string, ...all: string[]) => { for (const s of all) await step(page, ref, s); };

async function open(ctx: BrowserContext, who: Who) {
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/${who === "seller" ? "seller" : "courier"}/`);
  await page.locator("#email").fill(who + "@example.com");
  await page.locator("#password").fill(PASSWORD);
  await page.locator("#go").click();
  await expect(page.locator("#out")).toBeVisible();
  return page;
}
const tab = (page: Page, t: string) => page.locator(`[data-tab="${t}"]`).click();
const card = (page: Page, ref: string) => page.locator(`[data-order="${ref}"]`);
const press = async (page: Page, ref: string, s: string) => {
  await card(page, ref).locator(`[data-step="${s}"]`).first().click();
  if (s === "accept") { await page.locator('#sheet [data-min="15"]').click(); await page.locator("#accGo").click(); } // [T2]
};
/** [D1, D2] The courier's last step: the customer's code, and the ID check where the sheet asks for it. */
async function handOver(page: Page, ref: string) {
  await page.locator("#code").fill(codes[ref]);
  if (await page.locator("#idChecked").count()) await page.locator("#idChecked").click();
  await page.locator("#delGo").click();
}

/** Presses the button that pays and gives the order as the browser sent it. */
async function pay(page: Page) {
  const sent = page.waitForRequest((r) => r.method() === "POST" && r.url().endsWith("/api/services/orders"));
  await page.locator("#place").click();
  const body = (await sent).postDataJSON();
  await expect(page.locator("#h1")).toHaveText("Your order");
  const o = (await state(page)).orders[0];
  const r = await page.request.get(`${ORIGIN}/api/services/orders/${o.id}`, { headers: { Authorization: "Bearer " + (await mine(page)) } });
  const j = await r.json();
  codes[j.ref] = j.code;
  return { id: o.id as string, ref: j.ref as string, total: o.total as number, body };
}
/** Changes the kept state, as a page that was opened before would have left it; read again by the next go(). */
const change = (page: Page, how: (s: any, arg: any) => void, arg?: unknown) => page.evaluate(([how, arg]) => {
  const s = JSON.parse(localStorage.getItem("swipe.svc") || "{}"); s.carts ??= {}; new Function("s", "arg", `(${how})(s, arg)`)(s, arg); localStorage.setItem("swipe.svc", JSON.stringify(s)); }, [how.toString(), arg] as [string, unknown]);
/** Fills the basket of this store: the same item twice is one line of two. */
const add = async (page: Page, store: string, ...items: string[]) => {
  await go(page, "store/" + store);
  await expect(page.locator("#h1")).toBeVisible();
  await change(page, (s, [store, items]) => { s.carts[store] = [...new Set(items)].map((item: any, i) => ({ k: "k" + i, item, q: items.filter((x: any) => x === item).length, opts: {}, note: "", repl: "best" })); }, [store, items]);
};
const later = async (page: Page, slot: string) => { await page.locator('[data-when="later"]').click(); await page.locator(`[data-slot="${slot}"]`).click(); };
const by = (page: Page, how: string) => page.locator(`[data-r="pay"][data-v="${how}"]`).click();
async function recipient(page: Page, o: { to?: string; ad?: string; msg?: string; anon?: boolean } = {}) {
  await page.locator("#fTo").fill(o.to ?? "Ayşe Demir");
  await page.locator("#fPh").fill("0532 123 45 67");
  await page.locator("#fAd").fill(o.ad ?? "Bağdat Caddesi 210, Suadiye");
  await page.locator("#fMsg").fill(o.msg ?? "Happy birthday!");
  if (o.anon) await page.locator("[data-fanon]").click();
}
/** The same words on Activity, the services home and the swipe home. */
async function everywhere(page: Page, id: string, words: string) {
  await go(page, "orders");
  await expect(page.locator(`[data-go="track/${id}"] .stt`)).toHaveText(words.replace(/ for .*/, "")); // the row has the time in its second line
  await go(page, "home");
  if (words === "Delivered") await expect(page.locator(".live")).toHaveCount(0); // over, as for food
  else await expect(page.locator(".live b")).toContainText(words);
  await page.goto(ORIGIN + "/");
  await expect(page.locator("#lvS")).toHaveText(words);
  await go(page, "track/" + id);
}

test("SO1 express: from basket to door, with what to do per item and the age check", async ({ context, page }) => {
  await add(page, "x-swipe", "x10", "x32");
  await go(page, "cart/x-swipe");
  await expect(page.getByText("Choose for me later")).toHaveCount(0);
  const ask = page.locator("[data-lrepl]");
  await expect(ask).toHaveCount(2);
  await expect(ask.first()).toHaveText("If out of stock: best match");
  await ask.first().click();
  await page.locator('#sheet [data-r="lrepl"][data-v="refund"]').click();
  await expect(ask.first()).toHaveText("If out of stock: refund the item");
  await expect(ask.last()).toHaveText("If out of stock: best match");
  await go(page, "checkout/x-swipe");
  const { id, ref, body } = await pay(page);
  expect(body.lines.map((l: any) => l.repl)).toEqual(["refund", "best"]);
  expect(body.address).toContain("Moda Caddesi 41, flat 6");
  await expect(head(page)).toHaveText("Order received");
  await expect(sub(page)).toContainText("Waiting for the store to accept");
  // an hour later it is still waiting: the timer is gone
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("swipe.svc")!); s.orders[0].at -= 3600e3; localStorage.setItem("swipe.svc", JSON.stringify(s)); });
  await everywhere(page, id, "Order received");
  await expect(page.locator("#cancelBtn")).toBeVisible();

  const seller = await open(context, "seller"), courier = await open(context, "courier1"), c = card(seller, ref);
  await expect(c.locator("[data-svc]")).toHaveText("Express");
  await expect(c.locator(".lines li").nth(0)).toContainText("If out of stock: refund the item");
  await expect(c.locator(".lines li").nth(1)).toContainText("If out of stock: best match");
  await press(seller, ref, "accept");
  await expect(card(seller, ref)).toHaveCount(0);
  await expect(sub(page)).toContainText("We are picking your items", soon);
  await expect(page.locator("#cancelBtn")).toHaveCount(0);
  await tab(seller, "preparing");
  await press(seller, ref, "ready");
  await expect(head(page)).toHaveText("Packed", soon);
  await expect(card(courier, ref)).toContainText("Check ID", soon);
  await expect(card(courier, ref).locator("[data-svc]")).toHaveText("Express");
  await press(courier, ref, "claim");
  await tab(courier, "mine");
  await expect(card(courier, ref)).toContainText("Check ID");
  await press(courier, ref, "pick-up");
  await expect(head(page)).toHaveText("On the way", soon);
  await expect(page.locator(".driver")).toContainText("Dev");
  await everywhere(page, id, "On the way");
  await expect(page.locator("#view")).not.toContainText(/Selin|Replaced/);
  await press(courier, ref, "deliver");
  await expect(courier.locator("#sheet")).toContainText("I checked their ID");
  await courier.locator("#code").fill(codes[ref]);
  await courier.locator("#delGo").click();
  await expect(courier.locator("#idCheckedErr")).toHaveText("Check their ID first.");
  await handOver(courier, ref);
  await expect(head(page)).toHaveText("Delivered", soon);
  await everywhere(page, id, "Delivered");
  await expect(page.locator("#view")).not.toContainText(/Selin|Replaced/);
});

test("SO2 express: an old \"ask me later\" choice counts as a refund, and one choice sets every item", async ({ page }) => {
  await add(page, "x-swipe", "x10", "x32");
  await change(page, (s) => { s.repl = "pick"; s.carts["x-swipe"].forEach((l: any) => { l.repl = "pick"; }); });
  await go(page, "cart/x-swipe");
  await expect(page.locator("[data-lrepl]").first()).toHaveText("If out of stock: refund the item");
  await expect(page.locator('[data-r="repl"][data-v="refund"]')).toHaveAttribute("aria-checked", "true");
  await page.locator('[data-r="repl"][data-v="best"]').click();
  await expect(page.locator("[data-lrepl]").last()).toHaveText("If out of stock: best match");
  await change(page, (s) => s.carts["x-swipe"].forEach((l: any) => { l.repl = "pick"; }));
  await go(page, "checkout/x-swipe");
  expect((await pay(page)).body.lines.map((l: any) => l.repl)).toEqual(["refund", "refund"]);
});

test("SO3 out of stock: the seller asks once more, the customer sees the item and the money", async ({ context, page }) => {
  await add(page, "x-swipe", "x10", "x32");
  await go(page, "checkout/x-swipe");
  await by(page, "balance");
  const { id, ref, total } = await pay(page);
  const before = (await state(page)).balance;
  const seller = await open(context, "seller");
  await expect(card(seller, ref).locator('[data-step="out-of-stock"]')).toHaveCount(0); // first accept
  await press(seller, ref, "accept");
  await tab(seller, "preparing");
  await expect(card(seller, ref).locator('[data-step="out-of-stock"]')).toHaveCount(2);
  await card(seller, ref).locator('[data-step="out-of-stock"]').nth(1).click();
  await expect(seller.locator("#sheet")).toContainText("1 × Red wine");
  await seller.getByRole("button", { name: "Not yet" }).click();
  await seller.waitForTimeout(700);
  let posts = 0;
  seller.on("request", (r) => { if (r.url().endsWith("/out-of-stock")) posts++; });
  await card(seller, ref).locator('[data-step="out-of-stock"]').nth(1).click();
  await seller.locator("#yes").dblclick();
  await expect(seller.locator("#toast")).toHaveText("Item taken out");
  expect(posts).toBe(1);
  await expect(card(seller, ref).locator(".lines .out")).toContainText("Red wineOut of stock · ₺449.90 refunded");
  await expect(card(seller, ref).locator('[data-step="out-of-stock"]')).toHaveCount(0); // the last one can not go
  await expect(card(seller, ref).locator(".kv")).toContainText("New total" + lira(total - 449.9));

  await expect(page.locator("#outNote")).toContainText("1 × Red wine", soon);
  await expect(page.locator("#outNote")).toContainText("₺449.90 is back in your SwipeFinance balance.");
  await expect(kv(page)).toContainText("Out of stock: Red wine−₺449.90");
  await expect(kv(page)).toContainText("Total" + lira(total - 449.9));
  await expect.poll(async () => (await state(page)).balance, soon).toBeCloseTo(before + 449.9, 2);
  await go(page, "orders");
  await expect(page.locator(`[data-go="track/${id}"]`)).toContainText(lira(total - 449.9));

  // help is only about what came; the package has no wine any more
  await steps(page, ref, "ready", "claim");
  const courier = await open(context, "courier1");
  await tab(courier, "mine");
  await expect(card(courier, ref)).not.toContainText("Check ID");
  await steps(page, ref, "pick-up", "deliver");
  await go(page, "track/" + id);
  await expect(head(page)).toHaveText("Delivered", soon);
  await go(page, "help/" + id);
  await page.locator('[data-r="hk"][data-v="missing"]').click();
  await expect(page.locator("[data-hi]")).toHaveCount(1);
});

test("SO4 water: deposit in the basket, at checkout and on the order; three stages; empties for the courier", async ({ context, page }) => {
  await add(page, "w-erikli", "w1", "w1", "w1", "w3");
  await go(page, "cart/w-erikli");
  await expect(kv(page)).toContainText("Bottle deposit₺300.00"); // one empty at home
  await go(page, "checkout/w-erikli");
  await expect(kv(page)).toContainText("Bottle deposit₺300.00");
  await expect(page.locator("#view")).toContainText("with your next order and you pay no deposit for that bottle");
  await expect(page.locator("#view")).not.toContainText(/refunded when/);
  const more = page.locator('[data-empt="1"]');
  await more.click(); await more.click();
  await expect(more).toBeDisabled(); // 3 bottles, 3 empties
  await expect(kv(page)).not.toContainText("Bottle deposit");
  await page.locator('[data-empt="-1"]').click();
  await expect(kv(page)).toContainText("Bottle deposit₺150.00");
  await later(page, "1-12");
  await by(page, "door");
  const { id, ref, total, body } = await pay(page);
  expect(body.extra.empties).toBe(2);
  expect(total).toBe(435 + 99 + 150 + body.tip);
  await expect(kv(page)).toContainText("Bottle deposit₺150.00");
  await expect(page.locator("#view")).toContainText("Have 2 empty bottles ready");
  await expect(sub(page)).toContainText("tomorrow 12:00–15:00");

  const seller = await open(context, "seller"), courier = await open(context, "courier1");
  await expect(card(seller, ref).locator("[data-svc]")).toHaveText("Water");
  await expect(card(seller, ref)).toContainText("For tomorrow 12:00–15:00");
  await step(page, ref, "accept");
  await expect(sub(page)).toContainText("The dealer has accepted", soon);
  await everywhere(page, id, "Accepted for tomorrow 12:00–15:00");
  await step(page, ref, "ready");
  await expect(head(page)).toHaveText("Order sent", soon);
  await press(courier, ref, "claim");
  await tab(courier, "mine");
  const c = card(courier, ref);
  await expect(c).toContainText("Empty bottles to take back2");
  await expect(c).toContainText("Collect at the door" + lira(total));
  await expect(c).toContainText("For tomorrow 12:00–15:00");
  await press(courier, ref, "pick-up");
  await expect(head(page)).toHaveText("On the way", soon);
  await press(courier, ref, "deliver");
  await expect(courier.locator("#sheet")).toContainText("Take back 2 empty bottles.");
  await handOver(courier, ref);
  await expect(head(page)).toHaveText("Delivered", soon);
  await everywhere(page, id, "Delivered");
});

test("SO5 water: bottles out of stock take their deposit off what is paid at the door", async ({ page }) => {
  await add(page, "w-erikli", "w1", "w1", "w3");
  await go(page, "checkout/w-erikli");
  await by(page, "door");
  const { ref, total, body } = await pay(page);
  await step(page, ref, "accept");
  await step(page, ref, "out-of-stock", { line: body.lines[0].k });
  await expect(page.locator("#outNote")).toContainText("You pay ₺440.00 less at the door.", soon); // 2 × 145 + 1 deposit
  await expect(kv(page)).toContainText("Total" + lira(total - 440));
  await expect(page.locator("#view")).not.toContainText("empty bottle");
});

test("SO6 water: fewer bottles in the basket means fewer empties", async ({ page }) => {
  await add(page, "w-erikli", "w1", "w1", "w3");
  await go(page, "checkout/w-erikli");
  await page.locator('[data-empt="1"]').click();
  await go(page, "cart/w-erikli");
  await expect(kv(page)).toContainText("Bottle deposit₺150.00"); // checkout starts again with the one empty at home
  await change(page, (s) => { s.carts["w-erikli"][0].q = 1; });
  await go(page, "checkout/w-erikli");
  await expect(page.locator('[data-empt="1"]')).toBeDisabled();
  const one = await pay(page);
  expect(one.body.extra.empties).toBe(1);
  await add(page, "w-erikli", "w3", "w3");
  await go(page, "checkout/w-erikli");
  await expect(page.locator("[data-empt]")).toHaveCount(0);
  expect((await pay(page)).body.extra.empties ?? 0).toBe(0);
});

test("SO7 flowers: the courier goes to the recipient, the seller has the card, the address can change", async ({ context, page }) => {
  await add(page, "c-flora", "c3");
  await go(page, "cart/c-flora");
  await expect(page.locator("#view")).toContainText("Delivery to the recipient");
  await go(page, "checkout/c-flora");
  await expect(page.locator('#view [data-sheet="addr"]')).toHaveCount(0);
  await recipient(page);
  await later(page, "1-10");
  const { id, ref, body } = await pay(page);
  expect(body.address).toBeUndefined();
  await expect(sub(page)).toContainText("tomorrow 10:00–14:00");
  const seller = await open(context, "seller"), courier = await open(context, "courier1");
  const s = card(seller, ref);
  await expect(s.locator("[data-svc]")).toHaveText("Flowers");
  await expect(s).toContainText("For tomorrow 10:00–14:00");
  await expect(s.locator("[data-card]")).toHaveText("Card message: Happy birthday!");
  await expect(s).not.toContainText(/Ayşe|0532|Bağdat/);

  await page.locator("[data-faddr]").click();
  await page.locator("#address").fill("Moda");
  await page.locator("#faGo").click();
  await expect(page.locator("#addressErr")).toHaveText("Enter the full address.");
  await page.locator("#address").fill("Bahariye Caddesi 9, Kadıköy");
  await page.locator("#faGo").click();
  await expect(page.locator("#toast")).toHaveText("Address changed");
  await expect(page.locator("#view")).toContainText("Bahariye Caddesi 9, Kadıköy");
  await steps(page, ref, "accept", "ready");
  await expect(card(courier, ref)).toBeVisible(soon);
  await expect(card(courier, ref)).not.toContainText(/Ayşe|0532|Bahariye/);
  await press(courier, ref, "claim");
  await tab(courier, "mine");
  const c = card(courier, ref);
  for (const t of ["RecipientAyşe Demir", "0532 123 45 67", "Bahariye Caddesi 9, Kadıköy", "For tomorrow 10:00–14:00"]) await expect(c).toContainText(t);
  await expect(c).not.toContainText("Happy birthday");
  await expect(c.locator('a[href="tel:05321234567"]')).toBeVisible();

  // the courier picks up while the sheet is open: the change is refused and the page catches up
  await page.locator("[data-faddr]").click();
  await step(page, ref, "pick-up");
  await page.locator("#address").fill("Too Late Sokak 1, Moda");
  await page.locator("#faGo").click();
  await expect(head(page)).toHaveText("On the way", soon);
  await expect(page.locator("#view")).toContainText("Bahariye Caddesi 9, Kadıköy");
  await expect(page.locator("[data-faddr]")).toHaveCount(0);
  await step(page, ref, "deliver");
  await expect(sub(page)).toContainText("Delivered to Ayşe Demir at", soon);
  await expect(page.locator("#view")).not.toContainText(/photo/i);
  await tab(courier, "history");
  await expect(card(courier, ref)).toBeVisible(soon);
  await expect(card(courier, ref)).not.toContainText(/Ayşe|0532|Bahariye/);
  await everywhere(page, id, "Delivered");
});

test("SO8 anonymous flowers: neither panel gets the sender's name", async ({ context, page }) => {
  const name = "Zerrin Gizli" + Date.now();
  await go(page, "home");
  const token = (await (await page.request.post(ORIGIN + "/api/auth/register", { data: { name, email: `z${Date.now()}@example.com`, password: "a-long-password" } })).json()).token;
  await page.evaluate((t) => { localStorage.clear(); localStorage.setItem("swipe.auth", t); }, token);
  const seen: string[] = [];
  context.on("response", async (r) => { if (/\/api\/(seller|courier)\//.test(r.url())) seen.push(await r.text().catch(() => "")); });
  await add(page, "c-flora", "c3");
  await go(page, "checkout/c-flora");
  await recipient(page, { anon: true });
  const { ref } = await pay(page);
  const seller = await open(context, "seller"), courier = await open(context, "courier1");
  await expect(card(seller, ref)).toContainText("Anonymous sender");
  await press(seller, ref, "accept");
  await step(page, ref, "ready");
  await expect(card(courier, ref)).toBeVisible(soon);
  await press(courier, ref, "claim");
  await tab(courier, "mine");
  await expect(card(courier, ref)).toContainText("Ayşe Demir");
  await press(courier, ref, "pick-up");
  await expect(card(courier, ref)).toContainText("On the way");
  expect(seen.length).toBeGreaterThan(4);
  expect(seen.join("")).toContain(ref);
  expect(seen.join("")).not.toContain("Zerrin");
});

for (const [svc, store, items] of [["food", "b-doner", ["f13", "f13"]], ["express", "x-swipe", ["x10", "x32"]], ["water", "w-erikli", ["w1", "w3"]], ["flowers", "c-flora", ["c3"]]] as [string, string, string[]][])
  test(`SO9 ${svc}: not delivered, with a reason and the money back`, async ({ context, page }) => {
    await add(page, store, ...items);
    await go(page, "checkout/" + store);
    if (svc === "flowers") await recipient(page);
    await by(page, "balance");
    const { id, ref, total } = await pay(page);
    const after = (await state(page)).balance;
    await steps(page, ref, "accept", "ready", "claim");
    const courier = await open(context, "courier1");
    await tab(courier, "mine");
    await expect(card(courier, ref).locator('[data-step="undelivered"]')).toHaveCount(0);
    await press(courier, ref, "pick-up");
    let posts = 0;
    courier.on("request", (r) => { if (r.url().endsWith("/undelivered")) posts++; });
    await press(courier, ref, "undelivered");
    await courier.locator("#notGo").click();
    await expect(courier.locator("#whyErr")).toHaveText("Choose a reason.");
    await courier.locator('[data-why="no_id"]').click();
    await courier.locator('[data-why="nobody_home"]').click();
    await expect(courier.locator('#sheet [aria-checked="true"]')).toHaveCount(1);
    expect(posts).toBe(0);
    await courier.locator("#notGo").dblclick();
    await expect(courier.locator("#toast")).toHaveText("Marked as not delivered");
    expect(posts).toBe(1);
    await tab(courier, "history");
    await expect(card(courier, ref)).toContainText("Not delivered");
    await expect(card(courier, ref)).toContainText("Nobody was home");

    await expect(head(page)).toHaveText("Not delivered", soon);
    await expect(sub(page)).toHaveText(`The courier could not deliver your order. Nobody was home. ${lira(total)} is back in your SwipeFinance balance.`);
    await expect.poll(async () => (await state(page)).balance, soon).toBeCloseTo(after + total, 2);
    await everywhere(page, id, "Not delivered");
    const notes = (await state(page)).inbox.filter((n: any) => n.id === "und-" + id);
    expect(notes).toHaveLength(1);
    expect(notes[0].t).toBe(({ food: "Food", express: "Express", water: "Water", flowers: "Flowers" } as any)[svc] + ": order not delivered");
    await go(page, "help/" + id);
    await expect(page.locator("#helpGo")).toHaveCount(0);
    const seller = await open(context, "seller");
    await tab(seller, "history");
    await expect(card(seller, ref)).toContainText("Not delivered");
    await expect(card(seller, ref)).toContainText("Nobody was home");
  });

test("SO10 not delivered at the door: nothing to collect and nothing charged", async ({ context, page }) => {
  await add(page, "w-erikli", "w1", "w3");
  await go(page, "checkout/w-erikli");
  await by(page, "door");
  const { ref } = await pay(page);
  await steps(page, ref, "accept", "ready", "claim", "pick-up");
  await step(page, ref, "undelivered", { reason: "wrong_address" });
  await expect(sub(page)).toHaveText("The courier could not deliver your order. The address was wrong. You were not charged.", soon);
  const courier = await open(context, "courier1");
  await tab(courier, "history");
  await expect(card(courier, ref)).not.toContainText("₺");
});

for (const [svc, store, items] of [["express", "x-swipe", ["x10", "x32"]], ["water", "w-erikli", ["w1", "w3"]], ["flowers", "c-flora", ["c3"]]] as [string, string, string[]][])
  test(`SO11 ${svc}: cancel while it waits, and a rejection the customer reads`, async ({ page }) => {
    for (const end of ["cancel", "reject"]) {
      await add(page, store, ...items);
      const start = (await state(page)).balance;
      await go(page, "checkout/" + store);
      if (svc === "flowers") await recipient(page);
      await by(page, "balance");
      const { id, ref, total } = await pay(page);
      if (end === "cancel") {
        await page.locator("#cancelBtn").click();
        await page.locator("#sheet .btn.danger, #sheet [data-cancelyes], #sheet #cYes").first().click();
        await expect(head(page)).toHaveText("Cancelled");
      } else {
        await step(page, ref, "reject", { reason: "We <b>closed</b> early" });
        await expect(head(page)).toHaveText("Rejected", soon);
        await expect(sub(page)).toContainText("said: “We <b>closed</b> early”. " + lira(total) + " is back");
        await everywhere(page, id, "Rejected");
      }
      await expect.poll(async () => (await state(page)).balance, soon).toBeCloseTo(start, 2);
    }
  });

const evil = `<img src=x onerror="window.__hit=1"><b id="inj">"'&`;
test("SO12 what people write is shown, never run: recipient, address and card message", async ({ context, page }) => {
  await add(page, "c-flora", "c3");
  await go(page, "checkout/c-flora");
  await recipient(page, { to: evil, ad: evil, msg: evil });
  const { ref } = await pay(page);
  const seller = await open(context, "seller"), courier = await open(context, "courier1");
  await expect(card(seller, ref).locator("[data-card]")).toHaveText("Card message: " + evil);
  await steps(page, ref, "accept", "ready", "claim");
  await tab(courier, "mine");
  await expect(card(courier, ref)).toContainText(evil, soon);
  await page.locator("[data-faddr]").click();
  await expect(page.locator("#address")).toHaveValue(evil);
  for (const p of [page, seller, courier]) {
    await p.waitForTimeout(300);
    expect(await p.evaluate(() => (window as any).__hit)).toBeUndefined();
    await expect(p.locator('#inj, img[src="x"]')).toHaveCount(0);
  }
});

test("SO13 the panels fit a small phone with every part of a card showing", async ({ context, page }) => {
  await add(page, "x-swipe", "x10", "x32");
  await go(page, "checkout/x-swipe");
  const { ref } = await pay(page);
  await step(page, ref, "accept");
  const seller = await open(context, "seller");
  await seller.setViewportSize({ width: 320, height: 700 });
  await tab(seller, "preparing");
  await expect(card(seller, ref)).toBeVisible();
  for (const b of await card(seller, ref).locator("button").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await seller.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await steps(page, ref, "ready", "claim", "pick-up");
  const courier = await open(context, "courier1");
  await courier.setViewportSize({ width: 320, height: 700 });
  await tab(courier, "mine");
  await expect(card(courier, ref)).toBeVisible();
  expect(await courier.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
