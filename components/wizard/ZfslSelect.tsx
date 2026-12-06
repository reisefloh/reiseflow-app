"use client";

import { Field } from "@/components/Field";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SUPPORTED_ZFSL, ZFSL_DISTRICTS } from "@/lib/zfsl";

export function ZfslSelect() {
  return (
    <Field id="zfsl" label="Ihr ZfsL" hint="Zurzeit wird nur das ZfsL Dortmund unterstützt.">
      <Select value={SUPPORTED_ZFSL} items={[{ value: SUPPORTED_ZFSL, label: SUPPORTED_ZFSL }]}>
        <SelectTrigger id="zfsl" className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent>
          {ZFSL_DISTRICTS.map(({ district, locations }) => (
            <SelectGroup key={district}>
              <SelectLabel>Regierungsbezirk {district}</SelectLabel>
              {locations.map((location) => (
                <SelectItem
                  key={location}
                  value={location}
                  disabled={location !== SUPPORTED_ZFSL}
                  className="[&>div:first-child]:min-w-0 [&>div:first-child]:shrink [&>div:first-child]:flex-wrap [&>div:first-child]:whitespace-normal"
                >
                  {location}
                  {location !== SUPPORTED_ZFSL && <Badge variant="secondary">Wird demnächst unterstützt</Badge>}
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
