# swipe UI tests

Automated checks for the **swipe UI standards** (design system: https://claude.ai/artifact/GYwAtRq7eW2P8FRGndSkDW, section "UI standards").
Each test title starts with the rule ID it checks (A2, V1, P1 …). Rules marked *review* in the standards are checked by a person, not here.

## Run

```bash
npm install
npx playwright install chromium   # skip if Chromium is already installed
# default target: ../01-prototypes/swipe-home.html
npx playwright test --trace off
# any other screen (file or URL):
SWIPE_URL=file:///abs/path/new-screen.html npx playwright test --trace off
SWIPE_URL=http://localhost:3000/ npx playwright test --trace off
```

Reference device: Pixel 7 (Chromium). Layout tests also run at 360, 390, 440 and 1280px.

## What a screen must provide for the tests

| Hook | Used by |
| --- | --- |
| `<html lang="en">`, viewport meta with `viewport-fit=cover` | C1, L4 |
| `<nav>` tab bar (last `<nav>` on the page), current item `aria-current="page"` | L3 |
| Bottom sheet: trigger `aria-haspopup="dialog"`, sheet `role="dialog" aria-modal="true"` | P1, P5 |
| Carousel: container `aria-roledescription="carousel"`, slides `aria-roledescription="slide"`, one dot per slide with `aria-current` | P2, P3 |
| Toast: `role="status"`; something with `data-msg` that raises one | P4 |
| Small controls allowed at 24px (carousel dots only): wrap them in `data-ds-target="24"` | A2 |
| The 440px app frame carries `data-ds-frame` | V4 |
| Names and acronyms allowed to be capitalised mid-phrase: `<meta name="ds-proper-nouns" content="Elif,IBAN,…">` | C1 |
| Multi-screen flows: each screen opens from its hash (`flow.html#amount`), so the suite runs once per screen | all |

Pattern tests (tab bar, sheet, carousel, toast, address picker, crypto risk line) skip themselves when the screen has no such pattern.

## Flow tests

`tests/flow-finance.spec.ts` (FIN1–FIN9) walks the SwipeFinance current account: account opening with identity-number check, new IBAN with inline errors, transfer limits and the scam warning, bill payment, card freeze, dispute, exchange with risk line, savings goal, hidden balances. Target: `FINANCE_URL` or `../01-prototypes/swipe-finance.html`. For the standards suite add `?demo=on` to skip account opening, for example `SWIPE_URL='file:///…/swipe-finance.html?demo=on#cards'`.

`tests/flow-food-status.spec.ts` (FS1–FS16) walks a food order through its real statuses, moved on by the local seller and courier: delivery, pickup, planned, rejected, no connection, how often it asks, escaping. It needs a local server with the `dev` profile (SV12 uses the same accounts), otherwise it skips itself. Target: `SERVICES_URL`.

`tests/flow-food-panels.spec.ts` (PN1–PN15) walks the seller and courier panels next to a customer in one browser: delivery, rejection, pickup, two couriers, wrong role, double taps, 409, how often they ask (hidden too), escaping, layout. Same server and `SERVICES_URL` as above.

`tests/flow-store-orders.spec.ts` (SO1–SO13) walks express, water and flowers from basket to door with both panels: what to do per item, age check, bottle deposit and empties, delivery times, recipient, address change, anonymous sender, escaping, small phones; and out of stock and not delivered, the latter for food too. Same server and `SERVICES_URL` as above.

`tests/flow-market-orders.spec.ts` (MK1–MK6) walks a market basket of two sellers: one payment, a package and a status per seller, a rejection that leaves the other package alone, the shared SWIPE50, cancelling one package, returns and help. Same server and `SERVICES_URL` as above; it also uses `seller2@example.com`.

`tests/flow-basket.spec.ts` (BK1–BK10) checks the basket button at the top right of the services app (number, 99+, live update, which basket opens, screen reader, both themes, 320 and 360px) and the small fixes of `docs/POLISH.md`. Same server and `SERVICES_URL` as above.

`tests/flow-admin.spec.ts` (AD1–AD8) walks applying on `/account/` and the admin panel: approve with a store, reject with a reason, owners with a warning for open orders, a role taken back (the open panel closes, the person applies again), a courier with a package, two admins at once, who gets in, escaping, layout. Same server and `SERVICES_URL` as above; it uses `admin@example.com` and the restaurants that `DevPeople` gives to nobody.

`tests/flow-services.spec.ts` (SV1–SV14) walks swipe services: food options, checkout, tip, cancel refund, dietary filter, express minimum, replacements and age check, photo list, market variants, per-seller shipping, instalments, price alert, ride PIN and safety, cash only for taxis, water subscription, flower recipient checks, help refund, one search, activity. Target: `SERVICES_URL` or `../01-prototypes/swipe-services.html`. For the standards suite add `?demo=full` to seed baskets and orders in every state (`F-100201` live food order, `R-100300` live ride), and `&theme=dark` for the dark theme.

`tests/flow-invest.spec.ts` (INV1–INV22) walks SwipeFinance invest: risk profile gate, order ticket errors and review, options approval and quiz, payoff numbers, futures leverage gate, signed gains and losses, alerts, AI labels, no celebration, keyboard chart reading, portfolio chart = total, confirmed cancel, account opening with W-8BEN, offline pause, rejected far limit, Max chip, watchlists, opt-in dark theme. Target: `INVEST_URL` or `../01-prototypes/swipe-invest.html`. To run the standards suite on a ticket screen, add `?demo=pro` (risk profile and level 3 already set), for example `SWIPE_URL='file:///…/swipe-invest.html?demo=pro#order/NVDA/buy'`. Add `&sim=offline`, `&sim=stale`, `&sim=halt` or `&theme=dark` to test those states; V1 and V4 then check against the dark token values.

```bash
for s in home payments cards insights send amount/elif bills fx vaults txs card/c1 profile; do
  SWIPE_URL="file:///abs/01-prototypes/swipe-finance.html?demo=on#$s" npx playwright test tests/standards.spec.ts --trace off
done
```

## Token check

`tests/tokens.json` is a copy of the design system's `project/tokens.json`. When tokens change, copy the file again; V1 fails on any colour that is not a token.

## Last run (18 Dec 2026, swipe home landing)

- Before the fixes: 28 of 32 passed. Failing: A2 (carousel dots 24px, not marked), A7 ("Free" tag 10.5px), P1 (focus could leave the address sheet), P4 (toast hid after 1.8 s).
- After the fixes in the landing: 32 of 32 passed.

## SwipeFinance flow (19 Dec 2026)

- Standards suite on all 9 screens: every applicable test passes (25 to 28 per screen, the rest skip for missing patterns). First run caught inputs without a 2px focus outline (A3), a missing sample note (C4), and a false C3 match across lines in the test itself; all fixed.
- Flow suite: 7 of 7 passed.

## Against the Spring Boot backend (19 Dec 2026)

The suites run unchanged against the served app (`http://localhost:8080/services/` and so on) with four small edits: SV12, SV14, INV13 and INV21 read local state right after a click; now that the click waits for the server, they first wait for the next screen or the toast. Start the app with `SPRING_PROFILES_ACTIVE=dev` so tests that set balances in local state (FIN3) also move the ledger.

Last run: 45/45 flow tests (twice), standards suite on 38 screens (home, account, 9 services, 16 finance, 10 invest): all applicable tests pass.

## Separate apps (20 Dec 2026)

`tests/flow-crypto.spec.ts` (CRY1–CRY7) walks SwipeCrypto at `/crypto/`: own home, launch icon, coin chooser, links between the two investing apps, convert, send, receive. Target: `CRYPTO_URL`. INV20–INV22 moved there.

Run against the built pages with the API client offline, in Edge (`PW_CHANNEL=msedge`), not against the backend:

- Flow tests: 50 of 50 passed.
- Standards suite on 12 screens: 318 passed, 1 failed, the rest skip for missing patterns. Failing: P4 on the swipe home, where the first `data-msg` control (the bell) opens another page; it failed before this change too.
- Launch screen held open (`SWIPE_KEEP_SPLASH=1`): all 27 applicable tests passed.

## Getting back (20 Dec 2026)

`tests/flow-navigation.spec.ts` (NAV1–NAV4): the arrow to the swipe home on every app's main screens, Back on inner screens, stepping back inside account opening, and closing sheets. Run the same way as above: 60 of 60 flow tests passed.

## Seller and courier panels (23 Dec 2026)

Against a local server (`dev` profile, database `swipe_test`): 93 of 93 flow tests passed (78 from before, 15 new). Standards suite on the sign-in page and three signed-in screens: everything applicable passes except L2 on the signed-in screens, which are wider than 440px on a computer on purpose (see `docs/ARCHITECTURE.md`).

## Express, water and flowers with real statuses (23 Dec 2026)

Against a local server (`dev` profile, database `swipe_test`): 111 of 111 flow tests passed (93 from before, 18 new). Standards suite on 10 screens of services (baskets, checkouts, tracking, Activity), the swipe home and both signed-in panels: everything applicable passes except L2 on the panels (wider than 440px on purpose) and, on the swipe home, P4 (see above) and C1 (store names in the offers); neither is about this change.

Changed: FS13 checked the timer with an express order. Express has a real status now, so it checks the same with a market order.

## Market with real statuses (23 Dec 2026)

Against a local server (`dev` profile, database `swipe_test`): 117 of 117 flow tests passed (111 from before, 6 new). Standards suite on 5 market screens: everything applicable passes; on the swipe home P4 and C1 fail as before.

Changed: FS13 checked the timer with a market order. Market has a real status now, so it checks the same with a ride.

## Admin panel (23 Dec 2026)

Against a local server (`dev` profile, database `swipe_test`): 125 of 125 flow tests passed (117 from before, 8 new). Standards suite on the signed-in account page, the admin sign-in and the four admin screens: everything applicable passes except L2 on the signed-in admin screens (wider than 440px on purpose, like the other panels).

## Backend tests and the browser tests share `swipe_test` (23 Dec 2026)

`DevPeopleTest` ends with `seller@example.com` as a customer and stores without an owner. A dev server started on that database kept them so, and 54 of the then 125 browser tests failed. Now `LeaveNothingBehind` (in `backend/src/test`) empties the database when the backend tests are over. The next start of the server builds the tables and makes the dev accounts again.

- It only empties a database that is called exactly `swipe_test` and runs on this machine; `LeaveNothingBehindTest` checks that. It is test code with the `test` profile, so the app's jar does not contain it, and it never runs on the live site or on `swipe`.
- Order: backend tests, then start (or restart) the dev server on `swipe_test`, then the browser tests. A server that was already running on `swipe_test` has lost its tables and needs a restart. The backend tests always emptied this database at their start; they now do it at the end too.
- Tests that are stopped halfway (`kill -9`) do not clean up. Run the backend tests once more.

## Phone frame for the panels, basket button (23 Dec 2026)

Against a local server (`dev` profile, database `swipe_test`), started right after the backend tests with nothing put right by hand: 136 of 136 flow tests passed (125 from before, 11 new). Backend: 147 of 147.

Standards suite on 16 screens (the three signed-in panels and their sign-in, the account page, nine services screens, the dark home, an address that leads nowhere): everything applicable passes. **L2 now passes on the panels too**: they keep the 440px frame on a computer, so the exception named in the entries above no longer exists. C4 fails on the screen for an address that leads nowhere; it has no values to label.

Changed: PN15 checked the wide layout, which is gone. It now checks the 440px frame, one list at a time and the tabs at the bottom, and still that nothing scrolls sideways. AD8 checks the frame as well.
