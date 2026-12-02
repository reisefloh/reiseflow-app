import type { Visit } from "@/lib/db/types";

const minutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

/** Non-blocking hints; never prevent saving. expectedKm = cached round trip for the chosen addresses. */
export function visitWarnings(draft: Partial<Visit>, others: Visit[], expectedKm?: number): string[] {
  const out: string[] = [];
  if (draft.studentId && draft.date && others.some((v) => v.id !== draft.id && v.studentId === draft.studentId && v.date === draft.date)) {
    out.push("Für diese(n) Lehramtsanwärter(in) gibt es an diesem Tag schon einen Besuch.");
  }
  if (draft.startTime && draft.endTime && draft.endTime > draft.startTime) {
    const d = minutes(draft.endTime) - minutes(draft.startTime);
    if (d > 12 * 60) out.push("Der Besuch dauert mehr als 12 Stunden. Stimmen die Uhrzeiten?");
    if (d < 20) out.push("Der Besuch dauert weniger als 20 Minuten. Stimmen die Uhrzeiten?");
    if (
      draft.date &&
      others.some((v) => v.id !== draft.id && v.date === draft.date && draft.startTime! < v.endTime && draft.endTime! > v.startTime)
    ) {
      out.push("Die Zeit überschneidet sich mit einem anderen Besuch am selben Tag.");
    }
  }
  if (draft.distanceKm && draft.distanceKm > 400) {
    out.push("Die Entfernung ist ungewöhnlich groß. Stimmen die Kilometer?");
  }
  if (draft.distanceKm && expectedKm && Math.abs(draft.distanceKm - expectedKm) > Math.max(5, expectedKm * 0.25)) {
    out.push(`Die Kilometer weichen deutlich von der berechneten Strecke ab (${expectedKm} km). Stimmt das?`);
  }
  return out;
}
