"use client";

import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { format, parseISO } from "date-fns";
import { de } from "date-fns/locale";
import { CalendarClock, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { db } from "@/lib/db/db";
import { routeUrl, upcomingVisits } from "@/lib/calc/upcoming";

/** Planned visits of the next 7 days with a route link; renders nothing when none are due. */
export function NextUp({ cycleId }: { cycleId: string }) {
  const data = useLiveQuery(async () => {
    const [visits, students] = await Promise.all([db.visits.where("cycleId").equals(cycleId).toArray(), db.students.where("cycleId").equals(cycleId).toArray()]);
    return { next: upcomingVisits(visits), names: new Map(students.map((s) => [s.id, s.name])) };
  }, [cycleId]);
  if (!data?.next.length) return null;
  return (
    <section aria-label="Als Nächstes">
      <Card size="sm" className="shadow-md">
        <CardContent className="grid gap-1">
          <h2 className="flex items-center gap-2 text-sm font-semibold"><CalendarClock className="size-4 text-muted-foreground" aria-hidden />Als Nächstes</h2>
          <ul className="grid divide-y">
            {data.next.map((v) => {
              const d = parseISO(v.date);
              const place = v.destination.label ?? v.destination.city;
              return (
                <li key={v.id} className="flex items-center gap-3 py-2">
                  <Link href={`/besuche/${v.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-md hover:bg-muted/50">
                    <span className="grid min-w-12 justify-items-center rounded-md bg-primary/10 py-1 leading-tight font-semibold">
                      {format(d, "EEE", { locale: de })}
                      <small className="text-[10px] font-normal text-muted-foreground">{format(d, "dd.MM.")}</small>
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{v.studentId ? (data.names.get(v.studentId) ?? "Besuch") : "Besuch"} · {v.startTime}</span>
                      <span className="block truncate text-xs text-muted-foreground">{place}{v.distanceKm ? ` · ${v.distanceKm} km` : ""}</span>
                    </span>
                  </Link>
                  <Button variant="outline" size="sm" nativeButton={false} render={<a href={routeUrl(v.destination)} target="_blank" rel="noopener noreferrer" />}>
                    <Navigation className="size-4" aria-hidden />Route
                  </Button>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
    </section>
  );
}
