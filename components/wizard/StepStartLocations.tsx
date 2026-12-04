"use client";

import { StartLocationsEditor } from "./StartLocationsEditor";
import { Button } from "@/components/ui/button";
import type { StepProps } from "./WizardShell";
import { getProfile } from "@/lib/db/profile";

export function StepStartLocations({ onDone, onBack }: StepProps) {
  return (
    <div className="grid gap-5">
      <StartLocationsEditor />
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={onBack}>Zurück</Button>
        <Button type="button" onClick={async () => onDone(await getProfile())}>Vorbereitungsdienst anlegen und loslegen</Button>
      </div>
    </div>
  );
}
