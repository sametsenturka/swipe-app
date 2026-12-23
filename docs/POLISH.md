# Polish: what the scan found (23 Dec 2026)

Every customer screen at 360 and 1280px in light and dark; the panels, `/` and `/account/` in light only, as they have no dark theme. Some buttons were pressed, the others were read in the code ("code" below). ✅ fixed, ⬜ open.

Done apart from the list: the panels keep the 440px frame on a computer, and the services app has one basket button with a badge (see `ARCHITECTURE.md`).

## High: says something untrue, or safety

| # | | Found | Proposal |
|---|---|---|---|
| 1 | ⬜ | Ride: "Report a safety issue" ("our safety team will call you"), "Share with trusted contacts", "Share trip status" and "Call" do nothing | Remove until real, keep 112 |
| 2 | ⬜ | "Leave at the door" and cutlery are not sent to the server; seller and courier do not see them (code) | Backend work; hide until then |
| 3 | ⬜ | Flowers says same-day is closed after 17:00, but checkout has "Now" selected and the order is taken | No "Now" after 17:00 |
| 4 | ⬜ | Group order puts the dishes of two invented people in the real basket (₺730) | Remove |
| 5 | ⬜ | Water subscription says it is saved, but no order is ever made; "Skip next" does nothing | Hide, or say it is coming |
| 6 | ⬜ | Market coupons "apply at checkout" but do not; "Free tiramisu over ₺700" has no code | Remove |
| 7 | ⬜ | 6 instalments show ₺2,395.82, the order is placed for ₺2,247.99 | Hide instalments |
| 8 | ⬜ | Copy and share buttons copy nothing: store, product and group link; IBAN in finance; address in crypto | Really copy. Finance and crypto apart |
| 9 | ⬜ | Support chat answers by itself as "Deniz" (code) | Say it is an example, or remove |

## Medium

| # | | Found | Proposal |
|---|---|---|---|
| 10 | ✅ | A long email scrolls both account screens sideways at 360px | It breaks onto the next line |
| 11 | ✅ | `#cart`, and an unknown basket, checkout, group, rating, help or seller address, stop with an error and leave the old screen | A "not available" screen with a way back |
| 12 | ⬜ | "Reset demo" clears orders from the page without asking; demo settings are there for everybody | Only in development, and ask |
| 13 | ⬜ | A new account reads "Your usual weekly shop" and "You often order breakfast" | Empty state without a history |
| 14 | ⬜ | Every market product, also the book, has the reviews and questions of the earbuds | Reviews per product, or an empty state |
| 15 | ⬜ | "Take a photo" fills in a fixed list without a camera (code) | Hide |
| 16 | ⬜ | Follow, emailed receipt, price alerts, reminders and notification settings have no effect; ratings and market returns are not sent (code) | One by one: connect or remove |
| 17 | ⬜ | Points are "worth ₺… on any order", but there is nowhere to use them | Correct the text |
| 18 | ⬜ | Finance and invest: messages for things that do not happen (PDF, wallet, limits, support) (code) | Work of its own |
| 19 | ⬜ | `/` and `/account/` have no dark theme, so the screen turns bright on the way | Bring the theme there |

## Low

| # | | Found | Proposal, or what was done |
|---|---|---|---|
| 20 | ✅ | At 360px "If out of stock…" takes three lines, "Report a problem", "Review group basket" and "Remove/Change owner" two | The first has a line of its own; the others are shorter on screen, and a screen reader still hears the whole name |
| 21 | ✅ | The cross of the item sheet is lost on a dark photo | It has a ground of its own |
| 22 | ✅ | "Continue" and "Call 112" are underlined | No line |
| 23 | ✅ | "1 products shown", always "Ends in 3 h 12 min", "opens today at 12:00" in the evening, always "18 January" | Singular; the others have no real value behind them, so the texts are gone |
| 24 | ✅ | Delivery is "₺0.00" or "Free"; the water dealer has a warning about dishes | Always "Free"; the warning is only at restaurants |
| 25 | ⬜ | Invest and crypto cut some names and the BTC prices on a small phone | Work of its own |

## Smaller things, all open

- The search hint on the services home takes two lines at 360px.
- Items without a photo show a cut name in the tile ("Hayat 5").
- The sold-out label is stretched over the full width in the express grid.
- A stray line above an empty Notifications list; Activity filtered to a service without orders has a general text; an empty market category has no button to clear the filter.
- The admin's People tab has no text for an empty list (code).
