"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Address } from "@/lib/db/types";

export const emptyAddress = (): Address => ({ street: "", postcode: "", city: "" });

interface Suggestion {
  label: string;
  street: string;
  postcode: string;
  city: string;
  lat: number;
  lon: number;
}

interface Props {
  legend: string;
  value: Address;
  onChange: (a: Address) => void;
  errors?: Record<string, string>;
  errorPrefix?: string;
  /** muted and not editable until the user unlocks it, e.g. after searching a school */
  disabled?: boolean;
  hint?: string;
}

export function AddressField({ legend, value, onChange, errors = {}, errorPrefix = "", disabled = false, hint }: Props) {
  const id = useId();
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const err = (k: string) => errors[errorPrefix ? `${errorPrefix}.${k}` : k];

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function onStreet(street: string) {
    // typing invalidates a previous geocode
    onChange({ ...value, street, lat: undefined, lon: undefined });
    if (timer.current) clearTimeout(timer.current);
    if (street.trim().length < 3) return setSuggestions([]);
    timer.current = setTimeout(async () => {
      try {
        const q = [street, value.postcode, value.city].filter(Boolean).join(" ");
        const r = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
        if (!r.ok) return setSuggestions([]);
        const j = await r.json();
        setSuggestions(j.results ?? []);
      } catch {
        setSuggestions([]);
      }
    }, 400);
  }

  function pick(s: Suggestion) {
    onChange({ ...value, street: s.street, postcode: s.postcode, city: s.city, lat: s.lat, lon: s.lon });
    setSuggestions([]);
  }

  return (
    <fieldset disabled={disabled} className={`grid gap-3 ${disabled ? "opacity-60" : ""}`}>
      <legend className="mb-1 text-sm font-medium">{legend}</legend>
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      <div className="relative grid gap-1">
        <Label htmlFor={`${id}-street`}>Straße und Hausnummer</Label>
        <Input
          id={`${id}-street`}
          value={value.street}
          autoComplete="off"
          aria-invalid={!!err("street")}
          onChange={(e) => onStreet(e.target.value)}
        />
        {err("street") && <p className="text-sm text-destructive">{err("street")}</p>}
        {suggestions.length > 0 && (
          <ul className="absolute top-full z-10 mt-1 w-full rounded-md border bg-popover shadow-md" role="listbox">
            {suggestions.map((s, i) => (
              <li key={i} role="option" aria-selected={false}>
                <button type="button" className="min-h-11 w-full px-3 py-2 text-left text-sm [overflow-wrap:anywhere] hover:bg-muted" onClick={() => pick(s)}>
                  {s.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)] items-start gap-3">
        <div className="grid gap-1">
          <Label htmlFor={`${id}-plz`}>PLZ</Label>
          <Input
            id={`${id}-plz`}
            inputMode="numeric"
            maxLength={5}
            value={value.postcode}
            aria-invalid={!!err("postcode")}
            onChange={(e) => onChange({ ...value, postcode: e.target.value, lat: undefined, lon: undefined })}
          />
          {err("postcode") && <p className="text-sm text-destructive">{err("postcode")}</p>}
        </div>
        <div className="grid gap-1">
          <Label htmlFor={`${id}-city`}>Ort</Label>
          <Input
            id={`${id}-city`}
            value={value.city}
            aria-invalid={!!err("city")}
            onChange={(e) => onChange({ ...value, city: e.target.value, lat: undefined, lon: undefined })}
          />
          {err("city") && <p className="text-sm text-destructive">{err("city")}</p>}
        </div>
      </div>
    </fieldset>
  );
}
