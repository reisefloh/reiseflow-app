"use client";

import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { format, parseISO } from "date-fns";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db/db";
import { daysLeft, deadlineOf, deadlineState, dueVisits } from "@/lib/calc/deadline";
import { isPlanned } from "@/lib/calc/calc";
import type { Visit } from "@/lib/db/types";

const fmt = (d: string) => format(parseISO(d), "dd.MM.yyyy");

/** Warns about open visits whose 6-month claim deadline has passed or ends within 30 days. */
export function DeadlineBanner({ cycleId, link }: { cycleId: string; link?: boolean }) {
  const due = useLiveQuery(async () => dueVisits(await db.visits.where("cycleId").equals(cycleId).toArray()), [cycleId]);
  if (!due?.length) return null;
  const overdue = due.filter((v) => deadlineState(v) === "overdue").length;
  const soon = due.length - overdue;
  const oldest = due[0];
  return (
    <Alert variant={overdue ? "destructive" : "default"} className={overdue ? undefined : "border-warning/40 bg-warning/10"}>
      <AlertTitle>
        {[overdue && `${overdue} ${overdue === 1 ? "Besuch" : "Besuche"} nach Fristablauf`, soon && `${soon} ${soon === 1 ? "Besuch" : "Besuche"} bald fällig`].filter(Boolean).join(" · ")}
      </AlertTitle>
      <AlertDescription className="flex flex-wrap items-center gap-2">
        Abrechnung ist innerhalb von 6 Monaten nach dem Besuch einzureichen. Ältester offener Besuch: {fmt(oldest.date)} (Frist {fmt(deadlineOf(oldest.date))}).
        {link && <Button size="sm" nativeButton={false} render={<Link href="/abrechnung" />}>Zur Abrechnung</Button>}
      </AlertDescription>
    </Alert>
  );
}

/** Per-visit status: settled, overdue, or due within 30 days. Nothing for visits with time left or planned ones. */
export function DeadlineBadge({ visit }: { visit: Visit }) {
  if (isPlanned(visit)) return null;
  const state = deadlineState(visit);
  if (state === "paid") return <Badge variant="outline" className="border-success/40 bg-success/10 text-success">bezahlt {fmt(visit.paidAt!)}</Badge>;
  if (state === "settled") return <Badge variant="outline" className="border-success/40 bg-success/10 text-success">abgerechnet {fmt(visit.settledAt!)}</Badge>;
  if (state === "overdue") return <Badge variant="destructive">Frist abgelaufen</Badge>;
  if (state === "soon") return <Badge variant="outline" className="border-warning/40 bg-warning/10 text-warning">noch {daysLeft(visit.date)} Tage</Badge>;
  return null;
}
