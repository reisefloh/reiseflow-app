"use client";

import { useState, type ReactNode } from "react";
import { CalendarDays, CalendarPlus, ChevronDown, Route, WandSparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarImportDialog } from "@/components/calendar/CalendarImportDialog";
import { GrossTimesButton } from "@/components/cycle/GrossTimesButton";
import { PlanWizard } from "@/components/plan/PlanWizard";
import type { CourseCycle } from "@/lib/db/types";

/** One entry point for all planning tools; the dialogs keep their own (hidden) triggers. */
export function PlanMenu({ cycle }: { cycle: CourseCycle }) {
  const [menu, setMenu] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [grossOpen, setGrossOpen] = useState(false);
  const items: { title: string; hint: string; icon: ReactNode; run: () => void }[] = [
    { title: "Vorschläge erstellen", hint: "Termine für offene Besuche automatisch vorschlagen.", icon: <WandSparkles className="size-4" aria-hidden />, run: () => setPlanOpen(true) },
    { title: "Aus Kalender importieren", hint: "Bestehende Termine aus Ihrem Kalender übernehmen.", icon: <CalendarDays className="size-4" aria-hidden />, run: () => setImportOpen(true) },
    { title: "Bruttozeiten berechnen", hint: "Besuchszeiten um Fahrt und Vorbereitung verlängern.", icon: <Route className="size-4" aria-hidden />, run: () => setGrossOpen(true) },
  ];
  return (
    <>
      <Popover open={menu} onOpenChange={setMenu}>
        <PopoverTrigger render={<Button variant="outline" size="sm" />}>
          <CalendarPlus className="size-4" aria-hidden /><span className="sm:hidden">Planen</span><span className="hidden sm:inline">Termine planen</span><ChevronDown className="size-4" aria-hidden />
        </PopoverTrigger>
        <PopoverContent align="end" className="grid w-72 gap-1 p-1">
          {items.map((i) => (
            <Button key={i.title} variant="ghost" className="h-auto items-start justify-start gap-2 py-2 text-left whitespace-normal" onClick={() => { setMenu(false); i.run(); }}>
              <span className="mt-0.5">{i.icon}</span>
              <span className="grid"><span>{i.title}</span><span className="text-xs font-normal text-muted-foreground">{i.hint}</span></span>
            </Button>
          ))}
        </PopoverContent>
      </Popover>
      <CalendarImportDialog cycle={cycle} open={importOpen} onOpenChange={setImportOpen} triggerClassName="hidden" />
      <GrossTimesButton cycleId={cycle.id} open={grossOpen} onOpenChange={setGrossOpen} triggerClassName="hidden" />
      <PlanWizard cycle={cycle} primary={false} open={planOpen} onOpenChange={setPlanOpen} triggerClassName="hidden" />
    </>
  );
}
