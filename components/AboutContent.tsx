import Link from "next/link";
import {
  Calculator,
  CalendarClock,
  CalendarDays,
  CheckCheck,
  CircleHelp,
  FileCheck2,
  Navigation,
  ShieldCheck,
  Wifi,
} from "lucide-react";
import { AboutApp } from "@/components/AboutApp";

const benefits = [
  {
    title: "UBs direkt aus Ihrem persönlichen Kalender übernehmen",
    icon: CalendarDays,
    description: "Übernehmen Sie Ihre UBs direkt aus Ihrem persönlichen Kalender, ohne Termine und Zeiten einzeln neu einzutragen. Oder legen Sie einen Besuch mit einem Klick auf „Besuch“ bei der jeweiligen Person bequem von Hand an.",
  },
  {
    title: "Weniger Rechenarbeit",
    icon: Calculator,
    description: "Reisefloh berechnet Entfernungen und Reisekosten aus Ihren Besuchsdaten.",
  },
  {
    title: "Abrechnung im Handumdrehen",
    icon: FileCheck2,
    description: "Was früher viel Zeit gekostet hat, geht jetzt schnell und einfach: Reisefloh berechnet die Reisekosten und füllt das offizielle NRW-Formular aus. Drucken Sie es oder laden Sie es als Excel-Datei herunter.",
  },
  {
    title: "Den Kurs mehrfach abrechnen",
    icon: CheckCheck,
    description: "Sie können im selben Durchgang weitere Besuche abrechnen, ohne den Kurs neu anzulegen. Bereits abgerechnete Besuche bleiben markiert; offene erkennen Sie auf einen Blick.",
  },
  {
    title: "Als Nächstes: direkt zum UB navigieren",
    icon: Navigation,
    description: "Sehen Sie Ihre nächsten geplanten UBs auf einen Blick. Mit „Route“ öffnen Sie Google Maps für den Weg zur Schule – ohne die Adresse erneut suchen zu müssen.",
  },
  {
    title: "Besuche vorausplanen",
    icon: CalendarClock,
    description: "Lassen Sie offene Besuche vorschlagen und prüfen Sie den Plan, bevor Sie ihn speichern.",
  },
  {
    title: "Ihre Daten bleiben bei Ihnen",
    icon: ShieldCheck,
    description: "Ihre persönlichen Daten liegen in diesem Browser. Mit einer Sicherung können Sie sie auf ein anderes Gerät übertragen.",
  },
  {
    title: "Auch offline nutzbar",
    icon: Wifi,
    description: "Wenn Sie Reisefloh als App installiert und einmal online geöffnet haben, können Sie gespeicherte Daten offline nutzen. Neue Entfernungen benötigen Internet; alternativ tragen Sie die Kilometer selbst ein.",
  },
];

const screenshots = [
  {
    src: "/about/durchgang.png",
    mobileSrc: "/about/durchgang-mobil.png",
    title: "Durchgang",
    alt: "Beispiel-Durchgang mit anstehenden Besuchen, Route-Buttons und drei Lehramtsanwärtern",
    caption: "Ihr Durchgang auf einen Blick: anstehende Besuche mit direktem Weg zur Navigation sowie Personen und Schulen.",
  },
  {
    src: "/about/abrechnung.png",
    mobileSrc: "/about/abrechnung-mobil.png",
    title: "Abrechnung",
    alt: "Beispiel-Abrechnung mit berechneten Entfernungen und Reisekosten im NRW-Formular",
    caption: "Die fertige Abrechnung mit berechneten Kilometern und Kosten.",
  },
];

export function AboutContent() {
  return (
    <div className="mx-auto grid max-w-3xl gap-8">
      <div className="grid gap-2">
        <h1 className="text-2xl font-semibold">Was kann Reisefloh?</h1>
        <p className="text-muted-foreground">
          Der kurze Überblick. Konkrete Bedienschritte finden Sie in der{" "}
          <Link href="/hilfe" className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-2">
            <CircleHelp className="size-4" aria-hidden />Hilfe
          </Link>.
        </p>
      </div>
      <AboutApp title="In drei Schritten zur Abrechnung" />
      <section className="grid gap-4" aria-labelledby="screens-heading">
        <h2 id="screens-heading" className="text-xl font-semibold">So sieht es aus</h2>
        <p className="text-sm text-muted-foreground">Die Bilder zeigen erfundene Beispieldaten.</p>
        <div className="grid gap-4">
          {screenshots.map((shot) => (
            <figure key={shot.src} className="grid gap-2">
              <picture>
                <source media="(max-width: 767px)" srcSet={shot.mobileSrc} />
                <img src={shot.src} alt={shot.alt} width={1200} height={800} className="mx-auto h-auto w-full max-w-sm rounded-lg border md:max-w-none" />
              </picture>
              <figcaption className="text-sm text-muted-foreground"><strong className="font-medium text-foreground">{shot.title}:</strong> {shot.caption}</figcaption>
            </figure>
          ))}
        </div>
      </section>
      <section className="grid gap-4" aria-labelledby="benefits-heading">
        <h2 id="benefits-heading" className="text-xl font-semibold">Ihre Vorteile</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {benefits.map(({ icon: Icon, ...benefit }) => (
            <article key={benefit.title} className="grid content-start gap-1 rounded-lg border p-4">
              <h3 className="flex items-center gap-2 font-medium">
                <Icon className="size-5 shrink-0 text-primary" aria-hidden />
                {benefit.title}
              </h3>
              <p className="text-sm text-muted-foreground">{benefit.description}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
