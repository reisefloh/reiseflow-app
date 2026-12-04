import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchGoogleCalendarEvents, authorizeGoogleCalendar } from "@/lib/calendar/google";
import type { CourseCycle } from "@/lib/db/types";

vi.mock("@/lib/calendar/config", () => ({ getGoogleClientId: async () => "test-client" }));

const cycle: CourseCycle = { id: "c", name: "K", startDate: "2027-01-01", endDate: "2027-06-30", active: true };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  window.google = undefined;
});

describe("Google Calendar read-only access", () => {
  it("requests only calendar-list and event read-only scopes after authorization", async () => {
    let requestedScopes = "";
    window.google = {
      accounts: {
        oauth2: {
          initTokenClient: (options) => {
            requestedScopes = options.scope;
            return { requestAccessToken: () => options.callback({ access_token: "memory-token" }) };
          },
        },
      },
    };
    await expect(authorizeGoogleCalendar()).resolves.toBe("memory-token");
    expect(requestedScopes).toContain("calendar.calendarlist.readonly");
    expect(requestedScopes).toContain("calendar.events.readonly");
    expect(requestedScopes).not.toContain("calendar.events ");
  });

  it("limits event requests to cycle dates and skips recurring rules", async () => {
    let requestInit: RequestInit | undefined;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      requestInit = init;
      const url = new URL(String(input));
      expect(url.searchParams.get("timeMin")).toBeTruthy();
      expect(url.searchParams.get("timeMax")).toBeTruthy();
      expect(url.searchParams.get("singleEvents")).toBe("false");
      expect(url.searchParams.get("fields")).toContain("summary");
      return new Response(JSON.stringify({
        items: [
          { id: "one", summary: "Unterrichtsbesuch Alex", start: { dateTime: "2027-02-03T10:00:00+01:00" }, end: { dateTime: "2027-02-03T11:00:00+01:00" } },
          { id: "series", summary: "Weekly", recurrence: ["RRULE:FREQ=WEEKLY"], start: { dateTime: "2027-02-04T10:00:00+01:00" }, end: { dateTime: "2027-02-04T11:00:00+01:00" } },
          { id: "all-day", start: { date: "2027-02-05" }, end: { date: "2027-02-06" } },
        ],
      }));
    });
    vi.stubGlobal("fetch", fetchMock);
    const events = await fetchGoogleCalendarEvents("token", "calendar-id", cycle);
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({ source: "google", sourceCalendarId: "calendar-id", sourceEventId: "one", startTime: "10:00", endTime: "11:00" });
    expect(events[1]).toMatchObject({ date: "2027-02-05", startTime: undefined, endTime: undefined });
    expect(fetchMock.mock.calls[0][0]).toContain("calendar-id");
    expect(requestInit?.headers).toEqual({ Authorization: "Bearer token" });
  });
});
