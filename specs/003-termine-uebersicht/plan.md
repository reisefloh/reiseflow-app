# Implementation Plan: Termine-Übersicht

**Branch**: `main` | **Date**: 2026-12-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/003-termine-uebersicht/spec.md`

## Summary

Add a chronological view of every appointment in the active course cycle, reachable from the existing cycle views and, when present, from “Als Nächstes”. Keep the existing person-oriented list, map, and compact upcoming card. Reuse existing visit records and detail links; do not add a data migration or calendar-grid dependency.

## Technical Context

**Language/Version**: TypeScript, React 19

**Primary Dependencies**: Next.js 16, Dexie 4, dexie-react-hooks, date-fns, existing shadcn/ui components

**Storage**: Existing local IndexedDB tables for visits, cycles, and students; no schema change

**Testing**: Vitest, Testing Library, existing component test setup; ESLint

**Target Platform**: Responsive web app / installable PWA, desktop and tablet

**Project Type**: Local-first web application

**Performance Goals**: Render a cycle's appointment list without noticeable delay for typical cycle sizes; keep sorting and lookup work proportional to the number of visits

**Constraints**: Offline-capable; formal German UI; keyboard accessible; accessible status and “Heute” labels must not rely on color alone; no new dependencies

**Scale/Scope**: One additional chronological view in the existing cycle area; all records in the active cycle; no new appointment data or provider integrations

## Constitution Check

- **I. Teacher-First UX**: Pass. The view directly addresses cross-person schedule scanning, uses a clear “Alle Termine” entry, and includes a defined empty state.
- **II. Simplicity (YAGNI)**: Pass. A chronological list reuses existing records and detail views; calendar grids, filters, exports, and schema changes are excluded.
- **III. shadcn/ui Components**: Pass. The implementation will reuse existing UI primitives and styling tokens.
- **IV. AI as Assistant, Teacher in Control**: Pass. No AI behavior or external data processing is introduced.
- **V. Accessible and Responsive**: Pass. The view must work at desktop/tablet sizes, remain keyboard navigable, and label status and today in text.
- **Technology Constraints**: Pass. Uses the existing Next.js/React/TypeScript application; no dependency addition is planned.

## Project Structure

### Documentation (this feature)

```text
specs/003-termine-uebersicht/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── ui-routes.md
└── tasks.md              # Created by /speckit-tasks
```

### Source Code (repository root)

```text
app/
└── zyklus/page.tsx                 # Active-cycle view selection and entry point
components/
└── cycle/
    ├── NextUp.tsx                  # Optional “Alle Termine” shortcut
    ├── StudentList.tsx             # Preserve existing person-oriented view
    └── AllVisits.tsx               # Proposed chronological view
tests/
└── component/
    └── all-visits.test.tsx         # Focused chronological-view behavior
```

**Structure Decision**: Keep the new view alongside existing cycle components and expose it from the cycle page. The `/besuche` route currently redirects to `/zyklus`, so this plan does not introduce another top-level route or navigation item.

## Complexity Tracking

No constitution violations or additional complexity require justification.
