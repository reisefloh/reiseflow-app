# Contract: Calendar Import UI

All interface text is German and uses formal address. Use existing shadcn/ui components. No new public API route is added.

| Route / surface | Action | Contract |
|---|---|---|
| `/zyklus` active-cycle visit area | Kalendertermine importieren | Offers `.ics` file, supported HTTPS feed URL, and optional Google Calendar read-only access; available only when an active cycle exists |
| Calendar source chooser | Google Kalender verbinden | Starts Google authorization only after user action; asks for read-only access and lets the teacher choose a calendar |
| Import review dialog | Vorschläge prüfen | Shows likely matches first with date, time, event title, suggested student, and match reason; unmatched events appear in a separate, optional list |
| Import review dialog | Besuche übernehmen | Confirms selected proposals; invalid, unmatched, conflicted, or incomplete proposals cannot be silently saved |
| Import review dialog | Abbrechen | Closes review and discards all unsaved proposals |

## Import contract

- Read selected files on the user's device. Fetch supported HTTPS feeds directly from the browser. Never send feed URLs, access tokens, or event contents to the app server.
- Google access is read-only. Never create or modify provider events.
- Keep feed URLs and Google access tokens in memory only. Never persist them in IndexedDB or backups.
- If feed URL access is blocked by browser CORS, explain the issue and offer file import. Do not proxy the request.
- Keep local `.ics` import available without a Google account.
- Show a plain-language message for invalid or empty files.
- Future proposals become planned visits. Past proposals require explicit confirmation.
- A re-imported source event is identified and cannot create an accidental duplicate.
- Events that conflict with an existing visit require user resolution.
- Events with an unresolved time zone or malformed fields are identified; valid proposals remain reviewable.
- The primary list contains likely visit matches. The teacher can open the separate list to review unmatched events.
- Calendar files or feed responses larger than 10 MiB are rejected before parsing.
- Google event requests are limited to the active cycle's date range and fields needed for matching and review.
- The import action does not call geocoding or routing services.

## Student matching contract

- Normalize case, diacritics, punctuation, and whitespace in event text and student/school names.
- Prefer one unique exact full-name match.
- Suggest a unique surname or school match only when it resolves to one student and no conflicting name appears.
- Leave shared-school, multi-student, and conflicting matches unassigned. Show candidates and match evidence.
- Never infer student identity from the event date or time.
