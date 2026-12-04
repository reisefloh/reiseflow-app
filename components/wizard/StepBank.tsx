"use client";

import { useEffect, useState } from "react";
import { Field } from "@/components/Field";
import { BankSearch } from "./BankSearch";
import { bankOfIban, loadBanks } from "@/lib/banks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { fieldErrors, type FieldErrors } from "@/lib/validation/errors";
import { bankSchema } from "@/lib/validation/schemas";
import { saveProfile } from "@/lib/db/profile";
import type { StepProps } from "./WizardShell";

export function StepBank({ profile, onDone, onBack, submitLabel = "Weiter" }: StepProps) {
  // null = not edited by the user, so the value follows the IBAN
  const [bankName, setBankName] = useState<string | null>(profile.bankName || null);
  const [iban, setIban] = useState(profile.iban);
  // null = follows the name from step 1
  const [holder, setHolder] = useState<string | null>(profile.accountHolder || null);
  const [bic, setBic] = useState<string | null>(profile.bic || null);
  const [known, setKnown] = useState(profile.accountKnown);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [index, setIndex] = useState<Awaited<ReturnType<typeof loadBanks>>>();

  useEffect(() => {
    loadBanks().then(setIndex, () => setIndex(undefined)); // list missing: plain inputs still work
  }, []);

  const derived = index && bankOfIban(index, iban);
  const nameShown = bankName ?? derived?.name ?? "";
  const bicShown = bic ?? derived?.bic ?? "";
  const holderShown = holder ?? profile.fullName;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const r = bankSchema.safeParse({ bankName: nameShown, iban, bic: bicShown, accountKnown: known });
    if (!r.success) return setErrors(fieldErrors(r.error));
    setErrors({});
    onDone(await saveProfile({
      bankName: nameShown.trim(),
      accountHolder: holderShown.trim() && holderShown.trim() !== profile.fullName.trim() ? holderShown.trim() : undefined,
      iban: iban.replace(/\s+/g, "").toUpperCase(),
      bic: bicShown.trim().toUpperCase(),
      accountKnown: known,
    }));
  }

  return (
    <form onSubmit={submit} className="grid gap-5" noValidate>
      <Field id="holder" label="Kontoinhaber" hint="Standardmäßig Ihr Name. Ändern, wenn das Konto auf eine andere Person läuft.">
        <Input id="holder" value={holderShown} autoComplete="off" onChange={(e) => setHolder(e.target.value)} />
      </Field>      <Field id="iban" label="IBAN" error={errors.iban} hint={derived ? `Erkannt: ${derived.name}, ${derived.city}` : "Bei deutschen IBAN ergänzen wir Bank und BIC automatisch."}>
        <Input id="iban" value={iban} autoComplete="off" onChange={(e) => setIban(e.target.value)} />
      </Field>
      <Field id="bank" label="Name der Bank" error={errors.bankName} hint="Tippen Sie den Namen oder Ort, dann schlagen wir Banken vor und ergänzen die BIC.">
        <BankSearch value={nameShown} onChange={setBankName} onPick={(b) => { setBankName(b.name); setBic(b.bic); }} index={index} />
      </Field>
      <Field id="bic" label="BIC" error={errors.bic} hint="8 oder 11 Zeichen, steht auf Ihrer Bankkarte oder im Online-Banking.">
        <Input id="bic" value={bicShown} autoComplete="off" onChange={(e) => setBic(e.target.value)} />
      </Field>
      <div className="grid gap-2">
        <Label>Ist dieses Konto dem Landesamt schon bekannt?</Label>
        <RadioGroup value={known ? "ja" : "nein"} onValueChange={(v) => setKnown(v === "ja")} className="flex gap-6">
          <Label className="flex items-center gap-2"><RadioGroupItem value="ja" /> Ja, bekanntes Konto</Label>
          <Label className="flex items-center gap-2"><RadioGroupItem value="nein" /> Nein, neues Konto</Label>
        </RadioGroup>
      </div>
      <div className="flex gap-2">
        {onBack && <Button type="button" variant="outline" onClick={onBack}>Zurück</Button>}
        <Button type="submit">{submitLabel}</Button>
      </div>
    </form>
  );
}
