# swipe

swipe is a super app: food, express groceries, a marketplace, rides, water and flower delivery, the SwipeFinance current account, SwipeInvest and SwipeCrypto. SwipeFinance, SwipeInvest and SwipeCrypto each open as an app of their own, with their own icon, launch screen, menu and look.

Live: https://swipe.13-53-228-92.sslip.io

This repository is the working app: a **Java Spring Boot** backend on **Postgres (Neon)** and a web client built from the approved prototypes and the swipe design system.

| Folder | What it is |
| --- | --- |
| `backend/` | Spring Boot 4 (Java 21) REST API, Flyway migrations, serves the web client. |
| `frontend/` | Web client sources (one folder per app) and `build.sh`, which writes them into `backend/src/main/resources/static`. |
| `tests/` | Playwright + axe: 125 flow tests and the UI standards suite from the design system. |
| `mobile/` | Expo app that shows the live site on a phone. |
| `tools/` | `gen-seed.py` turns the prototype catalogue (`tools/catalog/*.json`) into seed migrations. |
| `docs/ARCHITECTURE.md` | How it fits together, the API, the data model and what is still sample. |

## Run it

Needs JDK 21. Postgres is either Neon or a local server.

```bash
cd backend
cp .env.example .env        # then fill in DATABASE_URL, DATABASE_USER, DATABASE_PASSWORD, JWT_SECRET
./mvnw spring-boot:run      # Windows: mvnw.cmd spring-boot:run
```

Open http://localhost:8080 (super app home), `/services/`, `/finance/`, `/invest/`, `/crypto/`, `/account/`, and the panels `/seller/`, `/courier/` and `/admin/`. API docs: http://localhost:8080/api/docs.

The first start creates the tables and loads the catalogue (Flyway). Visitors sign in or create an account first. `GUESTS=true` (on in the `dev` and `test` profiles) lets people look around with a guest account instead.

The `seed` profile adds 25 invented, used-looking accounts and stops. Set `SWIPE_SEED_OUT` to a file outside this repository: the passwords are written there once and nowhere else.

After changing anything in `frontend/`, run `frontend/build.sh` (Git Bash on Windows) and restart.

## Test it

```bash
cd backend && ./mvnw test                      # API tests, needs a local Postgres database swipe_test (see src/test/resources)
# start the app with test hooks on, then the browser tests:
SPRING_PROFILES_ACTIVE=dev ./mvnw spring-boot:run
cd tests && npm install && npx playwright install chromium   # or set PW_CHANNEL=msedge to use an installed browser
B=http://localhost:8080
SERVICES_URL=$B/services/ FINANCE_URL=$B/finance/ INVEST_URL=$B/invest/ CRYPTO_URL=$B/crypto/ npx playwright test tests/flow-*.spec.ts --trace off
SWIPE_URL="$B/finance/?demo=on#home" npx playwright test tests/standards.spec.ts --trace off
```

The browser tests write balances and create accounts: point `DATABASE_URL` at a local or throwaway database first, never at the live one.

The `dev` profile turns on `swipe.dev.client-money-writes`, which lets tests set balances the way they edit the prototype's local state. Never turn it on in production.
