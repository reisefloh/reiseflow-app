import { addDays, format } from "date-fns";
import { db } from "@/lib/db/db";
import { newId } from "@/lib/db/repositories";
import { getCachedOneWay, resolveRoundTrip } from "@/lib/distance/cache";
import { roundTripKm, addressKey } from "@/lib/distance/distance";
import type { Address, CalendarAlias, CourseCycle, School, StartLocation, Student, TeacherProfile, Visit } from "@/lib/db/types";
import { matchCalendarEvent } from "./match";
import { extractFacts } from "./extract";
import { clusterEvents } from "./cluster";
import { classifyEvent, type SignalId } from "./signals";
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

/** A person (and school) proposed by the import that is saved only when the import is confirmed. */
export interface DraftPerson {
  studentId: string;
  schoolId: string;
  name: string;
  schoolName: string;
  address: Address;
}

export const newDraft = (name: string, schoolName?: string, address?: Partial<Address>): DraftPerson => ({
  studentId: newId(),
  schoolId: newId(),
  name,
  schoolName: schoolName ?? "",
  address: { ...emptyAddress, ...address },
});

/** Context in which drafts already count as students and schools, so proposals can refer to them. */
export function withDrafts(context: ProposalContext, drafts: DraftPerson[]): ProposalContext {
  return {
    ...context,
    students: [...context.students, ...drafts.map((d): Student => ({ id: d.studentId, cycleId: context.cycle.id, name: d.name, schoolId: d.schoolId }))],
    schools: [...context.schools, ...drafts.map((d): School => ({ id: d.schoolId, cycleId: context.cycle.id, name: d.schoolName, address: d.address }))],
  };
}

/** Applies one person decision to all given events; ignoring discards them. */
export function assignEvents(proposals: CalendarImportProposal[], eventKeys: string[], studentId: string | "ignore" | undefined, context: ProposalContext) {
  const keys = new Set(eventKeys);
  const dates = new Set(proposals.filter((p) => keys.has(p.event.sourceEventKey)).map((p) => p.visit.date));
  return chainSameDay(proposals.map((proposal) => {
    if (!keys.has(proposal.event.sourceEventKey)) return proposal;
    if (studentId === "ignore") return { ...proposal, selected: false, status: "discarded" as const };
    const next = updateProposalStudent(proposal.status === "discarded" ? { ...proposal, status: "unmatched" } : proposal, studentId, context);
    return proposal.likelihood === "unlikely" ? { ...next, selected: false } : next;
  }), context, dates);
}

const inCycle = (date: string, cycle: CourseCycle) => date >= cycle.startDate && date <= cycle.endDate;
const timeValid = (value?: string) => !!value && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

/** Most frequent departure of this person's saved visits, ignoring school-to-school trips; the default start location when there are none. */
export function departureFor(studentId: string | undefined, context: ProposalContext): { address: Address; startLocationId?: string } {
  const counts = new Map<string, { n: number; visit: Visit }>();
  const schoolKeys = new Set((context.schools ?? []).filter((item) => item.address.street).map((item) => addressKey(item.address)));
  for (const visit of context.visits) {
    if (!studentId || visit.studentId !== studentId || !visit.departure.street || schoolKeys.has(addressKey(visit.departure))) continue;
    const k = addressKey(visit.departure);
    counts.set(k, { n: (counts.get(k)?.n ?? 0) + 1, visit });
  }
  const top = [...counts.values()].sort((a, b) => b.n - a.n)[0];
  if (top) return { address: top.visit.departure, startLocationId: top.visit.departureStartLocationId };
  const standard = context.startLocations.find((item) => item.id === context.profile?.defaultStartLocationId);
  return { address: standard?.address ?? context.profile?.homeAddress ?? emptyAddress, startLocationId: standard?.id };
}

function defaultVisit(event: CalendarEvent, student: Student | undefined, school: School | undefined, context: ProposalContext): Visit {
  const departure = departureFor(student?.id, context);
  const assignedSchool = school ?? context.schools.find((item) => item.id === student?.schoolId);
  return {
    id: newId(),
    cycleId: context.cycle.id,
    studentId: student?.id,
    date: event.date,
    purpose: "Unterrichtsbesuch",
    departure: departure.address,
    departureStartLocationId: departure.startLocationId,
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

export async function createCalendarProposals(
  events: CalendarEvent[],
  context: ProposalContext,
  signals: ReadonlySet<SignalId> = new Set(),
  pattern = "",
): Promise<CalendarImportProposal[]> {
  const importedKeys = new Set(context.visits.map((visit) => visit.calendarSourceEventKey).filter((key): key is string => !!key));
  const clusters = clusterEvents(events);
  const proposals = await Promise.all(events.map(async (event) => {
    const match = matchCalendarEvent(event, context.students, context.schools);
    const facts = extractFacts(event);
    const classification = classifyEvent(event, signals, match.status === "matched" || (!!facts.personName && facts.confidence === "high"), pattern, clusters.get(event.sourceEventKey)?.repeats ?? 0);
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
      selected: match.status === "matched" && !outside && !duplicate && !conflictVisit && ready && classification?.likelihood !== "unlikely",
      status,
      likelihood: classification?.likelihood,
      reasons: classification?.reasons,
      conflictVisitId: conflictVisit?.id,
      conflictConfirmed: false,
    } satisfies CalendarImportProposal;
  }));
  return chainSameDay(proposals, context);
}

/** Departure of a visit that follows another one the same day is the previous destination (school to school). */
export function chainSameDay(proposals: CalendarImportProposal[], context: ProposalContext, onlyDates?: ReadonlySet<string>): CalendarImportProposal[] {
  const live = (p: CalendarImportProposal) => !!p.visit.studentId && !!p.event.startTime && p.status !== "discarded" && p.status !== "duplicate" && p.status !== "outside-cycle";
  return proposals.map((proposal) => {
    const start = proposal.event.startTime;
    if (!live(proposal) || !start || proposal.departureLocked || (onlyDates && !onlyDates.has(proposal.visit.date))) return proposal;
    const before = [
      ...context.visits.filter((v) => v.date === proposal.visit.date && v.startTime < start && v.destination.street).map((v) => ({ at: v.startTime, to: v.destination, studentId: v.studentId, proposalId: undefined as string | undefined })),
      ...proposals.filter((p) => p.id !== proposal.id && live(p) && p.visit.date === proposal.visit.date && p.event.startTime! < start && p.visit.destination.street).map((p) => ({ at: p.event.startTime!, to: p.visit.destination, studentId: p.visit.studentId, proposalId: p.id as string | undefined })),
    ].sort((a, b) => a.at.localeCompare(b.at)).at(-1);
    if (!before) return proposal;
    const same = addressKey(before.to) === addressKey(proposal.visit.departure);
    return {
      ...proposal,
      visit: same ? proposal.visit : {
        ...proposal.visit,
        departure: before.to,
        departureStartLocationId: undefined,
        distanceKm: undefined,
        ...(proposal.travelMin !== undefined ? { startTime: start, endTime: proposal.event.endTime ?? proposal.visit.endTime } : {}),
      },
      travelMin: same ? proposal.travelMin : undefined,
      gross: same ? proposal.gross : undefined,
      departureNote: {
        place: context.schools?.find((s) => addressKey(s.address) === addressKey(before.to))?.name || before.to.street,
        time: before.at,
        person: context.students?.find((s) => s.id === before.studentId)?.name ?? "",
        proposalId: before.proposalId,
      },
    };
        });
      }

export function updateProposalStudent(proposal: CalendarImportProposal, studentId: string | undefined, context: ProposalContext): CalendarImportProposal {
  const student = context.students.find((item) => item.id === studentId);
  const school = student ? context.schools.find((item) => item.id === student.schoolId) : undefined;
  const conflictVisit = student
    ? context.visits.find((item) => item.studentId === student.id && item.date === proposal.visit.date)
    : undefined;
  const match: StudentMatch = student
    ? { status: "matched", studentId: student.id, candidates: [student.id], reason: "Manuell von der Lehrkraft zugeordnet." }
    : { status: "unmatched", candidates: [], reason: "Kein Lehramtsanwärter zugeordnet." };
  const dep = departureFor(student?.id, context);
  return {
    ...proposal,
    visit: {
      ...proposal.visit,
      studentId: student?.id,
      departure: dep.address,
      departureStartLocationId: dep.startLocationId,
      destination: school?.address ?? emptyAddress,
      distanceKm: undefined,
      ...(proposal.travelMin !== undefined ? { startTime: proposal.event.startTime ?? proposal.visit.startTime, endTime: proposal.event.endTime ?? proposal.visit.endTime } : {}),
      calendarSourceEventKey: proposal.event.sourceEventKey,
    },
    travelMin: undefined,
    gross: undefined,
    departureNote: undefined,
    departureLocked: undefined,
    match,
    selected: !!student && proposal.status !== "outside-cycle" && proposal.status !== "duplicate",
    status: proposal.status === "outside-cycle" || proposal.status === "duplicate"
      ? proposal.status
      : conflictVisit ? "conflict" : student ? "suggested" : "unmatched",
    conflictVisitId: conflictVisit?.id,
    conflictConfirmed: false,
  };
}

export type MissingField = "student" | "date" | "startTime" | "endTime" | "departure" | "destination";

/** Required inputs that are still empty or invalid; the dialog marks exactly these. */
export function missingFields(proposal: CalendarImportProposal): MissingField[] {
  const validAddress = (address: Address) => !!address.street.trim() && !!address.postcode.trim() && !!address.city.trim();
  const missing: MissingField[] = [];
  if (!proposal.visit.studentId) missing.push("student");
  if (!proposal.visit.date) missing.push("date");
  if (!timeValid(proposal.visit.startTime)) missing.push("startTime");
  if (!timeValid(proposal.visit.endTime) || (timeValid(proposal.visit.startTime) && proposal.visit.endTime <= proposal.visit.startTime)) missing.push("endTime");
  if (!validAddress(proposal.visit.departure)) missing.push("departure");
  if (!validAddress(proposal.visit.destination)) missing.push("destination");
  return missing;
}

export function proposalCanBeConfirmed(proposal: CalendarImportProposal) {
  const validAddress = (address: Address) => !!address.street.trim() && !!address.postcode.trim() && !!address.city.trim();
  return proposal.status !== "outside-cycle" && proposal.status !== "duplicate" &&
    !!proposal.visit.studentId && timeValid(proposal.visit.startTime) && timeValid(proposal.visit.endTime) &&
    proposal.visit.endTime > proposal.visit.startTime && proposal.event.timeZoneStatus !== "unresolved" &&
    validAddress(proposal.visit.departure) && validAddress(proposal.visit.destination) &&
    (!proposal.conflictVisitId || proposal.conflictConfirmed);
}

export async function confirmCalendarProposals(
  proposals: CalendarImportProposal[],
  confirmPast = false,
  extra: { drafts?: DraftPerson[]; aliases?: CalendarAlias[] } = {},
) {
  const selected = proposals.filter((proposal) => proposal.selected);
  if (!selected.length) throw new Error("Bitte wählen Sie mindestens einen Besuch aus.");
  for (const proposal of selected) {
    if (!proposalCanBeConfirmed(proposal)) throw new Error("Mindestens ein ausgewählter Vorschlag ist noch unvollständig oder muss geklärt werden.");
  }
  if (!confirmPast && selected.some((proposal) => proposal.visit.date <= format(new Date(), "yyyy-MM-dd"))) {
    throw new Error("Bestätigen Sie ausdrücklich, dass vergangene Termine stattgefunden haben.");
  }
  const usedIds = new Set(selected.map((proposal) => proposal.visit.studentId));
  const drafts = (extra.drafts ?? []).filter((draft) => usedIds.has(draft.studentId));
  if (drafts.some((draft) => !draft.name.trim() || !draft.schoolName.trim())) {
    throw new Error("Neue Personen brauchen einen Namen und den Namen der Schule.");
  }
  const aliases = (extra.aliases ?? []).filter((alias) => alias.key);

  return db.transaction("rw", [db.visits, db.schools, db.students, db.calendarAliases], async () => {
    const cycleId = selected[0].visit.cycleId;
    await db.schools.bulkAdd(drafts.map((draft) => ({ id: draft.schoolId, cycleId, name: draft.schoolName.trim(), address: draft.address })));
    await db.students.bulkAdd(drafts.map((draft) => ({ id: draft.studentId, cycleId, name: draft.name.trim(), schoolId: draft.schoolId })));
    await db.calendarAliases.bulkPut(aliases.filter((alias) => !extra.drafts?.some((draft) => draft.studentId === alias.studentId) || usedIds.has(alias.studentId)));
    const existing = await db.visits.where("cycleId").equals(cycleId).toArray();
    const existingKeys = new Set(existing.map((visit) => visit.calendarSourceEventKey).filter((key): key is string => !!key));
    const add: Visit[] = [];
    for (const proposal of selected) {
      if (existingKeys.has(proposal.event.sourceEventKey)) continue;
      const conflict = existing.find((visit) => visit.studentId === proposal.visit.studentId && visit.date === proposal.visit.date);
      if (conflict && !proposal.conflictConfirmed) {
        throw new Error("Ein Besuch am selben Tag wurde inzwischen gespeichert. Prüfen Sie den Konflikt erneut.");
      }
      add.push(proposal.gross ? { ...proposal.visit, gross: proposal.gross } : proposal.visit);
      existingKeys.add(proposal.event.sourceEventKey);
    }
    if (add.length) await db.visits.bulkAdd(add);
    return add;
  });
}

/** Visits saved without a cached route get their round-trip km now; failures stay empty and are retried by the normal visit flow. */
export async function fillMissingDistances(visits: Visit[]) {
  for (const visit of visits) {
    if (visit.distanceKm) continue;
    const km = await resolveRoundTrip(visit.departure, visit.destination);
    if (km !== null) await db.visits.update(visit.id, { distanceKm: km });
  }
}

export function cycleRange(cycle: CourseCycle) {
  return {
    start: new Date(`${cycle.startDate}T00:00:00`).toISOString(),
    end: new Date(`${format(addDays(new Date(`${cycle.endDate}T00:00:00`), 1), "yyyy-MM-dd")}T00:00:00`).toISOString(),
  };
}
