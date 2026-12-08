import { format, parseISO } from "date-fns";
import { de } from "date-fns/locale";

export const MAIL_KINDS = [
  { id: "announce", label: "Besuch ankündigen" },
  { id: "reschedule", label: "Besuch verschieben" },
  { id: "cancel", label: "Besuch absagen" },
  { id: "feedback", label: "Rückmeldung nach dem Besuch" },
] as const;
export type MailKind = (typeof MAIL_KINDS)[number]["id"];
export type MailRecipient = "school" | "student";

export interface MailContext {
  studentName?: string;
  schoolName?: string;
  senderName?: string;
  date: string; // YYYY-MM-DD
  startTime: string;
  endTime: string;
  purpose: string;
}

const dateText = (d: string) => format(parseISO(d), "EEEE, 'den' dd.MM.yyyy", { locale: de });
const timeText = (c: MailContext) => (c.startTime ? `${c.startTime} bis ${c.endTime} Uhr` : "");

export function buildMail(kind: MailKind, to: MailRecipient, c: MailContext): { subject: string; body: string } {
  const who = c.studentName || "die Lehramtsanwärterin / den Lehramtsanwärter";
  const when = `${dateText(c.date)}${timeText(c) ? `, ${timeText(c)}` : ""}`;
  const what = c.purpose === "Unterrichtsbesuch" ? "Unterrichtsbesuch" : c.purpose;
  const greeting = to === "student" ? `Guten Tag${c.studentName ? ` ${c.studentName}` : ""},` : "Sehr geehrte Damen und Herren,";
  const subject = {
    announce: `${what} am ${format(parseISO(c.date), "dd.MM.yyyy")}`,
    reschedule: `Terminänderung: ${what} am ${format(parseISO(c.date), "dd.MM.yyyy")}`,
    cancel: `Absage: ${what} am ${format(parseISO(c.date), "dd.MM.yyyy")}`,
    feedback: `Rückmeldung zum ${what} am ${format(parseISO(c.date), "dd.MM.yyyy")}`,
  }[kind];
  const school = c.schoolName ? ` (${c.schoolName})` : "";
  const text = {
    announce:
      to === "student"
        ? `hiermit kündige ich Ihnen einen ${what}${school} an:\n\nTermin: ${when}\n\nBitte senden Sie mir vorab den Unterrichtsentwurf und teilen Sie mir mit, falls der Termin nicht passt.`
        : `hiermit kündige ich einen ${what} bei ${who}${school} an:\n\nTermin: ${when}\n\nIch bitte Sie, den Termin zur Kenntnis zu nehmen und gegebenenfalls einen Raum für das anschließende Beratungsgespräch vorzusehen. Bitte teilen Sie mir mit, falls der Termin nicht möglich ist.`,
    reschedule:
      to === "student"
        ? `leider muss ich den ${what}${school} verschieben.\n\nNeuer Termin: ${when}\n\nBitte geben Sie mir kurz Bescheid, ob der neue Termin für Sie passt.`
        : `leider muss ich den ${what} bei ${who}${school} verschieben.\n\nNeuer Termin: ${when}\n\nBitte geben Sie mir kurz Bescheid, ob der neue Termin möglich ist. Für die entstandenen Umstände bitte ich um Entschuldigung.`,
    cancel:
      to === "student"
        ? `leider muss ich den ${what} am ${dateText(c.date)} absagen. Einen neuen Termin stimme ich zeitnah mit Ihnen ab.`
        : `leider muss ich den ${what} bei ${who}${school} am ${dateText(c.date)} absagen. Einen neuen Termin stimme ich zeitnah mit Ihnen ab. Für die entstandenen Umstände bitte ich um Entschuldigung.`,
    feedback:
      to === "student"
        ? `vielen Dank für den ${what} am ${dateText(c.date)}. Meine Rückmeldung und die vereinbarten nächsten Schritte fasse ich wie folgt zusammen:\n\n- \n- \n\nBei Fragen melden Sie sich gern bei mir.`
        : `vielen Dank für die Unterstützung beim ${what} bei ${who} am ${dateText(c.date)}.\n\nBei Fragen melden Sie sich gern bei mir.`,
  }[kind];
  return { subject, body: `${greeting}\n\n${text}\n\nMit freundlichen Grüßen\n${c.senderName ?? ""}`.trimEnd() };
}

export const mailtoHref = (m: { subject: string; body: string }) => `mailto:?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`;
