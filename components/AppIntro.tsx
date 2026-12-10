import Link from "next/link";
import { ArrowRight, CalendarDays, ShieldCheck } from "lucide-react";
import { AboutContent } from "@/components/AboutContent";

export function AppIntro({ cta = false }: { cta?: boolean }) {
  return (
    <div className="mx-auto grid max-w-3xl gap-8">
      <section className="grid gap-4">
        <h1 className="text-3xl font-semibold">Reisefloh</h1>
        <p className="text-lg">
          Reisefloh ist eine kostenlose Web-App für Fachleiterinnen und Fachleiter in NRW. Sie hilft, Reisekosten für Unterrichtsbesuche zu berechnen und das offizielle Abrechnungsformular auszufüllen.
        </p>
        {cta && (
          <div className="flex flex-wrap gap-3">
            <Link href="/einrichtung" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground">
              Jetzt starten<ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link href="/datenschutz" className="inline-flex min-h-11 items-center gap-2 rounded-full border px-5 text-sm font-medium">
              <ShieldCheck className="size-4" aria-hidden />Datenschutz
            </Link>
          </div>
        )}
      </section>
      <section className="grid gap-2 rounded-lg border p-4 text-sm" aria-labelledby="google-heading">
        <h2 id="google-heading" className="flex items-center gap-2 font-medium">
          <CalendarDays className="size-5 text-primary" aria-hidden />Verwendung von Google-Daten (optional)
        </h2>
        <p>
          Wenn Sie es wünschen, verbindet Reisefloh sich mit Ihrem Google Kalender und liest ausschließlich lesend Ihre Termine im gewählten Abrechnungszeitraum, um Unterrichtsbesuche zur Übernahme vorzuschlagen. Die Daten werden nur in Ihrem Browser verarbeitet, nicht an unseren Server gesendet, nicht weitergegeben und nicht für Werbung oder KI-Training genutzt. Details in der{" "}
          <Link href="/datenschutz" className="underline">Datenschutzerklärung</Link>.
        </p>
      </section>
      <AboutContent />
    </div>
  );
}
