"use client";

import { useMemo, useState } from "react";
import { CalendarCheck, CalendarDays, CheckCircle2, Info, ListFilter, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CalendarSourcePicker } from "@/components/calendar/CalendarSourcePicker";
import { CandidatePeopleList } from "@/components/calendar/CandidatePeopleList";
import { invalidClass, Required } from "@/components/calendar/Required";
import { UnmatchedEventsList } from "@/components/calendar/UnmatchedEventsList";
import {
  assignEvents, createCalendarProposals, confirmCalendarProposals, fillMissingDistances, missingFields, newDraft, proposalCanBeConfirmed, withDrafts,
  type DraftPerson, type ProposalContext,
} from "@/lib/calendar/import";
import { reconcileEvents, type PersonGroup } from "@/lib/calendar/reconcile";
import { DEFAULT_CUSTOM_PATTERN, SIGNALS, type SignalId } from "@/lib/calendar/signals";
import { precomputeDistances } from "@/lib/distance/precompute";
import { db } from "@/lib/db/db";
import { useLiveQuery } from "dexie-react-hooks";
import type { CalendarAlias, CourseCycle } from "@/lib/db/types";
import type { CalendarEvent, CalendarImportProposal, CalendarParseResult } from "@/lib/calendar/types";

const todayISO = () => new Date().toLocaleDateString("sv-SE");

/** Only Google events carry a calendar id; file and feed events always stay. */
const visibleEvents = (list: CalendarEvent[], active: ReadonlySet<string>, filtered: boolean) =>
  filtered ? list.filter((event) => !event.sourceCalendarId || active.has(event.sourceCalendarId)) : list;
const SIGNALS_KEY = "calendar-import-signals-v2";
const PATTERN_KEY = "calendar-import-pattern";

function loadPattern(): string {
  return typeof window === "undefined" ? DEFAULT_CUSTOM_PATTERN : localStorage.getItem(PATTERN_KEY) ?? DEFAULT_CUSTOM_PATTERN;
}

function loadSignals(): SignalId[] {
  const all = SIGNALS.map((signal) => signal.id);
  try {
    const stored = JSON.parse(localStorage.getItem(SIGNALS_KEY) ?? "null");
    return Array.isArray(stored) ? all.filter((id) => stored.includes(id)) : all;
  } catch {
    return all;
  }
}

export function CalendarImportDialog({ cycle }: { cycle: CourseCycle }) {
  const [open, setOpen] = useState(false);
  const [proposals, setProposals] = useState<CalendarImportProposal[]>([]);
  const [issues, setIssues] = useState<string[]>([]);
  const [skippedRecurring, setSkippedRecurring] = useState(0);
  const [unmatchedOpen, setUnmatchedOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pickerKey, setPickerKey] = useState(0);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [signals, setSignals] = useState<Set<SignalId>>(() => new Set(typeof window === "undefined" ? SIGNALS.map((signal) => signal.id) : loadSignals()));
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [pattern, setPattern] = useState(loadPattern);
  const [patternDraft, setPatternDraft] = useState(pattern);
  const [calendars, setCalendars] = useState<{ id: string; summary: string }[]>([]);
  const [activeCalendars, setActiveCalendars] = useState<ReadonlySet<string>>(new Set());
  const [groups, setGroups] = useState<PersonGroup[]>([]);
  const [drafts, setDrafts] = useState<Record<string, DraftPerson>>({});
  const context = useLiveQuery(async () => {
    const [students, schools, visits, profile, startLocations] = await Promise.all([
      db.students.where("cycleId").equals(cycle.id).toArray(),
      db.schools.where("cycleId").equals(cycle.id).toArray(),
      db.visits.where("cycleId").equals(cycle.id).toArray(),
      db.profile.get("profile"),
      db.startLocations.toArray(),
    ]);
    return { cycle, students, schools, visits, profile, startLocations } satisfies ProposalContext;
  }, [cycle.id]);

  const ctx = useMemo(() => (context ? withDrafts(context, Object.values(drafts)) : undefined), [context, drafts]);
  const eventsByKey = useMemo(() => new Map(events.map((event) => [event.sourceEventKey, event] as const)), [events]);

  const likely = useMemo(() => proposals.filter((proposal) => proposal.match.status === "matched" && proposal.status !== "discarded" && proposal.likelihood !== "unlikely"), [proposals]);
  const other = useMemo(() => {
    const rank = (proposal: CalendarImportProposal) => (proposal.likelihood === "likely" ? 0 : proposal.likelihood === "unlikely" ? 2 : 1);
    // events with a detected person are handled in "Personen"; only unlikely ones and those without a person are listed singly
    const noPerson = new Set(groups.find((group) => group.key === "")?.eventKeys);
    return proposals
      .filter((proposal) => (proposal.likelihood === "unlikely" || (noPerson.has(proposal.event.sourceEventKey) && proposal.match.status !== "matched")) && proposal.status !== "discarded")
      .sort((a, b) => rank(a) - rank(b) || b.match.candidates.length - a.match.candidates.length || a.event.date.localeCompare(b.event.date));
  }, [proposals, groups]);
  const selected = proposals.filter((proposal) => proposal.selected);
  const canConfirm = selected.length > 0 && selected.every(proposalCanBeConfirmed);

  function reset() {
    setProposals([]);
    setIssues([]);
    setSkippedRecurring(0);
    setUnmatchedOpen(false);
    setBusy(false);
    setHasLoaded(false);
    setEvents([]);
    setCalendars([]);
    setActiveCalendars(new Set());
    setGroups([]);
    setDrafts({});
    setPickerKey((key) => key + 1);
  }

  async function build(list: CalendarEvent[], active: ReadonlySet<SignalId>, text = pattern) {
    if (!context) return;
    const aliases = new Map((await db.calendarAliases.toArray()).map((alias) => [alias.key, alias.studentId] as const));
    let next = await createCalendarProposals(list, context, active, text);
    const unlikely = new Set(next.filter((proposal) => proposal.likelihood === "unlikely").map((proposal) => proposal.event.sourceEventKey));
    const found = reconcileEvents(list.filter((event) => !unlikely.has(event.sourceEventKey)), context.students, aliases);
    for (const group of found) {
      if (group.resolution.kind !== "existing") continue;
      const studentId = group.resolution.studentId;
      const pending = group.eventKeys.filter((key) => next.find((proposal) => proposal.event.sourceEventKey === key)?.visit.studentId !== studentId);
      next = assignEvents(next, pending, studentId, context);
    }
    setDrafts({});
    setGroups(found);
    setProposals(next);
  }

  async function onEvents(result: CalendarParseResult) {
    if (!context) return;
    setIssues(result.issues);
    setSkippedRecurring(result.skippedRecurring);
    setHasLoaded(true);
    setEvents(result.events);
    const found = result.calendars ?? [];
    const all = new Set(found.map((calendar) => calendar.id));
    setCalendars(found);
    setActiveCalendars(all);
    await build(visibleEvents(result.events, all, found.length > 0), signals);
  }

  function toggleCalendar(id: string, on: boolean) {
    const next = new Set(activeCalendars);
    if (on) next.add(id); else next.delete(id);
    setActiveCalendars(next);
    void build(visibleEvents(events, next, true), signals);
  }

  function toggleSignal(id: SignalId, on: boolean) {
    const next = new Set(signals);
    if (on) next.add(id); else next.delete(id);
    setSignals(next);
    localStorage.setItem(SIGNALS_KEY, JSON.stringify([...next]));
    if (events.length) void build(visibleEvents(events, activeCalendars, calendars.length > 0), next);
  }

  function applyPattern() {
    const next = patternDraft.trim();
    setPatternDraft(next);
    if (next === pattern) return;
    setPattern(next);
    localStorage.setItem(PATTERN_KEY, next);
    if (events.length) void build(visibleEvents(events, activeCalendars, calendars.length > 0), signals, next);
  }

  function resolveGroup(group: PersonGroup, value: string) {
    if (!context) return;
    const nextDrafts = { ...drafts };
    let target: string | undefined;
    let resolution: PersonGroup["resolution"];
    if (value === "new") {
      const draft = nextDrafts[group.key] ?? newDraft(group.displayName, group.schoolName, group.address);
      nextDrafts[group.key] = draft;
      target = draft.studentId;
      resolution = { kind: "new" };
    } else {
      delete nextDrafts[group.key];
      if (value.startsWith("existing:")) {
        target = value.slice("existing:".length);
        resolution = { kind: "existing", studentId: target };
      } else {
        target = value === "ignore" ? "ignore" : undefined;
        resolution = { kind: value === "ignore" ? "ignore" : "none" };
      }
    }
    setDrafts(nextDrafts);
    setGroups((current) => current.map((item) => (item.key === group.key ? { ...item, resolution } : item)));
    setProposals((current) => assignEvents(current, group.eventKeys, target, withDrafts(context, Object.values(nextDrafts))));
  }

  function editDraft(group: PersonGroup, patch: Partial<DraftPerson>) {
    const draft = drafts[group.key];
    if (!draft) return;
    const next = { ...draft, ...patch };
    setDrafts({ ...drafts, [group.key]: next });
    setProposals((current) => current.map((proposal) => (proposal.visit.studentId === draft.studentId ? { ...proposal, visit: { ...proposal.visit, destination: next.address } } : proposal)));
  }

  function update(id: string, change: (proposal: CalendarImportProposal) => CalendarImportProposal) {
    setProposals((current) => current.map((proposal) => proposal.id === id ? change(proposal) : proposal));
  }

  function assign(proposal: CalendarImportProposal, studentId?: string) {
    if (!ctx) return;
    setProposals((current) => assignEvents(current, [proposal.event.sourceEventKey], studentId, ctx));
  }

  function editDate(proposal: CalendarImportProposal, date: string) {
    if (!context) return proposal;
    const conflict = proposal.visit.studentId
      ? context.visits.find((visit) => visit.studentId === proposal.visit.studentId && visit.date === date)
      : undefined;
    const outside = date < cycle.startDate || date > cycle.endDate;
    const duplicate = context.visits.some((visit) => visit.calendarSourceEventKey === proposal.event.sourceEventKey);
    const status: CalendarImportProposal["status"] = outside
      ? "outside-cycle"
      : duplicate
        ? "duplicate"
        : conflict
          ? "conflict"
          : proposal.match.status === "matched"
            ? "suggested"
            : proposal.match.status;
    return {
      ...proposal,
      event: { ...proposal.event, date, timeZoneStatus: "resolved" as const },
      visit: { ...proposal.visit, date, planned: date > todayISO() ? true : undefined },
      status,
      conflictVisitId: conflict?.id,
      conflictConfirmed: false,
    };
  }

  async function confirm() {
    setBusy(true);
    try {
      const aliases: CalendarAlias[] = groups.flatMap((group) => {
        if (!group.key) return [];
        if (group.resolution.kind === "existing") return [{ key: group.key, studentId: group.resolution.studentId }];
        const draft = drafts[group.key];
        return group.resolution.kind === "new" && draft ? [{ key: group.key, studentId: draft.studentId }] : [];
      });
      const created = await confirmCalendarProposals(proposals, true, { drafts: Object.values(drafts), aliases });
      void fillMissingDistances(created).then(() => precomputeDistances(cycle.id)).catch(() => undefined);
      toast.success(`${created.length} Besuch${created.length === 1 ? "" : "e"} übernommen.`);
      setOpen(false);
      reset();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Besuche konnten nicht übernommen werden.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}><CalendarDays className="size-4" aria-hidden />Kalendertermine importieren</Button>
      <Dialog open={open} onOpenChange={(value) => { setOpen(value); if (!value) reset(); }}>
        <DialogContent className={hasLoaded ? "sm:max-w-5xl" : "sm:max-w-3xl"}>
          <DialogHeader>
            <DialogTitle>Kalendertermine importieren</DialogTitle>
            <DialogDescription>Wählen Sie eine Kalenderquelle. Personen und Besuche werden erst nach Ihrer Bestätigung gespeichert.</DialogDescription>
          </DialogHeader>

          <div className={hasLoaded ? "grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start" : "grid gap-5"}>
            <aside className="grid gap-3 lg:sticky lg:top-0">
            {!context ? <p role="status">Zyklusdaten werden geladen …</p> : hasLoaded ? (
              <div className="grid gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-medium"><CheckCircle2 className="size-4 text-primary" aria-hidden />{visibleEvents(events, activeCalendars, calendars.length > 0).length} Kalendertermine geladen</span>
                  <Button type="button" variant="outline" size="sm" onClick={reset}><CalendarDays className="size-4" aria-hidden />Andere Quelle wählen</Button>
                </div>
                {calendars.length > 1 && (
                  <fieldset className="grid gap-2">
                    <legend className="mb-1 font-medium">Kalender</legend>
                    {calendars.map((calendar) => (
                      <div key={calendar.id} className="flex items-center gap-2">
                        <Checkbox id={`calendar-source-${calendar.id}`} checked={activeCalendars.has(calendar.id)} onCheckedChange={(checked) => toggleCalendar(calendar.id, checked === true)} />
                        <Label htmlFor={`calendar-source-${calendar.id}`} className="font-normal">{calendar.summary}</Label>
                      </div>
                    ))}
                  </fieldset>
                )}
              </div>
            ) : <CalendarSourcePicker key={pickerKey} cycle={cycle} onEvents={(result) => void onEvents(result)} />}

            <details className="rounded-lg border p-3 text-sm">
              <summary className="flex cursor-pointer items-center gap-2 font-medium"><Sparkles className="size-4 text-primary" aria-hidden />Erkennungssignale für Unterrichtsbesuche</summary>
              <div className="mt-3 grid gap-2">
                {SIGNALS.map((signal) => (
                  <div key={signal.id} className="flex items-start gap-2">
                    <Checkbox id={`signal-${signal.id}`} checked={signals.has(signal.id)} onCheckedChange={(checked) => toggleSignal(signal.id, checked === true)} />
                    <Label htmlFor={`signal-${signal.id}`} className="grid gap-0.5 font-normal">
                      <span className="font-medium">{signal.label}</span>
                      <span className="text-muted-foreground">{signal.hint}</span>
                    </Label>
                    {signal.id === "custom" && (
                      <Input
                        aria-label="Filtertext"
                        className="h-8 w-32 shrink-0"
                        value={patternDraft}
                        disabled={!signals.has("custom")}
                        placeholder={DEFAULT_CUSTOM_PATTERN}
                        onChange={(event) => setPatternDraft(event.target.value)}
                        onBlur={applyPattern}
                        onKeyDown={(event) => { if (event.key === "Enter") applyPattern(); }}
                      />
                    )}
                  </div>
                ))}
                <p className="text-muted-foreground">Unwahrscheinliche Termine werden nicht vorausgewählt. Änderungen laden die Vorschläge neu.</p>
              </div>
            </details>
            </aside>

            <div className="grid min-w-0 gap-5">
            {(issues.length > 0 || skippedRecurring > 0) && (
              <Alert>
                <AlertTitle className="flex items-center gap-2"><Info className="size-4" aria-hidden />Kalender geprüft</AlertTitle>
                <AlertDescription className="grid gap-1">
                  {issues.map((issue, index) => <p key={`${issue}-${index}`}>{issue}</p>)}
                  {skippedRecurring > 0 && <p>{skippedRecurring} Serientermin(e) ohne einzelne Termine wurden übersprungen.</p>}
                </AlertDescription>
              </Alert>
            )}

            {proposals.length > 0 && (
              <>
                <section className="grid gap-3">
                  <h3 className="flex items-center gap-2 font-medium"><CalendarCheck className="size-4 text-primary" aria-hidden />Wahrscheinliche Unterrichtsbesuche ({likely.length})</h3>
                  {likely.length === 0 ? <p className="text-sm text-muted-foreground">Keine eindeutigen Zuordnungen gefunden.</p> : (
                    <ul className="grid gap-3">
                      {likely.map((proposal) => {
                        const missing = proposal.selected ? missingFields(proposal) : [];
                        return (
                        <li key={proposal.id} className="grid gap-3 rounded-lg border p-3">
                          <div className="flex items-start gap-3">
                            <Checkbox
                              id={`calendar-select-${proposal.id}`}
                              checked={proposal.selected}
                              disabled={proposal.status === "duplicate" || proposal.status === "outside-cycle" || proposal.status === "discarded"}
                              onCheckedChange={(checked) => update(proposal.id, (current) => ({ ...current, selected: checked === true }))}
                            />
                            <div className="grid flex-1 gap-1">
                              <Label htmlFor={`calendar-select-${proposal.id}`} className="font-medium">{proposal.event.title}</Label>
                              <p className="text-sm text-muted-foreground">{proposal.match.reason}{proposal.match.evidence ? ` Text: „${proposal.match.evidence}“` : ""}</p>
                              {proposal.reasons && proposal.reasons.length > 0 && <p className="text-sm text-muted-foreground">Signale: {proposal.reasons.join(", ")}</p>}
                              {proposal.status === "outside-cycle" && <p className="text-sm text-destructive">Termin liegt außerhalb dieses Kurszyklus.</p>}
                              {proposal.status === "duplicate" && <p className="text-sm text-muted-foreground">Dieser Kalendereintrag wurde bereits importiert.</p>}
                              {proposal.conflictVisitId && (
                                <Alert variant="destructive">
                                  <AlertTitle>Besuch am selben Tag vorhanden</AlertTitle>
                                  <AlertDescription className="flex items-center gap-2">
                                    <Checkbox
                                      id={`calendar-conflict-${proposal.id}`}
                                      checked={proposal.conflictConfirmed}
                                      onCheckedChange={(checked) => update(proposal.id, (current) => ({ ...current, conflictConfirmed: checked === true }))}
                                    />
                                    <Label htmlFor={`calendar-conflict-${proposal.id}`} className="font-normal">Konflikt geprüft; trotzdem übernehmen</Label>
                                  </AlertDescription>
                                </Alert>
                              )}
                            </div>
                          </div>
                          <div className="grid gap-3 sm:grid-cols-3">
                            <div className="grid gap-1 sm:col-span-3">
                              <Label htmlFor={`calendar-student-${proposal.id}`}>Lehramtsanwärter(in)<Required missing={missing.includes("student")} /></Label>
                              <Select
                                items={[{ value: "__unassigned__", label: "Nicht zugeordnet" }, ...(ctx?.students ?? []).map((student) => ({ value: student.id, label: student.name }))]}
                                value={proposal.visit.studentId ?? "__unassigned__"}
                                onValueChange={(value) => assign(proposal, value === "__unassigned__" ? undefined : value as string)}
                              >
                                <SelectTrigger id={`calendar-student-${proposal.id}`} aria-invalid={missing.includes("student")} className={`w-full ${invalidClass(missing.includes("student"))}`}>
                                  <SelectValue placeholder="Person zuordnen" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="__unassigned__">Nicht zugeordnet</SelectItem>
                                  {ctx?.students.map((student) => <SelectItem key={student.id} value={student.id}>{student.name}</SelectItem>)}
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="grid gap-1">
                              <Label htmlFor={`calendar-date-${proposal.id}`}>Datum<Required missing={missing.includes("date")} /></Label>
                              <Input id={`calendar-date-${proposal.id}`} type="date" aria-invalid={missing.includes("date")} className={invalidClass(missing.includes("date"))} value={proposal.visit.date} onChange={(event) => update(proposal.id, (current) => editDate(current, event.currentTarget.value))} />
                            </div>
                            <div className="grid gap-1">
                              <Label htmlFor={`calendar-start-${proposal.id}`}>Beginn<Required missing={missing.includes("startTime")} /></Label>
                              <Input id={`calendar-start-${proposal.id}`} type="time" aria-invalid={missing.includes("startTime")} className={invalidClass(missing.includes("startTime"))} value={proposal.visit.startTime} onChange={(event) => update(proposal.id, (current) => ({
                                ...current,
                                event: { ...current.event, timeZoneStatus: "resolved" as const },
                                visit: { ...current.visit, startTime: event.currentTarget.value },
                              }))} />
                            </div>
                            <div className="grid gap-1">
                              <Label htmlFor={`calendar-end-${proposal.id}`}>Ende<Required missing={missing.includes("endTime")} /></Label>
                              <Input id={`calendar-end-${proposal.id}`} type="time" aria-invalid={missing.includes("endTime")} className={invalidClass(missing.includes("endTime"))} value={proposal.visit.endTime} onChange={(event) => update(proposal.id, (current) => ({
                                ...current,
                                event: { ...current.event, timeZoneStatus: "resolved" as const },
                                visit: { ...current.visit, endTime: event.currentTarget.value },
                              }))} />
                            </div>
                          </div>
                          {proposal.event.description && <Textarea aria-label="Terminbeschreibung" readOnly value={proposal.event.description} rows={2} />}
                          {proposal.event.timeZoneStatus === "unresolved" && <p role="alert" className="text-sm text-destructive">Zeitzone unbekannt. Korrigieren Sie Datum oder Uhrzeit vor der Übernahme.</p>}
                          {(missing.includes("departure") || missing.includes("destination")) && <p role="alert" className="text-sm text-destructive">Pflichtangabe fehlt: {[missing.includes("departure") && "Startort (im Profil)", missing.includes("destination") && "Schuladresse (bei der Person bzw. Schule)"].filter(Boolean).join(" und ")}.</p>}
                          {!proposal.visit.distanceKm && <p className="text-sm text-muted-foreground">Entfernung wird nach dem Übernehmen berechnet.</p>}
                        </li>
                        );
                      })}
                    </ul>
                  )}
                </section>

                {groups.length > 0 && ctx && (
                  <section className="grid gap-3">
                    <h3 className="flex items-center gap-2 font-medium"><Users className="size-4 text-primary" aria-hidden />Personen ({groups.length})</h3>
                    <CandidatePeopleList groups={groups} students={context?.students ?? []} drafts={drafts} events={eventsByKey} onResolve={resolveGroup} onDraft={editDraft} />
                  </section>
                )}

                <section className="grid gap-3">
                  <h3 className="flex items-center gap-2 font-medium"><ListFilter className="size-4 text-primary" aria-hidden />Weitere Termine ({other.length})</h3>
                  <p className="text-sm text-muted-foreground">Unwahrscheinliche Einträge und Termine ohne erkannte Person, sortiert nach Relevanz. Nur bei Bedarf einzeln zuordnen.</p>
                  <Button type="button" variant="outline" aria-expanded={unmatchedOpen} onClick={() => setUnmatchedOpen((value) => !value)}>
                    {unmatchedOpen ? "Weitere Termine ausblenden" : "Weitere Termine prüfen"}
                  </Button>
                  {unmatchedOpen && ctx && (
                    <UnmatchedEventsList
                      proposals={other}
                      students={ctx.students}
                      onAssign={assign}
                      onEdit={(proposal, field, value) => update(proposal.id, (current) => field === "date"
                        ? editDate(current, value)
                        : {
                            ...current,
                            event: { ...current.event, timeZoneStatus: "resolved" as const },
                            visit: { ...current.visit, [field]: value },
                          })}
                      onDiscard={(proposal) => update(proposal.id, (current) => ({ ...current, selected: false, status: "discarded" }))}
                    />
                  )}
                </section>
              </>
            )}
            {proposals.length === 0 && hasLoaded && <p className="text-sm text-muted-foreground">Keine datierten Kalendertermine für diesen Import gefunden.</p>}
            {proposals.length === 0 && !hasLoaded && issues.length === 0 && skippedRecurring === 0 && <p className="text-sm text-muted-foreground">Wählen Sie eine Quelle und laden Sie Termine für {cycle.startDate} bis {cycle.endDate}.</p>}
                       </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => { setOpen(false); reset(); }}>Abbrechen</Button>
            {proposals.length > 0 && <Button type="button" disabled={busy || !canConfirm} onClick={() => void confirm()}>{busy ? "Wird übernommen …" : `${selected.length} Besuche übernehmen`}</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
