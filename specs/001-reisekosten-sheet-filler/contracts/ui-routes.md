# Contract: UI Routes and Screens

All text German. Components from shadcn/ui.

| Route | Screen | Primary action | Notes |
|---|---|---|---|
| `/` | Redirect | | To `/einrichtung` if profile incomplete, else `/besuche` |
| `/einrichtung` | Wizard: 1 Persönliche Daten, 2 Bankverbindung, 3 Startorte und Standard-Abfahrtsort, 4 Kurszyklus | Weiter | Progress saved per step (resumable) |
| `/zyklus` | Cycle overview: students and schools, each student row with "+ Besuch" quick-add and a multi-date picker | Schüler hinzufügen | School reuse via picker |
| `/besuche` | Visit list for the active cycle, sorted by date; toggle "Formular" / "Tabelle" (grid with keyboard row entry: Tab between cells, Enter adds next row) | Besuch hinzufügen | Warnings inline (duplicate, end before start) |
| `/besuche/neu`, `/besuche/[id]` | Visit form: date, student, times, purpose, departure (default pre-selected), distance, extras | Speichern | Distance auto-computed, overridable, marked manual |
| `/abrechnung` | Period selection, summary (visits, km, payout), missing-data list, official notices, sheet preview | Drucken | Print uses `@page` A4 landscape; one page per 18 visits |
| `/einstellungen` | Edit profile and start locations, export data, import data, delete all | | Warning that clearing browser data erases everything |

## Print contract

- Printed element: `components/sheet/Sheet` only (everything else hidden with print styles).
- Page: A4 landscape, margins as in the template (about 1 cm), centered horizontally.
- Content: header logos and title, personal block, bank block, Ja/Nein and account markers, 18 two-line trip rows (street over "PLZ Ort"), totals block, signature field left empty, "Dortmund, <print date>", footer with ZfsL address, phone, e-mail.
- Rows sorted by date, then start time. Unused rows stay as empty bordered rows like the template.
