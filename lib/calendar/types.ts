import type { GrossBreakdown, Visit } from "@/lib/db/types";

export type CalendarSource = "file" | "feed-url" | "google";
export type TimeZoneStatus = "resolved" | "floating-local" | "unresolved";
export type MatchStatus = "matched" | "unmatched" | "ambiguous";
export type CalendarProposalStatus = "suggested" | "unmatched" | "ambiguous" | "conflict" | "duplicate" | "outside-cycle" | "discarded";

export interface CalendarEvent {
  source: CalendarSource;
  sourceCalendarId?: string;
  sourceEventId: string;
  sourceEventKey: string;
  title: string;
  description?: string;
  location?: string;
  date: string;
  startTime?: string;
  endTime?: string;
  timeZoneStatus: TimeZoneStatus;
  recurring: boolean;
}

export interface CalendarParseResult {
  events: CalendarEvent[];
  issues: string[];
  skippedRecurring: number;
  /** Source calendars the events came from; lets the user switch single calendars off. */
  calendars?: { id: string; summary: string }[];
}

export interface StudentMatch {
  status: MatchStatus;
  studentId?: string;
  candidates: string[];
  evidence?: string;
  reason: string;
}

export interface CalendarImportProposal {
  id: string;
  event: CalendarEvent;
  visit: Visit;
  match: StudentMatch;
  selected: boolean;
  status: CalendarProposalStatus;
  /** Set only while visit signals are switched on. */
  likelihood?: "likely" | "possible" | "unlikely";
  reasons?: string[];
  conflictVisitId?: string;
  conflictConfirmed: boolean;
  /** One-way driving minutes once departure times were computed; visit times then include the trip. */
  travelMin?: number;
  gross?: GrossBreakdown;
  /** Why the departure differs from the usual one, e.g. a previous visit the same day. */
  departureNote?: { place: string; time: string; person: string; proposalId?: string };
  /** Departure chosen by hand for this event; same-day chaining must not overwrite it. */
  departureLocked?: boolean;
}
