"use client";

import { Card, CardContent } from "@/components/ui/card";
import { money } from "@/lib/format";
import type { CourseCycle } from "@/lib/db/types";
import { useCycleForecast } from "./useCycleForecast";

function Tile({ label, value, hint, progress }: { label: string; value: string; hint?: string; progress?: number }) {
  return (
    <Card size="sm" className="shadow-md">
      <CardContent className="grid gap-0.5">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className="text-xl font-semibold tabular-nums">{value}</span>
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
          value={`${f.doneVisits} / ${f.plannedVisits}`}
          hint={`${f.remainingVisits} offen`}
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
