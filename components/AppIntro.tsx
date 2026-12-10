import { AboutContent } from "@/components/AboutContent";
import { GoogleDataNotice } from "@/components/GoogleDataNotice";

export function AppIntro() {
  return (
    <div className="mx-auto grid max-w-3xl gap-8">
      <section className="grid gap-2">
        <h1 className="text-3xl font-semibold">Reisefloh</h1>
        <p className="text-lg">
          Reisefloh ist eine kostenlose Web-App für Fachleiterinnen und Fachleiter in NRW. Sie hilft, Reisekosten für Unterrichtsbesuche zu berechnen und das offizielle Abrechnungsformular auszufüllen.
        </p>
      </section>
      <AboutContent />
      <GoogleDataNotice />
    </div>
  );
}
