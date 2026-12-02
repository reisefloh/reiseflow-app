# Quickstart: Validation Guide

## Prerequisites

- Node.js 20 LTS
- An openrouteservice API key in `.env.local` as `ORS_API_KEY` (without it, distance entry is manual)

## Run

```powershell
npm install
npm run dev        # http://localhost:3000
npm test           # unit and component tests
npm run test:e2e   # Playwright flow and print comparison
```

## Validation scenarios

1. **Wizard**: Open the app on a clean browser. Complete the wizard with fake data (never real bank data). Reload: everything is still there. Expected: SC-001 under 5 minutes.
2. **Cycle**: Add 15 students over 10 schools, two students sharing one school. Expected: schools reused, list editable.
3. **Visits with defaults**: Add a visit giving only date, student, and times. Expected: departure pre-filled with the default start location, distance computed (round trip, whole km), under 30 seconds (SC-006).
4. **Departure switching**: Change one visit to start at the ZfsL. Expected: distance recalculated, other visits unchanged. Change the default afterwards: existing visits keep their departure.
5. **Chaining**: Add two visits on the same day. Expected: the second proposes the first visit's school as departure.
6. **Manual fallback**: Stop the proxy or remove the key. Expected: clear message and manual km entry works.
7. **Print fidelity**: Recreate the four rows of `samples/Reisekosten_UB_2026-5..xlsx` (fake name and bank data), open `/abrechnung`, print to PDF. Expected: layout, amounts, and totals match the sample printed from Excel (SC-005). Signature field is empty.
8. **Many visits**: Create 25 visits. Expected: two pages, 18 rows on the first.
9. **Validation**: Try km 0, 2001, 11 passengers, a 2021 date. Expected: rejected with plain-language messages.
10. **Backup**: Export, use delete-all, import. Expected: everything restored.
11. **Excel download**: On `/abrechnung` click "Excel". Expected: `.xlsx` opens in Excel, data in the right cells, formulas recalculate (payout equals the on-screen amount), Ja/Nein checkbox set, sample personal data absent. With more than 18 visits a zip with one file per page.
12. **Cost strip**: On `/zyklus` check the strip above the student list. Expected: visits done / planned (students × target), km, payout so far equal to `/abrechnung` for the same cycle, expected remaining payout, expected total; each student row shows payout and "noch N ≈ X €". Click the pencil next to the cycle name, change "Geplante Besuche pro Schüler" (also set when creating a cycle) and the remaining figures update. A student whose route is not cached is excluded from the estimate with a hint.
13. **Planung** (planned, T072-T080): On Zyklus click "Besuche planen" (dialog wizard) and pick dates and goal "kürzeste Strecke". Expected: proposal grouped by day with km and payout per day and total, shorter than the unsorted order; move a student, totals update; confirm creates planned visits that are absent from `/abrechnung`; mark one done and it appears there.
14. **Offline** (planned, T081-T085): Install the app, go offline, reload. Expected: all pages and data available, visit with cached route saves, Excel export works, new address offers manual km.

Contracts: [proxy-api.md](contracts/proxy-api.md), [ui-routes.md](contracts/ui-routes.md). Data: [data-model.md](data-model.md).
