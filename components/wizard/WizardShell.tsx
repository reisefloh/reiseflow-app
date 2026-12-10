"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Logo } from "@/components/Logo";
import { getProfile, saveProfile } from "@/lib/db/profile";
import { requestPersistentStorage } from "@/lib/db/persist";
import type { TeacherProfile } from "@/lib/db/types";
import { StepPersonal } from "./StepPersonal";
import { StepBank } from "./StepBank";
import { StepStartLocations } from "./StepStartLocations";
import { StepCycle } from "./StepCycle";
import { ZfslSelect } from "./ZfslSelect";

export interface StepProps {
  profile: TeacherProfile;
  onDone: (p: TeacherProfile) => void;
  onBack?: () => void;
  submitLabel?: string;
  skippable?: boolean;
}

const STEPS = [
  { title: "Persönliche Daten", Component: StepPersonal },
  { title: "Bankverbindung", Component: StepBank },
  { title: "Startorte", Component: StepStartLocations },
  { title: "Durchgang", Component: StepCycle },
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
      <Link href="/" className="flex w-fit items-center gap-2" aria-label="Reisefloh Startseite">
        <Logo plain className="h-6 w-auto text-primary" />
        <h1 className="text-lg font-semibold tracking-tight">Kurze Einrichtung</h1>
      </Link>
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
      <CardContent className="grid gap-5">
        {step === 0 && <ZfslSelect />}
        <Component key={step} skippable profile={profile} onDone={done} onBack={() => setStep(Math.max(0, step - 1))} />
      </CardContent>
    </Card>
    </div>
  );
}
