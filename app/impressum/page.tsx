import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { getOperator } from "@/lib/legal";

export const metadata: Metadata = { title: "Impressum – Reisefloh" };

async function Contact() {
  await connection();
  const operator = getOperator();
  return operator.complete ? (
    <>
      <section className="grid gap-1">
        <h2 className="font-medium">Angaben gemäß § 5 DDG</h2>
        <p>{operator.name}</p>
        {operator.address.map((line) => <p key={line}>{line}</p>)}
      </section>
      <section className="grid gap-1">
        <h2 className="font-medium">Kontakt</h2>
        <p>E-Mail: <a className="underline" href={`mailto:${operator.email}`}>{operator.email}</a></p>
      </section>
    </>
  ) : (
    <p role="alert" className="rounded-lg border border-destructive/40 p-3 text-destructive">
      Angaben fehlen: Bitte IMPRESSUM_NAME, IMPRESSUM_ADDRESS (Zeilen mit | trennen) und IMPRESSUM_EMAIL in der Server-.env setzen.
    </p>
  );
}

export default function ImpressumPage() {
  return (
    <article className="grid max-w-2xl gap-4 text-sm">
      <h1 className="text-2xl font-semibold">Impressum</h1>
      <Suspense fallback={null}><Contact /></Suspense>
      <section className="grid gap-1">
        <h2 className="font-medium">Über dieses Angebot</h2>
        <p>Meine Frau und ich haben dasselbe Problem wie viele Kolleginnen und Kollegen: Die Reisekostenabrechnung ist aufwändig und fehleranfällig. Dafür haben wir eine Lösung gebaut und stellen sie hiermit gerne kostenlos zur Verfügung. Es handelt sich um ein privates, nicht kommerzielles Angebot ohne Werbung.</p>
      </section>
      <section className="grid gap-1">
        <h2 className="font-medium">Haftung für Inhalte</h2>
        <p>Reisefloh ist ein Hilfsmittel zum Ausfüllen von Reisekostenformularen. Die berechneten Werte sind ohne Gewähr und müssen vor der Abgabe geprüft werden.</p>
      </section>
    </article>
  );
}
