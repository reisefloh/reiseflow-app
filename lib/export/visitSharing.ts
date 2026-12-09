import { format, parseISO } from "date-fns";
import { de } from "date-fns/locale";
import { compareVisits } from "@/lib/db/visits";
import type { School, Student, Visit } from "@/lib/db/types";

export function upcomingPlannedVisits(visits: Visit[], studentId: string, today: string, time: string): Visit[] {
  return visits
    .filter((visit) => visit.studentId === studentId && !visit.settledAt && (visit.date > today || (visit.date === today && visit.startTime >= time)))
    .sort(compareVisits);
}

export function visitsToShareSummary(student: Student, school: School | undefined, visits: Visit[]): string {
  const address = school ? [school.address.street, [school.address.postcode, school.address.city].filter(Boolean).join(" ")].filter(Boolean).join(", ") : "";
  const location = [school?.name, address].filter(Boolean).join(", ");
  const entries = [...visits].sort(compareVisits).map((visit) =>
    [
      `${format(parseISO(visit.date), "EEEE, d. MMMM yyyy", { locale: de })} · ${visit.startTime}–${visit.endTime}`,
      visit.purpose,
      location,
    ].filter(Boolean).join("\n"),
  );

  return [`Geplante Besuche für ${student.name}`, "", ...entries.flatMap((entry, index) => index ? ["", entry] : [entry])].join("\n");
}
