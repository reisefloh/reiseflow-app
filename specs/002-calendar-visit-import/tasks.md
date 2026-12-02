---
description: "Implementation tasks for calendar visit import"
---

# Tasks: Calendar Visit Import

**Input**: Design documents from `specs/002-calendar-visit-import/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/ui-routes.md`, `quickstart.md`

**Organization**: Tasks are grouped by user story. Test tasks are included because the implementation plan calls for parser, matching, source, and browser-flow coverage.

## Phase 1: Setup

**Purpose**: Add calendar parsing dependency and safe test fixtures.

- [X] T001 [P] Add `ical.js` dependency in `package.json` and `package-lock.json`; confirm its MPL-2.0 attribution is recorded.
- [X] T002 [P] Add synthetic calendar fixtures in `tests/fixtures/calendar/teaching-visits.ics` and `tests/fixtures/calendar/malformed-event.ics`; include sample names only, never real calendar data.

---

## Phase 2: Foundational

**Purpose**: Define shared calendar types and imported-visit provenance before user-story work.

- [X] T003 [P] Define `CalendarSource`, normalized event, time-zone status, match result, and proposal status types in `lib/calendar/types.ts`; include only `file`, `feed-url`, and `google` sources.
- [X] T004 [P] Add optional `calendarSourceEventKey` to `Visit` in `lib/db/types.ts`; keep it unindexed so no Dexie schema bump is needed, and preserve compatibility with existing backups.

**Checkpoint**: Shared types and visit provenance are ready for source and review flows.

---

## Phase 3: User Story 1 - Import and review calendar visits (Priority: P1) 🎯 MVP

**Goal**: Import a local `.ics` file, propose likely Unterrichtsbesuche, and save only visits explicitly confirmed by the teacher.

**Independent Test**: Import a synthetic `.ics` file with five likely visits and unrelated events. Review and edit proposals, confirm a subset, then verify only confirmed visits were saved and future visits remain planned.

### Tests for User Story 1

- [X] T005 [P] [US1] Add parser and import-service tests in `tests/unit/calendar-import.test.ts` for valid events, malformed event isolation, time zones, recurrence rules, 10 MiB input limit, planned status, and duplicate source keys.
- [X] T006 [P] [US1] Add deterministic match tests in `tests/unit/calendar-matching.test.ts` for unique full name, unique surname, unique school, shared school, conflicting names, normalization, and match reasons.

### Implementation for User Story 1

- [X] T007 [US1] Implement local `.ics` parsing and normalization in `lib/calendar/parse.ts` using dynamically loaded `ical.js`; honor resolvable time zones, treat floating times as local, require correction for unresolved zones, and do not expand recurrence rules.
- [X] T008 [US1] Implement deterministic student and school matching in `lib/calendar/match.ts`; prefer a unique exact full name, use surname or school only when it identifies one student without conflict, and never use date or time as identity evidence.
- [X] T009 [US1] Build unsaved visit proposals and transactional confirmation in `lib/calendar/import.ts`; use existing visit defaults, cached distance only, future planned status, source-scoped duplicate keys, and no database writes before confirmation.
- [X] T010 [US1] Build the `.ics` file selection and proposal review flow in `components/calendar/CalendarImportDialog.tsx`; show likely matches, reasons, editable fields, file errors, and explicit confirm/cancel actions with shadcn/ui components.
- [X] T011 [US1] Add the “Kalendertermine importieren” entry point for the active course cycle beside visit planning in `app/zyklus/page.tsx`; leave manual visit entry unchanged.
- [X] T012 [US1] Add file-import browser-flow coverage in `tests/e2e/calendar-import.spec.ts` for upload, review, cancel, confirm, and future planned status.

**Checkpoint**: Local file import is usable without a calendar account and saves only confirmed visits.

---

## Phase 4: User Story 2 - Resolve unclear or unmatched events (Priority: P2)

**Goal**: Let the teacher find unmatched events, resolve ambiguous matches, correct missing times, and discard irrelevant events.

**Independent Test**: Import unmatched and ambiguous events. Open the separate list, assign one to a student, correct another, and discard one. Verify no event is silently assigned or saved.

### Tests for User Story 2

- [X] T013 [P] [US2] Add review-flow coverage in `tests/e2e/calendar-review.spec.ts` for opening unmatched events, choosing among candidates, correcting missing times, resolving visit conflicts, and discarding proposals.

### Implementation for User Story 2

- [X] T014 [US2] Build the optional unmatched-events list in `components/calendar/UnmatchedEventsList.tsx`; keep likely matches in the primary list and show candidate students with match evidence.
- [X] T015 [US2] Integrate unmatched assignment, proposal correction, and conflict resolution into `components/calendar/CalendarImportDialog.tsx`; block confirmation until required student and visit-time fields are valid.

**Checkpoint**: Unmatched and ambiguous events remain under teacher control and can be assigned or discarded.

---

## Phase 5: User Story 3 - Choose a calendar access method (Priority: P2)

**Goal**: Add supported HTTPS iCalendar feeds and optional Google Calendar read-only access to the shared proposal flow.

**Independent Test**: Import equivalent events from a supported feed and a mocked authorized Google calendar. Verify each uses the same review flow, requests only active-cycle events, and creates no visit before confirmation.

### Tests for User Story 3

- [X] T016 [P] [US3] Add feed-source tests in `tests/unit/calendar-feed.test.ts` for HTTPS and supported-host validation, oversized responses, fetch failures, and CORS fallback without a server proxy.
- [X] T017 [P] [US3] Add Google-source tests in `tests/unit/calendar-google.test.ts` for read-only scopes, calendar selection, active-cycle date bounds, required event fields, denied access, and memory-only tokens.

### Implementation for User Story 3

- [X] T018 [US3] Implement browser-only HTTPS feed retrieval in `lib/calendar/feed.ts`; allow only verified provider hosts, reject unsupported URLs, enforce the 10 MiB limit, map CORS failures to `.ics` fallback, and never log or persist the URL.
- [X] T019 [US3] Implement Google Calendar read-only authorization and event retrieval in `lib/calendar/google.ts`; request access only after a user action, use calendar-list and event read-only scopes, limit requests to the active cycle and required fields, and keep tokens in memory.
- [X] T020 [US3] Add a public Google OAuth client ID placeholder and setup instructions in `.env.example` and `specs/002-calendar-visit-import/quickstart.md`; do not add a client secret.
- [X] T021 [US3] Build source selection for local file, supported HTTPS feed, or Google Calendar in `components/calendar/CalendarSourcePicker.tsx`; retain file import without an account.
- [X] T022 [US3] Connect `components/calendar/CalendarSourcePicker.tsx` to `components/calendar/CalendarImportDialog.tsx` and normalize all sources through `lib/calendar/types.ts` and `lib/calendar/import.ts`.
- [X] T023 [US3] Add source-access browser-flow coverage in `tests/e2e/calendar-sources.spec.ts` using mocked Google authorization and API responses; verify denied access and feed CORS failure leave visits unchanged.

**Checkpoint**: Supported feeds and Google events enter the same confirmed-import flow; credentials and calendar contents never pass through the app server.

---

## Phase 6: Polish and Cross-Cutting Concerns

**Purpose**: Verify provider setup, privacy, accessibility, and existing visit behavior.

- [X] T024 [P] Verify supported feed origins and document their limits, Google consent-screen setup, and any app-verification requirement in `specs/002-calendar-visit-import/research.md` and `specs/002-calendar-visit-import/quickstart.md`.
- [X] T025 Run `npm test`, `npm run lint`, `npm run build`, and `npm run test:e2e -- calendar-` from the repository root using scripts in `package.json`; fix feature regressions in the corresponding source or test files. All checks pass.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies; T001 and T002 can run in parallel.
- **Foundational (Phase 2)**: Starts after Setup; T003 and T004 can run in parallel.
- **User Story 1 (Phase 3)**: Starts after Foundational; its parser/matching tests can be prepared in parallel, then implementation proceeds through the shared review flow.
- **User Story 2 (Phase 4)**: Starts after User Story 1 because it extends the proposal review UI.
- **User Story 3 (Phase 5)**: Starts after User Story 1; provider access can be built separately, but source-picker integration follows User Story 2 to avoid concurrent edits to `CalendarImportDialog.tsx`.
- **Polish (Phase 6)**: Starts after all three user stories.

### User Story Dependencies

- **US1 (P1)**: Depends only on Setup and Foundational phases; delivers local `.ics` import as MVP.
- **US2 (P2)**: Depends on US1's proposal and review flow.
- **US3 (P2)**: Depends on US1's shared import flow and US2's completed review dialog integration.

### Parallel Opportunities

- **Setup**: T001 and T002 use separate files.
- **Foundational**: T003 and T004 use separate files.
- **US1**: T005 and T006 use separate test files; parser and matcher modules are separate after the shared types exist.
- **US3**: T016 and T017 use separate test files; `lib/calendar/feed.ts` and `lib/calendar/google.ts` are separate modules. T020 and T021 can proceed alongside those modules.

## Parallel Examples

### User Story 1

```text
Run T005 in tests/unit/calendar-import.test.ts alongside T006 in tests/unit/calendar-matching.test.ts.
After T003, implement lib/calendar/parse.ts and lib/calendar/match.ts in parallel.
```

### User Story 2

```text
Run T013 in tests/e2e/calendar-review.spec.ts while building components/calendar/UnmatchedEventsList.tsx.
Integrate both into components/calendar/CalendarImportDialog.tsx only after their contracts are clear.
```

### User Story 3

```text
Run T016 in tests/unit/calendar-feed.test.ts alongside T017 in tests/unit/calendar-google.test.ts.
Implement lib/calendar/feed.ts and lib/calendar/google.ts in parallel; connect both through the source picker afterward.
```

## Implementation Strategy

### MVP First

1. Complete Setup and Foundational phases.
2. Complete US1 only: local `.ics` file, deterministic matching, review, and explicit confirmation.
3. Validate US1 independently; keep feed and Google access optional follow-on increments.

### Incremental Delivery

1. Add US1 local file import and validate it.
2. Add US2 unmatched and ambiguous-event correction.
3. Add US3 supported feed URLs and Google read-only access.
4. Run final cross-cutting validation and check provider release requirements.
