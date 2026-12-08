import { Calculator, CalendarCheck, Navigation, Printer, ShieldCheck } from "lucide-react";

const STEPS = [
  { icon: CalendarCheck, title: "Besuche eintragen" },
  { icon: Calculator, title: "Entfernung wird berechnet" },
  { icon: Printer, title: "Formular drucken" },
];

/** Short product intro for first-time users; also reachable under Einstellungen → Über. */
export function AboutApp({ title = "Willkommen bei Reisefloh" }: { title?: string }) {
  return (
    <section className="grid gap-4 rounded-lg border bg-muted/30 p-5 text-left">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">Reisefloh füllt Ihre Reisekostenabrechnung für Fachleiter aus.</p>
      </div>
      <ol className="grid gap-3 sm:grid-cols-3">
        {STEPS.map(({ icon: Icon, title }, i) => (
          <li key={title} className="flex items-center gap-2 text-sm font-medium">
            <Icon className="size-5 shrink-0 text-primary" aria-hidden />
            {i + 1}. {title}
          </li>
        ))}
      </ol>
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <Navigation className="mt-0.5 size-4 shrink-0" aria-hidden />
        Anstehende UBs im Blick und mit „Route“ direkt zur Navigation.
      </p>
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <ShieldCheck className="size-4 shrink-0" aria-hidden />
        Ihre Daten bleiben auf diesem Gerät.
      </p>
    </section>
  );
}
