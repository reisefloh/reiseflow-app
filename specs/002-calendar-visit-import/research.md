# Research: Calendar Visit Import

## Decision: Import a user-selected `.ics` file

**Rationale**: The app stores personal data in browser IndexedDB and works offline. A file import supports several calendar providers without accounts or network access, and remains the universal fallback when a provider URL or connection is unavailable.

**Alternatives considered**:

- Direct Outlook or other provider OAuth: deferred. It requires provider authentication, token handling, additional privacy review, and provider-specific setup.
- CSV or manual copy/paste: rejected because neither gives a consistent calendar event contract with dates, time zones, recurrence identifiers, and stable event IDs.
- A custom iCalendar parser: rejected because line folding, escaped values, time zones, and malformed input are easy to mishandle. Use a maintained parser and test the behavior required by this feature.

## Decision: Use `ical.js` behind a browser-only adapter

**Rationale**: iCalendar is a structured format. A parser should handle standard event properties and date-time forms rather than rely on splitting lines manually. Research found `ical.js` is designed for web use, has no runtime dependencies, ships TypeScript types, and its tests include Chromium, Firefox, and WebKit. It parses locally with `ICAL.parse(text)`.

**Candidate**: `ical.js` 2.2.1 at research time, MPL-2.0. Use a thin adapter and dynamic import after the user selects a file, then verify the exact current release and API before adding the dependency. Keep the license attribution. Do not use any server-side calendar service.

**Alternatives considered**:

- Hand-written parser: rejected due to RFC 5545 edge cases.
- Date utilities alone: rejected because `date-fns` handles date calculations, not the iCalendar text format.

**Evidence**:

- Project README and API: https://github.com/kewisch/ical.js
- Package metadata: https://registry.npmjs.org/ical.js/latest
- RFC 5545 line folding: https://www.rfc-editor.org/rfc/rfc5545#section-3.1
- RFC 5545 recurrence rules: https://www.rfc-editor.org/rfc/rfc5545#section-3.3.10

The research agent did not run fixture tests. Verify the library behavior in the repository before implementation depends on it.

## Event and matching behavior

- Use concrete `VEVENT` instances only. Do not expand `RRULE` or generate occurrences; this avoids recurrence expansion limits and complicated override rules.
- Normalize text consistently (case, whitespace, and diacritics) and compare event text with active-cycle student and school names.
- Show all plausible candidates and the matching evidence. Ambiguous events require teacher selection.
- Show likely matches in the primary review list. Keep unmatched events in a separate, optional list to avoid crowding the import flow with unrelated personal events.
- Events without a source UID need a deterministic fallback identity derived from stable event fields; duplicate identity remains reviewable.
- Do not save raw calendar content. Keep title and related fields in memory for the review session; persist only confirmed visit data and the minimal source key needed for duplicate prevention.
- Treat floating date-times as local time. Honor embedded `VTIMEZONE` definitions and resolvable time-zone identifiers. If a time zone cannot be resolved, require manual correction rather than silently changing the event time.
- Catch file-level parser errors and isolate malformed events where possible. One malformed event must not discard other valid proposals.
- Reject files larger than 10 MiB before parsing. A Web Worker is not needed for this bounded first version.

## Parsing caveats

- The parser does not include all IANA time-zone data by default. Some exports reference `TZID` values without embedding `VTIMEZONE`; unresolved IANA or Windows time-zone names must be detected and corrected, not treated as floating times.
- Do not use `date-fns` alone to convert time zones. Convert parsed calendar times only after resolving their zone.
- `ical.js` is ESM and browser-oriented. Keep it out of the initial bundle with dynamic import and verify the Next.js production build.
- Test malformed `VEVENT` isolation, folded lines, escaping, floating times, embedded and missing `VTIMEZONE`, and files at the size limit.

## Decision: Support feed URLs only when fetched directly by the browser

**Rationale**: Browser `fetch()` cannot read a cross-origin response unless the provider permits it with CORS headers. A server proxy would receive private calendar URLs and event content, violating the app's local-first privacy commitment and creating an unnecessary access surface. Use only HTTPS feed URLs from supported providers that permit direct browser access; keep the URL in memory only. If browser access fails, offer local `.ics` import.

**Evidence**:

- MDN CORS guide: https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS

**Initial host allowlist**: `calendar.google.com`, `outlook.office365.com`, and `outlook.live.com`. Browser CORS policy can still block a specific feed; the app then offers local `.ics` import and never sends the URL through its server.

## Decision: Provide optional Google Calendar access with read-only authorization

**Rationale**: A provider API is more reliable than Google’s private iCalendar feed URL when browser CORS blocks direct feed access. Google's browser token model obtains an access token after a user gesture, supports direct REST calls with CORS, and does not require storing refresh tokens on an app server. Keep file import available as a no-account fallback.

**Scopes**: Request only read access needed to list calendars and events: `https://www.googleapis.com/auth/calendar.calendarlist.readonly` and `https://www.googleapis.com/auth/calendar.events.readonly`. Never request write access. Keep access tokens in memory and make API calls directly from the browser.

**Operational constraint**: Public Google applications using user-data scopes may need Google app verification before broad release. Verify OAuth consent-screen and publishing requirements before launch.

**Evidence**:

- Google Calendar authorization and scopes: https://developers.google.com/workspace/calendar/api/auth
- Google Identity Services token model: https://developers.google.com/identity/oauth2/web/guides/use-token-model
- Google Calendar events list: https://developers.google.com/workspace/calendar/api/v3/reference/events/list

**Alternatives considered**:

- Google private iCalendar URL alone: insufficient as the only Google path because browser CORS may prevent reading it; feed URL support remains optional for providers that permit it.
- Server-side proxy: rejected because it exposes private feed URLs and event data to the app server.
- Full Google OAuth with stored refresh tokens: rejected because the browser token model supports user-initiated read access without backend refresh-token storage.
- Microsoft or Apple OAuth in this version: deferred. Add provider adapters only when needed; generic feed URLs remain a lower-complexity option where CORS permits.

## Student matching rules

1. Normalize event title, description, and location: lowercase, normalize diacritics, remove punctuation, and collapse whitespace.
2. Prefer a unique exact full student name found in event text.
3. A unique surname or exact school name may suggest a student only if it resolves to exactly one student and no conflicting name appears.
4. A school shared by multiple students, multiple names, or conflicting evidence stays unassigned. Show candidates and evidence; never choose silently.
5. Never infer student identity from date or time. Keep unmatched events in a separate, optional list.

Do not add per-student aliases in the first version. Add them later only if real calendar titles show matching gaps.

## Privacy and network behavior

The selected file is read and parsed in the browser. Feed URLs and OAuth tokens stay in memory and are never sent to API routes. Calendar event data is retrieved directly from the selected provider only after a teacher action. Calendar import does not trigger geocoding or route calls. Missing distance stays marked for resolution by the existing visit and claim flows.
