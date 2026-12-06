"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { defaultDuration } from "@/lib/calc/calc";
import { getProfile, saveProfile } from "@/lib/db/profile";
import { PURPOSES, type Purpose } from "@/lib/db/types";

export function DefaultDurationsEditor() {
  const [mins, setMins] = useState<Partial<Record<Purpose, string>>>({});

  useEffect(() => {
    getProfile().then((p) => {
      const m: Partial<Record<Purpose, string>> = {};
      for (const x of PURPOSES) {
        const d = defaultDuration(p, x);
        if (d) m[x] = String(d);
      }
      setMins(m);
    });
  }, []);

  async function save() {
    const clean: Partial<Record<Purpose, number>> = {};
    for (const p of PURPOSES) {
      const n = Number(mins[p]);
      if (mins[p]?.trim()) {
        if (!Number.isInteger(n) || n < 5 || n > 720) return toast.error(`${p}: Dauer zwischen 5 und 720 Minuten angeben.`);
        clean[p] = n;
      }
    }
    await saveProfile({ defaultDurations: clean, defaultTimes: undefined });
    toast.success("Standarddauer gespeichert.");
  }

  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">
        Typische Dauer je Anlass. Bei neuen Besuchen geben Sie nur den Beginn ein, das Ende wird vorausgefüllt und kann geändert werden.
      </p>
      {PURPOSES.map((p) => (
        <div key={p} className="grid grid-cols-[minmax(0,1fr)_minmax(0,8rem)] items-center gap-3">
          <span className="text-sm font-medium">{p}</span>
          <Input aria-label={`${p} Dauer in Minuten`} type="number" min={5} max={720} step={5} placeholder="Minuten" value={mins[p] ?? ""} onChange={(e) => setMins((m) => ({ ...m, [p]: e.target.value }))} />
        </div>
      ))}
      <div><Button onClick={save}>Speichern</Button></div>
    </div>
  );
}
