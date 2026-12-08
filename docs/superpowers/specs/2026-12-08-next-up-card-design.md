# "Als Nächstes" card and date warnings – short design

## Intent
Fachleiter open the app on a visit day or the day before and need: what is coming, where, and how to get there. Today `/zyklus` shows only money, progress and claim deadlines.

## Goals
- Show upcoming planned visits on `/zyklus`.
- Warn in the visit form about weekends and NRW public holidays.

## Non-goals
- No push notifications (no server; PWA only shows content when opened).
- No school-holiday data (needs yearly maintenance).
- No timeline/week strip, no `.ics` export, no protocol notes. Possible later.

## Anti-goals
- Must not add clutter: card is hidden when nothing is due. Must not compete with `DeadlineBanner` (red alert stays the loudest element).

## Constraints
- Local-first, offline, German, formal "Sie", icons with labels (lucide), large touch targets.
- Visit data stays in IndexedDB; no schema change (no new fields, no Dexie version bump).

## Approaches considered
1. **Card between `DeadlineBanner` and `CycleDashboard` (chosen).** Calm, always in view, hides when empty.
2. Fourth dashboard tile: only fits a count, mixes money and schedule.
3. Separate `/heute` page: must be opened, defeats the purpose.
Layout variants (compact list / big next visit / collapsed) were compared visually; **compact list** chosen.

## Design
- New `components/cycle/NextUp.tsx`, rendered in `app/zyklus/page.tsx` after `DeadlineBanner`.
- Pure helper `upcomingVisits(visits, today)` in `lib/calc/` returns all upcoming planned, unsettled visits, sorted by date and start time. Initially three rows are shown; "Mehr" reveals three more at a time and "Weniger" returns to three.
- Row: weekday/date badge, student name · start time, school name + city, km (when known), "Route" button (external maps link built from `destination`; uses lat/lon when present, else address text). Row links to `/besuche/[id]`.
- Date warnings: `lib/calc/holidays.ts` computes NRW public holidays (fixed + Easter-based) and weekend check; `visitWarnings` gains "Wochenende" / "gesetzlicher Feiertag (name)" hints. Non-blocking, same style as existing hints.

## Calls made by me (not discussed)
- All future planned visits are available; "today" is included until the visit ends.
- Maps link opens the default maps service in a new tab; no new external API call from the app.
- Card title "Als Nächstes".

## Left to the builder
Exact wording, spacing, empty/loading states, test cases for Easter-based holidays.
