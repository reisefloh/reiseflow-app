import { expect, test } from "@playwright/test";
import { seedCalendarApp, storedVisitCount } from "./helpers/calendar";

test("imports a new person and visit into an empty cycle", async ({ page }) => {
  await seedCalendarApp(page);
  await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("sheet-filler");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = database.transaction(["students", "schools"], "readwrite");
    transaction.objectStore("students").clear();
    transaction.objectStore("schools").clear();
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => { database.close(); resolve(); };
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Lehramtsanwärter(innen) (0)" })).toBeVisible();
  await page.getByRole("button", { name: "Kalendertermine importieren" }).click();
  await page.getByRole("button", { name: ".ics-Datei" }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: "visit.ics",
    mimeType: "text/calendar",
    buffer: Buffer.from([
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:new-person@example.test",
      "DTSTART:20270112T090000",
      "DTEND:20270112T100000",
      "SUMMARY:Unterrichtsbesuch Alex Beispiel",
      "LOCATION:Beispielschule, Schulweg 2, 44227 Dortmund",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n")),
  });
  await page.getByRole("switch", { name: "Alex Beispiel übernehmen" }).click();
  await expect(page.getByText("Wird neu angelegt.")).toBeVisible();
  expect(await storedVisitCount(page)).toBe(0);
  await page.getByRole("button", { name: "1 Besuche übernehmen" }).click();
  await expect(page.getByText("1 Besuch übernommen.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Lehramtsanwärter(innen) (1)" })).toBeVisible();
  expect(await storedVisitCount(page)).toBe(1);
});

test("keeps the existing import entry points", async ({ page }) => {
  await seedCalendarApp(page);
  await page.getByRole("button", { name: "Alle angelegt, weiter" }).click();
  await page.getByRole("button", { name: "Kalendertermine importieren" }).click();
  await expect(page.getByRole("dialog", { name: "Kalendertermine importieren" })).toBeVisible();
});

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
