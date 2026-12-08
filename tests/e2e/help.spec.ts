import { expect, test } from "@playwright/test";
import { seedCalendarApp } from "./helpers/calendar";

test("Hilfe ist während der Einrichtung erreichbar, ohne den Fortschritt zu verlassen", async ({ page }) => {
  await page.goto("/einrichtung");
  await page.getByRole("button", { name: "Los geht’s" }).click();
  await expect(page.getByText("Schritt 1 von 4")).toBeVisible();
  const popupPromise = page.waitForEvent("popup");
  await page.getByRole("link", { name: "Hilfe (öffnet einen neuen Tab)" }).click();
  const help = await popupPromise;
  await expect(help.getByRole("heading", { name: "Hilfe", exact: true })).toBeVisible();
  await expect(page.getByText("Schritt 1 von 4")).toBeVisible();
});

test("Hilfe durchsuchen und häufige Fragen lesen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await seedCalendarApp(page, true);
  await page.getByRole("link", { name: "Hilfe", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Hilfe", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Neu hier\? Was kann Reisefloh\?/ })).toBeInViewport();
  await expect(page.getByRole("heading", { name: "Einrichtung" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Kalenderimport" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Häufige Fragen" })).toBeVisible();

  const search = page.getByLabel("Hilfe durchsuchen");
  await search.fill("Navigation");
  await expect(page.getByRole("heading", { name: "Als Nächstes und Navigation" })).toBeVisible();
  await expect(page.getByText(/Google Maps öffnet sich mit dem Ziel/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Einrichtung" })).toHaveCount(0);
  await search.fill("ExCeL");
  await expect(page.getByRole("heading", { name: "Abrechnung", exact: true })).toBeVisible();
  await expect(page.getByText("Prüfen Sie noch einmal die Angaben. Drucken Sie die Abrechnung oder laden Sie sie als Excel-Datei herunter.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Einrichtung" })).toHaveCount(0);
  await page.getByText("Warum kann ich nicht drucken oder die Excel-Datei herunterladen?").click();
  await expect(page.getByText("Für alle angezeigten Besuche müssen Kilometer eingetragen sein.")).toBeVisible();
  await search.fill("keintreffervorhanden");
  await expect(page.getByText(/Keine passenden Ergebnisse/)).toBeVisible();
  await search.clear();
  await expect(page.getByRole("heading", { name: "Einrichtung" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("Über-Seite zeigt Pitch, Vorteile und führt zurück zur Hilfe", async ({ page }) => {
  await seedCalendarApp(page, true);
  await page.goto("/hilfe");
  await page.getByRole("link", { name: /Neu hier\? Was kann Reisefloh\?/ }).click();
  await expect(page.getByRole("heading", { name: "Was kann Reisefloh?" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ihre Vorteile" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Abrechnung im Handumdrehen" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Als Nächstes: direkt zum UB navigieren" })).toBeVisible();
  await expect(page.getByText(/Mit „Route“ öffnen Sie Google Maps/)).toBeVisible();
  await expect(page.getByRole("img", { name: /Beispiel-Durchgang/ })).toBeVisible();
  await page.getByRole("link", { name: "Hilfe", exact: true }).first().click();
  await expect(page).toHaveURL(/\/hilfe$/);
});
