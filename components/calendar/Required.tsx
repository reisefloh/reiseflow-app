/** Red asterisk behind a label; red and announced as missing when the value is absent. */
export function Required({ missing }: { missing?: boolean }) {
  return (
    <span className={`ml-0.5 ${missing ? "text-destructive" : "text-muted-foreground"}`}>
      <span aria-hidden>*</span>
      <span className="sr-only">{missing ? " (Pflichtfeld, fehlt)" : " (Pflichtfeld)"}</span>
    </span>
  );
}

export const invalidClass = (missing: boolean) => (missing ? "border-destructive ring-1 ring-destructive/40" : "");
