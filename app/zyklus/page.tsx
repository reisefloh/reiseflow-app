"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { format, parseISO } from "date-fns";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, CalendarDays, CalendarPlus, CalendarRange, Car, List, Map as MapIcon, Users, WandSparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CycleDashboard } from "@/components/cycle/CycleDashboard";
import { AutoConfirm } from "@/components/cycle/AutoConfirm";
import { DeadlineBanner } from "@/components/cycle/DeadlineBanner";
import { MoreActions } from "@/components/cycle/MoreActions";
import { NextUp } from "@/components/cycle/NextUp";
import { NewCycleButton } from "@/components/cycle/NewCycleButton";
import { PlanWizard } from "@/components/plan/PlanWizard";
import { Coach } from "@/components/Coach";
import { StudentList } from "@/components/cycle/StudentList";
import { AllVisits } from "@/components/cycle/AllVisits";
import { ExportIcsButton, exportPlannedVisitsIcs } from "@/components/cycle/ExportIcsButton";
import { CalendarImportDialog } from "@/components/calendar/CalendarImportDialog";
import { db } from "@/lib/db/db";
import { setActiveCycle } from "@/lib/db/cycle";
import { setHintsOn } from "@/lib/hints";

const VisitMap = dynamic(() => import("@/components/cycle/VisitMap"), { ssr: false, loading: () => <p>Lädt …</p> });

const fmt = (d: string) => format(parseISO(d), "dd.MM.yyyy");

export default function ZyklusPage() {
  const cycle = useLiveQuery(async () => (await db.cycles.filter((c) => c.active).first()) ?? null, []);
  const allCycles = useLiveQuery(async () => (await db.cycles.toArray()).sort((a, b) => b.startDate.localeCompare(a.startDate)), []);
  const studentCount = useLiveQuery(async () => (cycle ? db.students.where("cycleId").equals(cycle.id).count() : 0), [cycle?.id]);
  const visitCount = useLiveQuery(async () => (cycle ? db.visits.where("cycleId").equals(cycle.id).count() : 0), [cycle?.id]);
  const [view, setView] = useState<"people" | "visits" | "map">("people");
  const viewsRef = useRef<HTMLElement>(null);
  const visitsButtonRef = useRef<HTMLButtonElement>(null);
  const [routes, setRoutes] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  // no cycle yet: the first-run guide starts over, even if it was switched off before
  useEffect(() => {
    if (cycle === null) setHintsOn(true);
  }, [cycle]);
  if (cycle === undefined) return <div className="h-24 animate-pulse rounded-lg bg-muted" aria-label="Lädt" />;
  if (cycle === null)
    return (
      <div className="grid justify-items-center gap-4">
        <div className="grid justify-items-center gap-3 rounded-lg border border-dashed p-10 text-center">
          <CalendarRange className="size-8 text-muted-foreground" aria-hidden />
          <h1 className="text-lg font-medium">Noch kein Durchgang</h1>
          <p className="max-w-sm text-sm text-muted-foreground">Ein Durchgang bündelt Ihre Lehramtsanwärter(innen) und Besuche. Danach können Sie Besuche planen und die Abrechnung erstellen.</p>
          <Coach show title="Durchgang anlegen" text="Name und Zeitraum sind schon vorausgefüllt. Sie müssen nur bestätigen." side="bottom">
            <NewCycleButton label="Durchgang anlegen" primary />
          </Coach>
        </div>
      </div>
    );
  return (
    <div>
      <div className="flex flex-wrap items-stretch gap-1" role="tablist" aria-label="Durchgänge">
        {(allCycles ?? []).map((c) =>
          c.id === cycle.id ? (
            <div key={c.id} role="tab" aria-selected className="relative z-10 -mb-px flex max-w-full min-w-0 items-center gap-1 rounded-t-xl border border-b-transparent border-t-4 border-t-primary bg-card py-2.5 pr-2 pl-5">
              <h1 className="min-w-0 text-xl font-semibold [overflow-wrap:anywhere]">
                <span className="rounded-sm bg-gradient-to-b from-transparent from-60% to-yellow-300 to-60% px-1 dark:to-yellow-400/80">{c.name}</span>
              </h1>
              <NewCycleButton cycle={c} />
            </div>
          ) : (
            <button key={c.id} type="button" role="tab" aria-selected={false} className="flex min-h-11 max-w-full items-center rounded-t-lg border border-b-0 bg-muted px-3 text-left text-sm text-muted-foreground [overflow-wrap:anywhere] hover:bg-muted/60 hover:text-foreground" onClick={() => setActiveCycle(c.id)}>
              {c.name}
            </button>
          ),
        )}
        <NewCycleButton tab />
      </div>
      <div className="grid gap-6 rounded-2xl rounded-tl-none border bg-card p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-4">
        <div>
          <p className="flex flex-wrap items-center gap-x-2 text-base font-medium"><CalendarRange className="size-5 shrink-0 text-muted-foreground" aria-hidden />{fmt(cycle.startDate)} – {fmt(cycle.endDate)}</p>
        </div>
        {cycle && !!visitCount && (
          <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto sm:justify-end">
            <Button className="flex-1 sm:order-last sm:flex-none" nativeButton={false} render={<Link href="/abrechnung" />}>
              Zur Abrechnung<ArrowRight className="size-4" aria-hidden />
            </Button>
            <CalendarImportDialog cycle={cycle} open={importOpen} onOpenChange={setImportOpen} triggerClassName="max-sm:hidden" />
            <ExportIcsButton cycle={cycle} className="max-sm:hidden" />
            {!!studentCount && (
              <div className="relative max-sm:hidden animate-in fade-in zoom-in-95 duration-500 motion-reduce:animate-none">
                <PlanWizard cycle={cycle} primary={false} open={planOpen} onOpenChange={setPlanOpen} triggerClassName="max-sm:hidden" />
              </div>
            )}
            <MoreActions className="sm:hidden" actions={[
              { label: "Kalendertermine importieren", icon: <CalendarDays className="size-4" aria-hidden />, onSelect: () => setImportOpen(true) },
              { label: "Geplante Besuche exportieren", icon: <CalendarPlus className="size-4" aria-hidden />, onSelect: () => void exportPlannedVisitsIcs(cycle) },
              ...(studentCount ? [{ label: "Besuche planen", icon: <WandSparkles className="size-4" aria-hidden />, onSelect: () => setPlanOpen(true) }] : []),
            ]} />
          </div>
        )}
      </div>
      {cycle && <AutoConfirm cycleId={cycle.id} />}
      {cycle && <DeadlineBanner cycleId={cycle.id} link />}
      {cycle && <NextUp cycleId={cycle.id} onShowAll={() => {
        setView("visits");
        viewsRef.current?.scrollIntoView({ block: "start" });
        visitsButtonRef.current?.focus({ preventScroll: true });
      }} />}
      {cycle && !!visitCount && <CycleDashboard cycle={cycle} />}
      {cycle && (
        <section ref={viewsRef} className="grid scroll-mt-24 gap-4 border-t pt-6">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex w-fit gap-0.5 rounded-lg bg-muted p-0.5" role="group" aria-label="Ansicht">
                <Button variant={view === "people" ? "outline" : "ghost"} size="sm" aria-pressed={view === "people"} onClick={() => setView("people")}><Users className="size-4" aria-hidden />Personen</Button>
                <Button ref={visitsButtonRef} variant={view === "visits" ? "outline" : "ghost"} size="sm" aria-pressed={view === "visits"} onClick={() => setView("visits")}><List className="size-4" aria-hidden />Termine</Button>
                {!!visitCount && <Button variant={view === "map" ? "outline" : "ghost"} size="sm" aria-pressed={view === "map"} onClick={() => setView("map")}><MapIcon className="size-4" aria-hidden />Karte</Button>}
              </div>
              {view === "map" && !!visitCount && (
                <Button variant={routes ? "secondary" : "outline"} size="sm" aria-pressed={routes} title="Fahrtwege anzeigen" onClick={() => setRoutes((r) => !r)}>
                  <Car className="size-4" aria-hidden />Fahrtwege
                </Button>
              )}
            </div>
          {view === "visits" ? <AllVisits cycleId={cycle.id} onShowPeople={() => setView("people")} /> : view === "map" && visitCount ? <VisitMap cycle={cycle} showRoutes={routes} /> : <StudentList cycle={cycle} />}
        </section>
      )}
      </div>
    </div>
  );
}
