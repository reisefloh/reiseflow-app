"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { importAll } from "@/lib/backup/backup";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FileJson, History, Lock, Smartphone } from "lucide-react";
import { Logo } from "@/components/Logo";
import { ReceiveDialog } from "@/components/SyncDialogs";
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
  const [started, setStarted] = useState(false);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [profile, setProfile] = useState<TeacherProfile | null>(null);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    getProfile().then(setProfile);
  }, []);

  if (!profile) return <p>Lädt …</p>;
  const { title, Component } = STEPS[step];

  async function afterImport() {
    const next = await getProfile();
    if (next.setupComplete) router.replace("/zyklus");
    else {
      setProfile(next);
      setStarted(true);
    }
  }

  async function restore(f: File) {
    try {
      await importAll(await f.text());
      toast.success("Sicherung wiederhergestellt.");
      await afterImport();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Wiederherstellen fehlgeschlagen.");
    }
  }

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
        <div data-welcome className="grid justify-items-center gap-6 rounded-2xl bg-gradient-to-b from-primary/10 to-transparent px-4 py-8 text-center sm:py-10">
          <Logo plain className="h-12 w-auto text-primary" />
          <h1 className="grid max-w-full gap-3 text-[clamp(2rem,10vw,3rem)] font-extrabold leading-none tracking-tight sm:text-7xl">
            <span className="animate-in fade-in slide-in-from-bottom-3 duration-500 motion-reduce:animate-none">Reisefloh</span>
            <span className="justify-self-center rounded-sm bg-gradient-to-b from-transparent from-60% to-yellow-300 to-60% px-2 text-foreground animate-in fade-in slide-in-from-bottom-3 duration-500 [animation-delay:150ms] fill-mode-backwards motion-reduce:animate-none dark:to-yellow-400/80">rechnet ab</span>
            <span className="mt-2 text-lg font-semibold tracking-[0.14em] text-primary uppercase animate-in fade-in duration-500 [animation-delay:350ms] fill-mode-backwards motion-reduce:animate-none sm:text-2xl">für Fachleiter</span>
          </h1>
          <Button size="lg" className="w-full sm:w-auto sm:px-10" onClick={() => setStarted(true)}>Los geht’s</Button>
          <input ref={file} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])} />
          <button type="button" className="-mt-3 flex min-h-11 items-center gap-1.5 text-sm underline underline-offset-2 text-muted-foreground hover:text-foreground" onClick={() => setRestoreOpen(true)}><History className="size-4" aria-hidden />Bereits Daten? Wiederherstellen</button>
          <Dialog open={restoreOpen} onOpenChange={setRestoreOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Daten wiederherstellen</DialogTitle>
              </DialogHeader>
              <div className="grid gap-2">
                <Button variant="outline" onClick={() => { setRestoreOpen(false); file.current?.click(); }}><FileJson aria-hidden />Aus Sicherungsdatei</Button>
                <Button variant="outline" onClick={() => { setRestoreOpen(false); setReceiveOpen(true); }}><Smartphone aria-hidden />Von anderem Gerät (WLAN)</Button>
              </div>
            </DialogContent>
          </Dialog>
          <ReceiveDialog open={receiveOpen} onOpenChange={setReceiveOpen} onImported={afterImport} />
          <p className="flex flex-wrap items-center justify-center gap-x-2 text-sm text-muted-foreground">
            <Lock className="size-4 shrink-0" aria-hidden />
            <span>Ihre Daten bleiben nur auf Ihrem Gerät.</span>
            <button type="button" className="min-h-11 underline underline-offset-2 hover:text-foreground" onClick={() => setPrivacyOpen(true)}>Mehr erfahren</button>
          </p>
          <Dialog open={privacyOpen} onOpenChange={setPrivacyOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Datenschutz</DialogTitle>
              </DialogHeader>
              <ul className="list-disc space-y-2 pl-6 text-sm text-muted-foreground">
                <li>Kein Konto, keine Anmeldung, keine Speicherung auf einem Server.</li>
                <li>Name, Bankverbindung, Lehramtsanwärter(innen) und Besuche liegen nur in diesem Browser.</li>
                <li>Für die Entfernungsberechnung werden lediglich Adressen an einen Routendienst gesendet, keine Namen.</li>
                <li>Unter Einstellungen → Daten können Sie jederzeit eine Sicherung herunterladen oder alles löschen.</li>
              </ul>
            </DialogContent>
          </Dialog>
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
      <CardContent className="grid gap-5">
        {step === 0 && <ZfslSelect />}
        <Component key={step} skippable profile={profile} onDone={done} onBack={() => setStep(Math.max(0, step - 1))} />
      </CardContent>
    </Card>
      )}
    </div>
  );
}
