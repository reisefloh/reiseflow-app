# Implementation Plan: Calendar Visit Import

**Branch**: `002-calendar-visit-import` | **Date**: 2026-12-02 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/002-calendar-visit-import/spec.md`

## Summary

Add `.ics` file, supported iCalendar feed URL, and optional Google Calendar read-only import to the active course cycle. Normalize each source into on-device proposals, suggest student matches, let the teacher edit and confirm each proposal, then save confirmed events as visits. Keep current visit defaults and planned-visit rules. Never proxy calendar data through the app server.

## Technical Context

**Language/Version**: TypeScript, React 19.3, Next.js 16.4

**Primary Dependencies**: Dexie 4.4 for IndexedDB; existing shadcn/ui components; `ical.js` for iCalendar parsing; Google Identity Services token model and Calendar API for optional Google access

**Storage**: Browser IndexedDB through existing Dexie `SheetDB`; optional source-event key on imported visits

**Testing**: Vitest unit tests, Playwright end-to-end tests, ESLint, production build

**Target Platform**: Existing responsive, offline-capable web app and installed PWA

**Project Type**: Next.js web application

**Performance Goals**: Import and review a calendar file containing 20 events in under two minutes of user time

**Constraints**: Calendar event data stays in browser; no app-server proxy for feeds or tokens; Google access is read-only and optional; no background sync; all visits require confirmation; preserve existing local data and billing behavior

**Scale/Scope**: One selected source and calendar at a time; active course cycle; focus on Unterrichtsbesuche; typical course cycle spans about 18 months

## Constitution Check

| Principle | Status | Plan |
|---|---|---|
| Teacher-First UX | Pass | Add one clear import action and a plain-language, editable review flow with success and error states. |
| Simplicity (YAGNI) | Pass | Support file import, supported iCalendar feeds, and one Google read-only connection; defer other provider OAuth, background sync, and recurrence expansion. |
| shadcn/ui Components | Pass | Build the import and review UI from existing shadcn primitives. |
| AI as Assistant, Teacher in Control | Pass | Use deterministic name matching only; require teacher review and confirmation. |
| Accessible and Responsive | Pass | Keep the flow keyboard-operable and usable on phone and desktop. |

No constitution violations identified. A maintained iCalendar parser is justified because correct parsing of calendar line folding, time zones, and event properties is more complex and error-prone than the feature warrants implementing by hand. Google access uses narrow read-only scopes and stays optional; local file import remains available without an account.

## Design Decisions

- **Calendar sources**: Local `.ics` file, supported HTTPS iCalendar feed URL, and optional Google Calendar read-only access. Keep file import as fallback for every provider.
- **Feed URLs**: Fetch directly from the browser only; do not proxy arbitrary URLs through the app server. Support known provider hosts only when browser CORS permits. Treat private feed URLs as bearer secrets and keep them in memory only.
- **Google access**: Use Google's browser token model with read-only event and calendar-list scopes. Keep access tokens in memory only, request them from a user gesture, request only the active cycle's date range and required event fields, call Google APIs directly from the browser, and never write events.
- **Event processing**: Normalize all sources into one local proposal shape. Read event summary, description, location, start, end, and source identity. Do not expand recurrence rules.
- **Parser loading**: Dynamically import `ical.js` after the teacher selects an iCalendar source so its parser does not increase the initial app bundle.
- **Time zones**: Honor embedded `VTIMEZONE` and resolvable identifiers. Treat floating times as local. Require manual correction for unresolved identifiers; never silently reinterpret them.
- **Input safety**: Reject files or feed responses larger than 10 MiB. Isolate malformed events where possible so valid events remain reviewable.
- **Matching**: Deterministic normalized text matching against active-cycle student and school names. Unique exact full name is strongest; a unique surname or school match can suggest only one student. Never auto-select on multiple or conflicting candidates. Do not use event date/time for identity. Show likely matches first and keep unmatched events in a separate, optional list.
- **Visit creation**: Reuse existing purpose, departure, duration, distance-cache, and planned-visit defaults. Build proposals without writes; save selected visits only after confirmation.
- **Duplicate prevention**: Persist a stable source-event key with each imported visit. Check that key and same-student/same-date conflicts before confirmation.
- **Missing distance**: Use cached route data only during import. If no route exists, leave distance missing and let the existing visit/claim flow resolve it; do not make route requests as a side effect of file import.
- **Data migration**: Add optional import provenance to `Visit`; bump Dexie schema version only if an index is needed. Keep older visit records valid.
- **UI entry point**: Add “Kalendertermine importieren” to the active-cycle visit area. Offer source selection and keep the existing manual entry flow unchanged.
- **Privacy and network**: File data remains local. URL secrets and OAuth tokens remain in memory. Calendar providers receive only the explicit user-authorized read request; no calendar content reaches the app server.
- **Provider launch requirement**: Confirm Google's OAuth consent-screen and app-verification requirements before public release.

## Project Structure

### Documentation (this feature)

```text
specs/002-calendar-visit-import/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── ui-routes.md
└── checklists/
    └── requirements.md
```

### Source Code (repository root)

```text
app/
└── zyklus/page.tsx                         # Existing active-cycle screen
components/
├── cycle/StudentList.tsx                   # Existing visit area and import entry point
└── calendar/CalendarImportDialog.tsx       # Source selection, proposal review, confirmation
lib/
├── calendar/parse.ts                       # iCalendar parsing and normalization
├── calendar/feed.ts                        # Supported HTTPS feed access
├── calendar/google.ts                      # Google read-only authorization and event retrieval
├── calendar/match.ts                       # Student/school matching and explanations
├── calendar/import.ts                      # Proposal validation, dedupe, and persistence
└── db/
    ├── db.ts                               # Dexie schema version/index if needed
    ├── types.ts                            # Optional visit import provenance
    └── visits.ts                           # Shared visit defaults and status rules
tests/
├── unit/calendar-import.test.ts            # Parser, matching, and persistence behavior
└── e2e/calendar-import.spec.ts             # Import, review, cancel, and confirm flow
```

**Structure Decision**: Extend existing Next.js app and Dexie layer. Keep source access, parsing, matching, and persistence separate so each can be tested without rendering the UI. Google API calls run directly from the browser; no app-server proxy or new API route is added.

## Implementation Phases

1. **Calendar source access**
   - Add local `.ics` file import.
   - Add HTTPS feed URL import for supported providers with direct browser access. Reject unsupported hosts and provide file fallback on CORS failure.
   - Add optional Google Calendar authorization with read-only scopes and calendar selection. Keep tokens in memory and make authorization start from a user action.
   - Normalize provider and file events into one proposal shape.
2. **Calendar parsing and matching**
   - Add and verify the selected parser dependency and license attribution.
   - Normalize supported event fields, resolved date/time-zone values, and stable source identity.
   - Match titles, descriptions, and locations against student and school names using exact normalized name, unique surname, and unique-school rules.
   - Return explicit unmatched and ambiguous results with readable reasons; keep unmatched events outside the primary proposal list.
3. **Proposal-to-visit conversion**
   - Apply current defaults without writing to IndexedDB.
   - Resolve destination from the selected student's current school and departure from the profile's default start location.
   - Use cached distance if available; keep missing distance visible for correction.
   - Set future events as planned; require explicit confirmation for past events.
   - Detect repeated source events and existing same-student/date visits.
4. **Review and confirmation UI**
   - Add an import action in the active course cycle.
   - Validate input from all sources, show parse errors and likely event proposals, and support assigning, editing, selecting, and discarding events. Put unmatched events in a separate, optional list.
   - Save selected visits in a single transaction after confirmation; canceling leaves the database unchanged.
   - Use existing shadcn components and German formal copy.
5. **Verification**
   - Add parser/matcher/persistence unit tests and focused browser-flow coverage.
   - Verify offline file import, feed URL failure fallback, read-only Google access, token/URL non-persistence, duplicate prevention, old database compatibility, and unchanged manual visit creation.
   - Run `npm test`, `npm run lint`, `npm run build`, and the focused Playwright test.

## Complexity Tracking

No constitution violations. The parser dependency avoids implementing RFC-sensitive parsing behavior in application code. Google access adds provider setup and app-verification work, but directly addresses the requested Google Calendar source while keeping access optional, read-only, and client-side.
