# Implementation Plan: Besuche als bezahlt markieren

**Branch**: `main` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/004-visits-mark-paid/spec.md`

## Summary

Add an optional `paidAt` date to visits and a manual "Als bezahlt markieren" action (single and bulk, with undo) for handed-in visits in Abrechnung. Show a "bezahlt" badge in existing status displays. No schema migration, no new dependencies.

## Technical Context

**Language/Version**: TypeScript, React 19

**Primary Dependencies**: Next.js 16, Dexie 4, dexie-react-hooks, date-fns, existing shadcn/ui, lucide-react

**Storage**: Local IndexedDB `visits`; new non-indexed optional field

**Testing**: Vitest, Testing Library, ESLint

**Target Platform**: Responsive web app / PWA

**Project Type**: Local-first web application

**Constraints**: Offline; formal German UI; keyboard accessible; status by text not color alone; icons paired with labels

**Scale/Scope**: One field, one DB helper, UI in Abrechnung plus badge updates

## Constitution Check

- **I. Teacher-First UX**: Pass. Action sits where handed-in visits are listed; toast with undo.
- **II. Simplicity**: Pass. One optional field, mirrors `setSettled`; no payment tracking or amounts.
- **III. shadcn/ui**: Pass. Existing Button/Badge.
- **IV. AI**: Pass. N/A.
- **V. Accessible/Responsive**: Pass. Text badge "bezahlt", keyboard-operable buttons.
- **Technology Constraints**: Pass. No new dependencies.

Post-design re-check: unchanged, all pass.

## Project Structure

```text
specs/004-visits-mark-paid/  spec.md plan.md research.md data-model.md quickstart.md contracts/ui-routes.md

lib/db/types.ts              + Visit.paidAt
lib/db/visits.ts             + setPaid; setSettled(undefined) clears paidAt
lib/calc/deadline.ts         paid implies settled state (no change expected)
app/abrechnung/page.tsx      paid action, bulk, undo, "bezahlt am"
components/cycle/DeadlineBanner.tsx, AllVisits.tsx   "bezahlt" badge
components/visits/VisitForm.tsx                      keep paidAt on save
lib/backup/backup.ts         verify field passes through
tests/unit, tests/component  setPaid, list behaviour
```

## Complexity Tracking

None.
