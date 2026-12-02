"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { resolveRoundTrip } from "@/lib/distance/cache";
import { addressKey } from "@/lib/distance/distance";
import type { Address } from "@/lib/db/types";

interface Props {
  from: Address;
  to: Address;
  km: string;
  source: "computed" | "manual";
  onChange: (km: string, source: "computed" | "manual") => void;
  error?: string;
}

const complete = (a: Address) => !!(a.street && /^\d{5}$/.test(a.postcode) && a.city);

/** Round-trip km: computed on address change, always overridable. */
export function DistanceField({ from, to, km, source, onChange, error }: Props) {
  const [state, setState] = useState<"idle" | "loading" | "failed">("idle");
  const keyNow = complete(from) && complete(to) ? `${addressKey(from)}>${addressKey(to)}` : "";
  // an empty km field is computed right away, a filled one only when an address changes
  const lastKey = useRef(km ? keyNow : "");

  async function compute() {
    if (!keyNow) return;
    setState("loading");
    const r = await resolveRoundTrip(from, to);
    if (r === null) {
      setState("failed");
      onChange(km, "manual");
    } else {
      setState("idle");
      onChange(String(r), "computed");
    }
  }

  useEffect(() => {
    if (keyNow !== lastKey.current) {
      lastKey.current = keyNow;
      compute();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyNow]);

  return (
    <div className="grid gap-1">
      <Label htmlFor="km">Entfernung hin und zurück (km)</Label>
      <div className="flex items-center gap-2">
        <Input
          id="km"
          type="number"
          inputMode="numeric"
          min={1}
          max={2000}
          className="w-32"
          value={km}
          aria-invalid={!!error}
          onChange={(e) => onChange(e.target.value, "manual")}
        />
        <span className="text-sm text-muted-foreground" aria-live="polite">
          {state === "loading" ? "wird berechnet …" : km ? (source === "computed" ? "berechnet" : "manuell") : ""}
        </span>
        {keyNow && source === "manual" && state !== "loading" && (
          <Button type="button" variant="ghost" size="sm" onClick={compute}>Neu berechnen</Button>
        )}
      </div>
      {state === "failed" && (
        <p className="text-sm text-destructive">Die Entfernung konnte nicht berechnet werden. Bitte tragen Sie die Kilometer selbst ein.</p>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
