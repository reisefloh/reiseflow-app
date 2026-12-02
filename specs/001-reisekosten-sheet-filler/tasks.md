# Tasks: Reisekosten Sheet Filler

**Input**: Design documents from `/specs/001-reisekosten-sheet-filler/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md, template-analysis.md

**Tests**: Included only where the plan names them as the main risks: calculation, validation, backup, and print fidelity (Vitest, Playwright). Write each test first and see it fail.

**Out of scope for this list**: calendar import (US6, deferred), AI. (Excel download was delivered after v1, see T066 to T068.)

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: User story label (US1 to US5, US7)
- All UI uses shadcn/ui components from `components/ui` (constitution III). All user-facing text is German.

---

## Phase 1: Setup

- [X] T001 Scaffold Next.js (App Router, TypeScript, Tailwind) in the repository root with `app/`, `components/`, `lib/`, `public/`, `tests/` per plan.md
- [X] T002 Initialize shadcn/ui (`components.json`, `components/ui/`) and add button, input, label, form, select, card, dialog, alert, badge, table, checkbox, radio-group, tabs, sonner (toast)
- [X] T003 [P] Install runtime dependencies: dexie, react-hook-form, @hookform/resolvers, zod, date-fns
- [X] T004 [P] Install dev dependencies and configure Vitest, React Testing Library, and Playwright in `vitest.config.ts`, `playwright.config.ts`, `package.json` scripts (`test`, `test:e2e`)
- [X] T005 [P] Configure ESLint and Prettier; add `.env.example` with `ORS_API_KEY=` and `.env.local` to `.gitignore`
- [X] T006 [P] Extract the ZfsL and NRW logos from the template package (`xl/media/image4.png`, `xl/media/image5.jpeg`) into `public/sheet/zfsl-logo.png` and `public/sheet/nrw-logo.jpg`

---

## Phase 2: Foundational (blocks all user stories)

- [X] T007 Define domain types (TeacherProfile, Address, StartLocation, CourseCycle, School, Student, Visit, RouteCache) in `lib/db/types.ts` exactly as in data-model.md
- [X] T008 Create the Dexie database with tables and versioned schema in `lib/db/db.ts` and typed repositories in `lib/db/repositories.ts`
- [X] T009 [P] Implement zod schemas in `lib/validation/schemas.ts` carrying the sheet's rules verbatim: purpose one of `Unterrichtsbesuch`, `Seminarveranstaltung`, `sonstiges Dienstgeschäft`; date on or after 2022-01-01; `distanceKm` integer 1 to 2000; `passengers` integer 0 to 10; `passengerKm` integer 1 to 2000; `publicTransportCost` and `otherCost` decimal 0.01 to 999.99; `postcode` 5 digits; `iban` valid checksum; `bic` 8 or 11 characters; end time after start time
- [X] T010 [P] Write unit tests for every validation rule above (boundary values) in `tests/unit/validation.test.ts`
- [X] T011 [P] Add the rate and threshold configuration object in `lib/calc/rates.ts`: 0.05 EUR per person-km, 0.35 EUR per km car, 0.23 EUR per km two-wheeler, allowance 0 EUR up to and including 8 h, 6 EUR up to 11 h, 12 EUR above
- [X] T012 App shell in `app/layout.tsx`: German locale (`lang="de"`), shadcn theme, navigation (Besuche, Zyklus, Abrechnung, Einstellungen), toast provider
- [X] T013 [P] Shared `components/AddressField.tsx` for street, postcode, city with manual entry (autocomplete hooked in US4)
- [X] T014 Home redirect in `app/page.tsx`: to `/einrichtung` if `setupComplete` is false, else `/besuche`

**Checkpoint**: Storage, validation, config, and shell ready.

---

## Phase 3: User Story 1 - One-time profile setup (P1) MVP

**Goal**: Wizard saves personal and bank data plus start locations with a default departure.

**Independent Test**: Complete the wizard, reload: all data is present and editable; an invalid IBAN blocks only its step.

- [ ] T015 [P] [US1] Component test for wizard step validation and resume in `tests/component/wizard.test.tsx`
- [X] T016 [P] [US1] Wizard shell with progress and per-step saving in `app/(wizard)/einrichtung/page.tsx` and `components/wizard/WizardShell.tsx`
- [X] T017 [US1] Step 1 "Persönliche Daten" (fullName, homeAddress, dienststelleAddress optional, stillTeachingAtSchool) in `components/wizard/StepPersonal.tsx`
- [X] T018 [US1] Step 2 "Bankverbindung" (bankName, iban, bic, accountKnown) with plain-language errors in `components/wizard/StepBank.tsx`
- [X] T019 [US1] Step 3 "Startorte": seed StartLocations (Zuhause, own school if set, ZfsL Dortmund at Otto-Hahn-Str. 37, 44227 Dortmund), allow custom ones, choose exactly one default stored as `defaultStartLocationId` in `components/wizard/StepStartLocations.tsx`
- [X] T020 [US1] Profile and start-location repository functions (`saveProfile`, `listStartLocations`, `setDefaultStartLocation`) in `lib/db/profile.ts`
- [X] T021 [US1] Settings page to edit profile and start locations in `app/einstellungen/page.tsx` (export/import/delete come in Polish)

**Checkpoint**: US1 works alone.

---

## Phase 4: User Story 2 - Course cycle: students and schools (P1)

**Goal**: Create a cycle, add 10 to 20 students with schools; schools reusable.

**Independent Test**: Cycle with 15 students and shared schools is listed and editable; a second cycle starts empty.

- [X] T022 [P] [US2] Cycle, school, and student repositories in `lib/db/cycle.ts` (one active cycle; school reuse; deleting a student with visits needs confirmation)
- [X] T023 [US2] Wizard step 4 "Kurszyklus" (name, startDate, endDate; end after start) in `components/wizard/StepCycle.tsx`
- [X] T024 [US2] Cycle page with student list in `app/zyklus/page.tsx` and `components/cycle/StudentList.tsx`
- [X] T025 [US2] Add/edit student dialog with school picker or new school (name + address) in `components/cycle/StudentDialog.tsx`
- [X] T026 [US2] "Neuer Zyklus" action that archives the old cycle and starts an empty one in `components/cycle/NewCycleButton.tsx`
- [ ] T027 [P] [US2] Component test: 15 students, 2 sharing a school, new cycle empty, in `tests/component/cycle.test.tsx`

**Checkpoint**: US1 and US2 work together.

---

## Phase 5: User Story 3 - Record visits (P1)

**Goal**: Add visits quickly with the default departure pre-filled.

**Independent Test**: Pick a student; destination and departure are pre-filled; only date and times need typing.

- [X] T028 [P] [US3] Visit repository and derived helpers (sort by date then start time, same-day previous destination) in `lib/db/visits.ts`
- [X] T029 [US3] Visit form in `app/besuche/neu/page.tsx`, `app/besuche/[id]/page.tsx`, `components/visits/VisitForm.tsx`: date, student, times, purpose, vehicle, passengers (+ passengerKm), public-transport cost, other cost
- [X] T030 [US3] Departure selector in `components/visits/DepartureSelect.tsx`: saved start locations with the default pre-selected, one-off custom address, and on the same day the previous visit's destination offered first (FR-007a to 007c, FR-008a); store a copy of the address on the visit
- [X] T031 [US3] Visit list in `app/besuche/page.tsx` and `components/visits/VisitList.tsx`: sorted by date, edit, delete, "Besuch hinzufügen"
- [X] T032 [P] [US3] Unit tests for same-day chaining and "changing the default does not alter past visits" in `tests/unit/visits.test.ts`
- [X] T060 [US3] Default times per purpose: settings UI in `app/einstellungen/page.tsx` (and optional wizard hint), stored in `TeacherProfile.defaultTimes`, applied when a visit is created in `components/visits/VisitForm.tsx`
- [X] T061 [US3] Table (grid) view in `components/visits/VisitGrid.tsx`: shadcn Table with editable cells (date, student type-ahead, start, end), Tab moves between cells, Enter adds the next row, same repository as the form; toggle "Formular" / "Tabelle" on `app/besuche/page.tsx` (remember last choice)
- [X] T062 [US3] Quick-add per student: "+ Besuch" button and date input in `components/cycle/StudentList.tsx` that creates a complete visit (school, default departure, default times, cached distance) via `lib/db/visits.ts`
- [X] T063 [US3] Multi-date picker (shadcn Calendar, multiple selection) in `components/visits/MultiDateDialog.tsx` that creates one visit per selected date for a student; opened from the student row and from the visit list
- [X] T064 [P] [US3] Tests in `tests/unit/quickadd.test.ts` for quick-add defaults, multi-date creation (one visit per date, no duplicates), and default times pre-fill

**Checkpoint**: Visits can be recorded with manual km.

---

## Phase 6: User Story 4 - Automatic distance calculation (P1)

**Goal**: Round-trip distance computed per visit, overridable.

**Independent Test**: Saving a visit shows a distance; override works; service failure falls back to manual.

- [X] T033 [P] [US4] `app/api/geocode/route.ts`: GET `q` (min 3 chars), calls openrouteservice, returns `{ results: [...] }` per contracts/proxy-api.md; errors 400/429/502; no logging of bodies
- [X] T034 [P] [US4] `app/api/route/route.ts`: POST `{from, to}`, returns `{ oneWayKm }`; errors 400/422/429/502; key only from `ORS_API_KEY`
- [X] T035 [P] [US4] Distance helper in `lib/distance/distance.ts`: round trip = oneWayKm × 2, **rounded up** to whole km, clamp check against 1 to 2000; unit test in `tests/unit/distance.test.ts` (66.8 → 134)
- [X] T036 [US4] Route cache by normalized address pair in `lib/distance/cache.ts` using the RouteCache table
- [X] T037 [US4] Autocomplete in `components/AddressField.tsx` using `/api/geocode`, manual entry still possible
- [X] T038 [US4] Distance field in `components/visits/DistanceField.tsx`: auto-compute on departure/destination change, show value and source (berechnet / manuell), override marks `distanceSource` manual, error state asks for manual km
- [X] T039 [US4] Recalculate distance when the departure is switched on an existing visit (US3 form) without touching other visits
- [X] T065 [US4] Precompute and cache the distance for every start location × school pair after the cycle is set up and whenever a student or start location is added, with a progress indicator and quiet failure (falls back to on-demand or manual) in `lib/distance/precompute.ts`

**Checkpoint**: Full visit entry with distances.

---

## Phase 7: User Story 5 - Generate and print the sheet (P1)

**Goal**: Print-ready replica of the official sheet.

**Independent Test**: Reproduce the four sample rows (fake name and bank data), print to PDF, compare with the sample printout.

- [X] T040 [P] [US5] Pure calculation functions in `lib/calc/calc.ts`: duration, allowance (per rates), passenger compensation `passengers × passengerKm × 0.05`, car km × 0.35, two-wheeler km × 0.23, totals, payout = passenger compensation + car + two-wheeler + public transport + allowance + other
- [X] T041 [P] [US5] Unit tests in `tests/unit/calc.test.ts` against the sample submission fixture (fake personal data) including 8:00 exactly = 0 EUR, 8:01 = 6 EUR, 11:00 = 6 EUR, 11:01 = 12 EUR
- [X] T042 [US5] Pagination helper in `lib/calc/paginate.ts`: sort by date then start time, 18 rows per page, per-page totals shown on each page
- [X] T043 [US5] Sheet replica in `components/sheet/Sheet.tsx` and `components/sheet/sheet.css`: logos, title, name/address/Dienststelle, bank block, account marker, Ja/Nein, 18 two-line rows (street over PLZ Ort), totals, empty signature field, "Dortmund, <print date>", footer with ZfsL address, phone, e-mail
- [X] T044 [US5] Print styles: `@page` A4 landscape, about 1 cm margins, centered, hide all non-sheet UI, in `components/sheet/print.css`
- [X] T045 [US5] Billing page in `app/abrechnung/page.tsx`: period selection, summary (visit count, total km, payout), missing-data list with links to fix, official notices (separate claims for coaching/training/Praxissemester events; attach Dienstreisegenehmigungen), sheet preview, "Drucken" button
- [ ] T046 [P] [US5] Playwright test in `tests/e2e/print.spec.ts`: recreate the four sample rows, render the sheet page to PDF, compare to a reference rendering of the sample; assert 25 visits make two pages
- [ ] T047 [P] [US5] Playwright flow test of quickstart scenarios 1 to 5 in `tests/e2e/flow.spec.ts`

**Checkpoint**: MVP complete: profile, cycle, visits, distances, printable sheet.

---

## Phase 8: User Story 7 - Smart entry assistance (P3)

**Goal**: Faster entry and mistake warnings, no AI.

**Independent Test**: A duplicate visit shows a warning; repeating a visit pre-fills the form.

- [X] T048 [P] [US7] Warning rules in `lib/validation/warnings.ts`: duplicate visit (same student and date), end before start, implausible distance, implausible duration; unit tests in `tests/unit/warnings.test.ts`
- [X] T049 [US7] Show warnings inline (shadcn Alert) in `components/visits/VisitForm.tsx` without blocking save
- [X] T050 [US7] "Besuch wiederholen" action that copies a visit into a new form in `components/visits/VisitList.tsx`
- [X] T051 [US7] Suggest the student's school and last-used times on selecting a student in `components/visits/VisitForm.tsx`

---

## Phase 9: Polish & Cross-Cutting

- [X] T052 [P] Export all data as JSON, import with schema validation, delete-all with confirmation, and the "browser data deletion erases everything" warning in `lib/backup/backup.ts` and `app/einstellungen/page.tsx`; unit test round trip in `tests/unit/backup.test.ts` (FR-016, FR-016b)
- [X] T053 [P] Request persistent storage (`navigator.storage.persist()`) after the wizard in `lib/db/persist.ts`
- [ ] T054 [P] Accessibility pass: keyboard navigation, labels, focus order, contrast on all screens (constitution V); add axe checks to `tests/e2e/flow.spec.ts`
- [ ] T055 [P] Responsive check at desktop and tablet widths for all screens
- [ ] T056 Plain-language German review of all texts and error messages; make sure no technical terms appear
- [ ] T057 Privacy check: confirm bank details and names never leave the browser (network log in Playwright) in `tests/e2e/privacy.spec.ts`
- [ ] T058 Run quickstart.md scenarios 1 to 10 end to end and fix gaps
- [ ] T059 [P] README with setup (`ORS_API_KEY`), scripts, and the known template notes in `README.md`

## Phase 10: Enhancements after v1

- [X] T066 [US5] Excel export in `lib/export/fillTemplate.ts`: fills `public/template/rka.xlsx` at XML level with JSZip (cells keep styles; formulas stay live; `fullCalcOnLoad`; `calcChain` and the template's sample personal data removed; Ja/Nein checkboxes set in `ctrlProps` and VML). One workbook per 18-row page, several pages bundled as zip (FR-010, FR-012)
- [X] T067 [US5] "Excel" download button next to "Drucken" in `app/abrechnung/page.tsx` (same disabled rule: no visits or visits without km; errors shown as toast)
- [X] T068 [US5] Test `tests/unit/fillTemplate.test.ts` fills the real template and checks cells, removed calcChain, and wiped sample data. Manual check in desktop Excel (COM): file opens, formulas recalculate, payout 62,60 EUR for 176 car km plus 2 passengers x 10 km, rows sorted by date, checkboxes present
- [X] T069 [US3] Chain same-day visits in quick-add, user-confirmed: `MultiDateDialog` shows an alert with one checkbox per picked date that already has a visit earlier that day ("Start ab <Schule> statt ab Standard-Startort", unchecked by default). `chainCandidates` and `createVisits({ chainDates })` in `lib/db/visits.ts` then use the previous destination as departure and resolve the round-trip km from there; falls back to manual km on routing failure. Unit test in `tests/unit/quickadd.test.ts`
- [X] T070 [US7] Two more warning rules in `lib/validation/warnings.ts` (FR-015): overlapping times with another visit on the same day, and km deviating from the cached route round trip by more than 5 km and 25% (`expectedKm` read via `getCachedOneWay` in `components/visits/VisitForm.tsx`). Unit tests in `tests/unit/warnings.test.ts`
- [X] T071 [US2] Cost strip on `app/zyklus/page.tsx` (`components/cycle/CycleDashboard.tsx`, shown above Liste and Karte, whole cycle): visits done / planned, km, payout so far, expected payout of remaining visits, expected total, and "Geplante Besuche pro Schüler" (`CourseCycle.visitsPerStudent`, default 5), set in the new-cycle dialog and in an edit-cycle dialog (pencil next to the cycle name, `components/cycle/NewCycleButton.tsx`). Per-student payout and "noch N ≈ X €" in `components/cycle/StudentList.tsx`. Pure math in `lib/calc/forecast.ts` (reuses `rowCalc` and `totals`; remaining visit = cached round trip start to school x 0,35 + allowance of default times), live data in `components/cycle/useCycleForecast.ts`. Unit test in `tests/unit/forecast.test.ts`

## Phase 11: Planned enhancements (US8 plan by distance, US9 offline), order: US8 then US9

Not built yet. Needs user confirmation of open points in the plan before T072 starts.

- [X] T072 [US8] `Visit.planned?: boolean` in `lib/db/types.ts` and backup schema; helper `isClaimed(v)`; exclude planned visits from `app/abrechnung/page.tsx`, Excel export, `totals`, and the "done" count in `lib/calc/forecast.ts` (planned count as remaining). Tests in `tests/unit/forecast.test.ts` and a new `tests/unit/planned.test.ts`
- [X] T073 [US8] Pure planner `lib/plan/plan.ts` (greedy day-by-day: seed by goal, then nearest stop; stops ordered by permutation; "lowest-cost" equals "distance" because the allowance is per visit; tests in `tests/unit/plan.test.ts`): input open students (with school, cached one-way km, visits done, last visit date), start location, dates, max visits per day (default 2), goal (`distance` default, `even`, `fewest-first`, `oldest-first`, `fewest-days`, `lowest-cost`) and hard constraints (pins, blocked days per school, min days between visits, max daily km, max travel days per week, per-day start location, keep/re-plan existing planned visits); constraints always win, violations are reported per student. Group schools by proximity into days, order stops by nearest neighbour plus 2-opt, chained km via cached school-to-school routes (pairs missing in the cache fall back to via-start round trips). Returns days, stops, km, payout, and `unplannable` students. Unit tests with fake distances comparing km against the unsorted order
- [X] T074 [US8] Distance source for the planner: read `RouteCache` only; add a "Strecken berechnen" action that fills missing school-to-school pairs through the proxy when online (reuses `precomputeDistances`, rate-limited)
- [X] T075 [US8] (v1: Wann/Wen/Ziel with date range, excluded days, visits per day, days per week, student selection, min gap, max daily km, six goals; open: pins, blocked days per school, start location per day, moving stops between days)  Dialog wizard `components/plan/PlanWizard.tsx` (button "Besuche planen" on Zyklus; routes are computed implicitly on "Vorschlag berechnen") with shadcn components: step 1 Wann (range, Mo-Fr only, excluded days/holidays, visits per day, travel days per week), step 2 Wen (students, pins, blocked days, min spacing, max daily km, start location, keep/re-plan), step 3 Ziel (six goals, see spec US8 wizard options); step 2 proposal per day with km and payout, moving students between days and removing; totals vs. unsorted plan. No nav entry. German texts
- [X] T076 [US8] Confirm action creates planned visits via `lib/db/visits.ts` (chained departures, cached km, default times and vehicle from the profile); toast with count; nothing stored before confirm
- [X] T077 [US8] Status rules: manual entry dated today or earlier = confirmed (`planned` false); manual entry in the future = saved as planned; wizard output = planned. Past planned visits show "überfällig" and are never claimed automatically. Confirm with one click per row ("Durchgeführt", keeps planned times and km), a bulk list "N Besuche übernehmen" (all ticked; unticked stay planned), "Anders" opens the form, "Nicht stattgefunden" deletes or reschedules. Saving a manual visit for the same student and date as a planned one asks once "Geplanten Besuch ersetzen?" and replaces it on yes. Implemented in `lib/db/visits.ts` (`plannedFlag`, `findPlannedMatch`, `confirmPlanned`; quick-add replaces planned visits of the same student and day and says so in the toast), `VisitForm` (replace dialog "Ersetzen"/"Beide behalten"), `StudentList` (badges, "Durchgeführt") and `components/cycle/PlannedReview.tsx` (bulk banner on Zyklus and Abrechnung) "Als durchgeführt markieren" on planned visits in the visit list and edit form: opens the form with times, passengers and costs, clears `planned`. Planned visits shown with a badge and in the Zyklus per-student count as "geplant n"
- [X] T078 [US8] Planner respects existing visits (same-day conflicts, overlapping times warning from T070) and excludes students that reached the target
- [ ] T079 [US8] Spec updates: quickstart 13 run end to end; README note
- [X] T080 [US8] Cost strip shows "davon geplant" figure on the remaining-cost tile
- [X] T081 [US9] Web app manifest and icons (read `node_modules/next/dist/docs/` first, this Next version differs), installable prompt
- [X] T082 [US9] Service worker caching the app shell and static assets (versioned cache, update notice with reload button, never touches IndexedDB); offline route handling for `/api` proxy calls returning a clear "offline" error
- [X] T083 [US9] Offline UX: banner when offline; distance lookup and geocoding skipped with manual km fallback and "später berechnen" action
- [ ] T084 [US9] Check Excel export, print, backup, planning with cached routes work offline (JSZip and template served from cache)
- [ ] T085 [US9] quickstart 14 run end to end on desktop and phone; document in README

Planned and manual visits are independent: planned visits never trigger duplicate/overlap warnings, chaining or prefill for manual entries (`isClaimed` filter in `VisitForm`, `sameDayPrevious`, `createVisits`), and the teacher can always add a normal visit, whether or not a planned one exists. A planned visit can be marked done, rescheduled, or deleted (dismissed); unconfirmed planned visits with a past date show as "überfällig". Decided: max 2 visits per day by default (adjustable), planning in the past allowed, Monday to Friday only (no weekends; public holidays optionally excluded by the teacher), Seminarveranstaltungen not part of the plan. Open: the exact option set of the planning wizard (see spec US8 wizard options).

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → user stories → Polish.
- US1 first (profile and start locations needed by everything else).
- US2 depends on Foundational and US1 (wizard step); US3 depends on US2 (students) and US1 (default departure).
- US3 quick-add (T062) and multi-date (T063) depend on US2 student list; T065 (precompute) should land before them for instant distances but they work without it.
- US4 depends on US3 (visit form hooks) and the proxy tasks T033/T034 can start any time after Phase 2.
- US5 depends on US3 (visits) and T040/T041 can start right after Phase 2.
- US7 depends on US3.
- Polish after the stories it touches.

### Parallel opportunities

- Setup: T003, T004, T005, T006 together.
- Foundational: T009, T010, T011, T013 together after T007/T008.
- US4: T033, T034, T035 together.
- US5: T040, T041 can start while US3 and US4 are being built; T046 and T047 together at the end.

---

## Implementation Strategy

### MVP first

1. Phase 1 and 2.
2. US1 to US5 in order (all P1). Stop and validate with quickstart scenarios 1 to 8.
3. Print and compare with the sample before anything else is added.

### Incremental delivery

1. Add US7 (assistance) and Polish.
2. Excel download that fills the original file (formulas live, full recalculation on open): delivered, see Phase 10.
3. Later releases: calendar import (US6) and optional AI for free-text notes.

## Notes

- Keep fake personal and bank data in fixtures; never copy values from `samples/`.
- Do not commit without the user's review.

- [X] T086 [US1] Changing the start time moves the end time and keeps the duration (default duration of the purpose when no end is set; clamped to 23:59). Helper `endForNewStart` in `lib/calc/calc.ts`, used in `VisitForm` and `MultiDateDialog`

- [X] T087 [US3] Default duration per purpose replaces default time ranges: `TeacherProfile.defaultDurations` (legacy `defaultTimes` converted via `defaultDuration` in `lib/calc/calc.ts`), settings editor `components/DefaultDurationsEditor.tsx`, visit form and quick-add need only the start (end pre-filled), planning wizard asks the start of the first visit per day, forecast uses the duration
- [X] T090 [US3] Delete a cycle: red "Löschen" in the cycle edit dialog, confirmation shows counts of students/schools/visits and recommends a backup; `deleteCycle` in `lib/db/cycle.ts` removes the cycle's visits, students and schools and activates the newest remaining cycle
- [X] T089 [UX] Theme picker (Wie das Gerät / Hell / Dunkel) in Einstellungen → Darstellung: `components/ThemePicker.tsx`, choice in `localStorage` (`rka-theme`), applied before paint by an inline script in `app/layout.tsx`; sheet preview stays white. PRODUCT.md and DESIGN.md added
- [X] T088 [UX] UI simplification pass: cycle cost strip cut to 3 tiles, "Besuche planen" is the primary action and "Neuer Zyklus" a ghost button, visit rows use icon buttons (no redundant "geplant" badge), empty-state steps for new cycles, skeleton loaders, bottom navigation on phones, visit form folds Abfahrt/Fahrzeug/Mitfahrende/Kosten into "Mehr Angaben"
