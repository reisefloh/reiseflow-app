"use client";

import { useState } from "react";
import { AddressField, emptyAddress } from "@/components/AddressField";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Address, StartLocation, Visit } from "@/lib/db/types";

export interface Departure {
  address: Address;
  startLocationId?: string;
}

interface Props {
  locations: StartLocation[];
  defaultId?: string;
  previous?: Visit; // earlier visit on the same day
  value: Departure;
  onChange: (d: Departure) => void;
  errors?: Record<string, string>;
}

const fmt = (a: Address) => `${a.street}, ${a.postcode} ${a.city}`;

/** Saved start locations (default pre-selected), the previous same-day destination, or a one-off address. */
export function DepartureSelect({ locations, defaultId, previous, value, onChange, errors }: Props) {
  const initial = value.startLocationId ? `sl:${value.startLocationId}` : value.address.street ? "custom" : defaultId ? `sl:${defaultId}` : "custom";
  const [choice, setChoice] = useState(initial);

  function pick(c: string) {
    setChoice(c);
    if (c.startsWith("sl:")) {
      const l = locations.find((x) => x.id === c.slice(3));
      if (l) onChange({ address: l.address, startLocationId: l.id });
    } else if (c === "prev" && previous) {
      onChange({ address: previous.destination });
    } else {
      onChange({ address: emptyAddress() });
    }
  }

  const items = [
    ...(previous ? [{ value: "prev", label: "Vorherige Schule heute" }] : []),
    ...locations.map((l) => ({ value: `sl:${l.id}`, label: l.id === defaultId ? `${l.name} (Standard)` : l.name })),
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
        <AddressField
          legend="Abfahrtsadresse"
          value={value.address}
          onChange={(address) => onChange({ address })}
          errors={errors}
          errorPrefix="departure"
        />
      )}
    </div>
  );
}
