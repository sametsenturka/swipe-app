# swipe architecture

## Decisions

| Area | Choice | Why |
| --- | --- | --- |
| Backend | Spring Boot 4.2, Java 21, Spring MVC | Asked for by the team. |
| Data access | Spring `JdbcClient` and plain SQL | The schema is the product here (ledger, orders); SQL keeps every lock and constraint visible. |
| Database | Postgres 17 on Neon, project `carsi-marketplace`, database `swipe` | Existing Neon project; a separate database so the marketplace demo is untouched. |
| Migrations | Flyway (`backend/src/main/resources/db/migration`) | V1 schema, V2 services catalogue, V3 instruments, V4 username, V5 hardening (swipe+, token revocation, option holdings, idempotency), V6 store offers, V7 food order flow (roles, store owners, couriers, order events), V8 the same for express, water and flowers, V9 for market (sellers, packages), V10 admin role, applications and the admins' log, V20 triggers. Runs on start. |
| Auth | Stateless JWT (HS256) via Spring Security resource server; BCrypt passwords | Email and password; an account is required. Guest accounts exist only with `GUESTS=true` (dev and test profiles). Signing out revokes the account's tokens. |
| Web client | The approved prototypes, served by Spring Boot, with `api.js` in front | They pass the flow tests and the design-system standards. `mobile/` is an Expo app that shows the same site. |
| API docs | springdoc, `/api/docs` | |

## The apps

| Address | App | Source | Saved state |
| --- | --- | --- | --- |
| `/` | swipe home | `swipe-home.html` | reads `svc` and `fin` |
| `/services/` | food, express, market, ride, water, flowers | `services-src/` | `svc` |
| `/finance/` | SwipeFinance | `finance-src/bank.js` and the shared kit in `services-src/core.js` | `fin` |
| `/invest/` | SwipeInvest | `invest-src/inv.js` | `inv` |
| `/crypto/` | SwipeCrypto | the same `inv.js`; the address decides which app it is | `inv` |
| `/account/` | sign in, create account, apply to become a seller or courier | `account-src/` | none |
| `/seller/` | swipe seller, the restaurant's panel | `panel-src/panel.js`, `seller.js` | none |
| `/courier/` | swipe courier, the courier's panel | `panel-src/panel.js`, `courier.js` | none |
| `/admin/` | swipe admin: applications, stores, people, log | `panel-src/panel.js`, `admin.js` | none |

SwipeInvest and SwipeCrypto share one investment account, so buying power is the same in both; each shows only its own assets, orders and notifications, and a link to the other app's screen leads there. `app-look.css` (headers), `splash.html` (launch screen) and `web/img/apps/` (icons) are put into each app's page by `build.sh`.

## How the client and server split the work

Each app keeps one JSON document per user (`app_state`): addresses, baskets, watchlists, inbox, settings. The page paints at once from the device's copy, then `api.js` fetches the server copy and keeps them in step (revisions only move forward).

**Money never comes from the page.** Balances, investment cash and holdings live in the ledger (`accounts`, `ledger_entries`) and `positions`. Whatever a page saves, those fields are overwritten from the database (`ProtectedFields`) before storing and after reading. Every action that moves money calls the API first, and the page only continues when the server accepts it:

| Action | Endpoint | Server checks |
| --- | --- | --- |
| Place a services order | `POST /api/services/orders` | Items belong to the store and are in stock, option names and limits, per-item maximum, price from the catalogue, delivery, per-seller shipping, small-order, service and bag fees, tip from the allowed list, SWIPE50 once per service, store offers, total matches, pay at door only where allowed, balance |
| Cancel | `POST /api/services/orders/{id}/cancel` | Only while `placed`; rides: free in the first 2 minutes, then ₺40 |
| Help refund | `POST /api/services/orders/{id}/refund` | Only items in the order, each once, less their share of the store offer or SWIPE50, never more than paid; only once `delivered`. A missing 19 L bottle also brings back the deposit paid for it |
| Ride | `POST /api/services/rides`, `/rides/{id}/change` | Fare recomputed (distance, time, stops, type, surge), cash only for taxis, tip once |
| Transfer | `POST /api/finance/transfers` | Amount, IBAN mod-97, ₺100,000 FAST limit, balance |
| Bills, top-ups, QR, card top-up | `/api/finance/bills/{id}/pay`, `/topups`, `/qr`, `/add-money` | Bill amount from the database, pays once; top-up amounts and number format; QR ≤ ₺5,000; card top-ups ≤ ₺50,000 a day |
| Exchange | `POST /api/finance/exchange` | Server rates and spreads |
| Savings goals | `POST /api/finance/vaults/{id}/move` | Each goal is its own ledger account |
| Identity check | `POST /api/finance/verify` | T.C. identity number check digits |
| Invest order | `POST /api/invest/orders` | Server price, fractional rules, commission/spread, 10% price collar, buying power, holdings for sells |
| Crypto convert / send | `/api/invest/crypto/convert`, `/crypto/send` | Holdings, 0.5% spread, address length |
| Lira ↔ dollar | `/api/invest/cash/convert` | Server rate, 0.2% spread |
| Options | `/api/invest/options` | Server price, holdings for closing and covered calls, cash |
| Futures, IPO | `/api/invest/cash` | Kind, size, cash available. Contract pricing is still simulated in the page. |

## Order flow of food, express, water, flowers and market

`placed` → `accepted` → `ready` → `picked_up` → `delivered`. The store can end it with `rejected` (from `placed` or `accepted`), the customer with `cancelled` (from `placed`), and the system with `cancelled` when no store answered in time (T1, the event's actor is `system`). The courier can end it with `undelivered` (from `picked_up`). A pickup order (food only) goes from `ready` straight to `delivered`. Rides only have `placed` and `cancelled`, timed in the page; a database constraint keeps it so. The code is one flow for all five: `StoreOrders` moves orders on, `ServiceOrders` places, cancels and refunds.

| Who | Endpoint | Does |
| --- | --- | --- |
| Seller | `GET /api/seller/orders?open=1` | All open orders (`placed`, `accepted`, `ready`) of the stores and market sellers they own |
| Seller | `GET /api/seller/orders?limit=&before=` | Past orders, newest first, a page of 1–100 (50) placed before `before`. Without these parameters: open ones first, at most 200, as before |
| Seller | `POST /api/seller/orders/{ref}/accept` `{prepMinutes}` | 5–60, required. Sets `accepted_at`; `late` and the customer's `eta` come from it |
| Seller | `POST /api/seller/orders/{ref}/ready` | Next step |
| Seller | `GET /api/seller/stores`, `POST /api/seller/stores/{id}/pause`, `/resume` | Their stores and market sellers, paused or not, with the average stars |
| Seller | `POST /api/seller/orders/{ref}/reject` `{reason}` | Refunds a balance payment in the same transaction; a SWIPE50 code can be used again |
| Seller | `POST /api/seller/orders/{ref}/out-of-stock` `{line}` | Only while `accepted`. Takes one line out and pays it back once, less its share of the discount; at the door that much less is collected. The last item can not go (409 `last_item`): reject instead |
| Seller | `POST /api/seller/orders/{ref}/hand-over` | Pickup orders: given to the customer |
| Courier | `GET`, `POST /api/courier/shift` `{on}` | On or off shift. Off with a package is 409 `open_packages` |
| Courier | `GET /api/courier/orders/available` | On shift only: packages being prepared or ready that nobody took; store and package only, nothing about the customer |
| Courier | `GET /api/courier/orders?open=1`, `?limit=&before=` | Their own packages, with the customer's name, note and address while open; paged like the seller's |
| Courier | `POST /api/courier/orders/{ref}/claim`, `/release` | Take a package while it is prepared or ready (409 `already_taken`, `off_shift`, `too_many` above 2), or give it back before collecting it |
| Courier | `POST /api/courier/orders/{ref}/pick-up` | Only once it is `ready` |
| Courier | `POST /api/courier/orders/{ref}/deliver` `{code, idChecked}` | The customer's code unless it is left at the door (422 `wrong_code`, after 5 409 `code_locked`); `idChecked` when something is for 18 and over. Keeps `cash_collected` for a door payment |
| Courier | `POST /api/courier/orders/{ref}/undelivered` `{reason}` | `nobody_home`, `no_id` or `wrong_address`. Pays back what is left of a balance payment, nothing is collected at the door. A SWIPE50 code stays used and help stays closed |
| Customer | `POST /api/services/orders/{id}/address` `{address}` | Flowers only, until the courier has picked them up |
| Customer | `POST /api/services/orders/{id}/rating` `{store, courier, comment}` | Once, after delivery |
| Customer | `GET /api/catalog/closed` | Stores and market sellers that take no orders now (paused, or nobody runs them) |
| Admin | `GET /api/admin/stuck` | Orders waiting too long: no answer, late, or no courier |

The rules these keep, with their ids, are in [ORDER-STANDARDS.md](ORDER-STANDARDS.md). Placing an order also takes `extra.dnote` (a note for the courier), `extra.door` (leave at the door) and, for food, `extra.cutlery`; a delivery not left at the door gets a 4-digit `delivery_code`, which only the customer's answers carry while it is open (`code`), together with `eta`, `late`, `leaveAtDoor` and `rated`. A store nobody runs, or one that is paused, refuses orders with 409 `store_unavailable`. Every minute `OrderDeadlines` cancels what no store answered in time (`swipe.orders.answer-within`, 8 minutes; off in tests).

`ref` is a uuid, because the order number is only unique per customer. The role is read from `users.role` on every request: the wrong role gets 403, someone else's order 404, the wrong status 409. Registering always makes a `customer`; an admin gives the seller and courier roles and the owners of stores and market sellers (see Admin panel). `claim` reads the role once more and holds it until it is done, so a role taken back at that moment leaves no package behind. Every change locks the order row and adds a row to `order_events`.

`total` is what was paid at first and never changes; everything given back before the end adds up in `refunded`. Reject, cancel and undelivered pay back `total - refunded`, and that is also what is collected at the door.

- **Express.** Each line keeps the customer's choice for an item that is out of stock (`repl`: `best` or `refund`), which the seller sees. When something in the package is for 18 and over, the courier's packages carry `checkId`.
- **Water.** `deposit` = (19 L bottles − empties given back) × ₺150, never below 0, worked out by the server and part of `total`; offers, SWIPE50 and the minimum do not look at it. More empties than bottles is refused. When bottles are out of stock it is worked out again and the difference paid back. The courier sees how many empties to take. Delivery times are 10–12, 12–15, 15–18 and 18–21; flowers 10–14, 14–18 and 18–21 (`ORDERS.HOURS` in `web/js/orders.js`).
- **Flowers.** The courier gets the recipient's name, phone and address, only for a package they took and until it is over. The seller gets the card message, not the recipient. For an anonymous order no answer to a seller or courier has the sender's name (`customer` is null, `anonymous` true).

- **Market.** One store (`m-market`) with many sellers (`market_sellers`; `items.seller`). See below.

What help and out of stock pay back for an item is its price less its share of the store offer or SWIPE50. A bottle deposit only goes back as far as it was paid and not returned yet: orders from before V8 have `deposit` 0, so none of it goes back. Only a `missing` bottle brings its deposit back; a damaged or wrong one is still with the customer.

### Market: one basket, a package per seller

`POST /api/services/orders` divides the basket. Every seller gets an order of its own (`seller_id`, `title` is the seller's name), so accept, reject, out of stock, courier, cancel and help work per package with the code above. The packages share `group_id`, and the answer lists them in `packages`.

- **One transaction, one payment.** The ledger has one entry for all of it (`ref_type` `service_order_group`, `ref_id` the group). What goes back is written per package, with its order number. Without enough balance there is no package at all.
- **Shipping** is per package: ₺49.99 below ₺500 from that seller, free with swipe+. It is not worked out again when an item is taken out later.
- **SWIPE50** is shared by the price of the items: each part is rounded down to the kuruş and what is left goes to the largest remainders. If the packages do not add up to exactly what is paid, nothing is placed. The code is free again only when every package that had a part of it was rejected.
- **Numbers.** The first package has the number the page sent, the others a random free one. A suffix would show a seller that there are other packages. `group_id` is in the customer's answers only.
- **Who.** `market_sellers.owner_id` decides; owning the store `m-market` gives no access to packages. The courier collects at `market_sellers.address`.

Placing an order, for every service but rides, first locks the customer's row with `for no key update`: the order number and SWIPE50 are checked without another basket in between. It is not `for update`, because that would also hold up every insert that points at the customer (order events, idempotency keys). Placing locks the customer, then the account; the other steps lock an order, then the account, so they can not wait for each other in a circle.

V7 marks food orders from before this flow as `delivered`, except those planned for a later time and placed in the last 2 days: they stay `placed`. V8 does the same for express, water and flowers (flowers: 3 days), and fills recipient, address and card message of the flower orders still open from `extra`. An open express or water order from before has no address; the panel says so. V9 marks every `placed` market order as `delivered`, as market has no delivery times. Those keep no seller, because one could hold items of several, and are in no seller's list.

To try it locally, start with `SPRING_PROFILES_ACTIVE=dev`: `DevPeople` makes `seller@example.com` (every store without an owner, and in the market Northwind Audio and Kadıköy Textile), `seller2@example.com` (Evim Home, Peak Sports, Kitapçı), `courier1@example.com`, `courier2@example.com` and `admin@example.com`; the password is in that class. On every start, stores and market sellers of that list without an owner go to that person, also when the account was there before. It does nothing unless the database is on this machine.

The customer reads it from `GET /api/services/orders` (all) and `GET /api/services/orders/{id}` (one), which for these five also give `reason` (why it was rejected, or the code of why it was not delivered), `courier` (first name only), `deliveredAt`, `refunded`, `out` (items taken out, with the money), `empties`, for flowers `address` and for market `group` and `seller`. The web app keeps that answer with the order as `srv`, and Activity, the tracking page and both home pages show it (`orders.js` in `services-src`, `swipe-home.html`; what they and the panels must say the same is in `web/js/orders.js`). It asks every 4 seconds on the tracking page and every 15 on the others while such an order is open: one request at a time, not while hidden, and it saves and repaints only when something changed. Orders the server does not know (`?demo=full`) and rides are still timed in the page. Each market package is an order of its own there too; its page lists the others of the basket and follows them as well. `reason` and `courier` are written by other people, so they always go through `esc()`. The first time either page hears of a rejected or undelivered order it adds one note to the inbox (id `rej-<order>` or `und-<order>`, so it can not repeat; for market it names the seller and says what happens to the other packages) and the home cards show it for two minutes.

`frontend/build.sh` cuts the SwipeFinance kit out of `core.js` by line number (1–39 and 96–158): do not add or remove lines before line 158 there. `shell.html` is SwipeFinance's too, so styles for only the services app and the account page are in `services-src/services.css`.

**Basket button.** `basketBtn(store)` in `core.js` stands at the top right of the services home, food, express, market, water, flowers and store pages. The badge counts what is in all baskets together ("99+" above 99, none at 0). On the page of a store it opens that store's basket; elsewhere, or when that one is empty and another is not, the only full basket or a list to choose from.

Errors come back as RFC 9457 problems with `field` and a sentence; the page shows them under that field, the same way as its own checks.

## Seller, courier and admin panels

`/seller/`, `/courier/` and `/admin/` are pages of their own on the services shell, with `panel-src/panel.css`. They do not load `api.js`, which uses the customer's session and may open a guest account.

- **Session.** `swipe.seller.auth`, `swipe.courier.auth` and `swipe.admin.auth` in localStorage, next to the customer's `swipe.auth`, so all of them can be open in one browser. After the password the panel asks for its order list: 403 means the wrong role, and then nothing is kept. That token is not signed out on the server, as signing out ends every session of the account. The "Sign out" button does do that. A role that is taken back while the panel is open closes it on the next request, with a message that says so.
- **Asking.** 5 seconds after the last answer, one request at a time (the courier's two lists one after the other). When the page is seen again it asks at once. While hidden the courier's page does not ask. The seller's page asks every 30 seconds and shows how many orders wait for an answer in the tab's title: "(2) swipe seller". Browsers may slow timers in a tab that has been hidden for some minutes to about once a minute, and a phone may stop them altogether; real alerts need push notifications.
- **Drawing.** Only when the page would look different; the time since the order is filled in separately. The reason for a rejection is typed in a sheet outside the list, and kept as a draft per order until it is sent or the page is left.
- **Buttons.** One action per order at a time, with an `Idempotency-Key`. A running question is dropped first, so an older answer can not undo the step. A second tap at the same place within 0.6 s is ignored, as the next card may have moved up there. After any error, 409 included, the message shows and the list is asked for again. "Delivered", "Out of stock", "Not delivered" (with a reason) and, for pickup, "Handed over" ask once more; the other steps are one tap.
- **Text.** Names, notes, addresses, options, store names and `scheduled` go through `esc()`; toasts use `textContent`.
- **Layout.** The same 440px phone frame as the customer's apps, also on a computer: one list at a time, the tabs at the bottom.

## Admin panel

`AdminController` reads the role from the database on every call (`Roles.require`); any other role gets 403.

| Who | Endpoint | Does |
| --- | --- | --- |
| Customer | `GET /api/applications` | Their role now and their latest application, with the reason of a rejection |
| Customer | `POST /api/applications` `{kind, wanted, note}` | `seller` (store in their own words and a note) or `courier` (note optional). Not for guests (403) or accounts with a role (409). One open application per person, kept by a unique index |
| Admin | `GET /api/admin/applications` | The ones waiting, the longest wait first |
| Admin | `POST /api/admin/applications/{ref}/approve` `{place}` | `place` for a seller: `store:<id>` or `market:<id>`, without an owner. Role, owner, decision and log are one transaction |
| Admin | `POST /api/admin/applications/{ref}/reject` `{reason}` | The person sees the reason and may apply again |
| Admin | `GET /api/admin/stores` | Stores and market sellers: without an owner first, of those the most orders waiting first. After a release this shows whose orders nobody can accept. `m-market` is left out, as owning it gives nothing |
| Admin | `POST /api/admin/stores/{ref}/assign` `{email, was, confirm}`, `/remove` `{was, confirm}` | The new owner must be a seller already. `was` is the owner the admin saw: 409 `owner_changed` when that is out of date |
| Admin | `GET /api/admin/people`, `POST /people/search` `{email}` | Everyone with a role; a customer only by their whole email |
| Admin | `POST /api/admin/people/{ref}/revoke` `{confirm}` | Back to customer. Not while a courier has a package that is `ready` or `picked_up` (409 `open_packages`). A seller's stores lose their owner in the same transaction |
| Admin | `GET /api/admin/log` | The last 200 changes: who, what, to whom, which store, when (`admin_actions`) |

- **Warning.** Changing or removing an owner, or a seller's role, with open orders (`placed`, `accepted`, `ready`) answers 409 `open_orders` with their number. The panel shows it and sends the same again with `confirm: true`.
- **Two at once.** Locks are taken in the order application, person, store. Of two admins the second gets 409 `already_decided`. Approving locks the account and reads its role again: one that is not `customer` any more gives 409 `not_customer` and is not written over.
- **The admin role** can not be given or taken in the app, also not one's own. Only SQL does (below), and that is not in the admins' log, only in the table `audit_log`.
- **Not shown.** Of orders the admin gets counts only. No query here reads addresses, order contents or balances.

### The first admin on the live database

The person first creates an account at `/account/`. Then run this in the Neon SQL editor, on database `swipe`, with the email in small letters. The `update` must say 1 row; if not, use `rollback` instead of `commit`.

```sql
begin;
update users set role = 'admin' where email = 'person@example.com' and role = 'customer' and not guest;
commit;

-- everyone who is an admin
select email, display_name from users where role = 'admin' order by email;

-- take it back
update users set role = 'customer' where email = 'person@example.com' and role = 'admin';
```

It counts from the next request. Everything else is done at `/admin/`: approve sellers and couriers, give stores and market sellers an owner. An account has one role, a store or market seller one owner; a person may own several.

Orders of a store without an owner stay `placed`, because nobody can accept them, and the customer can only cancel. So after a release that brings new stores or sellers, look at Stores first. The address a courier collects at for a market seller still has no screen (V9 filled in examples):

```sql
update market_sellers set address = 'Street 1, District' where id = 'nw';
```

## Triggers

The database itself refuses to change history (ledger, transfers, order events, logs), a balance without its ledger entry, and a status step that does not exist. It writes every change of a role or a store owner to `audit_log`, also one made with SQL. The rules for triggers, the list and how to add one: [TRIGGERS.md](TRIGGERS.md) (in Turkish).

## Data model

`users` · `app_state` · `accounts` (MAIN, INVEST, VAULT per currency) · `ledger_entries` (amount and balance after, every movement) · `service_configs`, `stores`, `market_sellers`, `items` · `service_orders`, `service_order_lines`, `order_events` · `role_applications`, `admin_actions`, `audit_log` · `bills` · `transfers` · `fx_trades` · `instruments` · `invest_orders` · `positions`.

## Still sample or simulated

- Prices, stores, instruments and FX rates are the prototype's sample values; there is no market data feed.
- No real payments, card issuing, KYC provider, order routing or crypto custody. Card payments are recorded, not charged.
- Futures prices, IPO allocation and round-ups are calculated in the page; the server only moves the cash.
- swipe+ membership is kept on the server and used for pricing, but not billed yet.
- `?demo=full` (services) seeds sample orders only in the browser; cancelling or refunding those does not move money.

## Next

1. Native screens in the Expo app against the same API.
2. Push notifications, also for a decided application.
