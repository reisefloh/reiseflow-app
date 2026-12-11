# Quickstart: validation

## Prerequisites
`npm install`, `npm run dev`; a cycle with at least two carried-out visits.

## Scenarios
1. Open Abrechnung, mark two visits as handed in.
2. In the "abgerechnet" list, mark one paid: row shows "bezahlt am <heute>"; toast has "Rückgängig".
3. Undo: row returns to "abgerechnet".
4. Select both and mark paid in bulk.
5. Un-settle a paid visit: both states cleared.
6. Export a backup, wipe, import: paid dates remain.
7. Unsettled visits show no paid action.

## Automated
`npx vitest run` (unit for `setPaid`, component for Abrechnung list) and `npm run lint`.
