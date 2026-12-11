"use client";

import { CalendarPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db/db";
import { isPlanned } from "@/lib/calc/calc";
import { visitsToIcs } from "@/lib/export/ics";
import { downloadBlob } from "@/lib/export/studentList";
import type { CourseCycle } from "@/lib/db/types";

export async function exportPlannedVisitsIcs(cycle: CourseCycle) {
  try {
    const visits = (await db.visits.where("cycleId").equals(cycle.id).toArray()).filter((v) => isPlanned(v)).sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
    if (!visits.length) return toast.info("Es gibt keine geplanten Besuche zum Exportieren.");
    const [students, schools] = await Promise.all([db.students.where("cycleId").equals(cycle.id).toArray(), db.schools.where("cycleId").equals(cycle.id).toArray()]);
    const ics = visitsToIcs(visits, students, schools);
    downloadBlob(new Blob([ics], { type: "text/calendar;charset=utf-8" }), `Besuche_${cycle.name}`.replace(/[^\p{L}\p{N}_-]+/gu, "_") + ".ics");
  } catch {
    toast.error("Die Kalenderdatei konnte nicht erstellt werden.");
  }
}

export function ExportIcsButton({ cycle, className }: { cycle: CourseCycle; className?: string }) {
  return (
    <Button type="button" variant="outline" className={className} onClick={() => exportPlannedVisitsIcs(cycle)}>
      <CalendarPlus className="size-4" aria-hidden />Geplante Besuche exportieren
    </Button>
  );
}
