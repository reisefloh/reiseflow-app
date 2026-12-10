"use client";

import { useState } from "react";
import { AddressField } from "@/components/AddressField";
import { invalidClass, Required } from "@/components/calendar/Required";
import { Lightbulb, UserCheck, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { SchoolSearch } from "@/components/cycle/SchoolSearch";
import { DurationPicker } from "@/components/visits/DurationPicker";
import { missingFields, type DraftPerson } from "@/lib/calendar/import";
import type { PersonGroup } from "@/lib/calendar/reconcile";
import type { CalendarImportProposal } from "@/lib/calendar/types";
import type { Address, School, StartLocation, Student } from "@/lib/db/types";
import { grossText } from "@/lib/calendar/travel";

const LIMIT = 5;
const ADD_NONE = "__add__";
const CUR = "__current__";

export type EventField = "date" | "startTime" | "endTime";

interface Props {
  groups: PersonGroup[];
  students: Student[];
  startLocations: StartLocation[];
  schools: School[];
  drafts: Record<string, DraftPerson>;
  proposals: ReadonlyMap<string, CalendarImportProposal>;
  /** Events outside any person that can be added to a person by hand. */
  addable: CalendarImportProposal[];
  onResolve: (group: PersonGroup, value: string) => void;
  onDraft: (group: PersonGroup, patch: Partial<DraftPerson>) => void;
  onDeparture: (group: PersonGroup, locationId: string) => void;
  onEventDeparture: (proposal: CalendarImportProposal, locationId: string) => void;
  onToggle: (proposal: CalendarImportProposal, selected: boolean) => void;
  onEdit: (proposal: CalendarImportProposal, field: EventField, value: string) => void;
  onAdd: (group: PersonGroup, eventKey: string) => void;
}

export const valueOf = (group: PersonGroup) => (group.resolution.kind === "existing" ? `existing:${group.resolution.studentId}` : group.resolution.kind);

const label = (proposal: CalendarImportProposal) => `${proposal.event.date} ${proposal.event.startTime ?? ""} ${proposal.event.title}`.replace(/\s+/g, " ").trim();
const dayMonth = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
const sameAddress = (a: Address, b: Address) => a.street === b.street && a.postcode === b.postcode && a.city === b.city;

/** Start location or school as departure; `mixed` marks a group whose events differ. */
function DepartureSelect({ label, current, mixed, startLocations, schools, onPick }: { label: string; current: Address; mixed?: boolean; startLocations: StartLocation[]; schools: School[]; onPick: (value: string) => void }) {
  const known = startLocations.find((location) => sameAddress(location.address, current));
  const school = known ? undefined : schools.find((item) => item.address.street && sameAddress(item.address, current));
  const options = [
    ...(known || school || !current.street ? [] : [{ value: CUR, label: `${current.street}, ${current.city}` }]),
    ...startLocations.map((location) => ({ value: location.id, label: location.name })),
    ...schools.filter((item) => item.address.street).map((item) => ({ value: `sc:${item.id}`, label: item.name || item.address.street })),
  ];
  return (
    <Select items={options} value={mixed ? null : known?.id ?? (school ? `sc:${school.id}` : CUR)} onValueChange={(value) => { if (value && value !== CUR) onPick(value as string); }}>
      <SelectTrigger aria-label={label} size="sm" className="min-w-52 flex-1 sm:flex-none">
        <SelectValue placeholder={mixed ? "Verschieden (je Termin)" : "Startort wählen"} />
      </SelectTrigger>
      <SelectContent>
        {options.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

/** One compact line per event; the fields open only on request or when something required is missing. */
function EventRow({ row, resolved, startLocations, schools, onToggle, onEdit, onEventDeparture }: { row: CalendarImportProposal; resolved: boolean; startLocations: StartLocation[]; schools: School[]; onToggle: Props["onToggle"]; onEdit: Props["onEdit"]; onEventDeparture: Props["onEventDeparture"] }) {
  const [open, setOpen] = useState(false);
  const locked = row.status === "duplicate" || row.status === "outside-cycle";
  const bad = row.selected ? missingFields(row) : [];
  const shown = open || bad.length > 0;
  return (
    <li className={`grid gap-2 rounded-md border px-2 py-1.5 text-sm ${resolved ? "" : "opacity-70"}`}>
      <div className="flex items-center gap-2">
        <Checkbox id={`event-${row.id}`} checked={row.selected} disabled={!resolved || locked} onCheckedChange={(checked) => onToggle(row, checked === true)} />
        <Label htmlFor={`event-${row.id}`} className="min-w-0 flex-1 gap-2 font-normal">
          <span className="shrink-0 font-medium tabular-nums">{dayMonth(row.visit.date)}</span>
          <span className="shrink-0 tabular-nums">{row.visit.startTime}–{row.visit.endTime}</span>
          <span className="truncate text-muted-foreground" title={row.event.title}>{row.event.title}</span>
        </Label>
        {row.gross && <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">inkl. Fahrt</span>}
        {resolved && !locked && (
          <Button type="button" variant="ghost" size="xs" aria-expanded={shown} onClick={() => setOpen((value) => !value)}>{shown ? "Schließen" : "Ändern"}</Button>
        )}
      </div>
      {row.gross && <p className="text-xs text-muted-foreground">{grossText(row.gross)}</p>}
      {row.departureNote && row.selected && (
        <p className="text-xs text-muted-foreground">
          Abfahrt ab {row.departureNote.place}: vorheriger Termin heute {row.departureNote.time} Uhr
          {row.departureNote.person && (
            <>
              {" "}bei{" "}
              {row.departureNote.proposalId ? (
                <button type="button" className="underline underline-offset-2 hover:text-foreground" onClick={() => document.getElementById(`event-${row.departureNote!.proposalId}`)?.scrollIntoView({ behavior: "smooth", block: "center" })}>{row.departureNote.person}</button>
              ) : row.departureNote.person}
            </>
          )}
        </p>
      )}
      {row.status === "outside-cycle" && <p className="text-destructive">Termin liegt außerhalb dieses Durchgangs.</p>}
      {row.status === "duplicate" && <p className="text-muted-foreground">Dieser Kalendereintrag wurde bereits importiert.</p>}
      {row.conflictVisitId && row.selected && <p className="text-destructive">Am selben Tag existiert schon ein Besuch dieser Person.</p>}
      {shown && resolved && !locked && (
        <div className="grid gap-2 sm:grid-cols-3">
          <Input aria-label={`Datum ${row.event.title}`} type="date" aria-invalid={bad.includes("date")} className={invalidClass(bad.includes("date"))} value={row.visit.date} onChange={(event) => onEdit(row, "date", event.currentTarget.value)} />
          <Input aria-label={`Beginn ${row.event.title}`} type="time" aria-invalid={bad.includes("startTime")} className={invalidClass(bad.includes("startTime"))} value={row.visit.startTime} onChange={(event) => onEdit(row, "startTime", event.currentTarget.value)} />
          <Input aria-label={`Ende ${row.event.title}`} type="time" aria-invalid={bad.includes("endTime")} className={invalidClass(bad.includes("endTime"))} value={row.visit.endTime} onChange={(event) => onEdit(row, "endTime", event.currentTarget.value)} />
          <div className="sm:col-span-3"><DurationPicker start={row.visit.startTime} end={row.visit.endTime} onPick={(value) => onEdit(row, "endTime", value)} /></div>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-3">
            <span className="text-muted-foreground">Abfahrt ab (nur dieser Termin)</span>
            <DepartureSelect label={`Abfahrtsort ${row.event.title}`} current={row.visit.departure} startLocations={startLocations} schools={schools} onPick={(value) => onEventDeparture(row, value)} />
          </div>
        </div>
      )}
      {row.event.timeZoneStatus === "unresolved" && <p role="alert" className="text-destructive">Zeitzone unbekannt. Korrigieren Sie Datum oder Uhrzeit vor der Übernahme.</p>}
    </li>
  );
}

/** One card per detected person, like the LAA list of the cycle: switch to adopt, then the dates to keep. */
export function CandidatePeopleList({ groups, students, startLocations, schools, drafts, proposals, addable, onResolve, onDraft, onDeparture, onEventDeparture, onToggle, onEdit, onAdd }: Props) {
  const [showAll, setShowAll] = useState(false);
  const rank = (group: PersonGroup) => (group.resolution.kind === "existing" ? 0 : group.resolution.kind === "new" ? 1 : group.suggestion ? 2 : 3);
  const sorted = groups.filter((group) => group.key).sort((a, b) => rank(a) - rank(b));
  const visible = showAll ? sorted : sorted.slice(0, LIMIT);
  return (
    <>
    <ul className="grid gap-3">
      {visible.map((group) => {
        const draft = drafts[group.key];
        const resolved = group.resolution.kind === "existing" || group.resolution.kind === "new";
        const items = [
          ...students.map((student) => ({ value: `existing:${student.id}`, label: `Bestehend: ${student.name}` })),
          ...(group.canCreate ? [{ value: "new", label: "Neu anlegen" }] : []),
          { value: "none", label: "Nicht übernehmen" },
        ];
        const suggested = students.find((student) => student.id === group.suggestion);
        const rows = group.eventKeys.map((key) => proposals.get(key)).filter((p): p is CalendarImportProposal => !!p && p.status !== "discarded")
          .sort((a, b) => a.event.date.localeCompare(b.event.date) || a.visit.startTime.localeCompare(b.visit.startTime));
        const chosen = rows.filter((row) => row.selected);
        const missing = new Set(chosen.flatMap(missingFields));
        const existing = group.resolution.kind === "existing" ? students.find((student) => student.id === (group.resolution.kind === "existing" ? group.resolution.studentId : "")) : undefined;
        return (
          <li key={group.key} className={`grid gap-3 rounded-lg border p-3 ${resolved ? "border-primary/40 bg-primary/5" : ""}`}>
            <div className="flex flex-wrap items-center gap-3">
              <Switch
                aria-label={`${group.displayName} übernehmen`}
                checked={resolved}
                disabled={!resolved && !group.canCreate && !suggested}
                onCheckedChange={(on) => onResolve(group, on ? (suggested ? `existing:${suggested.id}` : "new") : "none")}
              />
              <p className="min-w-40 flex-1 font-medium">
                {group.displayName}
                <span className="text-sm font-normal text-muted-foreground"> · {rows.length} Termin{rows.length === 1 ? "" : "e"}</span>
              </p>
              <Select items={items} value={valueOf(group)} onValueChange={(value) => onResolve(group, value as string)}>
                <SelectTrigger aria-label={`Zuordnung für ${group.displayName}`} className="min-w-52 flex-1">
                  <SelectValue placeholder="Zuordnen" />
                </SelectTrigger>
                <SelectContent>
                  {items.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {existing && (
              <p className="flex items-center gap-1.5 text-sm text-primary">
                <UserCheck className="size-4" aria-hidden />Bestehende(r) LAA im Durchgang. {chosen.length} Termin{chosen.length === 1 ? " wird" : "e werden"} ergänzt.
              </p>
            )}
            {group.resolution.kind === "new" && (
              <p className="flex items-center gap-1.5 text-sm text-primary"><UserPlus className="size-4" aria-hidden />Wird neu angelegt.</p>
            )}
            {suggested && group.resolution.kind === "none" && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground"><Lightbulb className="size-4 text-amber-600" aria-hidden />Ähnlich wie bestehende(r) LAA: {suggested.name}</p>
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
                <AddressField legend="Adresse der Schule *" value={draft.address} onChange={(address) => onDraft(group, { address })} disabled={!draft.schoolName.trim() && !draft.address.street} hint={!draft.schoolName.trim() && !draft.address.street ? "Erst nach der Schulsuche bearbeitbar. Finden Sie die Schule nicht, geben Sie sie oben ein und ergänzen Sie die Adresse dann hier." : undefined} />
                {!(draft.address.street.trim() && draft.address.postcode.trim() && draft.address.city.trim()) && (
                  <p role="alert" className="text-sm text-destructive">Pflichtangabe fehlt: Straße, PLZ und Ort der Schule.</p>
                )}
              </div>
            )}
            {resolved && existing && missing.has("destination") && <p role="alert" className="text-sm text-destructive">Pflichtangabe fehlt: Schuladresse (bei der Person bzw. Schule).</p>}
            {resolved && missing.has("departure") && <p role="alert" className="text-sm text-destructive">Pflichtangabe fehlt: Startort (im Profil).</p>}

            {resolved && chosen.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-muted-foreground">Abfahrt ab (alle Termine)</span>
                <DepartureSelect
                  label={`Abfahrtsort für ${group.displayName}`}
                  current={chosen[0].visit.departure}
                  mixed={chosen.some((row) => !sameAddress(row.visit.departure, chosen[0].visit.departure))}
                  startLocations={startLocations}
                  schools={schools}
                  onPick={(value) => onDeparture(group, value)}
                />
              </div>
            )}
            <ul className="grid gap-1.5">
              {rows.map((row) => <EventRow key={row.id} row={row} resolved={resolved} startLocations={startLocations} schools={schools} onToggle={onToggle} onEdit={onEdit} onEventDeparture={onEventDeparture} />)}
            </ul>
            {resolved && addable.length > 0 && (
              <Select
                items={[{ value: ADD_NONE, label: "Weiteren Termin hinzufügen …" }, ...addable.map((proposal) => ({ value: proposal.event.sourceEventKey, label: label(proposal) }))]}
                value={ADD_NONE}
                onValueChange={(value) => { if (value !== ADD_NONE) onAdd(group, value as string); }}
              >
                <SelectTrigger aria-label={`Termin zu ${group.displayName} hinzufügen`} className="w-full sm:w-fit sm:min-w-64">
                  <SelectValue placeholder="Weiteren Termin hinzufügen …" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ADD_NONE}>Weiteren Termin hinzufügen …</SelectItem>
                  {addable.map((proposal) => <SelectItem key={proposal.id} value={proposal.event.sourceEventKey}>{label(proposal)}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </li>
        );
      })}
    </ul>
    {sorted.length > LIMIT && (
      <Button type="button" variant="ghost" onClick={() => setShowAll((value) => !value)}>
        {showAll ? "Weniger anzeigen" : `Alle ${sorted.length} Personen anzeigen`}
      </Button>
    )}
    </>
  );
}
