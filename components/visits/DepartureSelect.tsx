"use client";

import { useEffect, useState } from "react";
import { AddressField, emptyAddress } from "@/components/AddressField";
import { Label } from "@/components/ui/label";
import { SchoolSearch } from "@/components/cycle/SchoolSearch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Address, School, StartLocation, Visit } from "@/lib/db/types";

export interface Departure {
  address: Address;
  startLocationId?: string;
}

interface Props {
  locations: StartLocation[];
  defaultId?: string;
  previous?: Visit; // earlier visit on the same day
  auto?: boolean; // preselect the previous same-day school until the user picks
  schools?: School[]; // schools of the LAAs, offered as departure
  value: Departure;
  onChange: (d: Departure) => void;
  errors?: Record<string, string>;
}

const fmt = (a: Address) => `${a.street}, ${a.postcode} ${a.city}`;

/** Saved start locations (default pre-selected), the previous same-day destination, or a one-off address. */
export function DepartureSelect({ locations, defaultId, previous, auto, schools = [], value, onChange, errors }: Props) {
  const matchSchool = schools.find((s) => !value.startLocationId && value.address.street && fmt(s.address) === fmt(value.address));
  const initial = value.startLocationId ? `sl:${value.startLocationId}` : matchSchool ? `sc:${matchSchool.id}` : value.address.street ? "custom" : defaultId ? `sl:${defaultId}` : "custom";
  const [picked, setPicked] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const autoPrev = !!auto && !!previous && picked === null;
  const choice = picked ?? (autoPrev ? "prev" : initial);
  const prevId = previous?.id;

  // the departure value follows the auto choice until the user picks
  useEffect(() => {
    if (!auto || picked !== null) return;
    if (previous) {
      onChange({ address: previous.destination });
    } else {
      const l = locations.find((x) => x.id === defaultId);
      onChange(l ? { address: l.address, startLocationId: l.id } : { address: emptyAddress() });
    }
    // only react to the previous visit changing
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prevId]);

  function pick(c: string) {
    setPicked(c);
    if (c.startsWith("sl:")) {
      const l = locations.find((x) => x.id === c.slice(3));
      if (l) onChange({ address: l.address, startLocationId: l.id });
    } else if (c.startsWith("sc:")) {
      const s = schools.find((x) => x.id === c.slice(3));
      if (s) onChange({ address: s.address });
    } else if (c === "prev" && previous) {
      onChange({ address: previous.destination });
    } else {
      onChange({ address: emptyAddress() });
    }
  }

  const items = [
    ...(previous ? [{ value: "prev", label: "Vorherige Schule heute" }] : []),
    ...locations.map((l) => ({ value: `sl:${l.id}`, label: l.id === defaultId ? `${l.name} (Standard)` : l.name })),
    ...schools.map((s) => ({ value: `sc:${s.id}`, label: s.name })),
    { value: "custom", label: "Andere Adresse" },
  ];

  return (
    <div className="grid gap-1">
      <Label htmlFor="v-from">Abfahrt von</Label>
      <Select items={items} value={choice} onValueChange={(v) => pick(v as string)}>
        <SelectTrigger id="v-from" className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent>
          {items.map((i) => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}
        </SelectContent>
      </Select>
      {choice !== "custom" && value.address.street && <p className="text-sm text-muted-foreground">{fmt(value.address)}</p>}
      {choice === "custom" && (
        <>
          <Label htmlFor="scname" className="mt-1">Schule in NRW suchen</Label>
          <SchoolSearch
            value={query}
            onChange={setQuery}
            onPick={(n, address) => { setQuery(n); onChange({ address }); }}
          />
          <AddressField
            legend="Abfahrtsadresse"
            value={value.address}
            onChange={(address) => onChange({ address })}
            errors={errors}
            errorPrefix="departure"
          />
        </>
      )}
    </div>
  );
}
