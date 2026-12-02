import { expect, test } from "@playwright/test";
import { seedCalendarApp, storedVisitCount } from "./helpers/calendar";

test("imports selected visits from an .ics file after review", async ({ page }) => {
  await seedCalendarApp(page);
  await page.getByRole("button", { name: "Kalendertermine importieren" }).click();
  await page.locator('input[type="file"]').setInputFiles("tests/fixtures/calendar/teaching-visits.ics");
  await expect(page.getByRole("heading", { name: "Wahrscheinliche Unterrichtsbesuche (2)" })).toBeVisible();
  await page.getByRole("button", { name: "2 Besuche übernehmen" }).click();
  await expect(page.getByText("2 Besuche übernommen.")).toBeVisible();
  expect(await storedVisitCount(page)).toBe(2);
});

test("cancel discards every unconfirmed proposal", async ({ page }) => {
  await seedCalendarApp(page);
  await page.getByRole("button", { name: "Kalendertermine importieren" }).click();
  await page.locator('input[type="file"]').setInputFiles("tests/fixtures/calendar/teaching-visits.ics");
  await expect(page.getByText("2 Besuche übernehmen")).toBeVisible();
  await page.getByRole("button", { name: "Abbrechen" }).click();
  expect(await storedVisitCount(page)).toBe(0);
});
