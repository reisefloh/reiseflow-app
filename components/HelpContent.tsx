"use client";

import { useState } from "react";
import {
  BadgeHelp,
  Calculator,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CheckCheck,
  ClipboardList,
  FileCheck2,
  FileQuestion,
  LockKeyhole,
  Settings,
  ShieldCheck,
  Users,
  Wifi,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RequestDialog } from "@/components/RequestDialog";

const guides = [
  {
    title: "Einrichtung",
    icon: Settings,
    steps: [
      "Wählen Sie „Los geht’s“ und geben Sie Ihre persönlichen Daten und Ihre Bankverbindung ein.",
      "Legen Sie Ihre Startorte fest und wählen Sie den Zeitraum Ihres Durchgangs.",
      "Schließen Sie die Einrichtung mit „Durchgang anlegen und loslegen“ ab.",
    ],
  },
  {
    title: "Durchgänge und Lehramtsanwärter(innen)",
    icon: Users,
    steps: [
      "Öffnen Sie „Durchgang“ und fügen Sie Ihre Lehramtsanwärter(innen) mit ihren Schulen hinzu.",
      "Für einen weiteren Durchgang wählen Sie „Neuen Durchgang starten“. Der bisherige Durchgang wird archiviert; der neue beginnt ohne Lehramtsanwärter(innen).",
      "Über „Durchgang bearbeiten“ können Sie unter anderem den Zeitraum und die geplante Anzahl der Besuche ändern.",
    ],
  },
  {
    title: "Besuche eintragen",
    icon: CalendarCheck,
    steps: [
      "Wählen Sie im Durchgang bei der gewünschten Person „Besuch“.",
      "Geben Sie Datum und Zeiten ein und wählen Sie den Abfahrtsort. Ergänzen Sie bei Bedarf Fahrzeug und weitere Kosten.",
      "Lassen Sie die Entfernung berechnen oder tragen Sie die Kilometer selbst ein. Speichern Sie anschließend den Besuch.",
    ],
  },
  {
    title: "Kalenderimport",
    icon: CalendarDays,
    steps: [
      "Wählen Sie im Durchgang „Kalendertermine importieren“. Bei einem leeren Durchgang ist der Import direkt verfügbar; wenn bereits Personen, aber noch keine Besuche angelegt sind, wählen Sie zuerst „Alle angelegt, weiter“.",
      "Wählen Sie eine .ics-Datei, eine HTTPS-Kalender-URL oder Google Kalender, wenn der Zugriff dafür eingerichtet wurde. Andernfalls nutzen Sie eine .ics-Datei.",
      "Prüfen Sie die erkannten Personen und Termine. Neue Personen können Sie beim Import mit ihrer Schule anlegen. Ergänzen Sie die benötigten Angaben und wählen Sie bei Bedarf „Abfahrtszeiten berechnen“. Wählen Sie anschließend die gewünschten Termine aus.",
      "Übernehmen Sie die geprüften Besuche; sie stehen automatisch zur Abrechnung bereit. Dort prüfen und exportieren Sie die Abrechnung.",
    ],
  },
  {
    title: "Abrechnung",
    icon: ClipboardList,
    steps: [
      "Öffnen Sie „Abrechnung“ und wählen Sie gegebenenfalls den gewünschten Durchgang.",
      "Prüfen Sie noch einmal die Angaben. Drucken Sie die Abrechnung oder laden Sie sie als Excel-Datei herunter.",
      "Markieren Sie die Besuche anschließend als abgerechnet. Unter „Bereits abgerechnet“ können Sie die Markierung rückgängig machen.",
    ],
  },
];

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

const questions = [
    {
      question: "Warum erscheint mein Besuch nicht in der Abrechnung?",
      icon: FileQuestion,
      answer: "Die Abrechnung zeigt durchgeführte, noch nicht abgerechnete Besuche des gewählten Durchgangs. Geplante Besuche zählen, sobald ihr Termin vorbei ist. Bereits abgerechnete Besuche finden Sie unter „Bereits abgerechnet“.",
    },
    {
      question: "Warum kann ich nicht drucken oder die Excel-Datei herunterladen?",
      icon: FileQuestion,
      answer: "Für alle angezeigten Besuche müssen Kilometer eingetragen sein. Ergänzen Sie fehlende Angaben über die in der Abrechnung verlinkten Besuche.",
    },
    {
      question: "Wie sichere ich meine Daten oder übertrage sie auf ein anderes Gerät?",
      icon: LockKeyhole,
    answer: "Wählen Sie unter „Einstellungen“ im Bereich „Daten“ den gewünschten Umfang und dann „Datei speichern“. Laden Sie die Sicherungsdatei auf dem anderen Gerät beim Start der Einrichtung oder unter „Einstellungen“ mit „Datei laden“. Alternativ direkt per WLAN: „Senden“ und auf dem anderen Gerät „Empfangen“ (oder den QR-Code scannen) mit dem angezeigten Code. Die Daten gehen dabei direkt zwischen den Geräten; klappt das im Netzwerk nicht, nutzen Sie die Sicherungsdatei. Die Datei enthält persönliche Daten und sollte sicher aufbewahrt werden.",
  },
    {
      question: "Was kann ich ohne Internet tun?",
      icon: Wifi,
    answer: "Wenn Sie Reisefloh als App installiert und einmal online geöffnet haben, können Sie gespeicherte Daten auch offline nutzen. Für eine neue Entfernungsberechnung benötigen Sie Internet; Sie können Kilometer stattdessen selbst eintragen. Der Import einer .ics-Datei benötigt keine Google-Anmeldung.",
    },
    {
      question: "Was kann ich tun, wenn mein Kalender nicht geladen wird?",
      icon: CalendarDays,
    answer: "Prüfen Sie die gewählte Quelle und Ihre Internetverbindung. Falls eine Kalender-URL im Browser blockiert wird oder Google Kalender nicht verfügbar ist, exportieren Sie Ihren Kalender als .ics-Datei und importieren Sie diese.",
    },
];

function matches(query: string, text: string) {
  const terms = query.toLocaleLowerCase("de-DE").trim().split(/\s+/).filter(Boolean);
  const content = text.toLocaleLowerCase("de-DE");
  return terms.every((term) => content.includes(term));
}

export function HelpContent() {
  const [query, setQuery] = useState("");
  const visibleBenefits = benefits.filter((benefit) => matches(query, `${benefit.title} ${benefit.description}`));
  const visibleGuides = guides.filter((guide) => matches(query, [guide.title, ...guide.steps].join(" ")));
  const visibleQuestions = questions.filter((item) => matches(query, `${item.question} ${item.answer}`));
  const resultCount = visibleBenefits.length + visibleGuides.length + visibleQuestions.length;

  return (
    <div className="mx-auto grid max-w-3xl gap-8">
      <div className="grid gap-2">
        <h1 className="text-2xl font-semibold">Hilfe</h1>
        <p className="text-muted-foreground">Kurze Anleitungen und Antworten zur Bedienung von Reisefloh.</p>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="help-search">Hilfe durchsuchen</Label>
        <Input id="help-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Zum Beispiel: Kalender oder Abrechnung" />
      </div>
      <p className="text-sm text-muted-foreground" role="status">
        {resultCount === 0 ? "Keine passenden Ergebnisse. Versuchen Sie einen anderen Suchbegriff." : `${resultCount} Themen gefunden.`}
      </p>
      {visibleBenefits.length > 0 && (
        <section className="grid gap-4" aria-labelledby="benefits-heading">
          <h2 id="benefits-heading" className="text-xl font-semibold">Ihre Vorteile</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {visibleBenefits.map(({ icon: Icon, ...benefit }) => (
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
      )}
      {visibleGuides.length > 0 && (
        <section className="grid gap-4" aria-labelledby="guides-heading">
          <h2 id="guides-heading" className="text-xl font-semibold">Anleitungen</h2>
          {visibleGuides.map(({ icon: Icon, ...guide }) => (
            <article key={guide.title} className="grid gap-2 rounded-lg border p-4">
              <h3 className="flex items-center gap-2 font-medium">
                <Icon className="size-5 shrink-0 text-primary" aria-hidden />
                {guide.title}
              </h3>
              <ol className="list-decimal space-y-1 pl-5 text-sm">
                {guide.steps.map((step) => <li key={step}>{step}</li>)}
              </ol>
            </article>
          ))}
        </section>
      )}
      {visibleQuestions.length > 0 && (
        <section className="grid gap-4" aria-labelledby="questions-heading">
          <h2 id="questions-heading" className="flex items-center gap-2 text-xl font-semibold">
            <BadgeHelp className="size-5 text-primary" aria-hidden />
            Häufige Fragen
          </h2>
          {visibleQuestions.map(({ icon: Icon, ...item }) => (
            <details key={item.question} className="rounded-lg border p-4 text-sm">
              <summary className="flex cursor-pointer items-center gap-2 font-medium">
                <Icon className="size-4 shrink-0 text-primary" aria-hidden />
                {item.question}
              </summary>
              <p className="mt-2">{item.answer}</p>
            </details>
          ))}
        </section>
      )}
      <section className="grid justify-items-start gap-2" aria-labelledby="request-heading">
        <h2 id="request-heading" className="text-xl font-semibold">Anfrage senden</h2>
        <p className="text-sm text-muted-foreground">Sie haben eine Frage, einen Hinweis oder möchten die Abrechnungs-Excel Ihres ZfsL hochladen?</p>
        <div className="flex flex-wrap gap-2">
          <RequestDialog defaultType="template-request" label="Abrechnungs-Excel für mein ZfsL hochladen" />
          <RequestDialog />
        </div>
      </section>
    </div>
  );
}
