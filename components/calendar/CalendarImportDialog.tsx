"use client";

import { useMemo, useState } from "react";
import { CalendarDays } from "lucide-react";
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
import { UnmatchedEventsList } from "@/components/calendar/UnmatchedEventsList";
import { createCalendarProposals, confirmCalendarProposals, proposalCanBeConfirmed, updateProposalStudent, type ProposalContext } from "@/lib/calendar/import";
import { db } from "@/lib/db/db";
import { useLiveQuery } from "dexie-react-hooks";
import type { CourseCycle } from "@/lib/db/types";
import type { CalendarImportProposal, CalendarParseResult } from "@/lib/calendar/types";

const todayISO = () => new Date().toLocaleDateString("sv-SE");

export function CalendarImportDialog({ cycle }: { cycle: CourseCycle }) {
  const [open, setOpen] = useState(false);
  const [proposals, setProposals] = useState<CalendarImportProposal[]>([]);
  const [issues, setIssues] = useState<string[]>([]);
  const [skippedRecurring, setSkippedRecurring] = useState(0);
  const [unmatchedOpen, setUnmatchedOpen] = useState(false);
  const [confirmedPast, setConfirmedPast] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pickerKey, setPickerKey] = useState(0);
  const [hasLoaded, setHasLoaded] = useState(false);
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

  const likely = useMemo(() => proposals.filter((proposal) => proposal.match.status === "matched" && proposal.status !== "discarded"), [proposals]);
  const other = useMemo(() => proposals.filter((proposal) => proposal.match.status !== "matched" && proposal.status !== "discarded"), [proposals]);
  const selected = proposals.filter((proposal) => proposal.selected);
  const selectedPast = selected.some((proposal) => proposal.visit.date <= todayISO());
  const canConfirm = selected.length > 0 && selected.every(proposalCanBeConfirmed) && (!selectedPast || confirmedPast);

  function reset() {
    setProposals([]);
    setIssues([]);
    setSkippedRecurring(0);
    setUnmatchedOpen(false);
    setConfirmedPast(false);
    setBusy(false);
    setHasLoaded(false);
    setPickerKey((key) => key + 1);
  }

  async function onEvents(result: CalendarParseResult) {
    if (!context) return;
    setIssues(result.issues);
    setSkippedRecurring(result.skippedRecurring);
    setHasLoaded(true);
    setConfirmedPast(false);
    setProposals(await createCalendarProposals(result.events, context));
  }

  function update(id: string, change: (proposal: CalendarImportProposal) => CalendarImportProposal) {
    setProposals((current) => current.map((proposal) => proposal.id === id ? change(proposal) : proposal));
  }

  function assign(proposal: CalendarImportProposal, studentId?: string) {
    if (!context) return;
    update(proposal.id, (current) => updateProposalStudent(current, studentId, context));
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
      const created = await confirmCalendarProposals(proposals, confirmedPast);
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
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Kalendertermine importieren</DialogTitle>
            <DialogDescription>Wählen Sie Kalenderquelle. Kein Besuch wird ohne Ihre Bestätigung gespeichert.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-5">
            {context ? <CalendarSourcePicker key={pickerKey} cycle={cycle} onEvents={(result) => void onEvents(result)} /> : <p role="status">Zyklusdaten werden geladen …</p>}

            {(issues.length > 0 || skippedRecurring > 0) && (
              <Alert>
                <AlertTitle>Kalender geprüft</AlertTitle>
                <AlertDescription className="grid gap-1">
                  {issues.map((issue, index) => <p key={`${issue}-${index}`}>{issue}</p>)}
                  {skippedRecurring > 0 && <p>{skippedRecurring} Serientermin(e) ohne einzelne Termine wurden übersprungen.</p>}
                </AlertDescription>
              </Alert>
            )}

            {proposals.length > 0 && (
              <>
                <section className="grid gap-3">
                  <h3 className="font-medium">Wahrscheinliche Unterrichtsbesuche ({likely.length})</h3>
                  {likely.length === 0 ? <p className="text-sm text-muted-foreground">Keine eindeutigen Zuordnungen gefunden.</p> : (
                    <ul className="grid gap-3">
                      {likely.map((proposal) => (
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
                              <Label htmlFor={`calendar-student-${proposal.id}`}>Lehramtsanwärter(in)</Label>
                              <Select
                                value={proposal.visit.studentId ?? "__unassigned__"}
                                onValueChange={(value) => assign(proposal, value === "__unassigned__" ? undefined : value as string)}
                              >
                                <SelectTrigger id={`calendar-student-${proposal.id}`} className="w-full">
                                  <SelectValue placeholder="Person zuordnen" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="__unassigned__">Nicht zugeordnet</SelectItem>
                                  {context?.students.map((student) => <SelectItem key={student.id} value={student.id}>{student.name}</SelectItem>)}
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="grid gap-1">
                              <Label htmlFor={`calendar-date-${proposal.id}`}>Datum</Label>
                              <Input id={`calendar-date-${proposal.id}`} type="date" value={proposal.visit.date} onChange={(event) => update(proposal.id, (current) => editDate(current, event.currentTarget.value))} />
                            </div>
                            <div className="grid gap-1">
                              <Label htmlFor={`calendar-start-${proposal.id}`}>Beginn</Label>
                              <Input id={`calendar-start-${proposal.id}`} type="time" value={proposal.visit.startTime} onChange={(event) => update(proposal.id, (current) => ({
                                ...current,
                                event: { ...current.event, timeZoneStatus: "resolved" as const },
                                visit: { ...current.visit, startTime: event.currentTarget.value },
                              }))} />
                            </div>
                            <div className="grid gap-1">
                              <Label htmlFor={`calendar-end-${proposal.id}`}>Ende</Label>
                              <Input id={`calendar-end-${proposal.id}`} type="time" value={proposal.visit.endTime} onChange={(event) => update(proposal.id, (current) => ({
                                ...current,
                                event: { ...current.event, timeZoneStatus: "resolved" as const },
                                visit: { ...current.visit, endTime: event.currentTarget.value },
                              }))} />
                            </div>
                          </div>
                          {proposal.event.description && <Textarea aria-label="Terminbeschreibung" readOnly value={proposal.event.description} rows={2} />}
                          {proposal.event.timeZoneStatus === "unresolved" && <p role="alert" className="text-sm text-destructive">Zeitzone unbekannt. Korrigieren Sie Datum oder Uhrzeit vor der Übernahme.</p>}
                          {(!proposal.visit.departure.street || !proposal.visit.destination.street) && <p role="alert" className="text-sm text-destructive">Startort oder Schuladresse fehlt. Ergänzen Sie die Angaben im Profil oder bei der Schule.</p>}
                          {!proposal.visit.distanceKm && <p className="text-sm text-muted-foreground">Entfernung nicht im Cache; wird im bestehenden Besuchsablauf ergänzt.</p>}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="grid gap-3">
                  <Button type="button" variant="outline" aria-expanded={unmatchedOpen} onClick={() => setUnmatchedOpen((value) => !value)}>
                    {unmatchedOpen ? "Weitere Termine ausblenden" : `Weitere Termine prüfen (${other.length})`}
                  </Button>
                  {unmatchedOpen && context && (
                    <UnmatchedEventsList
                      proposals={other}
                      students={context.students}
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

                {selectedPast && (
                  <div className="flex items-start gap-2">
                    <Checkbox id="calendar-confirm-past" checked={confirmedPast} onCheckedChange={(checked) => setConfirmedPast(checked === true)} />
                    <Label htmlFor="calendar-confirm-past" className="font-normal">Ich bestätige, dass ausgewählte vergangene Termine stattgefunden haben.</Label>
                  </div>
                )}
              </>
            )}
            {proposals.length === 0 && hasLoaded && <p className="text-sm text-muted-foreground">Keine datierten Kalendertermine für diesen Import gefunden.</p>}
            {proposals.length === 0 && !hasLoaded && issues.length === 0 && skippedRecurring === 0 && <p className="text-sm text-muted-foreground">Wählen Sie eine Quelle und laden Sie Termine für {cycle.startDate} bis {cycle.endDate}.</p>}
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
