# Quickstart: Termine-Übersicht

## Prerequisites

- Node.js and the repository's installed dependencies.
- A local app profile with a completed setup and an active course cycle.

## Automated validation

Run the focused component test after implementation:

```sh
npm test -- tests/component/all-visits.test.tsx
```

Run lint for changed files or the repository lint command:

```sh
npm run lint
```

## Manual scenarios

1. In one active cycle, create visits for at least two students on different dates, including two visits on the same day at different times.
2. Open “Alle Termine” and verify that rows are combined across students, sorted by date and time, and open the correct visit detail.
3. Add a visit without a student and a visit without a start time; verify both remain visible and missing information is not invented.
4. Mark visits as planned and completed; verify status text is understandable without relying on color.
5. Add a visit dated today; verify it is subtly highlighted and explicitly marked “Heute”.
6. Open a cycle with no visits; verify the empty state and the existing visit creation/import routes remain available.
7. Switch the active cycle and verify that the overview shows only visits from the newly active cycle.

Expected outcome: the chronological overview contains all active-cycle visits and leaves the existing person-oriented list, map, and “Als Nächstes” preview available.
