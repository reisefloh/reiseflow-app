"use client";

import { useMemo, useState } from "react";
import { CalendarDays, CalendarRange, CheckCircle2, Info, ListFilter, Route, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CalendarSourcePicker } from "@/components/calendar/CalendarSourcePicker";
import { CandidatePeopleList } from "@/components/calendar/CandidatePeopleList";
import { UnmatchedEventsList } from "@/components/calendar/UnmatchedEventsList";
import {
  assignEvents, createCalendarProposals, confirmCalendarProposals, fillMissingDistances, newDraft, proposalCanBeConfirmed, withDrafts,
  type DraftPerson, type ProposalContext,
} from "@/lib/calendar/import";
import { reconcileEvents, type PersonGroup } from "@/lib/calendar/reconcile";
import { applyTravelTimes, saveBuffers, storedBuffers, type Buffers } from "@/lib/calendar/travel";
import { BufferFields } from "@/components/cycle/BufferFields";
import { DEFAULT_CUSTOM_PATTERN, SIGNALS, type SignalId } from "@/lib/calendar/signals";
import { precomputeDistances } from "@/lib/distance/precompute";
import { db } from "@/lib/db/db";
import { useLiveQuery } from "dexie-react-hooks";
import type { CalendarAlias, CourseCycle } from "@/lib/db/types";
import type { CalendarEvent, CalendarImportProposal, CalendarParseResult } from "@/lib/calendar/types";

const todayISO = () => new Date().toLocaleDateString("sv-SE");

/** Only Google events carry a calendar id; file and feed events always stay. Optionally limited to a date range. */
const visibleEvents = (list: CalendarEvent[], active: ReadonlySet<string>, filtered: boolean, range?: DateRange) =>
  list.filter((event) =>
    (!filtered || !event.sourceCalendarId || active.has(event.sourceCalendarId)) &&
    (!range || ((!range.from || event.date >= range.from) && (!range.to || event.date <= range.to))));

interface DateRange { from: string; to: string }
const SIGNALS_KEY = "calendar-import-signals-v4";
const PATTERN_KEY = "calendar-import-pattern-v2";
const DEFAULT_SIGNALS = SIGNALS.map((signal) => signal.id).filter((id) => id !== "custom");

function loadPattern(): string {
  return typeof window === "undefined" ? "" : localStorage.getItem(PATTERN_KEY) ?? "";
}

function loadSignals(): SignalId[] {
  const all = DEFAULT_SIGNALS;
  try {
    const stored = JSON.parse(localStorage.getItem(SIGNALS_KEY) ?? "null");
    return Array.isArray(stored) ? all.filter((id) => stored.includes(id)) : all;
  } catch {
    return all;
  }
}

export function CalendarImportDialog({ cycle, open: openProp, onOpenChange, triggerClassName }: { cycle: CourseCycle; open?: boolean; onOpenChange?: (open: boolean) => void; triggerClassName?: string }) {
  const [innerOpen, setInnerOpen] = useState(false);
  const open = openProp ?? innerOpen;
  const setOpen = (value: boolean) => { setInnerOpen(value); onOpenChange?.(value); };
  const [proposals, setProposals] = useState<CalendarImportProposal[]>([]);
  const [issues, setIssues] = useState<string[]>([]);
  const [skippedRecurring, setSkippedRecurring] = useState(0);
  const [unmatchedOpen, setUnmatchedOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pickerKey, setPickerKey] = useState(0);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [signals, setSignals] = useState<Set<SignalId>>(() => new Set(typeof window === "undefined" ? DEFAULT_SIGNALS : loadSignals()));
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [pattern, setPattern] = useState(loadPattern);
  const [patternDraft, setPatternDraft] = useState(pattern);
  const [calendars, setCalendars] = useState<{ id: string; summary: string }[]>([]);
  const [activeCalendars, setActiveCalendars] = useState<ReadonlySet<string>>(new Set());
  const [groups, setGroups] = useState<PersonGroup[]>([]);
  const [drafts, setDrafts] = useState<Record<string, DraftPerson>>({});
  const [range, setRange] = useState<DateRange>();
  const [travelBusy, setTravelBusy] = useState(false);
  const [buffers, setBuffers] = useState(storedBuffers);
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
  const proposalsByKey = useMemo(() => new Map(proposals.map((proposal) => [proposal.event.sourceEventKey, proposal] as const)), [proposals]);

  const other = useMemo(() => {
    const rank = (proposal: CalendarImportProposal) => (proposal.likelihood === "likely" ? 0 : proposal.likelihood === "unlikely" ? 2 : 1);
    // events with a detected person are handled in "Personen"; only unlikely ones and those without a person are listed singly
    const noPerson = new Set(groups.find((group) => group.key === "")?.eventKeys);
    return proposals
      .filter((proposal) => (proposal.likelihood === "unlikely" || (noPerson.has(proposal.event.sourceEventKey) && proposal.match.status !== "matched")) && proposal.status !== "discarded")
      .sort((a, b) => rank(a) - rank(b) || b.match.candidates.length - a.match.candidates.length || a.event.date.localeCompare(b.event.date));
  }, [proposals, groups]);
  const selected = proposals.filter((proposal) => proposal.selected);
  const ungrossed = selected.filter((proposal) => !proposal.gross);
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
    setRange(undefined);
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
    // with several calendars the user first says which one holds the LAA dates
    const all = new Set(found.length > 1 ? [] : found.map((calendar) => calendar.id));
    setCalendars(found);
    setActiveCalendars(all);
    await build(visibleEvents(result.events, all, found.length > 0, range), signals);
  }

  function toggleCalendar(id: string, on: boolean) {
    const next = new Set(activeCalendars);
    if (on) next.add(id); else next.delete(id);
    setActiveCalendars(next);
    void build(visibleEvents(events, next, true, range), signals);
  }

  function changeRange(next: DateRange | undefined) {
    setRange(next);
    if (events.length) void build(visibleEvents(events, activeCalendars, calendars.length > 0, next), signals);
  }

  function toggleSignal(id: SignalId, on: boolean) {
    const next = new Set(signals);
    if (on) next.add(id); else next.delete(id);
    setSignals(next);
    localStorage.setItem(SIGNALS_KEY, JSON.stringify([...next]));
    if (events.length) void build(visibleEvents(events, activeCalendars, calendars.length > 0, range), next);
  }

  function applyPattern() {
    const next = patternDraft.trim();
    setPatternDraft(next);
    if (next === pattern) return;
    setPattern(next);
    localStorage.setItem(PATTERN_KEY, next);
    if (events.length) void build(visibleEvents(events, activeCalendars, calendars.length > 0, range), signals, next);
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

  function editField(proposal: CalendarImportProposal, field: "date" | "startTime" | "endTime", value: string) {
    update(proposal.id, (current) => field === "date"
      ? editDate(current, value)
      : { ...current, event: { ...current.event, timeZoneStatus: "resolved" as const }, visit: { ...current.visit, [field]: value } });
  }

  /** Moves a loose event to a person and selects it; it leaves any other person it was grouped under. */
  function addEvent(group: PersonGroup, eventKey: string) {
    const target = group.resolution.kind === "existing" ? group.resolution.studentId : drafts[group.key]?.studentId;
    if (!target || !ctx) return;
    setProposals((current) => assignEvents(current, [eventKey], target, ctx).map((proposal) => proposal.event.sourceEventKey === eventKey && proposal.status !== "duplicate" && proposal.status !== "outside-cycle" ? { ...proposal, selected: true } : proposal));
    setGroups((current) => current.map((item) => item.key === group.key ? { ...item, eventKeys: [...item.eventKeys, eventKey] } : { ...item, eventKeys: item.eventKeys.filter((key) => key !== eventKey) }));
  }

  function changeBuffers(next: Buffers) {
    setBuffers(next);
    saveBuffers(next);
    if (proposals.some((proposal) => proposal.travelMin !== undefined)) void runTravel(proposals, next);
  }

  async function runTravel(list: CalendarImportProposal[], use = buffers) {
    setTravelBusy(true);
    try {
      const result = await applyTravelTimes(list, use);
      setProposals(result.proposals);
      const done = result.proposals.filter((proposal) => proposal.travelMin !== undefined).length;
      if (result.failed) toast.warning(`${result.failed} Termin${result.failed === 1 ? "" : "e"} ohne berechenbare Route. Zeiten bitte von Hand prüfen.`);
      else toast.success(`Abfahrtszeiten für ${done} Termin${done === 1 ? "" : "e"} berechnet.`);
    } catch {
      toast.error("Fahrzeiten konnten nicht berechnet werden. Bitte später erneut versuchen.");
    } finally {
      setTravelBusy(false);
    }
  }

  function departureTarget(value: string) {
    const school = value.startsWith("sc:") ? ctx?.schools.find((item) => item.id === value.slice(3)) : undefined;
    const location = school ? undefined : context?.startLocations.find((item) => item.id === value);
    const address = school?.address ?? location?.address;
    return address ? { address, locationId: location?.id } : undefined;
  }

  function changeDeparture(group: PersonGroup, value: string) {
    const to = departureTarget(value);
    const target = group.resolution.kind === "existing" ? group.resolution.studentId : drafts[group.key]?.studentId;
    if (!to || !target) return;
    const next = proposals.map((proposal) => proposal.visit.studentId === target
      ? { ...proposal, departureNote: undefined, departureLocked: undefined, visit: { ...proposal.visit, departure: to.address, departureStartLocationId: to.locationId, distanceKm: undefined } }
      : proposal);
    setProposals(next);
    if (next.some((proposal) => proposal.visit.studentId === target && proposal.travelMin !== undefined)) void runTravel(next);
  }

  /** Overrides the departure of one event only; later chaining leaves it alone. */
  function changeEventDeparture(row: CalendarImportProposal, value: string) {
    const to = departureTarget(value);
    if (!to) return;
    const next = proposals.map((proposal) => proposal.id === row.id
      ? { ...proposal, departureNote: undefined, departureLocked: true, visit: { ...proposal.visit, departure: to.address, departureStartLocationId: to.locationId, distanceKm: undefined } }
      : proposal);
    setProposals(next);
    if (row.travelMin !== undefined) void runTravel(next);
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

  const needsCalendar = hasLoaded && calendars.length > 1 && activeCalendars.size === 0;
  const calendarChoice = (
    <fieldset className="grid gap-2">
      <legend className="mb-1 font-medium">In welchem Kalender stehen Ihre LAA-Termine?</legend>
      {calendars.map((calendar) => {
        const count = events.filter((event) => event.sourceCalendarId === calendar.id).length;
        return (
          <div key={calendar.id} className="flex items-center gap-2">
            <Checkbox id={`calendar-source-${calendar.id}`} checked={activeCalendars.has(calendar.id)} onCheckedChange={(checked) => toggleCalendar(calendar.id, checked === true)} />
            <Label htmlFor={`calendar-source-${calendar.id}`} className="font-normal">{calendar.summary} <span className="text-muted-foreground">({count})</span></Label>
          </div>
        );
      })}
    </fieldset>
  );

  return (
    <>
      <Button type="button" variant="outline" className={triggerClassName} onClick={() => setOpen(true)}><CalendarDays className="size-4" aria-hidden />Kalendertermine importieren</Button>
      <Dialog open={open} onOpenChange={(value) => { setOpen(value); if (!value) reset(); }}>
        <DialogContent className={hasLoaded ? "sm:max-w-5xl" : "sm:max-w-3xl"}>
          <DialogHeader>
            <DialogTitle>Kalendertermine importieren</DialogTitle>
            <DialogDescription>Wählen Sie eine Kalenderquelle. Personen und Besuche werden erst nach Ihrer Bestätigung gespeichert.</DialogDescription>
          </DialogHeader>

          <div className={hasLoaded ? "grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start" : "grid gap-5"}>
            <aside className="grid gap-3 lg:sticky lg:top-0">
            {!context ? <p role="status">Daten des Durchgangs werden geladen …</p> : hasLoaded ? (
              <div className="grid gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-medium"><CheckCircle2 className="size-4 text-primary" aria-hidden />{visibleEvents(events, activeCalendars, calendars.length > 0, range).length} Kalendertermine geladen</span>
                  <Button type="button" variant="outline" size="sm" onClick={reset}><CalendarDays className="size-4" aria-hidden />Andere Quelle wählen</Button>
                </div>
                {calendars.length > 1 && activeCalendars.size > 0 && calendarChoice}
              </div>
            ) : <CalendarSourcePicker key={pickerKey} cycle={cycle} onEvents={(result) => void onEvents(result)} />}

            <details className="rounded-lg border p-3 text-sm" open={!!range || undefined}>
              <summary className="flex cursor-pointer items-center gap-2 font-medium"><CalendarRange className="size-4 text-primary" aria-hidden />Teilzeitraum importieren</summary>
              <div className="mt-3 grid gap-2">
                <p className="text-muted-foreground">Nur Termine in diesem Zeitraum werden gesucht und zugeordnet. Leer lassen für den ganzen Durchgang.</p>
                <div className="grid grid-cols-2 gap-2">
                  <div className="grid gap-1">
                    <Label htmlFor="range-from">Von</Label>
                    <Input id="range-from" type="date" value={range?.from ?? ""} onChange={(event) => changeRange({ from: event.currentTarget.value, to: range?.to ?? "" })} />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor="range-to">Bis</Label>
                    <Input id="range-to" type="date" value={range?.to ?? ""} onChange={(event) => changeRange({ from: range?.from ?? "", to: event.currentTarget.value })} />
                  </div>
                </div>
                {range && <Button type="button" variant="ghost" size="sm" onClick={() => changeRange(undefined)}>Zeitraum zurücksetzen</Button>}
              </div>
            </details>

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
                {groups.some((group) => group.key) && ctx && (
                  <section className="grid gap-3">
                    <h3 className="flex items-center gap-2 font-medium"><Users className="size-4 text-primary" aria-hidden />Gefundene LAAs</h3>
                    <p className="text-sm text-muted-foreground">Schalter an: Person samt Terminen übernehmen.</p>
                    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-primary/40 bg-primary/10 p-3">
                      <div className="min-w-48 flex-1">
                        <p className="text-sm font-medium">Kalenderzeiten sind reine Unterrichtszeiten</p>
                        <p className="text-sm text-muted-foreground">Vorher: Anfahrt + Vorbereitung. Nachher: Nachbesprechung + Rückfahrt.</p>
                      </div>
                      <BufferFields value={buffers} onChange={changeBuffers} />
                      <Button type="button" disabled={travelBusy} onClick={() => void runTravel(proposals)}>
                        <Route className="size-4" aria-hidden />{travelBusy ? "Berechne …" : "Abfahrtszeiten berechnen"}
                      </Button>
                    </div>
                    <CandidatePeopleList
                      groups={groups}
                      students={context?.students ?? []}
                      startLocations={context?.startLocations ?? []}
                      schools={ctx?.schools ?? []}
                      drafts={drafts}
                      proposals={proposalsByKey}
                      addable={other}
                      onResolve={resolveGroup}
                      onDraft={editDraft}
                      onDeparture={changeDeparture}
                      onEventDeparture={changeEventDeparture}
                      onToggle={(proposal, selected) => update(proposal.id, (current) => ({ ...current, selected }))}
                      onEdit={editField}
                      onAdd={addEvent}
                    />
                  </section>
                )}

                <section className="grid gap-3">
                  <h3 className="flex items-center gap-2 font-medium"><ListFilter className="size-4 text-primary" aria-hidden />Unsichere Termine ({other.length})</h3>
                  <p className="text-sm text-muted-foreground">Unwahrscheinliche Einträge und Termine ohne erkannte Person. Zuordnen oder ignorieren; Termine einer Person lassen sich auch dort hinzufügen.</p>
                  <Button type="button" variant="outline" aria-expanded={unmatchedOpen} onClick={() => setUnmatchedOpen((value) => !value)}>
                    {unmatchedOpen ? "Unsichere Termine ausblenden" : "Unsichere Termine prüfen"}
                  </Button>
                  {unmatchedOpen && ctx && (
                    <UnmatchedEventsList
                      proposals={other}
                      students={ctx.students}
                      onAssign={assign}
                      onEdit={editField}
                      onDiscard={(proposal) => update(proposal.id, (current) => ({ ...current, selected: false, status: "discarded" }))}
                    />
                  )}
                </section>
              </>
            )}
            {needsCalendar && (
              <div className="grid gap-3 rounded-lg border-2 border-primary p-4">
                <p className="font-medium">Schritt 2: Kalender auswählen</p>
                <p className="text-sm text-muted-foreground">Ihr Konto enthält mehrere Kalender. Wählen Sie den, in dem Ihre Unterrichtsbesuche stehen; weitere lassen sich später dazuschalten.</p>
                {calendarChoice}
              </div>
            )}
            {proposals.length === 0 && hasLoaded && !needsCalendar && <p className="text-sm text-muted-foreground">Keine datierten Kalendertermine für diesen Import gefunden.</p>}
            {proposals.length === 0 && !hasLoaded && issues.length === 0 && skippedRecurring === 0 && <p className="text-sm text-muted-foreground">Wählen Sie eine Quelle und laden Sie Termine für {cycle.startDate} bis {cycle.endDate}.</p>}
                       </div>
          </div>

          <DialogFooter>
            {ungrossed.length > 0 && (
              <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground sm:mr-auto">
                {ungrossed.length} Termin{ungrossed.length === 1 ? "" : "e"} nur mit Unterrichtszeit, ohne Fahrzeiten.
                <Button type="button" variant="outline" size="sm" disabled={travelBusy} onClick={() => void runTravel(proposals)}>
                  <Route className="size-4" aria-hidden />{travelBusy ? "Berechne …" : "Jetzt berechnen"}
                </Button>
              </p>
            )}
            <Button type="button" variant="outline" onClick={() => { setOpen(false); reset(); }}>Abbrechen</Button>
            {proposals.length > 0 && <Button type="button" disabled={busy || !canConfirm} onClick={() => void confirm()}>{busy ? "Wird übernommen …" : `${selected.length} Besuche übernehmen`}</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
