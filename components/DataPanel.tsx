"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EXPORT_DEPTHS, exportAll, importAll, resetToVanilla, type ExportDepth } from "@/lib/backup/backup";
import { applyTheme } from "@/components/ThemePicker";

export function DataPanel() {
  const router = useRouter();
  const file = useRef<HTMLInputElement>(null);
  const [confirm, setConfirm] = useState(false);
  const [depth, setDepth] = useState<ExportDepth>("all");

  async function doExport() {
    const blob = new Blob([await exportAll(depth)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `reisekosten-sicherung${depth === "all" ? "" : `-${depth}`}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function doImport(f: File) {
    try {
      await importAll(await f.text());
      toast.success("Sicherung wiederhergestellt.");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Wiederherstellen fehlgeschlagen.");
    }
  }

  return (
    <div className="grid gap-4">
      <Alert>
        <AlertTitle>Ihre Daten liegen nur in diesem Browser</AlertTitle>
        <AlertDescription>
          Wenn Sie die Browserdaten löschen, sind alle Eingaben weg. Speichern Sie deshalb ab und zu eine Sicherung.
        </AlertDescription>
      </Alert>
      <fieldset className="grid gap-1.5">
        <legend className="mb-1 text-sm font-medium">Umfang der Sicherung</legend>
        {(Object.keys(EXPORT_DEPTHS) as ExportDepth[]).map((key) => (
          <label key={key} className="flex items-start gap-2 text-sm">
            <input type="radio" name="export-depth" className="mt-1" checked={depth === key} onChange={() => setDepth(key)} />
            <span><span className="font-medium">{EXPORT_DEPTHS[key].label}</span> <span className="text-muted-foreground">– {EXPORT_DEPTHS[key].hint}</span></span>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <Button onClick={doExport}>Sicherung speichern</Button>
        <Button variant="outline" onClick={() => file.current?.click()}>Sicherung laden</Button>
        <input ref={file} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && doImport(e.target.files[0])} />
        <Button variant="destructive" onClick={() => setConfirm(true)}>Auf Werkszustand zurücksetzen</Button>
      </div>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Wirklich alles zurücksetzen?</DialogTitle>
            <DialogDescription>Alle Daten und Einstellungen (Darstellung, Hinweise, Erkennungssignale) werden unwiderruflich von diesem Gerät entfernt. Die App startet danach wie neu.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(false)}>Abbrechen</Button>
            <Button
              variant="destructive"
              onClick={async () => {
                await resetToVanilla();
                applyTheme("light");
                setConfirm(false);
                router.replace("/einrichtung");
              }}
            >
              Ja, alles zurücksetzen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
