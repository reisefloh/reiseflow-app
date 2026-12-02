<!--
Sync Impact Report
Version change: template (unversioned) → 1.0.0
Modified principles: none (initial adoption)
Added sections: Core Principles I-V, Technology Constraints, Development Workflow, Governance
Removed sections: none
Follow-up TODOs: none
-->
# Sheet Filler Constitution

## Core Principles

### I. Teacher-First UX
Every feature MUST be designed around the teacher's workflow. A teacher MUST be able to
complete the primary task without instructions or training. Each screen MUST present one
clear primary action, use plain language (no technical jargon), and give immediate feedback
for loading, success, and error states.

### II. Simplicity (YAGNI)
The simplest solution that satisfies the spec MUST be chosen. Features, options, settings,
and abstractions MUST NOT be added without a concrete user need. Any added complexity MUST
be justified in the plan's complexity tracking.

### III. shadcn/ui Components
All UI MUST be built with shadcn/ui components (`components/ui`). Hand-rolled equivalents of
an existing shadcn component MUST NOT be created. Custom components MUST compose shadcn
primitives and follow its theming (Tailwind tokens) conventions.

### IV. AI as Assistant, Teacher in Control
AI features MUST augment, not replace, teacher judgment. AI output MUST be reviewable and
editable before it is used or exported. AI failures MUST degrade gracefully with a clear
message and a manual fallback. Student data MUST NOT be sent to AI providers beyond what the
feature strictly needs.

### V. Accessible and Responsive
UI MUST be keyboard-navigable, meet WCAG 2.1 AA contrast, and work on desktop and tablet
screen sizes.

## Technology Constraints

- Framework: Next.js (React, TypeScript).
- UI: shadcn/ui with Tailwind CSS.
- AI integration: server-side only; API keys MUST NOT be exposed to the client or committed.
- New dependencies MUST be justified against Principle II.

## Development Workflow

- Every feature starts with a spec (`/speckit-specify`) and plan before implementation.
- Specs and plans MUST pass a Constitution Check against the principles above.
- Changes MUST be reviewed for compliance with this constitution before merge.

## Governance

This constitution supersedes other practices. Amendments require a documented rationale, a
version bump, and updates to any affected specs or plans. Versioning follows semantic
versioning: MAJOR for removed or redefined principles, MINOR for added or materially
expanded guidance, PATCH for clarifications. All reviews MUST verify compliance; violations
MUST be justified or fixed.

**Version**: 1.0.0 | **Ratified**: 2026-12-01 | **Last Amended**: 2026-12-01
