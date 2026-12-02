"use client";

import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { AddressField, emptyAddress } from "@/components/AddressField";
import { Field } from "@/components/Field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { db } from "@/lib/db/db";
import { newId } from "@/lib/db/repositories";
import { getProfile, seedStartLocations, setDefaultStartLocation } from "@/lib/db/profile";
import { precomputeDistances } from "@/lib/distance/precompute";
import { fieldErrors, type FieldErrors } from "@/lib/validation/errors";
import { addressSchema } from "@/lib/validation/schemas";
import type { Address } from "@/lib/db/types";

export function StartLocationsEditor() {
  const locations = useLiveQuery(() => db.startLocations.toArray(), []);
  const profile = useLiveQuery(() => db.profile.get("profile"), []);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [addr, setAddr] = useState<Address>(emptyAddress());
  const [errors, setErrors] = useState<FieldErrors>({});

  useEffect(() => {
    getProfile().then(seedStartLocations);
  }, []);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const r = addressSchema.safeParse(addr);
    const errs = r.success ? {} : fieldErrors(r.error);
    if (!name.trim()) errs.name = "Bitte einen Namen eingeben.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    await db.startLocations.add({ id: newId(), kind: "custom", name: name.trim(), address: addr });
    setAdding(false);
    setName("");
    setAddr(emptyAddress());
    // warm the cache in the background for the active cycle
    const cycle = await db.cycles.filter((c) => c.active).first();
    if (cycle) void precomputeDistances(cycle.id);
  }

  async function remove(id: string) {
    await db.startLocations.delete(id);
  }

  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">
        Wählen Sie den Ort, von dem Sie meistens losfahren. Er wird bei jedem Besuch vorausgewählt.
      </p>
      <RadioGroup
        value={profile?.defaultStartLocationId ?? ""}
        onValueChange={(v) => setDefaultStartLocation(v as string)}
        className="grid gap-2"
      >
        {locations?.map((l) => (
          <div key={l.id} className="flex items-center justify-between rounded-md border p-3">
            <Label className="flex items-center gap-3">
              <RadioGroupItem value={l.id} />
              <span>
                <span className="font-medium">{l.name}</span>
                <span className="block text-sm text-muted-foreground">
                  {l.address.street}, {l.address.postcode} {l.address.city}
                </span>
              </span>
            </Label>
            {l.kind === "custom" && l.id !== profile?.defaultStartLocationId && (
              <Button type="button" variant="ghost" size="sm" onClick={() => remove(l.id)}>
                Entfernen
              </Button>
            )}
          </div>
        ))}
      </RadioGroup>
      {adding ? (
        <form onSubmit={add} className="grid gap-4 rounded-md border p-4" noValidate>
          <Field id="sl-name" label="Name des Startorts" error={errors.name}>
            <Input id="sl-name" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <AddressField legend="Adresse" value={addr} onChange={setAddr} errors={errors} />
          <div className="flex gap-2">
            <Button type="submit">Speichern</Button>
            <Button type="button" variant="outline" onClick={() => setAdding(false)}>
              Abbrechen
            </Button>
          </div>
        </form>
      ) : (
        <Button type="button" variant="outline" onClick={() => setAdding(true)}>
          Weiteren Startort hinzufügen
        </Button>
      )}
    </div>
  );
}
