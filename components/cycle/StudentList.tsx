"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useSearchParams } from "next/navigation";
import { format, parseISO } from "date-fns";
import { de } from "date-fns/locale";
import { Briefcase, CalendarDays, ChevronDown, ChevronRight, Clock, FileDown, FileSpreadsheet, FileText, Pencil, Plus, Printer, Route, School, Trash2, UserPlus, Users } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MoreActions } from "@/components/cycle/MoreActions";
import { GrossTimesButton } from "@/components/cycle/GrossTimesButton";
import { grossText } from "@/lib/calendar/travel";
import { downloadBlob, printStudentList, studentListDocx, studentListXlsx } from "@/lib/export/studentList";
import { toast } from "sonner";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { DeadlineBadge } from "@/components/cycle/DeadlineBanner";
import { Button } from "@/components/ui/button";
import { Coach } from "@/components/Coach";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { db } from "@/lib/db/db";
import { countVisitsOfStudent, deleteStudent } from "@/lib/db/cycle";
import { deleteVisit, sortVisits } from "@/lib/db/visits";
import { precomputeDistances } from "@/lib/distance/precompute";
import type { CourseCycle, Student, Visit } from "@/lib/db/types";
import { upcomingPlannedVisits } from "@/lib/export/visitSharing";
import { MultiDateDialog } from "@/components/visits/MultiDateDialog";
import { VisitDialog } from "@/components/visits/VisitDialog";
import { RecalcDistanceButton } from "@/components/visits/RecalcDistanceButton";
import { StudentDialog } from "./StudentDialog";
import { ShareVisitsButton } from "./ShareVisitsButton";
import { CalendarImportDialog } from "@/components/calendar/CalendarImportDialog";

/** Zooms briefly when the number changes (not on first render). */
function PopCount({ n }: { n: number }) {
  const prev = useRef(n);
  const [pop, setPop] = useState(0);
  useEffect(() => {
    if (prev.current !== n) setPop((k) => k + 1);
    prev.current = n;
  }, [n]);
  return <span key={pop} className={cn("inline-block text-lg font-semibold tabular-nums text-primary", pop > 0 && "animate-in zoom-in-150 duration-500 motion-reduce:animate-none")}>{n}</span>;
}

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
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 [overflow-wrap:anywhere]">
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
            {v.planned && <Badge variant="outline" className="border-warning/40 bg-warning/10 text-warning">geplant</Badge>}
            {v.autoConfirmed && <Badge variant="outline">automatisch übernommen</Badge>}
            <DeadlineBadge visit={v} />
            {v.gross && <p className="basis-full text-xs text-muted-foreground">{grossText(v.gross)}</p>}
          </div>
          <div className="flex items-center gap-1">
            <Button size="icon-sm" variant="ghost" aria-label="Besuch bearbeiten" title="Bearbeiten" onClick={() => onEdit(v)}><Pencil className="size-4" aria-hidden /></Button>
            <Button size="icon-sm" variant="ghost" className="text-destructive hover:text-destructive" aria-label="Besuch löschen" title="Besuch löschen, z. B. wenn er ausgefallen ist" onClick={() => onDelete(v)}><Trash2 className="size-4" aria-hidden /></Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function StudentList({ cycle }: { cycle: CourseCycle }) {
  const rawStudents = useLiveQuery(() => db.students.where("cycleId").equals(cycle.id).toArray(), [cycle.id]);
  const schools = useLiveQuery(() => db.schools.where("cycleId").equals(cycle.id).toArray(), [cycle.id]);
  const visits = useLiveQuery(() => db.visits.where("cycleId").equals(cycle.id).toArray(), [cycle.id]);
  const [editing, setEditing] = useState<Student | null>(null);
  const [grossOpen, setGrossOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [showOtherManual, setShowOtherManual] = useState(false);
  const [studentsDone, setStudentsDone] = useState(false);
  const guideVisit = studentsDone && (visits ?? []).length === 0;
  const [quick, setQuick] = useState<Student | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<{ s: Student; n: number } | null>(null);
  const [progress, setProgress] = useState<string>("");
  const [toggled, setToggled] = useState<Set<string>>(new Set());
  const [visitDlg, setVisitDlg] = useState<{ visit?: Visit; studentId?: string } | null>(null);
  const [delVisit, setDelVisit] = useState<Visit | null>(null);
  const [sort, setSort] = useState<"name" | "visit">("name");
  // /zyklus?besuch=<id> (from a row of the Abrechnung): that person's visits start open and the visit is marked
  const focus = useSearchParams().get("besuch") ?? undefined;
  const focusRow = visits?.find((v) => v.id === focus);
  const focusKey = focusRow ? (focusRow.studentId ?? OTHER) : undefined;
  const open = toggled;
  const showOther = showOtherManual || (visits ?? []).some((v) => !v.studentId);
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

  const students = rawStudents;
  if (!students || !schools) return <div className="h-40 animate-pulse rounded-lg bg-muted" aria-label="Lädt" />;
  const schoolOf = (id: string) => schools.find((s) => s.id === id);
  const schoolName = (id: string) => schoolOf(id)?.name ?? "–";
  const countOf = (id: string) => visits?.filter((v) => v.studentId === id).length ?? 0;
  const now = new Date();
  const today = format(now, "yyyy-MM-dd");
  const time = format(now, "HH:mm");
  const shareVisits = new Map(students.map((s) => [s.id, upcomingPlannedVisits(visits ?? [], s.id, today, time)]));
  const nextVisit = (id: string) => {
    const v = shareVisits.get(id)?.[0];
    return v ? `${v.date} ${v.startTime}` : undefined;
  };
  const byName = (a: Student, b: Student) => a.name.localeCompare(b.name, "de", { sensitivity: "base" });
  const sorted = [...students].sort((a, b) => {
    if (sort === "visit") {
      const x = nextVisit(a.id), y = nextVisit(b.id);
      if (x !== y) return x === undefined ? 1 : y === undefined ? -1 : x < y ? -1 : 1;
    }
    return byName(a, b);
  });
  // when sorting by date: first person without an upcoming visit starts the name-sorted rest
  const restStart = sort === "visit" ? sorted.findIndex((s) => nextVisit(s.id) === undefined) : -1;
  const restId = restStart > 0 ? sorted[restStart].id : undefined;
  const restNote = "Keine weiteren anstehenden Termine – der Rest ist nach Name sortiert";
  const others = sortVisits((visits ?? []).filter((v) => !v.studentId));

  async function exportList(kind: "print" | "xlsx" | "docx") {
    const rows = students!.map((s) => ({ name: s.name, school: schoolName(s.schoolId) }));
    const title = `Lehramtsanwärter(innen) – ${cycle.name}`;
    const base = `LAA_${cycle.name}`.replace(/[^\p{L}\p{N}_-]+/gu, "_");
    try {
      if (kind === "print") {
        if (!printStudentList(rows, title)) toast.error("Das Druckfenster wurde blockiert.");
      } else if (kind === "xlsx") downloadBlob(await studentListXlsx(rows, title), `${base}.xlsx`);
      else downloadBlob(await studentListDocx(rows, title), `${base}.docx`);
    } catch {
      toast.error("Die Liste konnte nicht erstellt werden.");
    }
  }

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
        <h2 className="flex min-w-0 items-center gap-2 text-lg font-medium [overflow-wrap:anywhere]"><Users className="size-5 shrink-0" aria-hidden />Lehramtsanwärter(innen) ({students.length})</h2>
        {students.length > 0 && (
          <div className="flex w-full items-center gap-2 md:w-auto">
            <GrossTimesButton cycleId={cycle.id} open={grossOpen} onOpenChange={setGrossOpen} triggerClassName="max-md:hidden" />
            <Popover>
              <PopoverTrigger render={<Button variant="outline" className="max-md:hidden" />}><FileDown className="size-4" aria-hidden />Export</PopoverTrigger>
              <PopoverContent align="end" className="grid w-48 gap-1 p-1">
                <Button variant="ghost" className="justify-start" onClick={() => exportList("print")}><Printer className="size-4" aria-hidden />Drucken (PDF)</Button>
                <Button variant="ghost" className="justify-start" onClick={() => exportList("xlsx")}><FileSpreadsheet className="size-4" aria-hidden />Excel</Button>
                <Button variant="ghost" className="justify-start" onClick={() => exportList("docx")}><FileText className="size-4" aria-hidden />Word</Button>
              </PopoverContent>
            </Popover>
            <Button className="max-md:flex-1" onClick={() => setAdding(true)}><UserPlus className="size-4" aria-hidden />LAA hinzufügen</Button>
            <MoreActions className="md:hidden" actions={[
              { label: "Brutto berechnen", icon: <Route className="size-4" aria-hidden />, onSelect: () => setGrossOpen(true) },
              { label: "Drucken (PDF)", icon: <Printer className="size-4" aria-hidden />, onSelect: () => exportList("print") },
              { label: "Excel", icon: <FileSpreadsheet className="size-4" aria-hidden />, onSelect: () => exportList("xlsx") },
              { label: "Word", icon: <FileText className="size-4" aria-hidden />, onSelect: () => exportList("docx") },
            ]} />
          </div>
        )}
      </div>
      {students.length > 1 && (
        <label className="flex items-center gap-2 text-sm">
          Sortieren nach
          <select className="h-9 rounded-md border bg-background px-2" value={sort} onChange={(e) => setSort(e.target.value as "name" | "visit")}>
            <option value="name">Name</option>
            <option value="visit">Nächster Besuchstermin</option>
          </select>
        </label>
      )}
      {progress && <p className="text-sm text-muted-foreground" aria-live="polite">{progress}</p>}
      {(visits ?? []).length === 0 && (
        <ol className="grid gap-2 rounded-lg border bg-muted/30 p-4 text-sm">
          <li className="font-medium">So geht es weiter</li>
          {[
            { done: studentsDone, title: students.length ? `Lehramtsanwärter(innen) anlegen (${students.length})` : "Lehramtsanwärter(in) mit Schule anlegen", action: <span className="flex max-w-full min-w-0 flex-wrap gap-2"><Coach show={!adding && !students.length} side="top" title="Lehramtsanwärter(in) hinzufügen" text="Legen Sie Ihre Lehramtsanwärter(innen) mit ihrer Schule an oder importieren Sie sie aus dem Kalender."><Button variant={students.length ? "outline" : "default"} onClick={() => setAdding(true)}><UserPlus className="size-4" aria-hidden />Lehramtsanwärter(in) hinzufügen</Button></Coach>{students.length > 0 ? <Button onClick={() => setStudentsDone(true)}>Alle angelegt, weiter</Button> : <CalendarImportDialog cycle={cycle} />}</span> },
            { done: false, title: "Besuche eintragen oder importieren", action: students.length > 0 ? <CalendarImportDialog cycle={cycle} /> : null },
            { done: false, title: "Unter „Abrechnung“ prüfen und als Excel exportieren", action: null },
          ].map((s, i, all) => {
            const active = !s.done && all.slice(0, i).every((p) => p.done);
            return (
              <li key={s.title} className={`flex flex-wrap items-center gap-3 rounded-md p-2 ${active ? "bg-background ring-1 ring-primary" : ""}`}>
                <span className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${s.done ? "bg-success text-white" : active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{s.done ? "✓" : i + 1}</span>
                <span className={`min-w-0 flex-1 ${active ? "font-medium" : "text-muted-foreground"}`}>{s.title}</span>
                {active && s.action}
              </li>
            );
          })}
        </ol>
      )}
      <div className="grid gap-3 md:hidden">
        {sorted.map((s) => {
          const school = schoolOf(s.schoolId);
          return (
            <Fragment key={s.id}>
            {s.id === restId && <p role="separator" className="border-t pt-3 text-center text-xs text-muted-foreground">{restNote}</p>}
            <div className={cn("grid gap-3 rounded-xl border p-3", flash === s.id && "row-flash")}>
              <button type="button" className="flex min-h-11 w-full items-start gap-2 text-left" aria-expanded={open.has(s.id)} onClick={() => toggle(s.id)}>
                {open.has(s.id) ? <ChevronDown className="mt-0.5 size-6 shrink-0 rounded-full border bg-background p-0.5 text-primary shadow-sm" aria-hidden /> : <ChevronRight className="mt-0.5 size-6 shrink-0 rounded-full border bg-background p-0.5 text-primary shadow-sm" aria-hidden />}
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <span className="block font-medium">{s.name}</span>
                  <span className="mt-1 flex items-start gap-1 text-sm text-muted-foreground"><School className="mt-0.5 size-4 shrink-0" aria-hidden />{schoolName(s.schoolId)}</span>
                  {school && <span className="ml-5 block text-xs text-muted-foreground">{school.address.street}, {school.address.postcode} {school.address.city}</span>}
                </span>
                <span className="shrink-0 text-sm tabular-nums"><PopCount n={countOf(s.id)} /></span>
              </button>
              <div className="flex flex-wrap gap-2">
                <Coach show={guideVisit && s.id === sorted[0].id} side="top" title="Besuch eintragen" text="Klicken Sie bei der Person auf „Besuch“."><Button className="flex-1" onClick={() => setQuick(s)}><Plus className="size-4" aria-hidden />Besuch</Button></Coach>
                <ShareVisitsButton student={s} school={school} visits={shareVisits.get(s.id) ?? []} />
                <Button size="icon" variant="outline" aria-label={`${s.name} bearbeiten`} onClick={() => setEditing(s)}><Pencil className="size-4" aria-hidden /></Button>
              </div>
              {open.has(s.id) && <StudentVisits focusId={focus} title={`Besuche bei ${s.name}`} visits={sortVisits((visits ?? []).filter((v) => v.studentId === s.id))} onEdit={(v) => setVisitDlg({ visit: v })} onDelete={setDelVisit} />}
            </div>
            </Fragment>
          );
        })}
        {showOther && <div className="grid gap-3 rounded-xl border p-3">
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
        </div>}
      </div>
      <div className={cn("max-md:hidden", students.length === 0 && !showOther && "hidden")}>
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
            {sorted.map((s) => (
              <Fragment key={s.id}>
                {s.id === restId && <TableRow className="hover:bg-transparent"><TableCell colSpan={4} className="bg-muted/40 text-center text-xs text-muted-foreground">{restNote}</TableCell></TableRow>}
                <TableRow className={cn("group/row relative cursor-pointer transition-all duration-150 hover:z-10 hover:bg-background hover:shadow-md motion-reduce:transition-none", open.has(s.id) && "border-b-0 bg-muted/50", flash === s.id && "row-flash")} onClick={() => toggle(s.id)}>
                  <TableCell className="font-medium">
                    <button
                      type="button"
                      className="group flex items-center gap-2 text-left"
                      aria-expanded={open.has(s.id)}
                      title={open.has(s.id) ? "Besuche ausblenden" : "Besuche anzeigen"}
                      onClick={(e) => { e.stopPropagation(); toggle(s.id); }}
                    >
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full border bg-background text-primary shadow-sm transition-colors group-hover/row:border-primary group-hover/row:bg-primary group-hover/row:text-primary-foreground">
                        {open.has(s.id) ? <ChevronDown className="size-4" aria-hidden /> : <ChevronRight className="size-4" aria-hidden />}
                      </span>
                      <span className="group-hover:underline">{s.name}</span>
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
                  <TableCell><PopCount n={countOf(s.id)} /></TableCell>
                  <TableCell className="space-x-1 text-right" onClick={(e) => e.stopPropagation()}>
                    <ShareVisitsButton compact student={s} school={schoolOf(s.schoolId)} visits={shareVisits.get(s.id) ?? []} />
                    <Coach show={guideVisit && s.id === sorted[0].id} side="left" title="Besuch eintragen" text="Klicken Sie bei der Person auf „Besuch“."><Button size="sm" onClick={() => setQuick(s)}><Plus className="size-4" aria-hidden />Besuch</Button></Coach>
                    <Button size="icon-sm" variant="ghost" aria-label={`${s.name} bearbeiten`} title="Bearbeiten" onClick={() => setEditing(s)}><Pencil className="size-4" aria-hidden /></Button>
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
            {showOther && <TableRow className={cn("cursor-pointer", open.has(OTHER) && "border-b-0 bg-muted/50")} onClick={() => toggle(OTHER)}>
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
            </TableRow>}
            {showOther && open.has(OTHER) && (
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableCell colSpan={4} className="whitespace-normal">
                  <StudentVisits focusId={focus} title="Sonstige Dienstgeschäfte" visits={others} onEdit={(v) => setVisitDlg({ visit: v })} onDelete={setDelVisit} />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {!showOther && (
        <button type="button" className="mx-auto flex min-h-11 items-center gap-1 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline" onClick={() => setShowOtherManual(true)}>
          <Briefcase className="size-3" aria-hidden />Sonstige Dienstgeschäfte einblenden
        </button>
      )}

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
        onDelete={(s) => { setEditing(null); askDelete(s); }}
      />
      <MultiDateDialog student={quick} onClose={() => setQuick(null)} onSaved={(id) => { setFlash(id); setTimeout(() => setFlash(null), 4200); }} onDetails={(s) => { setQuick(null); setVisitDlg({ studentId: s.id }); }} />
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
