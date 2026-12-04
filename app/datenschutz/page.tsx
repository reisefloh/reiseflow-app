import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { getOperator } from "@/lib/legal";

export const metadata: Metadata = { title: "Datenschutz – Reisefloh" };

async function Controller() {
  await connection();
  const operator = getOperator();
  return operator.complete ? (
    <>
      <p>{operator.name}, {operator.address.join(", ")}</p>
      <p>E-Mail: <a className="underline" href={`mailto:${operator.email}`}>{operator.email}</a></p>
    </>
  ) : <p className="text-destructive">Angaben fehlen: siehe Impressum.</p>;
}

export default function DatenschutzPage() {
  return (
    <article className="grid max-w-2xl gap-5 text-sm">
      <h1 className="text-2xl font-semibold">Datenschutzerklärung</h1>

      <section className="grid gap-1">
        <h2 className="font-medium">Verantwortlicher</h2>
        <Suspense fallback={null}><Controller /></Suspense>
      </section>

      <section className="grid gap-1">
        <h2 className="font-medium">Ihre Daten bleiben auf Ihrem Gerät</h2>
        <p>Profil, Zyklen, Schüler, Besuche und Einstellungen speichert Reisefloh ausschließlich im Browser Ihres Geräts (IndexedDB und Local Storage). Es gibt kein Benutzerkonto und keine serverseitige Speicherung dieser Daten. Wenn Sie die Browserdaten löschen oder in den Einstellungen zurücksetzen, sind sie weg.</p>
      </section>

      <section className="grid gap-1">
        <h2 className="font-medium">Server-Logdaten</h2>
        <p>Beim Aufruf der Seite verarbeitet der Server technisch notwendige Verbindungsdaten (z. B. IP-Adresse, Zeitpunkt, aufgerufene Adresse), um die Seite auszuliefern und den Betrieb zu sichern (Art. 6 Abs. 1 lit. f DSGVO). Die Seite wird über einen Server bei Hetzner (Deutschland) betrieben und über einen Cloudflare-Tunnel erreichbar gemacht. Cloudflare verarbeitet dabei den Datenverkehr als Auftragsverarbeiter.</p>
      </section>

      <section className="grid gap-1">
        <h2 className="font-medium">Entfernungsberechnung</h2>
        <p>Für die Berechnung der Strecken werden Start- und Zieladressen über den Server an den Routendienst OpenRouteService (HeiGIT, Heidelberg) übermittelt. Es werden nur die Adressen und keine Namen übertragen. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b bzw. f DSGVO, die Berechnung erfolgt auf Ihre Anforderung.</p>
      </section>

      <section className="grid gap-1">
        <h2 className="font-medium">Google Kalender (optional)</h2>
        <p>Nur wenn Sie „Google Kalender“ verwenden, wird das Anmeldeskript von Google (accounts.google.com) geladen und Ihre IP-Adresse an Google übertragen. Nach Ihrer Einwilligung liest Reisefloh Ihre Kalendertermine mit reinen Leserechten direkt aus Ihrem Browser. Das Zugriffstoken bleibt im Arbeitsspeicher, die Termine werden nicht an unseren Server gesendet. Sie können den Zugriff jederzeit in Ihrem Google-Konto widerrufen. Der Import von .ics-Dateien funktioniert ohne Google.</p>
      </section>

      <section className="grid gap-1">
        <h2 className="font-medium">Ihre Rechte</h2>
        <p>Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch sowie das Recht auf Beschwerde bei einer Datenschutzaufsichtsbehörde.</p>
      </section>
    </article>
  );
}
