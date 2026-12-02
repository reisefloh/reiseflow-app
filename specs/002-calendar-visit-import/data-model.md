# Data Model: Calendar Visit Import

The feature adds a temporary proposal shape and optional import provenance to the existing `Visit` record. Existing cycle, student, school, and profile records remain unchanged.

## Calendar Event Proposal

In-memory review item created from one dated calendar event.

| Field | Type | Rules |
|---|---|---|
| source | enum | file, feed-url, google |
| sourceCalendarId | string? | Provider calendar identifier for Google events |
| sourceEventKey | string | Stable source-scoped key from the calendar UID or provider event ID; deterministic fallback if absent |
| title | string | Event title; displayed as text |
| date | date | Local date after time-zone conversion |
| startTime | time? | Required before confirmation |
| endTime | time? | Required before confirmation |
| location | string? | Optional match evidence; not the destination address |
| description | string? | Optional match evidence; not persisted |
| timeZoneStatus | enum | resolved, floating-local, unresolved |
| suggestedStudentId | id? | Must belong to the active course cycle |
| matchReason | string? | Plain-language explanation of the suggestion |
| status | enum | suggested, unmatched, ambiguous, selected, discarded, imported, conflict |

Proposals exist only in memory until the teacher confirms import. Canceling the review discards them.

## Visit changes

Add one optional field to the existing `Visit`:

| Field | Type | Rules |
|---|---|---|
| calendarSourceEventKey | string? | Set only for imported visits; derived from source and event identity to detect re-imports |

The visit destination is copied from the assigned student's school. Purpose defaults to `Unterrichtsbesuch`. Departure uses the profile's default start location. Future dates use the existing planned-visit rule. A past event becomes a completed visit only after explicit teacher confirmation.

## Relationships and validation

- One active `CourseCycle` scopes all students, schools, and imported visits.
- A proposal can refer only to a student in that active cycle.
- A proposal outside the cycle date range cannot be confirmed into that cycle.
- Missing start or end time blocks confirmation until corrected.
- An existing visit for the same student and date is a conflict requiring resolution.
- A repeated `calendarSourceEventKey` is not imported a second time.
- An unresolved event time zone blocks confirmation until the teacher corrects the time.
- A source URL or OAuth token is not part of the proposal or visit record.
- Google requests are limited to the active cycle's date range and required event fields.
- Existing records without `calendarSourceEventKey` remain valid and unchanged.

## Persistence

Use the existing `visits` table. Add a schema version/index only if required for efficient duplicate lookup. Preserve compatibility with backups, which accept additional visit fields. Keep provider access credentials and feed URLs in memory only.
