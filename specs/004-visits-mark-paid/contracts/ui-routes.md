# UI Contract

## `/abrechnung` layout (top to bottom)
1. Title, deadline banner (only when due visits exist).
2. Cycle selector.
3. Summary card: count, km, period, Auszahlungsbetrag; actions "Drucken" (primary), "Excel", and "⋯" menu with "Als abgerechnet markieren".
4. "Angaben fehlen" alert (only when km are missing).
5. "In dieser Abrechnung (N)" list.
6. Sheet preview.
7. "Bereits abgerechnet / bezahlt" and "Hinweise" (collapsed/low priority).

## `/abrechnung`, open visits
A collapsible "Offene Besuche prüfen" list (`details`, above the sheet preview) with one row per open visit: checkbox, date, purpose, student, km.
- Action bar: "Als bereits bezahlt markieren (N)" (icon `BadgeCheck`) for checked rows. Applies immediately; toast "N Besuch(e) als bezahlt markiert." with "Rückgängig".
- Marked visits leave the sheet, summary line (count, km, Auszahlungsbetrag) and exports at once.

## `/abrechnung`, "Bereits abgerechnet / bezahlt"
Existing collapsible lists paid rows as "bezahlt am TT.MM.JJJJ" with "Rückgängig" (clears `paidAt`); handed-in rows keep "abgerechnet am …".

## Badges
- `AllVisits`, `DeadlineBanner`: "bezahlt" (text) when `paidAt`, else "abgerechnet" as before.

## Data
- `setPaid(ids: string[], paidAt: string | undefined)`: only affects visits with `settledAt`.
