/**
 * swipe food — the customer sees the real status of an order, moved on by a seller and a courier through the API.
 * Needs the app running with the "dev" profile on a local database (guests, and the accounts of DevPeople):
 *   SERVICES_URL=http://localhost:8080/services/ npx playwright test tests/flow-food-status.spec.ts
 */
import { test, expect, Page, Request } from "@playwright/test";

const URL_ = process.env.SERVICES_URL ?? "";
test.skip(!/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(URL_), "needs a local server with the dev profile");
const ORIGIN = URL_ ? new URL(URL_).origin : "";
const PASSWORD = "swipe-local-dev";
const POLL = 9_000; // two rounds of the 4 second question

const go = async (page: Page, hash: string, q = "") => { await page.goto("about:blank"); await page.goto(URL_ + q + "#" + hash); await page.waitForLoadState("load"); };
const state = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("swipe.svc") || "{}"));

const tokens: Record<string, string> = {};
async function as(page: Page, who: "seller" | "courier1", path: string, data?: object) {
  if (!tokens[who]) {
    const l = await page.request.post(ORIGIN + "/api/auth/login", { data: { email: who + "@example.com", password: PASSWORD } });
    expect(l.ok(), "sign in as " + who).toBeTruthy();
    tokens[who] = (await l.json()).token;
  }
  const r = await page.request.post(ORIGIN + path, { data, headers: { Authorization: "Bearer " + tokens[who] } });
  expect(r.ok(), path + " " + (await r.text())).toBeTruthy();
}
/** [D1] The customer's 4-digit code of each order, read with the customer's own session, for the courier's last step. */
const codes: Record<string, string> = {};
const sell = (page: Page, ref: string, step: string, data?: object) => as(page, "seller", `/api/seller/orders/${ref}/${step}`, data ?? (step === "accept" ? { prepMinutes: 15 } : undefined));
const carry = (page: Page, ref: string, step: string) => as(page, "courier1", `/api/courier/orders/${ref}/${step}`, step === "deliver" ? { code: codes[ref], idChecked: true } : undefined);

type Opts = { pickup?: boolean; later?: string; pay?: string; promo?: boolean };
/** Two lahmacun from Ocakbaşı Kadıköy; ends on the tracking page. */
async function order(page: Page, o: Opts = {}) {
  await go(page, "store/b-doner");
  await page.locator('[data-step="f13"]').click();
  await page.locator('[data-step="f13"][data-d="1"]').click();
  await go(page, "checkout/b-doner");
  if (o.pickup) await page.locator('[data-mode="pickup"]').click();
  if (o.later) { await page.locator('[data-when="later"]').click(); await page.locator(`[data-slot="${o.later}"]`).click(); }
  if (o.pay) await page.locator(`[data-r="pay"][data-v="${o.pay}"]`).click();
  if (o.promo) { await page.locator("#promo").fill("SWIPE50"); await page.locator("#promoGo").click(); await expect(page.getByText("₺50 off applied")).toBeVisible(); }
  const sent = page.waitForRequest((r) => r.method() === "POST" && r.url().endsWith("/api/services/orders"));
  await page.locator("#place").click();
  const body = (await sent).postDataJSON();
  await expect(page.locator("#h1")).toHaveText("Your order");
  const id = (await state(page)).orders[0].id as string;
  const { ref, code } = await page.evaluate(async (id) => {
    const r = await fetch("/api/services/orders/" + id, { headers: { Authorization: "Bearer " + JSON.parse(JSON.stringify(localStorage.getItem("swipe.auth"))) } });
    const j = await r.json();
    return { ref: j.ref as string, code: j.code as string };
  }, id);
  codes[ref] = code;
  return { id, ref, body };
}
const head = (page: Page) => page.locator("#tHead");
const sub = (page: Page) => page.locator("#tSub");
const soon = { timeout: POLL };

/** The same words on Activity, the services home and the swipe home. */
async function everywhere(page: Page, id: string, words: string) {
  await go(page, "orders");
  await expect(page.locator(`[data-go="track/${id}"] .stt`)).toHaveText(words);
  await go(page, "home");
  await expect(page.locator(".live b")).toContainText(words);
  await page.goto(ORIGIN + "/");
  await expect(page.locator("#lvS")).toHaveText(words);
  await go(page, "track/" + id);
}

test("FS1 delivery: every screen follows the real status up to Delivered", async ({ page }) => {
  const { id, ref, body } = await order(page);
  expect(body.address).toBe("Moda Caddesi 41, flat 6, Moda, Kadıköy, Buzzer 6, third floor");
  await expect(head(page)).toHaveText("Order sent");
  // the timer of the other services does not move it: an hour later it is still waiting
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("swipe.svc")!); s.orders[0].at -= 3600e3; localStorage.setItem("swipe.svc", JSON.stringify(s)); });
  await go(page, "track/" + id);
  await expect(head(page)).toHaveText("Order sent");
  await expect(page.locator("#cancelBtn")).toBeVisible();
  await everywhere(page, id, "Order sent");

  await sell(page, ref, "accept");
  await expect(head(page)).toHaveText("Preparing", soon);
  await expect(page.locator("#cancelBtn")).toHaveCount(0);
  await sell(page, ref, "ready");
  await expect(sub(page)).toContainText("waiting for a courier", soon);
  await expect(head(page)).toHaveText("Preparing");
  await everywhere(page, id, "Preparing");

  await carry(page, ref, "claim");
  await expect(sub(page)).toContainText("Dev is coming to collect it", soon);
  await carry(page, ref, "pick-up");
  await expect(head(page)).toHaveText("On the way", soon);
  await expect(page.locator(".driver")).toContainText("Dev");
  await expect(page.locator("#view")).not.toContainText(/Emre|34 ABC|Courier 1/);
  await expect(page.locator("#chatC")).toHaveCount(0);
  await everywhere(page, id, "On the way");

  await carry(page, ref, "deliver");
  await expect(head(page)).toHaveText("Delivered", soon);
  await expect(sub(page)).toHaveText(/^Delivered at \d\d:\d\d\. Enjoy your meal\.$/);
  await everywhere2(page, id);
});
/** Delivered: past in Activity, no live card in services, "Delivered" for two minutes on the swipe home. */
async function everywhere2(page: Page, id: string) {
  await go(page, "orders");
  await expect(page.locator(`[data-go="track/${id}"] .stt`)).toHaveText("Delivered");
  await expect(page.getByText("In progress")).toHaveCount(0);
  await go(page, "home");
  await expect(page.locator(".live")).toHaveCount(0);
  await page.goto(ORIGIN + "/");
  await expect(page.locator("#lvS")).toHaveText("Delivered");
}

test("FS2 pickup: ready to collect, then picked up, without a courier or an address", async ({ page }) => {
  const { id, ref, body } = await order(page, { pickup: true });
  expect(body.address).toBeUndefined();
  await sell(page, ref, "accept");
  await expect(head(page)).toHaveText("Preparing", soon);
  await sell(page, ref, "ready");
  await expect(head(page)).toHaveText("Ready to collect", soon);
  await expect(page.locator(".tl")).not.toContainText("On the way");
  await expect(page.getByText(/Show order number/)).toBeVisible();
  await everywhere(page, id, "Ready to collect");
  await sell(page, ref, "hand-over");
  await expect(head(page)).toHaveText("Picked up", soon);
  await expect(sub(page)).toHaveText(/^Picked up at \d\d:\d\d\./);
});

test("FS3 planned order: keeps its time after the restaurant accepts", async ({ page }) => {
  const { id, ref } = await order(page, { later: "1-20" });
  await expect(head(page)).toHaveText("Scheduled");
  await expect(sub(page)).toContainText("For tomorrow 20:00–21:00");
  await expect(page.locator("#cancelBtn")).toBeVisible();
  await sell(page, ref, "accept");
  await expect(head(page)).toHaveText("Accepted for tomorrow 20:00–21:00", soon);
  await expect(page.locator("#cancelBtn")).toHaveCount(0);
  await go(page, "orders");
  await expect(page.locator(`[data-go="track/${id}"]`)).toContainText("for tomorrow 20:00–21:00");
  await expect(page.locator(`[data-go="track/${id}"] .stt`)).toHaveText("Accepted");
  await go(page, "home");
  await expect(page.locator(".live b")).toHaveText("Accepted for tomorrow 20:00–21:00");
  await page.goto(ORIGIN + "/");
  await expect(page.locator("#lvS")).toHaveText("Accepted for tomorrow 20:00–21:00");
  await go(page, "track/" + id);
  await sell(page, ref, "ready");
  await expect(sub(page)).toContainText("For tomorrow 20:00–21:00", soon);
  // the day after the order, "tomorrow" is today
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("swipe.svc")!); s.orders[0].at -= 864e5; localStorage.setItem("swipe.svc", JSON.stringify(s)); });
  await go(page, "track/" + id);
  await expect(sub(page)).toContainText("For today 20:00–21:00");
});

for (const [pay, text] of [["balance", /₺240\.00|is back in your SwipeFinance balance/], ["card", /goes back to your card in 3–5 working days/], ["door", /You were not charged/]] as const) {
  test(`FS4 rejected, paid by ${pay}: the reason and where the money is`, async ({ page }) => {
    const { id, ref } = await order(page, { pay });
    const paid = (await state(page)).balance;
    await sell(page, ref, "reject", { reason: "The kitchen is closed" });
    await expect(head(page)).toHaveText("Rejected", soon);
    await expect(sub(page)).toContainText("The kitchen is closed");
    await expect(sub(page)).toContainText(text);
    await expect(page.locator("#cancelBtn")).toHaveCount(0);
    if (pay === "balance") await expect.poll(async () => (await state(page)).balance).toBeGreaterThan(paid);
    else expect((await state(page)).balance).toBeCloseTo(paid, 2);
    await go(page, "orders");
    await expect(page.locator(`[data-go="track/${id}"] .stt`)).toHaveText("Rejected");
    await go(page, "home");
    await expect(page.locator(".live b")).toHaveText("Rejected"); // for two minutes, see FS16
    await expect(page.getByText("Order again")).toHaveCount(0);
    await go(page, "help/" + id);
    await expect(page.locator("#helpGo")).toHaveCount(0);
  });
}

test("FS5 text from other people is shown, never run", async ({ page }) => {
  let dialogs = 0;
  page.on("dialog", (d) => { dialogs++; d.dismiss(); });
  const { id, ref } = await order(page);
  const evil = `<img src=x onerror="window.__hit=1;alert(1)"><script>window.__hit=1</script><b id="inj">bold</b>`;
  await sell(page, ref, "reject", { reason: evil });
  await expect(head(page)).toHaveText("Rejected", soon);
  await expect(sub(page)).toContainText(evil); // the characters themselves
  const clean = async () => {
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => (window as any).__hit)).toBeUndefined();
    await expect(page.locator('#inj, img[src="x"]')).toHaveCount(0);
  };
  await clean();
  for (const h of ["help/" + id, "orders", "home"]) { await go(page, h); await clean(); }
  await page.goto(ORIGIN + "/");
  await clean();

  // the courier's name, in every place that shows it
  for (const status of ["ready", "picked_up"]) {
    await page.route("**/api/services/orders/" + id, (r) => r.fulfill({ json: { id, svc: "food", status, reason: null, courier: evil, deliveredAt: null, refunded: 0 } }));
    await page.route("**/api/services/orders", (r) => r.fulfill({ json: [{ id, svc: "food", status, reason: null, courier: evil, deliveredAt: null, refunded: 0 }] }));
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("swipe.svc")!); s.orders[0].srv.status = "placed"; localStorage.setItem("swipe.svc", JSON.stringify(s)); });
    await go(page, "track/" + id);
    await expect(sub(page)).toContainText("<img", soon);
    await clean();
    await page.unrouteAll();
  }
  expect(dialogs).toBe(0);
});

test("FS6 a rejected order gives SWIPE50 back", async ({ page }) => {
  const { ref } = await order(page, { promo: true });
  await sell(page, ref, "reject", { reason: "Out of lahmacun" });
  await expect(head(page)).toHaveText("Rejected", soon);
  const again = await order(page, { promo: true });
  expect(again.body.promoCode).toBe("SWIPE50");
});

test("FS7 asking: one at a time, silent when nothing changed, over when the page is left", async ({ page }) => {
  test.setTimeout(90_000);
  const { id, ref } = await order(page);
  await page.waitForTimeout(1500); // the save of the new order
  let asks = 0, open = 0, most = 0, writes = 0;
  const isAsk = (r: Request) => r.method() === "GET" && /\/api\/services\/orders/.test(r.url());
  page.on("request", (r) => { if (isAsk(r)) { asks++; most = Math.max(most, ++open); } if (r.method() === "PUT" && r.url().includes("/api/state/")) writes++; });
  for (const e of ["requestfinished", "requestfailed"] as const) page.on(e as "requestfinished", (r) => { if (isAsk(r)) open--; });
  // answers slower than the 4 seconds between questions
  await page.route("**/api/services/orders/" + id, async (r) => { await new Promise((ok) => setTimeout(ok, 5000)); await r.continue().catch(() => {}); });

  // an open sheet and the page behind it are left alone
  await page.locator("#cancelBtn").click();
  await page.evaluate(() => { document.getElementById("tHead")!.dataset.mark = "same"; });
  await page.waitForTimeout(13_000);
  expect(asks).toBeGreaterThanOrEqual(1);
  expect(most).toBe(1);
  expect(writes).toBe(0);
  await expect(page.locator("#cYes")).toBeVisible();
  await expect(page.locator("#tHead")).toHaveAttribute("data-mark", "same");
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.keyboard.press("Escape");

  // left: no more questions, and text typed elsewhere survives a change of status
  await page.evaluate(() => { location.hash = "search"; });
  await page.locator("#qs").fill("lahma");
  await page.waitForTimeout(6000);
  asks = 0;
  await sell(page, ref, "accept");
  await page.waitForTimeout(POLL);
  expect(asks).toBe(0);
  await expect(page.locator("#qs")).toHaveValue("lahma");

  // back: asked at once, saved once, then quiet when it is over
  writes = 0;
  await page.evaluate((id) => { location.hash = "track/" + id; }, id);
  await expect(head(page)).toHaveText("Preparing", { timeout: 3000 });
  await page.waitForTimeout(6000);
  expect(writes).toBe(1);
  await sell(page, ref, "reject", { reason: "No bread" });
  await expect(head(page)).toHaveText("Rejected", soon);
  await page.waitForTimeout(1000);
  asks = 0;
  await page.waitForTimeout(POLL);
  expect(asks).toBe(0);
});

test("FS8 no connection: the last known status stays, and it catches up after", async ({ page, context }) => {
  const { ref } = await order(page);
  await sell(page, ref, "accept");
  await expect(head(page)).toHaveText("Preparing", soon);
  await context.setOffline(true);
  await page.waitForTimeout(POLL);
  await expect(head(page)).toHaveText("Preparing");
  await context.setOffline(false);
  await sell(page, ref, "ready");
  await expect(sub(page)).toContainText("waiting for a courier", soon);
});

test("FS9 cancel: refused when the restaurant was faster, and the page says so", async ({ page }) => {
  const { id, ref } = await order(page);
  await page.route("**/api/services/orders/" + id, (r) => r.abort()); // the page has not heard yet
  await page.locator("#cancelBtn").click();
  await sell(page, ref, "accept");
  await page.unrouteAll();
  await page.locator("#cYes").click();
  await expect(page.locator("#toast")).toContainText("The store has started on your order");
  await expect(head(page)).toHaveText("Preparing", soon);
  await expect(page.locator("#cancelBtn")).toHaveCount(0);
  await expect(page.locator("#sheet")).toHaveAttribute("aria-hidden", "true");
});

test("FS10 help: closed until the food is delivered", async ({ page }) => {
  const { id } = await order(page);
  await go(page, "help/" + id);
  await expect(page.getByText("Not delivered yet")).toBeVisible();
  await expect(page.locator("#helpGo")).toHaveCount(0);
  await expect(page.locator('[data-r="hk"]')).toHaveCount(0);
  await expect(page.locator('[data-sheet="chat"]')).toBeVisible();
});

test("FS11 Activity and both home pages catch up by themselves", async ({ page, context }) => {
  test.setTimeout(80_000);
  const { ref } = await order(page);
  await go(page, "orders");
  await expect(page.locator(".stt")).toHaveText("Order sent");
  const home = await context.newPage();
  await home.goto(ORIGIN + "/");
  await expect(home.locator("#lvS")).toHaveText("Order sent");
  await sell(page, ref, "accept");
  await Promise.all([expect(page.locator(".stt")).toHaveText("Preparing", { timeout: 20_000 }), expect(home.locator("#lvS")).toHaveText("Preparing", { timeout: 20_000 })]);
});

test("FS12 sample orders keep the timer, and nobody is called Emre", async ({ page }) => {
  await go(page, "track/F-100201", "?demo=full");
  await expect(head(page)).toHaveText("Order sent");
  await expect(page.locator("#cancelBtn")).toBeVisible();
  await page.waitForTimeout(POLL); // the server does not know this order
  await expect(head(page)).toHaveText("Order sent");
  const shift = (n: number) => page.evaluate((n) => { const s = JSON.parse(localStorage.getItem("swipe.svc")!); const o = s.orders.find((x: any) => x.id === "F-100201"); o.at = Date.now() - n * o.stageMs - 1000; localStorage.setItem("swipe.svc", JSON.stringify(s)); }, n);
  await shift(2);
  await go(page, "track/F-100201");
  await expect(head(page)).toHaveText("On the way");
  await expect(page.locator(".driver")).toContainText("Your courier");
  await expect(page.locator("#view")).not.toContainText("Emre");
  await shift(3);
  await go(page, "track/F-100201");
  await expect(head(page)).toHaveText("Delivered");
  await go(page, "help/F-100201");
  await expect(page.locator("#helpGo")).toBeVisible();
});

test("FS13 a ride still goes by the timer and is not asked about", async ({ page }) => {
  let asks = 0;
  page.on("request", (r) => { if (r.method() === "GET" && /\/api\/services\/orders/.test(r.url())) asks++; });
  await go(page, "ride");
  await page.locator('[data-rto="Work"]').click();
  await page.locator("#rReq").click();
  await expect(page.getByRole("heading", { name: "Finding your driver" })).toBeVisible();
  const first = page.locator("h2.h[aria-live]");
  await expect(first).not.toHaveText("Finding your driver", { timeout: 9_000 });
  const coming = await first.textContent();
  await expect(first).not.toHaveText(coming!, { timeout: 20_000 }); // 15 seconds a stage
  expect(asks).toBe(0);
  expect((await state(page)).orders[0].srv).toBeUndefined();
});

const notes = async (page: Page, id: string) => (await state(page)).inbox.filter((n: any) => n.t === "Food: order rejected" && n.go === "track/" + id);
/** What the server keeps for the account, which other devices read. */
const savedNotes = (page: Page) => page.evaluate(async () => {
  const r = await fetch("/api/state/svc", { headers: { Authorization: "Bearer " + localStorage.getItem("swipe.auth") } });
  return (await r.json()).doc.inbox.filter((n: any) => n.t === "Food: order rejected").length;
});

test("FS14 rejected: one notification that opens the order, not repeated by a reload", async ({ page }) => {
  const { id, ref } = await order(page);
  await sell(page, ref, "reject", { reason: "Out of dough" });
  await expect(head(page)).toHaveText("Rejected", soon);
  expect(await notes(page, id)).toHaveLength(1);
  await expect.poll(() => savedNotes(page)).toBe(1);
  for (const h of ["track/" + id, "orders", "home"]) { await go(page, h); await page.waitForTimeout(700); expect(await notes(page, id)).toHaveLength(1); }
  await page.goto(ORIGIN + "/");
  await page.waitForTimeout(700);
  await expect(page.locator("#bell")).toHaveAttribute("aria-label", /new/);
  expect(await notes(page, id)).toHaveLength(1);

  await go(page, "inbox");
  const row = page.locator(`[data-note="rej-${id}"]`);
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Food: order rejected, unread");
  await row.click();
  await expect(head(page)).toHaveText("Rejected");
  await expect(sub(page)).toContainText("Out of dough");
  await page.reload();
  await page.waitForTimeout(700);
  expect((await notes(page, id)).map((n: any) => n.read)).toEqual([true]); // read stays read

  // a second order gets a note of its own; one that is only cancelled gets none
  const two = await order(page);
  await sell(page, two.ref, "reject", { reason: "Closed" });
  await expect(head(page)).toHaveText("Rejected", soon);
  expect(await notes(page, two.id)).toHaveLength(1);
  const three = await order(page);
  await page.locator("#cancelBtn").click();
  await page.locator("#cYes").click();
  await expect(head(page)).toHaveText("Cancelled");
  expect(await notes(page, three.id)).toHaveLength(0);
});

test("FS15 the swipe home hears of a rejection by itself, and the services app does not repeat it", async ({ page }) => {
  const { id, ref } = await order(page);
  await page.waitForTimeout(500);
  await page.goto(ORIGIN + "/");
  await expect(page.locator("#lvS")).toHaveText("Order sent");
  await sell(page, ref, "reject", { reason: "Closed" });
  await expect(page.locator("#lvS")).toHaveText("Rejected", { timeout: 20_000 });
  await expect(page.locator("#lvE")).toBeHidden();
  await expect(page.locator("#lvL")).toHaveText("");
  expect(await notes(page, id)).toHaveLength(1);
  await expect.poll(() => savedNotes(page)).toBe(1);
  await page.reload();
  await expect(page.locator("#lvS")).toHaveText("Rejected");
  await page.locator("#live").click();
  await expect(head(page)).toHaveText("Rejected");
  await expect(sub(page)).toContainText("Closed");
  expect(await notes(page, id)).toHaveLength(1);
  await go(page, "home");
  await page.waitForTimeout(700);
  expect(await notes(page, id)).toHaveLength(1);
});

test("FS16 the home cards show a rejection for two minutes, then go back", async ({ page, context }) => {
  test.setTimeout(60_000);
  const open = await order(page);
  await page.waitForTimeout(1100); // order numbers are made from the second
  const { ref } = await order(page);
  await sell(page, ref, "reject", { reason: "Closed" });
  await expect(head(page)).toHaveText("Rejected", soon);
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("swipe.svc")!); s.orders[0].rejAt = Date.now() - 108_000; localStorage.setItem("swipe.svc", JSON.stringify(s)); });
  await go(page, "home");
  const home = await context.newPage();
  await home.goto(ORIGIN + "/");
  await expect(page.locator(".live b")).toHaveText("Rejected");
  await expect(home.locator("#lvS")).toHaveText("Rejected");
  await expect(home.locator("#lvT")).toContainText("1 more on the way");
  await Promise.all([expect(page.locator(".live b")).toContainText("Order sent", { timeout: 25_000 }), expect(home.locator("#lvS")).toHaveText("Order sent", { timeout: 25_000 })]);
  await expect(page.locator(".live")).toHaveAttribute("data-go", "track/" + open.id);
});
