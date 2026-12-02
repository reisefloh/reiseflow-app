"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { saveVisit } from "@/lib/db/visits";
import { resolveRoundTrip } from "@/lib/distance/cache";
import { isValidKm } from "@/lib/distance/distance";
import type { Visit } from "@/lib/db/types";

/** Recomputes the round-trip km of a visit with a missing distance and saves it. */
export function RecalcDistanceButton({ visit }: { visit: Visit }) {
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    const km = await resolveRoundTrip(visit.departure, visit.destination);
    if (km !== null && isValidKm(km)) {
      await saveVisit({ ...visit, distanceKm: km, distanceSource: "computed" });
      toast.success(`Entfernung berechnet: ${km} km.`);
    } else {
      toast.error("Entfernung konnte nicht berechnet werden. Bitte manuell eintragen.");
    }
    setBusy(false);
  }

  return (
    <Button type="button" size="icon-sm" variant="ghost" title="Entfernung neu berechnen" aria-label="Entfernung neu berechnen" disabled={busy} onClick={run}>
      <RefreshCw className={busy ? "animate-spin" : undefined} />
    </Button>
  );
}
