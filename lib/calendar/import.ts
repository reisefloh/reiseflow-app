import { addDays, format } from "date-fns";
import { db } from "@/lib/db/db";
import { newId } from "@/lib/db/repositories";
import { getCachedOneWay } from "@/lib/distance/cache";
import { roundTripKm } from "@/lib/distance/distance";
import type { Address, CourseCycle, School, StartLocation, Student, TeacherProfile, Visit } from "@/lib/db/types";
import { matchCalendarEvent } from "./match";
import type { CalendarEvent, CalendarImportProposal, StudentMatch } from "./types";

const emptyAddress: Address = { street: "", postcode: "", city: "" };

export interface ProposalContext {
  cycle: CourseCycle;
  students: Student[];
  schools: School[];
  visits: Visit[];
  profile?: TeacherProfile;
  startLocations: StartLocation[];
}

const inCycle = (date: string, cycle: CourseCycle) => date >= cycle.startDate && date <= cycle.endDate;
const timeValid = (value?: string) => !!value && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

function defaultVisit(event: CalendarEvent, student: Student | undefined, school: School | undefined, context: ProposalContext): Visit {
  const departure = context.startLocations.find((item) => item.id === context.profile?.defaultStartLocationId);
  const assignedSchool = school ?? context.schools.find((item) => item.id === student?.schoolId);
  return {
    id: newId(),
    cycleId: context.cycle.id,
    studentId: student?.id,
    date: event.date,
    purpose: "Unterrichtsbesuch",
    departure: departure?.address ?? context.profile?.homeAddress ?? emptyAddress,
    departureStartLocationId: departure?.id,
    destination: assignedSchool?.address ?? emptyAddress,
    startTime: event.startTime ?? "",
    endTime: event.endTime ?? "",
    vehicle: "car",
    distanceSource: "manual",
    passengers: 0,
    planned: event.date > format(new Date(), "yyyy-MM-dd") ? true : undefined,
    calendarSourceEventKey: event.sourceEventKey,
  };
}

function proposalStatus(match: StudentMatch, outside: boolean, duplicate: boolean, conflict: boolean) {
  if (outside) return "outside-cycle" as const;
  if (duplicate) return "duplicate" as const;
  if (conflict) return "conflict" as const;
  return match.status === "matched" ? "suggested" as const : match.status;
}

export async function createCalendarProposals(events: CalendarEvent[], context: ProposalContext): Promise<CalendarImportProposal[]> {
  const importedKeys = new Set(context.visits.map((visit) => visit.calendarSourceEventKey).filter((key): key is string => !!key));
  const proposals = await Promise.all(events.map(async (event) => {
    const match = matchCalendarEvent(event, context.students, context.schools);
    const student = match.studentId ? context.students.find((item) => item.id === match.studentId) : undefined;
    const school = student ? context.schools.find((item) => item.id === student.schoolId) : undefined;
    const visit = defaultVisit(event, student, school, context);
    const outside = !inCycle(event.date, context.cycle);
    const duplicate = importedKeys.has(event.sourceEventKey);
    const conflictVisit = student
      ? context.visits.find((item) => item.studentId === student.id && item.date === event.date)
      : undefined;
    if (student && school && visit.departure.street && school.address.street) {
      const cached = await getCachedOneWay(visit.departure, school.address);
      if (cached !== undefined) {
        visit.distanceKm = roundTripKm(cached);
        visit.distanceSource = "computed";
      }
    }
    const status = proposalStatus(match, outside, duplicate, !!conflictVisit);
    const ready = timeValid(visit.startTime) && timeValid(visit.endTime) && visit.endTime > visit.startTime && event.timeZoneStatus !== "unresolved";
    return {
      id: newId(),
      event,
      visit,
      match,
      selected: match.status === "matched" && !outside && !duplicate && !conflictVisit && ready,
      status,
      conflictVisitId: conflictVisit?.id,
      conflictConfirmed: false,
    } satisfies CalendarImportProposal;
  }));
  return proposals;
}

export function updateProposalStudent(proposal: CalendarImportProposal, studentId: string | undefined, context: ProposalContext): CalendarImportProposal {
  const student = context.students.find((item) => item.id === studentId);
  const school = student ? context.schools.find((item) => item.id === student.schoolId) : undefined;
  const conflictVisit = student
    ? context.visits.find((item) => item.studentId === student.id && item.date === proposal.visit.date)
    : undefined;
  const match: StudentMatch = student
    ? { status: "matched", studentId: student.id, candidates: [student.id], reason: "Manuell von der Lehrkraft zugeordnet." }
    : { status: "unmatched", candidates: [], reason: "Kein Schüler zugeordnet." };
  return {
    ...proposal,
    visit: {
      ...proposal.visit,
      studentId: student?.id,
      destination: school?.address ?? emptyAddress,
      calendarSourceEventKey: proposal.event.sourceEventKey,
    },
    match,
    selected: !!student && proposal.status !== "outside-cycle" && proposal.status !== "duplicate",
    status: proposal.status === "outside-cycle" || proposal.status === "duplicate"
      ? proposal.status
      : conflictVisit ? "conflict" : student ? "suggested" : "unmatched",
    conflictVisitId: conflictVisit?.id,
    conflictConfirmed: false,
  };
}

export function proposalCanBeConfirmed(proposal: CalendarImportProposal) {
  const validAddress = (address: Address) => !!address.street.trim() && !!address.postcode.trim() && !!address.city.trim();
  return proposal.status !== "outside-cycle" && proposal.status !== "duplicate" &&
    !!proposal.visit.studentId && timeValid(proposal.visit.startTime) && timeValid(proposal.visit.endTime) &&
    proposal.visit.endTime > proposal.visit.startTime && proposal.event.timeZoneStatus !== "unresolved" &&
    validAddress(proposal.visit.departure) && validAddress(proposal.visit.destination) &&
    (!proposal.conflictVisitId || proposal.conflictConfirmed);
}

export async function confirmCalendarProposals(proposals: CalendarImportProposal[], confirmPast = false) {
  const selected = proposals.filter((proposal) => proposal.selected);
  if (!selected.length) throw new Error("Bitte wählen Sie mindestens einen Besuch aus.");
  for (const proposal of selected) {
    if (!proposalCanBeConfirmed(proposal)) throw new Error("Mindestens ein ausgewählter Vorschlag ist noch unvollständig oder muss geklärt werden.");
  }
  if (!confirmPast && selected.some((proposal) => proposal.visit.date <= format(new Date(), "yyyy-MM-dd"))) {
    throw new Error("Bestätigen Sie ausdrücklich, dass vergangene Termine stattgefunden haben.");
  }

  return db.transaction("rw", db.visits, async () => {
    const existing = await db.visits.where("cycleId").equals(selected[0].visit.cycleId).toArray();
    const existingKeys = new Set(existing.map((visit) => visit.calendarSourceEventKey).filter((key): key is string => !!key));
    const add: Visit[] = [];
    for (const proposal of selected) {
      if (existingKeys.has(proposal.event.sourceEventKey)) continue;
      const conflict = existing.find((visit) => visit.studentId === proposal.visit.studentId && visit.date === proposal.visit.date);
      if (conflict && !proposal.conflictConfirmed) {
        throw new Error("Ein Besuch am selben Tag wurde inzwischen gespeichert. Prüfen Sie den Konflikt erneut.");
      }
      add.push(proposal.visit);
      existingKeys.add(proposal.event.sourceEventKey);
    }
    if (add.length) await db.visits.bulkAdd(add);
    return add;
  });
}

export function cycleRange(cycle: CourseCycle) {
  return {
    start: new Date(`${cycle.startDate}T00:00:00`).toISOString(),
    end: new Date(`${format(addDays(new Date(`${cycle.endDate}T00:00:00`), 1), "yyyy-MM-dd")}T00:00:00`).toISOString(),
  };
}
