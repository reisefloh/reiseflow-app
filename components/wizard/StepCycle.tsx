"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/Field";
import { createDefaultCycle, currentIntake, intakeEnd, intakeOptions } from "@/lib/db/cycle";
import { getProfile } from "@/lib/db/profile";
import type { StepProps } from "./WizardShell";

const CUSTOM = "custom";
const dateDE = (d: string) => format(parseISO(d), "dd.MM.yyyy");

export function StepCycle({ onDone, onBack }: StepProps) {
  const [start, setStart] = useState(currentIntake());
  const [end, setEnd] = useState(intakeEnd(currentIntake()));
  const [custom, setCustom] = useState(false);
  const items = [...intakeOptions(new Date(), 4).map((d) => ({ value: d, label: dateDE(d) })), { value: CUSTOM, label: "Abweichender Zeitraum" }];
  const invalid = !start || !end || end <= start;

  function pick(v: string) {
    if (v === CUSTOM) return setCustom(true);
    setCustom(false);
    setStart(v);
    setEnd(intakeEnd(v));
  }

  async function go() {
    await createDefaultCycle({ startDate: start, endDate: end });
    onDone(await getProfile());
  }

  return (
    <div className="grid gap-5">
      <Field id="wz-start" label="Beginn des Durchgangs" hint="Ein Durchgang beginnt am 1. Mai oder 1. November und dauert 18 Monate.">
        <div id="wz-start" role="radiogroup" className="flex flex-wrap gap-2">
          {items.map((i) => (
            <Button
              key={i.value}
              type="button"
              role="radio"
              aria-checked={(custom ? CUSTOM : start) === i.value}
              variant={(custom ? CUSTOM : start) === i.value ? "default" : "outline"}
              onClick={() => pick(i.value)}
            >
              {i.label}
            </Button>
          ))}
        </div>
      </Field>
      {custom ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field id="wz-from" label="Beginn" error={start ? undefined : "Beginn angeben."}>
            <Input id="wz-from" type="date" value={start} onChange={(e) => { setStart(e.target.value); if (e.target.value) setEnd(intakeEnd(e.target.value)); }} />
          </Field>
          <Field id="wz-to" label="Ende" error={end && start && end <= start ? "Das Ende muss nach dem Beginn liegen." : undefined}>
            <Input id="wz-to" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Ende: {dateDE(end)}</p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="button" variant="outline" onClick={onBack}>Zurück</Button>
        <Button type="button" className="h-auto min-h-12 whitespace-normal sm:h-8 sm:min-h-0" disabled={invalid} onClick={go}>Durchgang anlegen und loslegen</Button>
      </div>
    </div>
  );
}
