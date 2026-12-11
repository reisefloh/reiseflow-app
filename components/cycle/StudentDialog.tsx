"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { AddressField, emptyAddress } from "@/components/AddressField";
import { Field } from "@/components/Field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SchoolSearch } from "./SchoolSearch";
import { addSchool, saveStudent } from "@/lib/db/cycle";
import type { Address, School, Student } from "@/lib/db/types";
import { fieldErrors, type FieldErrors } from "@/lib/validation/errors";
import { addressSchema } from "@/lib/validation/schemas";

const NEW = "__new__";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  cycleId: string;
  schools: School[];
  student?: Student;
  onSaved: (s: Student) => void;
  /** shown when editing; the caller confirms and deletes */
  onDelete?: (s: Student) => void;
}

export function StudentDialog({ open, onOpenChange, ...rest }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{rest.student ? "Lehramtsanwärter(in) bearbeiten" : "Lehramtsanwärter(in) hinzufügen"}</DialogTitle>
        </DialogHeader>
        {open && <StudentForm {...rest} close={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function StudentForm({ cycleId, schools, student, onSaved, onDelete, close }: Omit<Props, "open" | "onOpenChange"> & { close: () => void }) {
  const [name, setName] = useState(student?.name ?? "");
  const [schoolId, setSchoolId] = useState(student?.schoolId ?? NEW);
  const [schoolName, setSchoolName] = useState("");
  const [addr, setAddr] = useState<Address>(emptyAddress());
  const [errors, setErrors] = useState<FieldErrors>({});

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: FieldErrors = {};
    if (!name.trim()) errs.name = "Bitte einen Namen eingeben.";
    if (!schoolId) errs.school = "Bitte eine Schule wählen.";
    if (schoolId === NEW) {
      if (!schoolName.trim()) errs.schoolName = "Bitte den Namen der Schule eingeben.";
      const r = addressSchema.safeParse(addr);
      if (!r.success) Object.assign(errs, fieldErrors(r.error));
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const sid = schoolId === NEW ? (await addSchool(cycleId, schoolName.trim(), addr)).id : schoolId;
    onSaved(await saveStudent(cycleId, { id: student?.id, name: name.trim(), schoolId: sid }));
    close();
  }

  const items = [...schools.map((s) => ({ value: s.id, label: s.name })), { value: NEW, label: "Neue Schule …" }];

  return (
    <form onSubmit={submit} className="grid grid-cols-[minmax(0,1fr)] gap-4" noValidate>
      <Field id="stname" label="Name der/des Lehramtsanwärter(in)" error={errors.name}>
        <Input id="stname" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      {student && (
        <Field id="stschool" label="Schule" error={errors.school}>
          <Select items={items} value={schoolId} onValueChange={(v) => setSchoolId(v as string)}>
            <SelectTrigger id="stschool" className="w-full">
              <SelectValue placeholder="Schule wählen" />
            </SelectTrigger>
            <SelectContent>
              {items.map((i) => (
                <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      )}
      {schoolId === NEW && (
        <>
          <Field id="scname" label="Name der Schule" error={errors.schoolName} hint="Tippen Sie den Namen, Ort oder die PLZ: Schulen in NRW werden vorgeschlagen und füllen die Adresse aus. Quelle: Ministerium für Schule und Bildung NRW, Datenlizenz Deutschland – Namensnennung 2.0">
            <SchoolSearch value={schoolName} onChange={setSchoolName} onPick={(n, a) => { setSchoolName(n); setAddr(a); }} />
          </Field>
          <AddressField legend="Adresse der Schule" value={addr} onChange={setAddr} errors={errors} disabled={!schoolName.trim() && !addr.street} hint={!schoolName.trim() && !addr.street ? "Erst nach der Schulsuche bearbeitbar. Finden Sie die Schule nicht, geben Sie sie oben ein und ergänzen Sie die Adresse dann hier." : undefined} />
        </>
      )}
      <div className="flex justify-end gap-2">
        {student && onDelete && (
          <Button type="button" variant="ghost" className="mr-auto text-destructive hover:text-destructive max-md:px-2 max-md:[&_svg]:hidden" onClick={() => onDelete(student)}>
            <Trash2 className="size-4" aria-hidden />Löschen
          </Button>
        )}
        <Button type="button" variant="outline" className="max-md:px-3" onClick={close}>Abbrechen</Button>
        <Button type="submit" className="max-md:px-3">Speichern</Button>
      </div>
    </form>
  );
}
