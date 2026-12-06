import { expect, test, type Page } from "@playwright/test";
import { seedCalendarApp } from "./helpers/calendar";

async function expectNoPageOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

test("welcome and privacy dialog fit a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/einrichtung");
  await expect(page.getByRole("heading", { name: /Reisefloh rechnet ab/ })).toBeVisible();
  await expectNoPageOverflow(page);
  const privacy = page.getByRole("button", { name: "Mehr erfahren" });
  expect((await privacy.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await privacy.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const box = (await dialog.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(568);
});

test("mobile navigation, long names, forms and billing stay usable", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await seedCalendarApp(page, true);
  await page.evaluate(async () => {
    const request = indexedDB.open("sheet-filler");
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction(["cycles", "students", "schools"], "readwrite");
    const cycle = tx.objectStore("cycles").get("cycle");
    cycle.onsuccess = () => tx.objectStore("cycles").put({ ...cycle.result, name: "SehrLangerDurchgangsnameOhneLeerzeichen".repeat(2) });
    const student = tx.objectStore("students").get("alex");
    student.onsuccess = () => tx.objectStore("students").put({ ...student.result, name: "SehrLangerNameOhneLeerzeichen".repeat(2) });
    const school = tx.objectStore("schools").get("school-alex");
    school.onsuccess = () => tx.objectStore("schools").put({ ...school.result, name: "SehrLangerSchulnameOhneLeerzeichen".repeat(2) });
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    });
  });
  await page.reload();
  await expect(page.getByText("SehrLangerNameOhneLeerzeichen".repeat(2)).first()).toBeVisible();
  await expectNoPageOverflow(page);
  const nav = page.getByRole("navigation", { name: "Hauptmenü" });
  expect(await nav.evaluate((el) => getComputedStyle(el).position)).toBe("fixed");
  for (const link of await nav.getByRole("link").all()) {
    const box = (await link.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await page.getByRole("button", { name: "Durchgang bearbeiten" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Einstellungstermin").click();
  await expect(page.getByRole("option", { name: "Abweichendes Datum" })).toBeVisible();
  await page.getByRole("option", { name: "Abweichendes Datum" }).click();
  await expect(dialog.getByLabel("Beginn", { exact: true })).toBeVisible();
  await expectNoPageOverflow(page);
  await page.keyboard.press("Escape");
  await page.goto("/abrechnung");
  await expect(page.getByRole("heading", { name: "Abrechnung" })).toBeVisible();
  await expect(page.locator(".sheet-page").first()).toBeVisible();
  await expectNoPageOverflow(page);
  await page.getByLabel("Durchgang", { exact: true }).click();
  await expect(page.getByRole("option").first()).toBeVisible();
  await expectNoPageOverflow(page);
});

test("desktop navigation remains at the top and the student table is visible", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await seedCalendarApp(page);
  await expect(page.getByRole("table")).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Hauptmenü" });
  expect(await nav.evaluate((el) => getComputedStyle(el).position)).toBe("static");
  expect((await nav.boundingBox())!.y).toBeLessThan(100);
  await expectNoPageOverflow(page);
});
