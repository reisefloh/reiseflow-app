"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Field } from "@/components/Field";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { db } from "@/lib/db/db";
import { createCycle, autoName, currentIntake, deleteCycle, intakeEnd, intakeOptions, updateCycle } from "@/lib/db/cycle";
import { DEFAULT_VISITS_PER_STUDENT } from "@/lib/calc/forecast";
import type { CourseCycle } from "@/lib/db/types";
import { cycleSchema } from "@/lib/validation/schemas";
import { fieldErrors, type FieldErrors } from "@/lib/validation/errors";

const CUSTOM = "custom";

/** Creates a new cycle, or edits `cycle` when given (pencil trigger). New cycles start at the current NRW intake (1 May / 1 Nov) and run 18 months. */
export function NewCycleButton({ label = "Neuer Durchgang", cycle, ghost, primary, icon, tab }: { label?: string; cycle?: CourseCycle; ghost?: boolean; primary?: boolean; icon?: boolean; tab?: boolean }) {
  const intake = currentIntake();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(cycle?.name ?? autoName(intake));
  const [start, setStart] = useState(cycle?.startDate ?? intake);
  const [end, setEnd] = useState(cycle?.endDate ?? intakeEnd(intake));
  const [visits, setVisits] = useState(String(cycle?.visitsPerStudent ?? DEFAULT_VISITS_PER_STUDENT));
  const [custom, setCustom] = useState(!!cycle && (!intakeOptions().includes(cycle.startDate) || cycle.endDate !== intakeEnd(cycle.startDate)));
  const intakeItems = [
    ...intakeOptions().map((d) => ({ value: d, label: format(parseISO(d), "dd.MM.yyyy") })),
    { value: CUSTOM, label: "Abweichendes Datum" },
  ];
  const [errors, setErrors] = useState<FieldErrors>({});
  const [del, setDel] = useState<{ students: number; schools: number; visits: number } | null>(null);

  function show(v: boolean) {
    if (v && cycle) {
      setName(cycle.name);
      setStart(cycle.startDate);
      setEnd(cycle.endDate);
      setVisits(String(cycle.visitsPerStudent ?? DEFAULT_VISITS_PER_STUDENT));
      setCustom(!intakeOptions().includes(cycle.startDate) || cycle.endDate !== intakeEnd(cycle.startDate));
    } else if (v) {
      setName(autoName(intake));
      setStart(intake);
      setEnd(intakeEnd(intake));
      setCustom(false);
    }
    setErrors({});
    setOpen(v);
  }

  // a new start moves the end (18 months) and a generated name, unless they were edited by hand
  function changeStart(next: string) {
    if (!cycle && next) {
      if (name === autoName(start)) setName(autoName(next));
      setEnd(intakeEnd(next));
    }
    setStart(next);
  }

  function pick(next: string) {
    if (name === autoName(start)) setName(autoName(next));
    setEnd(intakeEnd(next));
    setStart(next);
  }

  async function askDelete() {
    if (!cycle) return;
    const [students, schools, visits] = await Promise.all([
      db.students.where("cycleId").equals(cycle.id).count(),
      db.schools.where("cycleId").equals(cycle.id).count(),
      db.visits.where("cycleId").equals(cycle.id).count(),
    ]);
    setDel({ students, schools, visits });
  }

  async function removeCycle() {
    if (!cycle) return;
    await deleteCycle(cycle.id);
    setDel(null);
    setOpen(false);
    toast.success("Durchgang gelöscht.");
  }

  async function go() {
    const r = cycleSchema.safeParse({ name, startDate: start, endDate: end, visitsPerStudent: visits.trim() === "" ? undefined : Number(visits) });
    if (!r.success) return setErrors(fieldErrors(r.error));
    if (cycle) await updateCycle(cycle.id, r.data);
    else await createCycle(r.data);
    setOpen(false);
  }

  return (
    <>
      {tab ? (
        <Button variant="ghost" aria-label="Neuen Durchgang starten" title="Neuen Durchgang starten" className="h-auto rounded-t-xl rounded-b-none border border-b-0 border-dotted border-muted-foreground/50 px-4 text-muted-foreground hover:bg-muted" onClick={() => show(true)}>
          <Plus aria-hidden />
        </Button>
      ) : icon ? (
        <Tooltip>
          <TooltipTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Neuen Durchgang starten" onClick={() => show(true)} />}>
            <Plus aria-hidden />
          </TooltipTrigger>
          <TooltipContent>Neuen Durchgang starten</TooltipContent>
        </Tooltip>
      ) : cycle ? (
        <Button variant="ghost" size="icon-sm" aria-label="Durchgang bearbeiten" title="Durchgang bearbeiten" onClick={() => show(true)}>
          <Pencil aria-hidden />
        </Button>
      ) : (
        <Button variant={primary ? "default" : ghost ? "ghost" : "outline"} onClick={() => show(true)}>{label}</Button>
      )}
      <Dialog open={open} onOpenChange={show}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{cycle ? "Durchgang bearbeiten" : "Neuen Durchgang starten"}</DialogTitle>
            <DialogDescription>
              {cycle ? "Die geplanten Besuche steuern die Kostenprognose." : "Der bisherige Durchgang wird archiviert. Der neue beginnt ohne Lehramtsanwärter(innen)."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <Field id="nc-name" label="Name" error={errors.name}>
              <Input id="nc-name" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field id="nc-start" label="Einstellungstermin" error={errors.startDate}>
              <Select
                items={intakeItems}
                value={custom ? CUSTOM : start}
                onValueChange={(v) => {
                  if (v === CUSTOM) return setCustom(true);
                  setCustom(false);
                  pick(v as string);
                }}
              >
                <SelectTrigger id="nc-start" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {intakeItems.map((i) => (
                    <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            {custom ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field id="nc-start-date" label="Beginn" error={errors.startDate}>
                  <Input id="nc-start-date" type="date" value={start} onChange={(e) => changeStart(e.target.value)} />
                </Field>
                <Field id="nc-end" label="Ende" error={errors.endDate}>
                  <Input id="nc-end" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
                </Field>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Ende: {end ? format(parseISO(end), "dd.MM.yyyy") : "–"} (nach 18 Monaten)</p>
            )}
            <Field id="nc-visits" label="Geplante Besuche pro Lehramtsanwärter(in)" error={errors.visitsPerStudent}>
              <Input id="nc-visits" type="number" min={1} max={50} value={visits} onChange={(e) => setVisits(e.target.value)} />
            </Field>
          </div>
          <DialogFooter>
            {cycle && (
              <Button variant="destructive" className="sm:mr-auto" onClick={askDelete}>
                <Trash2 className="size-4" aria-hidden />Löschen
              </Button>
            )}
            <Button variant="outline" onClick={() => setOpen(false)}>Abbrechen</Button>
            <Button onClick={go}>{cycle ? "Speichern" : "Durchgang starten"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Durchgang „{cycle?.name}“ löschen?</DialogTitle>
            <DialogDescription>
              Es werden {del?.students} Lehramtsanwärter(innen), {del?.schools} Schulen und {del?.visits} Besuche unwiderruflich gelöscht.
              Laden Sie vorher unter Einstellungen → Daten eine Sicherung herunter.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDel(null)}>Abbrechen</Button>
            <Button variant="destructive" onClick={removeCycle}>Endgültig löschen</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
