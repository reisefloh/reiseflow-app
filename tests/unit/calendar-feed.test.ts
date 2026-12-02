import { describe, expect, it } from "vitest";
import { fetchCalendarFeed, validateFeedUrl } from "@/lib/calendar/feed";
import { MAX_CALENDAR_BYTES } from "@/lib/calendar/parse";

const calendarText = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "BEGIN:VEVENT",
  "UID:feed-event",
  "DTSTART:20270112T090000",
  "DTEND:20270112T100000",
  "SUMMARY:Unterrichtsbesuch",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

describe("calendar feed access", () => {
  it("allows only HTTPS URLs from supported provider hosts", () => {
    expect(validateFeedUrl("https://calendar.google.com/calendar/ical/public/basic.ics").hostname).toBe("calendar.google.com");
    expect(() => validateFeedUrl("http://calendar.google.com/calendar.ics")).toThrow("HTTPS");
    expect(() => validateFeedUrl("https://example.com/calendar.ics")).toThrow("HTTPS");
    expect(() => validateFeedUrl("https://user:password@outlook.live.com/calendar.ics")).toThrow("HTTPS");
  });

  it("fetches supported feeds directly and parses them", async () => {
    const fetcher: typeof fetch = async () => new Response(calendarText, { status: 200 });
    const result = await fetchCalendarFeed("https://calendar.google.com/calendar/ical/public/basic.ics", fetcher);
    expect(result.events).toHaveLength(1);
    expect(result.events[0].source).toBe("feed-url");
    expect(result.events[0].sourceCalendarId).toMatch(/^feed-/);
  });

  it("turns browser/CORS failures into a file-import fallback", async () => {
    const fetcher: typeof fetch = async () => { throw new TypeError("Failed to fetch"); };
    await expect(fetchCalendarFeed("https://outlook.live.com/calendar.ics", fetcher)).rejects.toThrow(".ics-Datei");
  });

  it("rejects oversized streamed responses before parsing", async () => {
    const fetcher: typeof fetch = async () => new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(MAX_CALENDAR_BYTES + 1));
        controller.close();
      },
    }));
    await expect(fetchCalendarFeed("https://outlook.office365.com/calendar.ics", fetcher)).rejects.toThrow("10 MiB");
  });
});
