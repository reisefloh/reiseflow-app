# Data Model

All entities are stored in the browser (IndexedDB). IDs are client-generated UUIDs. Timestamps are ISO strings.

## TeacherProfile (single record)

| Field | Type | Rules |
|---|---|---|
| fullName | string | required |
| homeAddress | Address | required |
| dienststelleAddress | Address | optional (own school, printed under "Adresse d. Dienststelle") |
| stillTeachingAtSchool | boolean | printed as the Ja/Nein checkbox |
| bankName | string | required |
| iban | string | required, valid IBAN checksum |
| bic | string | required, 8 or 11 characters |
| accountKnown | boolean | true = "bekanntes Konto", false = "neues Konto" |
| defaultStartLocationId | id | required, must reference a StartLocation |
| defaultDurations | map purpose → minutes | optional; end time is pre-filled from the start. Legacy `defaultTimes` (start/end) is only read to derive a duration |
| setupComplete | boolean | wizard finished |

## Address (value object)

`label` (optional, e.g. school name), `street`, `postcode` (5 digits), `city`, `lat`, `lon` (optional, from search).

## StartLocation

| Field | Type | Rules |
|---|---|---|
| id | id | |
| name | string | e.g. "Zuhause", "ZfsL Dortmund", "Meine Schule" |
| kind | enum | home, zfsl, own-school, custom |
| address | Address | required |

Exactly one StartLocation is the default (stored on the profile). Defaults seeded from the profile: home, own school if set, ZfsL Dortmund (Otto-Hahn-Str. 37, 44227 Dortmund).

## CourseCycle

| Field | Type | Rules |
|---|---|---|
| id | id | |
| name | string | e.g. "Kurs 2026/27" |
| startDate, endDate | date | about 18 months; end after start |
| active | boolean | one active cycle |
| visitsPerStudent | integer, optional | planned visits per student (1 to 50), default 5; drives the "remaining visits and cost" estimate |

## School

`id`, `name`, `address` (Address, required). Belongs to a cycle. Can be shared by several students.

## Student

`id`, `cycleId`, `name`, `schoolId`. Deleting a student with visits requires confirmation; visits keep their stored data.

## Visit

| Field | Type | Rules |
|---|---|---|
| id | id | |
| cycleId | id | |
| studentId | id? | optional for "sonstiges Dienstgeschäft" |
| date | date | on or after 2022-01-01 |
| purpose | enum | Unterrichtsbesuch, Seminarveranstaltung, sonstiges Dienstgeschäft |
| departure | Address | stored copy (FR-007c) |
| departureStartLocationId | id? | informational |
| destination | Address | stored copy of the school address |
| startTime, endTime | time | end after start |
| vehicle | enum | car, two-wheeler |
| distanceKm | integer | 1 to 2000, round trip |
| distanceSource | enum | computed, manual |
| passengers | integer | 0 to 10 |
| passengerKm | integer? | 1 to 2000, only if passengers > 0 |
| publicTransportCost | decimal? | 0.01 to 999.99 |
| otherCost | decimal? | 0.01 to 999.99 (parking, taxi, ...) |
| planned | boolean? | planned (T072): true = future plan, not claimed; excluded from Abrechnung, Excel and claimed totals; cleared when marked done. Non-indexed, no schema bump |

Derived (never stored): duration, allowance, passenger compensation, row totals.

## RouteCache

`fromKey`, `toKey` (normalized address keys), `oneWayKm`, `fetchedAt`. Avoids repeated routing calls. Filled in advance for every start location × school pair after cycle setup (FR-006e).

## Submission (derived view, not stored)

Selected period or visits, sorted by date then start time, split into pages of 18 rows. Totals: sum of passenger compensation, car km × 0.35, two-wheeler km × 0.23, public transport, allowance, other costs, payout.

## Settings (single record)

Rate table copied from the template (see research.md section 4), editable only in code or config in v1.

## Relationships

TeacherProfile 1—n StartLocation; CourseCycle 1—n School, Student, Visit; School 1—n Student; Student 1—n Visit.

## Validation rules source

zod schemas in `lib/validation` mirror the template's data validations (see `template-analysis.md`).
