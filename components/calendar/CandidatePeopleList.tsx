"use client";

import { useState } from "react";
import { AddressField } from "@/components/AddressField";
import { invalidClass, Required } from "@/components/calendar/Required";
import { CalendarDays, Lightbulb, UserCheck, UserPlus, UserRoundSearch, UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SchoolSearch } from "@/components/cycle/SchoolSearch";
import type { DraftPerson } from "@/lib/calendar/import";
import type { PersonGroup } from "@/lib/calendar/reconcile";
import type { CalendarEvent } from "@/lib/calendar/types";
import type { Student } from "@/lib/db/types";

const LIMIT = 5;
const formatDate = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" });

function StatusIcon({ group }: { group: PersonGroup }) {
  const common = "size-4 shrink-0";
  switch (group.resolution.kind) {
    case "existing": return <UserCheck className={`${common} text-primary`} aria-label="Zugeordnet" />;
    case "new": return <UserPlus className={`${common} text-primary`} aria-label="Wird neu angelegt" />;
    case "ignore": return <UserX className={`${common} text-muted-foreground`} aria-label="Ignoriert" />;
    default: return <UserRoundSearch className={`${common} text-amber-600`} aria-label="Nicht zugeordnet" />;
  }
}

interface Props {
  groups: PersonGroup[];
  students: Student[];
  drafts: Record<string, DraftPerson>;
  events: ReadonlyMap<string, CalendarEvent>;
  onResolve: (group: PersonGroup, value: string) => void;
  onDraft: (group: PersonGroup, patch: Partial<DraftPerson>) => void;
}

export const valueOf = (group: PersonGroup) => (group.resolution.kind === "existing" ? `existing:${group.resolution.studentId}` : group.resolution.kind);

/** One row per detected person: map to a known student, create a new one, or ignore all of its dates. */
export function CandidatePeopleList({ groups, students, drafts, events, onResolve, onDraft }: Props) {
  const [showAll, setShowAll] = useState(false);
  const rank = (group: PersonGroup) => (group.key === "" ? 4 : group.resolution.kind === "existing" ? 0 : group.resolution.kind === "new" ? 1 : group.suggestion ? 2 : 3);
  const sorted = [...groups].sort((a, b) => rank(a) - rank(b));
  const visible = showAll ? sorted : sorted.slice(0, LIMIT);
  return (
    <>
    <ul className="grid gap-3">
      {visible.map((group) => {
        const draft = drafts[group.key];
        const items = [
          ...students.map((student) => ({ value: `existing:${student.id}`, label: `Bestehend: ${student.name}` })),
          ...(group.canCreate ? [{ value: "new", label: "Neu anlegen" }] : []),
          { value: "none", label: "Nicht zugeordnet" },
          { value: "ignore", label: "Ignorieren" },
        ];
        const suggested = students.find((student) => student.id === group.suggestion);
        return (
          <li key={group.key || "none"} className="grid gap-3 rounded-lg border p-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="flex min-w-40 flex-1 items-center gap-2 font-medium">
                <StatusIcon group={group} />
                <span>{group.displayName} <span className="text-sm font-normal text-muted-foreground">· {group.eventKeys.length} Termin{group.eventKeys.length === 1 ? "" : "e"}{group.basis !== "none" ? " · erkannt" : ""}</span></span>
              </p>
              <Select items={items} value={valueOf(group)} onValueChange={(value) => onResolve(group, value as string)}>
                <SelectTrigger aria-label={`Zuordnung für ${group.displayName}`} className="min-w-56 flex-1">
                  <SelectValue placeholder="Person zuordnen" />
                </SelectTrigger>
                <SelectContent>
                  {items.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {group.resolution.kind === "existing" && (
              <p className="flex items-center gap-1.5 text-sm text-primary">
                <UserCheck className="size-4" aria-hidden />
                Bestehende(r) LAA im Zyklus: {students.find((student) => student.id === (group.resolution.kind === "existing" ? group.resolution.studentId : ""))?.name}. {group.eventKeys.length} Termin{group.eventKeys.length === 1 ? " wird" : "e werden"} ergänzt.
              </p>
            )}
            <details className="text-sm">
              <summary className="flex cursor-pointer items-center gap-1.5 text-muted-foreground"><CalendarDays className="size-4" aria-hidden />Termine anzeigen</summary>
              <ul className="mt-2 grid gap-1">
                {group.eventKeys.map((key) => events.get(key)).filter((event): event is CalendarEvent => !!event).sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? "").localeCompare(b.startTime ?? "")).map((event) => (
                  <li key={event.sourceEventKey} className="flex flex-wrap gap-x-2">
                    <span className="font-medium">{formatDate(event.date)}{event.startTime ? `, ${event.startTime}${event.endTime ? `–${event.endTime}` : ""}` : ""}</span>
                    <span className="text-muted-foreground">{event.title}</span>
                  </li>
                ))}
              </ul>
            </details>
            {suggested && group.resolution.kind === "none" && (
              <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <Lightbulb className="size-4 text-amber-600" aria-hidden />
                Ähnlich: {suggested.name}{" "}
                <Button type="button" size="xs" variant="outline" onClick={() => onResolve(group, `existing:${suggested.id}`)}>Übernehmen</Button>
              </p>
            )}
            {!suggested && group.resolution.kind === "none" && group.canCreate && (
              <Button type="button" size="sm" variant="outline" className="w-fit" onClick={() => onResolve(group, "new")}>
                <UserPlus className="size-4" aria-hidden />Alle {group.eventKeys.length} Termin{group.eventKeys.length === 1 ? "" : "e"} übernehmen
              </Button>
            )}
            {group.resolution.kind === "new" && draft && (
              <div className="grid gap-3">
                <div className="grid gap-1">
                  <Label htmlFor={`draft-name-${group.key}`}>Name<Required missing={!draft.name.trim()} /></Label>
                  <Input id={`draft-name-${group.key}`} aria-invalid={!draft.name.trim()} className={invalidClass(!draft.name.trim())} value={draft.name} onChange={(event) => onDraft(group, { name: event.target.value })} />
                </div>
                <div className="grid gap-1">
                  <Label>Name der Schule<Required missing={!draft.schoolName.trim()} /></Label>
                  <SchoolSearch value={draft.schoolName} onChange={(schoolName) => onDraft(group, { schoolName })} onPick={(schoolName, address) => onDraft(group, { schoolName, address })} />
                </div>
                <AddressField legend="Adresse der Schule *" value={draft.address} onChange={(address) => onDraft(group, { address })} />
                {!(draft.address.street.trim() && draft.address.postcode.trim() && draft.address.city.trim()) && (
                  <p role="alert" className="text-sm text-destructive">Pflichtangabe fehlt: Straße, PLZ und Ort der Schule.</p>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
    {groups.length > LIMIT && (
      <Button type="button" variant="ghost" onClick={() => setShowAll((value) => !value)}>
        {showAll ? "Weniger anzeigen" : `Alle ${groups.length} Personen anzeigen`}
      </Button>
    )}
    </>
  );
}
