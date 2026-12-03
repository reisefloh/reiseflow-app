"use client";

import { Fragment, useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useSearchParams } from "next/navigation";
import { format, parseISO } from "date-fns";
import { de } from "date-fns/locale";
import { Briefcase, CalendarDays, ChevronDown, ChevronRight, Clock, Pencil, Plus, Route, School, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Coach } from "@/components/Coach";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { db } from "@/lib/db/db";
import { countVisitsOfStudent, deleteStudent } from "@/lib/db/cycle";
import { deleteVisit, setPlanned, sortVisits, todayISO } from "@/lib/db/visits";
import { precomputeDistances } from "@/lib/distance/precompute";
import type { CourseCycle, Student, Visit } from "@/lib/db/types";
import { MultiDateDialog } from "@/components/visits/MultiDateDialog";
import { VisitDialog } from "@/components/visits/VisitDialog";
import { RecalcDistanceButton } from "@/components/visits/RecalcDistanceButton";
import { StudentDialog } from "./StudentDialog";
import { isClaimed } from "@/lib/calc/calc";
import { useCycleForecast } from "./useCycleForecast";

const OTHER = "__other__";

function StudentVisits({ title, visits, focusId, onEdit, onDelete }: { title: string; visits: Visit[]; focusId?: string; onEdit: (v: Visit) => void; onDelete: (v: Visit) => void }) {
  return (
    <div className="grid gap-2 pb-2 pl-5">
      <h3 className="text-sm font-medium">{title} ({visits.length})</h3>
      {visits.length === 0 ? <p className="text-sm text-muted-foreground">Noch nichts eingetragen.</p> : <VisitRows visits={visits} focusId={focusId} onEdit={onEdit} onDelete={onDelete} />}
    </div>
  );
}

function VisitRows({ visits, focusId, onEdit, onDelete }: { visits: Visit[]; focusId?: string; onEdit: (v: Visit) => void; onDelete: (v: Visit) => void }) {
  return (
    <ul className="grid gap-2">
      {visits.map((v) => (
        <li key={v.id} data-visit={v.id} className={cn("flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2", v.id === focusId && "border-primary ring-2 ring-primary/30")}>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="flex items-center gap-1.5 font-medium">
              <CalendarDays className="size-4 text-muted-foreground" aria-hidden />
              {format(parseISO(v.date), "EEE, dd.MM.yyyy", { locale: de })}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="size-4 text-muted-foreground" aria-hidden />
              {v.startTime}–{v.endTime}
            </span>
            <span className="flex items-center gap-1.5">
              <Route className="size-4 text-muted-foreground" aria-hidden />
              {v.distanceKm ? `${v.distanceKm} km` : (
                <>
                  <Badge variant="destructive">km fehlt</Badge>
                  <RecalcDistanceButton visit={v} />
                </>
              )}
            </span>
            <Badge variant="secondary">{v.purpose}</Badge>
            {v.planned && v.date < todayISO() && <Badge variant="destructive">überfällig</Badge>}
            {v.planned && v.date >= todayISO() && <Badge variant="outline" className="border-warning/40 bg-warning/10 text-warning">geplant</Badge>}
          </div>
          <div className="flex items-center gap-1">
            <Label className="mr-2 gap-2 font-normal">
              <Switch className="data-checked:bg-success" checked={!v.planned} onCheckedChange={(c) => setPlanned(v.id, !c)} aria-label="Durchgeführt" />
              Durchgeführt
            </Label>
            <Button size="icon-sm" variant="ghost" aria-label="Besuch bearbeiten" title="Bearbeiten" onClick={() => onEdit(v)}><Pencil className="size-4" aria-hidden /></Button>
            <Button size="icon-sm" variant="ghost" aria-label="Besuch löschen" title="Löschen" onClick={() => onDelete(v)}><Trash2 className="size-4" aria-hidden /></Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function StudentList({ cycle }: { cycle: CourseCycle }) {
  const students = useLiveQuery(() => db.students.where("cycleId").equals(cycle.id).toArray(), [cycle.id]);
  const schools = useLiveQuery(() => db.schools.where("cycleId").equals(cycle.id).toArray(), [cycle.id]);
  const visits = useLiveQuery(() => db.visits.where("cycleId").equals(cycle.id).toArray(), [cycle.id]);
  const fc = useCycleForecast(cycle);
  const [editing, setEditing] = useState<Student | null>(null);
  const [adding, setAdding] = useState(false);
  const [quick, setQuick] = useState<Student | null>(null);
  const [toDelete, setToDelete] = useState<{ s: Student; n: number } | null>(null);
  const [progress, setProgress] = useState<string>("");
  const [toggled, setToggled] = useState<Set<string>>(new Set());
  const [visitDlg, setVisitDlg] = useState<{ visit?: Visit; studentId?: string } | null>(null);
  const [delVisit, setDelVisit] = useState<Visit | null>(null);
  // /zyklus?besuch=<id> (from a row of the Abrechnung): that person's visits start open and the visit is marked
  const focus = useSearchParams().get("besuch") ?? undefined;
  const focusRow = visits?.find((v) => v.id === focus);
  const focusKey = focusRow ? (focusRow.studentId ?? OTHER) : undefined;
  const open = toggled;
  // a newly focused visit always unfolds its person, even if that person was opened by hand before
  const [seenFocus, setSeenFocus] = useState<string | undefined>();
  if (focusKey && focus !== seenFocus) {
    setSeenFocus(focus);
    if (!toggled.has(focusKey)) setToggled(new Set(toggled).add(focusKey));
  }
  useEffect(() => {
    if (!focusKey) return;
    // list and card layout both render the visit; scroll to the visible one
    const t = setTimeout(() => [...document.querySelectorAll<HTMLElement>(`[data-visit="${focus}"]`)].find((el) => el.offsetParent)?.scrollIntoView({ block: "center" }), 100);
    return () => clearTimeout(t);
  }, [focusKey, focus]);
  const toggle = (id: string) =>
    setToggled((o) => {
      const n = new Set(o);
      if (!n.delete(id)) n.add(id);
      return n;
    });

  if (!students || !schools) return <div className="h-40 animate-pulse rounded-lg bg-muted" aria-label="Lädt" />;
  const schoolOf = (id: string) => schools.find((s) => s.id === id);
  const schoolName = (id: string) => schoolOf(id)?.name ?? "–";
  const countOf = (id: string) => visits?.filter((v) => v.studentId === id && isClaimed(v)).length ?? 0;
  const others = sortVisits((visits ?? []).filter((v) => !v.studentId));

  async function afterSave() {
    setProgress("Entfernungen werden vorbereitet …");
    await precomputeDistances(cycle.id, (d, t) => setProgress(`Entfernungen werden vorbereitet … ${d} von ${t}`));
    setProgress("");
  }

  async function askDelete(s: Student) {
    const n = await countVisitsOfStudent(s.id);
    if (n === 0) {
      await deleteStudent(s.id);
      toast.success("Lehramtsanwärter(in) entfernt.");
    } else setToDelete({ s, n });
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-medium"><Users className="size-5" aria-hidden />Lehramtsanwärter(innen) ({students.length})</h2>
        <div className="flex w-full flex-wrap gap-2 md:w-auto">
          <Coach
            show={students.length === 0}
            step={2}
            side="left"
            title="Lehramtsanwärter(in) hinzufügen"
            text="Legen Sie Ihre Lehramtsanwärter(innen) mit ihrer Schule an. Danach können Sie Besuche planen oder eintragen."
          >
            <Button variant={students.length ? "outline" : "default"} onClick={() => setAdding(true)}><UserPlus className="size-4" aria-hidden />Lehramtsanwärter(in) hinzufügen</Button>
          </Coach>
        </div>
      </div>
      {progress && <p className="text-sm text-muted-foreground" aria-live="polite">{progress}</p>}
      {students.length === 0 && (
        <div className="grid gap-2 rounded-lg border border-dashed p-6 text-sm">
          <p className="font-medium">So starten Sie:</p>
          <ol className="list-decimal pl-5 text-muted-foreground">
            <li>Lehramtsanwärter(in) mit Schule hinzufügen</li>
            <li>Besuche planen oder direkt eintragen</li>
            <li>Unter „Abrechnung“ prüfen und als Excel exportieren</li>
          </ol>
        </div>
      )}
      <div className="grid gap-3 md:hidden">
        {students.map((s) => {
          const school = schoolOf(s.schoolId);
          return (
            <div key={s.id} className="grid gap-3 rounded-xl border p-3">
              <button type="button" className="flex min-h-11 w-full items-start gap-2 text-left" aria-expanded={open.has(s.id)} onClick={() => toggle(s.id)}>
                {open.has(s.id) ? <ChevronDown className="mt-0.5 size-5 shrink-0" aria-hidden /> : <ChevronRight className="mt-0.5 size-5 shrink-0" aria-hidden />}
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{s.name}</span>
                  <span className="mt-1 flex items-start gap-1 text-sm text-muted-foreground"><School className="mt-0.5 size-4 shrink-0" aria-hidden />{schoolName(s.schoolId)}</span>
                  {school && <span className="ml-5 block text-xs text-muted-foreground">{school.address.street}, {school.address.postcode} {school.address.city}</span>}
                </span>
                <span className="shrink-0 text-sm tabular-nums">{countOf(s.id)}{fc && ` / ${fc.target}`}</span>
              </button>
              <div className="flex gap-2">
                <Button className="flex-1" onClick={() => setQuick(s)}><Plus className="size-4" aria-hidden />Besuch</Button>
                <Button size="icon" variant="outline" aria-label={`${s.name} bearbeiten`} onClick={() => setEditing(s)}><Pencil className="size-4" aria-hidden /></Button>
                <Button size="icon" variant="outline" aria-label={`${s.name} entfernen`} onClick={() => askDelete(s)}><Trash2 className="size-4" aria-hidden /></Button>
              </div>
              {open.has(s.id) && <StudentVisits focusId={focus} title={`Besuche bei ${s.name}`} visits={sortVisits((visits ?? []).filter((v) => v.studentId === s.id))} onEdit={(v) => setVisitDlg({ visit: v })} onDelete={setDelVisit} />}
            </div>
          );
        })}
        <div className="grid gap-3 rounded-xl border p-3">
          <button type="button" className="flex min-h-11 w-full items-center gap-2 text-left" aria-expanded={open.has(OTHER)} onClick={() => toggle(OTHER)}>
            {open.has(OTHER) ? <ChevronDown className="size-5 shrink-0" aria-hidden /> : <ChevronRight className="size-5 shrink-0" aria-hidden />}
            <Briefcase className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">Sonstige Dienstgeschäfte</span>
              <span className="block text-sm text-muted-foreground">Besuche ohne Lehramtsanwärter(in)</span>
            </span>
            <span className="shrink-0 text-sm tabular-nums">{others.length}</span>
          </button>
          <Button variant="outline" onClick={() => setVisitDlg({})}><Plus className="size-4" aria-hidden />Eintrag</Button>
          {open.has(OTHER) && <StudentVisits focusId={focus} title="Sonstige Dienstgeschäfte" visits={others} onEdit={(v) => setVisitDlg({ visit: v })} onDelete={setDelVisit} />}
        </div>
      </div>
      <div className="max-md:hidden">
      <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Schule</TableHead>
              <TableHead>Besuche</TableHead>
              <TableHead className="text-right">Aktionen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {students.map((s) => (
              <Fragment key={s.id}>
                <TableRow className={cn("cursor-pointer", open.has(s.id) && "border-b-0 bg-muted/50")} onClick={() => toggle(s.id)}>
                  <TableCell className="font-medium">
                    <button
                      type="button"
                      className="flex items-center gap-1 text-left"
                      aria-expanded={open.has(s.id)}
                      title={open.has(s.id) ? "Besuche ausblenden" : "Besuche anzeigen"}
                      onClick={(e) => { e.stopPropagation(); toggle(s.id); }}
                    >
                      {open.has(s.id) ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                      {s.name}
                    </button>
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <span className="flex items-center gap-1"><School className="size-4 shrink-0 text-muted-foreground" aria-hidden />{schoolName(s.schoolId)}</span>
                    {schoolOf(s.schoolId) && (
                      <div className="ml-5 text-xs text-muted-foreground">
                        {schoolOf(s.schoolId)!.address.street}, {schoolOf(s.schoolId)!.address.postcode} {schoolOf(s.schoolId)!.address.city}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>{countOf(s.id)}{fc && ` / ${fc.target}`}</TableCell>
                  <TableCell className="space-x-1 text-right" onClick={(e) => e.stopPropagation()}>
                    <Button size="sm" onClick={() => setQuick(s)}><Plus className="size-4" aria-hidden />Besuch</Button>
                    <Button size="icon-sm" variant="ghost" aria-label={`${s.name} bearbeiten`} title="Bearbeiten" onClick={() => setEditing(s)}><Pencil className="size-4" aria-hidden /></Button>
                    <Button size="icon-sm" variant="ghost" aria-label={`${s.name} entfernen`} title="Entfernen" onClick={() => askDelete(s)}><Trash2 className="size-4" aria-hidden /></Button>
                  </TableCell>
                </TableRow>
                {open.has(s.id) && (
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableCell colSpan={4} className="whitespace-normal">
                      <StudentVisits focusId={focus} title={`Besuche bei ${s.name}`} visits={sortVisits((visits ?? []).filter((v) => v.studentId === s.id))} onEdit={(v) => setVisitDlg({ visit: v })} onDelete={setDelVisit} />
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            ))}
            <TableRow className={cn("cursor-pointer", open.has(OTHER) && "border-b-0 bg-muted/50")} onClick={() => toggle(OTHER)}>
              <TableCell className="font-medium">
                <button
                  type="button"
                  className="flex items-center gap-1 text-left"
                  aria-expanded={open.has(OTHER)}
                  onClick={(e) => { e.stopPropagation(); toggle(OTHER); }}
                >
                  {open.has(OTHER) ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                  <Briefcase className="size-4 text-muted-foreground" aria-hidden />
                  Sonstige Dienstgeschäfte
                </button>
              </TableCell>
              <TableCell className="whitespace-normal text-muted-foreground">Besuche ohne Lehramtsanwärter(in)</TableCell>
              <TableCell>{others.length}</TableCell>
              <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                <Button size="sm" variant="outline" onClick={() => setVisitDlg({})}><Plus className="size-4" aria-hidden />Eintrag</Button>
              </TableCell>
            </TableRow>
            {open.has(OTHER) && (
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableCell colSpan={4} className="whitespace-normal">
                  <StudentVisits focusId={focus} title="Sonstige Dienstgeschäfte" visits={others} onEdit={(v) => setVisitDlg({ visit: v })} onDelete={setDelVisit} />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <VisitDialog target={visitDlg} onClose={() => setVisitDlg(null)} />
      <Dialog open={!!delVisit} onOpenChange={(o) => !o && setDelVisit(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Besuch löschen?</DialogTitle>
            <DialogDescription>Dieser Besuch wird entfernt.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDelVisit(null)}>Abbrechen</Button>
            <Button variant="destructive" onClick={async () => { await deleteVisit(delVisit!.id); setDelVisit(null); }}>Löschen</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <StudentDialog
        open={adding || !!editing}
        onOpenChange={(o) => { if (!o) { setAdding(false); setEditing(null); } }}
        cycleId={cycle.id}
        schools={schools}
        student={editing ?? undefined}
        onSaved={afterSave}
      />
      <MultiDateDialog student={quick} onClose={() => setQuick(null)} onDetails={(s) => { setQuick(null); setVisitDlg({ studentId: s.id }); }} />
      <Dialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Lehramtsanwärter(in) entfernen?</DialogTitle>
            <DialogDescription>
              {toDelete?.s.name} hat {toDelete?.n} Besuch(e). Die Besuche bleiben erhalten, nur die Zuordnung entfällt.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToDelete(null)}>Abbrechen</Button>
            <Button variant="destructive" onClick={async () => { await deleteStudent(toDelete!.s.id); setToDelete(null); }}>
              Entfernen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
