"use client";

import { Suspense, use } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { VisitForm } from "@/components/visits/VisitForm";
import { db } from "@/lib/db/db";

function Edit({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const visit = useLiveQuery(async () => (await db.visits.get(id)) ?? null, [id]);
  if (visit === undefined) return <p>Lädt …</p>;
  if (visit === null) return <p>Besuch nicht gefunden.</p>;
  return (
    <div className="grid gap-4">
      <h1 className="text-2xl font-semibold">Besuch bearbeiten</h1>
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
