# swipe architecture

## Decisions

| Area | Choice | Why |
| --- | --- | --- |
| Backend | Spring Boot 4.2, Java 21, Spring MVC | Asked for by the team. |
| Data access | Spring `JdbcClient` and plain SQL | The schema is the product here (ledger, orders); SQL keeps every lock and constraint visible. |
| Database | Postgres 17 on Neon, project `carsi-marketplace`, database `swipe` | Existing Neon project; a separate database so the marketplace demo is untouched. |
| Migrations | Flyway (`backend/src/main/resources/db/migration`) | V1 schema, V2 services catalogue, V3 instruments, V4 username, V5 hardening (swipe+, token revocation, option holdings, idempotency), V6 store offers, V7 food order flow (roles, store owners, couriers, order events). Runs on start. |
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
| `/account/` | sign in, create account | `account-src/` | none |
| `/seller/` | swipe seller, the restaurant's panel | `panel-src/panel.js`, `seller.js` | none |
| `/courier/` | swipe courier, the courier's panel | `panel-src/panel.js`, `courier.js` | none |

SwipeInvest and SwipeCrypto share one investment account, so buying power is the same in both; each shows only its own assets, orders and notifications, and a link to the other app's screen leads there. `app-look.css` (headers), `splash.html` (launch screen) and `web/img/apps/` (icons) are put into each app's page by `build.sh`.

## How the client and server split the work

Each app keeps one JSON document per user (`app_state`): addresses, baskets, watchlists, inbox, settings. The page paints at once from the device's copy, then `api.js` fetches the server copy and keeps them in step (revisions only move forward).

**Money never comes from the page.** Balances, investment cash and holdings live in the ledger (`accounts`, `ledger_entries`) and `positions`. Whatever a page saves, those fields are overwritten from the database (`ProtectedFields`) before storing and after reading. Every action that moves money calls the API first, and the page only continues when the server accepts it:

| Action | Endpoint | Server checks |
| --- | --- | --- |
| Place a services order | `POST /api/services/orders` | Items belong to the store and are in stock, option names and limits, per-item maximum, price from the catalogue, delivery, per-seller shipping, small-order, service and bag fees, tip from the allowed list, SWIPE50 once per service, store offers, total matches, pay at door only where allowed, balance |
| Cancel | `POST /api/services/orders/{id}/cancel` | Food: only while `placed`. Other services: only before the store starts (first stage) or when scheduled; rides: free in the first 2 minutes, then ₺40 |
| Help refund | `POST /api/services/orders/{id}/refund` | Only items in the order, each once, never more than paid; food only once it is `delivered` |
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

## Food order flow

`placed` → `accepted` → `ready` → `picked_up` → `delivered`. The store can end it with `rejected` (from `placed` or `accepted`), the customer with `cancelled` (from `placed`). A pickup order goes from `ready` straight to `delivered`. The other services only have `placed` and `cancelled`; a database constraint keeps it so.

| Who | Endpoint | Does |
| --- | --- | --- |
| Seller | `GET /api/seller/orders?status=` | Orders of the stores they own, open ones first, at most 200 |
| Seller | `POST /api/seller/orders/{ref}/accept`, `/ready` | Next step |
| Seller | `POST /api/seller/orders/{ref}/reject` `{reason}` | Refunds a balance payment in the same transaction; a SWIPE50 code can be used again |
| Seller | `POST /api/seller/orders/{ref}/hand-over` | Pickup orders: given to the customer |
| Courier | `GET /api/courier/orders/available` | Ready packages nobody took: store and package only, nothing about the customer |
| Courier | `GET /api/courier/orders` | Their own packages, with the customer's name and address until delivered; open ones first, at most 200 |
| Courier | `POST /api/courier/orders/{ref}/claim`, `/release` | Take a package (409 when another courier has it), or give it back before collecting it |
| Courier | `POST /api/courier/orders/{ref}/pick-up`, `/deliver` | Next step |

`ref` is a uuid, because the order number is only unique per customer. The role is read from `users.role` on every request: the wrong role gets 403, someone else's order 404, the wrong status 409. Registering always makes a `customer`; roles and `stores.owner_id` are set in the database. Every change locks the order row and adds a row to `order_events`.

V7 marks food orders from before this flow as `delivered`, except those planned for a later time and placed in the last 2 days: they stay `placed`.

To try it locally, start with `SPRING_PROFILES_ACTIVE=dev`: `DevPeople` makes `seller@example.com` (Burger Yard, Ocakbaşı Kadıköy), `courier1@example.com` and `courier2@example.com`; the password is in that class. It does nothing unless the database is on this machine.

The customer reads it from `GET /api/services/orders` (all) and `GET /api/services/orders/{id}` (one), which for food also give `reason` (why it was rejected), `courier` (first name only) and `deliveredAt`. The web app keeps that answer with the order as `srv`, and Activity, the tracking page and both home pages show it (`food.js`, `swipe-home.html`). It asks every 4 seconds on the tracking page and every 15 on the others while a food order is open: one request at a time, not while hidden, and it saves and repaints only when something changed. Food orders the server does not know (`?demo=full`) and all other services are still timed in the page. `reason` and `courier` are written by other people, so they always go through `esc()`. The first time either page hears of a rejection it adds one note to the inbox (id `rej-<order>`, so it can not repeat) and the home cards show "Rejected" for two minutes.

`frontend/build.sh` cuts the SwipeFinance kit out of `core.js` by line number (1–39 and 96–158): do not add or remove lines before line 158 there.

Errors come back as RFC 9457 problems with `field` and a sentence; the page shows them under that field, the same way as its own checks.

## Seller and courier panels

`/seller/` and `/courier/` are pages of their own on the services shell, with `panel-src/panel.css`. They do not load `api.js`, which uses the customer's session and may open a guest account.

- **Session.** `swipe.seller.auth` and `swipe.courier.auth` in localStorage, next to the customer's `swipe.auth`, so all three can be open in one browser. After the password the panel asks for its order list: 403 means the wrong role, and then nothing is kept. That token is not signed out on the server, as signing out ends every session of the account. The "Sign out" button does do that.
- **Asking.** 5 seconds after the last answer, one request at a time (the courier's two lists one after the other). When the page is seen again it asks at once. While hidden the courier's page does not ask. The seller's page asks every 30 seconds and shows how many orders wait for an answer in the tab's title: "(2) swipe seller". Browsers may slow timers in a tab that has been hidden for some minutes to about once a minute, and a phone may stop them altogether; real alerts need push notifications.
- **Drawing.** Only when the page would look different; the time since the order is filled in separately. The reason for a rejection is typed in a sheet outside the list, and kept as a draft per order until it is sent or the page is left.
- **Buttons.** One action per order at a time, with an `Idempotency-Key`. A running question is dropped first, so an older answer can not undo the step. A second tap at the same place within 0.6 s is ignored, as the next card may have moved up there. After any error, 409 included, the message shows and the list is asked for again. "Delivered" and, for pickup, "Handed over" ask once more; the other steps are one tap.
- **Text.** Names, notes, addresses, options, store names and `scheduled` go through `esc()`; toasts use `textContent`.
- **Layout.** From 900px the open lists stand side by side, wider than the 440px frame. The design-system test L2 therefore does not apply to these two pages.

### Giving someone a role on the live database

There is no screen for this. The person first creates an account at `/account/`. Then run this in the Neon SQL editor, on database `swipe`, with the email in small letters. Each `update` must say 1 row; if not, use `rollback` instead of `commit`.

```sql
-- a seller and their store
begin;
update users set role = 'seller' where email = 'person@example.com' and not guest;
update stores set owner_id = (select id from users where email = 'person@example.com' and role = 'seller')
 where id = 'b-burger' and svc = 'food' and owner_id is null;
commit;

-- a courier
update users set role = 'courier' where email = 'person@example.com' and not guest;

-- check: every food store with its owner, and everyone with a role
select s.id, s.name, u.email, u.role from stores s left join users u on u.id = s.owner_id where s.svc = 'food' order by s.id;
select email, display_name, role from users where role <> 'customer' order by role, email;

-- take it back
begin;
update stores set owner_id = null where owner_id = (select id from users where email = 'person@example.com');
update users set role = 'customer' where email = 'person@example.com';
commit;
```

An account has one role, a store one owner; a seller may own several stores. The role counts from the next request, without signing in again. Orders of a food store without an owner stay `placed`, because nobody can accept them: give every open food store an owner. Before taking a courier's role back, let them deliver or give back their packages.

## Data model

`users` · `app_state` · `accounts` (MAIN, INVEST, VAULT per currency) · `ledger_entries` (amount and balance after, every movement) · `service_configs`, `stores`, `items` · `service_orders`, `service_order_lines`, `order_events` · `bills` · `transfers` · `fx_trades` · `instruments` · `invest_orders` · `positions`.

## Still sample or simulated

- Prices, stores, instruments and FX rates are the prototype's sample values; there is no market data feed.
- No real payments, card issuing, KYC provider, order routing or crypto custody. Card payments are recorded, not charged.
- Futures prices, IPO allocation and round-ups are calculated in the page; the server only moves the cash.
- swipe+ membership is kept on the server and used for pricing, but not billed yet.
- `?demo=full` (services) seeds sample orders only in the browser; cancelling or refunding those does not move money.

## Next

1. Native screens in the Expo app against the same API.
2. A screen to give roles and stores; real statuses for the other services; push notifications.
