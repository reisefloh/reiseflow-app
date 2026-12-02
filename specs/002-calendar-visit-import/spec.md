# Feature Specification: Calendar Visit Import

**Feature Branch**: `002-calendar-visit-import`

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "Lasst uns diese App mal um eine Funktion erweitern, in der man mit einem persönlichen Kalender abgleichen kann: in erster Linie, dass aus einem Kalender die Unterrichtsbesuche importiert werden"

## Clarifications

### Session 2026-12-02

- Q: Which calendar entries should the import review display? → A: Show likely visits first and keep unmatched entries in a separate, optional list (default selected while the user is unavailable).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Import and review calendar visits (Priority: P1)

A Fachleiter selects a local `.ics` file for the active course cycle. The app identifies events that may be Unterrichtsbesuche and presents them for review. The teacher checks the date, time, proposed student, and reason for each match, then selects which events to import. The teacher can edit a proposal before confirming it. No calendar event becomes a visit without confirmation.

**Why this priority**: Importing visits is the primary user need and removes repeated manual entry while keeping the teacher in control.

**Independent Test**: Import a calendar file containing five clearly titled visits and unrelated events. Review the five proposals, confirm selected visits, and verify that unrelated events are not saved.

**Acceptance Scenarios**:

1. **Given** a valid calendar file and an active course cycle, **When** the teacher imports the file, **Then** the app shows event proposals with date, time, title, suggested student, and match reason.
2. **Given** a proposed event, **When** the teacher edits its fields or discards it, **Then** the proposal reflects that choice and discarded events are not saved.
3. **Given** selected proposals, **When** the teacher confirms them, **Then** only those proposals become visits in the active course cycle.
4. **Given** a future event, **When** the teacher confirms it, **Then** the visit is marked as planned and is excluded from claimed totals until confirmed as carried out.
5. **Given** a past event, **When** the teacher reviews it, **Then** it remains a proposal until the teacher explicitly confirms it.

### User Story 2 - Resolve unclear or unmatched events (Priority: P2)

The app may not identify a student from every event. Likely visits appear first; unmatched events stay in a separate, optional list. The teacher can assign an unmatched event to a student, adjust a suggested match, or discard the event. The app explains why it suggested a match so the teacher can check it.

**Why this priority**: Calendar event titles vary, so manual correction is needed for reliable imports.

**Independent Test**: Import events with a student name, a school name, an ambiguous title, and no relevant name. Verify that the teacher can correct, assign, or discard each proposal.

**Acceptance Scenarios**:

1. **Given** an event that matches no student, **When** the teacher opens the separate list of other events, **Then** the teacher can assign a student or discard the event.
2. **Given** an event with multiple possible matches, **When** the teacher reviews it, **Then** the app shows the candidates and matching reasons without choosing silently.
3. **Given** an event with a missing time, **When** the teacher reviews it, **Then** the teacher can enter a time or discard the event.

### User Story 3 - Choose a calendar access method (Priority: P2)

The teacher can import a local `.ics` file, enter a supported HTTPS iCalendar feed URL, or grant Google Calendar read-only access and choose a calendar. The app retrieves events only after the teacher starts an import. A feed URL that the browser cannot read is not sent through an app server; the app explains the problem and offers file import instead.

**Why this priority**: File import works across calendar providers. URL feeds and direct Google access reduce export steps while preserving a user-controlled, read-only flow.

**Independent Test**: Import equivalent events from a local file, a supported feed URL, and an authorized Google calendar. Verify that each source opens the same proposal review and creates no visit before confirmation.

**Acceptance Scenarios**:

1. **Given** a supported HTTPS iCalendar feed URL, **When** the teacher starts an import, **Then** the app fetches the feed directly from the browser and shows the same review proposals as file import.
2. **Given** a feed URL that the browser cannot read, **When** the teacher imports it, **Then** the app explains that access failed and offers `.ics` file import as a fallback.
3. **Given** the teacher chooses Google Calendar, **When** the teacher grants read-only access, **Then** the app lets the teacher choose a calendar and retrieves its events only after an import action.
4. **Given** the teacher denies or revokes Google access, **When** import is attempted, **Then** the app shows a clear message and does not create visits.
5. **Given** a URL feed or Google access token, **When** an import finishes or is cancelled, **Then** the app does not save the URL or token for later use.

### Edge Cases

- A file is invalid, empty, or contains no calendar events: show a clear error or empty result; do not save visits.
- An event is all-day or lacks a start or end time: show it as incomplete and require the teacher to add the missing visit time before import.
- An event uses a time zone: show its time in the app's local time zone when its time zone can be resolved; otherwise require the teacher to correct the time before import.
- A file contains one malformed event and other valid events: report the malformed event and keep valid event proposals available.
- The same calendar event appears in a later import: identify it as already imported and do not create a duplicate automatically.
- An event falls outside the active course cycle: do not import it into that cycle; explain why.
- A confirmed visit already exists for the proposed student and date: flag the conflict and require the teacher to resolve it before import.
- A calendar file contains recurring-event rules without concrete occurrences: do not generate visits from the rule; explain that only dated occurrences can be reviewed.
- A calendar file exceeds 10 MiB: reject it with a clear message before parsing.
- An iCalendar feed response exceeds 10 MiB: stop reading it and offer file import instead.
- A feed URL is not HTTPS, is not from a supported provider, or cannot be read because of browser cross-origin rules: reject it or offer file import; do not proxy it through the app server.
- A calendar feed URL contains a private access token: keep it in memory only and never include it in logs, backups, or app-server requests.
- Google authorization is denied, expires, or is revoked: explain the issue and keep file import available.
- The user selects a Google calendar that is inaccessible or has no events in the active cycle: show an empty result without saving visits.
- The user cancels or closes the review: discard all unconfirmed proposals.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST let the teacher import calendar events from a local iCalendar (`.ics`) file, a supported HTTPS iCalendar feed URL, or Google Calendar.
- **FR-002**: The app MUST read calendar event titles, dates, times, locations, and descriptions when present, and MUST use them only to prepare review proposals.
- **FR-003**: The app MUST suggest likely Unterrichtsbesuche by comparing normalized event titles, descriptions, and locations with student and school names in the active course cycle.
- **FR-004**: The app MUST show the event date and time, title, suggested student, and a plain-language reason for each suggested match.
- **FR-005**: The app MUST let the teacher edit a proposal, assign or change its student, and discard it before import.
- **FR-006**: The app MUST require explicit confirmation before saving any proposed visit.
- **FR-007**: The app MUST set the visit purpose to Unterrichtsbesuch by default and use the selected student's school as the destination. The teacher MUST be able to edit visit details before confirmation.
- **FR-008**: The app MUST preserve the app's existing rules for planned and completed visits. Future imported visits MUST be planned; past imported visits MUST require explicit confirmation before they count as completed visits.
- **FR-009**: The app MUST identify events already imported and prevent accidental duplicate visits.
- **FR-010**: The app MUST flag conflicts with an existing confirmed visit for the same student and date, and require the teacher to resolve each conflict.
- **FR-011**: The app MUST report invalid files, incomplete events, events outside the active course cycle, and events without a likely student match in plain German.
- **FR-012**: The app MUST process calendar events in the browser and MUST NOT send event contents or access tokens to the app server. Google Calendar access MUST be optional; local file import MUST remain available without an account connection.
- **FR-013**: The app MUST discard all unconfirmed proposals when the teacher cancels or leaves the review.
- **FR-014**: The app MUST report malformed events individually and keep valid event proposals available.
- **FR-015**: The app MUST reject calendar files or feed responses larger than 10 MiB before parsing.
- **FR-016**: The app MUST show likely visit matches first and place unmatched events in a separate, optional list.
- **FR-017**: The app MUST match a unique exact full student name first. It MAY suggest a student from a unique surname or school name only when that evidence identifies one student without conflict.
- **FR-018**: The app MUST leave an event unassigned when its text matches multiple students, contains conflicting student names, or identifies only a school attended by multiple students.
- **FR-019**: The app MUST normalize case, accents, punctuation, and repeated whitespace before matching, and MUST show the text that caused each suggestion.
- **FR-020**: The app MUST NOT use event date or time as evidence for student identity.
- **FR-021**: The app MUST fetch supported iCalendar feed URLs directly from the browser over HTTPS, MUST NOT proxy them through the app server, and MUST offer file import when browser access is blocked.
- **FR-022**: The app MUST keep feed URLs and Google access tokens in memory only and MUST NOT store them in IndexedDB, backups, or logs.
- **FR-023**: Google Calendar access MUST use read-only permission, allow the teacher to choose a calendar, and MUST NOT create or modify provider events.
- **FR-024**: The app MUST request calendar data only after a user action and MUST NOT synchronize calendars in the background.
- **FR-025**: Google Calendar requests MUST be limited to the active course cycle's date range and the event fields needed for visit matching and review.

### Key Entities

- **Calendar Event Proposal**: A temporary review item containing the event's source identity, title, date, optional start and end times, optional location and description, suggested student, match reason, and review status.
- **Calendar Source**: A local file, supported iCalendar feed, or selected Google calendar. Feed URLs and access tokens are temporary and are not persisted.
- **Visit**: Existing course-cycle visit record created only after confirmation; includes date, time, student, school destination, purpose, and planned or completed status.
- **Course Cycle**: Existing cycle that scopes students, schools, and imported visits.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A teacher can import and review a calendar source with 20 events in under two minutes, excluding time spent correcting event data.
- **SC-002**: 100% of visits created by calendar import require an explicit teacher confirmation.
- **SC-003**: Re-importing the same file creates zero duplicate visits for events already imported.
- **SC-004**: The teacher can identify why each proposed student match was suggested before confirming the visit.
- **SC-005**: Calendar event content remains on the user's device throughout import and review.
- **SC-006**: Events with ambiguous or conflicting student evidence are never assigned automatically.

## Assumptions

- The first version supports local `.ics` files, supported HTTPS iCalendar feed URLs, and optional Google Calendar read-only access. Direct OAuth access to other calendar providers and background synchronization are out of scope.
- Only dated event occurrences are considered. Recurrence rules are not expanded into generated visits.
- Floating event times are interpreted as local time. Embedded time-zone definitions and resolvable time-zone identifiers are honored; unresolved time zones require teacher correction.
- Calendar exports larger than 10 MiB are outside the first version's supported input size.
- Feed URLs are supported only for provider hosts that permit direct browser access. Google Calendar uses its read-only API connection when feed URLs are blocked by browser access rules.
- Google access tokens and private feed URLs are temporary and are not persisted.
- The feature focuses on Unterrichtsbesuche. Other event types may appear as unmatched proposals, but are not automatically imported as other visit purposes.
- The active course cycle is the import target. Events outside its date range are excluded from import.
- Unmatched events remain available in a separate list that the teacher can open when needed; they do not clutter the primary proposal list.
- A teacher's explicit confirmation is the evidence that a past calendar event was carried out.
- Existing local-first storage, visit defaults, and planned-visit behavior remain authoritative.
- Matching is deterministic and uses event text only. It does not use AI, external student lookup, or date/time patterns to infer identity.
