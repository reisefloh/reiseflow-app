# Research: Termine-Übersicht

## Decision 1: Use a chronological list as the first version

**Decision**: Add a date-and-time-sorted list for all visits in the active cycle.

**Rationale**: The current cycle page already presents visits grouped by person and separately offers a map. A chronological list fills the cross-person scheduling gap with less complexity than a calendar grid.

**Alternatives considered**:
- Month/week calendar: useful for spatial planning, but introduces additional navigation and layout behavior not required to scan the next appointments.
- Replace the existing list: rejected because the person-oriented workflow remains useful.

## Decision 2: Reuse the current cycle page and visit records

**Decision**: Make “Alle Termine” a view within the active-cycle area, with an additional shortcut from “Als Nächstes” when that card is shown.

**Rationale**: The global navigation is intentionally small, and `/besuche` redirects to `/zyklus`. Keeping the view in the cycle area avoids a second navigation surface and ensures it remains reachable when there are no upcoming visits.

**Alternatives considered**:
- Dedicated top-level route: rejected for the first version because the view is scoped to the active cycle and would add navigation without new capabilities.
- Link only from “Als Nächstes”: rejected because that card is hidden when no upcoming planned visit exists.

## Decision 3: Do not add or migrate stored fields

**Decision**: Derive display order, status, and whether a visit is today from existing visit and active-cycle data.

**Rationale**: Visit records already contain cycle, date, start time, optional student, and planned/settled state. The new view is read-only apart from opening an existing visit detail page.

**Alternatives considered**:
- Add a separate appointment entity or stored “today” flag: rejected because both duplicate existing information and would require maintenance or migration.

## Existing implementation evidence

- `components/cycle/NextUp.tsx` already displays upcoming visits, opens visit detail pages, and is hidden when there is no upcoming visit.
- `app/zyklus/page.tsx` is the active-cycle composition point and already offers list/map selection.
- `components/Nav.tsx` has a compact top-level navigation, and `app/besuche/page.tsx` redirects to `/zyklus`.
- `lib/db/types.ts` defines visit date, start/end time, optional student, planned state, and settled state; no extra persisted data is needed.
- `package.json` provides Vitest component tests and ESLint.
