# Implementation Plan: Reisekosten Sheet Filler

**Branch**: `001-reisekosten-sheet-filler` | **Date**: 2026-12-01 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-reisekosten-sheet-filler/spec.md`

## Summary

A German-language web app where a Fachleiter enters profile, start locations, course cycle,
students and schools once, then records visits with minimal typing. The app computes the
round-trip distance per visit, applies the official sheet's formulas, and renders a print-ready
A4 landscape page that looks like the official ZfsL Reisekostenabrechnung. The teacher prints,
signs, and hands it in on paper.

Approach (see [research.md](research.md)): Next.js app, shadcn/ui, all teacher data in the
browser (IndexedDB), no login, no AI in v1. A thin stateless server route proxies address search
and routing so the API key stays secret. The printout is an HTML/CSS replica of the sheet using the
template's logos, printed through the browser. The summary and print view use our own calculation
(needed before any download); an Excel download (added after v1, `lib/export/fillTemplate.ts`) fills the original file at XML level with JSZip.

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 20 LTS

**Primary Dependencies**: Next.js (App Router), React, Tailwind CSS, shadcn/ui, react-hook-form + zod, Dexie (IndexedDB), date-fns

**Storage**: Browser IndexedDB via Dexie; JSON export/import for backup. No server database.

**Testing**: Vitest (calculation, validation, storage), React Testing Library (components), Playwright (end-to-end and printout comparison with the sample)

**Target Platform**: Modern desktop browsers (Chrome, Edge, Firefox, Safari); tablet-usable layout

**Project Type**: Web application (single Next.js project; server code limited to stateless route handlers)

**Performance Goals**: Download or print preview ready in under 10 s (SC-007); visit entry feels instant (local data)

**Constraints**: No authentication; no teacher data stored on a server; bank details never sent to external services; German UI; print fidelity to the official sheet on A4 landscape; whole-km values

**Scale/Scope**: One user per browser; 10 to 20 students; up to about 40 visits per cycle period; about 6 screens

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Teacher-First UX | Pass | Wizard, defaults (start location, previous destination), one primary action per screen, German plain language |
| II. Simplicity (YAGNI) | Pass | No auth, no AI, no database server, no PDF library; browser print |
| III. shadcn/ui Components | Pass | All UI from `components/ui`; print sheet is a custom component but composed from semantic table markup and Tailwind tokens |
| IV. AI as Assistant | Pass | No AI in v1. Later AI stays optional and confirmable |
| V. Accessible and Responsive | Pass | Keyboard-navigable forms; contrast checks in tests; print view exempt from responsive layout |
| Tech: Next.js, shadcn/Tailwind | Pass | |
| Tech: secrets server-side only | Pass | Routing key lives in the route handler environment |
| Tech: new dependencies justified | Pass | Each in research.md |

Post-design re-check: still passes. No complexity violations.

## Project Structure

### Documentation (this feature)

```text
specs/001-reisekosten-sheet-filler/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── template-analysis.md
├── contracts/
│   ├── proxy-api.md
│   └── ui-routes.md
├── checklists/requirements.md
└── tasks.md             # created by /speckit-tasks
```

### Source Code (repository root)

```text
app/
├── layout.tsx
├── page.tsx                      # redirects to wizard or dashboard
├── (wizard)/einrichtung/         # profile + start locations wizard
├── zyklus/                       # course cycle, students, schools
├── besuche/                      # visit list and add/edit
├── abrechnung/                   # summary, missing-data list, print view
├── einstellungen/                # edit profile, export/import, delete all
└── api/
    ├── geocode/route.ts          # stateless address search proxy
    └── route/route.ts            # stateless round-trip distance proxy

components/
├── ui/                           # shadcn components
├── wizard/ , visits/ , cycle/ , summary/
└── sheet/                        # print replica of the official sheet

lib/
├── db/                           # Dexie schema and repositories
├── calc/                         # allowance, km compensation, totals (pure functions)
├── validation/                   # zod schemas mirroring the sheet's rules
├── distance/                     # client for proxy API, rounding, manual override
└── backup/                       # export and import

public/sheet/                     # logos extracted from the official template
samples/                          # official template and sample submission (reference)
tests/
├── unit/                         # calc, validation, backup
├── component/
└── e2e/                          # flow tests and print comparison with the sample
```

**Structure Decision**: Single Next.js project. The only server code is two stateless route
handlers that hold the routing API key. Everything else runs in the browser.

## Complexity Tracking

No constitution violations to justify.
