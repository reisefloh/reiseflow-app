# Data Model

## Visit (`lib/db/types.ts`)

| Field | Type | Notes |
|---|---|---|
| `settledAt` | `string?` (ISO date) | existing: handed in |
| `paidAt` | `string?` (ISO date) | **new**: reimbursement received |

## Rules

- `paidAt` may be set on any carried-out visit, including ones never handed in via the app (already paid elsewhere).
- A visit with `paidAt` is excluded from the open Abrechnung sheet, totals, km, print/Excel export and deadline warnings, exactly like `settledAt`.
- Un-marking paid (`setPaid(ids, undefined)`) puts the visit back to its previous state (open, or abgerechnet if `settledAt` set).
- New `setPaid(ids, paidAt | undefined)` in `lib/db/visits.ts`, same shape as `setSettled`.
- Derived state: open | abgerechnet (`settledAt`) | bezahlt (`paidAt`, wins over abgerechnet).

## Persistence

No index and no Dexie version change. `VisitForm.tsx` must carry `paidAt` through on save (as it does `settledAt`). Backup and transfer must keep the field.
