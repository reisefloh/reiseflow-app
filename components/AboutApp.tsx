import { Calculator, CalendarCheck, Printer, ShieldCheck } from "lucide-react";

const STEPS = [
  { icon: CalendarCheck, title: "Besuche eintragen", text: "Zyklus anlegen, Besuche planen oder aus dem Kalender importieren." },
  { icon: Calculator, title: "Entfernungen berechnen", text: "Die Kilometer und der Betrag werden automatisch ermittelt." },
  { icon: Printer, title: "Abrechnung drucken", text: "Das ausgefüllte Formular drucken, unterschreiben, einreichen." },
];

/** Short product intro for first-time users; also reachable under Einstellungen → Über. */
export function AboutApp() {
  return (
    <section className="grid gap-4 rounded-lg border bg-muted/30 p-5 text-left">
      <div>
        <h2 className="text-lg font-semibold">Willkommen bei Reisefloh</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Reisefloh füllt Ihre Reisekostenabrechnung für Fachleiter aus: Besuche erfassen, Entfernungen berechnen lassen und das Formular drucken.
        </p>
      </div>
      <ol className="grid gap-3 sm:grid-cols-3">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="flex gap-3">
            <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            <div>
              <p className="text-sm font-medium">{i + 1}. {title}</p>
              <p className="text-sm text-muted-foreground">{text}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        Ihre Daten bleiben auf diesem Gerät. Nur Adressen gehen für die Entfernungsberechnung an einen Routendienst.
      </p>
    </section>
  );
}
