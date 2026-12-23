# Order standards: customer, seller, courier

What every order of food, express, water, flowers and market must keep to, from the moment it is placed until it is over. Rides are timed in the page and are not covered here. Each standard has an id; code, tests and docs name it in brackets, for example `[T1]`. Where it is kept says which part makes sure of it.

Status: **kept** means the server enforces it and a test in `OrderStandardsTest` (or an older order-flow test) checks it.

## Orders and stores (O)

| Id | Standard | Where it is kept | Status |
| --- | --- | --- | --- |
| O1 | Every step locks the order row, and of two people acting at once the second sees what the first did. | `StoreOrders.lock` | kept |
| O2 | Every change of status, and every claim or release by a courier, is written to `order_events` in the same transaction. | `OrderEvents` | kept |
| O3 | A store that nobody runs takes no orders: placing one is refused with 409 `store_unavailable`. For market, the seller of every item must have an owner. | `ServiceOrders.takingOrders` | kept |
| O4 | A seller can pause a store (or a market seller) and resume it. A paused store takes no orders; the customer's pages say "Not taking orders right now". | `POST /api/seller/stores/{id}/pause`, `/resume`; `GET /api/catalog/closed` | kept |

## Time (T)

| Id | Standard | Where it is kept | Status |
| --- | --- | --- | --- |
| T1 | An order for now that no store accepted within 8 minutes is cancelled by the system, and so is an order for later that is not accepted an hour before its time starts. The balance part is paid back in the same transaction, a SWIPE50 code can be used again, and the customer reads why. Safe with several app servers (`for update skip locked`). | `OrderDeadlines` every minute, `StoreOrders.cancelUnanswered`; `ORDER_ANSWER_WITHIN` | kept |
| T2 | Accepting asks how long it takes (5–60 minutes; the panel offers 10, 15, 20, 30 and 45). The customer gets an arrival time: those minutes plus 15 for the ride (none for pickup). | `accept {prepMinutes}`; `eta` in the customer's order | kept |
| T3 | An order not ready when the store said is late: the seller's card says "Late", the customer gets a new time (now + 20 minutes, 5 for pickup) and one note. | `StoreOrders.LATE`, `ETA` | kept |
| T4 | The admin sees what waits too long: no store answer after 5 minutes, late, or ready for 10 minutes with no courier. | `GET /api/admin/stuck`, the admin panel's Stuck tab | kept |

## Customer (C)

| Id | Standard | Where it is kept | Status |
| --- | --- | --- | --- |
| C1 | The customer can leave a note for the courier (up to 200 characters) and, for food, ask for cutlery. The store sees both; the courier sees the note only while the package is theirs and open. | `extra.dnote`, `extra.cutlery`; seller and courier views | kept |
| C2 | The customer can cancel until the store accepts; after that, help is there once the order is delivered. | `ServiceOrders.cancel`, `refund` | kept |
| C3 | A delivered order can be rated once: 1–5 stars for the store and, for a delivery, the courier, with a comment of up to 300 characters. The seller sees the stars of an order and the average of each store. | `POST /api/services/orders/{id}/rating`, `order_ratings` | kept |
| C4 | The customer gets one note in the inbox for each step: accepted (with the time), on the way (with the code), delivered, late, and cancelled by the system; rejected and not delivered as before. Each note has the order's own id, so it never repeats. | `services-src/orders.js` (`STEP_NOTES`, `tellFailed`) | kept in the app |

## Door (D)

| Id | Standard | Where it is kept | Status |
| --- | --- | --- | --- |
| D1 | A delivery has a 4-digit code that only the customer sees while it is on its way. The courier must enter it; a wrong code is 422 `wrong_code`, and after 5 wrong codes it is 409 `code_locked` and goes to support. A package left at the door needs no code. | `delivery_code`, `StoreOrders.deliver` | kept |
| D2 | When something in the package is for 18 and over, the courier must say they checked an ID (`idChecked`), or delivering is refused. | `StoreOrders.deliver` | kept |
| D3 | "Leave at the door" is refused when the order is paid at the door, is flowers (a gift is handed over), or has an item for 18 and over. | `ServiceOrders.door` | kept |

## Money (M)

| Id | Standard | Where it is kept | Status |
| --- | --- | --- | --- |
| M1 | `total` never changes; everything paid back adds up in `refunded`, and nobody is paid back more than `total - refunded`. | `StoreOrders.payBack`, `outOfStock` | kept |
| M2 | Reject, cancel, not delivered and the T1 deadline pay back the balance part in the same transaction as the change. | `payBack` | kept |
| M3 | What a courier takes at the door is kept with the order (`cash_collected`) and in its event; the courier's History shows today's total. | `StoreOrders.deliver`, courier panel | kept |

## Couriers (K)

| Id | Standard | Where it is kept | Status |
| --- | --- | --- | --- |
| K1 | Only a courier on shift sees and takes packages. A courier can not end the shift with a package. | `POST /api/courier/shift {on}`, `users.courier_online` | kept |
| K2 | A courier has at most 2 packages at once (being prepared, ready or on the way): the third is 409 `too_many`. | `StoreOrders.MAX_PACKAGES` | kept |
| K3 | A courier can take a package while the store prepares it ("Being prepared") and pick it up once it is ready. A package the store rejects leaves the courier's list. | `claim`, `pickUp` | kept |
| K4 | Two couriers can never have the same package. | row lock in `claim` | kept |

## Privacy and safety (P)

| Id | Standard | Where it is kept | Status |
| --- | --- | --- | --- |
| P1 | Nobody sees the customer's name, phone or address before taking the package, and the courier stops seeing them once it is over. | `PACKAGE_VIEW`, `courierView` | kept |
| P2 | Someone else's order answers like one that does not exist (404); the wrong role gets 403; the wrong status 409. | `ofSeller`, `ofCourier`, `Roles` | kept |
| P3 | An anonymous flower order never shows the sender's name to the store or the courier. | `SELLER_VIEW` | kept |
| P4 | Everything people type goes through `esc()` in every page. | panels and app | kept |

## Scale and lists (E)

| Id | Standard | Where it is kept | Status |
| --- | --- | --- | --- |
| E1 | Panels ask at most once every 5 seconds, one request at a time, and not while hidden (the seller every 30 seconds). | `panel.js` | kept |
| E2 | A seller's and a courier's open orders always come whole (`?open=1`); past ones come in pages of 50 (`?limit=&before=`), with "Show older" in History. | `forSeller`, `forCourier`, `panel.js` | kept |
| E3 | What the lists ask for every few seconds has a partial index: available packages, open orders per store and market seller, orders waiting for an answer, and the last event of a status. | `V21__order_standards.sql` | kept |

## Still open

- Push notifications to phones: the panels only ask while open, and a phone may stop a hidden page.
- Offering a package to the nearest courier instead of a list for everyone needs courier locations.
- Couriers do not get paid per delivery yet, and tips are not passed on to them.
