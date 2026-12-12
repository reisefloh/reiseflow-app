# Template Analysis: Reisekosten_Abrechnung_ab_2023.xlsx

Input for `/speckit-plan`. Source: `samples/Reisekosten_Abrechnung_ab_2023..xlsx` (ZfsL Dortmund, sheet `RKA`).

## Findings

**No macros.** The file is a plain `.xlsx` with no VBA project. Nothing executable has to be preserved.

**Things that are not plain cells and MUST survive generation:**

| Item | Detail | Risk if lost |
|---|---|---|
| Sheet protection | SHA-512 password hash on the sheet; only input cells are unlocked | Sheet becomes freely editable and may be rejected as tampered; do not remove or re-hash |
| Workbook structure lock | `lockStructure` with password hash | Sheets could be added or removed |
| Formulas | See below | Wrong payout if replaced by static values |
| Data validations (7) | See below | Invalid data accepted that the authority's checks reject |
| Form controls | 2 checkboxes ("Wird noch Unterricht in der Schule erteilt?", one is pre-checked) in `ctrlProps/` | Libraries that rewrite the file silently drop them |
| Header/footer logos | ZfsL and NRW images in the print header (`vmlDrawing2.vml`, `legacyDrawingHF`) | Printout loses official branding |
| Body images | `drawing1.xml` plus 5 media files | Official layout breaks |
| Cell comments (3) | Official instructions (see below) | Instructions lost |
| Print setup | A4 landscape, scale 59%, margins, header/footer text with address, phone, e-mail | Printout no longer fits one page |
| Merged cells | 273 merges; each trip uses two merged rows (street / PLZ Ort) | Layout breaks |
| Hyperlink | `mailto:` in footer cell O56 | Minor |

**Consequence for planning (revised):** only the printed result must match, so the app may either fill the original file or recreate the layout. If it fills the original, edit the package XML in place, because libraries such as openpyxl drop form controls and header images. If it recreates the layout, the logos, header/footer, merged-cell layout, and formulas must be reproduced. Either way, compare printouts with the sample.

## Sample submission: `Reisekosten_UB_2026-5..xlsx` (file removed from the repo; data kept below)

A filled example with four rows (all Unterrichtsbesuch, 0 passengers, own car):

| Date | From | To | km | Time |
|---|---|---|---|---|
| 24.06.2026 | Home (Essen) | Schule am Koppelteich, Kamen | 134 | 06:00-09:30 |
| 24.06.2026 | Schule am Koppelteich, Kamen | Wilhelm-Busch-Realschule, Dortmund | 70 | 09:30-14:00 |
| 22.06.2026 | Home (Essen) | Pestalozzi Realschule, Bochum | 32 | 09:30-13:30 |
| 26.06.2026 | ZfsL, Otto-Hahn-Str. 37, Dortmund | Robert-Koch-Realschule, Dortmund | 10 | 07:15-11:00 |

What it tells us:
- Each km value is the **round trip** per row, not one way.
- Departure varies: home, previous school (chained visits on the same day), and ZfsL. This confirms the need for named start locations.
- Row 2 starts at the previous row's destination.
- Rows are not in date order in the sample. The app should sort by date for printing.
- The Dienststelle field (B8) holds the teacher's own school (Bochum), which is a start location candidate.
- Address cells use two lines per row: street on top, postcode and city below. A school name may stand in the street line.
- Not all cells are used (G, I, J, O empty). Bank data and name are entered at the top.
- Bank details in the sample are real-looking personal data and MUST NOT be copied into code, tests, or docs.

## Formulas (must stay live, not become values)

- Persons compensation (G): `E * F * G10` with G10 = 0.05 EUR per person per km.
- Own car (H): sum of km in H16:H51 × H10 = 0.35 EUR/km (cell H53).
- Two-wheeler/bicycle (I): sum × I10 = 0.23 EUR/km (cell I53).
- Duration (M): end − start. Allowance (N): 0 up to K10 = 08:00, M10 = 6 EUR up to L10 = 11:00, otherwise N10 = 12.
- Payout (N54): G52 + H53 + I53 + J52 + N52 + O52.
- Billing period (D7/D8): MIN/MAX of the date column. Today's date (M8, first date cell) uses `TODAY()`.

## Input validation in the sheet (the app MUST respect it)

- Purpose (column B): only `Unterrichtsbesuch`, `Seminarveranstaltung`, `sonstiges Dienstgeschäft`.
- Date: on or after 2022-01-01.
- Times: valid time of day.
- Kilometres (F, H, I): **whole numbers only**, 1 to 2000. Computed distances must be rounded to whole km.
- Persons taken along (E): whole number 0 to 10.
- Public transport (J) and parking/taxi/other (O): decimal 0.01 to 999.99.

## Official instructions in comments

- A3: Claims for coaching, training, and university events in the Praxissemester or Eignungs- und Orientierungspraktikum MUST be submitted in a separate claim. Travel approvals (Dienstreisegenehmigungen) must be attached; other receipts only when requested.
- C13: Route distance may be calculated, for example, with OpenStreetMap. This supports automatic distance calculation.
- K13: Allowance for duty over 8 h: 8 to 11 h = 6 EUR, from 11 h = **7 EUR**.

## Discrepancies and open questions

1. **Resolved**: the K13 cell note says 7 EUR for 11 h and more, but cell N10 holds **12**. Decision: use 12 (the sheet's cell value).
2. **Resolved**: allowance formula in the first row uses `<=` while the other rows use `<` at the 8 h boundary. Decision: "longer than 8 h" wording, so exactly 8:00 gets 0 EUR.
3. Billing period formulas use slightly offset ranges (D7: A15:A50, D8: A16:A51). Cosmetic, preserve.
4. Which cell is the "bekanntes Konto" / "neues Konto" marker (validation on H5 accepts only `x`)? Verify on a filled-in example.
5. The file is a Dortmund template. Other ZfsL may use different layouts, so the template should be a replaceable asset.
6. The row capacity is 18 trips per sheet (rows 16 to 51 in pairs).
