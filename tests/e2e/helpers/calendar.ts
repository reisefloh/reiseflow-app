import { expect, type Page } from "@playwright/test";

export async function seedCalendarApp(page: Page, existingVisit = false) {
  await page.goto("/zyklus");
  await expect(page.getByRole("heading", { name: "Willkommen – kurze Einrichtung" })).toBeVisible();
  await page.evaluate(async (withVisit) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("sheet-filler");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const stores = ["profile", "startLocations", "cycles", "schools", "students", "visits", "routeCache"];
    const transaction = database.transaction(stores, "readwrite");
    transaction.objectStore("profile").put({
      id: "profile",
      fullName: "Test Lehrkraft",
      homeAddress: { street: "Heim 1", postcode: "44227", city: "Dortmund" },
      stillTeachingAtSchool: false,
      bankName: "",
      iban: "",
      bic: "",
      accountKnown: false,
      defaultStartLocationId: "home",
      setupComplete: true,
    });
    transaction.objectStore("startLocations").put({
      id: "home",
      kind: "home",
      name: "Zuhause",
      address: { street: "Heim 1", postcode: "44227", city: "Dortmund" },
    });
    transaction.objectStore("cycles").put({
      id: "cycle",
      name: "Testzyklus",
      startDate: "2026-01-01",
      endDate: "2027-12-31",
      active: true,
    });
    transaction.objectStore("schools").put({
      id: "school-alex",
      cycleId: "cycle",
      name: "Beispielschule",
      address: { street: "Schulweg 2", postcode: "44227", city: "Dortmund" },
    });
    transaction.objectStore("schools").put({
      id: "school-sam",
      cycleId: "cycle",
      name: "Muster-Gymnasium",
      address: { street: "Musterweg 3", postcode: "44227", city: "Dortmund" },
    });
    transaction.objectStore("students").put({ id: "alex", cycleId: "cycle", name: "Alex Beispiel", schoolId: "school-alex" });
    transaction.objectStore("students").put({ id: "sam", cycleId: "cycle", name: "Sam Muster", schoolId: "school-sam" });
    if (withVisit) {
      transaction.objectStore("visits").put({
        id: "existing",
        cycleId: "cycle",
        studentId: "alex",
        date: "2027-01-12",
        purpose: "Unterrichtsbesuch",
        departure: { street: "Heim 1", postcode: "44227", city: "Dortmund" },
        destination: { street: "Schulweg 2", postcode: "44227", city: "Dortmund" },
        startTime: "08:00",
        endTime: "09:00",
        vehicle: "car",
        distanceSource: "manual",
        passengers: 0,
      });
    }
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => { database.close(); resolve(); };
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  }, existingVisit);
  await page.goto("/zyklus");
}

export async function storedVisitCount(page: Page) {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("sheet-filler");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const visits = await new Promise<unknown[]>((resolve, reject) => {
      const request = database.transaction("visits", "readonly").objectStore("visits").getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    database.close();
    return visits.length;
  });
}
