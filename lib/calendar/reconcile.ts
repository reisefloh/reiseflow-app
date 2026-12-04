import type { Student } from "@/lib/db/types";
import type { CalendarEvent } from "./types";
import { extractFacts, type ExtractedFacts } from "./extract";
import { clusterEvents } from "./cluster";
import { editDistance, personKey } from "./normalize";

export type Resolution =
  | { kind: "existing"; studentId: string }
  | { kind: "new" }
  | { kind: "none" }
  | { kind: "ignore" };

export interface PersonGroup {
  /** Canonical person key; empty for events without a detected person. */
  key: string;
  displayName: string;
  eventKeys: string[];
  resolution: Resolution;
  basis: "alias" | "exact" | "none";
  /** Existing student that looks similar; applied only on click. */
  suggestion?: string;
  schoolName?: string;
  address?: ExtractedFacts["address"];
  canCreate: boolean;
}

export type AliasMap = ReadonlyMap<string, string>;

const EXPLICIT_VISIT = /\bUB\b|\bUPP\b|unterrichtsbesuch|unterrichtspraktische/i;

function findStudent(key: string, pool: Student[], aliases: AliasMap): Pick<PersonGroup, "resolution" | "basis" | "suggestion"> {
  const aliased = aliases.get(key);
  if (aliased && pool.some((student) => student.id === aliased)) return { resolution: { kind: "existing", studentId: aliased }, basis: "alias" };
  const exact = pool.filter((student) => personKey(student.name) === key);
  if (exact.length === 1) return { resolution: { kind: "existing", studentId: exact[0].id }, basis: "exact" };
  const tokens = key.split(" ");
  const similar = pool.filter((student) => {
    const studentKey = personKey(student.name);
    if (tokens.length === 1) return studentKey.split(" ").at(-1) === key;
    return key.length >= 6 && editDistance(studentKey, key) <= 2;
  });
  return { resolution: { kind: "none" }, basis: "none", suggestion: similar.length === 1 ? similar[0].id : undefined };
}

/** Groups events per person and resolves each group against the known students; only exact and alias matches resolve on their own. */
export function reconcileEvents(events: CalendarEvent[], pool: Student[], aliases: AliasMap): PersonGroup[] {
  const groups = new Map<string, PersonGroup>();
  const clusters = clusterEvents(events);
  const explicit = new Set(events.flatMap((event) => {
    const name = clusters.get(event.sourceEventKey)?.name;
    return name && EXPLICIT_VISIT.test(event.title) ? [personKey(name)] : [];
  }));
  for (const event of events) {
    const facts = extractFacts(event);
    const cluster = clusters.get(event.sourceEventKey);
    const name = cluster?.name;
    let key = name ? personKey(name) : "";
    // "5. UB" style titles are explicit visits, so even a single date gets a card
    const repeated = (cluster?.repeats ?? 0) >= 3 || explicit.has(key);
    let found = key ? findStudent(key, pool, aliases) : undefined;
    // unknown people need 3+ dates to be worth a card; one or two dates are quicker to add by hand
    if (!repeated && found?.resolution.kind !== "existing" && !found?.suggestion) {
      key = "";
      found = undefined;
    }
    const group = groups.get(key) ?? {
      key,
      displayName: key ? name! : "Ohne erkannte Person",
      eventKeys: [],
      resolution: found?.resolution ?? { kind: "none" },
      basis: found?.basis ?? "none",
      suggestion: found?.suggestion,
      schoolName: facts.schoolName,
      address: facts.address,
      canCreate: !!key,
    };
    group.eventKeys.push(event.sourceEventKey);
    group.schoolName ??= facts.schoolName;
    group.address ??= facts.address;
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => Number(!a.key) - Number(!b.key));
}
