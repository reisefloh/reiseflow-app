# Research: Besuche als bezahlt markieren

## Decision 1: Separate optional `paidAt` field on Visit
- **Rationale**: `settledAt` means "handed in" (`setSettled`, `deadlineState`, Abrechnung page). Paid is a later, different state. An optional ISO date mirrors `settledAt`.
- **Alternatives**: Reuse `settledAt` (loses the handed-in distinction, breaks deadline logic); boolean (no date, inconsistent with `settledAt`).

## Decision 2: No Dexie schema version bump
- **Rationale**: `paidAt` is not indexed; Dexie stores arbitrary properties. Backup zod schema (`lib/backup/backup.ts`) uses records, so it passes through; verify during implementation.
- **Alternatives**: Indexed field (unneeded, YAGNI).

## Decision 3: UI placement
- **Rationale**: Extend the existing "abgerechnet" list in `app/abrechnung/page.tsx` with a per-row and bulk "Als bezahlt markieren" action plus "Rückgängig" toast, matching the `setSettled` pattern. Badges in `DeadlineBanner.tsx` and `AllVisits.tsx` show "bezahlt".
- **Alternatives**: Separate payments page (excess).

## Decision 5: Un-settling does not touch `paidAt`
- **Rationale**: Paid is independent of handed-in.
