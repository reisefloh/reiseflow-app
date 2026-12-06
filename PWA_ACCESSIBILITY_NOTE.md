# PWA Status Notification - Accessibility Issue

## Problem
The PWA installation notification has **poor contrast** - light text (`text-muted-foreground`) on light background, making it hard to read.

**Location:** `components/PwaStatus.tsx:102`

```tsx
<div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-muted-foreground print:hidden">
  Als App installieren: funktioniert auch ohne Internet.
</div>
```

## Fix Required
- Replace `text-muted-foreground` with better contrast (use `text-foreground` or add a background highlight)
- Consider using an Alert component like the offline notification for consistency
- Ensure the text is readable on both light and dark themes
- Make sure the button is properly visible and has sufficient touch target size on mobile

## Accessibility Standards
- WCAG 2.1 Level AA requires 4.5:1 contrast ratio for normal text
- Touch targets should be minimum 44x44px on mobile devices
