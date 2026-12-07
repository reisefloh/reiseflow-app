"use client";

import { useId, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { requestSchema, type requestTypes } from "@/lib/schemas/request";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const labels: Record<(typeof requestTypes)[number], string> = {
  bug: "Fehler melden",
  feature: "Funktionswunsch",
  question: "Frage",
  "template-request": "Abrechnungs-Excel für mein ZfsL hochladen",
};

export function RequestDialog({ footer = false, defaultType = "bug", label = "Anfrage senden" }: {
  footer?: boolean;
  defaultType?: (typeof requestTypes)[number];
  label?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<(typeof requestTypes)[number]>(defaultType);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [attachment, setAttachment] = useState<File>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [issueUrl, setIssueUrl] = useState("");
  const upload = type === "template-request";

  function reset() {
    setType(defaultType);
    setMessage("");
    setEmail("");
    setAttachment(undefined);
    setError("");
    setIssueUrl("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = requestSchema.safeParse({ type, message, email: email.trim(), attachment });
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "Bitte prüfen Sie Ihre Angaben.");
      return;
    }
    if (upload && !attachment) {
      setError("Bitte hängen Sie Ihre Abrechnungs-Excel an.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = new FormData();
      data.set("type", result.data.type);
      data.set("message", result.data.message);
      data.set("email", result.data.email);
      if (attachment) data.set("attachment", attachment);
      const response = await fetch("/api/requests", { method: "POST", body: data });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Die Anfrage konnte nicht gesendet werden.");
      const issue = new URL("https://github.com/reisefloh/reiseflow-app/issues/new");
      issue.searchParams.set("title", `[${labels[type]}] ${result.data.message.slice(0, 50)}`);
      issue.searchParams.set("body", [
        `**Kategorie:** ${labels[type]}`,
        "",
        result.data.message,
        ...(body.downloadUrl ? ["", `**Anhang:** ${new URL(body.downloadUrl, window.location.origin)}`] : []),
      ].join("\n"));
      setIssueUrl(issue.toString());
      toast.success("Ihre Anfrage wurde gespeichert.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Die Anfrage konnte nicht gesendet werden.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (loading) return;
      setOpen(next);
      if (!next) reset();
    }}>
      <DialogTrigger render={footer
        ? <button type="button" className="underline" />
        : <Button variant="outline" />}>
        {label}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{upload ? "Abrechnungs-Excel hochladen" : "Anfrage senden"}</DialogTitle>
          <DialogDescription>
            Ihre Angaben und gegebenenfalls Ihre Datei werden zur Bearbeitung auf unserem Server gespeichert.
          </DialogDescription>
        </DialogHeader>
        {upload && !issueUrl && (
          <p className="rounded-lg border bg-muted p-3 text-sm">
            Damit wir Ihr ZfsL einbauen können, brauchen wir Ihre Abrechnungs-Excel. Bitte laden Sie nur die leere Vorlage hoch – ohne Namen oder Daten von Personen.
          </p>
        )}
        {issueUrl ? (
          <div className="grid gap-3">
            <p>Ihre Anfrage wurde gespeichert.{upload ? " Danke! Wir melden uns, sobald Ihr ZfsL freigeschaltet ist." : ""} Sie können zusätzlich freiwillig ein GitHub-Issue erstellen.</p>
            <p className="text-muted-foreground">Das Issue und ein darin enthaltener Download-Link sind öffentlich sichtbar. Prüfen Sie den Inhalt vor dem Veröffentlichen.</p>
            <a href={issueUrl} target="_blank" rel="noopener noreferrer" className="underline">GitHub-Issue vorbereiten (öffnet einen neuen Tab)</a>
            <Button type="button" variant="outline" onClick={() => { setOpen(false); reset(); }}>Schließen</Button>
          </div>
        ) : (
          <form onSubmit={submit} className="grid gap-4" noValidate>
            <div className="grid gap-2">
              <Label htmlFor={`${id}-type`}>Kategorie</Label>
              <Select value={type} onValueChange={(value) => { if (value) setType(value as typeof type); }}>
                <SelectTrigger id={`${id}-type`} className="w-full"><SelectValue>{labels[type]}</SelectValue></SelectTrigger>
                <SelectContent>{Object.entries(labels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`${id}-message`}>Nachricht</Label>
              <Textarea id={`${id}-message`} value={message} maxLength={500} placeholder={upload ? "Name Ihres ZfsL, z. B. „ZfsL Bochum“" : undefined} onChange={(e) => setMessage(e.target.value)} aria-describedby={`${id}-count`} />
              <p id={`${id}-count`} className="text-xs text-muted-foreground">{message.length} / 500 Zeichen (mindestens 10)</p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`${id}-email`}>{upload ? "E-Mail (empfohlen – so melden wir uns, sobald Ihr ZfsL freigeschaltet ist)" : "E-Mail (optional)"}</Label>
              <Input id={`${id}-email`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="grid gap-2 rounded-lg border border-dashed p-3" onDragOver={(e) => e.preventDefault()} onDrop={(e) => {
              e.preventDefault();
              setAttachment(e.dataTransfer.files[0]);
            }}>
              <Label htmlFor={`${id}-file`}>{upload ? "Abrechnungs-Excel anhängen" : "Datei anhängen (optional)"}</Label>
              <p className="text-xs text-muted-foreground">PDF oder Excel (.pdf, .xlsx, .xls), höchstens 5 MB. Datei hier ablegen oder auswählen.</p>
              <Input id={`${id}-file`} type="file" accept=".pdf,.xlsx,.xls,application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => setAttachment(e.target.files?.[0])} />
              {attachment && <p className="break-all text-sm">Ausgewählt: {attachment.name}</p>}
              {attachment && <Button type="button" variant="ghost" size="sm" onClick={() => {
                setAttachment(undefined);
                const input = document.getElementById(`${id}-file`) as HTMLInputElement | null;
                if (input) input.value = "";
              }}>Datei entfernen</Button>}
            </div>
            {error && <p role="alert" className="text-destructive">{error}</p>}
            <Button type="submit" disabled={loading}>{loading ? "Wird gesendet …" : "Anfrage senden"}</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
