"use client";

import { Suspense, use } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { VisitForm } from "@/components/visits/VisitForm";
import { ShareVisitsButton } from "@/components/cycle/ShareVisitsButton";
import { db } from "@/lib/db/db";

function Edit({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const visit = useLiveQuery(async () => (await db.visits.get(id)) ?? null, [id]);
  const student = useLiveQuery(async () => (visit?.studentId ? await db.students.get(visit.studentId) : undefined) ?? null, [visit?.studentId]);
  const school = useLiveQuery(async () => (student ? await db.schools.get(student.schoolId) : undefined) ?? null, [student?.schoolId]);
  if (visit === undefined) return <p>Lädt …</p>;
  if (visit === null) return <p>Besuch nicht gefunden.</p>;
  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Besuch bearbeiten</h1>
        {student && <ShareVisitsButton student={student} school={school ?? undefined} visits={[visit]} />}
      </div>
      <VisitForm visit={visit} />
    </div>
  );
}

export default function BesuchBearbeiten({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p>Lädt …</p>}>
      <Edit params={params} />
    </Suspense>
  );
}
