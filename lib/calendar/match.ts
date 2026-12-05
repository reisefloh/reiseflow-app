import type { School, Student } from "@/lib/db/types";
import type { CalendarEvent, StudentMatch } from "./types";

export function normalizeCalendarText(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("de")
    .replace(/[^\p{Letter}\p{Number}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function containsPhrase(text: string, phrase: string) {
  const normalized = normalizeCalendarText(phrase);
  return !!normalized && ` ${text} `.includes(` ${normalized} `);
}

function evidenceFor(texts: string[], phrase: string) {
  const normalized = normalizeCalendarText(phrase);
  const index = texts.findIndex((text) => containsPhrase(normalizeCalendarText(text), normalized));
  return index < 0 ? undefined : texts[index];
}

export function matchCalendarEvent(event: Pick<CalendarEvent, "title" | "description" | "location">, students: Student[], schools: School[]): StudentMatch {
  const sourceTexts = [event.title, event.description ?? "", event.location ?? ""].filter(Boolean);
  const normalizedTexts = sourceTexts.map(normalizeCalendarText);
  const fullNameMatches = students
    .map((student) => ({ student, phrase: student.name.trim() }))
    .filter(({ phrase }) => containsPhrase(normalizedTexts.join(" "), phrase));

  const uniqueFullNames = [...new Map(fullNameMatches.map(({ student }) => [student.id, student])).values()];
  if (uniqueFullNames.length === 1) {
    const student = uniqueFullNames[0];
    const evidence = evidenceFor(sourceTexts, student.name);
    return { status: "matched", studentId: student.id, candidates: [student.id], evidence, reason: `Eindeutiger Name „${student.name}“ im Kalendereintrag.` };
  }
  if (uniqueFullNames.length > 1) {
    return { status: "ambiguous", candidates: uniqueFullNames.map((student) => student.id), reason: "Mehrere Lehramtsanwärter-Namen im Kalendereintrag." };
  }

  const surnames = students
    .map((student) => ({ student, surname: student.name.trim().split(/\s+/).at(-1) ?? "" }))
    .filter(({ surname }) => surname && containsPhrase(normalizedTexts.join(" "), surname));
  const uniqueSurnameMatches = [...new Map(surnames.map(({ student }) => [student.id, student])).values()];
  if (uniqueSurnameMatches.length === 1) {
    const student = uniqueSurnameMatches[0];
    const surname = student.name.trim().split(/\s+/).at(-1) ?? "";
    return {
      status: "matched",
      studentId: student.id,
      candidates: [student.id],
      evidence: evidenceFor(sourceTexts, surname),
      reason: `Eindeutiger Nachname „${surname}“ im Kalendereintrag.`,
    };
  }
  if (uniqueSurnameMatches.length > 1) {
    return { status: "ambiguous", candidates: uniqueSurnameMatches.map((student) => student.id), reason: "Mehrere Nachnamen passen zum Kalendereintrag." };
  }

  const schoolMatches = schools
    .filter((school) => containsPhrase(normalizedTexts.join(" "), school.name))
    .flatMap((school) => students.filter((student) => student.schoolId === school.id).map((student) => ({ school, student })));
  const uniqueSchoolMatches = [...new Map(schoolMatches.map(({ student }) => [student.id, student])).values()];
  if (uniqueSchoolMatches.length === 1) {
    const { school } = schoolMatches[0];
    return {
      status: "matched",
      studentId: uniqueSchoolMatches[0].id,
      candidates: [uniqueSchoolMatches[0].id],
      evidence: evidenceFor(sourceTexts, school.name),
      reason: `Eindeutiger Schulname „${school.name}“ im Kalendereintrag.`,
    };
  }
  if (uniqueSchoolMatches.length > 1) {
    return { status: "ambiguous", candidates: uniqueSchoolMatches.map((student) => student.id), reason: "Die Schule gehört zu mehreren Lehramtsanwärtern." };
  }
  return { status: "unmatched", candidates: [], reason: "Kein eindeutiger Name oder Schulname gefunden." };
}
