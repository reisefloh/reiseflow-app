import type { CalendarEvent } from "./types";
import { extractFacts } from "./extract";
import { personKey } from "./normalize";

export interface EventCluster {
  /** Person name from the title, or borrowed from another event with the same location. */
  name?: string;
  /** How many events share that name, or that location when no name is known. */
  repeats: number;
}

const locationKey = (location?: string) => {
  const key = (location ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  return key.length >= 6 ? key : "";
};

/** Finds events that belong together because name or location text repeats; a location only lends its name when it points to exactly one person. */
export function clusterEvents(events: CalendarEvent[]): Map<string, EventCluster> {
  const names = events.map((event) => extractFacts(event).personName);
  const nameCount = new Map<string, number>();
  const locationNames = new Map<string, Set<string>>();
  names.forEach((name, index) => {
    if (!name) return;
    nameCount.set(personKey(name), (nameCount.get(personKey(name)) ?? 0) + 1);
    const place = locationKey(events[index].location);
    if (place) locationNames.set(place, (locationNames.get(place) ?? new Set()).add(personKey(name)));
  });
  const displayName = new Map<string, string>();
  names.forEach((name) => { if (name) displayName.set(personKey(name), name); });

  const placeCount = new Map<string, number>();
  events.forEach((event, index) => {
    const place = locationKey(event.location);
    if (place && !names[index]) placeCount.set(place, (placeCount.get(place) ?? 0) + 1);
  });

  const result = new Map<string, EventCluster>();
  events.forEach((event, index) => {
    const own = names[index];
    if (own) {
      result.set(event.sourceEventKey, { name: own, repeats: nameCount.get(personKey(own)) ?? 0 });
      return;
    }
    const place = locationKey(event.location);
    const owners = place ? locationNames.get(place) : undefined;
    if (owners?.size === 1) {
      const key = [...owners][0];
      result.set(event.sourceEventKey, { name: displayName.get(key), repeats: (nameCount.get(key) ?? 0) + (placeCount.get(place) ?? 0) });
    } else {
      result.set(event.sourceEventKey, { repeats: place ? (placeCount.get(place) ?? 0) : 0 });
    }
  });
  return result;
}
