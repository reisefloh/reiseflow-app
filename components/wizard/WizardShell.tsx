"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Calculator, Printer, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { getProfile, saveProfile } from "@/lib/db/profile";
import { requestPersistentStorage } from "@/lib/db/persist";
import type { TeacherProfile } from "@/lib/db/types";
import { StepPersonal } from "./StepPersonal";
import { StepBank } from "./StepBank";
import { StepStartLocations } from "./StepStartLocations";

export interface StepProps {
  profile: TeacherProfile;
  onDone: (p: TeacherProfile) => void;
  onBack?: () => void;
  submitLabel?: string;
}

const STEPS = [
  { title: "Persönliche Daten", Component: StepPersonal },
  { title: "Bankverbindung", Component: StepBank },
  { title: "Startorte", Component: StepStartLocations },
];

const BENEFITS = [
  { icon: Calculator, title: "Entfernungen automatisch", text: "Kilometer pro Besuch werden berechnet." },
  { icon: Printer, title: "Druckfertiges Formular", text: "Abrechnung als Ausdruck oder Excel." },
  { icon: ShieldCheck, title: "Daten bleiben bei Ihnen", text: "Alles nur auf diesem Gerät gespeichert." },
];

export function WizardShell() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [started, setStarted] = useState(false);
  const [profile, setProfile] = useState<TeacherProfile | null>(null);

  useEffect(() => {
    getProfile().then(setProfile);
  }, []);

  if (!profile) return <p>Lädt …</p>;
  const { title, Component } = STEPS[step];

  async function done(p: TeacherProfile) {
    setProfile(p);
    if (step === STEPS.length - 1) {
      await saveProfile({ setupComplete: true });
      requestPersistentStorage();
      router.replace("/zyklus");
    } else setStep(step + 1);
  }

  return (
    <div className="mx-auto grid max-w-xl gap-4">
      {started && (
        <div className="flex items-center gap-2">
          <Logo plain className="h-6 w-auto text-primary" />
          <h1 className="text-lg font-semibold tracking-tight">Kurze Einrichtung</h1>
        </div>
      )}
      {!started ? (
        <div className="grid justify-items-center gap-8 rounded-2xl bg-gradient-to-b from-primary/10 to-transparent px-4 py-10 text-center sm:py-14">
          <Logo plain className="h-16 w-auto text-primary" />
          <div className="grid gap-3">
            <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">Reisekosten in Minuten statt Stunden</h1>
            <p className="mx-auto max-w-md text-balance text-muted-foreground">
              Tragen Sie Ihre Besuche ein. Reisefloh füllt die Reisekostenabrechnung für Fachleiter für Sie aus.
            </p>
          </div>
          <ul className="grid w-full gap-3 sm:grid-cols-3">
            {BENEFITS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="grid justify-items-center gap-2 rounded-xl border bg-card p-4 shadow-sm">
                <span className="grid size-10 place-items-center rounded-full bg-primary/10 text-primary">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="text-sm font-semibold">{title}</span>
                <span className="text-xs text-muted-foreground">{text}</span>
              </li>
            ))}
          </ul>
          <Button size="lg" className="w-full sm:w-auto sm:px-10" onClick={() => setStarted(true)}>Los geht’s</Button>
          <details className="text-left text-sm text-muted-foreground">
            <summary className="w-fit cursor-pointer py-1 hover:text-foreground">Mehr zum Datenschutz</summary>
            <ul className="mt-2 list-disc pl-6">
              <li>Kein Konto, keine Anmeldung, keine Speicherung auf einem Server.</li>
              <li>Name, Bankverbindung, Lehramtsanwärter(innen) und Besuche liegen nur in diesem Browser.</li>
              <li>Für die Entfernungsberechnung werden lediglich Adressen an einen Routendienst gesendet, keine Namen.</li>
              <li>Unter Einstellungen → Daten können Sie jederzeit eine Sicherung herunterladen oder alles löschen.</li>
            </ul>
          </details>
        </div>
      ) : (
    <Card>
      <CardHeader>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Schritt {step + 1} von {STEPS.length}
        </p>
        <div className="h-2 rounded bg-muted" role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={STEPS.length}>
          <div className="h-2 rounded bg-primary" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
        <CardTitle className="pt-2 text-xl">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <Component key={step} profile={profile} onDone={done} onBack={() => setStep(Math.max(0, step - 1))} />
      </CardContent>
    </Card>
      )}
    </div>
  );
}
