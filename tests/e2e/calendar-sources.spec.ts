import { expect, test } from "@playwright/test";
import { seedCalendarApp, storedVisitCount } from "./helpers/calendar";

test("offers local file fallback when a feed fetch is blocked", async ({ page }) => {
  await page.route("https://calendar.google.com/**", (route) => route.abort());
  await seedCalendarApp(page);
  await page.getByRole("button", { name: "Kalendertermine importieren" }).click();
  await page.getByRole("button", { name: "Kalender-URL" }).click();
  await page.getByLabel("HTTPS-Kalender-URL").fill("https://calendar.google.com/calendar/ical/public/basic.ics");
  await page.getByRole("button", { name: "Kalender laden" }).click();
  await expect(page.getByRole("alert").filter({ hasText: ".ics-Datei" })).toBeVisible();
  expect(await storedVisitCount(page)).toBe(0);
});

test("uses Google read-only flow and shares proposal review", async ({ page }) => {
  await page.addInitScript(() => {
    window.google = {
      accounts: {
        oauth2: {
          initTokenClient: (options) => ({
            requestAccessToken: () => options.callback({ access_token: "test-token" }),
          }),
        },
      },
    };
  });
  await page.route("https://www.googleapis.com/calendar/v3/**", async (route) => {
    const url = new URL(route.request().url());
    const body = url.pathname.endsWith("/calendarList")
      ? { items: [{ id: "primary", summary: "Mein Kalender", primary: true }] }
      : { items: [{ id: "event-1", summary: "Unterrichtsbesuch Alex Beispiel", start: { dateTime: "2027-02-03T10:00:00+01:00" }, end: { dateTime: "2027-02-03T11:00:00+01:00" } }] };
    await route.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify(body) });
  });
  await seedCalendarApp(page);
  await page.getByRole("button", { name: "Kalendertermine importieren" }).click();
  await page.getByRole("button", { name: "Google Kalender" }).click();
  await page.getByRole("button", { name: "Google Kalender verbinden" }).click();
  await page.getByRole("button", { name: "Termine laden" }).click();
  await expect(page.getByText("Unterrichtsbesuch Alex Beispiel", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "1 Besuche übernehmen" })).toBeEnabled();
  expect(await storedVisitCount(page)).toBe(0);
});
