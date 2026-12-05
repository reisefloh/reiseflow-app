"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DurationPicker } from "@/components/visits/DurationPicker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Student } from "@/lib/db/types";
import type { CalendarImportProposal } from "@/lib/calendar/types";

const LIMIT = 10;
const LABELS = { likely: "Wahrscheinlich", possible: "Möglich", unlikely: "Unwahrscheinlich" } as const;

interface Props {
  proposals: CalendarImportProposal[];
  students: Student[];
  onAssign: (proposal: CalendarImportProposal, studentId?: string) => void;
  onEdit: (proposal: CalendarImportProposal, field: "date" | "startTime" | "endTime", value: string) => void;
  onDiscard: (proposal: CalendarImportProposal) => void;
}

export function UnmatchedEventsList({ proposals, students, onAssign, onEdit, onDiscard }: Props) {
  const [showAll, setShowAll] = useState(false);
  if (!proposals.length) return <p className="text-sm text-muted-foreground">Keine weiteren Termine.</p>;
  const visible = showAll ? proposals : proposals.slice(0, LIMIT);
  return (
    <>
    <ul className="grid gap-3">
      {visible.map((proposal) => (
        <li key={proposal.id} className="grid gap-3 rounded-lg border p-3">
          <div className="grid gap-1">
            <p className="flex flex-wrap items-center gap-2 font-medium">
              {proposal.event.title}
              {proposal.likelihood && <span className={`rounded-full px-2 py-0.5 text-xs font-normal ${proposal.likelihood === "unlikely" ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary"}`}>{LABELS[proposal.likelihood]}</span>}
            </p>
            <p className="text-sm text-muted-foreground">{proposal.event.date} · {proposal.match.reason}</p>
            {proposal.reasons && proposal.reasons.length > 0 && <p className="text-sm text-muted-foreground">Signale: {proposal.reasons.join(", ")}</p>}
            {proposal.match.candidates.length > 0 && (
              <p className="text-sm text-muted-foreground">
                Mögliche Personen: {students.filter((student) => proposal.match.candidates.includes(student.id)).map((student) => student.name).join(", ")}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Select items={[{ value: "__none__", label: "Nicht zugeordnet" }, ...students.map((student) => ({ value: student.id, label: student.name }))]} value={proposal.visit.studentId ?? "__none__"} onValueChange={(value) => onAssign(proposal, value === "__none__" ? undefined : value as string)}>
              <SelectTrigger aria-label={`Person für ${proposal.event.title} auswählen`} className="min-w-52 flex-1">
                <SelectValue placeholder="Person zuordnen" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Nicht zugeordnet</SelectItem>
                {students.map((student) => <SelectItem key={student.id} value={student.id}>{student.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button type="button" variant="outline" onClick={() => onDiscard(proposal)}>Ignorieren</Button>
          </div>
          <details className="group">
          <summary className="cursor-pointer text-sm text-muted-foreground">{proposal.visit.date.slice(8, 10)}.{proposal.visit.date.slice(5, 7)}. · {proposal.visit.startTime}–{proposal.visit.endTime} · Zeit ändern</summary>
          <div className="mt-2 grid gap-3 sm:grid-cols-3">
            <div className="grid gap-1">
              <Label htmlFor={`other-date-${proposal.id}`}>Datum</Label>
              <Input id={`other-date-${proposal.id}`} type="date" value={proposal.visit.date} onChange={(event) => onEdit(proposal, "date", event.currentTarget.value)} />
            </div>
            <div className="grid gap-1">
              <Label htmlFor={`other-start-${proposal.id}`}>Beginn</Label>
              <Input id={`other-start-${proposal.id}`} type="time" value={proposal.visit.startTime} onChange={(event) => onEdit(proposal, "startTime", event.currentTarget.value)} />
            </div>
            <div className="grid gap-1">
              <Label htmlFor={`other-end-${proposal.id}`}>Ende</Label>
              <Input id={`other-end-${proposal.id}`} type="time" value={proposal.visit.endTime} onChange={(event) => onEdit(proposal, "endTime", event.currentTarget.value)} />
            </div>
            <div className="sm:col-span-3"><DurationPicker start={proposal.visit.startTime} end={proposal.visit.endTime} onPick={(value) => onEdit(proposal, "endTime", value)} /></div>
          </div>
                      </details>
          {proposal.event.timeZoneStatus === "unresolved" && <p role="alert" className="text-sm text-destructive">Zeitzone unbekannt. Korrigieren Sie Datum oder Uhrzeit vor der Übernahme.</p>}
        </li>
      ))}
    </ul>
    {proposals.length > LIMIT && (
      <Button type="button" variant="ghost" onClick={() => setShowAll((value) => !value)}>
        {showAll ? "Weniger anzeigen" : `Alle ${proposals.length} anzeigen`}
      </Button>
    )}
    </>
  );
}
