import { WizardShell } from "@/components/wizard/WizardShell";

export default function EinrichtungPage() {
  return (
    <div className="grid gap-4">
      <h1 className="text-2xl font-semibold">Willkommen – kurze Einrichtung</h1>
      <WizardShell />
    </div>
  );
}
