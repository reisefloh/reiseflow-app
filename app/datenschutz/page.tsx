import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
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
        <h2 className="font-medium">Über Reisefloh</h2>
        <p>Reisefloh ist eine kostenlose Web-App für Fachleiterinnen und Fachleiter in NRW, mit der Reisekosten für Unterrichtsbesuche berechnet und das offizielle Abrechnungsformular ausgefüllt werden. Startseite: <Link className="underline" href="/">reisefloh.nrw</Link>. Diese Erklärung beschreibt, welche Daten Reisefloh verarbeitet, wofür, wie lange und welche Rechte Sie haben.</p>
      </section>

      <section className="grid gap-1">
        <h2 className="font-medium">Überblick: Welche Daten wir verarbeiten</h2>
        <ul className="list-disc pl-5">
          <li>Eingaben in der App (Profil, Durchgang, Lehramtsanwärter, Schulen, Besuche): nur lokal in Ihrem Browser, Zweck: Reisekostenabrechnung.</li>
          <li>Optional Google Kalender (nur lesend): Termine zur Übernahme als Besuche, verarbeitet nur im Browser.</li>
          <li>Start- und Zieladressen für die Entfernungsberechnung: Übermittlung an OpenRouteService auf Ihre Anforderung.</li>
          <li>Technische Verbindungsdaten (Server-Logs): Betrieb und Sicherheit der Seite.</li>
          <li>Optionale Support-Anfragen: Nachricht, freiwillige E-Mail-Adresse, Anhang.</li>
        </ul>
        <p>Rechtsgrundlagen: Art. 6 Abs. 1 lit. b DSGVO (Bereitstellung der von Ihnen angeforderten Funktionen), lit. f (Betrieb und Sicherheit) und lit. a (Einwilligung bei der optionalen Google-Anmeldung, jederzeit widerrufbar). Es findet kein Verkauf von Daten, keine Werbung und kein Tracking zu Werbezwecken statt.</p>
      </section>

      <section className="grid gap-1">
        <h2 className="font-medium">Verantwortlicher</h2>
        <Suspense fallback={null}><Controller /></Suspense>
      </section>

      <section className="grid gap-1">
        <h2 className="font-medium">Ihre Daten bleiben auf Ihrem Gerät</h2>
        <p>Profil, Durchgang, Lehramtsanwärter (Namen, Schulen, Adressen), Besuche und Einstellungen speichert Reisefloh ausschließlich im Browser Ihres Geräts (IndexedDB und Local Storage). Es gibt kein Benutzerkonto und keine serverseitige Speicherung dieser Daten. Die Angaben zu Lehramtsanwärtern sind personenbezogene Daten Dritter. Sie sind als Fachleiterin oder Fachleiter dafür verantwortlich, dass Sie diese Daten dienstlich verarbeiten dürfen. Exportierte Sicherungsdateien enthalten diese Daten unverschlüsselt, bewahren Sie sie entsprechend auf. Wenn Sie die Browserdaten löschen oder in den Einstellungen zurücksetzen, sind sie weg.</p>
      </section>

      <section className="grid gap-1">
        <h2 className="font-medium">Support-Anfragen (optional)</h2>
        <p>Reisefloh funktioniert ohne Konto und ohne Übermittlung Ihrer App-Daten. Unabhängig davon können Sie uns optional eine Rückmeldung senden (z. B. Fehler, Frage oder Wunsch). Nur dann speichern wir Kategorie, Nachricht, eine freiwillig angegebene E-Mail-Adresse und einen eventuellen Anhang für die Dauer der Bearbeitung auf dem Server. Daten aus der App (Profil, Durchgang, Lehramtsanwärter, Besuche) werden dabei nicht übertragen; bitte senden Sie auch keine Namen oder Adressen von Lehramtsanwärtern mit. Ein Anhang ist über einen zufälligen Download-Link höchstens 30 Tage abrufbar. Geben Sie den Link nur an vertrauenswürdige Personen weiter. Nach der Bearbeitung bzw. gemäß der Aufbewahrungsregelung werden die Daten gelöscht. Eine Veröffentlichung oder Weitergabe an Dritte findet nicht statt.</p>
      </section>

      <section className="grid gap-1">
        <h2 className="font-medium">Server-Logdaten</h2>
        <p>Beim Aufruf der Seite verarbeitet der Server technisch notwendige Verbindungsdaten (z. B. IP-Adresse, Zeitpunkt, aufgerufene Adresse), um die Seite auszuliefern und den Betrieb zu sichern (Art. 6 Abs. 1 lit. f DSGVO). Die Seite wird über einen Server bei Hetzner (Deutschland) betrieben und über einen Cloudflare-Tunnel erreichbar gemacht. Cloudflare verarbeitet dabei den Datenverkehr als Auftragsverarbeiter.</p>
      </section>

      <section className="grid gap-1">
        <h2 className="font-medium">Entfernungsberechnung</h2>
        <p>Für die Berechnung der Strecken werden Start- und Zieladressen über den Server an den Routendienst OpenRouteService (HeiGIT, Heidelberg) übermittelt. Es werden nur die Adressen und keine Namen übertragen. Ob Start oder Ziel eine private Adresse ist (z. B. Ihr Wohnort als Abfahrtsort), entscheiden Sie selbst. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b bzw. f DSGVO, die Berechnung erfolgt auf Ihre Anforderung.</p>
      </section>

      <section className="grid gap-2">
        <h2 className="font-medium">Google Kalender (optional)</h2>
        <p>Die Verbindung zu Google Kalender ist freiwillig. Der Import von .ics-Dateien funktioniert ohne Google. Wenn Sie „Google Kalender“ verwenden, wird das Anmeldeskript von Google (accounts.google.com) geladen und Ihre IP-Adresse an Google übertragen.</p>
        <p className="font-medium">Welche Google-Daten wir abrufen</p>
        <ul className="list-disc pl-5">
          <li>Liste Ihrer Kalender (Name und Kennung), Berechtigung <code>calendar.calendarlist.readonly</code>.</li>
          <li>Termine Ihrer Kalender im gewählten Abrechnungszeitraum (Titel, Beschreibung, Ort, Datum und Uhrzeit), Berechtigung <code>calendar.events.readonly</code>.</li>
          <li>Es gibt ausschließlich Leserechte. Reisefloh kann keine Kalendereinträge anlegen, ändern oder löschen.</li>
        </ul>
        <p className="font-medium">Wofür wir die Daten verwenden</p>
        <p>Nur dafür, Ihnen Unterrichtsbesuche vorzuschlagen, die Sie anschließend für Ihre Reisekostenabrechnung übernehmen können. Die Auswertung geschieht im Browser auf Ihrem Gerät.</p>
        <p className="font-medium">Speicherung, Weitergabe und Löschung</p>
        <ul className="list-disc pl-5">
          <li>Die Kalenderdaten werden direkt von Google in Ihren Browser geladen. Sie werden <strong>nicht an unseren Server gesendet</strong> und dort nicht gespeichert.</li>
          <li>Das Zugriffstoken liegt nur im Arbeitsspeicher und verfällt beim Schließen oder Neuladen der Seite.</li>
          <li>Nur die Termine, die Sie ausdrücklich als Besuche übernehmen, werden lokal in Ihrem Browser gespeichert. Sie können sie jederzeit in den Einstellungen löschen („Auf Werkszustand zurücksetzen“).</li>
          <li>Wir geben Google-Nutzerdaten nicht an Dritte weiter, verkaufen sie nicht und nutzen sie nicht für Werbung. Menschen lesen diese Daten nicht, und wir verwenden sie nicht zum Training von KI- oder Machine-Learning-Modellen.</li>
        </ul>
        <p className="font-medium">Einhaltung der Google-Richtlinien</p>
        <p>Die Nutzung und Weitergabe von Informationen, die wir von Google-APIs erhalten, entspricht der{" "}
          <a className="underline" href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">Google API Services User Data Policy</a>, einschließlich der Anforderungen zur eingeschränkten Nutzung (Limited Use).</p>
        <p>Sie können den Zugriff jederzeit unter{" "}
          <a className="underline" href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">myaccount.google.com/permissions</a> widerrufen.</p>
      </section>

      <section className="grid gap-1">
        <h2 className="font-medium">Speicherdauer und Löschung</h2>
        <ul className="list-disc pl-5">
          <li>App-Daten (Profil, Durchgang, Lehramtsanwärter, Besuche): bleiben im Browser, bis Sie sie in den Einstellungen löschen („Auf Werkszustand zurücksetzen“) oder die Browserdaten entfernen.</li>
          <li>Google-Kalenderdaten: werden nicht gespeichert. Das Zugriffstoken liegt nur im Arbeitsspeicher und verfällt beim Schließen oder Neuladen der Seite. Übernommene Besuche gelten als App-Daten (siehe oben).</li>
          <li>Support-Anfragen: bis zur Bearbeitung, Anhänge höchstens 30 Tage.</li>
          <li>Server-Logdaten: nur kurzzeitig und nur für Betrieb und Sicherheit.</li>
        </ul>
        <p>Sie können Ihre Daten jederzeit selbst löschen. Zur Löschung von Support-Anfragen schreiben Sie an die oben genannte E-Mail-Adresse.</p>
      </section>

      <section className="grid gap-1">
        <h2 className="font-medium">Sicherheit und Drittländer</h2>
        <p>Die Übertragung erfolgt verschlüsselt über HTTPS. Da App-Daten und Google-Kalenderdaten Ihr Gerät nicht verlassen, gibt es keine serverseitige Datenbank mit diesen Daten. Google (USA) und Cloudflare können Daten in Drittländern verarbeiten; dies geschieht auf Grundlage der EU-Standardvertragsklauseln bzw. des EU-US Data Privacy Framework.</p>
      </section>

      <section className="grid gap-1">
        <h2 className="font-medium">Keine KI-Nutzung, keine Weitergabe</h2>
        <p>Reisefloh nutzt Google-Nutzerdaten ausschließlich für die oben beschriebene Terminübernahme. Wir erzeugen, bearbeiten oder verbreiten damit keine Bilder, Videos oder sonstigen Inhalte, insbesondere keine KI-generierten nicht einvernehmlichen intimen Darstellungen (AI NCII). Google-Daten dienen nicht dem Training von KI- oder Machine-Learning-Modellen, werden nicht verkauft und nicht an Dritte weitergegeben.</p>
      </section>

      <section className="grid gap-1">
        <h2 className="font-medium">Kinder</h2>
        <p>Reisefloh richtet sich an Fachleiterinnen und Fachleiter und nicht an Kinder.</p>
      </section>

      <section className="grid gap-1">
        <h2 className="font-medium">Ihre Rechte</h2>
        <p>Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch sowie das Recht auf Beschwerde bei einer Datenschutzaufsichtsbehörde. Eine erteilte Einwilligung (Google Kalender) können Sie jederzeit mit Wirkung für die Zukunft widerrufen. Für Anfragen nutzen Sie die oben genannte E-Mail-Adresse.</p>
      </section>

      <section className="grid gap-1">
        <h2 className="font-medium">Änderungen dieser Erklärung</h2>
        <p>Wir passen diese Erklärung an, wenn sich die Funktionen von Reisefloh oder die Rechtslage ändern. Es gilt die jeweils hier veröffentlichte Fassung. Stand: Dezember 2026.</p>
      </section>
    </article>
  );
}
