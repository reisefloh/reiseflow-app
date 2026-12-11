# Feature Specification: Besuche manuell als bezahlt markieren

**Feature Branch**: `main`

**Created**: 2026-12-11

**Status**: Draft

**Input**: "we need an option to manually mark visits paid"

## User Scenarios & Testing

### User Story 1 - Bezahlt markieren (Priority: P1)

After handing in visits ("abgerechnet"), the teacher later receives the reimbursement. They mark one or several handed-in visits as paid, with a date, and can undo it.

**Why this priority**: Closes the lifecycle geplant → durchgeführt → abgerechnet → bezahlt; shows which claims are still outstanding.

**Independent Test**: In Abrechnung, mark a handed-in visit paid; it shows "bezahlt am …"; undo restores "abgerechnet".

**Acceptance Scenarios**:

1. **Given** a handed-in visit, **When** the user chooses "Als bezahlt markieren", **Then** the visit stores today's date as paid date and shows a "bezahlt" status with a success toast offering "Rückgängig".
2. **Given** a paid visit, **When** the user chooses "Rückgängig", **Then** it returns to "abgerechnet".
3. **Given** several handed-in visits, **When** the user marks them paid in one action, **Then** all are updated.
4. **Given** an open (not handed-in) visit that was already paid, **When** the user marks it paid, **Then** it is excluded from the sheet, totals and exports.

### Edge Cases

- Visits already reimbursed outside the app appear in the open Abrechnung; the user marks them paid and they drop out of the sheet, totals and exports.
- Paid visits stay out of deadline warnings and "open" totals.
- Backup export/import and device transfer keep the paid date.

## Requirements

- **FR-001**: Users MUST be able to mark handed-in visits as paid, individually and in bulk, and undo it.
- **FR-002**: The paid date MUST be stored per visit (default today).
- **FR-003**: Status badges MUST show "bezahlt" (text, not color only) distinct from "abgerechnet".
- **FR-004**: Marking is manual only; no external payment data is read.
- **FR-005**: Existing data MUST remain valid without migration of values.

## Success Criteria

- A teacher can mark a handed-in visit paid in at most two interactions.
- Visits without paid date behave exactly as before.

## Assumptions

- "Bezahlt" means reimbursement received after "abgerechnet" (`settledAt`); it is a separate, later state.
