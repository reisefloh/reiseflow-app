# Research: Reisekosten Sheet Filler

All technical unknowns from the plan are resolved here.

## 1. Output format: how to produce the printout

- **Decision**: Render an HTML/CSS replica of the official sheet (A4 landscape via `@page`) and print it with the browser (Print or Save as PDF). Reuse the template's logos from `public/sheet/`.
- **Rationale**: The deliverable is a paper hard copy; only the look must match. This needs no library, works offline, and gives a live preview that the teacher can check before printing. The formulas are simple and are implemented once in `lib/calc` and unit-tested against the template's formulas.
- **Alternatives considered**:
  - Fill the original `.xlsx` in place: highest fidelity to the file, but needs XML-level editing to keep form controls and header images, and the teacher then needs Excel to print. **Decided: not in v1; delivered afterwards as a second download ("Excel", JSZip, see tasks T066 to T068)** that fills the original file with live formulas (set full recalculation on open). The calculation tests in `lib/calc` also guard that file.
  - Generate PDF with a library (pdf-lib, react-pdf): extra dependency and font and layout work for no benefit over browser print.
  - Spreadsheet library (SheetJS/openpyxl-style): drops form controls and header images.

## 2. Storage without authentication

- **Decision**: IndexedDB through Dexie, with JSON export/import.
- **Rationale**: Satisfies FR-016a and FR-016b. Dexie gives typed tables, queries, and migrations for a small dependency. IndexedDB survives reloads and holds much more than localStorage.
- **Alternatives considered**: localStorage (simple, but 5 MB limit and no queries), server database (violates no-server-data decision), Zustand persist (fine for state, weak for relational data).
- **Risk**: Clearing browser data deletes everything. Mitigated by backup export and a visible warning. Request persistent storage from the browser where supported.

## 3. Distance calculation and address search

- **Decision**: openrouteservice (HeiGIT, OpenStreetMap-based) for geocoding and car routing, called only from two stateless Next.js route handlers with the API key in an environment variable. Distance shown to the user is the one-way route km × 2, **rounded up** to whole km (decided by the user).
- **Rationale**: The sheet itself suggests OpenStreetMap routing (comment on C13). A server proxy keeps the key secret (constitution). One provider covers both address search and routes. Free tier fits one user's volume (a few dozen routes per cycle).
- **Alternatives considered**:
  - Public OSRM demo and Nominatim: usage policies forbid production use, no SLA.
  - Google Maps APIs: paid, higher privacy cost.
  - Self-hosted OSRM/Photon: more operations work than needed for v1; keep as a later option.
- **Mitigations**: Cache route results per address pair in IndexedDB so each pair is requested once. Manual km entry always works if the service is down (FR-009). Only addresses are sent, never bank data or names (FR-017).
- **Open point**: none. Rounding is up (ceiling) on the round-trip value.

## 4. Calculation rules

- **Decision**: Reproduce the template's formulas in pure functions with the rates and thresholds as one configuration object copied from the template: 0.05 EUR per person-km, 0.35 EUR per km car, 0.23 EUR per km two-wheeler, allowance 0 EUR up to 8 h, 6 EUR up to 11 h, 12 EUR above.
- **Rationale**: The paper must match the official sheet. Unit tests compare results to the sample submission's formulas.
- **Decided** (user): follow the sheet as worded: 0 EUR up to and including 8 h, 6 EUR up to 11 h, 12 EUR above (cell values). The 7 EUR in the K13 note is ignored. The rates stay in one configuration object.

## 5. Form and UI stack

- **Decision**: Next.js App Router, React, TypeScript, Tailwind, shadcn/ui (constitution), react-hook-form with zod for validation, date-fns for dates (German locale).
- **Rationale**: Mandated stack plus the shadcn-recommended form pattern. zod schemas mirror the sheet's validation rules (purpose values, km 1 to 2000, passengers 0 to 10, costs 0.01 to 999.99, date from 2022-01-01) so invalid data never reaches the printout.
- **Alternatives considered**: Formik (older), plain controlled inputs (more code).

## 6. Address entry

- **Decision**: One autocomplete component backed by `/api/geocode`, storing a structured address (street, postcode, city) because the sheet prints street and "PLZ Ort" on separate lines. A school can also be entered by name plus address.
- **Rationale**: Matches sheet layout and gives clean coordinates for routing. Manual typing remains possible if search finds nothing.

## 7. Chained visits and departure defaults

- **Decision**: Departure options are the saved start locations (home, ZfsL, own school/Dienststelle, custom), the default one is pre-selected, and if another visit exists earlier the same day its destination is offered first.
- **Rationale**: Matches the sample submission where row 2 starts at row 1's school (FR-007a to 007c, FR-008a).

## 8. Testing

- **Decision**: Vitest for calculation and validation with the sample submission as a fixture (names and bank data replaced by fake values), Playwright for end-to-end flow and a visual comparison of the printed page with a reference rendering of the sample.
- **Rationale**: Money and print fidelity are the highest risks.

## 9. AI

- **Decision**: No AI in v1. Revisit only for calendar import (deferred).
- **Rationale**: Deterministic rules cover every v1 requirement; avoids sending personal data to third parties; consistent with the constitution.

## 10. Template extras to carry over

- The checkbox "Wird noch Unterricht in der Schule erteilt?" is a profile field shown as Ja/Nein on the sheet.
- "bekanntes Konto / neues Konto" is a profile field shown as a marker on the sheet.
- Header logos: `image4.png` (ZfsL) and `image5.jpeg` (NRW) from the template package; footer text with address, phone, e-mail.
- Billing period on the sheet is the earliest and latest visit date, and the signature date is the print date.
