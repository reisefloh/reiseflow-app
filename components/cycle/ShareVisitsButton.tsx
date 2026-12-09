"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { downloadBlob } from "@/lib/export/studentList";
import { visitsToIcs } from "@/lib/export/ics";
import { visitsToShareSummary } from "@/lib/export/visitSharing";
import type { School, Student, Visit } from "@/lib/db/types";

export function ShareVisitsButton({ student, school, visits, compact }: { student: Student; school?: School; visits: Visit[]; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const title = `Geplante Besuche für ${student.name}`;
  const summary = visitsToShareSummary(student, school, visits);
  const base = `Besuche_${student.name}`.replace(/[^\p{L}\p{N}_-]+/gu, "_");

  async function shareSummary() {
    try {
      if (navigator.share) {
        await navigator.share({ title, text: summary });
      } else {
        await navigator.clipboard.writeText(summary);
        toast.success("Zusammenfassung in die Zwischenablage kopiert.");
      }
      setOpen(false);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error("Die Zusammenfassung konnte nicht geteilt werden. Sie können den Text aus der Vorschau kopieren.");
    }
  }

  async function shareCalendar() {
    const file = new File([visitsToIcs(visits, [student], school ? [school] : [])], `${base}.ics`, { type: "text/calendar;charset=utf-8" });
    try {
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title, text: summary, files: [file] });
        setOpen(false);
      } else {
        downloadBlob(file, `${base}.ics`);
        toast.info("Kalenderdatei heruntergeladen. Sie können sie jetzt per E-Mail oder Messenger versenden.");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error("Die Kalenderdatei konnte nicht geteilt werden.");
    }
  }

  return (
    <>
      <Button
        type="button"
        size={compact ? "icon-sm" : "icon"}
        variant={compact ? "ghost" : "outline"}
        aria-label={`Termine von ${student.name} teilen`}
        title={visits.length ? "Termine teilen" : "Keine anstehenden geplanten Besuche zum Teilen"}
        disabled={!visits.length}
        onClick={() => setOpen(true)}
      >
        <Share2 className="size-4" aria-hidden />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Termine für {student.name} teilen</DialogTitle>
            <DialogDescription>
              Die Übersicht wird auf diesem Gerät erstellt. Sie wird erst weitergegeben, wenn Sie sie im Teilen-Menü an einen Empfänger senden.
            </DialogDescription>
          </DialogHeader>
          <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md border bg-muted/30 p-3 text-sm [overflow-wrap:anywhere]">{summary}</pre>
          <DialogFooter className="flex-wrap">
            <Button variant="outline" onClick={shareSummary}>Zusammenfassung teilen</Button>
            <Button onClick={shareCalendar}>Kalenderdatei teilen</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
