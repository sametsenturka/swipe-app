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

SwipeInvest and SwipeCrypto share one investment account, so buying power is the same in both; each shows only its own assets, orders and notifications, and a link to the other app's screen leads there. `app-look.css` (headers), `splash.html` (launch screen) and `web/img/apps/` (icons) are put into each app's page by `build.sh`.

## How the client and server split the work

Each app keeps one JSON document per user (`app_state`): addresses, baskets, watchlists, inbox, settings. The page paints at once from the device's copy, then `api.js` fetches the server copy and keeps them in step (revisions only move forward).

**Money never comes from the page.** Balances, investment cash and holdings live in the ledger (`accounts`, `ledger_entries`) and `positions`. Whatever a page saves, those fields are overwritten from the database (`ProtectedFields`) before storing and after reading. Every action that moves money calls the API first, and the page only continues when the server accepts it:

| Action | Endpoint | Server checks |
| --- | --- | --- |
| Place a services order | `POST /api/services/orders` | Items belong to the store and are in stock, option names and limits, per-item maximum, price from the catalogue, delivery, per-seller shipping, small-order, service and bag fees, tip from the allowed list, SWIPE50 once per service, store offers, total matches, pay at door only where allowed, balance |
| Cancel | `POST /api/services/orders/{id}/cancel` | Food: only while `placed`. Other services: only before the store starts (first stage) or when scheduled; rides: free in the first 2 minutes, then ₺40 |
| Help refund | `POST /api/services/orders/{id}/refund` | Only items in the order, each once, never more than paid |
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
| Seller | `GET /api/seller/orders?status=` | Orders of the stores they own |
| Seller | `POST /api/seller/orders/{ref}/accept`, `/ready` | Next step |
| Seller | `POST /api/seller/orders/{ref}/reject` `{reason}` | Refunds a balance payment in the same transaction; a SWIPE50 code can be used again |
| Seller | `POST /api/seller/orders/{ref}/hand-over` | Pickup orders: given to the customer |
| Courier | `GET /api/courier/orders/available` | Ready packages nobody took: store and package only, nothing about the customer |
| Courier | `GET /api/courier/orders` | Their own packages, with the customer's name and address until delivered |
| Courier | `POST /api/courier/orders/{ref}/claim`, `/release` | Take a package (409 when another courier has it), or give it back before collecting it |
| Courier | `POST /api/courier/orders/{ref}/pick-up`, `/deliver` | Next step |

`ref` is a uuid, because the order number is only unique per customer. The role is read from `users.role` on every request: the wrong role gets 403, someone else's order 404, the wrong status 409. Registering always makes a `customer`; roles and `stores.owner_id` are set in the database. Every change locks the order row and adds a row to `order_events`.

V7 marks food orders from before this flow as `delivered`, except those planned for a later time and placed in the last 2 days: they stay `placed`.

To try it locally, start with `SPRING_PROFILES_ACTIVE=dev`: `DevPeople` makes `seller@example.com` (Burger Yard, Ocakbaşı Kadıköy), `courier1@example.com` and `courier2@example.com`; the password is in that class. It does nothing unless the database is on this machine.

The web app does not show these statuses yet (its stages are timed in the page) and does not send the delivery `address`, so couriers see it as empty.

Errors come back as RFC 9457 problems with `field` and a sentence; the page shows them under that field, the same way as its own checks.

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
2. Show the server's food order status in the web app and send the delivery address; seller and courier screens; push notifications.
