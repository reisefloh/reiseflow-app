# Quickstart: Calendar Import Validation

## Prerequisites

- Node.js 20 LTS
- Existing app setup; local file import requires no calendar account
- Google OAuth client configuration for the authorized-access scenario. Configure the consent screen, set `NEXT_PUBLIC_GOOGLE_CLIENT_ID` in `.env.local`, and add the app origin to authorized JavaScript origins. Google may require app verification before public release.
- A synthetic `.ics` fixture with named students, school-name matches, unmatched events, missing times, and duplicate events

The parser dependency is `ical.js` 2.2.1 (MPL-2.0). Its license metadata is recorded in `package-lock.json`; the package ships its license in `node_modules/ical.js/LICENSE`.

## Run

```powershell
npm test
npm run lint
npm run build
npm run test:e2e -- calendar-
```

## Validation scenarios

1. **Valid import**: Open `/zyklus`, import a fixture with five named visits and unrelated events. Expected: visit proposals show date, time, suggested student, and match reason.
2. **Teacher review**: Change one student, discard one event, and confirm selected proposals. Expected: only confirmed proposals appear in the cycle.
3. **Unmatched event**: Import an event with no student or school match. Open the separate list of other events. Expected: assign to a student or discard; no automatic assignment.
4. **Ambiguous event**: Import an event matching multiple students. Expected: show candidates and reasons, require teacher choice.
5. **Incomplete times**: Import an all-day or missing-time event. Expected: require valid visit times before confirmation.
6. **Time zones**: Test floating time, embedded `VTIMEZONE`, resolvable `TZID`, and unknown time zone. Expected: valid values show the correct local time; unresolved values require correction.
7. **Malformed event**: Import a file with one invalid `VEVENT` and valid events. Expected: report the invalid event and keep the valid proposals.
8. **Input size**: Select a file or feed larger than 10 MiB. Expected: reject it before parsing with a clear message.
9. **Past and future**: Confirm one past event and one future event. Expected: past visit requires explicit confirmation; future visit remains planned and excluded from claimed totals.
10. **Duplicate import**: Re-import the same fixture. Expected: previously imported events are identified and no duplicate visit is created.
11. **Cycle boundaries**: Import events inside and outside the active cycle. Expected: outside events cannot be confirmed into that cycle.
12. **Cancel and privacy**: Cancel review, inspect the visit list and network activity. Expected: no proposals were saved and no calendar content was sent over the network.
13. **Regression**: Add a visit manually and restore an older backup. Expected: both existing flows continue to work.
14. **Feed URL**: Import from a supported HTTPS iCalendar feed. Expected: the browser fetches it directly; a CORS failure gives a clear `.ics` fallback and no server proxy.
15. **Google access**: Authorize with read-only scopes and select a calendar. Expected: only active-cycle dates and required event fields load after user action; no event writes occur; token is not persisted.
16. **Matching rules**: Test exact full name, unique surname, unique school, shared school, multiple names, and conflicting evidence. Expected: only unique evidence suggests one student; ambiguous cases remain unassigned with reasons.
