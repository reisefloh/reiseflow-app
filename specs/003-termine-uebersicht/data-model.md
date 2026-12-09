# Data Model: Termine-Übersicht

This feature reads existing records only. It introduces no persisted entity, field, or migration.

## Visit

An existing visit record belonging to one course cycle.

| Field | Use in the overview |
|---|---|
| `id` | Stable row identity and link to the existing detail page |
| `cycleId` | Restrict results to the active course cycle |
| `studentId` (optional) | Resolve and display the assigned student's name |
| `date` | Primary chronological sort key and local-day comparison |
| `startTime` | Secondary sort key and optional display value |
| `planned` (optional) | Distinguish planned visits from visits not marked planned |
| `settledAt` (optional) | Identify visits already submitted for reimbursement where needed by existing status semantics |

Other visit fields remain unchanged and are not needed to order the overview.

## Course Cycle

The existing active cycle scopes the visible visit records. Changing the active cycle changes the records shown in the overview.

## Student

The existing student record supplies the display name for a visit with a valid `studentId`. Visits without an assigned or resolvable student remain visible with a neutral “Besuch” label.

## Derived presentation

- **Order**: date ascending, then start time ascending; visits with an unavailable time remain on their date and show no fabricated time.
- **Today**: compare the visit date to the user's local calendar date at render time.
- **Status**: derive text labels from existing visit state; do not create a new persisted status.
