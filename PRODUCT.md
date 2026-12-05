# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Fachleiter (Seminar-Ausbilder) in Nordrhein-Westfalen who visit Referendare at their schools and must claim travel costs (Reisekosten). They work on desktop and phone, are not tech-savvy, and use the tool a few times per cycle, often in batches.

## Product Purpose
Fill out the official NRW "Reisekosten" Excel sheet without manual spreadsheet work: enter visits quickly, get km, allowances and payout calculated, plan future visits, and export or print the exact official sheet. Success: a correct, submittable sheet in minutes.

## Positioning
Local-first PWA built around the official sheet. Data stays in the browser (IndexedDB) and the tool works offline. Only address lookups and route calculation call external services via the app's own API routes (`app/api/geocode`, `app/api/route`).

## Operating Context
Durchgänge (course cycles) with students (Referendare) and schools; visits per student; visits can be planned (geplant) or confirmed (durchgeführt). Export fills `public/template/rka.xlsx`; the sheet can also be printed. Backup and restore are file-based.

## Capabilities and Constraints
- Rates: car 0.35 €/km, two-wheeler 0.23 €/km, passengers 0.05 €/person/km; allowance 0 € up to 8 h, 6 € up to 11 h, 12 € above; km are round trips rounded up.
- Planning wizard proposes visits by route proximity; cost forecast per cycle.
- Installable, offline capable (service worker, production only).
- UI language is German.

## Brand Commitments
Formal "Sie" address. The sheet output must reproduce the official form exactly (Arial in `components/sheet/sheet.css` is intentional).

## Evidence on Hand
Official template at `public/template/rka.xlsx`, school data at `public/schulen-nrw.json`, spec-kit docs in `specs/001-reisekosten-sheet-filler/`. No testimonials or usage data exist.

## Product Principles
1. The official sheet is the source of truth; never deviate from it.
2. Personal data stays on the device; external calls carry only what routing needs.
3. Minimum input: derive what can be derived (end time, km, school address).
4. Plain German, formal address, one obvious next step per screen.
5. Works offline and on a phone.

## Accessibility & Inclusion
Users are not tech-savvy: large touch targets, clear labels, no jargon (say "App installieren", not "PWA"). Keyboard operable and readable contrast.
