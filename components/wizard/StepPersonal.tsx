"use client";

import { useState } from "react";
import { AddressField } from "@/components/AddressField";
import { Field } from "@/components/Field";
import { SchoolSearch } from "@/components/cycle/SchoolSearch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { fieldErrors, type FieldErrors } from "@/lib/validation/errors";
import { addressSchema, personalSchema } from "@/lib/validation/schemas";
import { saveProfile } from "@/lib/db/profile";
import type { Address, TeacherProfile } from "@/lib/db/types";
import type { StepProps } from "./WizardShell";

export function StepPersonal({ profile, onDone, submitLabel = "Weiter" }: StepProps) {
  const [fullName, setFullName] = useState(profile.fullName);
  const [home, setHome] = useState<Address>(profile.homeAddress);
  const [teaching, setTeaching] = useState(profile.stillTeachingAtSchool);
  const [hasSchool, setHasSchool] = useState(!!profile.dienststelleAddress);
  const [school, setSchool] = useState<Address>(
    profile.dienststelleAddress ?? { street: "", postcode: "", city: "" },
  );
  const [schoolQuery, setSchoolQuery] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const r = personalSchema.safeParse({ fullName, homeAddress: home, stillTeachingAtSchool: teaching });
    const e1 = r.success ? {} : fieldErrors(r.error);
    if (hasSchool) {
      const s = addressSchema.safeParse(school);
      if (!s.success)
        for (const [k, v] of Object.entries(fieldErrors(s.error))) e1[`school.${k}`] = v;
    }
    setErrors(e1);
    if (Object.keys(e1).length) return;
    const patch: Partial<TeacherProfile> = {
      fullName: fullName.trim(),
      homeAddress: home,
      stillTeachingAtSchool: teaching,
      dienststelleAddress: hasSchool ? school : undefined,
    };
    onDone(await saveProfile(patch));
  }

  return (
    <form onSubmit={submit} className="grid gap-5" noValidate>
      <Field id="name" label="Vor- und Nachname" error={errors.fullName}>
        <Input id="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
      </Field>
      <AddressField legend="Ihre Privatadresse" value={home} onChange={setHome} errors={errors} errorPrefix="homeAddress" />
      <div className="grid gap-2">
        <Label>Unterrichten Sie noch an Ihrer Schule?</Label>
        <RadioGroup
          value={teaching ? "ja" : "nein"}
          onValueChange={(v) => setTeaching(v === "ja")}
          className="flex gap-6"
        >
          <Label className="flex items-center gap-2"><RadioGroupItem value="ja" /> Ja</Label>
          <Label className="flex items-center gap-2"><RadioGroupItem value="nein" /> Nein</Label>
        </RadioGroup>
      </div>
      <div className="grid gap-2">
        <Label>Haben Sie eine eigene Schule (Dienststelle)?</Label>
        <RadioGroup
          value={hasSchool ? "ja" : "nein"}
          onValueChange={(v) => setHasSchool(v === "ja")}
          className="flex gap-6"
        >
          <Label className="flex items-center gap-2"><RadioGroupItem value="ja" /> Ja</Label>
          <Label className="flex items-center gap-2"><RadioGroupItem value="nein" /> Nein</Label>
        </RadioGroup>
      </div>
      {hasSchool && (
        <>
          <Field id="scname" label="Schule suchen" hint="Name, Ort oder PLZ tippen: Schulen in NRW werden vorgeschlagen und füllen die Adresse aus.">
            <SchoolSearch value={schoolQuery} onChange={setSchoolQuery} onPick={(n, a) => { setSchoolQuery(n); setSchool(a); }} />
          </Field>
          <AddressField legend="Adresse Ihrer Schule" value={school} onChange={setSchool} errors={errors} errorPrefix="school" />
        </>
      )}
      <Button type="submit">{submitLabel}</Button>
    </form>
  );
}
