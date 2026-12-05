"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Minus, Plus } from "lucide-react";
import { updateCycle } from "@/lib/db/cycle";
import { money } from "@/lib/format";
import type { CourseCycle } from "@/lib/db/types";
import { useCycleForecast } from "./useCycleForecast";

/** The default number of visits per LAA, editable in place. */
function TargetEditor({ cycle, target }: { cycle: CourseCycle; target: number }) {
  const set = (n: number) => updateCycle(cycle.id, { visitsPerStudent: Math.min(50, Math.max(1, n)) });
  return (
    <Popover>
      <PopoverTrigger render={<button type="button" className="rounded px-1 font-semibold text-primary underline decoration-dotted underline-offset-2 hover:bg-primary/10" aria-label={`Standard ${target} Besuche pro LAA, ändern`} />}>
        {target}
      </PopoverTrigger>
      <PopoverContent className="grid w-52 gap-2">
        <span className="text-sm">Besuche pro LAA</span>
        <div className="flex items-center justify-between gap-2">
          <Button size="icon" variant="outline" aria-label="Weniger" disabled={target <= 1} onClick={() => set(target - 1)}><Minus className="size-4" aria-hidden /></Button>
          <span className="text-xl font-semibold tabular-nums">{target}</span>
          <Button size="icon" variant="outline" aria-label="Mehr" disabled={target >= 50} onClick={() => set(target + 1)}><Plus className="size-4" aria-hidden /></Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function Tile({ label, value, hint, progress, accent }: { label: string; value: string; hint?: React.ReactNode; progress?: number; accent?: boolean }) {
  return (
    <Card size="sm" className="shadow-md">
      <CardContent className="grid gap-0.5">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className={`text-xl font-semibold tabular-nums${accent ? " text-primary" : ""}`}>{value}</span>
        {progress !== undefined && (
          <div className="my-1 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
        )}
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </CardContent>
    </Card>
  );
}

/** Cost strip for the whole cycle: what is done, what is still expected. */
export function CycleDashboard({ cycle }: { cycle: CourseCycle }) {
  const f = useCycleForecast(cycle);
  if (!f) return null;
  const expected = f.total.payout + f.remainingPayout;

  return (
    <section aria-label="Kostenübersicht" className="grid gap-2">
      <div className="grid gap-2 sm:grid-cols-3">
        <Tile
          label="Besuche"
          accent
          value={`${f.doneVisits} / ${f.plannedVisits}`}
          hint={<>{f.remainingVisits} offen · Standard <TargetEditor cycle={cycle} target={f.target} /> pro LAA</>}
          progress={f.plannedVisits > 0 ? Math.min(1, f.doneVisits / f.plannedVisits) : 0}
        />
        <Tile
          label="Bisher abgerechnet"
          value={`${money(f.total.payout)} €`}
          hint={f.missingKm ? `${f.missingKm} Besuch(e) ohne km` : `${f.total.km} km`}
        />
        <Tile
          label="Noch zu erwarten"
          value={`≈ ${money(f.remainingPayout)} €`}
          hint={
            f.unestimated
              ? `ohne ${f.unestimated} Lehramtsanwärter(innen) (Strecke noch nicht berechnet)`
              : f.scheduledVisits
                ? `davon geplant: ${f.scheduledVisits} ${f.scheduledVisits === 1 ? "Besuch" : "Besuche"}, ${money(f.scheduledPayout)} €`
                : `gesamt ≈ ${money(expected)} €`
          }
        />
      </div>
    </section>
  );
}
