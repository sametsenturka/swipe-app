/**
 * The order standards (docs/ORDER-STANDARDS.md) as the seller, the courier and the customer see them.
 * The rules themselves are tested on the server in OrderStandardsTest; this file checks the screens.
 * Needs the app running with the "dev" profile on a local database (guests, and the accounts of DevPeople):
 *   SERVICES_URL=http://localhost:8080/services/ npx playwright test tests/flow-order-standards.spec.ts
 * Uses Kaito Sushi, which no other file orders from, because one test pauses it.
 */
import { test, expect, Page, BrowserContext } from "@playwright/test";

const URL_ = process.env.SERVICES_URL ?? "";
test.skip(!/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(URL_), "needs a local server with the dev profile");
test.describe.configure({ timeout: 70_000, mode: "serial" });
const ORIGIN = URL_ ? new URL(URL_).origin : "";
const PASSWORD = "swipe-local-dev";
const STORE = "b-sushi";
const soon = { timeout: 9_000 }; // the panels ask every 5 seconds
type Who = "seller" | "courier1";
const panelOf = (w: Who) => (w === "seller" ? "seller" : "courier");

async function open(ctx: BrowserContext, who: Who) {
  const p = await ctx.newPage();
  await p.goto(`${ORIGIN}/${panelOf(who)}/`);
  await p.locator("#email").fill(who + "@example.com");
  await p.locator("#password").fill(PASSWORD);
  await p.locator("#go").click();
  await expect(p.locator("#out")).toBeVisible();
  return p;
}
const tab = (page: Page, t: string) => page.locator(`[data-tab="${t}"]`).click();
const card = (page: Page, ref: string) => page.locator(`[data-order="${ref}"]`);
const step = (page: Page, ref: string, s: string) => card(page, ref).locator(`[data-step="${s}"]`);

const tokens: Record<string, string> = {};
async function as(page: Page, who: Who, path: string, data?: object) {
  if (!tokens[who]) tokens[who] = (await (await page.request.post(ORIGIN + "/api/auth/login", { data: { email: who + "@example.com", password: PASSWORD } })).json()).token;
  return page.request.post(ORIGIN + path, { data, headers: { Authorization: "Bearer " + tokens[who] } });
}
async function move(page: Page, who: Who, ref: string, s: string, data?: object) {
  const r = await as(page, who, `/api/${panelOf(who)}/orders/${ref}/${s}`, data);
  expect(r.ok(), s + " " + (await r.text())).toBeTruthy();
}

let no = Math.floor(Math.random() * 800_000);
/** An order from Kaito Sushi by a new guest, straight through the API. */
async function place(page: Page, extra: object = {}) {
  const token = (await (await page.request.post(ORIGIN + "/api/auth/guest")).json()).token;
  const headers = { Authorization: "Bearer " + token }, id = "F-" + String(++no).padStart(6, "0");
  const r = await page.request.post(ORIGIN + "/api/services/orders", { headers, data: { id, store: STORE, mode: "delivery", tip: 0, pay: "balance",
    address: "Moda Caddesi 5, Kadıköy", extra, lines: [{ k: "a", item: "f41", q: 2, opts: {} }] } });
  expect(r.ok(), await r.text()).toBeTruthy();
  const ref = (await r.json()).ref as string;
  const mine = async () => (await page.request.get(ORIGIN + "/api/services/orders/" + id, { headers })).json();
  return { id, ref, code: (await mine()).code as string, mine };
}

test("OS1 [T2] accepting asks how long it takes, and the customer gets a time", async ({ context, page }) => {
  const o = await place(page);
  const seller = await open(context, "seller");
  await step(seller, o.ref, "accept").click(soon);
  await expect(seller.locator("#sheet")).toContainText("How long will it take?");
  await seller.locator("#accGo").click();
  await expect(seller.locator("#minErr")).toHaveText("Choose how long it takes.");
  await seller.locator('#sheet [data-min="20"]').click();
  await expect(seller.locator("#minErr")).toBeHidden();
  await seller.locator("#accGo").click();
  await expect(card(seller, o.ref)).toHaveCount(0);
  await tab(seller, "preparing");
  await expect(card(seller, o.ref)).toContainText(/Ready by \d\d:\d\d \(20 min\)/);
  const m = await o.mine();
  expect(m.status).toBe("accepted");
  expect(m.prepMinutes).toBe(20);
  expect(m.late).toBe(false);
});

test("OS2 [C1] the note for the courier and the cutlery reach the seller; the note reaches the courier once the package is theirs", async ({ context, page }) => {
  const o = await place(page, { dnote: "Ring twice, the bell is <b>broken</b>", cutlery: true });
  const seller = await open(context, "seller"), courier = await open(context, "courier1");
  await expect(card(seller, o.ref).locator("[data-note]")).toHaveText("Note: Ring twice, the bell is <b>broken</b>", soon);
  await expect(card(seller, o.ref)).toContainText("Cutlery");
  await move(page, "seller", o.ref, "accept", { prepMinutes: 15 });
  await move(page, "seller", o.ref, "ready");
  await expect(card(courier, o.ref)).toBeVisible(soon);
  await expect(card(courier, o.ref)).not.toContainText("Ring twice");
  await step(courier, o.ref, "claim").click();
  await tab(courier, "mine");
  await expect(card(courier, o.ref).locator("[data-note]")).toContainText("Ring twice", soon);
  await move(page, "courier1", o.ref, "release");
});

test("OS3 [D1] the courier needs the customer's code; a wrong one is said in the sheet", async ({ context, page }) => {
  const o = await place(page);
  expect(o.code).toMatch(/^\d{4}$/);
  for (const s of ["accept", "ready"]) await move(page, "seller", o.ref, s, s === "accept" ? { prepMinutes: 15 } : undefined);
  for (const s of ["claim", "pick-up"]) await move(page, "courier1", o.ref, s);
  const courier = await open(context, "courier1");
  await tab(courier, "mine");
  await step(courier, o.ref, "deliver").click(soon);
  await courier.locator("#delGo").click();
  await expect(courier.locator("#codeErr")).toBeVisible();
  await courier.locator("#code").fill(o.code === "1111" ? "2222" : "1111");
  await courier.locator("#delGo").click();
  await expect(courier.locator("#codeErr")).toBeVisible();
  await expect(courier.locator("#sheet")).toBeVisible(); // still open, to try again
  await courier.locator("#code").fill(o.code);
  await courier.locator("#delGo").click();
  await expect(courier.locator("#sheet")).toBeHidden();
  await expect.poll(async () => (await o.mine()).status, soon).toBe("delivered");
});

test("OS4 [D1] the customer sees the code while the order is open, and not after", async ({ page }) => {
  await page.goto(URL_ + "#store/" + STORE);
  await page.locator('[data-step="f40"]').click();
  await page.goto("about:blank");
  await page.goto(URL_ + "#checkout/" + STORE);
  await page.locator("#dnote").fill("Second floor");
  await page.locator("#place").click();
  await expect(page.locator("#h1")).toHaveText("Your order");
  const { ref, code, id } = await page.evaluate(async () => {
    const id = JSON.parse(localStorage.getItem("swipe.svc")!).orders[0].id;
    return { id, ...(await (await fetch("/api/services/orders/" + id, { headers: { Authorization: "Bearer " + localStorage.getItem("swipe.auth") } })).json()) };
  });
  await expect(page.locator("#codeCard")).toContainText(code, soon);
  for (const s of ["accept", "ready"]) await move(page, "seller", ref, s, s === "accept" ? { prepMinutes: 15 } : undefined);
  for (const s of ["claim", "pick-up"]) await move(page, "courier1", ref, s);
  await move(page, "courier1", ref, "deliver", { code, idChecked: false });
  await page.goto("about:blank");
  await page.goto(URL_ + "#track/" + id);
  await expect(page.locator("#tHead")).toHaveText("Delivered", soon);
  await expect(page.locator("#codeCard")).toHaveCount(0);
});

test("OS5 [K1] off shift the courier sees no packages, and the shift starts with one tap", async ({ context, page }) => {
  expect((await as(page, "courier1", "/api/courier/shift", { on: false })).ok()).toBeTruthy();
  try {
    const courier = await open(context, "courier1");
    await expect(courier.locator("#shift")).toContainText("You are off shift", soon);
    await expect(courier.locator('[data-col="available"] [data-step="claim"]')).toHaveCount(0);
    await courier.locator("#shiftGo").click();
    await expect(courier.locator("#shift")).toContainText("You are on shift", soon);
    await expect(courier.locator("#shiftGo")).toHaveText("End shift");
  } finally {
    await as(page, "courier1", "/api/courier/shift", { on: true }); // the other files need courier1 on shift
  }
});

test("OS6 [O4] a paused store takes no orders until the seller takes orders again", async ({ context, page }) => {
  const seller = await open(context, "seller");
  await tab(seller, "stores");
  const s = card(seller, STORE);
  await expect(s).toContainText("Taking orders", soon);
  try {
    await s.locator('[data-step="pause"]').click();
    await seller.locator("#yes").click();
    await expect(s).toContainText("Paused", soon);
    const token = (await (await page.request.post(ORIGIN + "/api/auth/guest")).json()).token;
    const r = await page.request.post(ORIGIN + "/api/services/orders", { headers: { Authorization: "Bearer " + token }, data: { id: "F-" + String(++no).padStart(6, "0"), store: STORE,
      mode: "delivery", tip: 0, pay: "balance", address: "Moda Caddesi 5, Kadıköy", lines: [{ k: "a", item: "f41", q: 2, opts: {} }] } });
    expect(r.status()).toBe(409);
    expect((await r.json()).code).toBe("store_unavailable");
    await page.goto(URL_ + "#store/" + STORE);
    await expect(page.getByText("Not taking orders right now")).toBeVisible(soon);
    await s.locator('[data-step="resume"]').click();
    await expect(s).toContainText("Taking orders", soon);
  } finally {
    await as(page, "seller", `/api/seller/stores/${STORE}/resume`);
  }
  await place(page); // takes orders again
});

test("OS7 [E2] the panels ask for open orders, and for the past one page at a time", async ({ context }) => {
  const seller = await context.newPage(), asked: string[] = [];
  seller.on("request", (r) => { if (new URL(r.url()).pathname === "/api/seller/orders") asked.push(new URL(r.url()).search); });
  await seller.goto(`${ORIGIN}/seller/`);
  await seller.locator("#email").fill("seller@example.com");
  await seller.locator("#password").fill(PASSWORD);
  await seller.locator("#go").click();
  await expect(seller.locator("#out")).toBeVisible();
  await expect.poll(() => asked.length, soon).toBeGreaterThan(0);
  expect(asked).toContain("?open=1");
  expect(asked.every((q) => q === "?open=1" || /limit=|before=/.test(q))).toBeTruthy();
});
