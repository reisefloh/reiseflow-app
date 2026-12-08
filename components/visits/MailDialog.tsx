"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Copy, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { db } from "@/lib/db/db";
import { MAIL_KINDS, buildMail, mailtoHref, type MailKind, type MailRecipient } from "@/lib/mail/templates";
import type { Visit } from "@/lib/db/types";

function MailForm({ visit }: { visit: Visit }) {
  const ctx = useLiveQuery(async () => {
    const student = visit.studentId ? await db.students.get(visit.studentId) : undefined;
    const school = student ? await db.schools.get(student.schoolId) : undefined;
    const profile = await db.profile.get("profile");
    return { studentName: student?.name, schoolName: school?.name, senderName: profile?.fullName };
  }, [visit.studentId]);
  const [kind, setKind] = useState<MailKind>(visit.planned ? "announce" : "feedback");
  const [to, setTo] = useState<MailRecipient>("school");
  const [edit, setEdit] = useState<{ key: string; subject: string; body: string } | null>(null);
  if (!ctx) return <div className="h-40 animate-pulse rounded-lg bg-muted" aria-label="Lädt" />;
  const base = buildMail(kind, to, { ...ctx, date: visit.date, startTime: visit.startTime, endTime: visit.endTime, purpose: visit.purpose });
  const key = `${kind}|${to}`;
  const mail = edit?.key === key ? edit : { key, ...base };
  const chip = (active: boolean) => (active ? "default" : "outline") as "default" | "outline";

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${mail.subject}\n\n${mail.body}`);
      toast.success("In die Zwischenablage kopiert.");
    } catch {
      toast.error("Das Kopieren ist fehlgeschlagen.");
    }
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Vorlage">
        {MAIL_KINDS.map((k) => <Button key={k.id} size="sm" variant={chip(kind === k.id)} aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{k.label}</Button>)}
      </div>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Empfänger">
        <span className="text-sm text-muted-foreground">An:</span>
        <Button size="sm" variant={chip(to === "school")} aria-pressed={to === "school"} onClick={() => setTo("school")}>Schule</Button>
        <Button size="sm" variant={chip(to === "student")} aria-pressed={to === "student"} onClick={() => setTo("student")}>Lehramtsanwärter(in)</Button>
      </div>
      <Input aria-label="Betreff" value={mail.subject} onChange={(e) => setEdit({ ...mail, subject: e.target.value })} />
      <Textarea aria-label="Nachricht" rows={12} value={mail.body} onChange={(e) => setEdit({ ...mail, body: e.target.value })} />
      <div className="flex flex-wrap gap-2">
        <Button nativeButton={false} render={<a href={mailtoHref(mail)} />}><Mail className="size-4" aria-hidden />In E-Mail-Programm öffnen</Button>
        <Button variant="outline" onClick={copy}><Copy className="size-4" aria-hidden />Kopieren</Button>
      </div>
    </div>
  );
}

export function MailDialog({ visit, open, onOpenChange }: { visit: Visit | null; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>E-Mail-Vorlage</DialogTitle>
          <DialogDescription>Der Text wird auf Ihrem Gerät erstellt. Sie können ihn vor dem Versenden anpassen.</DialogDescription>
        </DialogHeader>
        {visit && <MailForm key={visit.id} visit={visit} />}
      </DialogContent>
    </Dialog>
  );
}
