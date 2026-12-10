import Link from "next/link";
import { CalendarDays } from "lucide-react";

export function GoogleDataNotice() {
  return (
    <section className="grid gap-2 rounded-lg border p-4 text-sm" aria-labelledby="google-heading">
      <h2 id="google-heading" className="flex items-center gap-2 font-medium">
        <CalendarDays className="size-5 text-primary" aria-hidden />Verwendung von Google-Daten (optional)
      </h2>
      <p>
        Wenn Sie es wünschen, verbindet Reisefloh sich mit Ihrem Google Kalender und liest ausschließlich lesend Ihre Termine im gewählten Abrechnungszeitraum, um Unterrichtsbesuche zur Übernahme vorzuschlagen. Die Daten werden nur in Ihrem Browser verarbeitet, nicht an unseren Server gesendet, nicht weitergegeben und nicht für Werbung oder KI-Training genutzt. Reisefloh nutzt Google-APIs ausschließlich für diesen Zweck und erzeugt oder verbreitet keine Bilder oder sonstigen Inhalte, auch keine KI-generierten nicht einvernehmlichen intimen Darstellungen. Details in der{" "}
        <Link href="/datenschutz" className="underline">Datenschutzerklärung</Link>.
      </p>
    </section>
  );
}
