"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db/db";
import { acknowledgeAutoConfirmed, autoConfirmPast } from "@/lib/db/visits";

/** Past planned visits count as done on their own. With `notice`, lists how many were never confirmed so the user can check before printing. */
export function AutoConfirm({ cycleId, notice }: { cycleId: string; notice?: boolean }) {
  useEffect(() => {
    autoConfirmPast(cycleId);
  }, [cycleId]);
  const count = useLiveQuery(() => db.visits.where("cycleId").equals(cycleId).filter((v) => !!v.autoConfirmed).count(), [cycleId]);
  if (!notice || !count) return null;
  return (
    <Alert className="border-warning/40 bg-warning/10">
      <AlertTitle>{count} Besuche automatisch übernommen</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center gap-2">
        Ihr Termin ist vorbei, daher zählen sie als durchgeführt. Prüfen Sie vor dem Drucken, ob alle stattgefunden haben.
        <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/zyklus" />}>Zur Liste</Button>
        <Button size="sm" onClick={() => acknowledgeAutoConfirmed(cycleId)}>Alles stimmt</Button>
      </AlertDescription>
    </Alert>
  );
}
