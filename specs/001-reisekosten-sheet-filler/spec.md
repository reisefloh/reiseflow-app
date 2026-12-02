# Feature Specification: Reisekosten Sheet Filler

**Feature Branch**: `001-reisekosten-sheet-filler`

**Created**: 2026-12-01

**Status**: Draft

**Input**: User description: "A small intuitive web app that enables Fachleiter in Nordrhein-Westfalen to submit their Reisekosten. The official government Excel sheet (samples folder) is cumbersome to fill. Static data (name, bank account, ...) is entered once; each ~1.5-year course cycle the teacher enters students and their schools. The app computes distances and fills the sheet; the teacher downloads the completed sheet. Visit dates come from a smart UI or from the teacher's calendar."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - One-time profile setup (Priority: P1)

A Fachleiter opens the app for the first time and is guided through a short wizard that
captures personal data that rarely changes: full name, home address, place of service
(Dienststelle) address, bank name, IBAN, BIC, and whether the account is already known to the
authority ("bekanntes Konto") or new. The data is saved and reused for every later submission.
The wizard also asks for the teacher's own school address (optional) and lets the teacher choose
a **default departure address** from the saved start locations (home, ZfsL, own school, or a
custom address), so that later visits never require retyping it.

**Why this priority**: Every submission needs this data; without it no sheet can be filled.

**Independent Test**: Complete the wizard, close the app, reopen it: all entered data is still
present and editable.

**Acceptance Scenarios**:

1. **Given** a new user, **When** they complete all wizard steps, **Then** the profile is saved and they land on the course-cycle step.
2. **Given** an invalid IBAN, **When** the user continues, **Then** a plain-language error explains the problem and blocks only that step.
3. **Given** a saved profile, **When** the user edits one field, **Then** only that field changes and later sheets use the new value.

---

### User Story 2 - Course cycle: students and schools (Priority: P1)

Every ~1.5 years a new course starts. The teacher creates a new course cycle and enters
10 to 20 students, each with a name and the school (with full address) where the teacher
examines or observes them. Previous cycles stay available but do not clutter the new one.

**Why this priority**: Students and schools define every possible trip destination.

**Independent Test**: Create a cycle with 15 students, each with a school address, and verify
all are listed and editable; start a second cycle and verify it starts empty.

**Acceptance Scenarios**:

1. **Given** a profile exists, **When** the teacher starts a new cycle, **Then** they can add, edit, and remove students and schools.
2. **Given** several students attend the same school, **When** the teacher enters the school once, **Then** it can be reused for those students.
3. **Given** a school address, **When** it cannot be recognized as a real address, **Then** the app warns and lets the teacher correct it.
4. **Given** a cycle with visits, **When** the teacher opens the Zyklus page, **Then** a cost strip over the whole cycle shows visits done against planned, total km, payout so far, the expected payout of the remaining visits, and the expected total; each student row shows its own payout and the remaining visits with their expected cost.
5. **Given** the planned visits per student (default 5, editable on the page), **When** a remaining visit is priced, **Then** it uses the cached route from the default start location to the student's school (round trip, whole km) at 0,35 EUR/km plus the allowance for the default visit times; students without a known route are left out and the strip says so.

---

### User Story 3 - Record visits (Priority: P1)

The teacher records each visit: date, student/school, start time, end time, and the
purpose (e.g. Unterrichtsbesuch, Prüfung). The teacher may also record extra items per visit:
passengers taken along, public-transport cost, parking/taxi cost, and vehicle type
(car or two-wheeler/bicycle). Each visit states where the trip started. The start is pre-set to
the teacher's default departure address and can be switched per visit with one tap to another
saved start location (home, ZfsL, own school) or a one-off custom address.

**Why this priority**: Visits are the core of the expense claim.

**Independent Test**: Add a visit for a known student; the school address, departure address,
and purpose are pre-filled and only date and times need typing.

**Acceptance Scenarios**:

1. **Given** a cycle with students, **When** the teacher adds a visit and picks a student, **Then** destination address is pre-filled from the school.
2. **Given** a visit, **When** the teacher changes the departure address or vehicle type, **Then** the change applies to that visit only.
3. **Given** a default departure address is set, **When** a visit is added, **Then** the departure is pre-filled with it and no typing is needed.
4. **Given** the teacher picks a different start location (e.g. ZfsL instead of home) for a visit, **Then** the distance is recalculated from that start and the sheet shows that address as departure.
5. **Given** the teacher changes the default departure address, **Then** existing visits keep their stored departure; only new visits use the new default.
6. **Given** a visit with end time before start time, **When** saving, **Then** the app shows a clear error.
7. **Given** a default duration per purpose is set (e.g. Unterrichtsbesuch 180 min), **When** a visit is created and the start is entered, **Then** the end is pre-filled (start + duration) and can be changed.
8. **Given** the cycle overview lists each student, **When** the teacher taps "+ Besuch" at a student and enters a date, **Then** a complete visit is created from the student's school, default departure, the entered start plus default duration, and precomputed distance.
9. **Given** the teacher selects several dates in a calendar for one student, **When** confirming, **Then** one visit per date is created with the same defaults and can be adjusted afterwards.
10. **Given** the visit list, **When** the teacher switches between "Formular" and "Tabelle", **Then** both views edit the same visits; the table allows entering many visits row by row using the keyboard only (Tab and Enter).

---

### User Story 4 - Automatic distance calculation (Priority: P1)

The app determines the driving distance in kilometres for each visit so the teacher never
measures routes by hand. The teacher can see and override any computed distance.

**Why this priority**: Manual distance measurement is the main pain point.

**Independent Test**: Enter a visit; a distance appears automatically and can be overridden.

**Acceptance Scenarios**:

1. **Given** a visit with departure and destination, **When** it is saved, **Then** a distance in km is shown without extra input.
2. **Given** a computed distance, **When** the teacher overrides it, **Then** the override is used and marked as manual.
3. **Given** the distance cannot be determined, **When** saving, **Then** the teacher is asked to enter it manually and is not blocked.

---

### User Story 5 - Generate and download the filled sheet (Priority: P1)

The teacher selects a billing period, reviews a summary (visits, total km, total payout), and
downloads the completed expense sheet. The printed paper copy MUST look the same as the official
sheet: same layout, columns, header, footer, and totals. The teacher prints it on paper, signs
it by hand, and hands it in as a hard copy. If there are more visits than rows on one sheet,
additional pages are produced.

**Why this priority**: This is the deliverable the whole app exists for.

**Independent Test**: Generate a sheet for the visits in `samples/Reisekosten_UB_2026-5..xlsx`, print it, and lay it next to a printout of that sample: layout, data, and totals are the same.

**Acceptance Scenarios**:

1. **Given** profile and visits, **When** the teacher downloads the sheet, **Then** the printout matches the official layout with all data in the correct places.
2. **Given** more visits than fit one sheet, **When** downloading, **Then** all visits are included across multiple pages.
3. **Given** missing required data (e.g. IBAN), **When** downloading, **Then** the app lists what is missing and links to the place to fix it.
4. **Given** the generated document, **When** printed on A4 paper, **Then** it fits the page without cut-off content and leaves the signature field empty.
5. **Given** profile and visits, **When** the teacher chooses "Excel", **Then** a copy of the official `.xlsx` is downloaded with all data filled in, formulas live and recalculated on open (one file per 18 visits, bundled as zip when there are several).

---

### User Story 6 - Import visits from calendar (Priority: P4, deferred, out of scope for the UI-first release)

Teachers who note exams in their calendar can import events. The app proposes visits from
events (date, time, matching student or school), and the teacher confirms, corrects, or
discards each proposal before they become visits.

**Why this priority**: Deferred by decision: the first release focuses on the UI and manual entry. Calendars come later; the visit model must not block adding them.

**Independent Test**: Import a calendar file with five events; matching events appear as
proposed visits and nothing is saved until confirmed.

**Acceptance Scenarios**:

1. **Given** a calendar source, **When** the teacher imports a date range, **Then** the app lists proposed visits with matched students/schools.
2. **Given** an event that matches no student, **When** reviewing, **Then** the teacher can assign it or discard it.
3. **Given** an unclear event, **When** the app suggests a match, **Then** it shows the reason so the teacher can verify.

---

### User Story 7 - Smart entry assistance (Priority: P3)

The app helps with fast entry: suggesting a student when a school or date pattern is typed,
repeating previous visits, and flagging likely mistakes (duplicate visit on the same day,
implausible distance or duration). The teacher stays in control and every suggestion is editable.

**Why this priority**: Improves speed and quality but is not required for a correct sheet.

**Independent Test**: Enter a duplicate visit and see a warning; accept a suggestion and edit it.

**Acceptance Scenarios**:

1. **Given** a visit on a date that already has one for the same student, **When** saving, **Then** a duplicate warning appears.
2. **Given** an AI-made suggestion, **When** shown, **Then** it is clearly marked and requires confirmation.

---

### User Story 8 - Plan visits ahead by distance (Priority: P2, planned)

Most teachers plan all visits of a cycle ahead of time. The teacher clicks "Besuche planen" on Zyklus, picks the
dates available (a range, single days, or weekdays), and the app proposes which students to visit
on which day. The default goal is the shortest total distance: nearby schools are grouped on the same
day and ordered as a short route, same-day stops are chained (start = previous school, see T069).
Other goals can be chosen: even spread over the cycle, fewest visits so far first, longest since last
visit first. The proposal shows km and expected payout per day and in total, is fully editable
(move a student to another day, remove, reorder), and nothing is stored until the teacher confirms.
Confirmed entries become **planned visits** (future, no costs claimed) that the teacher marks as done
later; only done visits reach Abrechnung and Excel.

**Why this priority**: Saves the most manual effort per cycle and lowers travel cost; builds on the
route cache, chaining, and the cost forecast.

**Independent Test**: Plan 10 open visits over 4 days; compare total km against the unsorted plan; confirm; check planned visits do not appear in Abrechnung.

**Acceptance Scenarios**:

1. **Given** students with open visits and chosen dates, **When** generating a proposal, **Then** visits are grouped and ordered by distance with km, payout per day and total shown, and no more than the chosen visits per day.
2. **Given** a proposal, **When** the teacher moves a student to another day, **Then** the route, km and totals of both days update.
3. **Given** a proposal, **When** the teacher confirms, **Then** planned visits are stored with chained departures and cached distances; nothing is stored before.
4. **Given** a planned visit, **When** marked as done (times, passengers and costs editable), **Then** it becomes a normal visit and counts in Abrechnung, Excel and the forecast.
5. **Given** planned visits, **When** the cost strip or Abrechnung totals are shown, **Then** planned visits count only as "geplant"/remaining, never as claimed.
6. **Given** planned visits, **When** the teacher enters a visit manually (same day or student included), **Then** it is saved as a normal visit with no warning, chaining or prefill from planned visits; the planned visit stays until marked done, rescheduled, or deleted, and past unconfirmed ones are marked "überfällig".
7. **Given** a manual entry, **When** saved, **Then** it is confirmed if dated today or earlier and planned if dated in the future; past planned visits are marked "überfällig", are confirmed with one click or in bulk, and never reach the sheet automatically; a manual entry for the same student and date asks once whether to replace the planned visit.
8. **Given** a school whose route is not cached and no network, **When** generating a proposal, **Then** the student is listed as "nicht planbar (Strecke fehlt)" instead of blocking the plan.

**Wizard options** (dialog wizard, 3 steps plus proposal, all German):

1. *Wann*: date range (default whole cycle), Monday to Friday only, exclude single days, holidays or vacation ranges, past dates allowed, visits per day 1 to 3 (default 2), max travel days per week (optional).
2. *Wen*: all students with open visits or a subset, visits per student (default from the cycle), pin a student to a fixed day or date, block days or times per school, minimum days between two visits of the same student (optional), keep already planned visits or re-plan them, start location per day (default: profile start location), max daily distance (optional).
3. *Ziel* (single choice, default first): shortest total distance; spread evenly over the period; fewest visits so far first; longest since last visit first; fewest travel days (bundle visits); lowest total cost (km plus meal allowance).

Hard constraints (pins, blocked days, visits per day, max daily km, min spacing) always win over the goal; if impossible, the affected students are listed with the reason instead of failing.

---

### User Story 9 - Use the app offline (Priority: P2, planned)

The app can be installed (PWA) on laptop or phone and opens without network. Stored data and cached
routes work offline; entering, editing, planning with cached routes, printing and Excel export need
no network. Routing and geocoding of new addresses need a connection and fall back to manual km
with a clear hint.

**Independent Test**: Install, switch network off, reload; add a visit with cached route and export Excel.

**Acceptance Scenarios**:

1. **Given** the app was opened once online, **When** offline, **Then** every page loads and all data is available.
2. **Given** offline, **When** a new address needs a route, **Then** manual km entry is offered and the route is calculated later when online, on request.
3. **Given** a new app version, **When** online, **Then** the teacher is told and can reload; data is never lost by an update.

---

### Edge Cases

- Student changes school mid-cycle: visits keep the school valid at the visit date.
- Visit shorter than the minimum duration for allowances: allowance is zero per the official rules.
- Visit longer than 8 hours: higher allowance tier applies automatically.
- More than the sheet's row capacity (about 18 trips): multiple sheets or files.
- Trips spanning multiple schools on one day: multiple rows on the same date.
- Teacher leaves a wizard half-finished: progress is kept and resumable.
- Calendar events in unreadable format or without location.
- Cycle ends and a new one begins: old data stays accessible but new visits default to the new cycle.
- No internet or distance service unavailable: manual km entry stays possible.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST let a user complete a one-time profile wizard (name, home address, place of service, whether the teacher still teaches at the school, bank name, IBAN, BIC, known/new account) and store it for reuse.
- **FR-002**: System MUST validate IBAN, BIC, and addresses with plain-language error messages.
- **FR-003**: System MUST support creating course cycles and keeping prior cycles accessible.
- **FR-004**: Users MUST be able to add, edit, and delete students with an assigned school and full address within a cycle.
- **FR-005**: System MUST allow reusing one school entry for several students.
- **FR-006**: Users MUST be able to record visits with date, student/school, start/end time, purpose, vehicle type, passengers, public-transport cost, and parking/taxi cost.
- **FR-006a**: System MUST offer two ways to enter visits on the same data: a form and a table (grid) with keyboard-only row entry.
- **FR-006b**: Users MUST be able to set default start and end times per purpose; new visits pre-fill them.
- **FR-006c**: System MUST offer a one-tap "+ Besuch" per student that creates a visit needing only a date.
- **FR-006d**: Users MUST be able to pick several dates in a calendar for one student and create all those visits at once.
- **FR-006e**: System MUST precompute distances for every student and start location pair after the cycle is set up, so a visit shows its distance instantly.
- **FR-007**: System MUST pre-fill visit fields (destination, default departure) from profile and student data.
- **FR-007a**: System MUST let the user save multiple named start locations (home, ZfsL, own school, custom) and mark exactly one as the default departure address.
- **FR-007b**: System MUST let the user choose the departure per visit from the saved start locations or a one-off custom address, with the default pre-selected.
- **FR-007c**: System MUST store the departure address on each visit so later changes to the default do not alter past visits.
- **FR-008**: System MUST automatically compute the driving distance per visit as the **round trip** (there and back, two times the one-way route), because every row on the sheet already holds the back-and-forth distance. The teacher MAY override it, and an override is marked as manual.
- **FR-008a**: When a visit follows another visit on the same day, System MUST propose the previous visit's destination as the departure address (as in the sample, where the second row starts at the first row's school); the teacher can change it.
- **FR-009**: System MUST fall back to manual distance entry when computation fails.
- **FR-010**: System MUST produce a filled copy of the official Excel template, preserving layout, formulas, and totals, with personal data, visits, distances, times, and costs in the correct cells.
- **FR-010a**: System MUST produce a printable document that is visually the same as the official sheet on paper (layout, headings, columns, logos, header and footer text, totals, A4 landscape fit). The internal method (filling the original file or recreating the layout) is free as long as the printout matches. Details in `template-analysis.md`.
- **FR-010b**: System MUST only write values the sheet itself accepts: purpose from the three allowed values, whole-number kilometres (1 to 2000), 0 to 10 passengers, costs 0.01 to 999.99, dates from 2022-01-01. Distances MUST be rounded up to whole km.
- **FR-010c**: System MUST show the sheet's official notices to the user before download: separate claims for coaching, training, and university Praxissemester events, and attaching travel approvals.
- **FR-011**: System MUST show a pre-download summary (number of visits, total km, estimated payout) and list missing required data.
- **FR-012**: System MUST handle more visits than one sheet holds by producing additional sheets or files.
- **FR-013** *(deferred, later release)*: System MUST let users import calendar events and propose visits, requiring user confirmation before saving.
- **FR-014**: System MUST mark any AI-generated suggestion and never apply it without user confirmation.
- **FR-015**: System MUST warn on likely errors: duplicate visits, overlapping times on the same day, end before start, implausible duration, implausible distance, and km far from the computed route. Warnings never block saving.
- **FR-016**: System MUST let users edit or delete any stored data, including deleting everything with one action.
- **FR-016a**: System MUST work without sign-up or login. All personal data stays on the user's own device; the app MUST NOT keep teacher data on a server.
- **FR-016b**: System MUST let users export all their data to a file and import it again (backup and moving to another device), and MUST warn that clearing browser data deletes it.
- **FR-017**: System MUST send only the minimum data necessary to external services (e.g. addresses for distance calculation) and MUST NOT send bank details to any external service.
- **FR-018**: System MUST present all text in German and use language understandable to non-technical teachers.
- **FR-019**: System MUST leave signature and submission to the teacher; the app does not file claims with the authority.
- **FR-020** (planned): System MUST propose a visit plan for chosen dates, optimizing total distance by default with selectable alternative goals, and MUST store nothing until the teacher confirms.
- **FR-021** (planned): Planned visits MUST be marked as such, MUST NOT appear in Abrechnung, Excel or claimed totals, and MUST be convertible to normal visits.
- **FR-022** (planned): System MUST be installable and work offline for all features not needing external routing or geocoding, and MUST NOT lose data on app updates.

### Key Entities *(include if feature involves data)*

- **Teacher Profile**: Static personal data: name, home address, place of service, bank details, account status, and a default departure address.
- **Start Location**: A named, saved departure address (home, ZfsL, own school, custom); one is marked default.
- **Course Cycle**: A ~1.5-year period with start and end dates; owns students and visits.
- **Student**: Name, assigned school, belongs to one cycle.
- **School**: Name and address; may be shared by several students.
- **Visit**: Date, student/school, departure and destination address, start/end time, purpose, vehicle type, distance (computed or manual), passengers, other costs.
- **Calendar Import Proposal**: A candidate visit derived from an event, with match status.
- **Expense Submission**: Billing period and set of visits that produce one or more filled sheets, with summary totals.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A first-time user completes the profile wizard in under 5 minutes.
- **SC-002**: A returning user creates a complete submission for a typical period (up to 18 visits) in under 15 minutes, compared with the manual process taking several hours.
- **SC-003**: 90% of testers complete the full flow (profile → students → visits → download) without help on the first attempt.
- **SC-004**: At least 95% of computed distances match the teacher's own check within 5%.
- **SC-005**: Printed sheets match the sample submission's layout and every calculated amount (allowances, km compensation, payout) equals the official formulas' result on a sample set.
- **SC-006**: A visit created with the quick-add or default values needs only a date and is added in under 10 seconds; a visit through the form with the default departure takes under 30 seconds.
- **SC-007**: Download of a filled sheet is available within 10 seconds of requesting it.

## Assumptions

- Target users are Fachleiter of the ZfsL in Nordrhein-Westfalen; the first supported template is the Dortmund Reisekostenabrechnung (samples folder). Other Zentren may need other templates later.
- Rates and thresholds (km allowances, Aufwandsentschädigung tiers) come from the official template and are preserved, not recalculated differently.
- The first release has no authentication and no accounts: one user per device and browser, no administrator or multi-user flow. Login and cloud sync may come later.
- The first release is UI-focused: manual visit entry is the only input path. Calendar import is deferred to a later release.
- Distance defaults to a car route from the departure address to the school and is stated as the round trip per row.
- The deliverable is a paper hard copy handed in with a handwritten signature; only the printout must match the official sheet. An editable electronic file is a convenience, not a requirement.
- The official template is protected and has form controls and images; it is a reference for the printed look. Recreating it is acceptable if the printout is visually the same.
- Decided: the allowance follows the sheet as worded: more than 8 h up to 11 h = 6 EUR, above 11 h = 12 EUR (cell N10). Exactly 8:00 gets no allowance ("länger als 8 Std."). The 7 EUR in the K13 cell note is ignored.
- Signature, printing, and submission remain manual.
- Users have internet access and a modern desktop browser; mobile-friendly layout is desirable but desktop is primary.
- Data protection follows German/EU GDPR rules; banking data is treated as sensitive. Keeping data on the user's device is the main privacy measure; shared computers are a known risk, so the app offers delete-all.
