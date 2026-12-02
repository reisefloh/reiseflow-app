"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ShieldCheck } from "lucide-react";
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

export function WizardShell() {
  const router = useRouter();
  const [step, setStep] = useState(0);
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
      <div className="flex items-center gap-2">
        <Logo plain className="h-6 w-auto text-primary" />
        <span className="text-lg font-semibold tracking-tight">Reisefloh</span>
      </div>
      {step === 0 && (
        <Alert>
          <ShieldCheck aria-hidden />
          <AlertTitle>Ihre Daten bleiben auf diesem Gerät</AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-4">
              <li>Kein Konto, keine Anmeldung, keine Speicherung auf einem Server.</li>
              <li>Name, Bankverbindung, Lehramtsanwärter(innen) und Besuche liegen nur in diesem Browser.</li>
              <li>Für die Entfernungsberechnung werden lediglich Adressen an einen Routendienst gesendet, keine Namen.</li>
              <li>Unter Einstellungen → Daten können Sie jederzeit eine Sicherung herunterladen oder alles löschen.</li>
            </ul>
          </AlertDescription>
        </Alert>
      )}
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
    </div>
  );
}
