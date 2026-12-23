/**
 * swipe admin — applying on /account/, and the panel that answers, gives stores an owner and takes roles back.
 * Needs the app running with the "dev" profile on a local database (the accounts of DevPeople):
 *   SERVICES_URL=http://localhost:8080/services/ npx playwright test tests/flow-admin.spec.ts
 * Each test uses a store of its own that DevPeople gives to nobody, and frees it first.
 */
import { test, expect, Page, BrowserContext } from "@playwright/test";

const URL_ = process.env.SERVICES_URL ?? "";
test.skip(!/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(URL_), "needs a local server with the dev profile");
test.describe.configure({ timeout: 70_000 });
const ORIGIN = URL_ ? new URL(URL_).origin : "";
const DEV = "swipe-local-dev", PW = "a-long-password", ADMIN = "admin@example.com";
const soon = { timeout: 9_000 }; // a panel asks every 5 seconds
let no = 0;

async function post(page: Page, path: string, token: string, data: object = {}) {
  return page.request.post(ORIGIN + path, { data, headers: token ? { Authorization: "Bearer " + token } : {} });
}
const login = async (page: Page, email: string, password: string) => (await (await post(page, "/api/auth/login", "", { email, password })).json()).token as string;
/** A new customer through the API. */
async function person(page: Page, name = "Ada Test") {
  const email = `ad${Date.now()}${no++}${Math.floor(Math.random() * 1e6)}@example.com`;
  const j = await (await post(page, "/api/auth/register", "", { name, email, password: PW })).json();
  return { email, id: j.user.id as string, token: j.token as string };
}
async function panel(ctx: BrowserContext, which: string, email = ADMIN, password = DEV, tab = "") {
  const p = await ctx.newPage();
  await p.goto(`${ORIGIN}/${which}/${tab && "#" + tab}`);
  await p.locator("#email").fill(email);
  await p.locator("#password").fill(password);
  await p.locator("#go").click();
  await expect(p.locator("#out")).toBeVisible();
  return p;
}
async function account(ctx: BrowserContext, email: string) {
  const p = await ctx.newPage();
  await p.goto(`${ORIGIN}/account/?mode=signin&next=/account/`);
  await p.locator("#email").fill(email);
  await p.locator("#password").fill(PW);
  await p.locator("#go").click();
  await p.waitForURL((u) => !u.search.includes("mode=signin"));
  await p.goto(`${ORIGIN}/account/`);
  await expect(p.locator("#workH")).toBeVisible();
  return p;
}
const tab = (p: Page, t: string) => p.locator(`[data-tab="${t}"]`).click();
const card = (p: Page, text: string) => p.locator(".order", { hasText: text });
const store = (p: Page, id: string) => p.locator(`[data-order="store:${id}"]`);
const applyFor = (page: Page, token: string, kind: string, wanted = "A store") => post(page, "/api/applications", token, { kind, wanted, note: "Hello" });
async function lists(page: Page, admin: string, list: string) { return (await page.request.get(`${ORIGIN}/api/admin/${list}`, { headers: { Authorization: "Bearer " + admin } })).json(); }
async function free(page: Page, admin: string, id: string) {
  const s = (await lists(page, admin, "stores")).find((x: any) => x.ref === "store:" + id);
  if (s.ownerId) expect((await post(page, `/api/admin/stores/store:${id}/remove`, admin, { was: s.ownerId, confirm: true })).ok()).toBeTruthy();
}
async function approve(page: Page, admin: string, email: string, place: string | null) {
  const a = (await lists(page, admin, "applications")).find((x: any) => x.email === email);
  const r = await post(page, `/api/admin/applications/${a.ref}/approve`, admin, { place });
  expect(r.ok(), await r.text()).toBeTruthy();
}
/** An order at this store by a new customer. */
async function order(page: Page, id: string, item: string, q: number) {
  const c = await person(page), o = "F-" + String(Math.floor(Math.random() * 900_000) + 100_000);
  const r = await post(page, "/api/services/orders", c.token, { id: o, store: id, mode: "delivery", tip: 0, pay: "balance", address: "Secret Street 9, Kadıköy", lines: [{ k: "a", item, q, opts: item === "f30" ? { Size: "32 cm" } : {} }] });
  expect(r.ok(), await r.text()).toBeTruthy();
  return (await r.json()).ref as string;
}

test("AD1 from an application on /account/ to an open seller panel, and the log says who did it", async ({ context, page }) => {
  await free(page, await login(page, ADMIN, DEV), "b-cafe");
  const p = await person(page), mine = await account(context, p.email);
  await mine.locator("#apply").click();
  await expect(mine.locator("#wantedErr")).toBeVisible();
  await expect(mine.locator("#noteErr")).toBeVisible();
  await expect(mine.locator("#wanted")).toBeFocused();
  await mine.locator("#wanted").fill("Moda Kahve");
  await mine.locator('[data-kind="courier"]').click();
  await expect(mine.locator("#wanted")).toHaveCount(0);
  await mine.locator('[data-kind="seller"]').click();
  await expect(mine.locator("#wanted")).toHaveValue("Moda Kahve");
  await mine.locator("#note").fill("I have run it for ten years");
  await mine.locator("#apply").click();
  await expect(mine.locator("#appState")).toContainText("We are looking at it");
  await expect(mine.locator("#wf")).toHaveCount(0);

  const admin = await panel(context, "admin"), c = card(admin, p.email);
  for (const t of ["Seller", "Moda Kahve", "I have run it for ten years"]) await expect(c).toContainText(t);
  await c.locator('[data-step="approve"]').click();
  await admin.locator("#yes").click();
  await expect(admin.locator("#placeErr")).toHaveText("Choose the store this person gets.");
  await expect(admin.locator('#place option[value="store:b-burger"]')).toHaveCount(0); // it has an owner
  await admin.locator("#place").selectOption("store:b-cafe");
  await admin.locator("#yes").click();
  await expect(admin.locator("#toast")).toHaveText("Application approved");
  await expect(c).toHaveCount(0);
  await tab(admin, "log");
  for (const t of ["Approved", ADMIN, "Moda Kahve"]) await expect(card(admin, p.email).first()).toContainText(t, soon);

  await mine.reload();
  await mine.getByRole("link", { name: "Open the seller panel" }).click();
  await expect(mine).toHaveURL(ORIGIN + "/seller/");
  const seller = await panel(context, "seller", p.email, PW);
  await expect(seller.locator(".who")).toContainText(p.email);
  // each panel has its own key
  expect(await admin.evaluate(() => Object.keys(localStorage).filter((k) => k.endsWith(".auth")).sort())).toEqual(["swipe.admin.auth", "swipe.auth", "swipe.seller.auth"]);
});

test("AD2 rejected with a reason: the person reads it and can apply again; typed text is shown, never run", async ({ context, page }) => {
  const evil = '<img src=x onerror="window.hit=1">', p = await person(page, "Eve " + evil);
  await post(page, "/api/applications", p.token, { kind: "seller", wanted: "Shop " + evil, note: "Note " + evil });
  const admin = await panel(context, "admin"), c = card(admin, p.email);
  await expect(c).toContainText("Note " + evil);
  await expect(c).toContainText("Shop " + evil);
  await c.locator('[data-step="reject"]').click();
  await expect(admin.locator("#sheet")).toContainText("Eve " + evil);
  await admin.locator("#yes").click();
  await expect(admin.locator("#reasonErr")).toHaveText("Write a reason. The person sees it.");
  await admin.locator("#reason").fill("Papers missing " + evil);
  await admin.locator("#yes").click();
  await expect(admin.locator("#toast")).toHaveText("Application rejected");
  await tab(admin, "log");
  await expect(card(admin, p.email)).toContainText("Papers missing " + evil, soon);
  const mine = await account(context, p.email);
  await expect(mine.locator("#appState")).toContainText("was rejected: Papers missing " + evil);
  await mine.locator('[data-kind="courier"]').click();
  await mine.locator("#note").fill("Again " + evil);
  await mine.locator("#apply").click();
  await expect(mine.locator("#appState")).toContainText("You applied to be a courier");
  await expect(mine.locator("#work")).toContainText("Again " + evil);
  for (const x of [admin, mine]) {
    expect(await x.evaluate(() => (window as any).hit)).toBeUndefined();
    expect(await x.locator('#view img[src="x"]').count()).toBe(0);
  }
});

test("AD3 stores: without an owner on top with the orders waiting; assign, change, remove with a warning", async ({ context, page }) => {
  const token = await login(page, ADMIN, DEV);
  await free(page, token, "b-green");
  await order(page, "b-green", "f20", 1);
  const admin = await panel(context, "admin", ADMIN, DEV, "stores"), s = store(admin, "b-green");
  await expect(s).toContainText(/\d+ orders? waiting and nobody can accept/);
  const seen = await admin.locator('[data-col="stores"] .order').evaluateAll((e) => e.map((x) => [x.textContent!.includes("No owner"), +x.querySelector(".kv dd")!.textContent!] as [boolean, number]));
  const owned = seen.findIndex((x) => !x[0]);
  expect(seen.slice(owned).every((x) => !x[0]), "those without an owner are all on top").toBeTruthy();
  const waits = seen.slice(0, owned).map((x) => x[1]);
  expect(waits).toEqual([...waits].sort((a, b) => b - a));
  await expect(admin.locator('[data-tab="stores"] .cnt')).toBeVisible();
  await expect(admin.locator("#view")).not.toContainText(/Secret Street|₺/);

  const c = await person(page);
  await s.locator('[data-step="assign"]').click();
  await admin.locator("#owner").fill(c.email);
  await admin.locator("#yes").click();
  await expect(admin.locator("#ownerErr")).toContainText("not a seller account");
  await admin.locator("#owner").fill("seller@example.com");
  await admin.locator("#yes").click();
  await expect(s).toContainText("seller@example.com");
  await expect(s).not.toContainText("nobody can accept");
  await admin.waitForTimeout(700); // the same place twice within 0.6 s counts as a double tap

  await s.locator('[data-step="assign"]').click();
  await admin.locator("#owner").fill("seller2@example.com");
  await admin.locator("#yes").click();
  await expect(admin.locator("#warn")).toContainText("open order");
  await admin.locator("#yes").click();
  await expect(s).toContainText("seller2@example.com");
  await admin.waitForTimeout(700);

  await s.locator('[data-step="remove"]').click();
  await admin.locator("#yes").click();
  await expect(admin.locator("#warn")).toContainText("Without an owner nobody can move them on.");
  await expect(s).toContainText("seller2@example.com");
  await expect(admin.locator("#yes")).toHaveText("Remove anyway");
  await admin.locator("#yes").click();
  await expect(s).toContainText("No owner");
});

test("AD4 a role taken back closes the open panel with a message, and the person can apply again", async ({ context, page }) => {
  const token = await login(page, ADMIN, DEV);
  await free(page, token, "b-pizza");
  const p = await person(page);
  await applyFor(page, p.token, "seller");
  await approve(page, token, p.email, "store:b-pizza");
  await order(page, "b-pizza", "f30", 1);
  const seller = await panel(context, "seller", p.email, PW);
  await expect(seller.locator(".order").first()).toBeVisible();

  const admin = await panel(context, "admin", ADMIN, DEV, "people");
  await admin.locator("#q").fill(p.email);
  await admin.locator("#find").click();
  await expect(admin.locator("#foundT")).toHaveText("Found");
  const c = card(admin, p.email);
  await expect(admin.locator(".order")).toHaveCount(1);
  await expect(c).toContainText("Forno Napoli");
  await c.locator('[data-step="revoke"]').click();
  await expect(admin.locator("#sheet")).toContainText("Forno Napoli");
  await admin.locator("#yes").click();
  await expect(admin.locator("#warn")).toContainText("open order");
  await admin.locator("#yes").click();
  await expect(admin.locator("#toast")).toHaveText("Role removed");
  await expect(c).toContainText("Customer");
  await expect(c.locator("button")).toHaveCount(0);

  await expect(seller.locator("#notice")).toHaveText("This account is not a seller account any more, so this panel was closed. You can apply again in your swipe account.", soon);
  await expect(seller.locator(".order")).toHaveCount(0);
  await expect(seller.locator("#email")).toBeVisible();
  expect(await seller.evaluate(() => localStorage.getItem("swipe.seller.auth"))).toBeNull();
  await seller.reload();
  await expect(seller.locator("#email")).toBeVisible();

  const mine = await account(context, p.email);
  await expect(mine.locator("#appState")).toContainText("You are not a seller any more. You can apply again.");
  await mine.locator('[data-kind="courier"]').click();
  await mine.locator("#apply").click();
  await expect(mine.locator("#appState")).toContainText("You applied to be a courier");
});

test("AD5 a courier: a button in the closed panel gives the same message; with a package the role stays", async ({ context, page }) => {
  const token = await login(page, ADMIN, DEV), seller = await login(page, "seller@example.com", DEV);
  const p = await person(page), revoke = () => post(page, `/api/admin/people/${p.id}/revoke`, token);
  await applyFor(page, p.token, "courier");
  await approve(page, token, p.email, null);
  const ref = await order(page, "b-burger", "f4", 1);
  for (const s of ["accept", "ready"]) expect((await post(page, `/api/seller/orders/${ref}/${s}`, seller, s === "accept" ? { prepMinutes: 15 } : {})).ok()).toBeTruthy();
  expect((await post(page, "/api/courier/shift", p.token, { on: true })).ok()).toBeTruthy(); // [K1] a new courier starts off shift
  const courier = await panel(context, "courier", p.email, PW), o = courier.locator(`[data-order="${ref}"]`);
  await o.locator('[data-step="claim"]').click();
  await expect(courier.locator("#toast")).toHaveText("Package is yours");

  const admin = await panel(context, "admin", ADMIN, DEV, "people"), c = card(admin, p.email);
  await expect(c).toContainText("Packages with them1");
  await c.locator('[data-step="revoke"]').click();
  await admin.locator("#yes").click();
  await expect(admin.locator("#toast")).toContainText("still has 1 package");
  await expect(c).toContainText("Courier");
  await expect(c).not.toContainText("Secret Street");

  await tab(courier, "mine");
  await o.locator('[data-step="release"]').click();
  await expect(courier.locator("#toast")).toHaveText("Package given back");
  await tab(courier, "available");
  await expect(o).toBeVisible();
  await courier.route((u) => u.pathname === "/api/courier/orders", (r) => r.abort()); // the next request is the button's
  expect((await revoke()).ok()).toBeTruthy();
  await courier.waitForTimeout(700);
  await o.locator('[data-step="claim"]').click();
  await expect(courier.locator("#notice")).toContainText("not a courier account any more");
  const list = await (await page.request.get(ORIGIN + "/api/seller/orders", { headers: { Authorization: "Bearer " + seller } })).json();
  expect(list.find((x: any) => x.ref === ref).status).toBe("ready");
});

test("AD6 two admins: the second one hears that it was already decided", async ({ context, page }) => {
  const p = await person(page), token = await login(page, ADMIN, DEV);
  await applyFor(page, p.token, "courier");
  const admin = await panel(context, "admin"), c = card(admin, p.email);
  await c.locator('[data-step="approve"]').click();
  await approve(page, token, p.email, null); // the other admin, while this one reads the question
  await admin.locator("#yes").click();
  await expect(admin.locator("#toast")).toHaveText("This application was already approved.");
  await expect(c).toHaveCount(0);
});

test("AD7 only admins get in, an admin can not lose the role here, guests can not apply", async ({ context, page }) => {
  const p = await person(page);
  await page.goto(ORIGIN + "/admin/");
  for (const [email, pw] of [[p.email, PW], ["seller@example.com", DEV], ["courier1@example.com", DEV]]) {
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(pw);
    await page.locator("#go").click();
    await expect(page.locator("#notice")).toHaveText("This account is not an admin account. Sign in with the email that has admin access.");
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  }
  const admin = await panel(context, "admin", ADMIN, DEV, "people"), c = card(admin, ADMIN);
  await expect(c).toContainText("only be changed in the database");
  await expect(c.locator("button")).toHaveCount(0);
  await expect(card(admin, p.email)).toHaveCount(0); // customers are not listed
  await page.goto(ORIGIN + "/account/");
  await expect(page.locator("#f")).toBeVisible();
  await expect(page.locator("#work")).toHaveCount(0);
});

test("AD8 a typed email survives a new list; nothing scrolls sideways", async ({ context, page }) => {
  const admin = await panel(context, "admin", ADMIN, DEV, "people");
  await admin.locator("#q").fill("nobody.at.all@exam");
  const p = await person(page), token = await login(page, ADMIN, DEV);
  await applyFor(page, p.token, "courier");
  await approve(page, token, p.email, null); // changes the list under the field
  await expect(card(admin, p.email)).toBeVisible(soon);
  await expect(admin.locator("#q")).toHaveValue("nobody.at.all@exam");
  await expect(admin.locator("#q")).toBeFocused();
  await admin.keyboard.type("ple.com");
  await admin.keyboard.press("Enter");
  await expect(admin.locator("#foundT")).toHaveText("No account with nobody.at.all@example.com");
  await admin.locator("#clearQ").click();
  await expect(card(admin, ADMIN)).toBeVisible();
  await applyFor(page, (await person(page, "N".repeat(80))).token, "seller", "W".repeat(80));
  for (const t of ["applications", "stores", "people", "log"]) {
    await tab(admin, t);
    await expect(admin.locator(".order").first()).toBeVisible(soon);
    for (const width of [360, 390, 899, 900, 1280]) {
      await admin.setViewportSize({ width, height: 800 });
      await admin.waitForTimeout(80);
      expect(await admin.evaluate(() => document.documentElement.scrollWidth), t + " " + width).toBeLessThanOrEqual(width);
      const bar = (await admin.locator("#tabbar").boundingBox())!, col = (await admin.locator("[data-col]").boundingBox())!;
      expect([bar.width, bar.y + bar.height, col.width <= 440], t + " " + width).toEqual([Math.min(width, 440), 800, true]);
    }
  }
});
