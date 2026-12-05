---
name: Reisefloh
description: Calm, plain office tool for filling the official NRW Reisekosten sheet.
colors:
  background: "oklch(1 0 0)"
  foreground: "oklch(0.145 0 0)"
  primary: "oklch(0.205 0 0)"
  primary-foreground: "oklch(0.985 0 0)"
  muted: "oklch(0.97 0 0)"
  muted-foreground: "oklch(0.556 0 0)"
  border: "oklch(0.922 0 0)"
  ring: "oklch(0.708 0 0)"
  destructive: "oklch(0.577 0.245 27.325)"
typography:
  body:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
  title:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 600
  label:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.lg}"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
---

# Design System: Reisefloh

## Overview

**Creative North Star: "The Office Form"**

A plain, calm, trustworthy tool that feels like the paper form it replaces. Neutral gray surfaces separated by thin borders, one calm blue accent and no decoration. The mode is Operate: scanability and consistency outrank expression. Users are not tech-savvy, so every control names its action and the next step is obvious.

**Key Characteristics:**
- Neutral palette with one blue accent; green, amber and red only for status
- Flat: borders instead of shadows (exception: the three dashboard tiles)
- Generous touch targets; icon buttons carry `aria-label` and `title`
- Light and dark themes via the `.dark` class

## Colors

Grayscale, one accent, three status colors.

### Accent
- **Office Blue** (oklch(0.45 0.15 262)): primary button, active nav item, progress bar, focus ring, first-run bubble. Nothing else.

### Neutral
- **Paper White** (oklch(1 0 0)): page and card background.
- **Ink** (oklch(0.145 0 0)): body text.
- **Soft Gray** (oklch(0.97 0 0)): muted fills, skeletons, the open row in the list.
- **Quiet Text** (oklch(0.556 0 0)): secondary text and hints.
- **Hairline** (oklch(0.922 0 0)): borders and dividers.

### Status
- **Done Green** (oklch(0.5 0.13 150), `success`): the "Durchgeführt" switch when on.
- **Planned Amber** (oklch(0.52 0.12 70), `warning`): "geplant" badge, the banner for planned visits in the past, schools without a visit on the map.
- **Alert Red** (oklch(0.577 0.245 27.325)): errors, "km fehlt", "überfällig", destructive actions.

### Named Rules
**The Same-Meaning Rule.** A color always means the same thing: blue is the main action or the current place, green is done, amber is planned, red needs attention. Never as decoration, no gradients.

## Typography

**Font:** Geist with system fallback. The official sheet preview (`components/sheet/sheet.css`) uses Arial on purpose and is exempt.

**Character:** Neutral, legible, tabular numbers for money and km.

### Hierarchy
- **Title** (600, 24px): page heading with a leading icon.
- **Section** (500, 18px): list headings such as "Lehramtsanwärter (n)".
- **Body** (400, 14px): forms, tables, rows.
- **Label** (400, 12px): tile labels, hints, nav labels on phones. Money uses `tabular-nums`.

## Layout

Single column, max width 64rem (`max-w-5xl`), page padding 16px (24px from md). Grids of 2–3 columns collapse to one on phones. Navigation is a top bar on desktop and a fixed bottom bar on phones (content gets 6rem bottom padding).

## Elevation & Depth

Flat by default. Depth comes from 1px borders and soft gray fills; only dialogs and popovers float above the page.

**The Flat-By-Default Rule.** No shadows on cards or rows, except the dashboard tiles on the Durchgang page.

## Shapes

Rounded corners from 6px to 14px, base 10px. Rows and tiles are bordered rounded rectangles. Icon buttons are small squares.

## Components

### Buttons
- **Shape:** 10px radius.
- **Primary:** Office Blue fill, near-white text. One primary per view (for example "Besuche planen").
- **Outline / Ghost:** secondary and tertiary actions ("Neuer Durchgang" is ghost).
- **Icon:** `icon-sm` with `aria-label` and `title` for row actions (edit, copy, delete).

### Cards / Containers
- **Corner Style:** 10px. **Background:** Paper White. **Border:** 1px Hairline. **Shadow:** none.
- **Stat tile:** label (12px muted), value (20px, 600, tabular), optional hint.

### Inputs / Fields
- **Style:** 1px Hairline border, transparent fill, 10px radius, label above, error text below.
- **Focus:** ring in `ring` color. **Time inputs:** 5-minute steps, 08:00 on first focus.
- **Folded extras:** secondary inputs sit in a "Mehr Angaben" `<details>`.

### Navigation
- Desktop: a sticky header row with a hairline below. Brand left (hop-trace mark in Office Blue plus "Reisefloh"), menu right. Phones: the brand sits at the top of the page, the menu is a floating glass pill fixed at the bottom. Icon plus label; active item has a tinted fill and `aria-current="page"`; min height 44px.
- A one-line footer states where the data is stored.

### Visit row
Date, time, km, purpose badge, "überfällig" badge when due, a "Durchgeführt" switch, then icon actions.

## Do's and Don'ts

### Do:
- **Do** keep the UI German, formal "Sie", plain words ("App installieren", not "PWA").
- **Do** use shadcn components from `components/ui` for new UI.
- **Do** show one obvious next step per screen and an empty-state guide for new cycles.
- **Do** use skeleton placeholders instead of "Lädt …" text.

### Don't:
- **Don't** add gradients, decorative shadows or further colors beyond the accent and the three status colors.
- **Don't** hide primary data behind menus; fold only secondary inputs.
- **Don't** restyle the sheet preview; it must match the official form.
