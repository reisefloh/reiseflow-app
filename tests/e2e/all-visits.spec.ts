import { expect, test } from "@playwright/test";
import { seedCalendarApp } from "./helpers/calendar";

test("opens all appointments from the upcoming card and keeps the other views available", async ({ page }) => {
  await seedCalendarApp(page, true);
  await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("sheet-filler");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = database.transaction("visits", "readwrite");
    transaction.objectStore("visits").put({
      id: "future", cycleId: "cycle", studentId: "sam", date: "2099-01-01",
      purpose: "Unterrichtsbesuch",
      departure: { street: "", postcode: "", city: "Dortmund" },
      destination: { street: "", postcode: "", city: "Dortmund" },
      startTime: "08:00", endTime: "09:00", vehicle: "car",
      distanceSource: "manual", passengers: 0, planned: true,
    });
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
    database.close();
  });
  await page.reload();

  await page.getByRole("region", { name: "Als Nächstes" }).getByRole("button", { name: "Alle Termine" }).click();
  await expect(page.getByRole("button", { name: "Termine", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Alle Termine (2)" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Sam Muster.*Geplant/ })).toHaveAttribute("href", "/besuche/future");
  await page.getByRole("button", { name: "Personen", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Lehramtsanwärter\(innen\)/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Karte", exact: true })).toBeVisible();
});

test("the appointments view remains available when the cycle is empty", async ({ page }) => {
  await seedCalendarApp(page);
  await page.getByRole("button", { name: "Termine", exact: true }).click();
  await expect(page.getByText("Noch keine Termine in diesem Durchgang.")).toBeVisible();
  await page.getByRole("button", { name: "Zu Personen" }).click();
  await expect(page.getByRole("heading", { name: /Lehramtsanwärter\(innen\)/ })).toBeVisible();
});
