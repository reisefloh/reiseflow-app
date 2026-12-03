"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { db } from "@/lib/db/db";
import { confirmPlanned, sortVisits, todayISO } from "@/lib/db/visits";
import { dateDE } from "@/lib/format";

/** Past planned visits: confirm them in bulk (all ticked, untick what did not happen). */
export function PlannedReview({ cycleId }: { cycleId: string }) {
  const [open, setOpen] = useState(false);
  const [unticked, setUnticked] = useState<string[]>([]);
  const overdue = useLiveQuery(async () => {
    const today = todayISO();
    const visits = (await db.visits.where("cycleId").equals(cycleId).toArray()).filter((v) => v.planned && v.date < today);
    const students = await db.students.where("cycleId").equals(cycleId).toArray();
    return sortVisits(visits).map((v) => ({ v, name: students.find((s) => s.id === v.studentId)?.name ?? "Sonstiges" }));
  }, [cycleId]);
  if (!overdue?.length) return null;
  const ids = overdue.filter((o) => !unticked.includes(o.v.id)).map((o) => o.v.id);

  async function apply() {
    await confirmPlanned(ids);
    toast.success(`${ids.length} Besuche übernommen.`);
    setOpen(false);
  }

  async function applyAll() {
    const all = overdue!.map((o) => o.v.id);
    await confirmPlanned(all);
    toast.success(`${all.length} Besuche übernommen.`, {
      action: { label: "Rückgängig", onClick: () => db.visits.where("id").anyOf(all).modify({ planned: true }) },
    });
  }

  return (
    <>
      <Alert className="border-warning/40 bg-warning/10">
        <AlertTitle>{overdue.length} geplante Besuche liegen in der Vergangenheit</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center gap-2">
          Sie zählen erst in der Abrechnung, wenn Sie sie als durchgeführt übernehmen.
          <Button size="sm" onClick={applyAll}>Alle übernehmen</Button>
          <Button size="sm" variant="outline" onClick={() => { setUnticked([]); setOpen(true); }}>Prüfen und übernehmen</Button>
        </AlertDescription>
      </Alert>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Durchgeführte Besuche übernehmen</DialogTitle>
            <DialogDescription>Haken entfernen bei Besuchen, die nicht stattgefunden haben. Sie bleiben geplant.</DialogDescription>
          </DialogHeader>
          <div className="grid max-h-80 gap-2 overflow-y-auto">
            {overdue.map(({ v, name }) => (
              <Label key={v.id} className="flex items-center gap-2 font-normal">
                <Checkbox checked={!unticked.includes(v.id)} onCheckedChange={(c) => setUnticked(c ? unticked.filter((x) => x !== v.id) : [...unticked, v.id])} />
                {dateDE(v.date)} · {v.startTime}–{v.endTime} · {name}
              </Label>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Abbrechen</Button>
            <Button onClick={apply} disabled={!ids.length}>{ids.length} übernehmen</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
