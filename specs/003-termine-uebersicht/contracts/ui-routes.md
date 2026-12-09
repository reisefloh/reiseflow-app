# UI Contract: Termine-Übersicht

## Entry points

- The active-cycle area provides an always-available “Alle Termine” view alongside the existing person-oriented list and map.
- When “Als Nächstes” is visible, it also provides a “Alle Termine” shortcut.
- The view is scoped to the active cycle; it is not a new top-level route.

## Chronological view

- Show every visit belonging to the active cycle, regardless of student assignment or planned/completed state.
- Order rows by date ascending, then start time ascending.
- Show the date, the start time when present, the student when assigned, and a text status.
- Mark visits on the current local day with both a subtle visual treatment and the text “Heute”.
- Selecting a visit opens the existing `/besuche/[id]` detail page.
- If the cycle has no visits, show a plain-language empty state and retain the existing add/import pathways.

## Accessibility and responsive behavior

- View selection and visit links are keyboard operable and expose their selected/current state.
- Date, “Heute”, and status meaning are available as text, not color alone.
- The list remains usable on desktop and tablet widths without horizontal scrolling.
