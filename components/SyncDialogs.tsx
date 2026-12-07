"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ScanLine, Smartphone } from "lucide-react";
import { QrScanner } from "@/components/QrScanner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { exportAll, importAll, type ExportDepth } from "@/lib/backup/backup";
import { newCode, normalizeCode } from "@/lib/sync/crypto";
import { receiveData, sendData, type Phase } from "@/lib/sync/rtc";

const phaseText: Record<Phase, string> = {
  waiting: "Warte auf das andere Gerät …",
  connecting: "Verbinde …",
  transferring: "Übertrage Daten …",
  done: "Fertig.",
};

function useAbort() {
  const ref = useRef<AbortController>(null);
  useEffect(() => () => ref.current?.abort(), []);
  return () => {
    ref.current?.abort();
    ref.current = new AbortController();
    return ref.current.signal;
  };
}

export function SendDialog({ open, onOpenChange, depth }: { open: boolean; onOpenChange: (o: boolean) => void; depth: ExportDepth }) {
  const [code, setCode] = useState("");
  const [phase, setPhase] = useState<Phase>("waiting");
  const [error, setError] = useState("");
  const [qr, setQr] = useState("");
  useEffect(() => {
    if (!code) return;
    let live = true;
    import("qrcode")
      .then((m) => m.toDataURL(`${window.location.origin}/uebertragen#${code}`, { margin: 1, width: 384 }))
      .then((url) => live && setQr(url))
      .catch(() => undefined);
    return () => { live = false; };
  }, [code]);
  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    const { signal } = ctrl;
    const c = newCode();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset per opening
    setCode(c);
    setError("");
    setPhase("waiting");
    exportAll(depth)
      .then((payload) => sendData(c, payload, setPhase, signal))
      .then(() => toast.success("Daten übertragen."))
      .catch((e) => !signal.aborted && setError(e instanceof Error ? e.message : "Übertragung fehlgeschlagen."));
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Auf anderes Gerät senden</DialogTitle>
          <DialogDescription>Scannen Sie den QR-Code mit dem Handy oder geben Sie auf dem anderen Gerät unter Einstellungen → Daten → „Empfangen“ diesen Code ein.</DialogDescription>
        </DialogHeader>
        <p className="text-center font-mono text-3xl font-semibold tracking-widest" aria-live="polite">{code}</p>
        {qr && !error && (
          // eslint-disable-next-line @next/next/no-img-element -- data URL
          <img src={qr} alt="QR-Code zum Öffnen auf dem anderen Gerät" width={192} height={192} className="mx-auto rounded-md border" />
        )}
        {error ? <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert> : <p className="text-center text-sm text-muted-foreground">{phaseText[phase]}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{phase === "done" ? "Schließen" : "Abbrechen"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ReceiveDialog({ open, onOpenChange, onImported, initialCode = "" }: { open: boolean; onOpenChange: (o: boolean) => void; onImported: () => void | Promise<void>; initialCode?: string }) {
  const [input, setInput] = useState(initialCode);
  const [phase, setPhase] = useState<Phase>();
  const [error, setError] = useState("");
  const [payload, setPayload] = useState<string>();
  const [scanning, setScanning] = useState(false);
  const abort = useAbort();
  const code = normalizeCode(input);

  function close(o: boolean) {
    if (!o) { abort(); setPhase(undefined); setPayload(undefined); setError(""); setInput(""); setScanning(false); }
    onOpenChange(o);
  }

  async function connect(c = code) {
    const signal = abort();
    setError("");
    setScanning(false);
    setPhase("connecting");
    try {
      setPayload(await receiveData(c!, setPhase, signal));
    } catch (e) {
      if (!signal.aborted) setError(e instanceof Error ? e.message : "Übertragung fehlgeschlagen.");
      setPhase(undefined);
    }
  }

  function scanned(text: string) {
    const c = normalizeCode(text.includes("#") ? text.slice(text.indexOf("#") + 1) : text);
    if (!c) return setError("Das ist kein Reisefloh-Code.");
    setInput(c);
    connect(c);
  }

  async function apply() {
    try {
      await importAll(payload!);
      toast.success("Daten übernommen.");
      close(false);
      onImported();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Übernehmen fehlgeschlagen.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Von anderem Gerät empfangen</DialogTitle>
          <DialogDescription>Starten Sie auf dem anderen Gerät „Auf anderes Gerät senden“ und geben Sie den angezeigten Code ein. Beide Geräte sollten im selben WLAN sein.</DialogDescription>
        </DialogHeader>
        {payload ? (
          <Alert><AlertDescription>Daten empfangen. Beim Übernehmen werden die entsprechenden Daten auf diesem Gerät ersetzt.</AlertDescription></Alert>
        ) : scanning ? (
          <QrScanner onScan={scanned} />
        ) : (
          <div className="flex gap-2">
            <Input aria-label="Code" className="text-center font-mono text-xl tracking-widest" placeholder="XXXXX-XXXXX" autoCapitalize="characters" autoComplete="off" value={input} onChange={(e) => setInput(e.target.value)} disabled={!!phase} />
            <Button variant="outline" size="icon" className="size-9 shrink-0 self-center" aria-label="QR-Code scannen" title="QR-Code scannen" disabled={!!phase} onClick={() => setScanning(true)}><ScanLine aria-hidden /></Button>
          </div>
        )}
        {phase && !payload && <p className="text-center text-sm text-muted-foreground">{phaseText[phase]}</p>}
        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
        <DialogFooter>
          <Button variant="outline" onClick={() => (scanning ? setScanning(false) : close(false))}>{scanning ? "Zurück" : "Abbrechen"}</Button>
          {payload ? <Button onClick={apply}>Übernehmen</Button> : !scanning && <Button disabled={!code || !!phase} onClick={() => connect()}><Smartphone className="size-4" aria-hidden />Verbinden</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
