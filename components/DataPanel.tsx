"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Download, FileJson, Send, Smartphone, Trash2, Upload } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EXPORT_DEPTHS, exportAll, importAll, resetToVanilla, type ExportDepth } from "@/lib/backup/backup";
import { applyTheme } from "@/components/ThemePicker";
import { ReceiveDialog, SendDialog } from "@/components/SyncDialogs";

export function DataPanel() {
  const router = useRouter();
  const file = useRef<HTMLInputElement>(null);
  const [confirm, setConfirm] = useState(false);
  const [send, setSend] = useState(false);
  const [receive, setReceive] = useState(false);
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
      <Card>
        <CardHeader>
          <CardTitle>Umfang</CardTitle>
          <CardDescription>Gilt für „Datei speichern“ und „Senden“.</CardDescription>
        </CardHeader>
        <CardContent>
          <fieldset className="grid gap-2">
            <legend className="sr-only">Umfang</legend>
            {(Object.keys(EXPORT_DEPTHS) as ExportDepth[]).map((key) => (
              <label key={key} className="flex items-start gap-2 text-sm">
                <input type="radio" name="export-depth" className="mt-1" checked={depth === key} onChange={() => setDepth(key)} />
                <span><span className="font-medium">{EXPORT_DEPTHS[key].label}</span> <span className="text-muted-foreground">– {EXPORT_DEPTHS[key].hint}</span></span>
              </label>
            ))}
          </fieldset>
        </CardContent>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><FileJson className="size-5" aria-hidden />Sicherungsdatei</CardTitle>
            <CardDescription>Als Datei sichern oder wiederherstellen.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button onClick={doExport}><Download aria-hidden />Datei speichern</Button>
            <Button variant="outline" onClick={() => file.current?.click()}><Upload aria-hidden />Datei laden</Button>
            <input ref={file} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && doImport(e.target.files[0])} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Smartphone className="size-5" aria-hidden />Anderes Gerät</CardTitle>
            <CardDescription>Direkt per WLAN übertragen, per Code oder QR.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button onClick={() => setSend(true)}><Send aria-hidden />Senden</Button>
            <Button variant="outline" onClick={() => setReceive(true)}><Download aria-hidden />Empfangen</Button>
          </CardContent>
        </Card>
      </div>
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive"><Trash2 className="size-5" aria-hidden />Zurücksetzen</CardTitle>
          <CardDescription>Entfernt alle Daten und Einstellungen von diesem Gerät.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" onClick={() => setConfirm(true)}><Trash2 aria-hidden />Auf Werkszustand zurücksetzen</Button>
        </CardContent>
      </Card>
      <SendDialog open={send} onOpenChange={setSend} depth={depth} />
      <ReceiveDialog open={receive} onOpenChange={setReceive} onImported={() => router.refresh()} />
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
