import { expect, test } from "@playwright/test";
import { seedCalendarApp, storedVisitCount } from "./helpers/calendar";

test("requires explicit resolution for an existing same-day visit", async ({ page }) => {
  await seedCalendarApp(page, true);
  await page.getByRole("button", { name: "Kalendertermine importieren" }).click();
  await page.locator('input[type="file"]').setInputFiles("tests/fixtures/calendar/teaching-visits.ics");
  await expect(page.getByText("Besuch am selben Tag vorhanden")).toBeVisible();
  const alex = page.getByRole("checkbox", { name: "Unterrichtsbesuch Alex Beispiel" });
  const sam = page.getByRole("checkbox", { name: "Sam Muster - Unterrichtsbesuch" });
  await expect(alex).not.toBeChecked();
  await sam.uncheck();
  await alex.check();
  const confirm = page.getByRole("button", { name: "1 Besuche übernehmen" });
  await expect(confirm).toBeDisabled();
  await page.getByRole("checkbox", { name: "Konflikt geprüft; trotzdem übernehmen" }).check();
  await expect(confirm).toBeEnabled();
  await confirm.click();
  expect(await storedVisitCount(page)).toBe(2);
});

test("lets teacher assign an unmatched event and correct missing time", async ({ page }) => {
  await seedCalendarApp(page);
  await page.getByRole("button", { name: "Kalendertermine importieren" }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: "unmatched.ics",
    mimeType: "text/calendar",
    buffer: Buffer.from([
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:other-event",
      "DTSTART;VALUE=DATE:20270205",
      "DTEND;VALUE=DATE:20270206",
      "SUMMARY:Hospitation",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n")),
  });
  await page.getByRole("button", { name: "Weitere Termine prüfen (1)" }).click();
  await page.locator('input[id^="other-start-"]').fill("09:00");
  await page.locator('input[id^="other-end-"]').fill("10:00");
  await page.getByLabel("Person für Hospitation auswählen").click();
  await page.getByRole("option", { name: "Alex Beispiel" }).click();
  await expect(page.getByRole("heading", { name: "Wahrscheinliche Unterrichtsbesuche (1)" })).toBeVisible();
  await page.getByRole("button", { name: "1 Besuche übernehmen" }).click();
  expect(await storedVisitCount(page)).toBe(1);
});
